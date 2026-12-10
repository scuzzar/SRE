import type { Campaign } from './campaign';
import { leaveShipBehind, portDepartureBlocker, shipDepartureBlocker } from './landing';
import { DomainError } from './errors';
import type { SystemJourney } from './log';
import type { Dice } from './rules';
import type { Clock } from './ports';
import { shipDesignOf } from './reference';
import { canArriveAt, hexById, hexIdOfWorld, worldById, type Hex, type World } from './sector';
import { activeShip, craftOf, shipById, shipOf, whereIs, without, type Ship } from './ship';
import { fundsOf } from './shop';
import { orbitMillionKm, radiusOf } from './star-system';
import type { Vec } from './flight';
import { positionOf, secondsAtDay } from './orbits';
import { dayOf, START_DAY } from './time';
import { travellersOf } from './travel';
import { parkVehicles } from './trip';
import { startVoyage } from './voyage';

// Die Reise im System (Domänenmodell 2026-11-20d): von Welt zu Welt desselben Systems, mit Ticket
// oder mit dem eigenen Schiff; Dauer nach den Charts S. 8, T = 2·√(D/A).

/** Wie die Gruppe reist: mit Ticket auf einem fremden Schiff, mit dem eigenen oder mit einem seiner Small Craft (2026-11-21b). */
export type SystemJourneyMode = 'ticket' | 'ship' | 'craft';

/** Mit Ticket fliegt das Schiff mit 1 G (Hausregel, Owner). */
export const TICKET_G = 1;
/** Ein Ticket kostet Cr 25 je Stunde Flugzeit und Reisendem (der Satz der Middle Passage je Tag; Hausregel, Owner). */
export const TICKET_RATE = 25;

/** Die Welt, deren Bahn um den Stern für eine Welt zählt: ihre eigene, bei einem Mond die seiner Welt. */
function aroundStar(hex: Hex, world: World): World {
  return (world.moonOf === undefined ? undefined : hex.worlds.find((w) => w.id === world.moonOf)) ?? world;
}

/** Der Bahnabstand eines Mondes von der Mitte seiner Welt in km. */
function moonKm(hex: Hex, moon: World): number {
  const host = hex.worlds.find((w) => w.id === moon.moonOf);
  return (moon.orbit ?? 0) * (host ? (radiusOf(host) ?? 0) : 0);
}

/** Die Entfernung nach Bahnabstand (2026-11-20d): Mond und Welt, zwei Monde derselben Welt; sonst der Unterschied der Abstände vom Stern. */
function orbitGap(hex: Hex, a: World, b: World): number {
  if (a.moonOf !== undefined && a.moonOf === b.id) return moonKm(hex, a);
  if (b.moonOf !== undefined && b.moonOf === a.id) return moonKm(hex, b);
  if (a.moonOf !== undefined && a.moonOf === b.moonOf) return Math.abs(moonKm(hex, a) - moonKm(hex, b));
  const ra = aroundStar(hex, a).orbit;
  const rb = aroundStar(hex, b).orbit;
  if (ra === undefined || rb === undefined) throw new DomainError('Ohne Sternsystem gibt es keine Reise im System.');
  return Math.abs(orbitMillionKm(ra) - orbitMillionKm(rb)) * 1_000_000;
}

/** Reisen sie miteinander um den Stern? Mond und seine Welt oder zwei Monde derselben Welt: dann gilt der Bahnabstand (2026-12-07c). */
function sameHost(a: World, b: World): boolean {
  return a.moonOf === b.id || b.moonOf === a.id || (a.moonOf !== undefined && a.moonOf === b.moonOf);
}

/** Der Weg einer Reise im System (`/route`, `/distance`, 2026-12-07c): Start- und Zielpunkt in km vom Stern und die Länge. */
export interface SystemRoute {
  readonly from: Vec;
  readonly to: Vec;
  readonly km: number;
}

function worldsOf(hexes: readonly Hex[], from: string, to: string): { readonly hex: Hex; readonly a: World; readonly b: World } {
  const hex = hexById(hexes, hexIdOfWorld(from));
  const a = worldById(hexes, from);
  const b = worldById(hexes, to);
  if (!hex || !a || !b || hexIdOfWorld(from) !== hexIdOfWorld(to)) throw new DomainError('Eine Reise im System führt zu einer Welt desselben Systems.');
  if (!hex.system) throw new DomainError('Ohne Sternsystem gibt es keine Reise im System.');
  return { hex, a, b };
}

