import {
  activeSkills,
  canGoUnskilled,
  characteristicDm,
  characteristics,
  chance2d6,
  DomainError,
  focusOf,
  oddsOf,
  ref,
  roll2d6,
  skillDm,
  skillOf,
  valueOf,
  enhancedUpp,
  woundedUpp,
  woundsOf,
  type Campaign,
  type Character,
  type Characteristic,
  type Clock,
  type Random,
  type SkillLevel,
  type TaskResult,
  probeAbilities,
  psiAbilityOf,
  SPECIAL_USE,
  talentLevel,
  employPsi,
  type PsiRange,
  type PsiUse,
  type PsiUseChoice,
} from '..';

/**
 * Eine Probe, solange sie für den Charakter oben vorbereitet wird. Flüchtig: wird beim Würfeln zum
 * `TaskResult`, nie gespeichert. Für wen sie gilt, folgt aus der Kampagne (`/for`: der Charakter
 * oben); wechselt er, endet die Probe. Sie nutzt eine Fertigkeitsstufe des Charakters (`uses`) oder
 * ist `unskilled`, nie beides; keins von beiden heißt: noch keine Fertigkeit gewählt.
 */
export interface Task {
  readonly uses?: string;
  readonly unskilled: boolean;
  readonly counts: readonly Characteristic[];
  /**
   * Psionik (2026-12-10b): statt einer Fertigkeit eine Tätigkeit (`psi`, bei Special `special`), dann
   * Reichweite, Punkte und Wurfkraft; die gibt es nur mit gewählter Tätigkeit.
   */
  readonly psi?: string;
  readonly psiRange?: PsiRange;
  readonly psiPoints?: number;
  readonly psiThrow?: boolean;
}

/** Was die Probe mit einer Stufe bräuchte: Zielwert, nötiger Wurf und Chance. */
export interface TaskStep {
  /** Die Stufe (`Odds.id`). */
  readonly odds: string;
  readonly target: number;
  /** Was auf 2W6 nötig ist: Zielwert minus DM. */
  readonly need: number;
  /** In Prozent, exakt aus den 36 Kombinationen. */
  readonly chance: number;
}

/**
 * Die abgeleiteten Werte einer Probe: `/dm` und je Stufe `/need` und `/chance`, in der Reihenfolge
 * der Stufen (Hoch, Mittel, Gering; bei Proben Leicht, Mittel, Schwer). Die Stufe wählt man erst beim Würfeln (2026-11-27).
 */
export interface TaskOdds {
  readonly dm: number;
  readonly steps: readonly TaskStep[];
}

/** Wie ein Attribut in der Probe wirken würde. */
export interface CharacteristicOption {
  readonly characteristic: Characteristic;
  readonly value: number;
  readonly dm: -1 | 0 | 1;
  readonly counted: boolean;
  /** Erst nach der Fertigkeit; Attribute mit ±0 nie. */
  readonly selectable: boolean;
}

/** Für wen die Probe gilt: den Charakter oben. Ohne ihn gibt es keine Probe. */
export function taskCharacter(campaign: Campaign): Character {
  const character = focusOf(campaign);
  if (!character) throw new DomainError('Es gibt keinen lebenden Charakter für eine Probe.');
  return character;
}

function usedSkill(task: Task, character: Character): SkillLevel | undefined {
  if (task.uses === undefined) return undefined;
  const skill = activeSkills(character).find((s) => s.of === task.uses);
  if (!skill) throw new DomainError(`${character.name} hat ${skillOf(task.uses).name} nicht.`);
  return skill;
}

/** Eine neue Probe für den Charakter oben, noch ohne Fertigkeit. */
export function startTask(campaign: Campaign): Task {
  taskCharacter(campaign);
  return { unskilled: false, counts: [] };
}

/**
 * Wählt eine psionische Tätigkeit (2026-12-10b): nimmt die Fertigkeit zurück; dieselbe noch einmal
 * nimmt sie selbst zurück. Reichweite, Punkte und Wurfkraft fallen dabei weg.
 */
export function choosePsiAbility(task: Task, campaign: Campaign, ability: string): Task {
  const character = taskCharacter(campaign);
  if (task.psi === ability) return { unskilled: false, counts: [] };
  if (ability !== SPECIAL_USE && !probeAbilities(character).some((a) => a.id === ability)) throw new DomainError(`${character.name} kann ${psiAbilityOf(ability).name} nicht einsetzen.`);
  if (ability === SPECIAL_USE && talentLevel(character, 'special') === undefined) throw new DomainError(`${character.name} hat Special nicht.`);
  return { unskilled: false, counts: [], psi: ability };
}

/** Wählt die Reichweite der Tätigkeit; dieselbe noch einmal nimmt sie zurück. */
export function choosePsiRange(task: Task, range: PsiRange): Task {
  if (task.psi === undefined) throw new DomainError('Erst eine Tätigkeit wählen.');
  const { psiRange, ...rest } = task;
  return psiRange === range ? rest : { ...rest, psiRange: range };
}

/** Wie viele Punkte die Tätigkeit nimmt (je Punkt, oder Special). */
export function setPsiPoints(task: Task, points: number): Task {
  if (task.psi === undefined) throw new DomainError('Erst eine Tätigkeit wählen.');
  return { ...task, psiPoints: points };
}

