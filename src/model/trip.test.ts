import { describe, expect, it } from 'vitest';
import {
  book,
  cancelTrip,
  createCampaign,
  distanceKm,
  driveDay,
  fromCampaignFile,
  fundsOf,
  LANDFORM_CODES,
  legHours,
  legRent,
  dailyRent,
  flies,
  vehicleOf,
  moveParty,
  parkVehicles,
  planOptions,
  isTravelEntry,
  travelTrace,
  leftBehind,
  livingCharacters,
  planTrip,
  positionAt,
  removeLogEntry,
  setHexes,
  setLocation,
  startTrip,
  surfaceGrid,
  toCampaignFile,
  totalHours,
  tripSurface,
  highportAltitudeKm,
  orbitHours,
  terrainOfPlace,
  type Campaign,
  hexFromFlat,
  type Hex,
  type Landform,
  type SurfaceMap,
} from '.';
import { fixedClock } from './testing';

const grid = surfaceGrid(2);
const clock = fixedClock();

/** Eine Karte der Größe 2: überall offenes Land, mit Ausnahmen. */
function mapWith(landform: Readonly<Record<number, Landform>> = {}, extra: Partial<SurfaceMap> = {}): SurfaceMap {
  let landforms = '';
  for (let c = 0; c < grid.cells; c++) landforms += LANDFORM_CODES[landform[c] ?? 'open'];
  return { landforms, ...extra };
}

function world(map: SurfaceMap, tech = 8, atmosphere = 6): Hex {
  return hexFromFlat({
    column: 1,
    row: 1,
    empty: false,
    name: 'Mora',
    navalBase: false,
    scoutBase: false,
    gasGiant: false,
    uwp: { starport: 12, size: 2, atmosphere, hydrographics: 7, population: 6, government: 4, law: 3, tech },
    temperature: 'temperate',
    surface: { water: 70, plates: 5, majorContinents: 3, minorContinents: 3, majorIslands: 4, archipelagos: 6, majorOceans: 0, minorOceans: 0, smallSeas: 0, scatteredLakes: 0, life: true },
    populationMultiplier: 2,
    map,
  });
}

/** Eine Kette benachbarter Felder ab `from`, `length` lang, immer weiter weg. */
function chain(from: number, length: number): number[] {
  const cells = [from];
  while (cells.length < length) {
    const last = cells.at(-1)!;
    const next = grid.neighbors[last]!.filter((q) => !cells.includes(q)).sort((a, b) => distanceKm(grid, 2, from, b) - distanceKm(grid, 2, from, a))[0]!;
    cells.push(next);
  }
  return cells;
}

function campaignOn(map: SurfaceMap, cell: number, options: { tech?: number; atmosphere?: number; funds?: number } = {}): Campaign {
  let c = setLocation(setHexes(createCampaign(), [world(map, options.tech, options.atmosphere)]), '0101');
  c = moveParty(c, { world: '0101', cell });
  if (options.funds) c = book(c, 'income', options.funds, clock);
  return c;
}

const line = chain(0, 6);

