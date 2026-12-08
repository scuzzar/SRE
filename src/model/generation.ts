import { addCharacter, setGeneration, type Campaign, type CharacterId, type CharacterInput } from './campaign';
import { hexId, isWorld, worldOf } from './sector';
import {
  ageOf,
  CRISIS_TARGET,
  MAX_CASH_ROLLS,
  pensionOf,
  rankAt,
  replay,
  musterSources,
  termDmOf,
  throwConditions,
  throwDm,
  type TermDm,
  type Career,
  type CareerRoll,
  type CareerState,
  type ThrowCondition,
} from './career';
import { weaponCharacteristic, type WeaponCharacteristic } from './combat';
import { DomainError } from './errors';
import type { Clock, Random } from './ports';
import { cascadeOf, gainOf, ref, serviceOf, skillOf, weaponFor, type Service, type Table, type Throw } from './reference';
import { chooseShipGain, gainShip, pendingShipGain } from './ship';
import { book } from './shop';
import { chance2d6, characteristics } from './rules';

/** Eine Charaktererschaffung: je Kampagne höchstens eine; sie hält nur ihren Lebenslauf. */
export interface Generation {
  readonly career: Career;
}

/** Was ein Wurf mit Zielwert braucht: DM, Zielwert, nötiger Wurf auf 2W6 und die Chance in Prozent. */
export interface ThrowOdds {
  /** Welche Attribute ab welchem Wert einen DM geben, und ob sie greifen. */
  readonly conditions: readonly ThrowCondition[];
  /** Der DM je geleisteten Term (der Belterer); ohne ihn nichts. */
  readonly perTerm: TermDm | undefined;
  readonly dm: number;
  readonly target: number;
  readonly need: number;
  readonly chance: number;
}

/**
 * Beginnt eine Charaktererschaffung. Mit `termsGoal` (dem **Dienstalter** eines NSC-Laufs,
 * 2026-11-24f) würfelt sie genau so viele Terms – ohne Überleben, ohne Weiterverpflichtung,
 * ohne Tod.
 */
export function startGeneration(termsGoal?: number): Generation {
  return { career: termsGoal === undefined ? { rolls: [], worlds: [] } : { rolls: [], worlds: [], termsGoal } };
}

export function stateOf(generation: Generation): CareerState {
  return replay(generation.career);
}

function odds(dm: number, target: number, conditions: readonly ThrowCondition[] = [], perTerm?: TermDm): ThrowOdds {
  return { conditions, perTerm, dm, target, need: target - dm, chance: chance2d6(target - dm) };
}

function throwOdds(th: Throw, upp: CareerState['upp'], terms = 0): ThrowOdds {
  return odds(throwDm(th, upp, terms), th.target, throwConditions(th, upp), termDmOf(th, terms));
}

function append(generation: Generation, roll: CareerRoll): Generation {
  const next: Generation = { career: { ...generation.career, rolls: [...generation.career.rolls, roll] } };
  replay(next.career);
  return next;
}

function expectStep(state: CareerState, ...steps: CareerState['step'][]): void {
  if (!steps.includes(state.step)) throw new DomainError(`Das geht im Schritt „${state.step}“ nicht.`);
}

function die(random: Random): number {
  return random.int(1, 6);
}

function twoDice(random: Random): number[] {
  return [die(random), die(random)];
}

/**
 * Ob die gewürfelten Werte in die Laufbahn lassen (der Adlige: Stand 10+); eine Laufbahn ohne
 * `needs`-Qualifikation steht allen offen.
 */
export function qualified(state: CareerState, service: Service): boolean {
  const needs = service.needs;
  return needs === undefined || state.upp[needs.characteristic.toLowerCase() as keyof CareerState['upp']] >= needs.atLeast;
}

/**
 * Wie die Musterung für jede Laufbahn stünde. Eine Laufbahn mit `needs` ist nur offen, wer die
 * Qualifikation mitbringt (der Adlige: Stand 10+).
 */
