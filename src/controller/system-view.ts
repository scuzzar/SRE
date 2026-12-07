import {
  activeVoyage,
  dayStart,
  flightTime,
  hexById,
  hexId,
  hexIdOfWorld,
  isWorld,
  journeyPositionAt,
  journeyRoute,
  jumpLimitsOf,
  orbitKmOf,
  orbitNumberOf,
  positionOf,
  radiusOf,
  shipOf,
  starName,
  voyageEntry,
  whereIs,
  zonesOf,
  type Campaign,
  type Hex,
  type Vec,
  type World,
  type WorldKind,
  uwpCode,
} from '../model';
import { bodyName } from './space-view';
import { codeOf, orbitWords, placeOf, systemLook, type WorldLook } from './world-view';

// Die Systemkarte (Domänenmodell 2026-12-07, GUI-Handbuch *Zoomstufen und Systemkarte*): das ganze
// System auf einem Bildschirm. Um den Stern verdichtet nach Bahnnummer, um jede Welt linear. Orte um
// den Stern stehen deshalb als Bahnnummer und Winkel da (`SystemPoint`); wie weit eine Bahnnummer auf
// dem Bildschirm ist und wie der Zoom wirkt, entscheidet die View.

/** Ein Ort um den Stern auf der verdichteten Karte: die Bahnnummer seines Abstands (vor Bahn 0 bis −1) und der Winkel gegen den Uhrzeigersinn im Bogenmaß. */
export interface SystemPoint {
  readonly orbit: number;
  readonly angle: number;
}

/** Ein Stern der Systemkarte: der Hauptstern in der Mitte, nahe Begleiter daneben, Begleiter mit Bahn auf ihr, ferne als Pfeil am Rand. */
export interface SystemStarView {
  readonly name: string;
  readonly type: string;
  readonly place: 'primary' | 'close' | 'orbit' | 'far';
  /** Auf seiner Bahn: wo er steht; fern: die Richtung des Pfeils. */
  readonly at: SystemPoint | undefined;
  /** Fern: der Abstand in AU. */
  readonly au: number | undefined;
}

/** Ein Körper der Systemkarte: Welt, Gasriese, Gürtel, kleine Welt, Mond oder Ring. */
export interface SystemMapBody {
  readonly id: string;
  readonly name: string;
  readonly kind: WorldKind;
  readonly main: boolean;
  /** Ein Mond oder Ring: die Welt, um die er kreist. */
  readonly moonOf: string | undefined;
  /** Wo die Welt um den Stern steht; ein Mond oder Ring: wo seine Welt steht. */
  readonly at: SystemPoint;
  /** Ein Mond: sein Ort um seine Welt in km (linear), sein Bahnradius in km. */
  readonly local: Vec | undefined;
  readonly localOrbit: number | undefined;
  /** Ein Ring: das Band um seine Welt in km. */
  readonly band: { readonly inner: number; readonly outer: number } | undefined;
  /** Radius in km, wo es einen gibt. */
  readonly radius: number | undefined;
  /** 100 Durchmesser in km (die äußere Sprunggrenze); ohne Körper keine. Ab dieser Größe auf dem Bildschirm wird die Systemkarte zur Raumkarte. */
  readonly limit: number | undefined;
  readonly look: WorldLook | undefined;
  /** UWP bzw. Code der Welt, Gasriesen und Ringe keinen. */
  readonly code: string | undefined;
  /** Basen und Einrichtungen in Kürzeln („N S“). */
  readonly bases: string | undefined;
  /** Die Welt hat eine Raumkarte (alle außer Ringen). */
  readonly space: boolean;
  /** Art, Schwerkraft, Basen und Einrichtungen in Worten, für die Liste *Orte*. */
  readonly detail: string | undefined;
  /** Die Welt hat schon einen Globus. */
  readonly globe: boolean;
  /** Auf der Welt leben Menschen (Bevölkerung über 0): ihr Name steht immer da, in Gold (Owner 2026-12-07). */
  readonly populated: boolean;
}

/** Eine Reise im System auf der Karte (2026-12-07c): der Weg als Punkte und das Schiff mit der Gruppe, wo es nach den Reisetagen steht. */
export interface SystemRouteView {
  readonly from: string;
  readonly to: string;
  /** Der gerade Weg, als Punkte auf der verdichteten Karte (dort leicht gebogen). */
  readonly points: readonly SystemPoint[];
  /** Wo das Schiff steht. */
  readonly ship: SystemPoint;
  /** Wie viele Tage es noch dauert; angekommen 0. */
  readonly daysLeft: number;
}

