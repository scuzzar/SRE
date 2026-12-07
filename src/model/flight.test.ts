import { describe, expect, it } from 'vitest';
import {
  addShip,
  bodyOf,
  createDemoCampaign,
  elapsedOf,
  endFlight,
  flightTime,
  fromCampaignFile,
  hexFromFlat,
  jumpLimitsOf,
  moonAt,
  originAt,
  sceneOf,
  setHexes,
  setLocation,
  lengthOf,
  maxGOf,
  normalThrust,
  previewOf,
  ROUND_SECONDS,
  FAST_ROUND_SECONDS,
  landingRounds,
  landBlocker,
  landableWorlds,
  nearestLanding,
  landFlight,
  LANDING_ROUNDS,
  roundSecondsOf,
  reachPerG,
  runRound,
  setSlow,
  setThrust,
  startFlight,
  toCampaignFile,
  worldOf,
  type Campaign,
  without,
  type Hex,
  type Vec,
  SKIM_ROUNDS,
  coastOf,
  thrustToward,
  REACH_PER_G,
  chooseLanding,
  dockAtHighport,
  highportDockBlocker,
  portCities,
  stationAt,
  stationOf,
  withSurfaceMapOf,
  worldById,
} from '.';
import { fixedClock, fixedRandom } from './testing';

const clock = fixedClock();

/** Die Demo-Kampagne auf Kessra (Größe 7), mit Scout. */
function demo(): Campaign {
  return createDemoCampaign(clock);
}
const world = (c: Campaign) => c.location!.world;
/** Wo die Welt des Flugs jetzt steht (Kessra ist in der Demo Mond eines Gasriesen). */
const worldAt = (c: Campaign): { position: Vec; velocity: Vec } => originAt(sceneOf(c.hexes, c.flight!.world), c.flight!.world, flightTime(c, c.flight!));
/** Der Ort der ersten Einheit von der Welt aus gesehen. */
const relative = (c: Campaign): Vec => {
  const at = worldAt(c).position;
  const p = c.flight!.units[0]!.position;
  return { x: p.x - at.x, y: p.y - at.y };
};

describe('Systemflug: Körper der Welt', () => {
  it('rechnet Radius und Masse aus der Größe (SR 22, K = 1)', () => {
    const c = demo();
    const hex = worldOf(c.hexes, world(c));
    const body = bodyOf(hex)!;
    const size = hex.uwp.size!;
    expect(body.radius).toBe(size * 800);
    // Schwerkraft an der Oberfläche g = Größe ÷ 8 G
    expect(body.gm / body.radius ** 2 / 0.01).toBeCloseTo(size / 8, 10);
    expect(jumpLimitsOf(hex)).toEqual([20 * body.radius, 200 * body.radius]);
  });

  it('kennt bei Größe 0 keinen Körper', () => {
    const c = demo();
    const hex = worldOf(c.hexes, world(c));
    expect(bodyOf({ ...hex, uwp: { ...hex.uwp, size: 0 } })).toBeUndefined();
  });
});

describe('Systemflug: beginnen und beenden', () => {
  it('startet das Schiff auf einer Kreisbahn mit doppeltem Weltradius', () => {
    const c = startFlight(demo(), world(demo()), clock);
    const body = bodyOf(worldOf(c.hexes, world(c)))!;
    const unit = c.flight!.units[0]!;
    expect(c.flight!.round).toBe(1);
    expect(lengthOf(relative(c))).toBeCloseTo(2 * body.radius, 6);
    const v = worldAt(c).velocity;
    expect(lengthOf({ x: unit.velocity.x - v.x, y: unit.velocity.y - v.y })).toBeCloseTo(Math.sqrt(body.gm / (2 * body.radius)), 9);
    expect(unit.ship).toBe(c.ships[0]!.id);
    expect(endFlight(c).flight).toBeUndefined();
  });

  it('geht nur auf der Welt der Gruppe und nur mit Schiff', () => {
    const c = demo();
    expect(() => startFlight(c, '0101', clock)).toThrow(/System, in dem die Gruppe ist/);
    expect(() => startFlight({ ...c, ships: [] }, world(c), clock)).toThrow(/kein Schiff/);
    const flying = startFlight(c, world(c), clock);
    expect(() => startFlight(flying, world(c), clock)).toThrow(/schon/);
  });
});

