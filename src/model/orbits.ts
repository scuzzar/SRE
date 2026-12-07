import { bodyOf, type Vec } from './flight';
import { hexById, hexIdOfWorld, worldById, type Hex, type World } from './sector';
import { orbitMillionKm, radiusOf, starMass } from './star-system';
import { START_DAY } from './time';

// Systemkarte (Domänenmodell 2026-12-07, docs/modell/sektor.md *Systemkarte: Lage der Welten im System*):
// Umlaufzeit und Ort jeder Welt im System. Kreisbahnen in einer Ebene, gegen den Uhrzeigersinn; der
// Hauptstern ruht in der Mitte. Orte in km, Zeiten in Sekunden seit Kampagnentag 0 (wie der Systemflug).

/** G·M der Sonne in km³/s². */
export const GM_SUN_KM3 = 1.32712e11;

/** Der Abstand einer Welt von dem, worum sie kreist, in km: um den Stern nach der Bahn (B6 28), ein Mond in Radien seiner Welt. */
export function orbitKmOf(hex: Hex, world: World): number | undefined {
  if (world.orbit === undefined) return undefined;
  if (world.moonOf === undefined) return orbitMillionKm(world.orbit) * 1_000_000;
  const host = hex.worlds.find((w) => w.id === world.moonOf);
  const unit = host ? radiusOf(host) : undefined;
  return unit === undefined ? undefined : world.orbit * unit;
}

/** G·M dessen, worum eine Welt kreist, in km³/s²: der Hauptstern oder ihre Welt. */
function centralGm(hex: Hex, world: World): number | undefined {
  if (world.moonOf === undefined) {
    const star = hex.system?.stars[0];
    return star === undefined ? undefined : starMass(star) * GM_SUN_KM3;
  }
  const host = hex.worlds.find((w) => w.id === world.moonOf);
  return host ? bodyOf(host)?.gm : undefined;
}

/** `World./period`: die Umlaufzeit in Sekunden nach Kepler, T = 2π · √(r³ ÷ G·M) (B6 43); Ringe und Welten ohne Bahn keine. */
export function periodOf(hex: Hex, world: World): number | undefined {
  if (world.kind === 'ring') return undefined;
  const r = orbitKmOf(hex, world);
  const gm = centralGm(hex, world);
  if (r === undefined || gm === undefined || !(r > 0) || !(gm > 0)) return undefined;
  return 2 * Math.PI * Math.sqrt(r ** 3 / gm);
}

/** Der Ort einer Welt auf ihrer eigenen Bahn (um den Stern bzw. um ihre Welt) zur Zeit `t`, in km. */
function ownOrbitAt(hex: Hex, world: World, t: number): Vec | undefined {
  const r = orbitKmOf(hex, world);
  const period = periodOf(hex, world);
  if (r === undefined || period === undefined || world.angle === undefined) return undefined;
  const a = (world.angle * Math.PI) / 180 + (2 * Math.PI * t) / period;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

/**
 * `World./position`: wo eine Welt zur Zeit `t` im System steht, in km vom Hauptstern. Ein Mond steht am
 * Ort seiner Welt plus seinem Ort um sie. Ringe, Welten ohne Startwinkel und Systeme ohne Stern haben keinen.
 */
export function positionOf(hex: Hex, world: World, t: number): Vec | undefined {
  if (world.moonOf === undefined) return ownOrbitAt(hex, world, t);
  const host = hex.worlds.find((w) => w.id === world.moonOf);
  const base = host ? ownOrbitAt(hex, host, t) : undefined;
  const own = ownOrbitAt(hex, world, t);
  return base && own ? { x: base.x + own.x, y: base.y + own.y } : undefined;
}

/** Der Ort einer Welt im System über ihre Id; ohne Hexfeld oder Welt keiner. */
export function positionOfWorld(hexes: readonly Hex[], worldId: string, t: number): Vec | undefined {
  const hex = hexById(hexes, hexIdOfWorld(worldId));
  const world = worldById(hexes, worldId);
  return hex && world ? positionOf(hex, world, t) : undefined;
}

/** Sekunden seit Kampagnentag 0 zu Beginn eines Tages (wie `dayStart` im Systemflug). */
export function secondsAtDay(day: number): number {
  return (day - START_DAY) * 86_400;
}

/**
 * Die Bahnnummer zu einem Abstand vom Stern in km, die Umkehrung der Orbit-Tabelle (B6 28): zwischen
 * zwei Zeilen geometrisch, vor Bahn 0 linear bis zum Stern (dort −1). Für die verdichtete Systemkarte.
 */
export function orbitNumberOf(km: number): number {
  const m = km / 1_000_000;
  const zero = orbitMillionKm(0);
  if (m < zero) return m / zero - 1;
  let low = 0;
  while (orbitMillionKm(low + 1) <= m && low < 40) low++;
  const a = orbitMillionKm(low);
  const b = orbitMillionKm(low + 1);
  return low + Math.log(m / a) / Math.log(b / a);
}
