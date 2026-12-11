import { describe, expect, it } from 'vitest';
import { GameController } from './game';
import { fullSector } from '../model/draft/full-sector';
import { countingKeys, fixedClock, fixedRandom, memoryDownload, memoryRepository } from '../model/testing';

/** Wie lange `run` im Mittel braucht, in Millisekunden (nach einem Lauf zum Aufwärmen). */
function timed(run: () => unknown, times = 5): number {
  run();
  const begun = performance.now();
  for (let i = 0; i < times; i++) run();
  return (performance.now() - begun) / times;
}

/**
 * Leistung mit vollem Sektor (2026-12-11, Owner: „Wichtig sind Performance tests.“): Der Snapshot
 * entsteht nach jeder Handlung neu, mit allen 1280 Feldern der Karte. Die Grenzen lassen viel Luft
 * für langsame Rechner; sie fangen ein Vielfaches, etwa eine Suche Feld für Feld in einer Schleife
 * über alle Felder.
 */
describe('Voller Sektor im Controller', () => {
  it('baut den Snapshot mit Karte, Weltliste und Sprungbereich in unter 60 ms', async () => {
    const game = new GameController({ repository: memoryRepository(fullSector()), random: fixedRandom(), clock: fixedClock(), download: memoryDownload(), keys: countingKeys() });
    await game.init();
    game.showScreen('sector');
    const view = game.snapshot();
    expect(view.sector).toHaveLength(1280);
    expect(view.worlds.length).toBeGreaterThan(560);
    expect(view.sector.filter((h) => h.reach)).toHaveLength(7);
    // Jeder Snapshot neu gerechnet: Ein Tippen auf ein Feld ändert den Stand, die Karte entsteht neu.
    const fields = view.sector.filter((h) => h.state === 'world').slice(0, 40);
    let i = 0;
    const ms = timed(() => {
      const hex = fields[i++ % fields.length]!;
      game.chooseHex(hex.column, hex.row);
      return game.snapshot();
    }, 20);
    expect(ms).toBeLessThan(60);
  });

  it('lädt die Kampagne in unter 1,5 s', async () => {
    const repository = memoryRepository(fullSector());
    const begun = performance.now();
    const game = new GameController({ repository, random: fixedRandom(), clock: fixedClock(), download: memoryDownload(), keys: countingKeys() });
    await game.init();
    game.snapshot();
    expect(performance.now() - begun).toBeLessThan(1500);
  });
});