/** Der Weg, wenn die Reise `seconds` dauert: vom Ort der Abflugwelt beim Abflug zum Ort der Zielwelt bei der Ankunft. */
function routeFor(hex: Hex, a: World, b: World, t0: number, seconds: number): SystemRoute {
  const from = positionOf(hex, a, t0);
  const to = positionOf(hex, b, t0 + seconds);
  if (sameHost(a, b) || from === undefined || to === undefined) {
    // Mond und Welt reisen miteinander; ohne Startwinkel (vor dem Nachwürfeln) gilt der Bahnabstand.
    const km = orbitGap(hex, a, b);
    const at = from ?? { x: 0, y: 0 };
    return { from: at, to: to ?? at, km };
  }
  return { from, to, km: Math.hypot(to.x - from.x, to.y - from.y) };
}

/**
 * Die Reise im System in der Ebene (2026-12-07c): der gerade Weg vom Ort der Abflugwelt am Anfang des
 * Abflugtags zum Ort, an dem die Zielwelt bei der Ankunft steht; die Dauer nach den Charts S. 8,
 * T = 2·√(D/A). Weil Weg und Dauer voneinander abhängen, sucht die App die Dauer, bei der beide
 * zusammenpassen (ohne Zufall). Zwischen Mond und Welt gilt der Bahnabstand.
 */
export function systemRoute(hexes: readonly Hex[], from: string, to: string, day: number, g: number): SystemRoute {
  const { hex, a, b } = worldsOf(hexes, from, to);
  const t0 = secondsAtDay(day);
  const accel = g * 10;
  let route = routeFor(hex, a, b, t0, 0);
  if (sameHost(a, b)) return route;
  for (let i = 0; i < 60; i++) {
    const seconds = 2 * Math.sqrt((route.km * 1000) / accel);
    const next = routeFor(hex, a, b, t0, seconds);
    const settled = Math.abs(next.km - route.km) < 1;
    route = next;
    if (settled) break;
  }
  return route;
}

/** `/distance` in km, wenn die Gruppe am Tag `day` mit `g` G abfliegt (2026-12-07c). */
export function systemDistance(hexes: readonly Hex[], from: string, to: string, day: number, g: number): number {
  return systemRoute(hexes, from, to, day, g).km;
}

/** Der Weg einer gespeicherten Reise im System: aus Abflugtag und Dauer (`hours`), also ohne die G von damals. */
export function journeyRoute(hexes: readonly Hex[], journey: Pick<SystemJourney, 'from' | 'to' | 'day' | 'hours'>): SystemRoute {
  const { hex, a, b } = worldsOf(hexes, journey.from, journey.to);
  return routeFor(hex, a, b, secondsAtDay(journey.day ?? START_DAY), journey.hours * 3600);
}

/**
 * `Voyage./position` (2026-12-07c): wo die Reise nach `days` Reisetagen steht, in km vom Stern;
 * beschleunigt bis zur Mitte, dann gebremst. Nach der Ankunft am Zielpunkt.
 */
export function journeyPositionAt(route: SystemRoute, hours: number, days: number): Vec {
  const total = hours * 3600;
  const tau = Math.min(Math.max(days * 86_400, 0), total);
  const half = total / 2;
  // Mit gleichmäßiger Beschleunigung: zurückgelegter Anteil s/D = 2(τ/T)² bis zur Mitte, danach 1 − 2(1 − τ/T)².
  const f = total <= 0 ? 1 : tau <= half ? 2 * (tau / total) ** 2 : 1 - 2 * (1 - tau / total) ** 2;
  if (f >= 1) return route.to;
  return { x: route.from.x + (route.to.x - route.from.x) * f, y: route.from.y + (route.to.y - route.from.y) * f };
}

/** Die Flugzeit in Stunden, aufgerundet: T = 2·√(D/A), D in m, A in m/s² (1 G = 10 m/s²; Charts S. 8). */
export function flightHours(km: number, g: number): number {
  return Math.max(1, Math.ceil((2 * Math.sqrt((km * 1000) / (g * 10))) / 3600));
}