export function serviceOptions(state: CareerState): readonly { readonly service: Service; readonly odds: ThrowOdds; readonly available: boolean }[] {
  return ref.services.map((service) => ({
    service,
    odds: throwOdds(service.enlistment, state.upp),
    available: qualified(state, service),
  }));
}


/** Die Fertigkeitstabellen der Laufbahn; die mit `minEdu` nur mit genug EDU. */
export function tableOptions(state: CareerState): readonly { readonly table: Table; readonly available: boolean }[] {
  return (state.service?.skills ?? []).map((table) => ({ table, available: table.minEdu === undefined || state.upp.edu >= table.minEdu }));
}

/** Eine Wahl aus der offenen Kaskade. */
export interface CascadeOption {
  readonly skill: string;
  /** Bei einer Waffe aus der Abmusterung der Gegenstand; `undefined`, wenn es die Fertigkeit +1 gibt. */
  readonly item: string | undefined;
  /** Nutzt eine Waffe die Fertigkeit (Blade und Gun Combat): ihr nötiges und vorteilhaftes Attribut, gemessen am UPP jetzt. */
  readonly characteristic: WeaponCharacteristic | undefined;
}

/**
 * Was die offene Kaskade anbietet. Bei einer Waffe aus der Abmusterung: der Gegenstand, oder +1 in
 * der Fertigkeit, wenn man diese Waffe schon aus der Abmusterung hat.
 */
export function cascadeOptions(generation: Generation): readonly CascadeOption[] {
  const state = stateOf(generation);
  if (!state.cascade) return [];
  const { cascade, weapon } = state.cascade;
  const earlier = new Set(
    generation.career.rolls.flatMap((r) => (r.kind === 'benefit' && r.chosen !== undefined ? [r.chosen] : [])),
  );
  return cascade.options.map((skill) => {
    const used = ref.weapons.find((w) => w.uses === skill);
    return {
      skill,
      item: weapon && !earlier.has(skill) ? weaponFor(skill).id : undefined,
      characteristic: used && weaponCharacteristic(used, state.upp),
    };
  });
}

/** DM auf Geld (Gambling) und auf Sachwerte (ab Rang 5). */
export function musterDm(state: CareerState, kind: 'cash' | 'benefit'): number {
  return musterSources(kind, state.skills, state.rank).reduce((dm, s) => dm + s.dm, 0);
}

export function canTakeCash(state: CareerState): boolean {
  return state.step === 'muster' && state.cashRolls < MAX_CASH_ROLLS;
}

/** Der Wurf, der im jetzigen Schritt ohne weitere Wahl dran ist, mit seinen Zahlen; sonst nichts. */
export function nextThrow(state: CareerState): ThrowOdds | undefined {
  const service = state.service;
  switch (state.step) {
    case 'survival':
      return throwOdds(service!.survival, state.upp, state.terms);
    case 'commission':
      return throwOdds(service!.commission!, state.upp, state.terms);
    case 'promotion':
      return throwOdds(service!.promotion!, state.upp, state.terms);
    case 'aging':
      return odds(0, state.aging!.target);
    case 'crisis':
      return odds(0, CRISIS_TARGET);
    case 'reenlist':
      return odds(0, service!.reenlist);
    default:
      return undefined;
  }
}

/**
 * Würfelt den Schritt, der keine Wahl braucht: das nächste Attribut, Einberufung, Überleben,
 * Offizierspatent, Beförderung, Altern oder Krise.
 */
