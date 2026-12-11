import {
  ASSAULT,
  assaultSucceeded,
  damageOf,
  type DamageRoll,
  anyCharacterOf,
  psiAbilityOf,
  psiTalentOf,
  searchSucceeded,
  sum,
  talentLevel,
  talentRollSucceeded,
  testRating,
  trainingIsOpen,
  worldById,
  worldOf,
  type Campaign,
  type Dice,
  type PsiBranchSearch,
  type PsiPractice,
  type PsiTest,
  type PsiTraining,
  type PsiUse,
  psiTalentIds,
} from '../model';
import { cellWhere } from './globe-view';

/** Ein Teil des DM mit Namen (Psionik): „Streetwise-2“, „Terms“, „3. Wurf“. */
export interface NamedPart {
  readonly kind: 'named';
  readonly name: string;
  readonly dm: number;
}

/** Ein Psionik-Wurf auf der Würfelbühne (2026-12-10b): wie eine Probe, mit eigener Zeile oben und eigenem Urteil. */
export interface PsiRollItem {
  readonly kind: 'psiRoll';
  readonly at: string;
  /** Der wievielte Wurf des Eintrags. */
  readonly step: number;
  /** Oben klein: „Psionik · Suche“. */
  readonly kicker: string;
  readonly title: string;
  /** Fehlt bei der Prüfung: Sie hat keinen Zielwert, das Urteil ist die PSR. */
  readonly target: number | undefined;
  readonly dice: Dice;
  readonly dm: number;
  readonly total: number;
  /** Golden oder rot. */
  readonly success: boolean;
  readonly parts: readonly NamedPart[];
  readonly verdict: string;
  /** Eine Zeile unter dem Urteil, etwa wo die Zweigstelle liegt. */
  readonly after: string | undefined;
  /** Gefunden: wohin „Zur Zweigstelle“ führt. */
  readonly branch: { readonly world: string; readonly cell: number } | undefined;
}

/** Ein Psionik-Eintrag im Log: Kopf, Zeile darunter und die Würfe für die Würfelbühne. */
export interface PsiLogItem {
  readonly kind: 'psi';
  readonly at: string;
  readonly index: number;
  /** „Psionik · Suche“ */
  readonly kicker: string;
  readonly head: string;
  readonly detail: string;
  readonly success: boolean;
  readonly rolls: readonly PsiRollItem[];
  readonly branch: { readonly world: string; readonly cell: number } | undefined;
}

/** Die Reichweiten der Psionik, wie sie im Buch heißen (SR 58). */
export const psiRangeText: Readonly<Record<string, string>> = { close: 'Close', short: 'Short', medium: 'Medium', long: 'Long', veryLong: 'Very Long', distant: 'Distant', veryDistant: 'Very Distant', regional: 'Regional', continental: 'Continental', planetary: 'Planetary' };

type PsiEntry = PsiBranchSearch | PsiTest | PsiTraining | PsiPractice | PsiUse;

const signed = (x: number) => (x === 0 ? '' : x > 0 ? ` + ${x}` : ` − ${-x}`);
const thrown = (dice: Dice, dm: number) => `${dice[0]} + ${dice[1]}${signed(dm)} = ${sum(dice) + dm}`;
const named = (name: string, dm: number): NamedPart[] => (dm === 0 ? [] : [{ kind: 'named', name, dm }]);
const credits = (amount: number) => `Cr ${Math.abs(amount).toLocaleString('de-DE')}`;

function roll(at: string, step: number, kicker: string, title: string, target: number | undefined, dice: Dice, dm: number, success: boolean, parts: readonly NamedPart[], verdict: string, extra: Partial<Pick<PsiRollItem, 'after' | 'branch'>> = {}): PsiRollItem {
  return { kind: 'psiRoll', at, step, kicker, title, target, dice, dm, total: sum(dice) + dm, success, parts, verdict, after: extra.after, branch: extra.branch };
}

