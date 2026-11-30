import type { Campaign } from './campaign';
import { DomainError } from './errors';
import type { Clock, Random } from './ports';
import { roll2d6, sum, type Dice } from './rules';
import { loadedOf, magazineOf, shipById, withLoaded, type Ship, type Turret } from './ship';
import { ANTI_MISSILE_PROGRAM, antiMissile, canLaunch, ECM_PROGRAM, jams, predictDm, usesGunner } from './software';
import type { MissileStrike, OrdnanceLaunch, SpaceAttack } from './log';
import {
  activeFlight,
  BAND_KM,
  flightTime,
  isVessel,
  lengthOf,
  partyIndexOf,
  phaseOf,
  propagate,
  REACH_PER_G,
  ROUND_STEPS,
  sceneOf,
  thrustToward,
  unitKey,
  type Scene,
  type SpaceUnit,
  type State,
  type SystemFlight,
  type Vec,
} from './flight';
import {
  applyHits,
  bandOf,
  battleRunning,
  canFire,
  count,
  damageOfUnit,
  designOfUnit,
  dmPartsOf,
  foePredictDm,
  foeRuns,
  gunnerSkillOf,
  HIT_TARGET,
  lasersOfUnit,
  nameOfUnit,
  rollHits,
  shipOfUnit,
  TRACKING_BANDS,
  turretsDown,
  turretsOfUnit,
  withoutComputer,
  type HitZone,
} from './space-combat';

// Raumkampf, Stufe 3: Raketen und Sand (Domänenmodell 2026-11-30; Regeln in docs/modell/raum.md unter
// „Raumkampf, Stufe 3“, SR 40–41, SE 12–13, Supplement 3). Raketen und Sandwolken sind Einheiten des
// Systemflugs (`SpaceUnit.kind`); sie stehen in `units` immer hinter den Schiffen.

/** Standardrakete 5G6 (Owner, 18. November 2026): höchstens 5 G, zusammen 30 G-Runden. */
export const MISSILE_G = 5;
export const MISSILE_BURN = 30;
/** Abfangen auf 2.500 km (Supplement 3). */
export const INTERCEPT_KM = 2_500;
/** Kontakt: nächste Annäherung unter 100 km (⚑, doppelte Treffer). */
export const CONTACT_KM = 100;
/** Je volle 30 km/s Relativgeschwindigkeit ein Treffer mehr (Supplement 3: je 300 mm Vektor). */
export const SPEED_PER_HIT = 30;
/** ⚑ Halbmesser einer Sandwolke in km (ein Raumband Durchmesser). */
export const SAND_RADIUS_KM = 5_000;
/** ⚑ Eine Sandwolke verweht nach 6 Raumrunden. */
export const SAND_ROUNDS = 6;
/** Je angefangene 2.500 km Sand würfelt eine Rakete 2W6, bei 12+ ist sie unschädlich (Supplement 3). */
export const SAND_STOP = 12;
/** ECM: 7+ wie in den SR 38 (Owner, 30. November 2026). */
export const ECM_TARGET = 7;
/** ⚑ Ein fremdes Schiff startet Raketen bis 30 Raumbänder Entfernung. */
export const FOE_LAUNCH_BANDS = 30;

/** Felder, die die Bewegung an einer Rakete setzt; `undefined` löscht eins. */
export type UnitPatch = { readonly [K in keyof SpaceUnit]?: SpaceUnit[K] | undefined };

/** Was ein Hardpoint startet (2026-11-30, SR 41): Raketen, Sand oder beides. */
export type LaunchChoice = 'missile' | 'sand' | 'both';

const MISSILE_RACK = 'missile-rack';
const SANDCASTER = 'sandcaster';
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;

/** Gehört die Einheit zur Gruppe? Eigene Schiffe haben ein Schiff, Raketen und Sand `own`. */
export function ownSide(unit: SpaceUnit): boolean {
  return isVessel(unit) ? unit.ship !== undefined : unit.own === true;
}

/** Das Magazin je Turret einer Einheit: an den Turrets des eigenen Schiffs bzw. des fremden (2026-11-30b). */
export function magazinesOf(campaign: Campaign, unit: SpaceUnit): readonly (readonly number[])[] {
  return turretsOfUnit(campaign, unit).map(loadedOf);
}

/** Setzt das Magazin eines Turrets einer Einheit. */
function setMagazine(campaign: Campaign, index: number, turret: number, loaded: readonly number[]): Campaign {
  const flight = activeFlight(campaign);
  const unit = flight.units[index]!;
  if (unit.ship !== undefined) {
    const id = unit.ship;
    return { ...campaign, ships: campaign.ships.map((s) => (s.id === id ? { ...s, turrets: s.turrets.map((t, i) => (i === turret ? withLoaded(t, loaded) : t)) } : s)) };
  }
  const turrets = turretsOfUnit(campaign, unit).map((t, i) => (i === turret ? withLoaded(t, loaded) : t));
  return { ...campaign, flight: { ...flight, units: flight.units.map((u, i) => (i === index ? { ...u, turrets } : u)) } };
}