/** `/days`: so viele Tage vergehen, die Stunden auf volle Tage aufgerundet, mindestens einer (Owner). */
export function journeyDays(hours: number): number {
  return Math.max(1, Math.ceil(hours / 24));
}

/** Mit wie vielen G die Gruppe reist: mit Ticket 1 G, mit dem eigenen Schiff oder Small Craft sein Manöverantrieb. */
export function journeyG(campaign: Campaign, mode: SystemJourneyMode, craft?: string): number {
  if (mode === 'ticket') return TICKET_G;
  return shipDesignOf((mode === 'craft' && craft !== undefined ? shipById(campaign, craft) : activeShip(campaign)).design).maneuver;
}

/**
 * Die Small Craft, mit denen die Gruppe jetzt im System reisen kann (2026-11-21b): gelandet an ihrem
 * Ort oder an Bord des Mutterschiffs, bei dem sie steht.
 */
export function journeyCraft(campaign: Campaign): readonly Ship[] {
  const ship = shipOf(campaign);
  if (ship === undefined || campaign.location === undefined) return [];
  return craftOf(campaign, ship.id).filter((c) => !whereIs(campaign, c)?.inOrbit && (c.aboard || c.place !== undefined) && shipDepartureBlocker(campaign, c) === undefined);
}

/** Hat die Welt einen Raumhafen: die Hauptwelt einen Starport A–E, eine Nebenwelt einen Spaceport F–H? */
function hasPort(hexes: readonly Hex[], id: string): boolean {
  const hex = hexById(hexes, hexIdOfWorld(id));
  const world = worldById(hexes, id);
  if (!hex || !world) return false;
  if (world.id === hex.main) return world.uwp.starport !== undefined && world.uwp.starport >= 10 && world.uwp.starport <= 14;
  return world.spaceport !== undefined && world.spaceport !== 'Y';
}

/** Der Preis der Tickets für alle Reisenden. */
export function ticketCost(campaign: Campaign, to: string): number {
  const from = campaign.location?.world;
  if (from === undefined) return 0;
  return flightHours(systemDistance(campaign.hexes, from, to, dayOf(campaign), TICKET_G), TICKET_G) * TICKET_RATE * travellersOf(campaign).length;
}

/** Kann die Welt Ziel einer Reise im System sein? Welten, kleine Welten, Gürtel und Monde, keine Gasriesen und Ringe. */
export function isSystemDestination(world: World): boolean {
  return canArriveAt(world);
}

/** Warum die Gruppe nicht so nach `to` reisen kann; `undefined`, wenn sie kann. */
export function systemJourneyBlocker(campaign: Campaign, to: string, mode: SystemJourneyMode, craft?: string): string | undefined {
  const from = campaign.location?.world;
  if (from === undefined) return 'Die Gruppe ist auf keiner Welt; erst den Aufenthaltsort wählen.';
  if (from === to) return 'Die Gruppe ist schon hier.';
  const target = worldById(campaign.hexes, to);
  if (!target || hexIdOfWorld(from) !== hexIdOfWorld(to)) return 'Eine Reise im System führt zu einer Welt desselben Systems.';
  if (!isSystemDestination(target)) return 'Auf einem Gasriesen oder Ring kann man nicht ankommen.';
  if (!hexById(campaign.hexes, hexIdOfWorld(to))?.system) return 'Ohne Sternsystem gibt es keine Reise im System.';
  if (campaign.encounters.some((e) => !e.ended)) return 'Während einer laufenden Begegnung reist man nicht.';
  if (campaign.trip) return 'Erst die Fahrt beenden, dann reisen.';
  if (campaign.flight) return 'Erst landen, dann reisen.';
  if (travellersOf(campaign).length === 0) return 'Es gibt keinen lebenden Charakter, der reisen könnte.';
  if (mode === 'ship') return shipOf(campaign) === undefined ? 'Die Gruppe hat kein Schiff.' : shipDepartureBlocker(campaign);
  if (mode === 'craft') return journeyCraft(campaign).some((c) => c.id === craft) ? undefined : 'Mit diesem Beiboot kann die Gruppe von hier nicht reisen.';
  const port = portDepartureBlocker(campaign);
  if (port) return port;
  if (!hasPort(campaign.hexes, from) && !hasPort(campaign.hexes, to)) return 'Ein Ticket gibt es nur, wenn Start oder Ziel einen Raumhafen hat.';
  const cost = ticketCost(campaign, to);
  if (cost > fundsOf(campaign)) return `Die Tickets kosten Cr ${cost.toLocaleString('de-DE')}, in der Kasse ist Cr ${fundsOf(campaign).toLocaleString('de-DE')}.`;
  return undefined;
}