export function psiLogItem(campaign: Campaign, entry: PsiEntry, index: number): PsiLogItem {
  const name = (id: string | undefined) => (id === undefined ? 'Jemand' : anyCharacterOf(campaign, id).name);
  const base = { kind: 'psi' as const, at: entry.at, index };
  switch (entry.kind) {
    case 'psiSearch': {
      const searcher = anyCharacterOf(campaign, entry.for);
      const world = worldOf(campaign.hexes, entry.on).name;
      const success = searchSucceeded(entry);
      const cell = worldById(campaign.hexes, entry.on)?.branch;
      const branch = success && entry.branch && cell !== undefined ? { world: entry.on, cell } : undefined;
      const after = branch && cellWhere(campaign, branch.world, branch.cell);
      const skills = searcher.skills.filter((s) => !s.retired && (s.of === 'streetwise' || s.of === 'admin'));
      const parts: NamedPart[] = skills.reduce((t, s) => t + s.level, 0) === entry.dm ? skills.filter((s) => s.level !== 0).map((s) => ({ kind: 'named', name: `${s.of === 'admin' ? 'Admin' : 'Streetwise'}-${s.level}`, dm: s.level })) : named('Streetwise + Admin', entry.dm);
      const verdict = success ? (entry.branch ? 'Zweigstelle gefunden' : 'Hier gibt es keine') : 'Nicht gefunden';
      const head = success ? (entry.branch ? 'Zweigstelle gefunden' : `Auf ${world} gibt es keine Zweigstelle`) : 'Wir konnten sie nicht finden.';
      return {
        ...base,
        kicker: 'Psionik · Suche',
        head,
        detail: `${searcher.name} auf ${world} · ${thrown(entry.dice, entry.dm)}, ${entry.target}+${after ? ` · ${after}` : ''}`,
        success,
        rolls: [roll(entry.at, 0, 'Psionik · Suche', `${searcher.name} sucht das Institut`, entry.target, entry.dice, entry.dm, success, parts, verdict, { after: after || undefined, branch })],
        branch,
      };
    }
    case 'psiTest': {
      const who = name(entry.for);
      const rating = testRating(entry);
      const rolls: PsiRollItem[] = [];
      if (entry.freeDice) {
        const free = sum(entry.freeDice) >= 10;
        rolls.push(roll(entry.at, 0, 'Psionik · Freie Prüfung', `${who} · freie Prüfung`, 10, entry.freeDice, 0, free, [], free ? 'Frei geprüft' : 'Keine freie Prüfung'));
      }
      if (entry.dice) rolls.push(roll(entry.at, rolls.length, 'Psionik · Prüfung', `${who} · Prüfung`, undefined, entry.dice, entry.dm, true, named('Terms', entry.dm), `PSR ${rating}`));
      const fee = entry.fee === undefined ? undefined : campaign.bookings[entry.fee];
      return {
        ...base,
        kicker: 'Psionik · Prüfung',
        head: rating === undefined ? 'Keine freie Prüfung' : `PSR ${rating}`,
        detail: `${who} · ${fee ? credits(fee.amount) : 'frei'}${entry.freeDice ? ` · frei ${thrown(entry.freeDice, 0)}, 10+` : ''}${entry.dice ? ` · ${thrown(entry.dice, entry.dm)}` : ''}`,
        success: rating !== undefined,
        rolls,
        branch: undefined,
      };
    }
    case 'psiTraining': {
      const who = name(entry.for);
      const rolls = entry.rolls.map((r, i) => {
        const talent = psiTalentOf(r.talent).name;
        const won = talentRollSucceeded(r);
        return roll(entry.at, i, 'Psionik · Training', `${who} · ${talent}`, r.target, r.dice, r.dm, won, named(`${i + 1}. Wurf`, r.dm), won ? 'Talent gewonnen' : 'Kein Talent');
      });
      const won = entry.rolls.filter(talentRollSucceeded).map((r) => psiTalentOf(r.talent).name);
      const fee = entry.fee === undefined ? undefined : campaign.bookings[entry.fee];
      const open = trainingIsOpen(entry);
      return {
        ...base,
        kicker: 'Psionik · Training',
        head: open ? `Training offen · ${entry.rolls.length} von ${psiTalentIds.length}` : `Training: ${won.length > 0 ? won.join(', ') : 'kein Talent'}`,
        detail: `${who} · ${entry.scholarship ? 'Stipendium' : 'Training'} ${fee ? credits(fee.amount) : 'Cr 0'}${entry.rolls.map((r) => ` · ${psiTalentOf(r.talent).name} ${r.target}+: ${thrown(r.dice, r.dm)}`).join('')}`,
        success: won.length > 0,
        rolls,
        branch: undefined,
      };
    }
    case 'psiPractice': {
      const who = name(entry.for);
      const character = anyCharacterOf(campaign, entry.for);
      // Die Stufe nach diesem Eintrag: die heutige, weniger was spätere Erfahrung brachte.
      const later = campaign.log.slice(index + 1).filter((e): e is PsiPractice => e.kind === 'psiPractice' && e.for === entry.for);
      const levelAfter = (talent: (typeof entry.rolls)[number]['talent']) => (talentLevel(character, talent) ?? 0) - later.reduce((n, e) => n + e.rolls.filter((r) => r.talent === talent && talentRollSucceeded(r)).length, 0);
      const lines = entry.rolls.map((r) => {
        const talent = psiTalentOf(r.talent).name;
        const after = levelAfter(r.talent);
        return talentRollSucceeded(r) ? `${talent} ${after - 1} → ${after}` : `${talent} bleibt ${after}`;
      });
      const rolls = entry.rolls.map((r, i) => roll(entry.at, i, 'Psionik · Erfahrung', `${who} · ${psiTalentOf(r.talent).name}`, r.target, r.dice, r.dm, talentRollSucceeded(r), [], lines[i]!));
      const gained = lines.filter((_, i) => talentRollSucceeded(entry.rolls[i]!));
      return {
        ...base,
        kicker: 'Psionik · Erfahrung',
        head: gained.length > 0 ? `Erfahrung: ${gained.join(', ')}` : 'Erfahrung: nichts dazu',
        detail: `${who}${entry.rolls.map((r) => ` · ${psiTalentOf(r.talent).name} ${r.target}+: ${thrown(r.dice, r.dm)}`).join('')}`,
        success: gained.length > 0,
        rolls,
        branch: undefined,
      };
    }
    case 'psiUse': {
      if (entry.ability === ASSAULT) return assaultItem(campaign, entry, index, base);
      const who = name(entry.for);
      const ability = entry.ability === undefined ? 'Special' : psiAbilityOf(entry.ability).name;
      const what = `${ability}${entry.range ? ` · ${psiRangeText[entry.range]}` : ''}${entry.points !== undefined ? ` · ${entry.points} Punkte` : ''}${entry.throw ? ' · werfen' : ''}`;
      // Gewürfelt wird beim Einsatz nur das Stolpern der Teleportation (8+ heißt gestolpert).
      const stumbled = entry.dice !== undefined && entry.target !== undefined && sum(entry.dice) + (entry.dm ?? 0) >= entry.target;
      const rolls = entry.dice && entry.target !== undefined ? [roll(entry.at, 0, 'Psionik · Teleportation', `${who} · ${ability}`, entry.target, entry.dice, entry.dm ?? 0, !stumbled, [], stumbled ? 'Gestolpert' : 'Sicher gelandet')] : [];
      return {
        ...base,
        kicker: 'Psionik · Einsatz',
        head: what,
        detail: `${who} · ${entry.cost} ${entry.cost === 1 ? 'Punkt' : 'Punkte'}${entry.dice ? ` · ${thrown(entry.dice, entry.dm ?? 0)}, ${stumbled ? 'gestolpert' : 'sicher gelandet'}` : ''}${entry.minds === undefined ? '' : ` · ${entry.minds === 0 ? 'kein Wesen' : entry.minds === 1 ? 'ein Wesen' : `${entry.minds} Wesen`} in Reichweite`}`,
        success: !stumbled,
        rolls,
        branch: undefined,
      };
    }
  }
}