/** Die Einheit, auf die eine Rakete zielt; `undefined`, wenn es sie nicht mehr gibt. */
export function targetOf(flight: SystemFlight, missile: SpaceUnit): number | undefined {
  if (missile.target === undefined) return undefined;
  const at = flight.units.findIndex((u) => isVessel(u) && unitKey(u) === missile.target);
  return at < 0 ? undefined : at;
}

// --- Sand im Weg -------------------------------------------------------------------------------

/** Wie lang die Strecke von `a` nach `b` im Kreis um `c` mit Halbmesser `r` verläuft, in km. */
function chordIn(a: Vec, b: Vec, c: Vec, r: number): number {
  const d = sub(b, a);
  const len = lengthOf(d);
  if (len === 0) return lengthOf(sub(a, c)) < r ? 0 : 0;
  const f = sub(a, c);
  const A = dot(d, d);
  const B = 2 * dot(f, d);
  const C = dot(f, f) - r * r;
  const disc = B * B - 4 * A * C;
  if (disc <= 0) return 0;
  const s = Math.sqrt(disc);
  const t1 = Math.max(0, (-B - s) / (2 * A));
  const t2 = Math.min(1, (-B + s) / (2 * A));
  return t2 > t1 ? (t2 - t1) * len : 0;
}

/**
 * Raumbänder Sand zwischen dem Schützen `a` und dem Ziel `b` (SE 12, 2026-11-30): je Wolke, die die
 * Sichtlinie schneidet, der Weg durch sie in Raumbändern, aufgerundet, mindestens 1 (⚑); gleich, wem
 * der Sand gehört, aber nicht die Wolke um den Schützen (2026-11-30d).
 */
export function sandBandsBetween(flight: SystemFlight, a: Vec, b: Vec): number {
  // Sand schützt nur, wen er umgibt (2026-11-30d, SR 40: ein Verteidigungs-DM des Ziels): eine Wolke
  // um den Schützen `a` zählt nicht, außer das Ziel `b` steht mit darin.
  const inside = (p: Vec, c: Vec) => lengthOf(sub(p, c)) < SAND_RADIUS_KM;
  return flight.units.filter((u) => u.kind === 'sand' && !u.crashed && (!inside(a, u.position) || inside(b, u.position))).reduce((n, cloud) => {
    const km = chordIn(a, b, cloud.position, SAND_RADIUS_KM);
    return km > 0 ? n + Math.max(1, Math.ceil(km / BAND_KM - 1e-9)) : n;
  }, 0);
}

// --- Starten und Nachladen ---------------------------------------------------------------------

/** Die Plätze eines Turrets mit dieser Waffe und Munition. */
function readySlots(turret: Turret, loaded: readonly number[], weapon: string): readonly number[] {
  return turret.weapons.flatMap((w, i) => (w === weapon && (loaded[i] ?? 0) > 0 ? [i] : []));
}

/**
 * Warum der Hardpoint `turret` der Einheit `index` jetzt nicht startet (2026-11-30): nur im Raumkampf in
 * der Feuerphase, einmal je Raumrunde, mit Launch und Target in der CPU, mit Munition; Raketen
 * brauchen ein fremdes Ziel (höchstens 90 Raumbänder). Ohne `target` prüft es nur den Hardpoint.
 */
