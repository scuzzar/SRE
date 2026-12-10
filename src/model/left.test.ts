import { describe, expect, it } from 'vitest';
import { createDemoCampaign, fromCampaignFile, readyForParty, toCampaignFile, type Campaign } from '.';
import { possessionKey } from './campaign';
import { atShip, CABIN_TONS, groupShip, leave, leaveBlocker, pickUp, pickUpBlocker, releaseShips, loseShips, stowageOf } from './left';
import { portCities } from './landing';
import { worldById } from './sector';
import { activeShip, freeCargoOf } from './ship';
import { loadOf } from './stash';
import { shipDesignOf } from './reference';
import { fixedClock, seededRandom } from './testing';
import { landAt } from './upkeep';
import { parkVehicles } from './trip';

const clock = fixedClock();

/** Die Demo, gelandet in einer Hafenstadt auf Kessra; das Schiff steht dort, das Gepäck hat ein Air/Raft und ein Fell. */
function landed(): Campaign {
  const c = createDemoCampaign(clock);
  const ready = { ...c, hexes: readyForParty(c.hexes, '0405', seededRandom(5)) };
  const port = portCities(worldById(ready.hexes, '0405'))[0]!;
  const there = landAt(ready, { city: port.city }, clock);
  return { ...there, stash: [{ of: 'vehicle-air-raft', count: 1 }, { of: 'medical-kit', count: 2 }] };
}

const key = (c: Campaign, of: string) => possessionKey(c.stash.find((p) => p.of === of && p.leftAt === undefined && p.leftIn === undefined)!);

describe('Zurücklassen (2026-12-10)', () => {
  it('lässt einen Teil hier zurück: der Besitz wird geteilt, Zurückgelassenes zählt nicht zur Last', () => {
    const c = landed();
    const before = loadOf(c);
    const after = leave(c, key(c, 'medical-kit'), 1, 'here');
    expect(after.stash.filter((p) => p.of === 'medical-kit')).toEqual([
      { of: 'medical-kit', count: 1 },
      { of: 'medical-kit', count: 1, leftAt: c.location },
    ]);
    expect(loadOf(after)).toBeLessThan(before);
    // Abholen führt beides wieder zusammen.
    const back = pickUp(after, possessionKey(after.stash.find((p) => p.leftAt !== undefined)!), 1);
    expect(back.stash.filter((p) => p.of === 'medical-kit')).toEqual([{ of: 'medical-kit', count: 2 }]);
  });

  it('abholen nur am selben Ort; zurücklassen nur auf einem Feld oder in einer Stadt', () => {
    const c = leave(landed(), key(landed(), 'medical-kit'), 2, 'here');
    const away = { ...c, location: { world: '0405' } };
    const left = c.stash.find((p) => p.leftAt !== undefined)!;
    expect(pickUpBlocker(away, left)).toMatch(/nicht auf einem Feld/);
    const elsewhere = { ...c, location: { world: '0405', cell: 0 } };
    expect(pickUpBlocker(elsewhere, left)).toMatch(/anderen Ort/);
    expect(leaveBlocker(away, away.stash[0]!, 'here')).toMatch(/nicht auf einem Feld/);
  });

  it('ins Schiff, wenn die Gruppe bei ihm ist; es fliegt mit und kommt beim Verkauf zurück ins Gepäck', () => {
    const c = landed();
    const ship = activeShip(c);
    expect(atShip(c, ship)).toBe(true);
    const after = leave(c, key(c, 'vehicle-air-raft'), 1, { ship: ship.id });
    expect(after.stash.find((p) => p.of === 'vehicle-air-raft')).toEqual({ of: 'vehicle-air-raft', count: 1, leftIn: ship.id });
    // Weg vom Schiff: nicht erreichbar.
    const map = worldById(c.hexes, '0405')!.map!;
    const other = map.landforms.split('').findIndex((_, i) => !(map.cities ?? []).some((x) => x.cell === i));
    const walked = { ...after, location: { world: '0405', cell: other } };
    expect(atShip(walked, ship)).toBe(false);
    expect(pickUpBlocker(walked, walked.stash.find((p) => p.leftIn !== undefined)!)).toMatch(/nicht bei/);
    // Verkauft: zurück ins Gepäck.
    expect(releaseShips(after, new Set([ship.id])).stash.find((p) => p.of === 'vehicle-air-raft')).toEqual({ of: 'vehicle-air-raft', count: 1 });
    // Zerstört: verloren.
    expect(loseShips(after, new Set([ship.id])).stash.some((p) => p.of === 'vehicle-air-raft')).toBe(false);
  });

  it('Platz im Schiff: über 0,5 t belegt Laderaum, auch das Gepäck der Gruppe bei ihm', () => {
    const c = landed();
    const ship = activeShip(c);
    expect(groupShip(c)?.id).toBe(ship.id);
    // Air/Raft 4 t, zwei Medical Kits nach Gewicht; ausgerüstete Waffen der SC zählen mit.
    const stowage = stowageOf(c, ship);
    expect(stowage).toBeGreaterThan(4 - CABIN_TONS - 0.01);
    expect(freeCargoOf(c, ship)).toBeCloseTo(shipDesignOf(ship.design).cargo - stowage, 1);
    // Ohne Gepäck und ohne Ausrüstung bleibt alles in der Kabine.
    const empty = { ...c, stash: [], characters: c.characters.map((ch) => ({ ...ch, possessions: [] })) };
    expect(stowageOf(empty, ship)).toBe(0);
  });

  it('übersteht Speichern und Laden; das alte parked heißt jetzt leftAt', () => {
    const c = leave(landed(), key(landed(), 'medical-kit'), 1, 'here');
    expect(fromCampaignFile(toCampaignFile(c), c.id).stash).toEqual(c.stash);
    const old = toCampaignFile(c).replace('"leftAt"', '"parked"');
    expect(fromCampaignFile(old, c.id).stash).toEqual(c.stash);
  });
});

describe('Fahrzeuge bei der Reise zu einer anderen Welt (2026-12-10)', () => {
  it('mit eigenem Schiff fliegen sie mit, ohne bleiben sie am Aufenthaltsort', () => {
    const c = landed();
    expect(parkVehicles(c, true).stash.find((p) => p.of === 'vehicle-air-raft')).toEqual({ of: 'vehicle-air-raft', count: 1 });
    expect(parkVehicles(c).stash.find((p) => p.of === 'vehicle-air-raft')).toEqual({ of: 'vehicle-air-raft', count: 1, leftAt: c.location });
  });
});

describe('Alte Stände (vor 2026-12-10)', () => {
  it('eine Kampagnendatei mit parked liest sich als leftAt, auch wenn dort schon dasselbe liegt', () => {
    const c = landed();
    const at = c.location!;
    const file = JSON.parse(toCampaignFile(c)) as { campaign: { stash: unknown[] } };
    file.campaign.stash = [
      { of: 'vehicle-ground-car', count: 1, parked: at },
      { of: 'vehicle-ground-car', count: 2, leftAt: at },
      { of: 'medical-kit', count: 1 },
    ];
    const back = fromCampaignFile(JSON.stringify(file), c.id);
    expect(back.stash).toEqual([
      { of: 'vehicle-ground-car', count: 3, leftAt: at },
      { of: 'medical-kit', count: 1 },
    ]);
    // Danach wird nur noch leftAt gespeichert.
    expect(toCampaignFile(back)).not.toContain('parked');
  });
});