describe('Systemflug: Schub und Runde', () => {
  it('kappt den Schub beim höchsten Schub und rundet auf 0,1 G', () => {
    expect(normalThrust({ x: 3, y: 4 }, 2)).toEqual({ x: 1.2000000000000002, y: 1.6 });
    expect(lengthOf(normalThrust({ x: 0.123, y: 0 }, 2)!)).toBeCloseTo(0.1, 12);
    expect(normalThrust({ x: 0.02, y: 0 }, 2)).toBeUndefined();
    const c = startFlight(demo(), world(demo()), clock);
    expect(maxGOf(c, c.flight!.units[0]!)).toBe(1);
    const set = setThrust(c, 0, { x: 10, y: 0 });
    expect(lengthOf(set.flight!.units[0]!.thrust!)).toBeCloseTo(1, 12);
    expect(setThrust(set, 0, undefined).flight!.units[0]!.thrust).toBeUndefined();
  });

  it('hält eine Kreisbahn ohne Schub über viele Runden stabil', () => {
    // Drei schnelle Raumrunden ohne Begegnung (2026-12-07e) sind 30.000 s, so lang wie früher 30 Runden.
    let c = startFlight(demo(), world(demo()), clock);
    const r0 = lengthOf(relative(c));
    for (let i = 0; i < 3; i++) c = runRound(c, clock).campaign;
    expect(Math.abs(lengthOf(relative(c)) - r0) / r0).toBeLessThan(1e-3);
    expect(c.flight!.round).toBe(4);
    expect(c.flight!.units[0]!.track).toHaveLength(3);
  });

  it('ohne Begegnung dauert die Raumrunde 10.000 s, mit einem fremden Schiff 1.000 s (2026-12-07e)', () => {
    const c = startFlight(demo(), world(demo()), clock);
    expect(roundSecondsOf(c.flight!)).toBe(FAST_ROUND_SECONDS);
    const own = without(c.flight!.units[0]!, 'ship');
    const foe = { ...own, design: 'free-trader', name: 'F', position: { x: own.position.x + 50_000, y: own.position.y } };
    const met = { ...c, flight: { ...c.flight!, units: [...c.flight!.units, foe] } };
    expect(roundSecondsOf(met.flight)).toBe(ROUND_SECONDS);
    const fast = runRound(c, clock).campaign;
    expect(elapsedOf(fast.flight!)).toBe(FAST_ROUND_SECONDS);
    // Der Zielkreis wächst mit dem Quadrat der Dauer: 500.000 km je G.
    expect(reachPerG(FAST_ROUND_SECONDS)).toBe(500_000);
  });

  it('leert den Schub nach der Runde und gibt Bilder für die Wiedergabe', () => {
    const c = setThrust(startFlight(demo(), world(demo()), clock), 0, { x: 1, y: 0 });
    const { campaign, frames } = runRound(c, clock);
    expect(campaign.flight!.units[0]!.thrust).toBeUndefined();
    expect(frames).toHaveLength(51);
    expect(frames[0]![0]).toEqual(c.flight!.units[0]!.position);
    expect(frames.at(-1)![0]).toEqual(campaign.flight!.units[0]!.position);
  });

  it('lässt mit vollem Schub zur Welt hin aufschlagen, danach bewegt sich nichts mehr', () => {
    let c = startFlight(demo(), world(demo()), clock);
    // Das Schiff steht oberhalb der Welt und fällt mit 30 km/s auf sie zu; Schub nach unten zeigt auf
    // ihre Mitte. So schnell kann auch die Landeautomatik nicht bremsen.
    const at = worldAt(c);
    const u0 = c.flight!.units[0]!;
    c = { ...c, flight: { ...c.flight!, units: [{ ...u0, velocity: { x: at.velocity.x, y: at.velocity.y - 30 } }] } };
    c = setThrust(c, 0, { x: 0, y: -2 });
    const preview = previewOf(sceneOf(c.hexes, world(c)), c.flight!.units[0]!, c.flight!.units[0]!.thrust, flightTime(c, c.flight!));
    expect(preview.impact).toBeDefined();
    for (let i = 0; i < 3 && !c.flight!.units[0]!.crashed; i++) c = runRound(c, clock).campaign;
    const unit = c.flight!.units[0]!;
    expect(unit.crashed).toBe(true);
    expect(() => setThrust(c, 0, { x: 1, y: 0 })).toThrow(/aufgeschlagen/);
    expect(runRound(c, clock).campaign.flight!.units[0]!.position).toEqual(unit.position);
  });

  it('lässt nach vollen 24 Stunden einen Tag vergehen', () => {
    let c = startFlight(demo(), world(demo()), clock);
    const day = c.day;
    // Schnelle Raumrunden (2026-12-07e): nach acht 80.000 s, die neunte überschreitet 86.400 s.
    for (let i = 0; i < 8; i++) c = runRound(c, clock).campaign;
    expect(elapsedOf(c.flight!)).toBe(8 * FAST_ROUND_SECONDS);
    expect(c.day).toBe(day);
    c = runRound(c, clock).campaign;
    expect(c.day).toBe(day + 1);
    expect(c.log.at(-1)).toMatchObject({ kind: 'time', days: 1 });
  });
});