describe('Route', () => {
  it('geht zu Fuß, wenn nichts anderes da ist', () => {
    const c = campaignOn(mapWith(), line[0]!);
    const trip = planTrip(c, line[2]!, { rent: false });
    expect(trip.legs.map((l) => l.by)).toEqual(['walk']);
    expect(trip.legs[0]!.cells[0]).toBe(line[0]);
    expect(trip.legs[0]!.cells.at(-1)).toBe(line[2]);
    const surface = tripSurface(c)!;
    // Offenes Land: 4 km/h.
    expect(totalHours(surface, trip)).toBeCloseTo((distanceKm(grid, 2, line[0]!, line[1]!) + distanceKm(grid, 2, line[1]!, line[2]!)) / 4, 1);
  });

  it('findet keinen Weg über Wasser zu Fuß', () => {
    const water = Object.fromEntries([...Array(grid.cells).keys()].filter((c) => c !== line[0]).map((c) => [c, 'water' as Landform]));
    const c = campaignOn(mapWith(water), line[0]!);
    expect(() => planTrip(c, line[3]!, { rent: false })).toThrow(/keinen Weg/);
  });

  it('nimmt das eigene Auto auf der Straße', () => {
    const road = line.slice(0, 5);
    const c0 = campaignOn(mapWith({}, { roads: [road] }), line[0]!);
    const c = { ...c0, stash: [{ of: 'vehicle-ground-car', count: 1 }] };
    const trip = planTrip(c, line[4]!, { rent: false });
    expect(trip.legs.map((l) => l.by)).toEqual(['ground-car']);
    expect(trip.legs[0]!.rented).toBe(false);
  });

  it('fährt mit dem Auto nicht ins offene Land: das letzte Stück zu Fuß', () => {
    const road = line.slice(0, 4);
    const c = { ...campaignOn(mapWith({}, { roads: [road] }), line[0]!), stash: [{ of: 'vehicle-ground-car', count: 1 }] };
    const trip = planTrip(c, line[4]!, { rent: false });
    expect(trip.legs.map((l) => l.by)).toEqual(['ground-car', 'walk']);
    expect(trip.legs[1]!.cells[0]).toBe(line[3]);
  });

  it('mietet in einer Siedlung einen Hubschrauber und fliegt gerade hin', () => {
    const c = campaignOn(mapWith({}, { towns: [[line[0]!, 1]] }), line[0]!, { funds: 100000 });
    const far = grid.cells - 1;
    const trip = planTrip(c, far, { rent: true });
    expect(trip.legs).toHaveLength(1);
    expect(trip.legs[0]!.rented).toBe(true);
    expect(trip.legs[0]!.cells).toEqual([line[0], far]);
    // Ohne Miete geht es nur zu Fuß.
    expect(planTrip(c, far, { rent: false }).legs.map((l) => l.by)).toEqual(['walk']);
  });

  it('mietet nur, was der TL der Welt und ihre Atmosphäre erlauben', () => {
    const far = grid.cells - 1;
    const low = campaignOn(mapWith({}, { towns: [[line[0]!, 1]] }), line[0]!, { tech: 5, funds: 100000 });
    expect(planTrip(low, far, { rent: true }).legs.every((l) => l.by !== 'helicopter' && l.by !== 'air-raft')).toBe(true);
    const thin = campaignOn(mapWith({}, { towns: [[line[0]!, 1]] }), line[0]!, { tech: 8, atmosphere: 2, funds: 100000 });
    expect(planTrip(thin, far, { rent: true }).legs.map((l) => l.by)).not.toContain('helicopter');
  });

  it('mietet nur, was die Kasse wenigstens für einen Tag hergibt', () => {
    const far = grid.cells - 1;
    // Cr4 500 in einer Kleinstadt: der Hubschrauber (Cr3 000 je Tag mit Aufschlag) ja, Air/Raft und Speeder nicht.
    const c = campaignOn(mapWith({}, { towns: [[line[0]!, 1]] }), line[0]!, { funds: 4500 });
    expect(planTrip(c, far, { rent: true }).legs.map((l) => l.by)).toEqual(['helicopter']);
    const broke = campaignOn(mapWith({}, { towns: [[line[0]!, 1]] }), line[0]!);
    expect(planTrip(broke, far, { rent: true }).legs.map((l) => l.by)).toEqual(['walk']);
  });
});

describe('Mieten in besiedeltem Gebiet (Owner, 9. Dezember 2026)', () => {
  const ora = { cell: line[0]!, name: 'Ora', population: 6, multiplier: 2, rank: 'primary' as const, port: 'C' as const };

  it('mietet auf einem besiedelten Feld ohne Siedlung ein Auto, aber kein Fluggerät', () => {
    const forms = Object.fromEntries(line.map((q) => [q, 'settled' as Landform]));
    const c = campaignOn(mapWith(forms), line[0]!, { funds: 100000 });
    const trip = planTrip(c, line[5]!, { rent: true });
    expect(trip.legs.some((l) => l.rented)).toBe(true);
    expect(trip.legs.some((l) => flies(vehicleOf(l.by)))).toBe(false);
    expect(planTrip(c, line[5]!, { rent: true, only: 'helicopter' }).legs.map((l) => l.by)).toEqual(['walk']);
  });

  it('mietet auf offenem Land ohne Siedlung nichts', () => {
    const c = campaignOn(mapWith(), line[0]!, { funds: 100000 });
    expect(planTrip(c, line[5]!, { rent: true }).legs.map((l) => l.by)).toEqual(['walk']);
  });

  it('kostet in einer Stadt 1 % des Kaufpreises je Tag, außerhalb 200 % mehr', () => {
    const settled = tripSurface(campaignOn(mapWith({ [line[0]!]: 'settled' }), line[0]!))!;
    const inCity = tripSurface(campaignOn(mapWith({}, { cities: [ora] }), line[0]!))!;
    const leg = { by: 'helicopter', rented: true, cells: [line[0]!, line[3]!] };
    expect(legRent(inCity, leg)).toBe(1000);
    expect(legRent(settled, leg)).toBe(3000);
    expect(dailyRent('helicopter', true)).toBe(1000);
    expect(dailyRent('helicopter', false)).toBe(3000);
  });

  it('mietet ein Boot an einem besiedelten Küstenfeld und legt dort ab', () => {
    const land = new Set([line[0]!]);
    const forms: Record<number, Landform> = Object.fromEntries([...Array(grid.cells).keys()].filter((q) => !land.has(q)).map((q) => [q, 'water' as Landform]));
    forms[line[0]!] = 'settled';
    const c = campaignOn(mapWith(forms), line[0]!, { funds: 100000 });
    const trip = planTrip(c, line[5]!, { rent: true, only: 'motor-boat' });
    expect(trip.legs.map((l) => [l.by, l.rented])).toEqual([['motor-boat', true]]);
  });
});