export function rollNext(generation: Generation, random: Random): Generation {
  const state = stateOf(generation);
  switch (state.step) {
    case 'characteristics':
      return append(generation, { kind: 'characteristic', of: characteristics[state.rolled]!, dice: twoDice(random), dm: 0 });
    case 'draft': {
      const d = die(random);
      const service = ref.services.find((s) => s.draft === d)!;
      return append(generation, { kind: 'draft', dice: [d], dm: 0, for: service.id });
    }
    case 'survival':
    case 'commission':
    case 'promotion':
    case 'crisis': {
      const { dm, target } = nextThrow(state)!;
      const roll: CareerRoll = { kind: state.step, dice: twoDice(random), dm, target };
      return append(generation, state.step === 'crisis' ? { ...roll, of: state.crisis! } : roll);
    }
    case 'aging': {
      const row = state.aging!;
      return append(generation, { kind: 'aging', of: row.characteristic, against: row.id, dice: twoDice(random), dm: 0, target: row.target });
    }
    default:
      throw new DomainError(`Im Schritt „${state.step}“ braucht der Wurf eine Wahl.`);
  }
}

/**
 * Wählt im Schritt `homeworld` die Heimatwelt, im Schritt `world` die Welt des Terms: eine fertige
 * Welt des Subsektors der Kampagne.
 */
export function chooseGenerationWorld(campaign: Campaign, id: string): Campaign {
  const generation = campaign.generation;
  if (!generation) throw new DomainError('Es läuft keine Charaktererschaffung.');
  const state = stateOf(generation);
  expectStep(state, 'homeworld', 'world');
  worldOf(campaign.hexes, id);
  const career = state.step === 'homeworld' ? { ...generation.career, homeworld: id } : { ...generation.career, worlds: [...(generation.career.worlds ?? []), id] };
  replay(career);
  return setGeneration(campaign, { career });
}

/** Die Welt, die „wie zuletzt“ meint: die des vorigen Terms, im ersten Term die Heimatwelt. */
export function previousWorld(state: CareerState): string | undefined {
  return state.step === 'world' ? (state.worlds.at(-1) ?? state.homeworld) : undefined;
}

/** Wählt eine Laufbahn und würfelt die Musterung. */
export function enlist(generation: Generation, serviceId: string, random: Random): Generation {
  const state = stateOf(generation);
  expectStep(state, 'service');
  const service = serviceOf(serviceId);
  if (!qualified(state, service)) {
    throw new DomainError(`${service.name} steht nur Menschen mit ${service.needs!.characteristic} ${service.needs!.atLeast}+ offen.`);
  }
  const dm = throwDm(service.enlistment, state.upp);
  return append(generation, { kind: 'enlistment', for: service.id, dice: twoDice(random), dm, target: service.enlistment.target });
}

/** Wählt eine Fertigkeitstabelle und würfelt darauf. */
export function rollSkill(generation: Generation, tableId: string, random: Random): Generation {
  const state = stateOf(generation);
  expectStep(state, 'skill');
  const option = tableOptions(state).find((o) => o.table.id === tableId);
  if (!option) throw new DomainError('Diese Tabelle gehört nicht zur Laufbahn.');
  if (!option.available) throw new DomainError(`${option.table.name} geht erst mit EDU ${option.table.minEdu}+.`);
  const d = die(random);
  return append(generation, { kind: 'skill', on: tableId, dice: [d], dm: 0, gained: option.table.rows[d - 1]!.id });
}

/** Wählt aus der offenen Kaskade; die Wahl gehört zum letzten Wurf. */
export function chooseCascade(generation: Generation, skill: string): Generation {
  const state = stateOf(generation);
  expectStep(state, 'cascade');
  if (!state.cascade!.cascade.options.includes(skill)) throw new DomainError(`${skillOf(skill).name} gehört nicht zu ${cascadeOf(state.cascade!.cascade.id).name}.`);
  const rolls = generation.career.rolls;
  const next: Generation = { career: { ...generation.career, rolls: [...rolls.slice(0, -1), { ...rolls.at(-1)!, chosen: skill }] } };
  replay(next.career);
  return next;
}

/** Sagt, ob man bleiben will, und würfelt die Weiterverpflichtung; gewürfelt wird immer. */
export function reenlist(generation: Generation, wants: boolean, random: Random): Generation {
  const state = stateOf(generation);
  expectStep(state, 'reenlist');
  return append(generation, { kind: 'reenlist', wants, dice: twoDice(random), dm: 0, target: state.service!.reenlist });
}

