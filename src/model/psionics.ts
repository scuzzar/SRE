import { anyCharacterOf, appendLog, characterOf, isPlayerCharacter, livingCharacters, PSI_SHIELD, replaceCharacter, type Campaign, type Character, type CharacterId } from './campaign';
import { replay } from './career';
import { DomainError } from './errors';
import type { DamageRoll, LogEntry, PsiBranchSearch, PsiPractice, PsiTalentRoll, PsiTest, PsiTraining, PsiUse } from './log';
import { placeCell } from './place';
import type { Clock, Random } from './ports';
import { psiRanges, psiTalentIds, ref, type PsiAbility, type PsiRange, type PsiTalent, type PsiTalentId } from './reference';
import { roll2d6, sum, type Dice } from './rules';
import { cityNamesTaken, mapPossible, hexById, hexIdOfWorld, withSurfaceMapOf, withWorld, worldById, worldOf, type World } from './sector';
import { fundsOf, type Booking } from './shop';
import { isPc } from './stash';
import { autoWounds, checkWoundsOn, isDead, REGENERATION, woundsOf, woundStateOf } from './wounds';
import { currentEncounter, npcSideOf, rangeBetween } from './encounter';
import { landformAt, isWaterLandform } from './surface-map';
import { monthStartsIn, MONTH_DAYS, passDays } from './time';

/**
 * Psionik (Domänenmodell 2026-12-10b, `docs/modell/psionik.md`): die Begabung eines Charakters,
 * die Zweigstelle des Psionic Institute an einer Welt und die Logeinträge auf dem Weg dorthin.
 */

/** Die Stufe eines Charakters in einem Talent (Domänenmodell: PsiTalentLevel). */
export interface PsiTalentLevel {
  readonly talent: PsiTalentId;
  readonly level: number;
}

/**
 * Die Psionik eines Charakters (Domänenmodell: Psionics). `tested` und `trained` sind Spieltage;
 * ohne `trained` ist er untrainiert und hat keine Talente.
 */
export interface Psionics {
  readonly tested?: number;
  readonly rating: number;
  readonly trained?: number;
  readonly talents: readonly PsiTalentLevel[];
  /** Was das Spezialtalent kann und woran es gebunden ist; nur mit dem Talent Special. */
  readonly special?: string;
}

/** Die PSR liegt zwischen 0 und 15; die Prüfung würfelt höchstens 11. */
export const MAX_RATING = 15;
export const MAX_TESTED_RATING = 11;
/** Höchste Stufe eines Talents. */
export const MAX_TALENT_LEVEL = 15;

/** Suchen: 9+ mit Streetwise und Admin (SR 57); eine Zweigstelle gibt es bei 11+, DM +1 je Bevölkerung über 9. */
export const SEARCH_TARGET = 9;
export const BRANCH_TARGET = 11;
export const BRANCH_POPULATION = 9;
export const SEARCH_DAYS = 7;
/** Prüfung: Cr 5000, frei bei 10+ (nur mit weniger in der Kasse); 14 Tage. */
export const TEST_FEE = 5000;
export const FREE_TEST_TARGET = 10;
export const TEST_DAYS = 14;
/** Training: Cr 100.000, Stipendium ab Psi-Stärke 9 mit 95 % der Kasse; 4 Monate. */
export const TRAINING_FEE = 100_000;
export const SCHOLARSHIP_STRENGTH = 9;
export const SCHOLARSHIP_SHARE = 0.95;
export const TRAINING_DAYS = 4 * MONTH_DAYS;

const talentById = new Map(ref.psionics.talents.map((t) => [t.id, t]));
const abilityById = new Map(ref.psionics.abilities.map((a) => [a.id, a]));

export function psiTalentOf(id: PsiTalentId): PsiTalent {
  return talentById.get(id)!;
}

export function psiAbilityOf(id: string): PsiAbility {
  const ability = abilityById.get(id);
  if (!ability) throw new DomainError(`Die psionische Tätigkeit ${id} gibt es nicht.`);
  return ability;
}

/** `/strength`: die PSR, aber höchstens STR + DEX + END + INT des UPP (ohne Wunden; SR 57, Verfall). */
export function psiStrength(character: Character): number | undefined {
  const p = character.psionics;
  if (!p) return undefined;
  const { str, dex, end, int } = character.upp;
  return Math.max(0, Math.min(p.rating, str + dex + end + int));
}

export function isTrained(character: Character): boolean {
  return character.psionics?.trained !== undefined;
}

/** Die Stufe des Charakters im Talent; ohne das Talent keine. */
export function talentLevel(character: Character, talent: PsiTalentId): number | undefined {
  return character.psionics?.talents.find((t) => t.talent === talent)?.level;
}

/** Ob der Eintrag heute entstand: sein Spieltag ist der der Kampagne (Einträge ohne Tag zählen nicht). */
function today(campaign: Campaign, entry: LogEntry): boolean {
  return entry.day !== undefined && entry.day === campaign.day;
}

/**
 * `/points`: Psi-Stärke − die Kosten der Einsätze von heute, nie unter 0 (Owner, 10. Dezember 2026:
 * jeder neue Tag lädt voll auf). Nur ein Trainierter hat Punkte.
 */