export function launchBlocker(campaign: Campaign, index: number, turret: number, choice: LaunchChoice, target?: number): string | undefined {
  const flight = activeFlight(campaign);
  const unit = flight.units[index];
  if (unit === undefined || !isVessel(unit)) return 'Diese Einheit gibt es nicht.';
  const name = nameOfUnit(campaign, unit);
  if (!battleRunning(campaign)) return 'Gestartet wird im Raumkampf.';
  if (phaseOf(flight) !== 'fire') return 'Erst die Bewegung abwarten.';
  if (unit.crashed) return `${name} ist aufgeschlagen.`;
  const turrets = turretsOfUnit(campaign, unit);
  const t = turrets[turret];
  if (t === undefined) return 'Diesen Hardpoint gibt es nicht.';
  if (turretsDown(damageOfUnit(campaign, unit)).includes(turret)) return `Hardpoint ${turret + 1} von ${name} ist ausgefallen.`;
  if (!canFire(damageOfUnit(campaign, unit))) return `${name} kann nicht feuern.`;
  const ship = shipOfUnit(campaign, unit);
  if (ship !== undefined && !canLaunch(ship)) return 'Ohne Launch und Target in der CPU startet nichts (SR 38).';
  if ((unit.launchedTurrets ?? []).includes(turret)) return `Hardpoint ${turret + 1} hat in dieser Raumrunde schon gestartet oder nachgeladen.`;
  // Ohne Computer eine Waffe je Raumrunde (SE 13, 2026-11-30): nach dem Laser kein Start, nie beides zugleich.
  const single = withoutComputer(designOfUnit(campaign, unit));
  if (single && (unit.firedTurrets ?? []).includes(turret)) return `${name} hat keinen Computer: eine Waffe je Raumrunde (SE 13).`;
  if (single && choice === 'both') return `${name} hat keinen Computer: Raketen oder Sand, nicht beides (SE 13).`;
  const loaded = magazinesOf(campaign, unit)[turret] ?? [];
  const missiles = readySlots(t, loaded, MISSILE_RACK).length;
  const sand = readySlots(t, loaded, SANDCASTER).length;
  if (choice !== 'sand' && missiles === 0) return t.weapons.includes(MISSILE_RACK) ? `Hardpoint ${turret + 1}: die Racks sind leer.` : `Hardpoint ${turret + 1} hat keinen Missile Rack.`;
  if (choice !== 'missile' && sand === 0) return t.weapons.includes(SANDCASTER) ? `Hardpoint ${turret + 1}: die Sandcaster sind leer.` : `Hardpoint ${turret + 1} hat keinen Sandcaster.`;
  if (choice !== 'sand') {
    if (target === undefined) return 'Kein Ziel für die Raketen.';
    const other = flight.units[target];
    if (other === undefined || !isVessel(other) || ownSide(other) === ownSide(unit)) return 'Dieses Ziel gibt es nicht.';
    if (other.crashed) return `${nameOfUnit(campaign, other)} ist aufgeschlagen.`;
    const bands = bandOf(lengthOf(sub(unit.position, other.position)));
    if (bands > TRACKING_BANDS) return `${nameOfUnit(campaign, other)} ist ${bands} Raumbänder entfernt, zu weit (höchstens ${TRACKING_BANDS}).`;
  }
  return undefined;
}

/** Wie viele Raketen bzw. Ladungen die Einheit in diesem Flug schon gestartet hat (für den Namen der neuen). */
function launchedSoFar(campaign: Campaign, unitName: string, ordnance: 'missile' | 'sand'): number {
  const flight = activeFlight(campaign);
  return campaign.log.reduce((n, e) => n + (e.kind === 'ordnanceLaunch' && e.unit === unitName && e.ordnance === ordnance && e.at >= flight.startedAt ? e.count : 0), 0);
}

/**
 * Der Hardpoint `turret` der Einheit `index` startet (2026-11-30, SR 41): jeder Rack mit Munition eine
 * Rakete auf `target`, jeder Sandcaster mit Munition eine Ladung, je nach `choice`. Die neuen Einheiten
 * stehen am Ort des Schiffs mit seiner Geschwindigkeit und fliegen ab der nächsten Bewegung. Je Art
 * ein Logeintrag `OrdnanceLaunch`.
 */
export function launchOrdnance(campaign: Campaign, index: number, turret: number, choice: LaunchChoice, target: number | undefined, clock: Clock): Campaign {
  const blocker = launchBlocker(campaign, index, turret, choice, target);
  if (blocker) throw new DomainError(blocker);
  const flight = activeFlight(campaign);
  const unit = flight.units[index]!;
  const name = nameOfUnit(campaign, unit);
  const t = turretsOfUnit(campaign, unit)[turret]!;
  const loaded = [...(magazinesOf(campaign, unit)[turret] ?? [])];
  const own = ownSide(unit);
  const single = withoutComputer(designOfUnit(campaign, unit));
  const fresh: SpaceUnit[] = [];
  const log: (OrdnanceLaunch)[] = [];
  const base = { position: unit.position, velocity: unit.velocity, crashed: false, track: unit.track.map(() => ({ position: unit.position, velocity: unit.velocity })), launchedRound: flight.round, ...(own ? { own: true } : {}) };
  if (choice !== 'sand') {
    const slots = readySlots(t, loaded, MISSILE_RACK).slice(0, single ? 1 : undefined);
    const other = flight.units[target!]!;
    let n = launchedSoFar(campaign, name, 'missile');
    for (const slot of slots) {
      loaded[slot] = loaded[slot]! - 1;
      fresh.push({ ...base, kind: 'missile', name: `Rakete ${++n} · ${name}`, target: unitKey(other), burn: MISSILE_BURN });
    }
    log.push({ kind: 'ordnanceLaunch', at: clock.now(), day: campaign.day, round: flight.round, unit: name, turret, ordnance: 'missile', count: slots.length, target: nameOfUnit(campaign, other) });
  }
  if (choice !== 'missile') {
    const slots = readySlots(t, loaded, SANDCASTER).slice(0, single ? 1 : undefined);
    let n = launchedSoFar(campaign, name, 'sand');
    for (const slot of slots) {
      loaded[slot] = loaded[slot]! - 1;
      fresh.push({ ...base, kind: 'sand', name: `Sand ${++n} · ${name}` });
    }
    log.push({ kind: 'ordnanceLaunch', at: clock.now(), day: campaign.day, round: flight.round, unit: name, turret, ordnance: 'sand', count: slots.length });
  }
  const after = setMagazine(campaign, index, turret, loaded);
  const now = activeFlight(after);
  // Ohne Computer ist mit dem Start auch der Laser für diese Raumrunde verbraucht (SE 13).
  const units = now.units.map((u, i) => (i === index ? { ...u, launchedTurrets: [...new Set([...(u.launchedTurrets ?? []), turret])], ...(single ? { firedTurrets: [...new Set([...(u.firedTurrets ?? []), turret])] } : {}) } : u));
  return { ...after, flight: { ...now, units: [...units, ...fresh] }, log: [...after.log, ...log] };
}