describe('Varianten der Route', () => {
  it('bietet immer auch nur zu Fuß, selbst wenn das eigene Boot ab der Küstenstadt schneller ist (2026-12-09)', () => {
    // Küstenstädte an line[0] und line[3], dazwischen Dschungel, ringsum Wasser; das Ziel liegt im Land.
    const land = new Set(line.slice(0, 5));
    const forms: Record<number, Landform> = Object.fromEntries([...Array(grid.cells).keys()].filter((q) => !land.has(q)).map((q) => [q, 'water' as Landform]));
    forms[line[1]!] = 'jungle';
    forms[line[2]!] = 'jungle';
    const c = { ...campaignOn(mapWith(forms, { towns: [[line[0]!, 1], [line[3]!, 1]] }), line[0]!), stash: [{ of: 'vehicle-motor-boat', count: 1 }] };
    const options = planOptions(c, line[4]!).map((t) => t.legs.map((l) => `${l.by}${l.rented ? '*' : ''}`).join(' '));
    // Ohne Geld zum Mieten: das eigene Boot oben (es legt am Ziel an der Küste an, 2026-12-08c), darunter zu Fuß.
    expect(options).toEqual(['motor-boat', 'walk']);
  });

  it('bietet zu Fuß und je Mietfahrzeug eine Variante, die schnellste zuerst', () => {
    const road = line.slice(0, 5);
    const c = campaignOn(mapWith({}, { towns: [[line[0]!, 1]], roads: [road] }), line[0]!, { funds: 1_000_000 });
    const options = planOptions(c, line[4]!);
    const main = options.map((t) => t.legs.map((l) => `${l.by}${l.rented ? '*' : ''}`).join(' '));
    expect(main.at(-1)).toBe('walk');
    expect(main).toContain('ground-car*');
    expect(main.some((m) => m.includes('speeder*'))).toBe(true);
    expect(main.some((m) => m.includes('wheeled-atv*'))).toBe(true);
    expect(new Set(main).size).toBe(main.length);
    const surface = tripSurface(c)!;
    const hours = options.map((t) => totalHours(surface, t));
    expect([...hours].sort((a, b) => a - b)).toEqual(hours);
  });
});