export function psiPoints(campaign: Campaign, character: Character): number | undefined {
  if (!isTrained(character)) return undefined;
  const spent = campaign.log.reduce((total, e) => (e.kind === 'psiUse' && e.for === character.id && today(campaign, e) ? total + e.cost : total), 0);
  return Math.max(0, psiStrength(character)! - spent);
}

// ---------------------------------------------------------------------------------------------
// Die Zweigstelle des Instituts

/** `/shielded`: wer das Talent Telepathy hat oder einen Psi-Schild trägt; ein NSC trägt ihn, wenn er ihn besitzt. */
export function isShielded(character: Character): boolean {
  const wearsShield = character.shield !== undefined || (!isPc(character) && character.possessions.some((p) => p.of === PSI_SHIELD));
  return wearsShield || talentLevel(character, 'telepathy') !== undefined;
}

/** Ob die Welt groß genug für eine Zweigstelle ist: Bevölkerung 9 oder mehr. */
export function branchPossible(world: World): boolean {
  return (world.uwp.population ?? 0) >= BRANCH_POPULATION;
}

/** Die Suchen auf dieser Welt, in der Reihenfolge des Logs. */
export function searchesOn(campaign: Campaign, world: string): readonly PsiBranchSearch[] {
  return campaign.log.filter((e): e is PsiBranchSearch => e.kind === 'psiSearch' && e.on === world);
}

export function searchSucceeded(entry: PsiBranchSearch): boolean {
  return sum(entry.dice) + entry.dm >= entry.target;
}

/** Was die Gruppe über die Zweigstelle dieser Welt weiß: gefunden, keine, oder nichts. */
export function branchKnowledge(campaign: Campaign, world: string): 'found' | 'none' | undefined {
  const done = searchesOn(campaign, world).find(searchSucceeded);
  if (!done) return undefined;
  return done.branch ? 'found' : 'none';
}

/** Der DM eines Suchenden: Streetwise + Admin. */
export function searchDm(character: Character): number {
  return skillLevelOf(character, 'streetwise') + skillLevelOf(character, 'admin');
}

function skillLevelOf(character: Character, skill: string): number {
  return character.skills.find((s) => s.of === skill && !s.retired)?.level ?? 0;
}

/** Wer als Nächstes sucht: der lebende SC mit dem besten DM, der hier noch nicht gescheitert ist; bei Gleichstand der erste. */
export function nextSearcher(campaign: Campaign, world: string): Character | undefined {
  const failed = new Set(searchesOn(campaign, world).map((s) => s.for));
  let best: Character | undefined;
  for (const c of livingCharacters(campaign)) {
    if (failed.has(c.id)) continue;
    if (best === undefined || searchDm(c) > searchDm(best)) best = c;
  }
  return best;
}

/** Warum auf der Welt der Gruppe gerade nicht gesucht werden kann; `undefined`, wenn es geht. */
export function searchBlocker(campaign: Campaign, on: string | undefined = campaign.location?.world): string | undefined {
  const at = campaign.location?.world;
  if (at === undefined) return 'Die Gruppe ist auf keiner Welt.';
  if (on !== undefined && on !== at) {
    const other = worldById(campaign.hexes, on);
    return other !== undefined && branchPossible(other) ? 'Suchen geht nur auf der Welt, auf der die Gruppe ist.' : 'Eine Zweigstelle gibt es nur auf Welten mit Bevölkerung 9 oder mehr.';
  }
  const world = worldOf(campaign.hexes, at);
  if (!branchPossible(world)) return 'Eine Zweigstelle gibt es nur auf Welten mit Bevölkerung 9 oder mehr.';
  if (branchKnowledge(campaign, at) !== undefined) return branchKnowledge(campaign, at) === 'found' ? 'Die Zweigstelle ist gefunden.' : 'Hier gibt es keine Zweigstelle.';
  if (campaign.encounters.some((e) => !e.ended)) return 'Erst die Begegnung beenden.';
  if (campaign.voyage !== undefined || campaign.trip !== undefined) return 'Unterwegs geht das nicht.';
  if (nextSearcher(campaign, at) === undefined) return 'Alle haben hier schon gesucht.';
  return undefined;
}

/**
 * Sucht die Zweigstelle auf der Welt der Gruppe (SR 57): Den Suchenden wählt die App. Beim ersten
 * Suchen auf der Welt würfelt sie verdeckt, ob es eine gibt. Gefunden kommt die Zweigstelle auf ein
 * zufälliges Feld (`World.branch`); danach vergehen sieben Tage.
 */
