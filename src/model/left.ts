// Zurücklassen (Domänenmodell: Possession.leftAt, Possession.leftIn, Ship./stowage; siehe
// docs/modell/shop.md, *Zurücklassen*, 2026-12-10): Besitz der Gruppe, der nicht bei ihr ist, an einem
// Ort der Oberfläche oder in einem eigenen Schiff, und der Platz, den Gepäck und Zurückgelassenes im
// Laderaum belegen. Abgestellte Fahrzeuge der Fahrt sind ein Fall davon (`trip.ts`).

import { livingCharacters, possessionKey, withGroup, type Campaign, type Possession } from './campaign';
import { DomainError } from './errors';
import { shipDepartureBlocker } from './landing';
import { placeCell, samePlace, type Place } from './place';
import { itemOf } from './reference';
import { vesselsOf, whereIs, type Ship } from './ship';
import { addToStash, isPc } from './stash';
import { vehicleOfItem } from './vehicle';

/** Was in die Kabine kommt und keinen Laderaum braucht, in Tonnen je Schiff (Owner, 10. Dezember 2026). */
export const CABIN_TONS = 0.5;

/** Ohne `leftAt` und `leftIn`: der Besitz bei der Gruppe. */
function atGroup(p: Possession): Possession {
  return Object.fromEntries(Object.entries(p).filter(([key]) => key !== 'leftAt' && key !== 'leftIn')) as unknown as Possession;
}

/** Ob die Gruppe in dieser Einheit des Systemflugs sitzt bzw. das Beiboot darin an Bord ist. */
function inFlightUnit(campaign: Campaign, ship: Ship): boolean {
  const party = campaign.flight?.party;
  return party !== undefined && (ship.id === party || whereIs(campaign, ship)?.id === party);
}

/**
 * Ob die Gruppe beim Schiff ist (Owner, 10. Dezember 2026): Es liegt an ihrem Aufenthaltsort (auch am
 * Highport) oder sie sitzt darin, auch im Systemflug und unterwegs auf einer Reise. Nicht in der Umlaufbahn.
 */
export function atShip(campaign: Campaign, ship: Ship): boolean {
  if (ship.retired) return false;
  if (campaign.flight !== undefined) return inFlightUnit(campaign, ship);
  const where = whereIs(campaign, ship);
  if (where === undefined || where.inOrbit) return false;
  return shipDepartureBlocker(campaign, ship) === undefined;
}

/** Die eigenen Schiffe, bei denen die Gruppe ist: zuerst das aktive, dann seine Beiboote. */
export function shipsAtGroup(campaign: Campaign): readonly Ship[] {
  return vesselsOf(campaign).filter((v) => atShip(campaign, v));
}

/**
 * Das Schiff, in dessen Laderaum das Gepäck der Gruppe zählt: im Systemflug das, in dem sie sitzt;
 * sonst das aktive Schiff, wenn sie bei ihm ist, sonst ein Beiboot, bei dem sie ist und das nicht an Bord liegt.
 */
export function groupShip(campaign: Campaign): Ship | undefined {
  if (campaign.flight !== undefined) return vesselsOf(campaign).find((v) => v.id === campaign.flight!.party);
  return shipsAtGroup(campaign).find((v) => !v.aboard);
}

/** Wie viele Tonnen ein Besitz an Bord belegt: ein Fahrzeug seine Tonnage, sonst das Gewicht, 1000 kg = 1 t. */
export function stowedTonsOf(p: Pick<Possession, 'of' | 'count'>): number {
  const vehicle = vehicleOfItem(p.of);
  if (vehicle !== undefined) return (vehicle.tons ?? 0) * p.count;
  return ((itemOf(p.of).weight ?? 0) * p.count) / 1000;
}

/** Die Tonnen, die das Gepäck bei der Gruppe belegt, mit allem, was die lebenden SC ausgerüstet haben. */
function groupTons(campaign: Campaign): number {
  const stash = campaign.stash.filter(withGroup).reduce((sum, p) => sum + stowedTonsOf(p), 0);
  const worn = livingCharacters(campaign)
    .filter(isPc)
    .reduce((sum, c) => sum + c.possessions.reduce((s, p) => s + stowedTonsOf(p), 0), 0);
  return stash + worn;
}

