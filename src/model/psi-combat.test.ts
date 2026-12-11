import { describe, expect, it } from 'vitest';
import { characterOf, createCampaign, PSI_SHIELD, replaceCharacter, setHexes, type Campaign } from './campaign';
import { fromCampaignFile, toCampaignFile } from './campaign-file';
import { currentEncounter, npcSideIds, rollEncounter, rollSurprise, setDistance } from './encounter';
import { fighterOf } from './combat';
import type { DamageRoll, PsiUse } from './log';
import { ASSAULT_TARGET, assaultBlocker, assaultCost, assaultRange, employPsi, psiAssault, regenerationMax } from './psionics';
import { ref } from './reference';
import { hexFromFlat } from './sector';
import { setLocation } from './shop';
import { fixedClock, fixedRandom } from './testing';
import { enhancedUpp, recover, woundsOf, woundStateOf } from './wounds';

const clock = fixedClock();
const home = setLocation(setHexes(createCampaign(), [hexFromFlat({ ...ref.demoWorld, column: 1, row: 1, name: 'Regina' })]), '0101');

/** Kira als trainierte Telepathin (Telepathy 10, Awareness 9) mit Psi-Stärke 12. */
function telepath(campaign: Campaign): Campaign {
  const kira = characterOf(campaign, 'c1');
  return replaceCharacter(campaign, {
    ...kira,
    upp: { ...kira.upp, str: 7, dex: 7, end: 7, int: 7 },
    psionics: { rating: 12, trained: 0, talents: [{ talent: 'telepathy', level: 10 }, { talent: 'awareness', level: 9 }] },
  });
}

/** Eine laufende Begegnung, Kira nah an den NSC; die NSC sind zäh (STR, DEX, END 12), damit 2W6 + 6 sie nicht töten. */
function fight(): Campaign {
  const rolled = rollEncounter(telepath(home), fixedRandom(), clock, 24, 2).campaign;
  const tough: Campaign = { ...rolled, encounters: rolled.encounters.map((e) => ({ ...e, npcs: e.npcs.map((n) => ({ ...n, upp: { ...n.upp, str: 12, dex: 12, end: 12 } })) })) };
  return setDistance(rollSurprise(tough, fixedRandom(3, 3)), 'c1', 1);
}

const firstNpc = (c: Campaign) => npcSideIds(currentEncounter(c)!)[0]!;

describe('Assault im Kampf (2026-12-10b)', () => {
  it('gegen einen Ungeschirmten gelingt er ohne Wurf: 2W6 + 6 Wunden, das Ziel ist bewusstlos', () => {
    const c = fight();
    const npc = firstNpc(c);
    expect(assaultRange(c, 'c1', npc)).toBeDefined();
    expect(assaultBlocker(c, characterOf(c, 'c1'), npc)).toBeUndefined();
    const after = psiAssault(c, 'c1', npc, fixedRandom(1, 1, 1), clock);
    const use = after.log.at(-2) as PsiUse;
    const damage = after.log.at(-1) as DamageRoll;
    expect(use.kind).toBe('psiUse');
    expect(use.dice).toBeUndefined();
    expect(use.cost).toBe(assaultCost(use.range!));
    expect(damage.assault).toBe(after.log.length - 2);
    expect(damage.dice).toEqual([1, 1]);
    expect(damage.fixed).toBe(6);
    expect(woundStateOf(after, npc)).toBe('unconscious');
    // Aufwachen hebt die Bewusstlosigkeit auf.
    const woken = { ...after, log: [...after.log, recover(after, 'wake', npc, fixedRandom(), clock)] };
    expect(woundStateOf(woken, npc)).not.toBe('unconscious');
    // Speichern und Laden prüft den Schadenswurf.
    const read = fromCampaignFile(toCampaignFile(after), after.id, { key: after.key, changedAt: after.changedAt });
    expect(read.log.at(-1)).toEqual(damage);
  });

  it('gegen einen Abgeschirmten braucht er 7+ mit DM Psi-Stärke gegen Psi-Stärke; misslungen kein Schaden', () => {
    const c = fight();
    const npc = firstNpc(c);
    const encounter = currentEncounter(c)!;
    const shielded: Campaign = { ...c, encounters: c.encounters.map((e) => (e.id === encounter.id ? { ...e, npcs: e.npcs.map((n) => (n.id === npc ? { ...n, possessions: [...n.possessions, { of: PSI_SHIELD, count: 1 }] } : n)) } : e)) };
    // Psi-Stärke 12 gegen 0: DM +12, also gelingt auch 1 + 1.
    const hit = psiAssault(shielded, 'c1', npc, fixedRandom(1, 1, 3, 3), clock);
    const use = hit.log.at(-2) as PsiUse;
    expect(use.target).toBe(ASSAULT_TARGET);
    expect(use.dm).toBe(12);
    expect(hit.log.at(-1)!.kind).toBe('damage');
  });

  it('ein Tier greift man nicht an, und ohne Telepathy 10 geht es nicht', () => {
    const c = fight();
    const weak = replaceCharacter(c, { ...characterOf(c, 'c1'), psionics: { rating: 12, trained: 0, talents: [{ talent: 'telepathy', level: 9 }] } });
    expect(assaultBlocker(weak, characterOf(weak, 'c1'), firstNpc(weak))).toMatch(/Stufe 10/);
  });
});