export function searchBranch(campaign: Campaign, random: Random, clock: Clock): Campaign {
  const blocker = searchBlocker(campaign);
  if (blocker) throw new DomainError(blocker);
  const at = campaign.location!.world;
  const searcher = nextSearcher(campaign, at)!;
  let world = worldOf(campaign.hexes, at);
  let branchDice: Dice | undefined;
  if (world.institute === undefined) {
    branchDice = roll2d6(random);
    const has = sum(branchDice) + (world.uwp.population! - BRANCH_POPULATION) >= BRANCH_TARGET;
    campaign = { ...campaign, hexes: withWorld(campaign.hexes, at, (w) => ({ ...w, institute: has })) };
    world = worldOf(campaign.hexes, at);
  }
  const entry: PsiBranchSearch = {
    kind: 'psiSearch',
    at: clock.now(),
    for: searcher.id,
    on: at,
    ...(branchDice ? { branchDice } : {}),
    branch: world.institute === true,
    dice: roll2d6(random),
    dm: searchDm(searcher),
    target: SEARCH_TARGET,
  };
  campaign = { ...campaign, log: [...campaign.log, entry] };
  if (searchSucceeded(entry) && entry.branch && world.branch === undefined) campaign = placeBranch(campaign, at, random);
  return passDays(campaign, SEARCH_DAYS, clock);
}

/**
 * Setzt die Zweigstelle auf ein zufälliges Feld der Welt: ein Landfeld, eines mit Stadt, wenn es
 * welche gibt (⚑). Fehlt die Oberflächenkarte, entsteht sie zuerst.
 */
function placeBranch(campaign: Campaign, id: string, random: Random): Campaign {
  const hex = hexById(campaign.hexes, hexIdOfWorld(id))!;
  let hexes = campaign.hexes;
  if (worldById(hexes, id)!.map === undefined && mapPossible(hex, worldById(hexes, id)!)) hexes = withSurfaceMapOf(hexes, id, random, cityNamesTaken(hexes));
  const map = worldById(hexes, id)!.map;
  if (!map) return { ...campaign, hexes };
  const cities = (map.cities ?? []).flatMap((c) => (c.cell === undefined ? [] : [c.cell]));
  const land = [...map.landforms].flatMap((_, cell) => (isWaterLandform(landformAt(map, cell)) ? [] : [cell]));
  const pool = cities.length > 0 ? cities : land.length > 0 ? land : [...map.landforms].map((_, cell) => cell);
  const cell = pool[random.int(0, pool.length - 1)]!;
  return { ...campaign, hexes: withWorld(hexes, id, (w) => ({ ...w, branch: cell })) };
}

/** Ob die Gruppe auf dem Feld der Zweigstelle ihrer Welt steht. */
export function atBranch(campaign: Campaign): boolean {
  const at = campaign.location;
  if (!at) return false;
  const branch = worldById(campaign.hexes, at.world)?.branch;
  return branch !== undefined && placeCell(campaign.hexes, at) === branch;
}

/** Warum am Feld der Zweigstelle gerade nichts geht (Prüfung, Training); `undefined`, wenn es geht. */
export function branchBlocker(campaign: Campaign): string | undefined {
  if (!atBranch(campaign)) return 'Erst hierhin reisen.';
  if (campaign.encounters.some((e) => !e.ended)) return 'Erst die Begegnung beenden.';
  if (campaign.voyage !== undefined || campaign.trip !== undefined) return 'Unterwegs geht das nicht.';
  return undefined;
}

// ---------------------------------------------------------------------------------------------
// Prüfung

/** Die Terms eines Charakters für die Prüfung: aus dem Lebenslauf; ohne ihn keine. */
export function careerTerms(character: Character): number | undefined {
  return character.career === undefined ? undefined : replay(character.career).terms;
}

/** Terms aus dem Alter für einen Charakter ohne Lebenslauf (⚑): ⌊(Alter − 18) ÷ 4⌋, mindestens 0. */
export function termsFromAge(age: number): number {
  if (!Number.isInteger(age) || age < 0 || age > 200) throw new DomainError('Das Alter ist eine ganze Zahl von 0 bis 200.');
  return Math.max(0, Math.floor((age - 18) / 4));
}

/** Die SC, die sich prüfen lassen können: lebend, noch ohne Psionik. */
export function testCandidates(campaign: Campaign): readonly Character[] {
  return livingCharacters(campaign).filter((c) => c.psionics === undefined);
}

/** Wie die Prüfung bezahlt würde: Cr 5000, sonst frei (nur mit weniger in der Kasse). */
export function testIsFree(campaign: Campaign): boolean {
  return fundsOf(campaign) < TEST_FEE;
}

export function testRating(entry: PsiTest): number | undefined {
  return entry.dice === undefined ? undefined : Math.min(MAX_TESTED_RATING, Math.max(0, sum(entry.dice) + entry.dm));
}

/**
 * Prüft einen SC am Feld der Zweigstelle (SR 57, SE 24): bezahlt mit Cr 5000 oder frei mit 10+;
 * PSR = 2W6 − Terms (aus dem Lebenslauf, sonst `terms` aus dem Alter). Danach vergehen 14 Tage.
 */