/**
 * `Ship./stowage`: die Tonnen, die Zurückgelassenes im Schiff und, solange die Gruppe bei ihm ist, ihr
 * Gepäck im Laderaum belegen, über die 0,5 t hinaus, die in die Kabine kommen.
 */
export function stowageOf(campaign: Campaign, ship: Ship): number {
  const inside = campaign.stash.filter((p) => p.leftIn === ship.id).reduce((sum, p) => sum + stowedTonsOf(p), 0);
  const group = groupShip(campaign)?.id === ship.id ? groupTons(campaign) : 0;
  return Math.max(0, Math.round((inside + group - CABIN_TONS) * 100) / 100);
}

/** Ob die Gruppe an diesem Ort der Oberfläche ist (nicht im Systemflug und nicht zwischen den Welten). */
export function groupAt(campaign: Campaign, place: Place): boolean {
  return leaveHereBlocker(campaign) === undefined && sameSpot(campaign, place, campaign.location!);
}

/** Ob zwei Orte derselbe Ort der Oberfläche sind; eine Stadt und ihr Feld gelten als gleich. */
function sameSpot(campaign: Campaign, a: Place, b: Place): boolean {
  if (samePlace(a, b)) return true;
  if (a.world !== b.world) return false;
  const cell = placeCell(campaign.hexes, a);
  return cell !== undefined && cell === placeCell(campaign.hexes, b);
}

/** Wo die Gruppe etwas zurücklassen kann: ihr Aufenthaltsort mit Feld oder Stadt; sonst der Grund. */
export function leaveHereBlocker(campaign: Campaign): string | undefined {
  if (campaign.flight !== undefined) return 'Im Systemflug ist die Gruppe auf keinem Feld.';
  if (campaign.voyage !== undefined) return 'Unterwegs zwischen den Welten ist die Gruppe auf keinem Feld.';
  const at = campaign.location;
  if (at === undefined || (at.cell === undefined && at.city === undefined)) return 'Die Gruppe steht nicht auf einem Feld oder in einer Stadt.';
  return undefined;
}

/**
 * Wo ein zurückgelassener Besitz abzuholen ist: der Ort, an dem er liegt, bzw. der Ort des Schiffs, in
 * dem er liegt, wenn es dort gelandet ist oder angedockt hat; `undefined`, wenn er nicht an einem Ort
 * der Oberfläche zu holen ist (das Schiff kreist oder ist bei der Gruppe ohne eigenen Ort).
 */
export function pickUpPlace(campaign: Campaign, p: Possession): Place | undefined {
  if (p.leftAt !== undefined) return p.leftAt;
  if (p.leftIn === undefined) return undefined;
  const ship = campaign.ships.find((s) => s.id === p.leftIn);
  const where = ship === undefined || ship.retired ? undefined : whereIs(campaign, ship);
  if (where === undefined || where.inOrbit) return undefined;
  const place = where.place ?? campaign.location;
  return place !== undefined && (place.cell !== undefined || place.city !== undefined) ? place : undefined;
}

/** Warum die Gruppe diesen zurückgelassenen Besitz jetzt nicht abholen kann; `undefined`, wenn sie kann. */
export function pickUpBlocker(campaign: Campaign, p: Possession): string | undefined {
  if (withGroup(p)) return 'Das ist bei der Gruppe.';
  if (vehicleOfItem(p.of) !== undefined && campaign.trip !== undefined) return 'Während einer Fahrt holt die Fahrt die Fahrzeuge selbst ab.';
  if (p.leftIn !== undefined) {
    const ship = campaign.ships.find((s) => s.id === p.leftIn);
    if (ship === undefined || !atShip(campaign, ship)) return `Die Gruppe ist nicht bei ${ship?.name ?? 'dem Schiff'}.`;
    return undefined;
  }
  const blocker = leaveHereBlocker(campaign);
  if (blocker) return blocker;
  return sameSpot(campaign, p.leftAt!, campaign.location!) ? undefined : 'Das liegt an einem anderen Ort.';
}

