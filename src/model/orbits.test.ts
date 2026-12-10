import { describe, expect, it } from 'vitest';
import { createDemoCampaign, type Campaign, type Hex } from '.';
import { periodOf, positionOf, secondsAtDay } from './orbits';
import { orbitMillionKm, starMass, withOrbitAngles, withStarSystems } from './star-system';
import { flightHours, journeyPositionAt, journeyRoute, systemDistance, systemRoute } from './system-journey';
import { fixedClock, seededRandom } from './testing';

const clock = fixedClock();
const demo = (): Campaign => createDemoCampaign(clock);
const DAY = 86_400;

describe('Systemkarte: Lage der Welten im System (2026-12-07)', () => {
  it('gibt jeder Welt außer Ringen einen Startwinkel, auch den Welten um den Stern', () => {
    const hex = demo().hexes[0]!;
    for (const w of hex.worlds) {
      if (w.kind === 'ring') expect(w.angle).toBeUndefined();
      else expect(w.angle).toBeGreaterThanOrEqual(0);
    }
    expect(hex.worlds.some((w) => w.moonOf === undefined && w.angle !== undefined)).toBe(true);
  });

  it('würfelt fehlende Winkel bestehender Systeme nach, gleich auf jedem Gerät, und lässt vorhandene stehen', () => {
    const c = demo();
    const hex = c.hexes[0]!;
    const unangled = (w: Hex['worlds'][number]) => {
      const copy = { ...w };
      delete (copy as { angle?: number }).angle;
      return copy;
    };
    const old: Hex = { ...hex, worlds: hex.worlds.map((w) => (w.moonOf === undefined ? unangled(w) : w)) };
    const once = withStarSystems({ ...c, hexes: [old] }).hexes[0]!;
    const twice = withStarSystems({ ...c, hexes: [old] }).hexes[0]!;
    expect(once.worlds.map((w) => w.angle)).toEqual(twice.worlds.map((w) => w.angle));
    for (const w of old.worlds) if (w.moonOf !== undefined) expect(once.worlds.find((x) => x.id === w.id)!.angle).toBe(w.angle);
    expect(withOrbitAngles(once, seededRandom(1))).toBe(once);
  });

  it('nimmt die Masse des Hauptsterns aus den Sterndaten nach Book 6 und interpoliert die Zehntel', () => {
    expect(starMass({ type: 'G', decimal: 0, size: 'V' })).toBeCloseTo(1.04);
    expect(starMass({ type: 'G', decimal: 2, size: 'V' })).toBeCloseTo(1.0);
    expect(starMass({ type: 'G', decimal: 7, size: 'V' })).toBeCloseTo(0.94 + ((0.825 - 0.94) * 2) / 5);
    expect(starMass({ type: 'M', decimal: 9, size: 'V' })).toBeCloseTo(0.215);
    expect(starMass({ type: 'M', decimal: 7, size: 'V' })).toBeCloseTo(0.331 + ((0.215 - 0.331) * 2) / 4);
    expect(starMass({ type: 'B', decimal: 3, size: 'Ia' })).toBeCloseTo(42);
    expect(starMass({ type: 'O', decimal: 5, size: 'V' })).toBe(starMass({ type: 'B', decimal: 5, size: 'V' }));
    expect(starMass({ type: 'K', decimal: 3, size: 'IV' })).toBeCloseTo(2.3);
    expect(starMass({ type: 'A', decimal: 0, size: 'VI' })).toBeCloseTo(3.2);
    expect(starMass({ type: 'K', size: 'D' })).toBeCloseTo(0.83);
  });

  it('läuft nach Kepler: Bahn 3 um einen Stern von etwa einer Sonnenmasse braucht etwa ein Jahr', () => {
    const hex = demo().hexes[0]!;
    const sun: Hex = { ...hex, system: { ...hex.system!, stars: [{ type: 'G', decimal: 0, size: 'V', close: false }] } };
    const planet = { ...sun.worlds.find((w) => w.moonOf === undefined && w.kind !== 'belt')!, orbit: 3 };
    const days = periodOf({ ...sun, worlds: [planet] }, planet)! / DAY;
    expect(days).toBeGreaterThan(340);
    expect(days).toBeLessThan(370);
  });

  it('steht auf seiner Bahn, ein Mond am Ort seiner Welt plus seinem Ort um sie', () => {
    const hex = demo().hexes[0]!;
    const moon = hex.worlds.find((w) => w.moonOf !== undefined && w.kind !== 'ring')!;
    const host = hex.worlds.find((w) => w.id === moon.moonOf)!;
    const t = secondsAtDay(demo().day) + 3 * DAY;
    const p = positionOf(hex, moon, t)!;
    const h = positionOf(hex, host, t)!;
    expect(Math.hypot(h.x, h.y)).toBeCloseTo(orbitMillionKm(host.orbit!) * 1e6, -3);
    expect(Math.hypot(p.x - h.x, p.y - h.y)).toBeCloseTo(moon.orbit! * host.radius!, -1);
    const later = positionOf(hex, host, t + 30 * DAY)!;
    expect(Math.hypot(later.x - h.x, later.y - h.y)).toBeGreaterThan(0);
  });
});