describe('Fahrt Tag für Tag', () => {
  it('fährt 8 Stunden je Tag, setzt den Aufenthaltsort und kommt an', () => {
    const c0 = campaignOn(mapWith(), line[0]!);
    const trip = planTrip(c0, line[1]!, { rent: false });
    let c = startTrip(c0, trip);
    const surface = tripSurface(c)!;
    const days = Math.ceil(totalHours(surface, trip) / 8);
    expect(days).toBeGreaterThan(1);
    c = driveDay(c, clock);
    expect(c.trip?.hours).toBe(8);
    expect(c.day).toBe(c0.day + 1);
    expect(c.log.at(-1)).toMatchObject({ kind: 'tripDay', hours: 8, rent: 0, arrived: false });
    // Das Feld ist noch nicht erreicht: die Gruppe steht noch am Start.
    expect(c.location).toEqual({ world: '0101', cell: line[0] });
    for (let d = 1; d < days; d++) c = driveDay(c, clock);
    expect(c.trip).toBeUndefined();
    expect(c.location).toEqual({ world: '0101', cell: line[1] });
    expect(c.log.at(-1)).toMatchObject({ kind: 'tripDay', arrived: true });
    expect(c.day).toBe(c0.day + days);
  });

  it('bucht die Miete je Reisetag mit gemietetem Abschnitt', () => {
    const c0 = campaignOn(mapWith({}, { towns: [[line[0]!, 1]] }), line[0]!, { funds: 100000 });
    const trip = planTrip(c0, grid.cells - 1, { rent: true });
    const c = driveDay(startTrip(c0, trip), clock);
    const rent = c.bookings.at(-1)!;
    expect(rent.kind).toBe('rent');
    expect(rent.rentFor).toBe(c.log.length - 1);
    // 1 % des Kaufpreises je Tag, in einer Kleinstadt (keine Stadt) 200 % mehr.
    expect(-rent.amount).toBe(Math.round((({ helicopter: 100000, 'air-raft': 600000, gcarrier: 1000000, speeder: 1000000, 'grav-belt': 100000 } as Record<string, number>)[trip.legs[0]!.by]! * 3) / 100));
    expect(fundsOf(c)).toBe(100000 + rent.amount);
  });

  it('fährt nicht ohne Geld für die Miete', () => {
    const c0 = campaignOn(mapWith({}, { towns: [[line[0]!, 1]] }), line[0]!, { funds: 100000 });
    const trip = planTrip(c0, grid.cells - 1, { rent: true });
    const broke = { ...startTrip(c0, trip), bookings: [] };
    expect(() => driveDay(broke, clock)).toThrow(/Miete/);
  });

  it('stellt das eigene Auto ab, wenn die Gruppe fliegt, und hält es beim Import', () => {
    const c0 = { ...campaignOn(mapWith({}, { towns: [[line[0]!, 1]] }), line[0]!, { funds: 100000 }), stash: [{ of: 'vehicle-ground-car', count: 1 }] };
    const trip = planTrip(c0, grid.cells - 1, { rent: true });
    expect(trip.legs[0]!.rented).toBe(true);
    const c = driveDay(startTrip(c0, trip), clock);
    expect(c.stash).toEqual([{ of: 'vehicle-ground-car', count: 1, parked: { world: '0101', cell: line[0] } }]);
    const read = fromCampaignFile(toCampaignFile(c), c.id);
    expect(read.stash).toEqual(c.stash);
    expect(read.trip).toEqual(c.trip);
  });

  it('holt ein abgestelltes Auto wieder ab', () => {
    const road = line.slice(0, 5);
    const c0 = { ...campaignOn(mapWith({}, { roads: [road] }), line[0]!), stash: [{ of: 'vehicle-ground-car', count: 1, parked: { world: '0101', cell: line[0]! } }] };
    const trip = planTrip(c0, line[4]!, { rent: false });
    expect(trip.legs.map((l) => l.by)).toEqual(['ground-car']);
    const c = driveDay(startTrip(c0, trip), clock);
    expect(c.stash).toEqual([{ of: 'vehicle-ground-car', count: 1 }]);
  });

  it('weiß, wo die Gruppe unterwegs ist, und bricht ab, wo sie ist', () => {
    const c0 = campaignOn(mapWith(), line[0]!);
    const trip = planTrip(c0, line[4]!, { rent: false });
    const surface = tripSurface(c0)!;
    const first = legHours(surface, { ...trip.legs[0]!, cells: trip.legs[0]!.cells.slice(0, 2) });
    expect(positionAt(surface, trip, first + 0.01).cell).toBe(trip.legs[0]!.cells[1]);
    let c = startTrip(c0, trip);
    while (c.trip && c.trip.hours < first) c = driveDay(c, clock);
    c = cancelTrip(c);
    expect(c.trip).toBeUndefined();
    expect(c.location?.cell).toBe(trip.legs[0]!.cells[1]);
  });

  it('lässt Reisetage nicht löschen; von Hand versetzen beendet die Fahrt', () => {
    const c0 = campaignOn(mapWith(), line[0]!);
    const c = driveDay(startTrip(c0, planTrip(c0, line[3]!, { rent: false })), clock);
    expect(() => removeLogEntry(c, c.log.length - 1)).toThrow(/Reisetag/);
    expect(moveParty(c, { world: '0101', cell: line[5]! }).trip).toBeUndefined();
  });

  it('vor einer Reise zu einer anderen Welt bleiben die Fahrzeuge am Aufenthaltsort', () => {
    const c0 = { ...campaignOn(mapWith(), line[0]!), stash: [{ of: 'vehicle-ground-car', count: 2 }] };
    expect(parkVehicles(c0).stash).toEqual([{ of: 'vehicle-ground-car', count: 2, parked: { world: '0101', cell: line[0] } }]);
  });
});