describe('Systemflug: Kampagnendatei', () => {
  it('übersteht Export und Import', () => {
    let c = setThrust(startFlight(demo(), world(demo()), clock), 0, { x: 0, y: 1 });
    c = runRound(setThrust(c, 0, { x: 1, y: 0 }), clock).campaign;
    c = setThrust(c, 0, { x: 0, y: 0.5 });
    const read = fromCampaignFile(toCampaignFile(c), c.id, { key: c.key, changedAt: c.changedAt });
    expect(read.flight).toEqual(c.flight);
  });

  it('ältere Dateien ohne Dauer rechnen sie wie früher aus der Raumrunde (2026-12-07e)', () => {
    const c = runRound(startFlight(demo(), world(demo()), clock), clock).campaign;
    const file = JSON.parse(toCampaignFile(c)) as { campaign: { flight: { elapsed?: number } } };
    delete file.campaign.flight.elapsed;
    const read = fromCampaignFile(JSON.stringify(file), c.id, { key: c.key, changedAt: c.changedAt });
    expect(elapsedOf(read.flight!)).toBe(ROUND_SECONDS);
  });

  it('weist eine Spur zurück, die nicht zur Raumrunde passt', () => {
    const c = startFlight(demo(), world(demo()), clock);
    const broken = { ...c, flight: { ...c.flight!, round: 3 } };
    expect(() => fromCampaignFile(toCampaignFile(broken), c.id)).toThrow(/Spur/);
  });

  it('weist einen Schub über dem höchsten Schub zurück', () => {
    const c = startFlight(addShip(demo(), 'A', undefined).campaign, world(demo()), clock);
    const unit = c.flight!.units[0]!;
    const broken = { ...c, flight: { ...c.flight!, units: [{ ...unit, thrust: { x: 2, y: 0 } }] } };
    expect(() => fromCampaignFile(toCampaignFile(broken), c.id)).toThrow(/höchster Schub/);
  });
});