/** Welche Waffe Nachladen füllt: mit `kind` nur Racks (`missile`) bzw. Sandcaster (`sand`), sonst beide (2026-11-30b). */
function reloads(weapon: string, kind: 'missile' | 'sand' | undefined): boolean {
  return magazineOf(weapon) > 0 && (kind === undefined || weapon === (kind === 'missile' ? MISSILE_RACK : SANDCASTER));
}

/** Welchen Platz des Hardpoints Nachladen füllt: einen Rack oder Sandcaster (mit `kind` nur diese Art), der nicht voll ist und für den Vorrat da ist, zuerst einen leeren. */
function reloadSlot(ship: Ship, turret: number, kind?: 'missile' | 'sand'): number | undefined {
  const t = ship.turrets[turret];
  if (t === undefined) return undefined;
  const loaded = loadedOf(t);
  const stock = (w: string) => (w === MISSILE_RACK ? (ship.missiles ?? 0) : w === SANDCASTER ? (ship.sand ?? 0) : 0);
  const open = t.weapons.flatMap((w, i) => (reloads(w, kind) && loaded[i]! < magazineOf(w) && stock(w) > 0 ? [i] : []));
  return [...open].sort((a, b) => loaded[a]! - loaded[b]! || a - b)[0];
}

/**
 * Warum der Hardpoint `turret` des eigenen Schiffs der Einheit `index` jetzt nicht nachlädt (2026-11-30):
 * im Systemflug, im Raumkampf nur in der Feuerphase, solange der Hardpoint in dieser Raumrunde weder
 * gefeuert noch gestartet hat, mit Vorrat für einen Rack oder Sandcaster, der nicht voll ist. Mit `kind`
 * nur Racks (`missile`) oder nur Sandcaster (`sand`): der lange Druck auf diese Waffe (2026-11-30b).
 */
export function reloadBlocker(campaign: Campaign, index: number, turret: number, kind?: 'missile' | 'sand'): string | undefined {
  const flight = activeFlight(campaign);
  const unit = flight.units[index];
  if (unit === undefined || !isVessel(unit)) return 'Diese Einheit gibt es nicht.';
  const ship = shipOfUnit(campaign, unit);
  if (ship === undefined) return 'Fremde Schiffe laden nicht nach.';
  if (battleRunning(campaign) && phaseOf(flight) !== 'fire') return 'Erst die Bewegung abwarten.';
  const t = ship.turrets[turret];
  if (t === undefined) return 'Diesen Hardpoint gibt es nicht.';
  if (!t.weapons.some((w) => reloads(w, kind))) return kind === 'missile' ? `Hardpoint ${turret + 1} hat keinen Missile Rack.` : kind === 'sand' ? `Hardpoint ${turret + 1} hat keinen Sandcaster.` : `Hardpoint ${turret + 1} hat keinen Rack und keinen Sandcaster.`;
  if ((unit.firedTurrets ?? []).includes(turret) || (unit.launchedTurrets ?? []).includes(turret)) return `Hardpoint ${turret + 1} war in dieser Raumrunde schon dran.`;
  if (reloadSlot(ship, turret, kind) === undefined) {
    const full = loadedOf(t).every((n, i) => !reloads(t.weapons[i]!, kind) || n >= magazineOf(t.weapons[i]!));
    if (!full) return kind === 'missile' ? 'Keine Raketen mehr im Vorrat.' : kind === 'sand' ? 'Keine Sandladungen mehr im Vorrat.' : 'Kein Vorrat für diesen Hardpoint.';
    return kind === 'missile' ? 'Die Racks sind voll.' : kind === 'sand' ? 'Die Sandcaster sind voll.' : `Hardpoint ${turret + 1} ist voll.`;
  }
  return undefined;
}