/** Warum die Gruppe diesen Besitz nicht an diesem Ziel zurücklassen kann; `undefined`, wenn sie kann. */
export function leaveBlocker(campaign: Campaign, p: Possession, target: 'here' | { readonly ship: string }): string | undefined {
  if (!withGroup(p)) return 'Das ist schon zurückgelassen.';
  if (vehicleOfItem(p.of) !== undefined && campaign.trip !== undefined) return 'Während einer Fahrt bleiben Fahrzeuge, wo die Fahrt sie lässt.';
  if (target === 'here') return leaveHereBlocker(campaign);
  const ship = campaign.ships.find((s) => s.id === target.ship);
  if (ship === undefined || ship.retired || !vesselsOf(campaign).includes(ship)) return 'Das ist kein eigenes Schiff.';
  return atShip(campaign, ship) ? undefined : `Die Gruppe ist nicht bei ${ship.name}.`;
}

/** Nimmt `count` Stück des Besitzes mit diesem Schlüssel aus dem Gepäck und legt sie verändert wieder hinein. */
function move(campaign: Campaign, key: string, count: number, change: (p: Possession) => Possession, check: (p: Possession) => string | undefined): Campaign {
  const had = campaign.stash.find((p) => possessionKey(p) === key);
  if (had === undefined) throw new DomainError('Das ist nicht im Gepäck.');
  const blocker = check(had);
  if (blocker) throw new DomainError(blocker);
  if (!Number.isInteger(count) || count < 1 || count > had.count) throw new DomainError(`Es sind ${had.count} × ${itemOf(had.of).name}.`);
  const rest = campaign.stash.flatMap((p) => (p !== had ? [p] : p.count > count ? [{ ...p, count: p.count - count }] : []));
  return { ...campaign, stash: addToStash(rest, { ...change(had), count }) };
}

/** Lässt `count` Stück eines Besitzes bei der Gruppe hier (am Aufenthaltsort) oder in einem eigenen Schiff zurück. */
export function leave(campaign: Campaign, key: string, count: number, target: 'here' | { readonly ship: string }): Campaign {
  return move(
    campaign,
    key,
    count,
    (p) => (target === 'here' ? { ...atGroup(p), leftAt: campaign.location! } : { ...atGroup(p), leftIn: target.ship }),
    (p) => leaveBlocker(campaign, p, target),
  );
}

/** Holt `count` Stück eines zurückgelassenen Besitzes zurück zur Gruppe. */
export function pickUp(campaign: Campaign, key: string, count: number): Campaign {
  return move(campaign, key, count, atGroup, (p) => pickUpBlocker(campaign, p));
}

/** Was in diesen Schiffen liegt, kommt zurück ins Gepäck der Gruppe (verkauft, ersetzt oder von Hand ausgeblendet). */
export function releaseShips(campaign: Campaign, ids: ReadonlySet<string>): Campaign {
  if (!campaign.stash.some((p) => p.leftIn !== undefined && ids.has(p.leftIn))) return campaign;
  let stash: readonly Possession[] = campaign.stash.filter((p) => p.leftIn === undefined || !ids.has(p.leftIn));
  for (const p of campaign.stash) if (p.leftIn !== undefined && ids.has(p.leftIn)) stash = addToStash(stash, atGroup(p));
  return { ...campaign, stash };
}

/** Was in diesen Schiffen liegt, ist verloren (das Schiff ist zerstört). */
export function loseShips(campaign: Campaign, ids: ReadonlySet<string>): Campaign {
  if (!campaign.stash.some((p) => p.leftIn !== undefined && ids.has(p.leftIn))) return campaign;
  return { ...campaign, stash: campaign.stash.filter((p) => p.leftIn === undefined || !ids.has(p.leftIn)) };
}

/**
 * Das Gruppengepäck eines Stands von vor 2026-12-10: Ein abgestelltes Fahrzeug hatte `parked`, das jetzt
 * `leftAt` heißt; Gleiches am selben Ort zählt danach zusammen.
 */
export function upgradeStash(stash: readonly (Possession & { readonly parked?: Place })[]): readonly Possession[] {
  if (!stash.some((p) => p.parked !== undefined)) return stash;
  let out: readonly Possession[] = [];
  for (const { parked, ...p } of stash) out = addToStash(out, parked === undefined || p.leftAt !== undefined || p.leftIn !== undefined ? p : { ...p, leftAt: parked });
  return out;
}
