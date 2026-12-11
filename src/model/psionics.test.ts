import { describe, expect, it } from 'vitest';
import { createDemoCampaign, fromCampaignFile, readyForParty, toCampaignFile, type Campaign } from '.';
import { characterOf, livingCharacters, PSI_SHIELD, replaceCharacter } from './campaign';
import { addToStash, equip, unequip } from './stash';
import { moveParty } from './place';
import {
  abilityBlocker,
  abilityRanges,
  probeAbilities,
  psiAbilityOf,
  psiUseBlocker,
  psiUseCost,
  employPsi,
  atBranch,
  isShielded,
  branchKnowledge,
  trainingIsOpen,
  nextSearcher,
  openTraining,
  practiceAfterTime,
  psiPoints,
  psiStrength,
  rangeCost,
  rollTalent,
  scholarshipFor,
  searchBlocker,
  searchBranch,
  startTraining,
  termsFromAge,
  testPsionics,
  trainingCost,
  TRAINING_DAYS,
} from './psionics';
import { withWorld, worldById } from './sector';
import { book, fundsOf } from './shop';
import { fixedClock, fixedRandom, seededRandom } from './testing';
import { passDays } from './time';
import type { PsiBranchSearch, PsiTest, PsiTraining } from './log';
import type { PsiTalentId } from './reference';

const clock = fixedClock();

/** Die Demo auf Kessra, mit Oberfläche und Bevölkerung 9: Dort kann es eine Zweigstelle geben. */
function populous(): Campaign {
  const c = createDemoCampaign(clock);
  const ready = { ...c, hexes: readyForParty(c.hexes, '0405', seededRandom(5)) };
  return { ...ready, hexes: withWorld(ready.hexes, '0405', (w) => ({ ...w, uwp: { ...w.uwp, population: 9 } })) };
}

/** Findet die Zweigstelle: verdeckt 6+5 (es gibt eine), dann 6+6 auf die Suche. */
function found(): Campaign {
  return searchBranch(populous(), fixedRandom(6, 5, 6, 6), clock);
}

/** Die Gruppe steht auf dem Feld der Zweigstelle. */
function atTheBranch(): Campaign {
  const c = found();
  return moveParty(c, { world: '0405', cell: worldById(c.hexes, '0405')!.branch! });
}

const pc = (c: Campaign, i = 0) => livingCharacters(c)[i]!;

describe('Psionik: Suchen (2026-12-10b)', () => {
  it('würfelt beim ersten Suchen verdeckt, ob es eine Zweigstelle gibt, setzt sie auf ein Feld und lässt sieben Tage vergehen', () => {
    const before = populous();
    const searcher = nextSearcher(before, '0405')!;
    const after = searchBranch(before, fixedRandom(6, 5, 6, 6), clock);
    const entry = after.log.find((e): e is PsiBranchSearch => e.kind === 'psiSearch')!;
    expect(entry).toMatchObject({ for: searcher.id, on: '0405', branchDice: [6, 5], branch: true, dice: [6, 6], target: 9 });
    const world = worldById(after.hexes, '0405')!;
    expect(world.institute).toBe(true);
    expect(world.branch).toBeDefined();
    expect(after.day).toBe(before.day + 7);
    expect(after.log.at(-1)).toMatchObject({ kind: 'time', days: 7 });
    expect(branchKnowledge(after, '0405')).toBe('found');
    expect(searchBlocker(after)).toBe('Die Zweigstelle ist gefunden.');
  });

  it('nur auf Welten mit Bevölkerung 9 oder mehr', () => {
    const c = createDemoCampaign(clock);
    expect(searchBlocker(c)).toMatch(/Bevölkerung 9/);
  });

  it('misslungen sucht dieser SC dort nicht wieder; dann ist der Nächstbeste dran, ohne neuen verdeckten Wurf', () => {
    const first = searchBranch(populous(), fixedRandom(6, 5, 1, 1), clock);
    const failed = first.log.find((e): e is PsiBranchSearch => e.kind === 'psiSearch')!;
    expect(branchKnowledge(first, '0405')).toBeUndefined();
    expect(worldById(first.hexes, '0405')!.branch).toBeUndefined();
    const next = nextSearcher(first, '0405');
    expect(next?.id).not.toBe(failed.for);
    const second = searchBranch(first, fixedRandom(6, 6), clock);
    const again = second.log.filter((e): e is PsiBranchSearch => e.kind === 'psiSearch')[1]!;
    expect(again.branchDice).toBeUndefined();
    expect(again.for).toBe(next!.id);
  });

  it('gelungen ohne Zweigstelle weiß die Gruppe, dass es keine gibt', () => {
    const after = searchBranch(populous(), fixedRandom(1, 1, 6, 6), clock);
    expect(worldById(after.hexes, '0405')!.institute).toBe(false);
    expect(branchKnowledge(after, '0405')).toBe('none');
    expect(searchBlocker(after)).toBe('Hier gibt es keine Zweigstelle.');
  });
});