/** Eine Zeile der Liste *Orte* (wie früher der Reiter System der Weltkarte): eine Bahn um den Hauptstern mit ihrer Welt und deren Monden. */
export interface SystemPlaceRow {
  readonly orbit: string;
  readonly distance: string;
  readonly zone: string;
  /** Die Welt auf der Bahn; fehlt bei einer leeren Bahn oder einem Begleitstern (dann steht `label` da). */
  readonly body: string | undefined;
  readonly label: string | undefined;
  readonly moons: readonly string[];
}

export interface SystemMapView {
  readonly hex: string;
  readonly title: string;
  readonly stars: readonly SystemStarView[];
  /** Die erste verfügbare Bahn und die bewohnbare Bahn (Table of Zones), wo es sie gibt. */
  readonly firstOrbit: number;
  readonly habitableOrbit: number | undefined;
  /** Die Bahnen um den Hauptstern, von innen nach außen; leere gestrichelt. */
  readonly orbits: readonly { readonly orbit: number; readonly empty: boolean }[];
  /** Die äußerste Bahn (für den Maßstab ganz herausgezoomt). */
  readonly outer: number;
  /** Die größte Mondbahn des Systems in km (für den linearen Maßstab um jede Welt). */
  readonly maxMoonKm: number;
  readonly bodies: readonly SystemMapBody[];
  /** Die gewählte Welt (deren Weltkarte im Blatt steht). */
  readonly selected: string | undefined;
  /** Die Welt der Gruppe, wenn sie in diesem System ist und nicht unterwegs. */
  readonly party: string | undefined;
  /** Die Welt des eigenen Schiffs, wenn es in diesem System und nicht bei der Gruppe steht. */
  readonly ship: string | undefined;
  /** Eine Reise im System unterwegs in diesem System. */
  readonly route: SystemRouteView | undefined;
  /** Der laufende Systemflug: seine Welt. Solange er läuft, bleibt die Systemkarte bei ihr. */
  readonly flight: string | undefined;
  /** Die Sterne in Worten: „F0 V Hauptstern · M5 V fern, 1.400 AU“. */
  readonly starLine: string;
  /** Die Liste *Orte*: jede Bahn um den Hauptstern von innen nach außen. */
  readonly rows: readonly SystemPlaceRow[];
}

const FACILITY_SHORT: Record<string, string> = { naval: 'N', scout: 'S', farming: 'F', mining: 'B', colony: 'K', research: 'L', military: 'M' };

/** Der Winkel eines Ortes um den Stern. */
function pointOf(p: Vec): SystemPoint {
  return { orbit: orbitNumberOf(Math.hypot(p.x, p.y)), angle: Math.atan2(p.y, p.x) };
}

/** UWP einer Welt der Systemkarte: die Hauptwelt wie im Subsektor, Nebenwelten wie auf der Weltkarte. */
function systemCode(hex: Hex, world: World): string | undefined {
  return world.id === hex.main ? uwpCode(world.uwp) : codeOf(world);
}

function bodyOfMap(hex: Hex, world: World, t: number): SystemMapBody | undefined {
  const host = world.moonOf === undefined ? world : hex.worlds.find((w) => w.id === world.moonOf);
  if (!host) return undefined;
  const hostAt = positionOf(hex, host, t);
  if (!hostAt) return undefined;
  const moon = world.moonOf !== undefined;
  const own = moon && world.kind !== 'ring' ? positionOf(hex, world, t) : undefined;
  const unit = radiusOf(host) ?? 0;
  const mainBases = [...(hex.navalBase ? ['naval'] : []), ...(hex.scoutBase ? ['scout'] : [])];
  const bases = [...(world.id === hex.main ? mainBases : (world.bases ?? [])), ...(world.facilities ?? [])].map((b) => FACILITY_SHORT[b] ?? '').filter((s) => s !== '');
  return {
    id: world.id,
    name: bodyName(hex, world),
    kind: world.kind,
    main: world.id === hex.main,
    moonOf: world.moonOf,
    at: pointOf(hostAt),
    local: own ? { x: own.x - hostAt.x, y: own.y - hostAt.y } : undefined,
    localOrbit: moon && world.kind !== 'ring' ? orbitKmOf(hex, world) : undefined,
    band: world.kind === 'ring' ? { inner: ((world.orbit ?? 0) + 0.2) * unit, outer: ((world.orbit ?? 0) + 0.8) * unit } : undefined,
    radius: radiusOf(world),
    limit: jumpLimitsOf(world)[1],
    look: systemLook(hex, world),
    code: systemCode(hex, world),
    bases: bases.length > 0 ? bases.join(' ') : undefined,
    space: world.kind !== 'ring',
    detail: placeOf(hex, world, false),
    globe: world.map !== undefined,
    populated: (world.uwp.population ?? 0) > 0,
  };
}

/** Ein fester Winkel für einen Begleitstern auf seiner Bahn (Sterne haben keinen Startwinkel). */
const starAngle = (i: number) => 0.8 + i * 2.4;