export function testPsionics(campaign: Campaign, id: CharacterId, terms: number | undefined, random: Random, clock: Clock): Campaign {
  const blocker = branchBlocker(campaign);
  if (blocker) throw new DomainError(blocker);
  const character = characterOf(campaign, id);
  if (!isPlayerCharacter(campaign, id) || character.dead) throw new DomainError('Prüfen lassen sich nur lebende SC.');
  if (character.psionics !== undefined) throw new DomainError(`${character.name} ist schon geprüft.`);
  const known = careerTerms(character) ?? terms;
  if (known === undefined || !Number.isInteger(known) || known < 0) throw new DomainError(`Für ${character.name} fehlen die Terms.`);
  const free = testIsFree(campaign);
  const freeDice = free ? roll2d6(random) : undefined;
  const passed = freeDice === undefined || sum(freeDice) >= FREE_TEST_TARGET;
  const fee = free ? undefined : campaign.bookings.length;
  const booking: Booking | undefined = free ? undefined : { at: clock.now(), kind: 'psionics', amount: -TEST_FEE, text: `Prüfung ${character.name}` };
  const entry: PsiTest = {
    kind: 'psiTest',
    at: clock.now(),
    for: id,
    ...(freeDice ? { freeDice } : {}),
    ...(passed ? { dice: roll2d6(random) } : {}),
    dm: known === 0 ? 0 : -known,
    ...(fee === undefined ? {} : { fee }),
  };
  let next: Campaign = { ...campaign, log: [...campaign.log, entry], bookings: booking ? [...campaign.bookings, booking] : campaign.bookings };
  const rating = testRating(entry);
  if (rating !== undefined) next = replaceCharacter(next, { ...character, psionics: { tested: campaign.day, rating, talents: [] } });
  return passed ? passDays(next, TEST_DAYS, clock) : next;
}

// ---------------------------------------------------------------------------------------------
// Training

/** Die SC, die trainieren können: lebend, geprüft, untrainiert und ohne offenes Training. */
export function trainingCandidates(campaign: Campaign): readonly Character[] {
  return livingCharacters(campaign).filter((c) => c.psionics !== undefined && !isTrained(c) && openTraining(campaign, c.id) === undefined);
}

/** Ob das Training mit Stipendium liefe: Psi-Stärke 9+ und zu wenig in der Kasse für Cr 100.000. */
export function scholarshipFor(campaign: Campaign, character: Character): boolean {
  return (psiStrength(character) ?? 0) >= SCHOLARSHIP_STRENGTH && fundsOf(campaign) < TRAINING_FEE;
}

/** Was das Training kostet: Cr 100.000, mit Stipendium 95 % der Kasse, abgerundet. */
export function trainingCost(campaign: Campaign, character: Character): number {
  return scholarshipFor(campaign, character) ? Math.floor(fundsOf(campaign) * SCHOLARSHIP_SHARE) : TRAINING_FEE;
}

export function trainingIsOpen(training: PsiTraining): boolean {
  return training.rolls.length < psiTalentIds.length;
}

export function talentRollSucceeded(roll: PsiTalentRoll): boolean {
  return sum(roll.dice) + roll.dm >= roll.target;
}

/** Das Training des Charakters, in der Stelle im Log; ohne keins. */
export function trainingOf(campaign: Campaign, id: CharacterId): { readonly at: number; readonly entry: PsiTraining } | undefined {
  const at = campaign.log.findLastIndex((e) => e.kind === 'psiTraining' && e.for === id);
  return at < 0 ? undefined : { at, entry: campaign.log[at] as PsiTraining };
}

/** Das offene Training des Charakters; ohne keins. */
export function openTraining(campaign: Campaign, id: CharacterId): { readonly at: number; readonly entry: PsiTraining } | undefined {
  const found = trainingOf(campaign, id);
  return found && trainingIsOpen(found.entry) ? found : undefined;
}

/**
 * Bucht das Training (SR 57–58): Cr 100.000 oder das Stipendium; gleich danach vergehen 112 Tage, und
 * `trained` wird der letzte davon. Die Talentwürfe kommen danach Schritt für Schritt (`rollTalent`).
 */
export function startTraining(campaign: Campaign, id: CharacterId, clock: Clock): Campaign {
  const blocker = branchBlocker(campaign);
  if (blocker) throw new DomainError(blocker);
  const character = characterOf(campaign, id);
  if (!trainingCandidates(campaign).some((c) => c.id === id)) throw new DomainError(`${character.name} kann nicht trainieren: nur geprüfte, untrainierte SC.`);
  const scholarship = scholarshipFor(campaign, character);
  const cost = trainingCost(campaign, character);
  if (fundsOf(campaign) < cost) throw new DomainError(`Das Training kostet Cr ${cost.toLocaleString('de-DE')}; so viel ist nicht in der Gruppenkasse.`);
  const booking: Booking = { at: clock.now(), kind: 'psionics', amount: -cost, text: `${scholarship ? 'Stipendium' : 'Training'} ${character.name}` };
  const entry: PsiTraining = { kind: 'psiTraining', at: clock.now(), for: id, scholarship, ...(cost > 0 ? { fee: campaign.bookings.length } : {}), rolls: [] };
  const booked: Campaign = { ...campaign, log: [...campaign.log, entry], bookings: cost > 0 ? [...campaign.bookings, booking] : campaign.bookings };
  const passed = passDays(booked, TRAINING_DAYS, clock);
  return replaceCharacter(passed, { ...character, psionics: { ...character.psionics!, trained: passed.day - 1 } });
}

