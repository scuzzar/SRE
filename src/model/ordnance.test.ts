import { describe, expect, it } from 'vitest';
import {
  activeFlight,
  applyHits,
  launchCraft,
  ammoTonsOf,
  book,
  buyAmmunition,
  cargoOf,
  clearOrdnance,
  createDemoCampaign,
  endFirePhase,
  firePreview,
  fireHardpoint,
  foePrograms,
  foeTurrets,
  fromCampaignFile,
  hardpointBlocker,
  launchBlocker,
  launchOrdnance,
  placeFoe,
  reloadBlocker,
  reloadHardpoint,
  resolveOrdnance,
  runRound,
  sandBandsBetween,
  startFlight,
  strikeHits,
  strikeStopped,
  toCampaignFile,
  type Campaign,
  type Random,
  type SpaceUnit,
} from '.';
import { fixedClock } from './testing';

const clock = fixedClock();
const always = (n: number): Random => ({ int: (min, max) => Math.max(min, Math.min(max, n)) });

/** Die Demo mit Geld; das Schiff trägt einen Triple Turret mit Beam Laser, Missile Rack und Sandcaster, und Launch läuft. */
function armed(programs: readonly string[] = ['launch']): Campaign {
  const c = book(createDemoCampaign(clock), 'income', 5_000_000, clock);
  return {
    ...c,
    ships: c.ships.map((s, i) =>
      i === 0 ? { ...s, turrets: [{ type: 'triple', weapons: ['beam-laser', 'missile-rack', 'sandcaster'], loaded: [0, 3, 3] }], software: [...s.software.filter((p) => !programs.includes(p.program)), ...programs.map((program) => ({ program, slot: 'cpu' as const }))] } : s,
    ),
  };
}

/** Im Systemflug, ein angreifendes fremdes Schiff 7 Raumbänder voraus, nach der Bewegung (Feuerphase). */
function inFire(c: Campaign = armed(), design = 'A'): Campaign {
  const flying = placeFoe(startFlight(c, c.location!.world, clock), design, 'attack', clock);
  return runRound(flying, clock, always(3)).campaign;
}