/**
 * Lädt einen Rack oder Sandcaster des Hardpoints aus dem Vorrat auf 3 (SR 41, 2026-11-30); der Hardpoint
 * feuert und startet in dieser Raumrunde nicht mehr. Mit `kind` nur einen Rack bzw. Sandcaster. Ohne
 * Logeintrag (⚑).
 */
export function reloadHardpoint(campaign: Campaign, index: number, turret: number, kind?: 'missile' | 'sand'): Campaign {
  const blocker = reloadBlocker(campaign, index, turret, kind);
  if (blocker) throw new DomainError(blocker);
  const flight = activeFlight(campaign);
  const unit = flight.units[index]!;
  const ship = shipById(campaign, unit.ship!);
  const slot = reloadSlot(ship, turret, kind)!;
  const t = ship.turrets[turret]!;
  const weapon = t.weapons[slot]!;
  const loaded = [...loadedOf(t)];
  const stock = weapon === MISSILE_RACK ? (ship.missiles ?? 0) : (ship.sand ?? 0);
  const add = Math.min(stock, magazineOf(weapon) - loaded[slot]!);
  loaded[slot] = loaded[slot]! + add;
  const left = stock - add;
  const ships = campaign.ships.map((s) => (s.id === ship.id ? { ...s, turrets: s.turrets.map((x, i) => (i === turret ? withLoaded(x, loaded) : x)), ...(weapon === MISSILE_RACK ? { missiles: left } : { sand: left }) } : s));
  const mark = (list: readonly number[] | undefined) => [...new Set([...(list ?? []), turret])];
  return { ...campaign, ships, flight: { ...flight, units: flight.units.map((u, i) => (i === index ? { ...u, firedTurrets: mark(u.firedTurrets), launchedTurrets: mark(u.launchedTurrets) } : u)) } };
}

// --- Bewegung ----------------------------------------------------------------------------------

/** Nächste Annäherung zweier Bahnen gleicher Schritte: Abstand in km und Relativgeschwindigkeit dort in km/s. */
function closestApproach(a: readonly State[], b: readonly State[]): { readonly km: number; readonly speed: number } {
  let best = { km: Infinity, speed: 0 };
  for (let k = 1; k < Math.min(a.length, b.length); k++) {
    const p0 = sub(a[k - 1]!.position, b[k - 1]!.position);
    const p1 = sub(a[k]!.position, b[k]!.position);
    const d = sub(p1, p0);
    const len2 = dot(d, d);
    const s = len2 === 0 ? 0 : Math.max(0, Math.min(1, -dot(p0, d) / len2));
    const km = lengthOf({ x: p0.x + d.x * s, y: p0.y + d.y * s });
    if (km < best.km) best = { km, speed: lengthOf(sub(a[k]!.velocity, b[k]!.velocity)) };
  }
  return best;
}

/** Wie viele angefangene 2.500 km einer Bahn in fremdem Sand liegen (die Wolken auf ihren eigenen Bahnen). */
function sandCrossedBy(missile: SpaceUnit, run: readonly State[], clouds: readonly { readonly unit: SpaceUnit; readonly run: readonly State[] }[]): number {
  let km = 0;
  for (let k = 1; k < run.length; k++) {
    const mid = { x: (run[k - 1]!.position.x + run[k]!.position.x) / 2, y: (run[k - 1]!.position.y + run[k]!.position.y) / 2 };
    const step = lengthOf(sub(run[k]!.position, run[k - 1]!.position));
    if (clouds.some((c) => c.unit.own !== missile.own && lengthOf(sub(mid, c.run[k]?.position ?? c.unit.position)) < SAND_RADIUS_KM)) km += step;
  }
  return km > 0 ? Math.ceil(km / INTERCEPT_KM - 1e-9) : 0;
}

/**
 * Die Bewegung der Raketen und Sandwolken (2026-11-30), nachdem die Bahnen der Schiffe feststehen:
 * Jede Rakete lenkt sich mit höchstens 5 G (solange sie G-Runden hat) dorthin, wo ihr Ziel am Ende der
 * Bewegung steht; Sand treibt. Gibt die neuen Bahnen und je Rakete G-Runden, Abfangen und Sand zurück.
 */
