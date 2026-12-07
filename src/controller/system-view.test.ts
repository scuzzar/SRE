import { describe, expect, it } from 'vitest';
import { countingKeys, fixedClock, fixedRandom, memoryDownload, memoryRepository } from '../model/testing';
import { GameController } from './game';

// Zoomstufen und Systemkarte (2026-12-07, GUI-Handbuch *Zoomstufen und Systemkarte*) und die Raumkarte
// in der Systemkarte (2026-12-07b).

async function started() {
  const game = new GameController({ repository: memoryRepository(), random: fixedRandom(), clock: fixedClock(), download: memoryDownload(), keys: countingKeys() });
  await game.init();
  return game;
}

describe('Zoomstufen', () => {
  it('„System“ zeigt die Systemkarte der offenen Welt; ein Tipp auf eine Welt öffnet ihre Weltkarte und bleibt dort', async () => {
    const game = await started();
    game.openGlobeAt(4, 5);
    game.showSystem();
    let view = game.snapshot();
    expect(view.zoom.level).toBe('system');
    expect(view.globe).toBeUndefined();
    const map = view.systemMap!;
    expect(map.title).toBe('System Kessra · 0405');
    expect(map.selected).toBe('0405');
    expect(map.party).toBe('0405');
    // Jede Welt außer Ringen hat einen Ort um den Stern; Monde dazu einen Ort um ihre Welt.
    expect(map.bodies.length).toBeGreaterThan(2);
    const kessra = map.bodies.find((b) => b.id === '0405')!;
    expect(kessra).toMatchObject({ main: true, name: 'Kessra', populated: true });
    // Bewohnt heißt Bevölkerung über 0; Gasriesen und Ringe nie.
    for (const b of map.bodies) if (b.kind === 'giant' || b.kind === 'ring') expect(b.populated).toBe(false);
    expect(kessra.moonOf === undefined || kessra.local !== undefined).toBe(true);
    for (const b of map.bodies) expect(Number.isFinite(b.at.orbit) && Number.isFinite(b.at.angle)).toBe(true);
    // Die Liste Orte: oben der Stern, dann je Bahn aufsteigend die Welt oder „leere Bahn“, Monde bei ihrer Welt.
    expect(map.starLine).toMatch(/^F0 V/);
    const orbits = map.rows.map((r) => Number(r.orbit));
    expect(orbits).toEqual([...orbits].sort((a, b) => a - b));
    const row = map.rows.find((r) => r.body === '0405' || r.moons.includes('0405'))!;
    expect(row.distance).toMatch(/km|AU/);
    const byId = new Map(map.bodies.map((b) => [b.id, b]));
    for (const r of map.rows) for (const m of r.moons) expect(byId.get(m)?.moonOf).toBe(r.body);

    const other = map.bodies.find((b) => !b.main && b.kind === 'world' && b.moonOf === undefined)!;
    game.openWorld(other.id);
    view = game.snapshot();
    expect(view.systemMap?.selected).toBe(other.id);
    expect(view.world?.id).toBe(other.id);
    // Die Weltkarte nennt Art und Lage, ohne Unterreiter.
    expect(view.world?.place).toMatch(/^Welt · Bahn \d/);
  });

  it('„Globus“ ist bei einem Gasriesen gesperrt; ohne Oberflächenkarte steht die Weltkarte mit dem Hinweis da', async () => {
    const game = await started();
    game.openGlobeAt(4, 5);
    game.showSystem();
    const giant = game.snapshot().systemMap!.bodies.find((b) => b.kind === 'giant')!;
    game.openWorld(giant.id);
    expect(game.snapshot().zoom.globe).toBe('Ein Gasriese hat keine Oberfläche');
    const world = game.snapshot().systemMap!.bodies.find((b) => !b.main && b.kind === 'world' && b.moonOf === undefined)!;
    game.openWorld(world.id);
    expect(game.snapshot().zoom.globe).toBeUndefined();
    game.showGlobe();
    expect(game.snapshot().world?.error).toMatch(/noch keinen Globus/);
    expect(game.snapshot().zoom.level).toBe('system');
    // „Globus erzeugen“ öffnet ihn und schließt die Systemkarte; danach geht „Globus“ direkt.
    game.createGlobe();
    expect(game.snapshot().zoom.level).toBe('globe');
    game.showSystem();
    expect(game.snapshot().zoom.level).toBe('system');
    game.showGlobe();
    expect(game.snapshot().zoom.level).toBe('globe');
    expect(game.snapshot().systemMap).toBeUndefined();
    game.showSector();
    expect(game.snapshot().zoom.level).toBe('sector');
  });

  it('Hineinzoomen öffnet die Raumkarte in der Systemkarte; Herauszoomen führt zurück; während des Flugs sind Sektor und Globus gesperrt', async () => {
    const game = await started();
    game.openGlobeAt(4, 5);
    game.showSystem();
    game.zoomToSpace('0405');
    let view = game.snapshot();
    expect(view.space?.world.id).toBe('0405');
    expect(view.zoom.level).toBe('system');
    expect(view.screen).toBe('ship');
    game.startFlight();
    view = game.snapshot();
    expect(view.zoom.sector).toBe('Erst den Systemflug beenden');
    expect(view.zoom.globe).toBe('Erst den Systemflug beenden');
    // Eine andere Welt bleibt während des Flugs zu.
    const other = view.space!.choices.find((c) => c.id !== '0405');
    if (other) {
      game.zoomToSpace(other.id);
      expect(game.snapshot().space?.world.id).toBe('0405');
    }
    game.closeSpace();
    view = game.snapshot();
    expect(view.space).toBeUndefined();
    expect(view.systemMap?.flight).toBe('0405');
    game.showSector();
    expect(game.snapshot().zoom.level).toBe('system');
    // „Zum Flug“ holt die Raumkarte zurück.
    game.showFlight();
    expect(game.snapshot().space?.world.id).toBe('0405');
  });
});