/** Ein Assault (2026-12-10b): der Wurf gegen einen Abgeschirmten, dann der Schaden 2D+6; das Ziel ist bewusstlos. */
function assaultItem(campaign: Campaign, entry: PsiUse, index: number, base: { readonly kind: 'psi'; readonly at: string; readonly index: number }): PsiLogItem {
  const who = entry.for === undefined ? 'Die Tiere' : anyCharacterOf(campaign, entry.for).name;
  const target = entry.against === undefined ? 'das Ziel' : anyCharacterOf(campaign, entry.against).name;
  const success = assaultSucceeded(entry);
  const damage = campaign.log.find((e): e is DamageRoll => e.kind === 'damage' && e.assault === index);
  const wounds = damage ? damageOf(damage) : undefined;
  const title = `${who} · Assault gegen ${target}`;
  const rolls: PsiRollItem[] = [];
  if (entry.dice) rolls.push(roll(entry.at, 0, 'Psionik · Assault', title, entry.target, entry.dice, entry.dm ?? 0, success, named('Psi-Stärke', entry.dm ?? 0), success ? 'Durchgedrungen' : 'Abgeschirmt'));
  if (damage && damage.dice.length === 2) {
    rolls.push(roll(damage.at, rolls.length, 'Psionik · Assault', title, undefined, [damage.dice[0]!, damage.dice[1]!], damage.fixed ?? 0, true, named('Assault', damage.fixed ?? 0), `${wounds} Wunden`, { after: `${target} ist bewusstlos.` }));
  }
  return {
    ...base,
    kicker: 'Psionik · Assault',
    head: `Assault gegen ${target}${entry.range ? ` · ${psiRangeText[entry.range]}` : ''}`,
    detail: `${who} · ${entry.cost} Punkte${entry.dice ? ` · ${thrown(entry.dice, entry.dm ?? 0)} gegen ${entry.target}+` : ''} · ${success ? `bewusstlos${wounds === undefined ? '' : `, ${wounds} Wunden`}` : 'abgeschirmt'}`,
    success,
    rolls,
    branch: undefined,
  };
}