describe('Psionik: Prüfung und Training (2026-12-10b)', () => {
  it('Prüfung und Training gibt es nur auf dem Feld der Zweigstelle', () => {
    const c = found();
    expect(atBranch(c)).toBe(false);
    expect(() => testPsionics(c, pc(c).id, 0, fixedRandom(), clock)).toThrow('Erst hierhin reisen.');
    expect(atBranch(atTheBranch())).toBe(true);
  });

  it('die bezahlte Prüfung bucht Cr 5000, würfelt die PSR mit −Terms und lässt 14 Tage vergehen', () => {
    const c = atTheBranch();
    const who = pc(c);
    const after = testPsionics(c, who.id, 2, fixedRandom(6, 5), clock);
    const entry = after.log.find((e): e is PsiTest => e.kind === 'psiTest')!;
    const terms = who.career === undefined ? 2 : undefined;
    expect(entry.dice).toEqual([6, 5]);
    if (terms !== undefined) expect(entry.dm).toBe(-2);
    expect(after.bookings[entry.fee!]).toMatchObject({ kind: 'psionics', amount: -5000 });
    expect(characterOf(after, who.id).psionics).toEqual({ tested: c.day, rating: 11 + entry.dm, talents: [] });
    expect(after.day).toBe(c.day + 14);
    expect(() => testPsionics(after, who.id, 2, fixedRandom(), clock)).toThrow(/schon geprüft/);
  });

  it('die freie Prüfung gibt es nur bei einer Kasse unter Cr 5000; misslingt sie, gibt es keine Psionik und keine Zeit vergeht', () => {
    const rich = atTheBranch();
    const poor = book(rich, 'expense', fundsOf(rich) - 1000, clock, 'alles weg');
    const who = pc(poor);
    const after = testPsionics(poor, who.id, 0, fixedRandom(4, 5), clock);
    const entry = after.log.find((e): e is PsiTest => e.kind === 'psiTest')!;
    expect(entry).toMatchObject({ freeDice: [4, 5] });
    expect(entry.dice).toBeUndefined();
    expect(characterOf(after, who.id).psionics).toBeUndefined();
    expect(after.day).toBe(poor.day);
  });

  it('Terms aus dem Alter: ⌊(Alter − 18) ÷ 4⌋', () => {
    expect(termsFromAge(34)).toBe(4);
    expect(termsFromAge(18)).toBe(0);
    expect(termsFromAge(16)).toBe(0);
  });

  it('das Training bucht Cr 100.000, lässt 4 Monate vergehen und würfelt dann Schritt für Schritt', () => {
    const tested = testPsionics(atTheBranch(), pc(atTheBranch()).id, 0, fixedRandom(6, 6), clock);
    const who = pc(tested);
    expect(scholarshipFor(tested, characterOf(tested, who.id))).toBe(false);
    const booked = startTraining(tested, who.id, clock);
    expect(booked.day).toBe(tested.day + TRAINING_DAYS);
    expect(characterOf(booked, who.id).psionics!.trained).toBe(booked.day - 1);
    expect(booked.bookings.at(-1)).toMatchObject({ kind: 'psionics', amount: -100_000 });
    // Telepathy zuerst: 3 + 3 − 1 = 5, gelingt (5+); Teleportation als zweites: 4 + 4 − 2 = 6, misslingt (9+).
    const one = rollTalent(booked, who.id, 'telepathy', fixedRandom(3, 3));
    expect(characterOf(one, who.id).psionics!.talents).toEqual([{ talent: 'telepathy', level: 1 }]);
    const two = rollTalent(one, who.id, 'teleportation', fixedRandom(4, 4));
    const training = openTraining(two, who.id)!.entry;
    expect(training.rolls.map((r) => [r.talent, r.dm])).toEqual([
      ['telepathy', -1],
      ['teleportation', -2],
    ]);
    expect(trainingIsOpen(training)).toBe(true);
    expect(() => rollTalent(two, who.id, 'telepathy', fixedRandom())).toThrow(/schon gewürfelt/);
    let done = two;
    for (const t of ['clairvoyance', 'telekinesis', 'awareness', 'special'] as const) done = rollTalent(done, who.id, t, fixedRandom(1, 1));
    expect(openTraining(done, who.id)).toBeUndefined();
    expect((done.log.find((e) => e.kind === 'psiTraining') as PsiTraining).rolls).toHaveLength(6);
  });

  it('Stipendium: Psi-Stärke 9+ und zu wenig für Cr 100.000; das Institut nimmt 95 % der Kasse', () => {
    const tested = testPsionics(atTheBranch(), pc(atTheBranch()).id, 0, fixedRandom(6, 6), clock);
    const who = pc(tested);
    const poor = book(tested, 'expense', fundsOf(tested) - 44_000, clock, 'fast alles weg');
    expect(psiStrength(characterOf(poor, who.id))).toBeGreaterThanOrEqual(9);
    expect(scholarshipFor(poor, characterOf(poor, who.id))).toBe(true);
    expect(trainingCost(poor, characterOf(poor, who.id))).toBe(41_800);
    const booked = startTraining(poor, who.id, clock);
    expect((booked.log.find((e) => e.kind === 'psiTraining') as PsiTraining).scholarship).toBe(true);
  });
});