describe('Systemflug mit Monden (2026-11-18d)', () => {
  const uwp = { starport: 10, size: 8, atmosphere: 6, hydrographics: 5, population: 5, government: 4, law: 3, tech: 9 };
  /** Eine Welt der Größe 8 mit einem Mond (Größe 2, 10 Radien, am Tag 0 bei 90°) und einem Ring bei 2 Radien. */
  function withMoon(): Campaign {
    const flat = hexFromFlat({ column: 1, row: 1, empty: false, name: 'Terra', navalBase: false, scoutBase: false, gasGiant: false, uwp, temperature: 'temperate' });
    const hex: Hex = {
      ...flat,
      system: { stars: [{ type: 'G', decimal: 0, size: 'V', close: false }], maxOrbits: 5, emptyOrbits: [] },
      worlds: [
        { ...flat.worlds[0]!, orbit: 3 },
        { id: '0101-1', kind: 'world', uwp: { size: 2, atmosphere: 0, hydrographics: 0, population: 0 }, moonOf: '0101', orbit: 10, angle: 90 },
        { id: '0101-2', kind: 'ring', uwp: { population: 0 }, moonOf: '0101', orbit: 2 },
      ],
    };
    return setLocation(setHexes(demo(), [hex]), '0101');
  }

  it('baut die Szene: die Welt in der Mitte, Monde auf Kreisbahnen, Ringe ohne Schwerkraft', () => {
    const scene = sceneOf(withMoon().hexes, '0101');
    expect(scene.center).toBe('0101');
    expect(scene.moons).toHaveLength(1);
    expect(scene.rings).toEqual([{ world: '0101-2', inner: 2.2 * 6400, outer: 2.8 * 6400 }]);
    const moon = scene.moons[0]!;
    expect(moon.distance).toBe(64_000);
    expect(moonAt(moon, 0).position.x).toBeCloseTo(0, 6);
    expect(moonAt(moon, 0).position.y).toBeCloseTo(64_000, 6);
    // Gegen den Uhrzeigersinn, nach einer Umlaufzeit wieder am selben Ort.
    const period = (2 * Math.PI) / moon.omega;
    expect(moonAt(moon, period / 4).position.x).toBeLessThan(-63_000);
    expect(moonAt(moon, period).position.y).toBeCloseTo(64_000, 3);
  });

  it('lässt das Schiff auf einem Mond aufschlagen', () => {
    let c = startFlight(withMoon(), '0101', clock);
    // Das Schiff mitten in den Mond setzen und eine Runde laufen lassen.
    const scene = sceneOf(c.hexes, '0101');
    const at = moonAt(scene.moons[0]!, flightTime(c, c.flight!));
    c = { ...c, flight: { ...c.flight!, units: [{ ...c.flight!.units[0]!, position: { x: at.position.x, y: at.position.y + 2000 }, velocity: { x: at.velocity.x, y: at.velocity.y - 9 } }] } };
    // Schneller als die Landegeschwindigkeit (5 km/s) ist es ein Aufschlag.
    expect(runRound(c, clock).campaign.flight!.units[0]!.crashed).toBe(true);
  });

  it('beginnt an der Hauptwelt als Mond eines Gasriesen mitbewegt; am Gasriesen von der Welt der Gruppe aus', () => {
    const base = withMoon();
    const hex = base.hexes[0]!;
    const giant: Hex = {
      ...hex,
      gasGiant: true,
      worlds: [
        { ...hex.worlds[0]!, orbit: 30, moonOf: '0101-3', angle: 0 },
        { id: '0101-3', kind: 'giant', uwp: {}, orbit: 3, large: true, radius: 70_000 },
      ],
    };
    const c = setHexes(base, [giant]);
    expect(sceneOf(c.hexes, '0101').center).toBe('0101-3');
    const flying = startFlight(c, '0101', clock);
    const at = originAt(sceneOf(c.hexes, '0101'), '0101', flightTime(flying, flying.flight!));
    expect(at.position.x).toBeCloseTo(2_100_000, 3);
    const unit = flying.flight!.units[0]!;
    expect(unit.position.x - at.position.x).toBeCloseTo(0, 6);
    expect(unit.position.y - at.position.y).toBeCloseTo(2 * 6400, 6);
    // Der Gasriese hat seine eigene Raumkarte; der Flug darf dort von der Hauptwelt aus beginnen.
    const there = startFlight(c, '0101-3', clock);
    expect(lengthOf(there.flight!.units[0]!.position)).toBeCloseTo(140_000, 6);
    expect(() => startFlight(c, '0101-9', clock)).toThrow();
  });
});