describe('Gelände aus dem Aufenthaltsort (2026-11-15b)', () => {
  it('folgt der Geländeart des Feldes, in der Stadt City; von Hand ändern geht bis zum nächsten Ort', () => {
    const map = mapWith({ [line[1]!]: 'mountain', [line[2]!]: 'water' }, { cities: [{ cell: line[3]!, name: 'Ora', population: 5, multiplier: 2, rank: 'primary', port: 'C' }] });
    let c = campaignOn(map, line[1]!);
    expect(c.terrain).toBe('mountain');
    expect(terrainOfPlace(c.hexes, { world: '0101', cell: line[2]! })).toBe('maritime-surface');
    expect(terrainOfPlace(c.hexes, { world: '0101', cell: line[3]! })).toBe('city');
    expect(terrainOfPlace(c.hexes, { world: '0101', city: 0 })).toBe('city');
    expect(terrainOfPlace(c.hexes, { world: '0101' })).toBeUndefined();
    c = { ...c, terrain: 'ruins' };
    c = moveParty(c, { world: '0101', cell: line[0]! });
    expect(c.terrain).toBe('forest');
    // Unterwegs folgt das Gelände dem erreichten Feld.
    let t = startTrip(c, planTrip(c, line[1]!, { rent: false }));
    while (t.trip) t = driveDay(t, clock);
    expect(t.terrain).toBe('mountain');
  });
});

describe('Gemischte Varianten', () => {
  it('mietet nacheinander Auto, Boot und wieder Auto, wo das schneller ist als zu Fuß', () => {
    // Straße bis zum Hafen, sonst überall Wasser, drüben ein Hafen und eine Straße zum Ziel.
    const land = new Set([line[0]!, line[1]!, line[4]!, line[5]!]);
    const water = Object.fromEntries([...Array(grid.cells).keys()].filter((q) => !land.has(q)).map((q) => [q, 'water' as Landform]));
    const map = mapWith(water, { towns: [[line[0]!, 1], [line[1]!, 1], [line[4]!, 1]].sort((p, q) => p[0]! - q[0]!) as [number, number][], roads: [[line[0]!, line[1]!], [line[4]!, line[5]!]] });
    // TL 5: kein Hubschrauber, nur Auto, Boot und (ohne Flugplatz) kein Flugzeug.
    const c = campaignOn(map, line[0]!, { tech: 5, funds: 1_000_000 });
    const options = planOptions(c, line[5]!);
    // Mit TL 6 lohnt das teure Boot nie: gemischt heißt dann Auto, Hubschrauber, Auto.
    const air = planOptions(campaignOn(map, line[0]!, { tech: 6, funds: 1_000_000 }), line[5]!).map((t) => t.legs.filter((l) => l.rented).map((l) => l.by).join(' '));
    expect(air).toContain('ground-car helicopter ground-car');
    const kinds = options.map((t) => t.legs.filter((l) => l.rented).map((l) => l.by));
    expect(kinds.some((k) => k.includes('ground-car') && k.includes('motor-boat'))).toBe(true);
    // Ohne Boot oder Fluggerät kommt man nicht übers Wasser; das Boot fährt nicht über Land von Ort zu Ort.
    expect(kinds.every((k) => k.some((v) => ['motor-boat', 'submersible', 'hovercraft', 'helicopter', 'primitive-biplane', 'fixed-wing-aircraft'].includes(v)))).toBe(true);
    for (const t of options) for (const l of t.legs.filter((leg) => leg.by === 'motor-boat')) expect(l.cells.slice(1, -1).every((q) => !land.has(q))).toBe(true);
  });
});