describe('Psionik: Erfahrung und Punkte (2026-12-10b)', () => {
  it('würfelt an jedem Monatsende ab vier Wochen nach dem Training, je Talent unter der Psi-Stärke', () => {
    const tested = testPsionics(atTheBranch(), pc(atTheBranch()).id, 0, fixedRandom(6, 6), clock);
    const who = pc(tested);
    const trained = rollTalent(startTraining(tested, who.id, clock), who.id, 'telepathy', fixedRandom(6, 6));
    const later = passDays(trained, 60, clock);
    const after = practiceAfterTime(later, trained.day, fixedRandom(6, 6, 6, 6), clock);
    const practices = after.log.filter((e) => e.kind === 'psiPractice');
    expect(practices.length).toBeGreaterThanOrEqual(1);
    expect(practices[0]).toMatchObject({ for: who.id, rolls: [{ talent: 'telepathy', dm: 0, target: 8 }] });
    expect(characterOf(after, who.id).psionics!.talents[0]!.level).toBeGreaterThan(1);
  });

  it('die Punkte: Psi-Stärke minus die Einsätze von heute; jeder neue Tag lädt voll auf', () => {
    const tested = testPsionics(atTheBranch(), pc(atTheBranch()).id, 0, fixedRandom(6, 6), clock);
    const who = pc(tested);
    const trained = startTraining(tested, who.id, clock);
    const full = psiPoints(trained, characterOf(trained, who.id))!;
    expect(full).toBe(psiStrength(characterOf(trained, who.id)));
    const used: Campaign = { ...trained, log: [...trained.log, { kind: 'psiUse', at: clock.now(), day: trained.day, for: who.id, ability: 'lifeDetection', range: 'medium', cost: 3 }] };
    expect(psiPoints(used, characterOf(used, who.id))).toBe(full - 3);
    expect(psiPoints({ ...used, day: used.day + 1 }, characterOf(used, who.id))).toBe(full);
    expect(psiPoints(tested, characterOf(tested, who.id))).toBeUndefined();
  });

  it('die Kosten der Reichweiten je Talent; Telekinesis reicht nur bis Very Long', () => {
    expect(rangeCost('telepathy', 'medium')).toBe(2);
    expect(rangeCost('telekinesis', 'veryLong')).toBe(9);
    expect(rangeCost('telekinesis', 'distant')).toBeUndefined();
    expect(rangeCost('teleportation', 'close')).toBe(1);
  });
});

describe('Psionik in der Kampagnendatei (2026-12-10b)', () => {
  it('Psionik, Zweigstelle und Einträge überstehen Speichern und Laden', () => {
    const tested = testPsionics(atTheBranch(), pc(atTheBranch()).id, 0, fixedRandom(6, 6), clock);
    const who = pc(tested);
    const trained = rollTalent(startTraining(tested, who.id, clock), who.id, 'telepathy', fixedRandom(6, 6));
    const read = fromCampaignFile(toCampaignFile(trained), trained.id, { key: trained.key, changedAt: trained.changedAt });
    expect(characterOf(read, who.id).psionics).toEqual(characterOf(trained, who.id).psionics);
    expect(worldById(read.hexes, '0405')!.branch).toBe(worldById(trained.hexes, '0405')!.branch);
    expect(read.log.filter((e) => e.kind.startsWith('psi'))).toEqual(trained.log.filter((e) => e.kind.startsWith('psi')));
  });

  it('ein Untrainierter mit Talenten verletzt eine Regel', () => {
    const c = createDemoCampaign(clock);
    const who = pc(c);
    const broken: Campaign = { ...c, characters: c.characters.map((x) => (x.id === who.id ? { ...x, psionics: { rating: 7, talents: [{ talent: 'telepathy', level: 1 }] } } : x)) };
    expect(() => fromCampaignFile(toCampaignFile(broken), broken.id)).toThrow(/Untrainierter/);
  });
});