describe('Landen (Owner, 21. November 2026)', () => {
  /** Das Schiff knapp über der Oberfläche der Welt des Flugs, mit ihr mitbewegt, `kms` auf sie zu. */
  function above(c: Campaign, km: number, kms: number): Campaign {
    const at = worldAt(c);
    const r = bodyOf(worldOf(c.hexes, c.flight!.world))!.radius;
    const unit = { ...c.flight!.units[0]!, position: { x: at.position.x, y: at.position.y + r + km }, velocity: { x: at.velocity.x, y: at.velocity.y - kms } };
    return { ...c, flight: { ...c.flight!, units: [unit] } };
  }

  it('langsam aufsetzen ist landen: der Systemflug endet, die Gruppe ist auf der Welt', () => {
    const c = above(startFlight(demo(), world(demo()), clock), 5, 0.3);
    const preview = previewOf(sceneOf(c.hexes, c.flight!.world), c.flight!.units[0]!, undefined, flightTime(c, c.flight!), 2, c.flight!.world);
    expect(preview.landing).toEqual({ round: 0, world: c.flight!.world });
    expect(preview.impact).toBeUndefined();
    const run = runRound(c, clock);
    expect(run.landed).toBe(c.flight!.world);
    expect(run.campaign.flight).toBeUndefined();
    expect(run.campaign.location).toEqual({ world: c.flight!.world });
  });

  it('zeigt auch eine Landung in einer späteren Raumrunde an, wie den Aufschlag', () => {
    const demoCampaign = demo();
    const small = demoCampaign.hexes[0]!.worlds.find((w) => w.kind === 'small' && w.moonOf === undefined)!;
    const c = startFlight(demoCampaign, small.id, clock);
    const r = bodyOf(worldOf(c.hexes, small.id))!.radius;
    const at = worldAt(c);
    const unit = { ...c.flight!.units[0]!, position: { x: at.position.x, y: at.position.y + r + 600 }, velocity: at.velocity };
    const preview = previewOf(sceneOf(c.hexes, small.id), unit, undefined, flightTime(c, c.flight!), 2, small.id);
    expect(preview.landing?.world).toBe(small.id);
    expect(preview.landing!.round).toBeGreaterThan(0);
    expect(preview.impact).toBeUndefined();
  });

  it('Landeautomatik: einmal leicht gegen die Bahn bremsen genügt, die Vorschau zeigt die Landung, die Runden bringen sie (Owner, 21. November 2026)', () => {
    let c = startFlight(demo(), world(demo()), clock);
    const u = c.flight!.units[0]!;
    const at = worldAt(c);
    const rel = { x: u.velocity.x - at.velocity.x, y: u.velocity.y - at.velocity.y };
    const v = Math.hypot(rel.x, rel.y);
    c = setThrust(c, 0, { x: (-rel.x / v) * 0.5, y: (-rel.y / v) * 0.5 });
    const scene = sceneOf(c.hexes, c.flight!.world);
    const preview = previewOf(scene, c.flight!.units[0]!, c.flight!.units[0]!.thrust, flightTime(c, c.flight!), 2, c.flight!.world, 2);
    expect(preview.landing?.world).toBe(world(c));
    expect(preview.impact).toBeUndefined();
    // Ohne Automatik (ohne `maxG`) wäre es ein Aufschlag.
    expect(previewOf(scene, c.flight!.units[0]!, c.flight!.units[0]!.thrust, flightTime(c, c.flight!), 2, c.flight!.world).impact).toBeDefined();
    let landed: string | undefined;
    for (let i = 0; i < 6 && landed === undefined; i++) {
      const run = runRound(c, clock);
      landed = run.landed;
      c = run.campaign;
      // In der schnellen Raumrunde (2026-12-07e) landet es oft schon in der ersten.
      if (i === 0 && c.flight !== undefined) c = setThrust(c, 0, undefined);
    }
    expect(landed).toBe(world(demo()));
    expect(c.flight).toBeUndefined();
  });

  it('„Landen“ in der Nähe (binnen 10 Raumrunden Schub), lange drücken landet immer (2026-12-07e)', () => {
    const c = startFlight(demo(), world(demo()), clock);
    // Auf der Startbahn (doppelter Weltradius) ist die Welt nah.
    expect(landingRounds(c)).toBeLessThan(LANDING_ROUNDS);
    expect(landBlocker(c)).toBeUndefined();
    const landed = landFlight(c, clock);
    expect(landed.flight).toBeUndefined();
    expect(landed.location?.world).toBe(world(demo()));
    // 10 Mrd. km draußen: zu weit für den kurzen Tipp, der Grund nennt die Raumrunden.
    const u = c.flight!.units[0]!;
    const far: Campaign = { ...c, flight: { ...c.flight!, units: [{ ...u, position: { x: 10_000_000_000, y: 0 } }] } };
    expect(landBlocker(far)).toMatch(/Zu weit weg: \d+ Raumrunden Schub bis zur Landung, höchstens 10/);
    expect(() => landFlight(far, clock)).toThrow(/Zu weit weg/);
    expect(landFlight(far, clock, true).location?.world).toBe(world(demo()));
    // Aufgeschlagen liegt sie schon auf der Welt, die ihr am nächsten ist; andere erreicht sie nicht mehr (2026-12-07g).
    const crashed: Campaign = { ...c, flight: { ...c.flight!, units: [{ ...u, crashed: true }] } };
    expect(landingRounds(crashed)).toBe(0);
    expect(landableWorlds(crashed).filter((w) => w !== world(demo())).every((w) => landingRounds(crashed, w) === Infinity)).toBe(true);
  });

  it('Landen (2026-12-07g): Raumrunden der laufenden Länge, nach einer schnellen Runde mit vollem Schub noch frei; auf jeder Welt der Szene', () => {
    let c = startFlight(demo(), world(demo()), clock);
    // Ohne Begegnung zählen Runden zu 10.000 s: Der Weg ist zehnmal so kurz in Runden wie zu 1.000 s.
    expect(roundSecondsOf(c.flight!)).toBe(10_000);
    // Eine schnelle Runde mit vollem Schub (rund 80 km/s): Mit Runden zu 1.000 s wären es über 20.
    c = runRound(setThrust(c, 0, { x: 1, y: 0 }), clock).campaign;
    expect(landingRounds(c)).toBeLessThan(LANDING_ROUNDS);
    expect(landBlocker(c)).toBeUndefined();
    // Die Monde der Szene sind Landeziele, der Gasriese in der Mitte nicht.
    const scene = sceneOf(c.hexes, c.flight!.world);
    const worlds = landableWorlds(c);
    expect(worlds).toContain(world(demo()));
    expect(worlds).not.toContain(scene.center);
    expect(landBlocker(c, scene.center)).toBe('Auf einem Gasriesen landet niemand.');
    const other = worlds.find((w) => w !== world(demo()))!;
    expect(other).toBeDefined();
    expect(landBlocker(c, other)).toBeUndefined();
    const landed = landFlight(c, clock, false, other);
    expect(landed.flight).toBeUndefined();
    expect(landed.location?.world).toBe(other);
    expect(nearestLanding(c)).toBe([...worlds].sort((a, b) => landingRounds(c, a) - landingRounds(c, b))[0]);
    // Eine Welt eines anderen Systems liegt nicht beim Flug.
    expect(() => landFlight(c, clock, true, '9999')).toThrow();
  });

  it('Schnelle Raumrunde umschalten (2026-12-07i): slow macht auch ohne Begegnung 1.000 s, übersteht die Datei', () => {
    const c = startFlight(demo(), world(demo()), clock);
    expect(roundSecondsOf(c.flight!)).toBe(10_000);
    const slow = setSlow(c, true);
    expect(slow.flight!.slow).toBe(true);
    expect(roundSecondsOf(slow.flight!)).toBe(1000);
    const moved = runRound(slow, clock).campaign;
    expect(moved.flight!.elapsed).toBe(1000);
    expect(fromCampaignFile(toCampaignFile(slow), 'x').flight?.slow).toBe(true);
    const fast = setSlow(slow, false);
    expect(fast.flight).not.toHaveProperty('slow');
    expect(roundSecondsOf(fast.flight!)).toBe(10_000);
  });

  it('schnell auftreffen bleibt ein Aufschlag', () => {
    const c = above(startFlight(demo(), world(demo()), clock), 5, 9);
    const run = runRound(c, clock);
    expect(run.landed).toBeUndefined();
    expect(run.campaign.flight!.units[0]!.crashed).toBe(true);
  });
});