/** Telekinesis mit Wurfkraft an oder aus (kostet doppelt). */
export function togglePsiThrow(task: Task): Task {
  if (task.psi === undefined) throw new DomainError('Erst eine Tätigkeit wählen.');
  const { psiThrow, ...rest } = task;
  return psiThrow ? rest : { ...rest, psiThrow: true };
}

/** Die Wahl der Probe als Einsatz. */
export function psiChoiceOf(task: Task): PsiUseChoice | undefined {
  return task.psi === undefined ? undefined : { ability: task.psi, range: task.psiRange, points: task.psiPoints, throw: task.psiThrow };
}

/** Setzt die Tätigkeit der Probe ein: der Einsatz für den Log. */
export function employPsiTask(task: Task, campaign: Campaign, random: Random, clock: Clock): PsiUse {
  const choice = psiChoiceOf(task);
  if (!choice) throw new DomainError('Erst eine Tätigkeit wählen.');
  return employPsi(campaign, taskCharacter(campaign).id, choice, random, clock);
}

export function hasSkill(task: Task): boolean {
  return task.uses !== undefined || task.unskilled;
}

function checkUnskilled(character: Character): void {
  if (!canGoUnskilled(character.skills)) throw new DomainError(`${character.name} hat Jack-of-all-Trades; das zählt als Stufe 0 statt „ohne Fertigkeit“.`);
}

/**
 * Wählt die Fertigkeit: eine Fertigkeitsstufe des Charakters oder `null` für „ohne Fertigkeit“; das
 * gibt es nicht, wenn der Charakter Jack-of-all-Trades hat. Die gewählte noch einmal wählen nimmt
 * die Wahl zurück; dann zählen auch keine Attribute mehr.
 */
export function chooseSkill(task: Task, campaign: Campaign, skill: string | null): Task {
  const character = taskCharacter(campaign);
  const same = skill === null ? task.unskilled : task.uses === skill;
  if (same) return { unskilled: false, counts: [] };
  if (skill === null) {
    checkUnskilled(character);
    return { unskilled: true, counts: task.counts };
  }
  usedSkill({ ...task, uses: skill }, character);
  return { uses: skill, unskilled: false, counts: task.counts };
}

/** Wie die Attribute des Charakters oben in der Probe wirken würden; ohne Probe ist keins wählbar. */
export function characteristicOptions(task: Task | undefined, campaign: Campaign, character: Character = taskCharacter(campaign)): readonly CharacteristicOption[] {
  return characteristics.map((characteristic) => {
    // Wunden senken STR, DEX und END auch für Proben (S. 7).
    const value = valueOf(woundedUpp(enhancedUpp(campaign, character.id), woundsOf(campaign, character.id)), characteristic);
    const dm = characteristicDm(value, ref.houseRules);
    const counted = task?.counts.includes(characteristic) ?? false;
    return { characteristic, value, dm, counted, selectable: task !== undefined && hasSkill(task) && (dm !== 0 || counted) };
  });
}

/** Schaltet ein Attribut an oder aus. Geht erst nach der Fertigkeit und nie für Attribute mit ±0. */
export function toggleCharacteristic(task: Task, campaign: Campaign, characteristic: Characteristic): Task {
  const option = characteristicOptions(task, campaign).find((o) => o.characteristic === characteristic)!;
  if (!hasSkill(task)) throw new DomainError('Erst eine Fertigkeit wählen, dann Attribute.');
  if (!option.selectable) throw new DomainError(`${characteristic} hat keinen Einfluss auf die Probe.`);
  const counts = option.counted
    ? task.counts.filter((c) => c !== characteristic)
    : characteristics.filter((c) => c === characteristic || task.counts.includes(c));
  return { ...task, counts };
}

/** 2W6 + Fertigkeit + gewählte Attribute ≥ Zielwert der Stufe, für jede der drei Stufen; Jack-of-all-Trades zählt als Stufe 0. */
export function evaluateTask(task: Task, campaign: Campaign): TaskOdds {
  const character = taskCharacter(campaign);
  const skill = usedSkill(task, character);
  let dm = skill ? skillDm(skill) : task.unskilled ? ref.houseRules.unskilledDm : 0;
  const upp = woundedUpp(enhancedUpp(campaign, character.id), woundsOf(campaign, character.id));
  for (const c of task.counts) dm += characteristicDm(valueOf(upp, c), ref.houseRules);
  return { dm, steps: ref.odds.map((o) => ({ odds: o.id, target: o.target, need: o.target - dm, chance: chance2d6(o.target - dm) })) };
}

/** Würfelt die Probe mit der Stufe `odds`. Auch eine unmögliche Probe darf man würfeln; sie misslingt und steht trotzdem im Log. */
export function rollTask(task: Task, campaign: Campaign, odds: string, random: Random, clock: Clock): TaskResult {
  if (!hasSkill(task)) throw new DomainError('Erst eine Fertigkeit wählen.');
  const character = taskCharacter(campaign);
  if (task.unskilled) checkUnskilled(character);
  const { dm } = evaluateTask(task, campaign);
  const { target } = oddsOf(odds);
  const result: TaskResult = {
    kind: 'task',
    at: clock.now(),
    for: character.id,
    counts: task.counts,
    odds,
    dice: roll2d6(random),
    dm,
    target,
  };
  return task.uses === undefined ? result : { ...result, uses: task.uses };
}