describe('Anlegen an der Küste (2026-12-08c)', () => {
  // Land an beiden Enden der Kette, ohne Siedlung, dazwischen Wasser.
  const land = new Set([line[0]!, line[5]!]);
  const water = Object.fromEntries([...Array(grid.cells).keys()].filter((q) => !land.has(q)).map((q) => [q, 'water' as Landform]));

  it('legt das eigene Boot an einem Küstenfeld ohne Stadt ab und an', () => {
    const c = { ...campaignOn(mapWith(water), line[0]!), stash: [{ of: 'vehicle-motor-boat', count: 1 }] };
    const trip = planTrip(c, line[5]!, { rent: false });
    expect(trip.legs.map((l) => l.by)).toEqual(['motor-boat']);
    const surface = tripSurface(c)!;
    // Ab- und Anlegen so schnell wie im Hafen (20 km/h), dazwischen 60 km/h auf dem Wasser.
    const km = (i: number) => distanceKm(grid, 2, trip.legs[0]!.cells[i]!, trip.legs[0]!.cells[i + 1]!);
    const cells = trip.legs[0]!.cells;
    const expected = cells.slice(0, -1).reduce((h, _, i) => h + km(i) / (i === 0 || i === cells.length - 2 ? 20 : 60), 0);
    expect(totalHours(surface, trip)).toBeCloseTo(expected, 5);
    let t = startTrip(c, trip);
    while (t.trip) t = driveDay(t, clock);
    expect(t.location).toEqual({ world: '0101', cell: line[5] });
    expect(t.stash).toEqual([{ of: 'vehicle-motor-boat', count: 1 }]);
  });

  it('trägt das Boot nicht über eine Landenge', () => {
    // Wasser, ein Feld Land, Wasser: Das Boot legt an, man geht zu Fuß weiter, und es bleibt stehen.
    const isthmus = new Set([line[0]!, line[3]!]);
    const map = mapWith(Object.fromEntries([...Array(grid.cells).keys()].filter((q) => !isthmus.has(q)).map((q) => [q, 'water' as Landform])));
    const c = { ...campaignOn(map, line[0]!), stash: [{ of: 'vehicle-motor-boat', count: 1 }] };
    // Hinter der Landenge kommt man nur mit dem Boot weiter; zu Fuß geht es nicht übers Wasser.
    const across = grid.neighbors[line[3]!]!.filter((q) => !isthmus.has(q) && !grid.neighbors[line[0]!]!.includes(q) && q !== line[0]);
    for (const q of across) {
      const reach = (() => {
        try {
          return planTrip(c, q, { rent: false });
        } catch {
          return undefined;
        }
      })();
      if (reach) expect(reach.legs.every((l) => l.by !== 'motor-boat' || !l.cells.slice(1, -1).includes(line[3]!))).toBe(true);
    }
    const trip = planTrip(c, line[3]!, { rent: false });
    expect(trip.legs.map((l) => l.by)).toEqual(['motor-boat']);
    // Von Hand über die Landenge: Die Prüfung weist das zurück.
    const after = grid.neighbors[line[3]!]!.find((q) => !isthmus.has(q) && q !== trip.legs[0]!.cells.at(-2))!;
    expect(() => startTrip(c, { hours: 0, legs: [{ by: 'motor-boat', rented: false, cells: [...trip.legs[0]!.cells, after] }] })).toThrow(/nicht durch/);
  });

  it('holt das abgestellte Boot am Küstenfeld wieder ab', () => {
    const c0 = campaignOn(mapWith(water), line[5]!);
    const c = { ...c0, stash: [{ of: 'vehicle-motor-boat', count: 1, parked: { world: '0101', cell: line[5]! } }] };
    expect(planTrip(c, line[0]!, { rent: false }).legs.map((l) => l.by)).toEqual(['motor-boat']);
  });
});

describe('Linienflug (2026-11-15c)', () => {
  const far = grid.cells - 1;
  const city = (cell: number, name: string, port: 'A' | 'C' | 'D' | 'F') => ({ cell, name, population: 6, multiplier: 2, rank: 'primary' as const, port });

  it('fliegt zwischen zwei Städten mit Hafen A–C oder F; der Fahrpreis gilt je SC und Flugstunde', () => {
    const map = mapWith({}, { cities: [city(line[0]!, 'Ora', 'C'), city(far, 'Bel', 'F')].sort((a, b) => a.cell - b.cell) });
    const c0 = campaignOn(map, line[0]!, { tech: 8, funds: 100_000 });
    const trip = planOptions(c0, far).find((t) => t.legs.some((l) => l.by === 'airline'))!;
    expect(trip.legs).toEqual([{ by: 'airline', rented: false, cells: [line[0], far] }]);
    const surface = tripSurface(c0)!;
    const persons = livingCharacters(c0).length;
    const fare = Math.round(100 * persons * legHours(surface, trip.legs[0]!));
    const c = driveDay(startTrip(c0, trip), clock);
    expect(c.log.at(-1)).toMatchObject({ kind: 'tripDay', fare, rent: 0 });
    expect(c.bookings.at(-1)).toMatchObject({ kind: 'fare', amount: -fare, rentFor: c.log.length - 1 });
    const read = fromCampaignFile(toCampaignFile(c), c.id);
    expect(read.bookings.at(-1)).toEqual(c.bookings.at(-1));
  });

  it('nicht bei Hafen D, nicht unter TL 6 und nicht bei dünner Atmosphäre', () => {
    const uses = (port: 'C' | 'D', options: { tech?: number; atmosphere?: number }) => {
      const map = mapWith({}, { cities: [city(line[0]!, 'Ora', 'C'), city(far, 'Bel', port)].sort((a, b) => a.cell - b.cell) });
      return planOptions(campaignOn(map, line[0]!, { funds: 100_000, ...options }), far).some((t) => t.legs.some((l) => l.by === 'airline'));
    };
    expect(uses('C', { tech: 8 })).toBe(true);
    expect(uses('D', { tech: 8 })).toBe(false);
    expect(uses('C', { tech: 5 })).toBe(false);
    expect(uses('C', { tech: 8, atmosphere: 3 })).toBe(false);
  });
});