describe('Treibstoff am Gasriesen schöpfen (2026-11-21f)', () => {
  /** Die Demo mit Systemflug am Gasriesen, um den Kessra kreist; das Schiff knapp über den Wolken, `kms` auf sie zu, halber Tank. */
  function dive(c: Campaign, kms: number): Campaign {
    const giant = sceneOf(c.hexes, world(c)).center;
    const flying = startFlight(c, giant, clock);
    const r = bodyOf(worldOf(c.hexes, giant))!.radius;
    const unit = { ...flying.flight!.units[0]!, position: { x: 0, y: r + 5 }, velocity: { x: 0, y: -kms } };
    return { ...flying, ships: flying.ships.map((s) => ({ ...s, fuel: 10 })), flight: { ...flying.flight!, units: [unit] } };
  }

  it('ein Schiff mit Stromlinie taucht langsam ein, füllt den Tank unraffiniert und steht danach auf der Kreisbahn', () => {
    const c = dive(demo(), 0.5);
    const giant = c.flight!.world;
    const preview = previewOf(sceneOf(c.hexes, giant), c.flight!.units[0]!, undefined, flightTime(c, c.flight!), 2, giant, 2, true, true);
    expect(preview.landing).toEqual({ round: 0, world: giant, skims: true });
    const run = runRound(c, clock);
    expect(run.landed).toBeUndefined();
    expect(run.skimmed).toBe(true);
    const after = run.campaign;
    expect(after.ships.find((s) => !s.retired)).toMatchObject({ fuel: 50, unrefined: 40 });
    expect(after.log.at(-1)).toMatchObject({ kind: 'skimming', giant, ship: 's1', tons: 40 });
    expect(after.flight!.round).toBe(2 + SKIM_ROUNDS);
    const unit = after.flight!.units[0]!;
    expect(unit.track).toHaveLength(after.flight!.round - 1);
    const r = bodyOf(worldOf(c.hexes, giant))!.radius;
    expect(lengthOf(unit.position)).toBeCloseTo(2 * r, 3);
    expect(lengthOf(unit.velocity)).toBeCloseTo(Math.sqrt(bodyOf(worldOf(c.hexes, giant))!.gm / (2 * r)), 6);
    // Gegen den Uhrzeigersinn: oben (y > 0) fliegt es nach links.
    expect(unit.velocity.x).toBeLessThan(0);
    // Übersteht die Kampagnendatei.
    expect(fromCampaignFile(toCampaignFile(after), 'x').ships[0]!.unrefined).toBe(40);
  });

  it('ohne Stromlinie ist das Eintauchen ein Aufschlag', () => {
    const lab = addShip(demo(), 'L', undefined).campaign;
    const run = runRound(dive(lab, 0.5), clock);
    expect(run.skimmed).toBeUndefined();
    expect(run.campaign.flight!.units[0]!.crashed).toBe(true);
    expect(run.campaign.log.some((e) => e.kind === 'skimming')).toBe(false);
  });

  it('zu schnell eingetaucht bleibt ein Aufschlag', () => {
    const run = runRound(dive(demo(), 9), clock);
    expect(run.campaign.flight!.units[0]!.crashed).toBe(true);
  });
});