/** Ein Abmusterungswurf auf Geld oder Sachwerte. */
export function muster(generation: Generation, kind: 'cash' | 'benefit', random: Random): Generation {
  const state = stateOf(generation);
  expectStep(state, 'muster');
  if (kind === 'cash' && !canTakeCash(state)) throw new DomainError(`Geld gibt es höchstens ${MAX_CASH_ROLLS}-mal.`);
  const table = kind === 'cash' ? state.service!.cash : state.service!.benefits;
  const dm = musterDm(state, kind);
  const d = die(random);
  return append(generation, { kind, dice: [d], dm, gained: table.rows[Math.min(d + dm, table.rows.length) - 1]!.id });
}

function thousands(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Die Herkunft aus Laufbahn, Rang, Terms und Alter: „Ex-Navy · Commander · 5 Terms · 38 Jahre“. */
export function backgroundOf(state: CareerState): string {
  const rank = state.rank > 0 ? rankAt(state.service!, state.rank)!.title : undefined;
  const terms = `${state.terms} ${state.terms === 1 ? 'Term' : 'Terms'}`;
  return [`Ex-${state.service!.name}`, rank, terms, `${ageOf(state.terms, state.service)} Jahre`].filter(Boolean).join(' · ');
}

/**
 * Schließt die Erschaffung ab: legt den Charakter an (Name, UPP, Fertigkeiten, Besitz, Credits,
 * Herkunft, Pension in der Notiz) mit dem Lebenslauf, und die Erschaffung ist zu. Das Geld aus der
 * Erschaffung zahlt er gleich in die Gruppenkasse ein (Einzahlung, 2026-12-08b); seine Credits
 * stehen danach auf 0.
 */
export function finishGeneration(campaign: Campaign, name: string, clock: Clock): { campaign: Campaign; id: CharacterId } {
  const generation = campaign.generation;
  if (!generation) throw new DomainError('Es läuft keine Charaktererschaffung.');
  if (pendingShipGain(campaign) !== undefined) throw new DomainError('Die Wahl zum Schiff ist noch offen: behalten oder wechseln?');
  const state = stateOf(generation);
  expectStep(state, 'name');
  const { campaign: added, id } = addCharacter(campaign, careerInput(state, name), generation.career);
  const funded = state.credits > 0 ? book(added, 'deposit', state.credits, clock, 'Geld aus der Charaktererschaffung', id) : added;
  return { campaign: setGeneration(funded, undefined), id };
}

/** Was eine abgeschlossene Erschaffung einem Charakter gibt: UPP, Fertigkeiten, Besitz, Credits, Herkunft, Pension in der Notiz, Heimatwelt. */
export function careerInput(state: CareerState, name: string): CharacterInput {
  const pension = pensionOf(state.terms, state.dead, state.service);
  return {
    name,
    background: backgroundOf(state),
    equipment: '',
    credits: state.credits,
    note: pension > 0 ? `Pension Cr ${thousands(pension)} im Jahr` : '',
    upp: state.upp,
    skills: state.skills,
    possessions: state.possessions,
    ...(state.homeworld === undefined ? {} : { homeworld: state.homeworld }),
  };
}

function pick<T>(items: readonly T[], random: Random): T {
  return items[random.int(0, items.length - 1)]!;
}

/** Eine Laufbahn, zufällig, gewichtet nach der Chance der Musterung. */
function pickService(state: CareerState, random: Random): string {
  // Nur was die Liste auch anbietet: eine Laufbahn, deren Qualifikation die Werte nicht
  // erfüllen, bleibt im Durchlauf außer Wahl (2026-11-24e).
  const options = serviceOptions(state)
    .filter((o) => o.available)
    .map((o) => ({ id: o.service.id, weight: Math.max(1, Math.round(o.odds.chance)) }));
  let n = random.int(1, options.reduce((sum, o) => sum + o.weight, 0));
  for (const option of options) {
    n -= option.weight;
    if (n <= 0) return option.id;
  }
  return options.at(-1)!.id;
}

/** Wie viele Schritte ein Durchlauf höchstens macht; eine Erschaffung braucht weit weniger. */
const MAX_RUN_STEPS = 1000;

/** Setzt im Schritt `homeworld` die Heimatwelt, im Schritt `world` die Welt des Terms, ohne Prüfung der Welt. */
function withWorld(generation: Generation, state: CareerState, id: string): Generation {
  const career = state.step === 'homeworld' ? { ...generation.career, homeworld: id } : { ...generation.career, worlds: [...(generation.career.worlds ?? []), id] };
  replay(career);
  return { career };
}

/**
 * Ein Schritt des Durchlaufs: würfelt oder entscheidet zufällig (siehe modell/begegnung.md,
 * *Durchlaufen*). `undefined`, wenn der Lauf hier anhält: beim Namen, beim Tod oder ohne Welt.
 * `service` gibt die Laufbahn vor, sonst fällt sie zufällig nach der Chance der Musterung.
 */
function runStep(generation: Generation, hexes: Campaign['hexes'], random: Random, options: { readonly service?: string; readonly npc?: boolean } = {}): Generation | undefined {
  const state = stateOf(generation);
  switch (state.step) {
    case 'name':
    case 'dead':
      return undefined;
    case 'homeworld': {
      const worlds = hexes.filter(isWorld);
      if (worlds.length === 0) return undefined;
      const world = pick(worlds, random);
      return withWorld(generation, state, hexId(world.column, world.row));
    }
    case 'world': {
      const previous = previousWorld(state);
      return previous === undefined ? undefined : withWorld(generation, state, previous);
    }
    case 'service':
      return enlist(generation, options.service ?? pickService(state, random), random);
    case 'skill':
      return rollSkill(generation, pick(tableOptions(state).filter((o) => o.available), random).table.id, random);
    case 'cascade':
      return chooseCascade(generation, pick(cascadeOptions(generation), random).skill);
    case 'reenlist':
      // Ein NSC-Lauf (2026-11-24f) will bleiben, so lange es geht; beim *Durchlaufen* einer
      // Spielfigur entscheidet der Zufall das Wollen.
      return reenlist(generation, options.npc === true || random.int(0, 1) === 1, random);
    case 'muster':
      return muster(generation, canTakeCash(state) && random.int(0, 1) === 1 ? 'cash' : 'benefit', random);
    default:
      return rollNext(generation, random);
  }
}

/**
 * Lässt die Erschaffung durchlaufen: würfelt jeden Schritt und trifft jede Entscheidung zufällig,
 * bis zum Namen oder zum Tod (siehe modell/erschaffung.md, *Durchlaufen*). Gibt es für die Heimatwelt
 * keine fertige Welt, hält der Lauf dort an. Ein Ship-Vorteil, der die Gruppe vor die Wahl
 * stellt, wird zufällig entschieden (Hausregel, 2026-11-16).
 */
export function runGeneration(campaign: Campaign, random: Random): Campaign {
  let generation = campaign.generation;
  if (!generation) throw new DomainError('Es läuft keine Charaktererschaffung.');
  let ships = campaign;
  for (let i = 0; i < MAX_RUN_STEPS; i++) {
    const next = runStep(generation, campaign.hexes, random);
    if (next) {
      generation = next;
      const roll = generation.career.rolls.at(-1);
      const gain = roll !== undefined && roll.kind === 'benefit' && roll.gained !== undefined ? gainOf(roll.gained) : undefined;
      if (gain?.ship !== undefined) {
        const full = setGeneration(ships, generation);
        ships = pendingShipGain(full) === undefined ? gainShip(ships, gain.ship, gain.shipDebtFree === true) : chooseShipGain(full, random.int(0, 1) === 0 ? 'keep' : 'switch');
        generation = ships.generation!.career === generation.career ? generation : ships.generation!;
      }
    } else {
      return setGeneration(ships, generation);
    }
  }
  throw new DomainError('Die Erschaffung kommt beim Durchlaufen nicht zum Ende.');
}

/** Wie oft der Lauf eines NSC höchstens von vorn beginnt; bei jeder Laufbahn reicht das weit. */
export const MAX_NPC_RUNS = 1000;

/**
 * Was ein verworfener Lauf eines NSC gab (2026-11-24g): `dead` gestorben, `drafted` er wäre
 * eingezogen worden, `unqualified` die Qualifikation fehlte. `name` ist der gefundene Lauf.
 */
export type RunEnd = 'dead' | 'drafted' | 'unqualified';

/**
 * Ein einzelner Lauf durch die Erschaffung eines NSC in der vorgegebenen Laufbahn (2026-11-24g),
 * ohne ihn wiederholen zu lassen: bis zum Namen (`name`), oder er meldet, was ihn verworfen hat.
 * Er will bleiben, so lange es geht (2026-11-24f); mit `termsGoal` würfelt er genau so viele
 * Terms und kann nicht sterben. Zwischen zwei Läufen kann die Oberfläche ans Bild übergeben.
 */
export function runOneCareer(hexes: Campaign['hexes'], service: string, random: Random, termsGoal?: number): { end: RunEnd | 'name'; generation: Generation } {
  serviceOf(service);
  if (!hexes.some(isWorld)) throw new DomainError('Ohne fertige Welt im Subsektor gibt es keine Heimatwelt.');
  let generation = startGeneration(termsGoal);
  for (let i = 0; i < MAX_RUN_STEPS; i++) {
    const before = stateOf(generation);
    // Ohne Qualifikation: Er wird nicht angenommen, also von vorn (wie bei der Einberufung).
    if (before.step === 'service' && !qualified(before, serviceOf(service))) return { end: 'unqualified', generation };
    const next = runStep(generation, hexes, random, { service, npc: true });
    if (!next) {
      const state = stateOf(generation);
      if (state.step === 'dead') return { end: 'dead', generation };
      // Nur beim Namen in der eigenen Laufbahn ist der Lauf gefunden; sonst steht er irgendwo fest.
      if (state.step === 'name' && state.service?.id === service) return { end: 'name', generation };
      throw new DomainError('Der Lauf des NSC bleibt vor dem Namen stehen.');
    }
    generation = next;
    // Abgelehnt: Er würde eingezogen, also nicht in seiner Laufbahn; von vorn.
    if (stateOf(generation).step === 'draft') return { end: 'drafted', generation };
  }
  throw new DomainError('Der Lauf kommt beim Durchlaufen nicht zum Ende.');
}

/**
 * Der Lebenslauf eines NSC (siehe modell/begegnung.md, *Patron als NSC*, *Der Lauf eines NSC*): Läufe
 * in der vorgegebenen Laufbahn, bis einer zum Namen kommt. Verworfen wird der Lauf, wenn er dort
 * nicht genommen wird, wenn die Qualifikation fehlt oder wenn er stirbt (Hausregel; die
 * Qualifikation seit 2026-11-24e, sonst ist der Adlige als NSC unmöglich). Läuft für sich, ohne die
 * Erschaffung der Kampagne zu berühren. Wer sehen will, was verworfen wurde, nimmt `runOneCareer`.
 */
export function runCareerIn(hexes: Campaign['hexes'], service: string, random: Random, termsGoal?: number): Generation {
  for (let run = 0; run < MAX_NPC_RUNS; run++) {
    const { end, generation } = runOneCareer(hexes, service, random, termsGoal);
    if (end === 'name') return generation;
  }
  throw new DomainError('Der Lauf des Patron-NSC kommt nicht zum Ende.');
}