export function moveOrdnance(campaign: Campaign, scene: Scene, t: number, runs: readonly (readonly State[])[]): { readonly runs: readonly (readonly State[])[]; readonly patches: ReadonlyMap<number, UnitPatch> } {
  const flight = activeFlight(campaign);
  const next = [...runs];
  const patches = new Map<number, UnitPatch>();
  flight.units.forEach((u, i) => {
    if (u.kind !== 'missile' || u.crashed) return;
    const at = targetOf(flight, u);
    const g = Math.min(MISSILE_G, u.burn ?? 0);
    const thrust = at === undefined || g <= 0 ? undefined : thrustToward(scene, u, runs[at]!.at(-1)!.position, t, g);
    const used = thrust === undefined ? 0 : Math.round(lengthOf(thrust) * 10) / 10;
    next[i] = propagate(scene, u, thrust, ROUND_STEPS, ROUND_STEPS, t, undefined, false);
    patches.set(i, { burn: Math.max(0, Math.round(((u.burn ?? 0) - used) * 10) / 10) });
  });
  const clouds = flight.units.flatMap((u, i) => (u.kind === 'sand' ? [{ unit: u, run: next[i]! }] : []));
  flight.units.forEach((u, i) => {
    if (u.kind !== 'missile' || u.crashed) return;
    const at = targetOf(flight, u);
    const approach = at === undefined ? undefined : closestApproach(next[i]!, next[at]!);
    const crossed = sandCrossedBy(u, next[i]!, clouds);
    patches.set(i, { ...patches.get(i), sandCrossed: crossed, ...(approach !== undefined && approach.km <= INTERCEPT_KM ? { interceptKm: Math.round(approach.km), interceptSpeed: Math.round(approach.speed * 10) / 10 } : { interceptKm: undefined, interceptSpeed: undefined }) });
  });
  return { runs: next, patches };
}

/** Wendet die Felder aus `moveOrdnance` an; `undefined` löscht ein Feld. */
export function patchUnit(unit: SpaceUnit, patch: UnitPatch | undefined): SpaceUnit {
  if (patch === undefined) return unit;
  const next: Record<string, unknown> = { ...unit };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || (k === 'sandCrossed' && v === 0)) delete next[k];
    else next[k] = v;
  }
  return next as unknown as SpaceUnit;
}

/**
 * ⚑ Wie bedrohlich ein Ort am Ende der Raumrunde für die Einheit `index` ist (2026-11-30): je fremde
 * Rakete, die auf sie zielt und ihn mit ihrem Schub erreichen könnte, ein Aufschlag für den Planer.
 */
export function missileThreat(campaign: Campaign, scene: Scene, index: number, at: Vec, t: number): number {
  const flight = activeFlight(campaign);
  const unit = flight.units[index]!;
  let score = 0;
  for (const m of flight.units) {
    if (m.kind !== 'missile' || m.crashed || m.target !== unitKey(unit)) continue;
    const end = propagate(scene, m, undefined, ROUND_STEPS, ROUND_STEPS, t, undefined, false).at(-1)!.position;
    if (lengthOf(sub(end, at)) <= Math.min(MISSILE_G, m.burn ?? 0) * REACH_PER_G + INTERCEPT_KM) score += 5 * BAND_KM;
  }
  return score;
}

// --- Abwehr und Detonation ---------------------------------------------------------------------

/** Hat die Rakete ihr Ziel abgefangen? */
const intercepting = (u: SpaceUnit) => u.kind === 'missile' && u.interceptKm !== undefined && !u.crashed;

/**
 * `/contact` eines Raketentreffers (2026-11-30c): nächste Annäherung unter 100 km, und nur in der
 * Bewegung direkt nach dem Start (Supplement 3). Einträge ohne Raumrunde des Starts (von vorher)
 * zählen nur die Entfernung.
 */
export function strikeContact(entry: Pick<MissileStrike, 'distance' | 'round' | 'launchedRound'>): boolean {
  return entry.distance < CONTACT_KM && (entry.launchedRound === undefined || entry.round - entry.launchedRound <= 1);
}

/** `/stopped`: ECM (7+) oder Sand (12+) hat die Rakete aufgehalten. */
export function strikeStopped(entry: Pick<MissileStrike, 'ecm' | 'sand'>): boolean {
  return (entry.ecm !== undefined && sum(entry.ecm) >= ECM_TARGET) || (entry.sand ?? []).some((d) => sum(d) >= SAND_STOP);
}

/** `/hitCount`: 1W, bei Kontakt doppelt, je volle 30 km/s einer mehr; aufgehalten keine. */
export function strikeHits(entry: Pick<MissileStrike, 'ecm' | 'sand' | 'dice' | 'distance' | 'speed' | 'round' | 'launchedRound'>): number {
  if (strikeStopped(entry) || entry.dice === undefined) return 0;
  return entry.dice * (strikeContact(entry) ? 2 : 1) + Math.floor(entry.speed / SPEED_PER_HIT);
}

/**
 * Anti-Missile (SR 40, ⚑ 2026-11-30): Mit dem Programm in der CPU feuert jeder Laser eines Hardpoints,
 * der in dieser Raumrunde noch nicht gefeuert hat, auf eine Rakete, die das Schiff abgefangen hat und im
 * eigenen Raumband steht; 8+ zerstört sie. Ein Logeintrag `SpaceAttack` mit `antiMissile`.
 */