describe('Eigene Fahrzeuge in der Planung', () => {
  it('Varianten mit eigenem Fahrzeug zuerst; eine Variante sagt, welches Fahrzeug wo stehen bleibt', () => {
    const road = line.slice(0, 5);
    const c = { ...campaignOn(mapWith({}, { towns: [[line[0]!, 1]], roads: [road] }), line[0]!, { funds: 1_000_000 }), stash: [{ of: 'vehicle-ground-car', count: 1 }] };
    const options = planOptions(c, line[4]!);
    expect(options[0]!.legs.map((l) => `${l.by}${l.rented ? '*' : ''}`)).toEqual(['ground-car']);
    expect(leftBehind(c, options[0]!)).toEqual([]);
    const flight = options.find((t) => t.legs.some((l) => l.by === 'helicopter'))!;
    expect(leftBehind(c, flight)).toEqual([{ item: 'vehicle-ground-car', count: 1, place: { world: '0101', cell: line[0] } }]);
    // Wer nur rechnet, ändert nichts: Das Auto ist noch bei der Gruppe.
    expect(c.stash).toEqual([{ of: 'vehicle-ground-car', count: 1 }]);
  });
});

describe('Wo die Gruppe auf einem Flug ist (2026-11-29)', () => {
  it('mitten im Flug über dem Feld unter dem Fluggerät, auf dem Großkreis; am Start und am Ende die Felder des Abschnitts', () => {
    const c0 = campaignOn(mapWith({ [line[0]!]: 'settled' }, { towns: [[line[0]!, 1]] }), line[0]!, { funds: 100_000 });
    const flight = startTrip(c0, planTrip(c0, grid.cells - 1, { rent: true }));
    const surface = tripSurface(flight)!;
    const trip = flight.trip!;
    const leg = trip.legs.findIndex((l) => flies(vehicleOf(l.by)));
    expect(leg).toBeGreaterThanOrEqual(0);
    let before = 0;
    for (let l = 0; l < leg; l++) before += legHours(surface, trip.legs[l]!);
    const hours = legHours(surface, trip.legs[leg]!);
    const [a, b] = [trip.legs[leg]!.cells[0]!, trip.legs[leg]!.cells.at(-1)!];
    expect(positionAt(surface, trip, before).cell).toBe(a);
    const middle = positionAt(surface, trip, before + hours / 2).cell;
    expect(middle).not.toBe(a);
    expect(middle).not.toBe(b);
  });
});

describe('Wo ich war', () => {
  it('erkennt Reisetage und zeichnet die Strecken aus dem Log nach', () => {
    let c = campaignOn(mapWith({ [line[0]!]: 'settled' }), line[0]!);
    c = { ...c, log: [{ kind: 'dice', at: '2026-01-01T00:00:00.000Z', dice: [1, 2], place: { world: '0101', cell: line[0]! } }] };
    let t = startTrip(c, planTrip(c, line[2]!, { rent: false }));
    while (t.trip) t = driveDay(t, clock);
    const travel = t.log.map((_, i) => isTravelEntry(t.log, i));
    expect(travel[0]).toBe(false);
    expect(travel.slice(1).every(Boolean)).toBe(true);
    const trace = travelTrace(t, '0101');
    expect(trace[0]![0]).toBe(line[0]);
    expect(trace.at(-1)![1]).toBe(line[2]);
  });
});


