import { describe, expect, it } from 'vitest';
import { GameController } from './game';
import { createCampaign, plainSector, type Random } from '../model';
import { countingKeys, fixedClock, fixedRandom, memoryDownload, memoryRepository, seededRandom } from '../model/testing';

async function started(random: Random = fixedRandom(), repository = memoryRepository()) {
  const game = new GameController({ repository, random, clock: fixedClock(), download: memoryDownload(), keys: countingKeys() });
  await game.init();
  return game;
}

describe('Sektor mit Namen und Dichte im Controller (2026-12-12)', () => {
  it('würfelt beim Anlegen einer Kampagne Dichte und Namen des Sektors', async () => {
    const game = await started(seededRandom(7));
    game.createCampaign('Neu');
    const info = game.snapshot().sectorInfo;
    expect(info.name).toBeTruthy();
    expect(info.subsectors).toHaveLength(16);
    expect(info.subsectors.map((s) => s.letter).join('')).toBe('ABCDEFGHIJKLMNOP');
    expect(info.subsectors.every((s) => s.name)).toBe(true);
    expect(info.densities.map((d) => `${d.label} ${d.target}+`)).toEqual(['dünn 5+', 'normal 4+', 'dicht 3+']);
  });

  it('zeigt am gewählten Feld Subsektor, Dichte und den Zielwert mit ihrem DM', async () => {
    const game = await started(fixedRandom(), memoryRepository(createCampaign()));
    game.changeSubsector('A', { name: 'Regina', density: 'sparse' });
    game.showScreen('sector');
    game.chooseHex(2, 2);
    expect(game.snapshot().selected).toMatchObject({ subsector: 'A · Regina · dünn', target: 5 });
    // Eine 4 reicht im dünnen Subsektor nicht.
    const thin = await started(fixedRandom(4), memoryRepository({ ...createCampaign(), sector: plainSector() }));
    thin.changeSubsector('A', { density: 'sparse' });
    thin.chooseHex(2, 2);
    thin.rollOccurrence();
    expect(thin.snapshot().selected).toMatchObject({ state: 'empty' });
    expect(thin.snapshot().selected?.occurrence).toMatchObject({ success: false });
  });

  it('benennt Sektor und Subsektoren um und meldet Fehler am Sektor', async () => {
    const game = await started(fixedRandom(), memoryRepository(createCampaign()));
    game.renameSector('Trojan Reach');
    game.changeSubsector('P', { name: 'Tobia', density: 'dense' });
    const info = game.snapshot().sectorInfo;
    expect(info.name).toBe('Trojan Reach');
    expect(info.subsectors[15]).toMatchObject({ letter: 'P', name: 'Tobia', densityLabel: 'dicht', target: 3 });
    game.changeSubsector('Q', { name: 'x' });
    expect(game.snapshot().sectorInfo.error).toMatch(/Q/);
    game.renameSector('Spinward');
    expect(game.snapshot().sectorInfo.error).toBeUndefined();
  });

  it('würfelt einen ganzen Subsektor bis zum Namen; erzeugte Felder bleiben', async () => {
    const game = await started(seededRandom(12), memoryRepository(createCampaign()));
    game.changeSubsector('F', { density: 'dense' });
    game.chooseHex(9, 11);
    game.rollOccurrence();
    const first = game.snapshot().sector.find((h) => h.id === '0911')!;
    game.rollSubsector('F');
    const view = game.snapshot();
    const f = view.sectorInfo.subsectors.find((s) => s.letter === 'F')!;
    expect(f.open).toBe(0);
    // Dicht: Welt bei 3+, also im Mittel zwei Drittel der 80 Felder.
    expect(f.worlds).toBeGreaterThan(35);
    expect(view.sector.filter((h) => h.column >= 9 && h.column <= 16 && h.row >= 11 && h.row <= 20 && h.state === 'pending')).toHaveLength(first.state === 'pending' ? 1 : 0);
    // Jede neue Welt hat einen Namen; andere Subsektoren bleiben unberührt.
    expect(view.worlds.filter((w) => w.id !== '0911').every((w) => w.name.length > 0)).toBe(true);
    expect(view.sectorInfo.subsectors.find((s) => s.letter === 'A')!.open).toBe(80);
  });
});