/** Die Systemkarte eines Feldes; ohne fertiges System keine. */
export function systemMapView(campaign: Campaign, hexId: string, selected: string | undefined): SystemMapView | undefined {
  const hex = hexById(campaign.hexes, hexId);
  if (!isWorld(hex) || !hex.system) return undefined;
  const system = hex.system;
  const primary = system.stars[0]!;
  const zones = zonesOf(primary);
  const flightHere = campaign.flight !== undefined && hexIdOfWorld(campaign.flight.world) === hexId ? campaign.flight : undefined;
  const t = flightHere ? flightTime(campaign, flightHere) : dayStart(campaign.day);
  const bodies = hex.worlds.map((w) => bodyOfMap(hex, w, t)).filter((b) => b !== undefined);

  const stars: SystemStarView[] = system.stars.map((star, i) => {
    const place = i === 0 ? 'primary' : star.close ? 'close' : star.farAu !== undefined ? 'far' : 'orbit';
    const at = place === 'orbit' && star.orbit !== undefined ? { orbit: star.orbit, angle: starAngle(i) } : place === 'far' ? { orbit: 0, angle: starAngle(i) } : undefined;
    return { name: starName(star), type: star.type, place, at, au: star.farAu };
  });

  const orbits = new Map<number, boolean>();
  for (const w of hex.worlds) if (w.moonOf === undefined && w.orbit !== undefined) orbits.set(w.orbit, false);
  for (const o of system.emptyOrbits) if (!orbits.has(o)) orbits.set(o, true);
  for (const s of system.stars.slice(1)) if (s.orbit !== undefined && !orbits.has(s.orbit)) orbits.set(s.orbit, false);
  const sorted = [...orbits.entries()].sort((a, b) => a[0] - b[0]).map(([orbit, empty]) => ({ orbit, empty }));

  const moonKm = bodies.map((b) => b.localOrbit ?? b.band?.outer ?? 0);
  const voyage = campaign.voyage === undefined ? undefined : voyageEntry(campaign, activeVoyage(campaign));
  const inSystem = voyage?.kind === 'systemJourney' && hexIdOfWorld(voyage.from) === hexId ? voyage : undefined;
  let route: SystemRouteView | undefined;
  if (inSystem) {
    const way = journeyRoute(campaign.hexes, inSystem);
    const days = activeVoyage(campaign).days;
    const points: SystemPoint[] = [];
    for (let k = 0; k <= 32; k++) points.push(pointOf({ x: way.from.x + ((way.to.x - way.from.x) * k) / 32, y: way.from.y + ((way.to.y - way.from.y) * k) / 32 }));
    const total = Math.max(1, Math.ceil(inSystem.hours / 24));
    route = { from: inSystem.from, to: inSystem.to, points, ship: pointOf(journeyPositionAt(way, inSystem.hours, days)), daysLeft: Math.max(0, total - days) };
  }

  const partyWorld = campaign.location?.world;
  const party = route === undefined && partyWorld !== undefined && hexIdOfWorld(partyWorld) === hexId ? partyWorld : undefined;
  const own = shipOf(campaign);
  const shipWorld = own ? whereIs(campaign, own)?.place?.world : undefined;
  const ship = shipWorld !== undefined && hexIdOfWorld(shipWorld) === hexId && shipWorld !== party && route === undefined ? shipWorld : undefined;

  const rows: { orbit: number; row: SystemPlaceRow }[] = [];
  for (const w of hex.worlds) {
    if (w.moonOf !== undefined || w.orbit === undefined) continue;
    const moons = hex.worlds.filter((m) => m.moonOf === w.id).sort((a, b) => (a.orbit ?? 0) - (b.orbit ?? 0)).map((m) => m.id);
    rows.push({ orbit: w.orbit, row: { ...orbitWords(hex, w.orbit), body: w.id, label: undefined, moons } });
  }
  for (const o of system.emptyOrbits) rows.push({ orbit: o, row: { ...orbitWords(hex, o), body: undefined, label: 'leere Bahn', moons: [] } });
  for (const star of system.stars.slice(1)) if (star.orbit !== undefined) rows.push({ orbit: star.orbit, row: { ...orbitWords(hex, star.orbit), body: undefined, label: `Begleitstern ${starName(star)}`, moons: [] } });
  const au = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
  const starLine = system.stars
    .map((star, i) => `${starName(star)} ${i === 0 ? 'Hauptstern' : star.close ? 'nah am Hauptstern' : star.farAu !== undefined ? `fern, ${au.format(star.farAu)} AU` : `Bahn ${star.orbit}`}`)
    .join(' · ');

  const mainName = bodies.find((b) => b.main)?.name ?? hex.main;
  return {
    hex: hexId,
    title: `System ${mainName} · ${hexId}`,
    stars,
    firstOrbit: zones.firstOrbit,
    habitableOrbit: zones.habitableOrbit,
    orbits: sorted,
    outer: Math.max(zones.habitableOrbit ?? 0, ...sorted.map((o) => o.orbit), ...bodies.map((b) => b.at.orbit), 1),
    maxMoonKm: Math.max(1, ...moonKm),
    bodies,
    selected,
    party,
    ship,
    route,
    flight: flightHere?.world,
    starLine,
    rows: rows.sort((a, b) => a.orbit - b.orbit).map((r) => r.row),
  };
}