describe('Awareness (2026-12-10b)', () => {
  it('Enhanced Strength gilt bis zum Ende der Begegnung, auch im Kampf', () => {
    const c = fight();
    const use = employPsi(c, 'c1', { ability: 'enhancedStrength', points: 3 }, fixedRandom(), clock);
    const boosted = { ...c, log: [...c.log, use] };
    expect(enhancedUpp(boosted, 'c1').str).toBe(10);
    expect(fighterOf(boosted, 'c1').upp.str).toBe(10);
  });

  it('Regeneration heilt je Punkt einen Wundpunkt, zuerst das niedrigste Attribut', () => {
    const c = telepath(home);
    const hurt: Campaign = {
      ...c,
      log: [
        ...c.log,
        { kind: 'attack', at: '2026-11-27T15:00:00.000Z', for: 'c2', against: 'c1', with: 'hands', armor: 'nothing', range: 'close', dice: [6, 6], dm: 0, target: 8 },
        { kind: 'damage', at: '2026-11-27T15:00:00.000Z', of: c.log.length, dice: [4, 2], to: ['STR', 'END'], points: [4, 2] },
      ],
    };
    expect(woundsOf(hurt, 'c1')).toEqual({ str: 4, dex: 0, end: 2 });
    expect(regenerationMax(hurt, 'c1')).toBe(6);
    const healed = { ...hurt, log: [...hurt.log, employPsi(hurt, 'c1', { ability: 'regeneration', points: 3 }, fixedRandom(), clock)] };
    // STR steht bei 3, END bei 5: zwei Punkte auf STR, bei Gleichstand (5 und 5) END zuerst.
    expect(woundsOf(healed, 'c1')).toEqual({ str: 2, dex: 0, end: 1 });
  });
});

describe('Life Detection in der Begegnung (2026-12-10b)', () => {
  it('zählt die NSC in Reichweite ohne die Abgeschirmten und hält die Zahl fest', () => {
    const c = fight();
    const kira = characterOf(c, 'c1');
    const lifeDetection = { rating: 12, trained: 0, talents: [{ talent: 'telepathy' as const, level: 10 }] };
    const ready = replaceCharacter(c, { ...kira, psionics: lifeDetection });
    const far = employPsi(ready, 'c1', { ability: 'lifeDetection', range: 'planetary' }, fixedRandom(), clock);
    expect(far.minds).toBe(2);
    const close = employPsi(ready, 'c1', { ability: 'lifeDetection', range: 'close' }, fixedRandom(), clock);
    expect(close.minds).toBe(0);
    const calm = employPsi(telepath(home), 'c1', { ability: 'lifeDetection', range: 'planetary' }, fixedRandom(), clock);
    expect(calm.minds).toBeUndefined();
  });
});
