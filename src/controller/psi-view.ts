import {
  branchBlocker,
  branchKnowledge,
  branchPossible,
  careerTerms,
  characterOf,
  fundsOf,
  isTrained,
  nextSearcher,
  openTraining,
  psiStrength,
  psiTalentIds,
  psiTalentOf,
  scholarshipFor,
  searchBlocker,
  searchDm,
  searchesOn,
  SEARCH_TARGET,
  sum,
  talentRollSucceeded,
  testCandidates,
  testIsFree,
  trainingCandidates,
  trainingCost,
  trainingOf,
  TEST_FEE,
  worldById,
  type Campaign,
  type CharacterId,
  type PsiTalentId,
} from '../model';

/** Was die Oberfläche gerade mit der Psionik macht (2026-12-10b): wen der Kurzdialog fragt, welches Training offen ist. */
export interface PsiState {
  readonly choose?: 'test' | 'training';
  readonly training?: CharacterId;
  readonly error?: string;
}

/** Ein Talent im Trainingsdialog. */
export interface PsiTrainingTalent {
  readonly id: PsiTalentId;
  readonly name: string;
  readonly target: number;
  /** Schon gewürfelt: gewonnen oder nicht, mit den Würfen „4 + 3 − 1 = 6“. */
  readonly done: { readonly won: boolean; readonly thrown: string } | undefined;
}

/** Der Trainingsdialog (Ansicht 3 des Konzepts): vor der Buchung mit dem Preis, danach Schritt für Schritt. */
export interface PsiTrainingView {
  readonly id: CharacterId;
  readonly name: string;
  readonly strength: number;
  /** Gebucht: Die Zeit ist vergangen, die Würfe laufen. */
  readonly booked: boolean;
  /** „Trainieren · Cr 100.000“ bzw. „Stipendium · Cr 41.800“ */
  readonly bookLabel: string;
  /** Warum sich das Training nicht buchen lässt. */
  readonly bookBlocker: string | undefined;
  readonly talents: readonly PsiTrainingTalent[];
  /** Der DM des nächsten Wurfs: −1 beim ersten … −6 beim sechsten. */
  readonly nextDm: number;
  readonly finished: boolean;
  /** Nach dem letzten Wurf: die gewonnenen Talente mit Anfangsstufe. */
  readonly won: readonly string[];
  readonly error: string | undefined;
}

export interface PsiChoice {
  readonly id: CharacterId;
  readonly name: string;
  /** „PSR 9“ bzw. „4 Terms“ oder „ohne Lebenslauf“. */
  readonly detail: string;
  /** Ohne Lebenslauf fragt der Dialog nach dem Alter (⚑). */
  readonly needsAge: boolean;
}

export interface PsiView {
  /** „PI suchen“ an der Weltkarte des Aufenthaltsorts; fehlt, wo es den Knopf nicht gibt. */
  /** PI suchen an der Weltkarte: wer sucht und was er braucht, sonst warum nicht; `known`, wenn die Zeile zur Zweigstelle den Grund schon nennt. */
  readonly search: { readonly searcher: string; readonly need: string; readonly blocker: string | undefined; readonly known: boolean } | undefined;
  /** Was man über die Zweigstelle der offenen Welt weiß, als Zeile; ohne Wissen keine. */
  readonly facility: string | undefined;
  /** Das Feld der Zweigstelle der offenen Welt, für das blaue Zeichen auf dem Globus. */
  readonly branchCell: number | undefined;
  /** Das angetippte Feld ist die Zweigstelle: Prüfen und Training mit Grund, wenn es nicht geht. */
  readonly field: { readonly testBlocker: string | undefined; readonly trainingBlocker: string | undefined } | undefined;
  /** Der Kurzdialog: wen es betrifft. */
  readonly choose: { readonly kind: 'test' | 'training'; readonly title: string; readonly note: string; readonly choices: readonly PsiChoice[]; readonly error: string | undefined } | undefined;
  readonly training: PsiTrainingView | undefined;
}

const firstName = (name: string) => name.split(' ')[0] ?? name;
const signed = (x: number) => (x === 0 ? '' : x > 0 ? ` + ${x}` : ` − ${-x}`);
const credits = (n: number) => `Cr ${n.toLocaleString('de-DE')}`;