// --- Zoomstufen ------------------------------------------------------------------------------------

/** Was die Knöpfe der Zoomstufen vom Zustand des Controllers brauchen. */
export interface ZoomState {
  readonly world?: { readonly column: number; readonly row: number; readonly id?: string } | undefined;
  readonly selected?: { readonly column: number; readonly row: number } | undefined;
  readonly system?: { readonly hex: string } | undefined;
  readonly space?: { readonly world: string } | undefined;
  readonly globe?: unknown;
}

/** Die Knöpfe der Zoomstufen (2026-12-07): welche Stufe offen ist und warum ein Knopf gerade nicht geht. */
export interface ZoomView {
  readonly level: 'sector' | 'system' | 'globe';
  readonly sector: string | undefined;
  readonly system: string | undefined;
  readonly globe: string | undefined;
}

/** Die Welt der offenen Weltkarte (die Hauptwelt, wenn keine Nebenwelt gewählt ist). */
function openWorldOf(campaign: Campaign, world: NonNullable<ZoomState['world']>): string | undefined {
  if (world.id !== undefined) return world.id;
  return hexById(campaign.hexes, hexId(world.column, world.row))?.main;
}

/** Welches System der Knopf „System“ zeigt: das des Systemflugs, sonst der offenen Weltkarte, des gewählten Feldes, der offenen Systemkarte, der Gruppe. */
export function systemTarget(campaign: Campaign, state: ZoomState): string | undefined {
  if (campaign.flight) return hexIdOfWorld(campaign.flight.world);
  const open = state.world && openWorldOf(campaign, state.world);
  if (open !== undefined) return hexIdOfWorld(open);
  if (state.selected) return hexId(state.selected.column, state.selected.row);
  if (state.system) return state.system.hex;
  const at = campaign.location?.world ?? (campaign.voyage === undefined ? undefined : voyageEntry(campaign).from);
  return at === undefined ? undefined : hexIdOfWorld(at);
}

/** Welche Welt der Knopf „Globus“ zeigt: die der offenen Weltkarte, sonst die Hauptwelt des gewählten Feldes, sonst die der Gruppe. */
export function globeTarget(campaign: Campaign, state: ZoomState): string | undefined {
  const open = state.world && openWorldOf(campaign, state.world);
  if (open !== undefined) return open;
  if (state.selected) return hexById(campaign.hexes, hexId(state.selected.column, state.selected.row))?.main;
  const at = campaign.location?.world;
  if (at !== undefined && (state.system === undefined || hexIdOfWorld(at) === state.system.hex)) return at;
  return state.system ? hexById(campaign.hexes, state.system.hex)?.main : undefined;
}

const NO_SURFACE: Partial<Record<WorldKind, string>> = {
  giant: 'Ein Gasriese hat keine Oberfläche',
  belt: 'Ein Gürtel hat keinen Globus',
  ring: 'Ein Ring hat keinen Globus',
};

/** Warum ein Knopf der Zoomstufen gerade nicht geht. */
export function zoomBlockers(campaign: Campaign, state: ZoomState): Omit<ZoomView, 'level'> {
  const flying = campaign.flight ? 'Erst den Systemflug beenden' : undefined;
  const systemHex = systemTarget(campaign, state);
  const hex = systemHex === undefined ? undefined : hexById(campaign.hexes, systemHex);
  const system = systemHex === undefined ? 'Erst ein System wählen' : !isWorld(hex) || !hex.system ? 'Hier gibt es kein Sternsystem' : undefined;
  const globeId = globeTarget(campaign, state);
  const world = globeId === undefined ? undefined : campaign.hexes.find((h) => h.worlds.some((w) => w.id === globeId))?.worlds.find((w) => w.id === globeId);
  const globe = flying ?? (world === undefined ? 'Erst eine Welt wählen' : NO_SURFACE[world.kind]);
  return { sector: flying, system, globe };
}

export function zoomView(campaign: Campaign, state: ZoomState): ZoomView {
  const level = state.space || state.system ? 'system' : state.globe && state.world ? 'globe' : 'sector';
  return { level, ...zoomBlockers(campaign, state) };
}