/**
 * Würfelt im offenen Training das gewählte Talent (Schritt für Schritt): der n-te Wurf mit DM −n
 * gegen den Wert des Talents. Gelingt er, hat der Charakter das Talent gleich mit seiner Anfangsstufe.
 */
export function rollTalent(campaign: Campaign, id: CharacterId, talent: PsiTalentId, random: Random): Campaign {
  const open = openTraining(campaign, id);
  const character = characterOf(campaign, id);
  if (!open) throw new DomainError(`${character.name} hat kein offenes Training.`);
  if (open.entry.rolls.some((r) => r.talent === talent)) throw new DomainError(`${psiTalentOf(talent).name} ist schon gewürfelt.`);
  const roll: PsiTalentRoll = { talent, dice: roll2d6(random), dm: -(open.entry.rolls.length + 1), target: psiTalentOf(talent).training };
  const entry: PsiTraining = { ...open.entry, rolls: [...open.entry.rolls, roll] };
  const log = campaign.log.map((e, i) => (i === open.at ? entry : e));
  let next: Campaign = { ...campaign, log };
  if (talentRollSucceeded(roll)) {
    const p = character.psionics!;
    next = replaceCharacter(next, { ...character, psionics: { ...p, talents: [...p.talents, { talent, level: psiTalentOf(talent).start }] } });
  }
  return next;
}

// ---------------------------------------------------------------------------------------------
// Erfahrung

/**
 * Die Erfahrung an den Monatsenden, die die Zeit von `from` bis heute erreicht hat (⚑ von selbst):
 * je trainiertem, lebendem SC ein Eintrag, das erste Mal am ersten Monatsende mindestens vier Wochen
 * nach dem Training. Je Talent mit Erfahrungswurf unter der Psi-Stärke ein Wurf; gelungen +1.
 */
export function practiceAfterTime(campaign: Campaign, from: number, random: Random, clock: Clock): Campaign {
  let next = campaign;
  for (const month of monthStartsIn(from, campaign.day)) {
    for (const pc of livingCharacters(next)) {
      const c = characterOf(next, pc.id);
      const trained = c.psionics?.trained;
      if (trained === undefined || month < trained + MONTH_DAYS) continue;
      const strength = psiStrength(c)!;
      const due = c.psionics!.talents.filter((t) => psiTalentOf(t.talent).practice !== undefined && t.level < strength);
      if (due.length === 0) continue;
      const rolls: PsiTalentRoll[] = psiTalentIds.flatMap((id) => (due.some((t) => t.talent === id) ? [{ talent: id, dice: roll2d6(random), dm: 0, target: psiTalentOf(id).practice! }] : []));
      const entry: PsiPractice = { kind: 'psiPractice', at: clock.now(), day: month, for: c.id, rolls };
      const talents = c.psionics!.talents.map((t) => (rolls.some((r) => r.talent === t.talent && talentRollSucceeded(r)) ? { ...t, level: t.level + 1 } : t));
      next = replaceCharacter({ ...next, log: [...next.log, entry] }, { ...c, psionics: { ...c.psionics!, talents } });
    }
  }
  return next;
}

// ---------------------------------------------------------------------------------------------
// Prüfen beim Laden

/** Prüft die Psionik eines Charakters: PSR, eindeutige Talente mit Stufe, ein Untrainierter ohne Talente, Special nur mit dem Talent. */
export function validatePsionics(character: Character): void {
  const p = character.psionics;
  if (!p) return;
  if (!Number.isInteger(p.rating) || p.rating < 0 || p.rating > MAX_RATING) throw new DomainError(`${character.name}: Die PSR ist 0 bis ${MAX_RATING}.`);
  if (new Set(p.talents.map((t) => t.talent)).size !== p.talents.length) throw new DomainError(`${character.name}: Ein Talent steht zweimal da.`);
  if (p.trained === undefined && p.talents.length > 0) throw new DomainError(`${character.name}: Ein Untrainierter hat keine Talente.`);
  if (p.talents.some((t) => !Number.isInteger(t.level) || t.level < 1 || t.level > MAX_TALENT_LEVEL)) throw new DomainError(`${character.name}: Die Stufe eines Talents ist 1 bis ${MAX_TALENT_LEVEL}.`);
  if (p.special !== undefined && !p.talents.some((t) => t.talent === 'special')) throw new DomainError(`${character.name}: Den Text des Spezialtalents gibt es nur mit dem Talent Special.`);
}

/** Die Kosten einer Reichweite für ein Talent; reicht das Talent nicht so weit, keine. */
export function rangeCost(talent: PsiTalentId, range: PsiRange): number | undefined {
  return psiTalentOf(talent).rangeCosts[psiRanges.indexOf(range)];
}

/** Wie viele Würfe ein Psionik-Eintrag auf die Würfelbühne bringt (der verdeckte Wurf auf die Zweigstelle nicht); andere Einträge keinen. */
export function psiRollCount(entry: LogEntry): number {
  switch (entry.kind) {
    case 'psiSearch':
      return 1;
    case 'psiTest':
      return (entry.freeDice ? 1 : 0) + (entry.dice ? 1 : 0);
    case 'psiTraining':
    case 'psiPractice':
      return entry.rolls.length;
    case 'psiUse':
      return entry.dice ? 1 : 0;
    default:
      return 0;
  }
}