describe('Highport (2026-11-28b)', () => {
  const port = line[3]!;
  const stationMap = mapWith({}, {
    cities: [
      { cell: port, name: 'Unten', population: 6, multiplier: 2, rank: 'primary', port: 'B' },
      { name: 'Mora Highport', population: 0, multiplier: 1, rank: 'secondary', port: 'B' },
    ],
    highport: 1,
  });
  function onStation(cell: number | 'highport', funds = 100000): Campaign {
    const hex = world(stationMap);
    const withB: Hex = { ...hex, worlds: hex.worlds.map((w) => ({ ...w, uwp: { ...w.uwp, starport: 11 } })) };
    let c = setLocation(setHexes(createCampaign(), [withB]), '0101');
    c = moveParty(c, cell === 'highport' ? { world: '0101', city: 1 } : { world: '0101', cell });
    return book(c, 'income', funds, clock);
  }

  it('geostationär: Höhe gut fünfeinhalb Weltradien, das Shuttle braucht Minuten', () => {
    const surface = tripSurface(onStation(line[0]!))!;
    expect(highportAltitudeKm(surface) / 1600).toBeCloseTo(5.6, 1);
    expect(orbitHours(surface, { id: 's', name: 'S', craft: 'shuttle', orbit: true, speeds: [], landsOn: [], landsAt: [] }) * 60).toBeLessThan(30);
  });

  it('hinauf: zum Hafen fahren, dann mit dem Shuttle; am Ende steht die Gruppe am Highport', () => {
    let c = onStation(line[0]!);
    const options = planOptions(c, 'highport');
    const trip = options.find((t) => t.legs.at(-1)!.by === 'shuttle')!;
    expect(trip.legs.at(-1)).toEqual({ by: 'shuttle', rented: false, cells: [port], highport: 'end' });
    expect(trip.legs[0]!.cells[0]).toBe(line[0]);
    const before = fundsOf(c);
    c = startTrip(c, trip);
    for (let day = 0; day < 200 && c.trip; day++) c = driveDay(c, clock);
    expect(c.trip).toBeUndefined();
    expect(c.location).toEqual({ world: '0101', city: 1 });
    expect(fundsOf(c)).toBeLessThan(before);
  });

  it('hinunter: zuerst das Shuttle zum Hafen, dann weiter am Boden', () => {
    let c = onStation('highport');
    const trip = planOptions(c, line[5]!)[0]!;
    expect(trip.legs[0]).toEqual({ by: 'shuttle', rented: false, cells: [port], highport: 'start' });
    expect(trip.legs.at(-1)!.cells.at(-1)).toBe(line[5]);
    c = startTrip(c, trip);
    for (let day = 0; day < 200 && c.trip; day++) c = driveDay(c, clock);
    expect(c.location).toEqual({ world: '0101', cell: line[5] });
  });

  it('mit dem eigenen Air/Raft direkt hinauf, mit der echten Flugzeit; die Fahrt übersteht Speichern und Laden', () => {
    const c0 = { ...onStation(line[0]!), stash: [{ of: 'vehicle-air-raft', count: 1 }] };
    const trip = planOptions(c0, 'highport').find((t) => t.legs.length === 1 && t.legs[0]!.by === 'air-raft')!;
    expect(trip.legs).toEqual([{ by: 'air-raft', rented: false, cells: [line[0]], highport: 'end' }]);
    const surface = tripSurface(c0)!;
    expect(legHours(surface, trip.legs[0]!)).toBeCloseTo(highportAltitudeKm(surface) / 100, 5);
    const c = startTrip(c0, trip);
    expect(fromCampaignFile(toCampaignFile(c), c.id).trip).toEqual(c.trip);
  });

  it('am Highport ohne Shuttle-Hafen gibt es keinen Weg; ohne Orbit-Fahrzeug kein Abschnitt dorthin', () => {
    const c = onStation(line[0]!);
    expect(() => startTrip(c, { hours: 0, legs: [{ by: 'walk', rented: false, cells: [line[0]!], highport: 'end' }] })).toThrow('erreicht den Orbit nicht');
    expect(() => startTrip(c, { hours: 0, legs: [{ by: 'shuttle', rented: false, cells: [line[0]!], highport: 'end' }] })).toThrow('landet nur an seinen Häfen');
  });
});

describe('Shuttle ohne Hafen am Boden (Owner, 28. November 2026)', () => {
  const bare = mapWith({ [line[2]!]: 'water' }, { cities: [{ name: 'Mora Highport', population: 1, multiplier: 4, rank: 'primary', port: 'B' }], highport: 0 });
  function onBare(at: number | 'highport'): Campaign {
    const hex = world(bare);
    const withB: Hex = { ...hex, worlds: hex.worlds.map((w) => ({ ...w, uwp: { ...w.uwp, starport: 11 } })) };
    let c = setLocation(setHexes(createCampaign(), [withB]), '0101');
    c = moveParty(c, at === 'highport' ? { world: '0101', city: 0 } : { world: '0101', cell: at });
    return book(c, 'income', 100000, clock);
  }

  it('hinunter: das Shuttle landet direkt auf dem Ziel, nicht auf Wasser', () => {
    let c = onBare('highport');
    expect(planOptions(c, line[4]!)[0]!.legs).toEqual([{ by: 'shuttle', rented: false, cells: [line[4]], highport: 'start' }]);
    expect(() => planOptions(c, line[2]!)).toThrow('keinen Weg');
    c = startTrip(c, planOptions(c, line[4]!)[0]!);
    for (let day = 0; day < 5 && c.trip; day++) c = driveDay(c, clock);
    expect(c.location).toEqual({ world: '0101', cell: line[4] });
  });

  it('hinauf: das Shuttle holt die Gruppe dort ab, wo sie steht', () => {
    const c = onBare(line[0]!);
    expect(planOptions(c, 'highport').some((t) => t.legs.length === 1 && t.legs[0]!.by === 'shuttle' && t.legs[0]!.cells[0] === line[0])).toBe(true);
  });
});