describe('Raketen und Sand (Domänenmodell 2026-11-30)', () => {
  it('startet je Rack mit Munition eine Rakete auf das Ziel: neue Einheit hinter den Schiffen, Magazin, Logeintrag', () => {
    const c = launchOrdnance(inFire(), 0, 0, 'missile', 1, clock);
    const flight = activeFlight(c);
    const missile = flight.units.at(-1)!;
    expect(missile).toMatchObject({ kind: 'missile', target: 'Free Trader', own: true, burn: 30, launchedRound: 1, crashed: false });
    expect(missile.position).toEqual(flight.units[0]!.position);
    expect(missile.track).toHaveLength(flight.units[0]!.track.length);
    expect(c.ships[0]!.turrets[0]!.loaded).toEqual([0, 2, 3]);
    expect(c.log.at(-1)).toMatchObject({ kind: 'ordnanceLaunch', unit: c.ships[0]!.name, turret: 0, ordnance: 'missile', count: 1, target: 'Free Trader' });
    expect(flight.units[0]!.launchedTurrets).toEqual([0]);
    expect(launchBlocker(c, 0, 0, 'sand')).toMatch(/schon gestartet/);
  });

  it('startet Raketen und Sand zugleich (SR 41): zwei Einheiten, zwei Logeinträge', () => {
    const c = launchOrdnance(inFire(), 0, 0, 'both', 1, clock);
    const kinds = activeFlight(c).units.map((u) => u.kind);
    expect(kinds).toEqual([undefined, undefined, 'missile', 'sand']);
    expect(c.log.slice(-2).map((e) => (e.kind === 'ordnanceLaunch' ? e.ordnance : ''))).toEqual(['missile', 'sand']);
  });

  it('braucht Launch und Target in der CPU, die Feuerphase und ein Ziel', () => {
    expect(launchBlocker(inFire(armed([])), 0, 0, 'missile', 1)).toMatch(/Launch/);
    const flying = placeFoe(startFlight(armed(), armed().location!.world, clock), 'A', 'attack', clock);
    expect(launchBlocker(flying, 0, 0, 'missile', 1)).toMatch(/Bewegung/);
    expect(launchBlocker(inFire(), 0, 0, 'missile')).toMatch(/Ziel/);
  });

  it('lenkt sich auf ihr Ziel, fängt es ab und detoniert am Ende der Feuerphase', () => {
    let c = launchOrdnance(inFire(), 0, 0, 'missile', 1, clock);
    let strike;
    for (let k = 0; k < 6 && strike === undefined; k++) {
      c = endFirePhase(c, clock, always(3)).campaign;
      strike = c.log.find((e) => e.kind === 'missileStrike');
      if (strike || c.flight === undefined) break;
      c = runRound(c, clock, always(3)).campaign;
    }
    expect(strike).toMatchObject({ kind: 'missileStrike', target: 'Free Trader' });
    // Danach ist die Rakete fort.
    expect(activeFlight(c).units.some((u) => u.kind === 'missile' && u.own === true)).toBe(false);
  });

  it('rechnet die Treffer: 1W, Kontakt doppelt nur in der ersten Runde, je volle 30 km/s einer mehr; ECM 7+ und Sand 12+ halten auf', () => {
    expect(strikeHits({ dice: 3, distance: 500, speed: 10, round: 2, launchedRound: 1 })).toBe(3);
    expect(strikeHits({ dice: 3, distance: 50, speed: 10, round: 2, launchedRound: 1 })).toBe(6);
    // Später abgefangen: kein Kontakt mehr (2026-11-30c).
    expect(strikeHits({ dice: 3, distance: 50, speed: 10, round: 4, launchedRound: 1 })).toBe(3);
    expect(strikeHits({ dice: 3, distance: 500, speed: 65, round: 2, launchedRound: 1 })).toBe(5);
    expect(strikeStopped({ ecm: [3, 4] })).toBe(true);
    expect(strikeStopped({ ecm: [3, 3] })).toBe(false);
    expect(strikeStopped({ sand: [[5, 6], [6, 6]] })).toBe(true);
    expect(strikeHits({ ecm: [4, 4], dice: 6, distance: 0, speed: 100, round: 2 })).toBe(0);
  });

  it('zieht −3 je Raumband Sand vom Laserschuss in die Wolke ab, nicht aus ihr heraus (2026-11-30d)', () => {
    const c = launchOrdnance(inFire(), 0, 0, 'sand', undefined, clock);
    const flight = activeFlight(c);
    const own = flight.units[0]!;
    const foe = flight.units[1]!;
    // Der Sand schützt das eigene Schiff: Schüsse hinein zahlen −3 je Raumband ...
    expect(sandBandsBetween(flight, foe.position, own.position)).toBe(1);
    expect(firePreview(c, 1, 0)!.sand).toBe(1);
    // ... der eigene Laser aus der Wolke hinaus nicht (SR 40: Sand ist ein Verteidigungs-DM des Ziels).
    expect(sandBandsBetween(flight, own.position, foe.position)).toBe(0);
    expect(firePreview(c, 0, 1)!.sand).toBe(0);
    // Steht das Ziel mit in der Wolke, schützt sie es auch gegen den Schützen darin.
    const near = { x: own.position.x + 2_000, y: own.position.y };
    expect(sandBandsBetween(flight, own.position, near)).toBe(1);
  });

  it('lädt einen Rack aus dem Vorrat nach; der Hardpoint ist dann für diese Raumrunde fertig', () => {
    const base = inFire();
    const c = { ...base, ships: base.ships.map((s, i) => (i === 0 ? { ...s, missiles: 5, turrets: [{ ...s.turrets[0]!, loaded: [0, 0, 3] }] } : s)) };
    const after = reloadHardpoint(c, 0, 0);
    expect(after.ships[0]!.turrets[0]!.loaded).toEqual([0, 3, 3]);
    expect(after.ships[0]!.missiles).toBe(2);
    expect(activeFlight(after).units[0]!.firedTurrets).toContain(0);
    expect(reloadBlocker(after, 0, 0)).toMatch(/schon dran/);
    expect(reloadBlocker(base, 0, 0)).toMatch(/voll/);
  });

  it('lädt mit der Waffenart nur Racks oder nur Sandcaster nach (langer Druck auf die Waffe, 2026-11-30b)', () => {
    const base = inFire();
    // Rack leer, Sandcaster halb: der Sand-Druck füllt den Sandcaster, obwohl der Rack leerer ist.
    const c = { ...base, ships: base.ships.map((s, i) => (i === 0 ? { ...s, missiles: 5, sand: 4, turrets: [{ ...s.turrets[0]!, loaded: [0, 0, 1] }] } : s)) };
    const sand = reloadHardpoint(c, 0, 0, 'sand');
    expect(sand.ships[0]!.turrets[0]!.loaded).toEqual([0, 0, 3]);
    expect(sand.ships[0]!.sand).toBe(2);
    expect(sand.ships[0]!.missiles).toBe(5);
    const noSand = { ...c, ships: c.ships.map((s, i) => (i === 0 ? { ...s, sand: 0 } : s)) };
    expect(reloadBlocker(noSand, 0, 0, 'sand')).toBe('Keine Sandladungen mehr im Vorrat.');
    expect(reloadBlocker(noSand, 0, 0, 'missile')).toBeUndefined();
    expect(reloadBlocker(base, 0, 0, 'missile')).toBe('Die Racks sind voll.');
  });

  it('kauft Munition in der Werft: zuerst in die Magazine, der Rest in den Vorrat, 20 Stück je Tonne Laderaum', () => {
    const base = armed();
    const empty = { ...base, ships: base.ships.map((s, i) => (i === 0 ? { ...s, turrets: [{ ...s.turrets[0]!, loaded: [0, 0, 3] }] } : s)) };
    const before = cargoOf(empty.ships[0]!);
    const c = buyAmmunition(empty, 'missile', 5, clock);
    expect(c.ships[0]!.turrets[0]!.loaded).toEqual([0, 3, 3]);
    expect(c.ships[0]!.missiles).toBe(2);
    expect(ammoTonsOf(c.ships[0]!)).toBe(1);
    expect(cargoOf(c.ships[0]!)).toBe(before + 1);
    expect(c.bookings.at(-1)).toMatchObject({ amount: -25_000, shipCost: 'ammunition' });
  });

  it('lässt fremde Schiffe mit Racks am Ende der Feuerphase Raketen starten (Patrol Cruiser)', () => {
    const c = endFirePhase(inFire(armed(), 'T'), clock, always(3)).campaign;
    const launches = c.log.filter((e) => e.kind === 'ordnanceLaunch' && e.unit !== c.ships[0]!.name);
    expect(launches.length).toBeGreaterThan(0);
    expect(activeFlight(c).units.some((u) => u.kind === 'missile' && u.own !== true)).toBe(true);
  });

  it('wehrt mit Anti-Missile eine Rakete im eigenen Raumband ab', () => {
    const c = inFire(armed(['launch', 'anti-missile']));
    const flight = activeFlight(c);
    const own = flight.units[0]!;
    const missile: SpaceUnit = { kind: 'missile', name: 'Rakete 1 · Free Trader', target: own.ship!, burn: 20, launchedRound: 1, interceptKm: 300, interceptSpeed: 5, position: { x: own.position.x + 1000, y: own.position.y }, velocity: own.velocity, crashed: false, track: own.track };
    const with1 = { ...c, flight: { ...flight, units: [...flight.units, missile] } };
    const after = resolveOrdnance(with1, always(6), clock);
    expect(after.log.find((e) => e.kind === 'spaceAttack' && e.antiMissile === true)).toMatchObject({ target: 'Rakete 1 · Free Trader', hits: [] });
    expect(activeFlight(after).units.some((u) => u.kind === 'missile')).toBe(false);
    expect(after.log.some((e) => e.kind === 'missileStrike')).toBe(false);
  });

  it('beschießt eine fremde Rakete mit Laser (Owner, 30. November 2026): ein Treffer zerstört sie, eigene nicht', () => {
    const c = inFire();
    const flight = activeFlight(c);
    const own = flight.units[0]!;
    const missile: SpaceUnit = { kind: 'missile', name: 'Rakete 1 · Free Trader', target: own.ship!, burn: 20, launchedRound: 1, position: { x: own.position.x + 20_000, y: own.position.y }, velocity: own.velocity, crashed: false, track: own.track };
    const mine: SpaceUnit = { ...missile, name: 'Rakete 1 · Kestrel', own: true, target: 'Free Trader' };
    const withMissiles = { ...c, flight: { ...flight, units: [...flight.units, missile, mine] } };
    expect(hardpointBlocker(withMissiles, 0, 3, 0)).toMatch(/eigene Rakete/);
    const shot = fireHardpoint(withMissiles, 0, 2, 0, always(6), clock).campaign;
    expect(shot.log.at(-1)).toMatchObject({ kind: 'spaceAttack', target: 'Rakete 1 · Free Trader', hits: [] });
    expect(activeFlight(shot).units.map((u) => u.name ?? u.ship)).toEqual([own.ship, 'Free Trader', 'Rakete 1 · Kestrel']);
  });

    it('setzt ohne Computer eine Waffe je Raumrunde ein (SE 13): Small Craft mit Laser und Rack', () => {
    const base = armed();
    const boatId = base.ships.find((s) => s.mother !== undefined)!.id;
    const c0 = { ...base, ships: base.ships.map((s) => (s.id === boatId ? { ...s, turrets: [{ type: 'weaponry', weapons: ['beam-laser', 'missile-rack'], loaded: [0, 3] }] } : s)) };
    const flying = placeFoe(launchCraft(startFlight(c0, c0.location!.world, clock), boatId), 'A', 'attack', clock);
    const c = runRound(flying, clock, always(3)).campaign;
    const boat = activeFlight(c).units.findIndex((u) => u.ship === boatId);
    const foe = activeFlight(c).units.findIndex((u) => u.design === 'A');
    expect(launchBlocker(c, boat, 0, 'both', foe)).toMatch(/nicht beides/);
    const launched = launchOrdnance(c, boat, 0, 'missile', foe, clock);
    expect(launched.ships.find((s) => s.id === boatId)!.turrets[0]!.loaded).toEqual([0, 2]);
    expect(hardpointBlocker(launched, boat, foe, 0)).toMatch(/keinen Computer/);
  });

  it('trifft mit einem Hold-Treffer den Munitionsvorrat nach seinem Anteil am Laderaum', () => {
    const base = inFire();
    const c = { ...base, ships: base.ships.map((s, i) => (i === 0 ? { ...s, missiles: 30, sand: 5 } : s)) };
    // Nur der Vorrat belegt Laderaum (2 t): Der Treffer muss ihn treffen; 10 t sind 200 Stück, also alles.
    const hit = applyHits(c, 0, ['hold'], always(1));
    expect(hit.ships[0]).toMatchObject({ missiles: 0, sand: 0 });
  });

    it('bewaffnet fremde Schiffe beim Auftauchen (2026-11-30b): Kriegsschiffe immer, andere je Hardpoint 4+', () => {
    const fill = { type: 'triple', weapons: ['beam-laser', 'missile-rack', 'sandcaster'], loaded: [0, 3, 3] };
    expect(foeTurrets('C', undefined, false)).toEqual(Array(8).fill(fill));
    expect(foeTurrets('A', always(4), false)).toEqual([fill, fill]);
    expect(foeTurrets('A', always(3), false)).toEqual([]);
    expect(foeTurrets('A', undefined, true)).toEqual([fill, fill]);
    // Was der Entwurf an Waffen hat, bleibt; der Patrol Cruiser füllt nur seine zwei freien Hardpoints.
    expect(foeTurrets('T', undefined, false).slice(0, 2)).toEqual(Array(2).fill({ type: 'triple', weapons: ['beam-laser', 'beam-laser', 'missile-rack'], loaded: [0, 0, 3] }));
  });

  it('würfelt die Programme fremder Schiffe beim Auftauchen (Domänenmodell 2026-11-30e)', () => {
    // Kriegsschiff (Mercenary Cruiser, 800 t): Predict, Return Fire, Anti-Missile und ECM je 2W6.
    expect(foePrograms('C', always(6), false)).toEqual(['predict-2', 'return-fire', 'anti-missile', 'ecm']);
    expect(foePrograms('C', always(5), false)).toEqual(['predict-1', 'return-fire', 'anti-missile', 'ecm']);
    expect(foePrograms('C', always(4), false)).toEqual([]);
    // Pirat im Free Trader (200 t): nur Predict; ziviler Free Trader: nichts.
    expect(foePrograms('A', always(6), true)).toEqual(['predict-2']);
    expect(foePrograms('A', always(6), false)).toEqual([]);
    // Ziviles Schiff ab 400 t (Subsidized Merchant): nur ECM.
    expect(foePrograms('R', always(6), false)).toEqual(['ecm']);
    // Von Hand ohne Würfel: keins.
    expect(foePrograms('C', undefined, false)).toEqual([]);
  });

  it('fremde Schiffe wirken nur mit ihren gewürfelten Programmen: Predict, Anti-Missile, ECM (2026-11-30e)', () => {
    const bare = inFire(armed(), 'C');
    // Ohne gewürfelte Programme: kein Predict.
    expect(firePreview(bare, 1, 0)!.predict).toBe(0);
    const withPrograms = (c: typeof bare) => ({ ...c, flight: { ...activeFlight(c), units: activeFlight(c).units.map((u, i) => (i === 1 ? { ...u, programs: ['predict-2', 'anti-missile', 'ecm'] } : u)) } });
    const c = withPrograms(bare);
    expect(firePreview(c, 1, 0)!.predict).toBe(2);
    // Eine eigene Rakete hat den Kreuzer abgefangen: seine Laser schießen sie ab (Würfe 6: Treffer).
    const flight = activeFlight(c);
    const foe = flight.units[1]!;
    const mine: SpaceUnit = { kind: 'missile', name: 'Rakete 1 · Kestrel', own: true, target: 'Mercenary Cruiser', burn: 20, launchedRound: 1, interceptKm: 300, interceptSpeed: 5, position: { x: foe.position.x + 1000, y: foe.position.y }, velocity: foe.velocity, crashed: false, track: foe.track };
    const shot = resolveOrdnance({ ...c, flight: { ...flight, units: [...flight.units, mine] } }, always(6), clock);
    expect(shot.log.find((e) => e.kind === 'spaceAttack' && e.antiMissile === true)).toMatchObject({ attacker: 'Mercenary Cruiser', predict: 2 });
    // Ohne Anti-Missile schießt der Kreuzer nicht auf die Rakete.
    const plain = resolveOrdnance({ ...bare, flight: { ...activeFlight(bare), units: [...activeFlight(bare).units, mine] } }, always(6), clock);
    expect(plain.log.some((e) => e.kind === 'spaceAttack' && e.antiMissile === true)).toBe(false);
    // Ohne freie Laser (alle schon gefeuert) bleibt ECM: 7+ lässt sie verpuffen.
    const busy = { ...flight, units: [...flight.units.map((u, i) => (i === 1 ? { ...u, firedTurrets: [0, 1, 2, 3, 4, 5, 6, 7] } : u)), mine] };
    const jammed = resolveOrdnance({ ...c, flight: busy }, always(4), clock);
    expect(jammed.log.at(-1)).toMatchObject({ kind: 'missileStrike', ecm: [4, 4], hits: [] });
    // Ohne ECM würfelt es keins.
    const open = resolveOrdnance({ ...bare, flight: { ...activeFlight(bare), units: [...activeFlight(bare).units.map((u, i) => (i === 1 ? { ...u, firedTurrets: [0, 1, 2, 3, 4, 5, 6, 7] } : u)), mine] } }, always(4), clock);
    const strike = open.log.at(-1);
    expect(strike?.kind === 'missileStrike' && strike.ecm).toBeUndefined();
  });

  it('zählt Kontakt nur in der Bewegung direkt nach dem Start (2026-11-30c)', () => {
    const c = inFire(armed(['launch']));
    const flight = activeFlight(c);
    const foe = flight.units[1]!;
    const late: SpaceUnit = { kind: 'missile', name: 'Rakete 1 · Kestrel', own: true, target: 'Free Trader', burn: 10, launchedRound: 1, interceptKm: 20, interceptSpeed: 5, position: foe.position, velocity: foe.velocity, crashed: false, track: foe.track };
    const later = { ...c, flight: { ...flight, round: 3, units: [...flight.units, late] } };
    const strike = resolveOrdnance(later, always(3), clock).log.find((e) => e.kind === 'missileStrike');
    expect(strike).toMatchObject({ launchedRound: 1, round: 3, dice: 3 });
    expect(strike!.kind === 'missileStrike' && strike!.hits.length).toBe(3);
  });

    it('lässt eine Sandwolke nach 6 Raumrunden verwehen', () => {
    const c = launchOrdnance(inFire(), 0, 0, 'sand', undefined, clock);
    const flight = activeFlight(c);
    expect(clearOrdnance({ ...c, flight: { ...flight, round: 6 } }).flight!.units.some((u) => u.kind === 'sand')).toBe(true);
    expect(clearOrdnance({ ...c, flight: { ...flight, round: 7 } }).flight!.units.some((u) => u.kind === 'sand')).toBe(false);
  });

  it('übersteht Speichern und Laden: Raketen im Flug, Magazine und Vorrat', () => {
    const base = launchOrdnance(inFire(), 0, 0, 'both', 1, clock);
    const c = { ...base, ships: base.ships.map((s, i) => (i === 0 ? { ...s, missiles: 4, sand: 1 } : s)) };
    const back = fromCampaignFile(toCampaignFile(c), c.id);
    expect(back.flight).toEqual(c.flight);
    expect(back.ships[0]!.turrets).toEqual(c.ships[0]!.turrets);
    expect(back.ships[0]!).toMatchObject({ missiles: 4, sand: 1 });
  });
});