// ---------------------------------------------------------------------------------------------
// Einsatz

/**
 * Was in der Probe nicht als Chip steht: Shield und Direction wirken ohne Einsatz; Assault und
 * Regeneration kommen mit Kampf und Heilung (Stufe 2 des Konzepts).
 */
const NOT_IN_PROBE = new Set(['shield', 'direction', 'assault', REGENERATION]);
/** Das Special-Talent hat keine Tätigkeit, die die App kennt; in der Probe steht es unter dieser Kennung. */
export const SPECIAL_USE = 'special';
/** Teleportation auf einer Welt nur bis Very Distant (SR 60); auf Distant stolpert man mit 8+. */
const TELEPORT_LIMIT = psiRanges.indexOf('veryDistant');
export const STUMBLE_RANGE: PsiRange = 'distant';
export const STUMBLE_TARGET = 8;

/** Die Tätigkeiten der Talente, die der Charakter hat, für die Probe; Special am Ende, wenn er es hat. */
export function probeAbilities(character: Character): readonly PsiAbility[] {
  if (!isTrained(character)) return [];
  return ref.psionics.abilities.filter((a) => talentLevel(character, a.talent) !== undefined && !NOT_IN_PROBE.has(a.id));
}

/** Warum der Charakter die Tätigkeit nicht kann: Stufe im Talent und Psi-Stärke müssen ihre Stufe erreichen. */
export function abilityBlocker(character: Character, ability: PsiAbility): string | undefined {
  const level = talentLevel(character, ability.talent);
  const talent = psiTalentOf(ability.talent).name;
  if (level === undefined) return `${character.name} hat ${talent} nicht.`;
  if (level < ability.level) return `${talent} Stufe ${ability.level} – ${character.name} hat Stufe ${level}.`;
  if ((psiStrength(character) ?? 0) < ability.level) return `Psi-Stärke ${ability.level} nötig – ${character.name} hat ${psiStrength(character)}.`;
  return undefined;
}

/** Die Reichweiten einer Tätigkeit: die, für die ihr Talent Kosten hat; Teleportation nur bis Very Distant. */
export function abilityRanges(ability: PsiAbility): readonly PsiRange[] {
  if (!ability.ranged) return [];
  const costs = psiTalentOf(ability.talent).rangeCosts;
  return psiRanges.filter((_, i) => i < costs.length && (ability.talent !== 'teleportation' || i <= TELEPORT_LIMIT));
}

/** Wie viele Punkte eine Tätigkeit je Punkt höchstens nimmt: die Stufe in Awareness, und der erhöhte Wert nie über 15. */
export function pointsLimit(character: Character, ability: PsiAbility): number {
  const level = talentLevel(character, ability.talent) ?? 0;
  if (ability.id === 'enhancedStrength') return Math.max(0, Math.min(level, 15 - character.upp.str));
  if (ability.id === 'enhancedEndurance') return Math.max(0, Math.min(level, 15 - character.upp.end));
  return level;
}

/** Was ein Einsatz kostet: Grundkosten (je Punkt mal Punkte) plus die Reichweite; mit Wurfkraft das Doppelte (SR 59). */
export function psiUseCost(ability: PsiAbility, range: PsiRange | undefined, points: number | undefined, thrown = false): number {
  const base = ability.cost * (ability.perPoint ? (points ?? 0) : 1) + (range === undefined ? 0 : (rangeCost(ability.talent, range) ?? 0));
  return thrown ? base * 2 : base;
}

/** Was der Spieler für einen Einsatz gewählt hat: eine Tätigkeit (oder Special), Reichweite, Punkte, Wurfkraft. */
export interface PsiUseChoice {
  readonly ability: string;
  readonly range?: PsiRange | undefined;
  readonly points?: number | undefined;
  readonly throw?: boolean | undefined;
}

/** Warum der Einsatz so nicht geht; `undefined`, wenn er geht. Liefert sonst die Kosten. */
export function psiUseBlocker(campaign: Campaign, character: Character, choice: PsiUseChoice): string | undefined {
  const points = psiPoints(campaign, character);
  if (points === undefined) return `${character.name} ist nicht trainiert.`;
  const cost = psiChoiceCost(character, choice);
  if (typeof cost === 'string') return cost;
  if (cost > points) return `${cost} ${cost === 1 ? 'Punkt' : 'Punkte'} nötig, ${character.name} hat heute noch ${points}.`;
  return undefined;
}