export function psiView(campaign: Campaign, world: string | undefined, picked: number | undefined, state: PsiState | undefined): PsiView {
  const here = campaign.location?.world;
  const open = world === undefined ? undefined : worldById(campaign.hexes, world);
  let search: PsiView['search'];
  // Der Knopf steht an jeder Weltkarte (Owner, 11. Dezember 2026: „Der Knopf sollte nicht verschwinden“);
  // was nicht geht, ist ausgegraut mit Grund. Wer sucht, steht nur da, wo gesucht werden kann.
  if (world !== undefined && open) {
    const blocker = searchBlocker(campaign, world);
    const searcher = world === here && branchPossible(open) && branchKnowledge(campaign, world) === undefined ? nextSearcher(campaign, world) : undefined;
    const dm = searcher ? searchDm(searcher) : 0;
    search = { searcher: searcher ? firstName(searcher.name) : '', need: searcher ? `${SEARCH_TARGET}+ · DM ${dm >= 0 ? '+' : '−'}${Math.abs(dm)}` : '', blocker, known: branchKnowledge(campaign, world) !== undefined };
  }
  let facility: string | undefined;
  if (world !== undefined) {
    const known = branchKnowledge(campaign, world);
    if (known === 'found') facility = 'Psionik-Institut (Zweigstelle)';
    else if (known === 'none') facility = 'Keine Zweigstelle des Psionik-Instituts';
    else {
      const failed = searchesOn(campaign, world).map((s) => firstName(characterOf(campaign, s.for).name));
      const next = nextSearcher(campaign, world);
      if (failed.length > 0) facility = `Institut nicht gefunden: ${failed.join(', ')}${next ? ` · als Nächstes sucht ${firstName(next.name)}` : ''}`;
    }
  }
  const branchCell = open?.branch;
  const atField = world !== undefined && branchCell !== undefined && picked === branchCell;
  const blocked = branchBlocker(campaign);
  const field = atField
    ? {
        testBlocker: blocked ?? (testCandidates(campaign).length === 0 ? 'Alle SC sind schon geprüft.' : undefined),
        trainingBlocker: blocked ?? (trainingCandidates(campaign).length === 0 ? 'Niemand ist geprüft und untrainiert.' : undefined),
      }
    : undefined;
  return { search, facility, branchCell, field, choose: chooseView(campaign, state), training: trainingView(campaign, state) };
}

function chooseView(campaign: Campaign, state: PsiState | undefined): PsiView['choose'] {
  if (state?.choose === 'test') {
    const free = testIsFree(campaign);
    return {
      kind: 'test',
      title: 'Wer lässt sich prüfen?',
      note: free ? `Freie Prüfung: 10+ (die Kasse hat weniger als ${credits(TEST_FEE)}) · zwei Wochen` : `${credits(TEST_FEE)} aus der Gruppenkasse · zwei Wochen · PSR = 2W6 − Terms`,
      choices: testCandidates(campaign).map((c) => {
        const terms = careerTerms(c);
        return { id: c.id, name: c.name, detail: terms === undefined ? 'ohne Lebenslauf: Alter angeben' : `${terms} ${terms === 1 ? 'Term' : 'Terms'}`, needsAge: terms === undefined };
      }),
      error: state.error,
    };
  }
  if (state?.choose === 'training') {
    return {
      kind: 'training',
      title: 'Wer trainiert?',
      note: 'Cr 100.000 oder Stipendium (PSR 9+) · vier Monate',
      choices: trainingCandidates(campaign).map((c) => ({ id: c.id, name: c.name, detail: `PSR ${c.psionics!.rating}`, needsAge: false })),
      error: state.error,
    };
  }
  return undefined;
}

function trainingView(campaign: Campaign, state: PsiState | undefined): PsiTrainingView | undefined {
  if (state?.training === undefined) return undefined;
  const c = characterOf(campaign, state.training);
  const found = trainingOf(campaign, c.id);
  const booked = found !== undefined;
  const rolls = found?.entry.rolls ?? [];
  const cost = trainingCost(campaign, c);
  const scholarship = scholarshipFor(campaign, c);
  return {
    id: c.id,
    name: c.name,
    strength: psiStrength(c) ?? 0,
    booked,
    bookLabel: `${scholarship ? 'Stipendium' : 'Trainieren'} · ${credits(cost)}`,
    bookBlocker: booked ? undefined : (branchBlocker(campaign) ?? (fundsOf(campaign) < cost ? `Das Training kostet ${credits(cost)}; so viel ist nicht in der Gruppenkasse.` : undefined)),
    talents: psiTalentIds.map((id) => {
      const t = psiTalentOf(id);
      const r = rolls.find((x) => x.talent === id);
      return { id, name: t.name, target: t.training, done: r && { won: talentRollSucceeded(r), thrown: `${r.dice[0]} + ${r.dice[1]}${signed(r.dm)} = ${sum(r.dice) + r.dm}` } };
    }),
    nextDm: -(rolls.length + 1),
    finished: booked && openTraining(campaign, c.id) === undefined,
    won: isTrained(c) ? (c.psionics?.talents ?? []).filter((t) => rolls.some((r) => r.talent === t.talent && talentRollSucceeded(r))).map((t) => `${psiTalentOf(t.talent).name} ${psiTalentOf(t.talent).start}`) : [],
    error: state.error,
  };
}