describe('Zieleingabe vom Punkt „ohne Schub“ aus (Owner, 22. November 2026)', () => {
  it('der Schubvektor bringt die Einheit nach der Runde an den gezogenen Punkt; 1 G verschiebt um 5.000 km', () => {
    const c = startFlight(demo(), world(demo()), clock);
    const scene = sceneOf(c.hexes, c.flight!.world);
    const unit = c.flight!.units[0]!;
    const t = flightTime(c, c.flight!);
    expect(REACH_PER_G).toBe(5000);
    const coast = coastOf(scene, unit, t);
    const target = { x: coast.x + 2000, y: coast.y - 1000 };
    const thrust = thrustToward(scene, unit, target, t, 1)!;
    const end = previewOf(scene, unit, thrust, t, 1, scene.center).now.at(-1)!;
    const at = originAt(scene, scene.center, t + ROUND_SECONDS).position;
    expect(Math.hypot(end.x + at.x - target.x, end.y + at.y - target.y)).toBeLessThan(20);
    expect(lengthOf(thrust)).toBeCloseTo(Math.hypot(2000, 1000) / 5000, 1);
    // Zu weit: voller Schub in diese Richtung.
    expect(lengthOf(thrustToward(scene, unit, { x: coast.x + 50_000, y: coast.y }, t, 1)!)).toBeCloseTo(1, 6);
    expect(thrustToward(scene, unit, coast, t, 1)).toBeUndefined();
  });
});