describe('Einsatz in der Probe (2026-12-10b)', () => {
  const trained = (talents: { talent: PsiTalentId; level: number }[], rating = 9) => {
    const campaign = createDemoCampaign(fixedClock());
    const pc = livingCharacters(campaign)[0]!;
    return { campaign: replaceCharacter(campaign, { ...pc, psionics: { tested: 0, rating, trained: 0, talents } }), id: pc.id };
  };

  it('kostet Grundkosten plus Reichweite; Wurfkraft doppelt; je Punkt mal Punkte', () => {
    expect(psiUseCost(psiAbilityOf('telempathy'), 'medium', undefined)).toBe(3);
    expect(psiUseCost(psiAbilityOf('move10g'), 'short', undefined, true)).toBe(6);
    expect(psiUseCost(psiAbilityOf('enhancedStrength'), undefined, 3)).toBe(3);
  });

  it('erlaubt eine Tätigkeit nur mit Stufe und Psi-Stärke; Teleportation bis Very Distant', () => {
    const { campaign, id } = trained([{ talent: 'telepathy', level: 2 }, { talent: 'teleportation', level: 5 }]);
    const pc = characterOf(campaign, id);
    expect(abilityBlocker(pc, psiAbilityOf('telempathy'))).toBeUndefined();
    expect(abilityBlocker(pc, psiAbilityOf('readSurfaceThoughts'))).toMatch(/Stufe 4/);
    expect(abilityRanges(psiAbilityOf('teleportUnclothed')).at(-1)).toBe('veryDistant');
    expect(probeAbilities(pc).map((a) => a.id)).not.toContain('shield');
  });

  it('zieht die Kosten von den Punkten des Tages ab; Teleportation auf Distant würfelt das Stolpern', () => {
    const { campaign, id } = trained([{ talent: 'teleportation', level: 5 }]);
    const use = employPsi(campaign, id, { ability: 'teleportUnclothed', range: 'distant' }, fixedRandom(6, 5), fixedClock());
    expect(use).toMatchObject({ kind: 'psiUse', cost: 4, target: 8 });
    expect(use.dice).toHaveLength(2);
    const after = { ...campaign, log: [...campaign.log, { ...use, day: campaign.day }] };
    expect(psiPoints(after, characterOf(after, id))).toBe(5);
    expect(() => employPsi(after, id, { ability: 'teleportUnclothed', range: 'veryDistant' }, fixedRandom(3, 3), fixedClock())).not.toThrow();
    expect(psiUseBlocker(after, characterOf(after, id), { ability: 'teleportUnclothed' })).toBe('Erst die Reichweite wählen.');
  });
});

describe('Psi-Schild tragen (2026-12-10b)', () => {
  it('ein SC legt den Psi-Schild aus dem Gepäck an und ist abgeschirmt; er übersteht Speichern und Laden', () => {
    const c = createDemoCampaign(clock);
    const withShield: Campaign = { ...c, stash: addToStash(c.stash, { of: PSI_SHIELD, count: 1 }) };
    const who = pc(withShield);
    expect(isShielded(who)).toBe(false);
    expect(() => equip(withShield, who.id, 'wears', { key: PSI_SHIELD })).toThrow(/passt nicht/);
    const worn = equip(withShield, who.id, 'shield', { key: PSI_SHIELD });
    expect(characterOf(worn, who.id).shield).toBe(PSI_SHIELD);
    expect(isShielded(characterOf(worn, who.id))).toBe(true);
    expect(worn.stash.some((p) => p.of === PSI_SHIELD)).toBe(false);
    const read = fromCampaignFile(toCampaignFile(worn), worn.id, { key: worn.key, changedAt: worn.changedAt });
    expect(characterOf(read, who.id).shield).toBe(PSI_SHIELD);
    const off = unequip(worn, who.id, 'shield');
    expect(characterOf(off, who.id).shield).toBeUndefined();
    expect(off.stash.some((p) => p.of === PSI_SHIELD)).toBe(true);
  });

  it('Telepathy schirmt ab', () => {
    const c = createDemoCampaign(clock);
    const who = { ...pc(c), psionics: { rating: 8, trained: 0, talents: [{ talent: 'telepathy' as PsiTalentId, level: 1 }] } };
    expect(isShielded(who)).toBe(true);
  });
});
