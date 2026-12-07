import { describe, expect, it } from 'vitest';
import { countingKeys, fixedClock, fixedRandom, memoryDownload, memoryRepository } from '../model/testing';
import { GameController } from './game';

/** Ein Controller mit der Demo-Kampagne (Kessra, Yacht „Kestrel“ mit Beiboot), die Weltkarte von Kessra offen. */
async function started() {
  const repository = memoryRepository();
  const game = new GameController({ repository, random: fixedRandom(), clock: fixedClock(), download: memoryDownload(), keys: countingKeys() });
  await game.init();
  await game.whenSaved();
  const here = game.snapshot().location!;
  game.chooseHex(Number(here.slice(0, 2)), Number(here.slice(2)));
  return { game, repository, here };
}

describe('Raumkarte und Systemflug', () => {
  it('öffnet die Raumkarte der offenen Welt und beginnt dort den Systemflug', async () => {
    const { game, repository, here } = await started();
    game.openSpace();
    let space = game.snapshot().space!;
    expect(space.world.id).toBe(here);
    expect(space.here).toBe(true);
    expect(space.startBlocker).toBeUndefined();
    expect(space.flight).toBeUndefined();
    expect(space.jumpLimits.map((j) => j.dm)).toEqual([15, 5]);
    game.startFlight();
    await game.whenSaved();
    space = game.snapshot().space!;
    expect(space.flight).toMatchObject({ round: 1, elapsed: '0 min' });
    expect(space.flight!.units[0]).toMatchObject({ name: 'Kestrel', maxG: 1, crashed: false, thrust: undefined });
    expect(space.flight!.units[0]!.marks.map((m) => m.name)).toEqual(['prograd', 'retrograd']);
    expect(repository.saved!.flight?.round).toBe(1);
  });

  it('„Starten“ im Bereich Schiff öffnet die Raumkarte um die Welt des Schiffs und beginnt den Flug; die Bedienung steht im Bereich Schiff (Owner, 21. November 2026)', async () => {
    const repository = memoryRepository();
    const game = new GameController({ repository, random: fixedRandom(), clock: fixedClock(), download: memoryDownload(), keys: countingKeys() });
    await game.init();
    expect(game.snapshot().ship).toMatchObject({ launchBlocker: undefined, flying: false });
    game.launch();
    const view = game.snapshot();
    expect(view.screen).toBe('ship');
    expect(view.space?.world.id).toBe(view.location);
    expect(view.space?.flight?.round).toBe(1);
    expect(view.ship?.flying).toBe(true);
    // Die Systemkarte zeigt den Flug (2026-12-07d); „Zum Flug“ holt ihn aus jeder Zoomstufe zurück.
    expect(view.systemMap?.flight).toBe(view.location);
    game.showFlight();
    expect(game.snapshot().space?.flight?.round).toBe(1);
    // „Landen“ statt „Systemflug beenden“ (2026-12-07e): auf der Startbahn ist die Welt nah.
    game.land();
    expect(game.snapshot().ship?.flying).toBe(false);
  });

  it('Landeautomatik: ein halbes G gegen die Bahn, dann landet das Schiff; erst nach dem Landeplatz geht die Raumkarte zu (Owner, 21. November 2026)', async () => {
    const repository = memoryRepository();
    const game = new GameController({ repository, random: fixedRandom(), clock: fixedClock(), download: memoryDownload(), keys: countingKeys() });
    await game.init();
    game.launch();
    // Das Schiff startet über der Welt gegen den Uhrzeigersinn, also nach links; nach rechts ist gegen die Bahn.
    game.setThrust(0, { x: 0.5, y: 0 });
    expect(game.snapshot().space?.flight?.units[0]?.preview.landing).toBeDefined();
    for (let i = 0; i < 6 && game.snapshot().space?.flight; i++) game.runRound();
    const view = game.snapshot();
    expect(view.space?.flight).toBeUndefined();
    expect(view.space).toBeDefined();
    expect(view.landing?.ports.length).toBeGreaterThan(0);
    game.landAtPort(view.landing!.ports[0]!.city);
    expect(game.snapshot().space).toBeUndefined();
    expect(game.snapshot().globe?.touchdown).toBe(1);
  });

  it('ein gezogener Schub zeigt sich in der Vorschau, gesetzt wird er erst beim Loslassen', async () => {
    const { game, repository } = await started();
    game.openSpace();
    game.startFlight();
    await game.whenSaved();
    const before = game.snapshot().space!.flight!.units[0]!;
    game.aimThrust(0, { x: 0, y: 5 });
    const aimed = game.snapshot().space!.flight!.units[0]!;
    expect(aimed.thrustG).toBe(1);
    expect(aimed.preview.now.at(-1)).not.toEqual(before.preview.now.at(-1));
    expect(repository.saved!.flight!.units[0]!.thrust).toBeUndefined();
    game.setThrust(0, { x: 0, y: 5 });
    await game.whenSaved();
    expect(repository.saved!.flight!.units[0]!.thrust).toEqual({ x: 0, y: 1 });
  });

  it('rastet in Flugrichtung ein', async () => {
    const { game } = await started();
    game.openSpace();
    game.startFlight();
    // Das Schiff startet oberhalb der Welt und fliegt gegen den Uhrzeigersinn nach −x: prograd zeigt nach −x.
    game.aimThrust(0, { x: -1, y: 0.05 });
    const unit = game.snapshot().space!.flight!.units[0]!;
    expect(unit.snap).toBe('prograd');
    expect(unit.thrust!.y).toBeCloseTo(0, 12);
  });

  it('führt die Raumrunde aus, gibt die Wiedergabe und leert den Schub', async () => {
    const { game } = await started();
    game.openSpace();
    game.startFlight();
    game.setThrust(0, { x: 1, y: 0 });
    game.runRound();
    const flight = game.snapshot().space!.flight!;
    expect(flight.round).toBe(2);
    // Ohne Begegnung ist die Raumrunde 10.000 s lang (2026-12-07e).
    expect(flight.elapsed).toBe('2 h 47 min');
    expect(flight.roundSeconds).toBe(10_000);
    expect(flight.run?.round).toBe(2);
    expect(flight.run?.frames.length).toBe(51);
    expect(flight.units[0]!.thrust).toBeUndefined();
    expect(flight.units[0]!.track).toHaveLength(1);
  });

  it('„Landen“ beendet den Flug auf seiner Welt, zu weit weg nur mit langem Druck (2026-12-07e)', async () => {
    const { game, repository } = await started();
    game.openSpace();
    game.startFlight();
    expect(game.snapshot().space!.flight!.land.blocker).toBeUndefined();
    game.land();
    await game.whenSaved();
    expect(repository.saved!.flight).toBeUndefined();
    expect(repository.saved!.location?.world).toBe(game.snapshot().space?.world.id);
  });

  it('Ein Tipp auf einen anderen Mond öffnet seine Weltkarte mit „Landen“; dort landet die Gruppe (2026-12-07g)', async () => {
    const { game, repository } = await started();
    game.openSpace();
    game.startFlight();
    const home = game.snapshot().space!.world.id;
    expect(game.snapshot().space!.flight!.land).toMatchObject({ world: home, blocker: undefined, force: true });
    const moon = game.snapshot().systemMap!.bodies.find((b) => b.moonOf !== undefined && b.id !== home && b.kind !== 'ring')!;
    game.showFlightWorld(moon.id);
    let view = game.snapshot();
    expect(view.world?.id).toBe(moon.id);
    expect(view.space!.flight!.card).toBe(moon.id);
    expect(view.space!.flight!.cardLand).toMatchObject({ world: moon.id, force: true });
    // Der Gasriese in der Mitte hat eine Karte, aber landen geht dort nicht.
    const giant = moon.moonOf!;
    game.showFlightWorld(giant);
    expect(game.snapshot().space!.flight!.cardLand).toMatchObject({ world: giant, blocker: 'Auf einem Gasriesen landet niemand.', force: false });
    game.showFlightWorld(moon.id);
    game.land(true, moon.id);
    await game.whenSaved();
    view = game.snapshot();
    expect(repository.saved!.flight).toBeUndefined();
    expect(repository.saved!.location?.world).toBe(moon.id);
    expect(view.notice).toMatch(new RegExp(`ist auf ${moon.name} gelandet`));
  });

  it('„Schub steuern“ schaltet die Zieleingabe an und aus; aus fällt eine angefangene Vorschau (2026-12-07h)', async () => {
    const { game } = await started();
    game.openSpace();
    game.startFlight();
    expect(game.snapshot().space!.flight!.steer).toBe(true);
    game.aimThrust(0, { x: 1, y: 0 });
    game.toggleSteer();
    expect(game.snapshot().space!.flight!.steer).toBe(false);
    expect(game.snapshot().space!.flight!.units[0]!.thrustG).toBe(0);
    game.toggleSteer();
    expect(game.snapshot().space!.flight!.steer).toBe(true);
  });

  it('„Schnell“ schaltet die schnelle Raumrunde um und wird gespeichert (2026-12-07i)', async () => {
    const { game, repository } = await started();
    game.openSpace();
    game.startFlight();
    expect(game.snapshot().space!.flight).toMatchObject({ fast: true, fastBlocker: undefined, roundSeconds: 10_000 });
    game.toggleSlow();
    expect(game.snapshot().space!.flight).toMatchObject({ fast: false, roundSeconds: 1000 });
    await game.whenSaved();
    expect(repository.saved!.flight?.slow).toBe(true);
    game.toggleSlow();
    expect(game.snapshot().space!.flight).toMatchObject({ fast: true, roundSeconds: 10_000 });
  });

  it('beginnt nicht auf einer fremden Welt', async () => {
    const { game } = await started();
    game.createCampaign('Ohne Schiff');
    expect(() => game.openSpace()).toThrow(/keine Welt offen/);
  });

  it('setzt das Beiboot aus, die Gruppe steigt um, und dockt es wieder an (2026-11-21b)', async () => {
    const { game, repository } = await started();
    game.openSpace();
    game.startFlight();
    let flight = game.snapshot().space!.flight!;
    expect(flight.launchable.map((c) => c.name)).toEqual(['Beiboot 1']);
    game.launchCraft(flight.launchable[0]!.id);
    await game.whenSaved();
    flight = game.snapshot().space!.flight!;
    expect(flight.units.map((u) => [u.name, u.party, u.craft])).toEqual([
      ['Kestrel', false, false],
      ['Beiboot 1', true, true],
    ]);
    expect(flight.party).toBe(1);
    expect(flight.units[1]!.maxG).toBe(6);
    expect(flight.dockable.map((c) => c.name)).toEqual(['Beiboot 1']);
    expect(repository.saved!.flight!.party).toBe(repository.saved!.ships[1]!.id);
    game.dockCraft(flight.dockable[0]!.id);
    flight = game.snapshot().space!.flight!;
    expect(flight.units).toHaveLength(1);
    expect(flight.launchable).toHaveLength(1);
  });
});