/** Die Kosten einer Wahl oder warum sie nicht geht. */
export function psiChoiceCost(character: Character, choice: PsiUseChoice): number | string {
  if (choice.ability === SPECIAL_USE) {
    if (talentLevel(character, 'special') === undefined) return `${character.name} hat Special nicht.`;
    if (choice.points === undefined || !Number.isInteger(choice.points) || choice.points < 1) return 'Erst die Punkte wählen.';
    return choice.points;
  }
  const ability = psiAbilityOf(choice.ability);
  const blocked = abilityBlocker(character, ability);
  if (blocked) return blocked;
  if (ability.ranged && !ability.constant) {
    if (choice.range === undefined) return 'Erst die Reichweite wählen.';
    if (!abilityRanges(ability).includes(choice.range)) return `${ability.name} reicht nicht so weit.`;
  } else if (choice.range !== undefined) return `${ability.name} hat keine Reichweite.`;
  if (ability.perPoint) {
    const max = pointsLimit(character, ability);
    if (choice.points === undefined || !Number.isInteger(choice.points) || choice.points < 1 || choice.points > max) return max < 1 ? `${ability.name} geht nicht höher.` : `Erst die Punkte wählen (1 bis ${max}).`;
  }
  if (choice.throw && ability.talent !== 'telekinesis') return 'Werfen geht nur mit Telekinesis.';
  return psiUseCost(ability, choice.range, choice.points, choice.throw === true);
}

/**
 * Ein Einsatz aus der Probe (SR 58–60): hält die Kosten fest; Teleportation auf Distant würfelt
 * gleich die 8+ fürs Stolpern (⚑).
 */
export function employPsi(campaign: Campaign, id: CharacterId, choice: PsiUseChoice, random: Random, clock: Clock): PsiUse {
  const character = characterOf(campaign, id);
  const blocker = psiUseBlocker(campaign, character, choice);
  if (blocker) throw new DomainError(blocker);
  const cost = psiChoiceCost(character, choice) as number;
  const special = choice.ability === SPECIAL_USE;
  const ability = special ? undefined : psiAbilityOf(choice.ability);
  const stumble = ability?.talent === 'teleportation' && choice.range === STUMBLE_RANGE;
  const minds = ability?.id === LIFE_DETECTION && choice.range !== undefined ? mindsInRange(campaign, id, choice.range) : undefined;
  return {
    kind: 'psiUse',
    at: clock.now(),
    for: id,
    ...(ability ? { ability: ability.id } : {}),
    ...(choice.range !== undefined ? { range: choice.range } : {}),
    ...(special || ability?.perPoint ? { points: choice.points! } : {}),
    ...(choice.throw ? { throw: true } : {}),
    cost,
    ...(stumble ? { dice: roll2d6(random), dm: 0, target: STUMBLE_TARGET } : {}),
    ...(minds === undefined ? {} : { minds }),
  };
}

export const LIFE_DETECTION = 'lifeDetection';

/**
 * Life Detection in der laufenden Begegnung (2026-12-10b): wie viele lebende NSC in Reichweite sind,
 * ohne die Abgeschirmten. Weiter als Very Long zählen sie ab Distant alle. Ohne Begegnung `undefined`.
 */
export function mindsInRange(campaign: Campaign, id: CharacterId, range: PsiRange): number | undefined {
  const encounter = currentEncounter(campaign);
  if (!encounter) return undefined;
  const reach = psiRanges.indexOf(range);
  return npcSideOf(campaign, encounter).filter((npc) => {
    if (isDead(woundStateOf(campaign, npc.id)) || isShielded(npc)) return false;
    const between = rangeBetween(campaign, encounter, id, npc.id);
    return between === undefined ? reach >= psiRanges.indexOf('distant') : psiRanges.indexOf(between) <= reach;
  }).length;
}

/**
 * Regeneration in der Heilung (SR 59, 2026-12-10b): nur für den Charakter selbst; höchstens seine Stufe
 * in Awareness, seine Punkte von heute und seine Wundpunkte. `undefined`, wenn er sie nicht kann
 * oder nicht verwundet ist.
 */
export function regenerationMax(campaign: Campaign, id: CharacterId): number | undefined {
  const character = campaign.characters.find((c) => c.id === id);
  if (!character || character.dead || !isTrained(character)) return undefined;
  if (abilityBlocker(character, psiAbilityOf(REGENERATION)) !== undefined) return undefined;
  const wounds = woundsOf(campaign, id);
  const hurt = wounds.str + wounds.dex + wounds.end;
  if (hurt === 0 || isDead(woundStateOf(campaign, id))) return undefined;
  return Math.min(talentLevel(character, 'awareness')!, psiPoints(campaign, character) ?? 0, hurt);
}

// ---------------------------------------------------------------------------------------------
// Assault im Kampf (SR 58–59, 2026-12-10b)

export const ASSAULT = 'assault';
/** Gegen einen Abgeschirmten: 7+ mit DM Psi-Stärke des Angreifers − Psi-Stärke des Ziels. */
export const ASSAULT_TARGET = 7;
/** Der Schaden eines gelungenen Assault: zwei Würfel und 6 als dritter Block (2D+6). */
export const ASSAULT_FIXED = 6;

/** Die Reichweite vom Angreifer zum Ziel in der laufenden Begegnung; `undefined`, wenn sie weiter als Very Long ist. */
export function assaultRange(campaign: Campaign, attacker: CharacterId, target: CharacterId): PsiRange | undefined {
  const encounter = currentEncounter(campaign);
  return encounter ? rangeBetween(campaign, encounter, attacker, target) : undefined;
}