describe('Highport im Systemflug (2026-11-28b)', () => {
  /** Die Demo mit Globus: Kessra (Raumhafen A) hat jetzt einen Highport; die Gruppe ist in der Hauptstadt gelandet. */
  function withStation(): Campaign {
    const c0 = demo();
    const w = world(c0);
    const c1 = { ...c0, hexes: withSurfaceMapOf(c0.hexes, w, fixedRandom()) };
    const port = portCities(worldById(c1.hexes, w)).find((p) => !p.highport)!;
    return chooseLanding(c1, { city: port.city });
  }
  const unitNear = (c: Campaign, km: number): Campaign => {
    const flight = c.flight!;
    const at = stationAt(stationOf(c)!, flightTime(c, flight));
    return { ...c, flight: { ...flight, units: flight.units.map((u, i) => (i === 0 ? { ...u, position: { x: at.position.x + km, y: at.position.y }, velocity: at.velocity } : u)) } };
  };

  it('die Station kreist geostationär, gut sechseinhalb Weltradien um ihre Welt (auch als Mond)', () => {
    const c = startFlight(withStation(), world(withStation()), clock);
    const station = stationOf(c)!;
    const scene = sceneOf(c.hexes, c.flight!.world);
    const moon = scene.moons.find((m) => m.world === c.flight!.world);
    const radius = (moon?.body ?? scene.body)!.radius;
    expect(station.distance / radius).toBeCloseTo(6.6, 0);
    expect(station.name).toMatch(/Highport/);
  });

  it('näher als 100 km dockt sofort an; mit der Gruppe endet der Flug am Highport', () => {
    const c = unitNear(startFlight(withStation(), world(withStation()), clock), 50);
    const id = c.flight!.party;
    const done = dockAtHighport(c, id, clock);
    const hp = worldById(done.hexes, world(withStation()))!.map!.highport!;
    expect(done.flight).toBeUndefined();
    expect(done.location).toEqual({ world: world(withStation()), city: hp });
    expect(done.ships.find((s) => s.id === id)!.place).toEqual({ world: world(withStation()), city: hp });
    expect(done.ships.find((s) => s.id === id)!.inOrbit).toBeUndefined();
  });

  it('weiter weg beginnt der Andockflug und dockt mit der nächsten Bewegung an; er übersteht Speichern und Laden', () => {
    const c = unitNear(startFlight(withStation(), world(withStation()), clock), 3000);
    const id = c.flight!.party;
    expect(highportDockBlocker(c, id)).toBeUndefined();
    const flying = dockAtHighport(c, id, clock);
    expect(flying.flight!.units[0]).toMatchObject({ docking: true, dockAt: worldById(c.hexes, world(c))!.map!.highport });
    expect(fromCampaignFile(toCampaignFile(flying), flying.id).flight).toEqual(flying.flight);
    const run = runRound(flying, clock);
    expect(run.campaign.flight).toBeUndefined();
    expect(run.campaign.location?.city).toBe(worldById(c.hexes, world(c))!.map!.highport);
  });

  it('am Highport angedockt beginnt der nächste Systemflug an der Station', () => {
    const near = unitNear(startFlight(withStation(), world(withStation()), clock), 50);
    const docked = dockAtHighport(near, near.flight!.party, clock);
    const again = startFlight(docked, world(docked), clock);
    const at = stationAt(stationOf(again)!, flightTime(again, again.flight!));
    expect(lengthOf({ x: again.flight!.units[0]!.position.x - at.position.x, y: again.flight!.units[0]!.position.y - at.position.y })).toBeLessThan(1);
  });

  it('von der Startbahn dockt der Andockflug in der schnellen Raumrunde an (2026-12-07e)', () => {
    const c = startFlight(withStation(), world(withStation()), clock);
    const id = c.flight!.party;
    expect(highportDockBlocker(c, id)).toBeUndefined();
    const run = runRound(dockAtHighport(c, id, clock), clock);
    const left = run.campaign.flight?.units[0];
    const station = run.campaign.flight ? stationAt(stationOf(run.campaign)!, flightTime(run.campaign, run.campaign.flight)).position : undefined;
    expect(left && station ? lengthOf({ x: left.position.x - station.x, y: left.position.y - station.y }) : 0).toBe(0);
    expect(run.campaign.location?.city).toBe(worldById(c.hexes, world(c))!.map!.highport);
  });

  it('zu weit für den Schub: der Grund nennt die fehlenden G', () => {
    const c = unitNear(startFlight(withStation(), world(withStation()), clock), 20_000_000); // schnelle Raumrunde: 500.000 km je G (2026-12-07e)
    expect(highportDockBlocker(c, c.flight!.party)).toMatch(/Zu weit weg: .* G bis .*Highport/);
  });
});
