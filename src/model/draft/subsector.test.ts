import { describe, expect, it } from 'vitest';
import { changeSubsector, createCampaign, densityFor, fieldsOf, fromCampaignFile, occurrenceParts, plainSector, renameSector, rollSector, subsectorAt, subsectorByLetter, subsectorLetter, toCampaignFile, type Sector } from '..';
import { fixedRandom } from '../testing';
import { rollOccurrence } from './world-roll';

describe('Sektor mit Namen und Dichte (2026-12-12)', () => {
  it('hat 16 Subsektoren A–P, zeilenweise; jedes Feld liegt in genau einem', () => {
    const sector = plainSector();
    expect(sector.subsectors.map(subsectorLetter).join('')).toBe('ABCDEFGHIJKLMNOP');
    expect(subsectorLetter(subsectorAt(sector, 1, 1))).toBe('A');
    expect(subsectorLetter(subsectorAt(sector, 9, 1))).toBe('B');
    expect(subsectorLetter(subsectorAt(sector, 8, 11))).toBe('E');
    expect(subsectorLetter(subsectorAt(sector, 32, 40))).toBe('P');
    expect(fieldsOf(subsectorByLetter(sector, 'F'))).toHaveLength(80);
    expect(fieldsOf(subsectorByLetter(sector, 'F'))[0]).toEqual({ column: 9, row: 11 });
  });

  it('würfelt die Dichte auf 2W6: 2–4 dünn, 5–9 normal, 10–12 dicht', () => {
    expect([2, 4, 5, 9, 10, 12].map(densityFor)).toEqual(['sparse', 'sparse', 'standard', 'standard', 'dense', 'dense']);
    let n = 0;
    const sector = rollSector(fixedRandom(1, 1, 6, 6, 3, 3), () => `Name ${n++}`);
    expect(sector.name).toBe('Name 0');
    expect(sector.subsectors.map((s) => s.density).slice(0, 3)).toEqual(['sparse', 'dense', 'standard']);
    expect(sector.subsectors[15]!.name).toBe('Name 16');
  });

  it('gibt dem Vorkommen den DM der Dichte: dünn 5+, dicht 3+', () => {
    const sector = changeSubsector(changeSubsector(plainSector(), 'A', { density: 'sparse' }), 'B', { density: 'dense' });
    expect(occurrenceParts(sector, 1, 1)).toEqual([{ label: 'Dichte dünn', dm: -1 }]);
    expect(occurrenceParts(sector, 9, 1)).toEqual([{ label: 'Dichte dicht', dm: 1 }]);
    expect(occurrenceParts(sector, 17, 1)).toEqual([]);
    // Eine 4 ist im dünnen Subsektor leer, eine 3 im dichten eine Welt.
    expect(rollOccurrence([], 1, 1, fixedRandom(4), occurrenceParts(sector, 1, 1)).roll).toMatchObject({ dm: -1, target: 4, success: false });
    expect(rollOccurrence([], 9, 1, fixedRandom(3), occurrenceParts(sector, 9, 1)).roll).toMatchObject({ dm: 1, target: 4, success: true });
  });

  it('benennt Sektor und Subsektoren um; ein leerer Name nimmt ihn weg', () => {
    let sector: Sector = renameSector(plainSector(), '  Spinward  ');
    expect(sector.name).toBe('Spinward');
    sector = changeSubsector(sector, 'C', { name: 'Regina' });
    expect(subsectorByLetter(sector, 'C').name).toBe('Regina');
    sector = changeSubsector(sector, 'C', { name: ' ' });
    expect(subsectorByLetter(sector, 'C')).not.toHaveProperty('name');
    expect(renameSector(sector, '')).not.toHaveProperty('name');
    expect(() => changeSubsector(sector, 'Q', { name: 'x' })).toThrow(/Q/);
  });

  it('steht in der Kampagnendatei; alte Dateien ohne Sektor sind normal und ohne Namen', () => {
    const campaign = { ...createCampaign(), sector: changeSubsector(renameSector(plainSector(), 'Trojan Reach'), 'D', { name: 'Tobia', density: 'dense' }) };
    const read = fromCampaignFile(toCampaignFile(campaign), 'k2');
    expect(read.sector).toEqual(campaign.sector);
    const old = JSON.parse(toCampaignFile(createCampaign())) as { campaign: Record<string, unknown> };
    delete old.campaign.sector;
    expect(fromCampaignFile(JSON.stringify(old), 'k3').sector).toEqual(plainSector());
    const broken = JSON.parse(toCampaignFile(createCampaign())) as { campaign: { sector: Sector } };
    broken.campaign.sector = { subsectors: broken.campaign.sector.subsectors.slice(1) };
    expect(() => fromCampaignFile(JSON.stringify(broken), 'k4')).toThrow(/16 Subsektoren/);
  });
});