function antiMissileFire(campaign: Campaign, random: Random, clock: Clock): Campaign {
  let after = campaign;
  const flight = activeFlight(campaign);
  for (const [vi, vessel] of flight.units.entries()) {
    if (!isVessel(vessel) || vessel.crashed) continue;
    // Eigene und fremde Schiffe nur mit dem Programm (fremde: gewürfelt, 2026-11-30e).
    const ship = shipOfUnit(after, vessel);
    const damage = damageOfUnit(after, vessel);
    if ((ship !== undefined && !antiMissile(ship)) || (ship === undefined && !foeRuns(vessel, ANTI_MISSILE_PROGRAM)) || !canFire(damage) || (ship === undefined && vessel.intent === undefined)) continue;
    const now = activeFlight(after);
    const key = unitKey(vessel);
    const own = ownSide(vessel);
    const incoming = now.units.filter((m) => intercepting(m) && m.target === key && (m.own === true) !== own && lengthOf(sub(m.position, vessel.position)) <= BAND_KM);
    if (incoming.length === 0) continue;
    const fired = now.units[vi]!.firedTurrets ?? [];
    const lasers = lasersOfUnit(after, now.units[vi]!).filter((l) => !fired.includes(l.turret));
    const used = new Set<number>();
    const gone = new Set<string>();
    const log: SpaceAttack[] = [];
    const computerHits = count(damage, 'computer');
    const noComputer = withoutComputer(designOfUnit(after, vessel));
    const name = nameOfUnit(after, vessel);
    for (const missile of incoming) {
      while (lasers.length > 0 && !gone.has(missile.name!)) {
        const laser = lasers.shift()!;
        used.add(laser.turret);
        const bands = bandOf(lengthOf(sub(missile.position, vessel.position)));
        const sand = sandBandsBetween(now, vessel.position, missile.position);
        const predict = ship === undefined ? foePredictDm(vessel) : predictDm(ship);
        const gunnery = ship !== undefined && usesGunner(ship) ? gunnerSkillOf(after, ship, laser.turret) : 0;
        const dm = dmPartsOf(laser.weapon, bands, computerHits, noComputer, { predict, gunnery, sand }).reduce((n, p) => n + p.dm, 0);
        const dice = roll2d6(random);
        if (sum(dice) + dm >= HIT_TARGET) gone.add(missile.name!);
        log.push({
          kind: 'spaceAttack', at: clock.now(), day: after.day, round: now.round, attacker: name, target: missile.name!, turret: laser.turret, weapon: laser.weapon, dice, dm, bands, computerHits,
          ...(noComputer ? { noComputer: true } : {}), ...(predict ? { predict } : {}), ...(gunnery ? { gunnery } : {}), ...(sand > 0 ? { sand } : {}), antiMissile: true, hits: [],
        });
      }
    }
    after = {
      ...after,
      log: [...after.log, ...log],
      flight: { ...now, units: now.units.filter((u) => !(u.kind === 'missile' && gone.has(u.name!))).map((u) => (u === now.units[vi] ? { ...u, firedTurrets: [...new Set([...fired, ...used])] } : u)) },
    };
  }
  return after;
}

/**
 * Am Ende der Feuerphase (2026-11-30): erst Anti-Missile, dann für jede Rakete, die ihr Ziel abgefangen
 * hat, ECM (7+), Sand (je 12+) und die Detonation (1W Treffer, Kontakt doppelt, je volle 30 km/s einer
 * mehr). Jede ein Logeintrag `MissileStrike`; danach ist sie fort.
 */
export function resolveOrdnance(campaign: Campaign, random: Random, clock: Clock): Campaign {
  let after = antiMissileFire(campaign, random, clock);
  for (const missile of activeFlight(after).units.filter(intercepting)) {
    const flight = activeFlight(after);
    const index = flight.units.indexOf(missile);
    const at = targetOf(flight, missile);
    const rest = { ...flight, units: flight.units.filter((_, i) => i !== index) };
    if (at === undefined) {
      after = { ...after, flight: rest };
      continue;
    }
    const target = flight.units[at]!;
    const ship = shipOfUnit(after, target);
    // ECM: eigene Schiffe mit dem Programm, fremde mit gewürfeltem ECM (2026-11-30e).
    const ecm: Dice | undefined = (ship === undefined ? target.intent !== undefined && foeRuns(target, ECM_PROGRAM) : jams(ship)) ? roll2d6(random) : undefined;
    const sand: Dice[] = [];
    if (ecm === undefined || sum(ecm) < ECM_TARGET) {
      for (let k = 0; k < (missile.sandCrossed ?? 0); k++) {
        const roll = roll2d6(random);
        sand.push(roll);
        if (sum(roll) >= SAND_STOP) break;
      }
    }
    const partial = { ...(ecm ? { ecm } : {}), ...(sand.length > 0 ? { sand } : {}), distance: missile.interceptKm!, speed: missile.interceptSpeed ?? 0, round: flight.round, ...(missile.launchedRound === undefined ? {} : { launchedRound: missile.launchedRound }) };
    const dice = strikeStopped(partial) ? undefined : random.int(1, 6);
    const hitCount = strikeHits({ ...partial, ...(dice === undefined ? {} : { dice }) });
    const zones: HitZone[] = [];
    for (let k = 0; k < hitCount; k++) zones.push(...rollHits('beam-laser', designOfUnit(after, target), random));
    const entry: MissileStrike = {
      kind: 'missileStrike', at: clock.now(), day: after.day, attacker: missile.name!, target: nameOfUnit(after, target),
      ...partial, ...(dice === undefined ? {} : { dice }), hits: zones,
    };
    // Raketen stehen hinter den Schiffen: Die Stelle des Ziels bleibt, wenn die Rakete wegfällt.
    after = applyHits({ ...after, flight: rest, log: [...after.log, entry] }, at, zones, random);
  }
  return after;
}