describe('Reise im System in der Ebene (2026-12-07c)', () => {
  it('fliegt gerade zum Ort des Ziels bei der Ankunft; Weg und Dauer passen zusammen', () => {
    const c = demo();
    const hex = c.hexes[0]!;
    const main = hex.worlds.find((w) => w.id === hex.main)!;
    const planet = hex.worlds.find((w) => w.moonOf === undefined && w.kind === 'world' && w.id !== main.moonOf)!;
    const route = systemRoute(c.hexes, main.id, planet.id, c.day, 1);
    const seconds = 2 * Math.sqrt((route.km * 1000) / 10);
    const at = positionOf(hex, planet, secondsAtDay(c.day) + seconds)!;
    expect(Math.hypot(at.x - route.to.x, at.y - route.to.y)).toBeLessThan(2_000);
    expect(route.km).toBeCloseTo(Math.hypot(route.to.x - route.from.x, route.to.y - route.from.y), 0);
  });

  it('hängt vom Tag ab, und der Bahnabstand ist höchstens ihr günstigster Fall', () => {
    const c = demo();
    const hex = c.hexes[0]!;
    const main = hex.worlds.find((w) => w.id === hex.main)!;
    const giant = hex.worlds.find((w) => w.id === main.moonOf)!;
    const planet = hex.worlds.find((w) => w.moonOf === undefined && w.kind === 'world')!;
    const gap = Math.abs(orbitMillionKm(giant.orbit!) - orbitMillionKm(planet.orbit!)) * 1e6;
    const over = Array.from({ length: 40 }, (_, i) => systemDistance(c.hexes, main.id, planet.id, c.day + i * 30, 2));
    expect(Math.min(...over)).toBeGreaterThan(gap * 0.95);
    expect(Math.max(...over) - Math.min(...over)).toBeGreaterThan(1_000_000);
  });

  it('rechnet den Weg einer gespeicherten Reise aus Abflugtag und Dauer, und wo sie unterwegs steht', () => {
    const c = demo();
    const hex = c.hexes[0]!;
    const main = hex.worlds.find((w) => w.id === hex.main)!;
    const planet = hex.worlds.find((w) => w.moonOf === undefined && w.kind === 'world')!;
    const hours = flightHours(systemDistance(c.hexes, main.id, planet.id, c.day, 1), 1);
    const route = journeyRoute(c.hexes, { from: main.id, to: planet.id, day: c.day, hours });
    expect(journeyPositionAt(route, hours, 0)).toEqual(route.from);
    expect(journeyPositionAt(route, hours, 999)).toEqual(route.to);
    const half = journeyPositionAt(route, hours, hours / 48);
    expect(half.x).toBeCloseTo((route.from.x + route.to.x) / 2, -2);
    const quarter = journeyPositionAt(route, hours, hours / 96);
    // Bis zur Mitte beschleunigt: nach einem Viertel der Zeit erst ein Achtel des Wegs.
    expect(Math.hypot(quarter.x - route.from.x, quarter.y - route.from.y) / route.km).toBeCloseTo(0.125, 2);
  });
});
