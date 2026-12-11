import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fromCampaignFile, hexAt, hexById, hexId, isWorld, jumpReachOf, toCampaignFile, worldOf } from '..';
import { fullSector } from './full-sector';

const path = 'e2e/fixtures/voller-sektor.json';

/** Wie lange `run` im Mittel braucht, in Millisekunden (nach einem Lauf zum Aufwärmen). */
function timed(run: () => unknown, times = 5): number {
  run();
  const begun = performance.now();
  for (let i = 0; i < times; i++) run();
  return (performance.now() - begun) / times;
}

describe('Voller Sektor (32 × 40)', () => {
  const campaign = fullSector();
  const file = toCampaignFile(campaign) + '\n';

  it('hat alle 1280 Felder, gut 600 Welten, die Gruppe in der Mitte mit Sprungbereich', () => {
    expect(campaign.hexes).toHaveLength(1280);
    const worlds = campaign.hexes.filter(isWorld).length;
    expect(worlds).toBeGreaterThan(560);
    expect(worlds).toBeLessThan(720);
    expect(campaign.location?.world.slice(0, 2)).toMatch(/1[4-8]/);
    // Die Yacht springt 1 Parsec: Ihr Bereich sind das eigene Feld und die sechs Nachbarn.
    expect(jumpReachOf(campaign).size).toBe(7);
  });

  // Die Datei ist gut 10 MB groß und steht deshalb nicht im Repository: Die GUI-Tests lassen sie vor
  // jedem Lauf hier neu schreiben (`e2e/global-setup.ts`), in gut einer Sekunde.
  it('ist die Fixture der GUI-Tests (geschrieben mit SECTOR_FIXTURE=1)', () => {
    if (process.env.SECTOR_FIXTURE === '1') {
      if (!existsSync('e2e/fixtures')) mkdirSync('e2e/fixtures', { recursive: true });
      writeFileSync(path, file);
      expect(readFileSync(path, 'utf8')).toBe(file);
    }
    expect(fromCampaignFile(file, 'k-fixture').hexes).toHaveLength(1280);
  });

  // Zeitgrenzen mit viel Luft für langsame Rechner und die CI; sie fangen ein Vielfaches, keine Prozente.
  it('findet Felder und Welten schnell: 10 000 Suchen unter 20 ms', () => {
    const ids = campaign.hexes.map((h) => hexId(h.column, h.row));
    const ms = timed(() => {
      for (let i = 0; i < 10_000; i++) {
        const id = ids[i % ids.length]!;
        hexById(campaign.hexes, id);
        hexAt(campaign.hexes, Number(id.slice(0, 2)), Number(id.slice(2)));
      }
    });
    expect(ms).toBeLessThan(20);
    expect(worldOf(campaign.hexes, campaign.location!.world).name).toBeTruthy();
  });

  it('rechnet den Sprungbereich in unter 1 ms', () => {
    expect(timed(() => jumpReachOf(campaign), 50)).toBeLessThan(1);
  });

  it('schreibt und liest die Kampagnendatei in unter 1,5 s', () => {
    // Jede Welt hat ihr Sternsystem mit allen Körpern: gut 10 MB, eingerückt wie jede Kampagnendatei.
    expect(file.length).toBeLessThan(14_000_000);
    expect(timed(() => toCampaignFile(campaign), 2)).toBeLessThan(1500);
    expect(timed(() => fromCampaignFile(file, 'k-perf'), 2)).toBeLessThan(1500);
  });
});