/**
 * ⚑ Die fremden Schiffe starten am Ende der Feuerphase (2026-11-30): Ein angreifendes Schiff startet
 * Raketen auf das eigene Schiff, solange es Munition hat und das eigene Schiff höchstens 30 Raumbänder
 * entfernt ist; Sand stößt es aus, wenn eine Rakete der Gruppe es in der nächsten Bewegung abfangen könnte.
 */
export function foesLaunch(campaign: Campaign, clock: Clock): Campaign {
  let after = campaign;
  const flight = activeFlight(campaign);
  const scene = sceneOf(campaign.hexes, flight.world);
  const t = flightTime(campaign, flight);
  for (const [i, foe] of flight.units.entries()) {
    if (!isVessel(foe) || foe.ship !== undefined || foe.intent !== 'attack' || foe.crashed) continue;
    const now = activeFlight(after);
    const party = partyIndexOf(now);
    const own = now.units[party]!;
    const turrets = turretsOfUnit(after, foe);
    const near = bandOf(lengthOf(sub(foe.position, own.position))) <= FOE_LAUNCH_BANDS;
    const foeEnd = propagate(scene, foe, undefined, ROUND_STEPS, ROUND_STEPS, t, undefined, false).at(-1)!.position;
    const threatened = now.units.some((m) => {
      if (m.kind !== 'missile' || m.crashed || m.target !== unitKey(foe)) return false;
      const end = propagate(scene, m, undefined, ROUND_STEPS, ROUND_STEPS, t, undefined, false).at(-1)!.position;
      return lengthOf(sub(end, foeEnd)) <= Math.min(MISSILE_G, m.burn ?? 0) * REACH_PER_G + INTERCEPT_KM;
    });
    for (const turret of turrets.keys()) {
      const choice: LaunchChoice | undefined = threatened && launchBlocker(after, i, turret, 'sand') === undefined ? (near && launchBlocker(after, i, turret, 'both', party) === undefined ? 'both' : 'sand') : near && launchBlocker(after, i, turret, 'missile', party) === undefined ? 'missile' : undefined;
      if (choice !== undefined) after = launchOrdnance(after, i, turret, choice, choice === 'sand' ? undefined : party, clock);
    }
  }
  return after;
}

/**
 * Räumt Raketen und Sandwolken auf (2026-11-30): Eine Rakete verschwindet, wenn ihr Ziel fort ist,
 * beim Aufschlag oder nach Brennschluss 90 Raumbänder vom nächsten Schiff; eine Sandwolke nach 6
 * Raumrunden oder beim Aufschlag.
 */
export function clearOrdnance(campaign: Campaign): Campaign {
  const flight = campaign.flight;
  if (flight === undefined || flight.units.every(isVessel)) return campaign;
  const vessels = flight.units.filter(isVessel);
  const units = flight.units.filter((u) => {
    if (isVessel(u)) return true;
    if (u.crashed) return false;
    if (u.kind === 'sand') return flight.round - (u.launchedRound ?? flight.round) < SAND_ROUNDS;
    if (targetOf(flight, u) === undefined) return false;
    if ((u.burn ?? 0) <= 0) return vessels.some((v) => bandOf(lengthOf(sub(v.position, u.position))) <= TRACKING_BANDS);
    return true;
  });
  return units.length === flight.units.length ? campaign : { ...campaign, flight: { ...flight, units } };
}

/** Wie viele Raketen und Ladungen eine Einheit schussbereit hat (für das Blatt). */
export function readyOf(campaign: Campaign, unit: SpaceUnit): { readonly missiles: number; readonly sand: number } {
  const turrets = turretsOfUnit(campaign, unit);
  const mags = magazinesOf(campaign, unit);
  let missiles = 0;
  let sand = 0;
  turrets.forEach((t, i) => t.weapons.forEach((w, k) => {
    if (w === MISSILE_RACK) missiles += mags[i]?.[k] ?? 0;
    if (w === SANDCASTER) sand += mags[i]?.[k] ?? 0;
  }));
  return { missiles, sand };
}