/** Was ein Assault auf diese Reichweite kostet: 10 + die Reichweite in der Spalte Telepathy. */
export function assaultCost(range: PsiRange): number {
  return psiUseCost(psiAbilityOf(ASSAULT), range, undefined);
}

/** Der DM gegen einen Abgeschirmten: Psi-Stärke des Angreifers − die des Ziels (⚑ ohne Psionik 0). */
export function assaultDm(attacker: Character, target: Character): number {
  return (psiStrength(attacker) ?? 0) - (psiStrength(target) ?? 0);
}

/** Warum der Charakter das Ziel nicht mit Assault angreifen kann; `undefined`, wenn es geht. */
export function assaultBlocker(campaign: Campaign, attacker: Character, target: CharacterId | undefined): string | undefined {
  if (!isTrained(attacker) || talentLevel(attacker, 'telepathy') === undefined) return `${attacker.name} hat Telepathy nicht.`;
  const blocked = abilityBlocker(attacker, psiAbilityOf(ASSAULT));
  if (blocked) return blocked;
  if (!currentEncounter(campaign)) return 'Assault gibt es nur im Kampf.';
  if (target === undefined) return 'Erst ein Ziel antippen.';
  if (isAnimalId(campaign, target)) return 'Assault wirkt nur auf Wesen mit Verstand, nicht auf Tiere.';
  if (isDead(woundStateOf(campaign, target))) return 'Das Ziel ist tot.';
  const range = assaultRange(campaign, attacker.id, target);
  if (range === undefined) return 'Das Ziel ist zu weit weg (weiter als Very Long).';
  const cost = assaultCost(range);
  const points = psiPoints(campaign, attacker) ?? 0;
  if (cost > points) return `${cost} Punkte nötig, ${attacker.name} hat heute noch ${points}.`;
  return undefined;
}

function isAnimalId(campaign: Campaign, id: CharacterId): boolean {
  return anyCharacterOf(campaign, id).animal !== undefined;
}

/**
 * Ein Assault (2026-12-10b): gegen einen Ungeschirmten gelingt er immer, gegen einen Abgeschirmten
 * 7+ mit DM. Gelungen folgt ein Schadenswurf 2D+6, verteilt wie ein Treffer (⚑ von der App); das
 * Ziel ist bewusstlos, bis es aufwacht.
 */
export function psiAssault(campaign: Campaign, attackerId: CharacterId, targetId: CharacterId, random: Random, clock: Clock): Campaign {
  const attacker = anyCharacterOf(campaign, attackerId);
  const blocker = assaultBlocker(campaign, attacker, targetId);
  if (blocker) throw new DomainError(blocker);
  const target = anyCharacterOf(campaign, targetId);
  const range = assaultRange(campaign, attackerId, targetId)!;
  const shielded = isShielded(target);
  const dice = shielded ? roll2d6(random) : undefined;
  const dm = assaultDm(attacker, target);
  const use: PsiUse = {
    kind: 'psiUse',
    at: clock.now(),
    for: attackerId,
    ability: ASSAULT,
    range,
    cost: assaultCost(range),
    against: targetId,
    ...(dice ? { dice, dm, target: ASSAULT_TARGET } : {}),
  };
  const used = appendLog(campaign, use);
  if (dice && sum(dice) + dm < ASSAULT_TARGET) return used;
  const damage = [random.int(1, 6), random.int(1, 6)];
  const blocks = autoWounds(used, targetId, [...damage, ASSAULT_FIXED], random, true)!;
  const roll: DamageRoll = { kind: 'damage', at: clock.now(), dice: damage, fixed: ASSAULT_FIXED, to: blocks.map((b) => b.to), points: blocks.map((b) => b.points), assault: used.log.length - 1 };
  return appendLog(used, roll);
}

/** Ob ein Assault gelungen ist: ohne Wurf immer, sonst 7+ mit DM. */
export function assaultSucceeded(use: PsiUse): boolean {
  return use.dice === undefined || sum(use.dice) + (use.dm ?? 0) >= (use.target ?? ASSAULT_TARGET);
}

/** Prüft einen Schadenswurf eines Assault aus der Kampagnendatei: nach einem gelungenen Assault mit Ziel, 2D und 6. */
export function checkAssaultDamage(campaign: Campaign, roll: DamageRoll, at: number): void {
  const use = campaign.log[roll.assault!];
  if (roll.assault! >= at || use?.kind !== 'psiUse' || use.ability !== ASSAULT || use.against === undefined) throw new DomainError('Ein Schaden durch Assault folgt einem Assault.');
  if (!assaultSucceeded(use)) throw new DomainError('Ein misslungener Assault macht keinen Schaden.');
  if (roll.dice.length !== 2 || roll.fixed !== ASSAULT_FIXED) throw new DomainError('Der Schaden eines Assault ist 2W6 + 6.');
  if (campaign.log.some((e, i) => i !== at && e.kind === 'damage' && e.assault === roll.assault)) throw new DomainError('Für diesen Assault ist der Schaden schon gewürfelt.');
  if (anyCharacterOf(campaign, use.against).animal === undefined) checkWoundsOn(campaign.log.slice(0, at), roll, use.against);
}