/**
 * Die Gruppe reist zu einer anderen Welt desselben Systems (2026-11-20d): mit Ticket (eine Buchung
 * `ticket`) oder mit dem eigenen Schiff. Danach sind `/days` Tage vergangen, ohne
 * Pflicht-Begegnungen, und die Gruppe ist auf der Zielwelt (ohne Stadt und Feld).
 */
export function travelInSystem(campaign: Campaign, to: string, mode: SystemJourneyMode, clock: Clock, craft?: string, departureRoll?: Dice): Campaign {
  const blocker = systemJourneyBlocker(campaign, to, mode, craft);
  if (blocker) throw new DomainError(blocker);
  // Mit Ticket oder Beiboot bleibt das eigene Schiff, wo es steht (2026-11-21, 2026-11-21b).
  // Eigene Fahrzeuge fliegen mit dem eigenen Schiff oder Beiboot mit, mit Ticket bleiben sie hier (2026-12-10).
  campaign = mode === 'ship' ? parkVehicles(campaign, true) : leaveShipBehind(parkVehicles(campaign, mode === 'craft'));
  const from = campaign.location!.world;
  const travellers = travellersOf(campaign).map((c) => c.id);
  const today = dayOf(campaign);
  const g = journeyG(campaign, mode, craft);
  const hours = flightHours(systemDistance(campaign.hexes, from, to, today, g), g);
  const ship = mode === 'ship' ? shipOf(campaign)! : mode === 'craft' ? shipById(campaign, craft!) : undefined;
  const journey: SystemJourney = { kind: 'systemJourney', at: clock.now(), day: today, from, to, hours, travellers, ...(ship ? { ship: ship.id } : {}), ...(departureRoll ? { departureRoll } : {}) };
  const index = campaign.log.length;
  const cost = mode === 'ticket' ? hours * TICKET_RATE * travellers.length : 0;
  const after: Campaign = {
    ...campaign,
    bookings: cost > 0 ? [...campaign.bookings, { at: clock.now(), kind: 'ticket', amount: -cost, text: `Ticket, ${travellers.length} Reisende`, ticketFor: index }] : campaign.bookings,
    // Unterwegs ist das eigene Schiff oder Beiboot bei der Gruppe, an keinem Ort (2026-11-22c).
    ships: ship ? campaign.ships.map((s) => (s.id === ship.id ? without(s, 'place', 'berthedSince', 'aboard', 'inOrbit') : s)) : campaign.ships,
    log: [...campaign.log, journey],
  };
  // Die Reise ist unterwegs; die Gruppe lässt ihre Tage mit „Weiterreisen“ vergehen; am Ziel wählt sie den Landeplatz.
  return startVoyage(after, index);
}

/** Prüft eine Reise im System aus der Kampagnendatei: Welten im selben System, Stunden, Reisende, Schiff. */
export function checkSystemJourney(campaign: Campaign, journey: SystemJourney): void {
  if (!worldById(campaign.hexes, journey.from) || !worldById(campaign.hexes, journey.to)) throw new DomainError('Eine Reise im System verweist auf eine Welt, die es nicht gibt.');
  if (hexIdOfWorld(journey.from) !== hexIdOfWorld(journey.to) || journey.from === journey.to) throw new DomainError('Eine Reise im System führt zu einer anderen Welt desselben Systems.');
  if (!Number.isInteger(journey.hours) || journey.hours < 1) throw new DomainError('Eine Reise im System dauert mindestens eine Stunde.');
  for (const id of journey.travellers) if (!campaign.characters.some((c) => c.id === id)) throw new DomainError(`Eine Reise im System verweist auf ${id}, der kein Charakter der Kampagne ist.`);
  if (journey.ship !== undefined && !campaign.ships.some((s) => s.id === journey.ship)) throw new DomainError('Eine Reise im System verweist auf ein Schiff, das es nicht gibt.');
}
