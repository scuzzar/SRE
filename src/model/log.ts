import type { Place } from './place';
import type { CharacterId } from './campaign';
import { DomainError } from './errors';
import type { MapIcon, Scatter } from './card-roll';
import type { HitZone } from './space-combat';
import type { Clock, Random } from './ports';
import { slotOfEntry, type ArmorClass, type PsiRange, type PsiTalentId, type Range, type Slot } from './reference';
import { roll2d6, sum, type Characteristic, type Dice } from './rules';

/**
 * Der Log verweist, er kopiert nicht. Ein Eintrag hält nur fest, was allein ihm gehört: Frage,
 * Text einer Notiz oder Deutung, Zeitpunkt und Würfel, bei der Antwort des Orakels dazu die Chance, bei Probe und Angriff DM und Zielwert.
 * Einträge werden nur angehängt, nie geändert; löschen lässt sich ein Eintrag nur ganz.
 */
export type LogEntry = DiceRoll | CardPick | TaskResult | AttackResult | DamageRoll | Recovery | PatronRoll | RumorRoll | EventResult | SaveRoll | Butchering | TimePassed | MonthEnd | CheckRoll | Journey | SystemJourney | Skimming | SpaceBattle | SpaceAttack | OrdnanceLaunch | MissileStrike | DamageControl | ShipRepair | SpaceBattleEnd | TripDay | GoodsRoll | PriceRoll | EncounterStart | EncounterEnd | Arrival | PsiBranchSearch | PsiTest | PsiTraining | PsiPractice | PsiUse | Note;

/** Ein Ergebnis: was Orakel, Würfel oder Karte liefern. Nur ein Ergebnis lässt sich deuten. */
export type LogResult = Exclude<LogEntry, Note>;

interface LogEntryBase {
  /** Zeitpunkt als ISO-8601-Zeitstempel. */
  readonly at: string;
  /** Der Spieltag, an dem der Eintrag entstand (siehe `time.ts`); fehlt bei Einträgen von vor der Spielzeit. */
  readonly day?: number;
  /** Wo es geschah (2026-11-14j); bekommt beim Anlegen den Aufenthaltsort der Gruppe, falls es einen gibt. */
  readonly place?: Place;
}

/**
 * Die Gruppe lässt Tage vergehen oder beendet die Woche. `day` ist der Tag, an dem die Zeit zu
 * vergehen beginnt; danach ist die Kampagne `days` Tage weiter.
 */
export interface TimePassed extends LogEntryBase {
  readonly kind: 'time';
  readonly days: number;
  readonly week: boolean;
}

/**
 * Die Monatsabrechnung (2026-11-17b): Sie verweist auf die Buchungen mit laufenden Kosten seit der
 * letzten Abrechnung (`costs`), im Code auf die Stellen `costsFrom` bis ausschließlich `costsTo` in
 * den Buchungen; gezählt werden davon die laufenden Kosten (`isRunningCost`). `day` ist das
 * Monatsende, also der erste Tag des neuen Monats. Buchungen werden nie gelöscht, die Stellen bleiben.
 */
export interface MonthEnd extends LogEntryBase {
  readonly kind: 'monthEnd';
  readonly costsFrom: number;
  readonly costsTo: number;
}

/**
 * Ein Reisetag einer Fahrt (siehe `trip.ts`): die gefahrenen Stunden, die Miete des Tages und ob
 * die Gruppe angekommen ist. `day` ist der Tag, an dem gefahren wird; danach ist die Kampagne einen
 * Tag weiter. Der Ort ist das erreichte Feld.
 */
export interface TripDay extends LogEntryBase {
  readonly kind: 'tripDay';
  readonly hours: number;
  readonly rent: number;
  /** Der Fahrpreis des Tages im Linienverkehr; fehlt bei Reisetagen von vor dem Linienflug (dann 0). */
  readonly fare?: number;
  readonly arrived: boolean;
}

/** Die Arten der Tests: Zufallsbegegnung, Tiere, Patron, Gerücht, Polizei. `check` ist im Modell `kind`. */
export const checkKinds = ['random', 'animal', 'patron', 'rumor', 'legal'] as const;
export type CheckKind = (typeof checkKinds)[number];

/**
 * Ein gewürfelter Test einer Begegnungsart (Encounter Checklist, SE Charts S. 20). Bei der Polizei
 * dazu die Reaktion des Polizisten, wenn die Gruppe den Test nicht schafft.
 */
export interface CheckRoll extends LogEntryBase {
  readonly kind: 'check';
  readonly check: CheckKind;
  readonly dice: readonly number[];
  readonly target: number;
  readonly reactionDice?: Dice;
  readonly reactionDm?: number;
}

/** Ein Charakter auf der Reise mit seiner Passage (Verweis auf den Gegenstand). */
export interface Passenger {
  readonly for: CharacterId;
  readonly passage: string;
}

/** Ein Low-Passagier: SC (`for`) oder NSC (ohne), mit Wurf zum Aufwachen, DM und Tipp der Lotterie. */
export interface LowBerth {
  readonly for?: CharacterId;
  readonly revive: Dice;
  readonly dm: number;
  readonly guess: number;
}

/**
 * Eine Reise von `from` nach `to` (Felder wie 0304), am Abflugtag. `lot` ist bei
 * Gleichstand in der Lotterie die Stelle der Koje, die das Los gewann.
 * Mit eigenem Schiff (2026-11-16d): `ship` verweist auf das Schiff der Reise, `jump` ist der
 * Sprungwurf (2W6, Fehlsprung bei 13+); ohne Passagiere, Kojen und Lotterie.
 */
export interface Journey extends LogEntryBase {
  readonly kind: 'journey';
  readonly from: string;
  readonly to: string;
  readonly days: number;
  readonly passengers: readonly Passenger[];
  readonly berths: readonly LowBerth[];
  readonly npcDie?: number;
  readonly lot?: number;
  readonly ship?: string;
  readonly jump?: Dice;
  /** Mit `jump`: der DM, mit dem der Sprungwurf zählte (+1 mit unraffiniertem Treibstoff, SR 28; 2026-11-21f). Fehlt in Ständen von vorher: 0. */
  readonly jumpDm?: number;
  /** Der Begegnungswurf beim Start bzw. bei der Ankunft (2W6, SE 13), wenn kein Schiff kam (2026-11-22b). */
  readonly departureRoll?: Dice;
  readonly arrivalRoll?: Dice;
  /** Mit eigenem Schiff (2026-11-27c): zahlende Fahrgäste je Klasse an Bord während des Sprungs; fehlen: 0. */
  readonly high?: number;
  readonly middle?: number;
  readonly low?: number;
  /** Der Postvertrag wurde für diesen Sprung bezahlt (2026-11-27); gespeichert nur, wenn wahr. */
  readonly mail?: boolean;
}

/**
 * Ein Warenwurf (2026-11-27, `GoodsRoll`): an der Welt `world` (im Domänenmodell der Pfeil `at`),
 * vom Charakter `by`; zwei W6 nacheinander mit DM auf den ersten (`dm`, nach der Bevölkerung),
 * daraus die Ware. Die Würfel der Menge (`quantityDice`) würfelt die App gleich mit, gezeigt werden
 * sie erst, wenn der Spieler die Ware antippt (wie beim Kälteschlaf: gewürfelt früher, bekannt später).
 */
export interface GoodsRoll extends LogEntryBase {
  readonly kind: 'goodsRoll';
  readonly world: string;
  readonly by: CharacterId;
  readonly dice: Dice;
  readonly dm: number;
  readonly quantityDice: readonly number[];
}

/**
 * Ein Preiswurf (2026-11-27, `PriceRoll`): Kauf (`sale` = false, `offer`: Stelle des Warenwurfs im
 * Log) oder Verkauf (`sale` = true, `lot`: Id der Ladung) an der Welt `world`, 2W6 mit den DMs, die
 * damals galten: Handelscodes, Fertigkeit des Helfers (beim Kauf abgezogen), Makler.
 */
export interface PriceRoll extends LogEntryBase {
  readonly kind: 'priceRoll';
  readonly world: string;
  readonly sale: boolean;
  readonly dice: Dice;
  readonly tradeDm: number;
  readonly skillDm: number;
  readonly brokerDm: number;
  readonly offer?: number;
  readonly lot?: string;
  readonly helper?: CharacterId;
  /** Die Ware (Wurf 11–66), damit der Eintrag allein lesbar bleibt. */
  readonly good: number;
}

/**
 * Treibstoff geschöpft (2026-11-21f): Das Schiff tauchte im Systemflug langsam in den Gasriesen
 * `giant` ein (im Domänenmodell der Pfeil `at`; `at` ist hier der Zeitstempel) und füllte den Tank
 * mit `tons` Tonnen unraffiniertem Treibstoff.
 */
export interface Skimming extends LogEntryBase {
  readonly kind: 'skimming';
  readonly giant: string;
  readonly ship: string;
  readonly tons: number;
}

/**
 * Ein fremdes Schiff taucht im Systemflug auf (2026-11-21h): Entwurf, Name und Absicht; gewürfelt mit
 * `encounter` (2W6, SE 13), `reaction` (2W6, SE 21) und `attack` (der weitere Wurf bei Reaktion 3 oder 4);
 * von Hand gewählt ohne Würfe.
 */
export interface SpaceBattle extends LogEntryBase {
  readonly kind: 'spaceBattle';
  readonly foe: string;
  readonly design: string;
  readonly intent: 'attack' | 'flee' | 'ignore';
  readonly encounter?: Dice;
  readonly reaction?: Dice;
  readonly attack?: Dice;
  /** Gewürfelt beim Start von der Welt oder bei der Ankunft (2026-11-22b); fehlt beim Knopf „Schiffsbegegnung“. */
  readonly occasion?: 'departure' | 'arrival';
  /** Beim Start: das Ziel der unterbrochenen Reise, das Feld des Sprungs oder die Welt der Reise im System (2026-11-22b). */
  readonly jumpTo?: string;
  readonly travelTo?: string;
}

/** Ein Laserschuss im Raumkampf (2026-11-21h): wer auf wen, aus welchem Turret mit welcher Waffe, 2W6 + DM ≥ 8, und die Trefferzonen. */
export interface SpaceAttack extends LogEntryBase {
  readonly kind: 'spaceAttack';
  readonly round: number;
  readonly attacker: string;
  readonly target: string;
  readonly turret: number;
  readonly weapon: string;
  readonly dice: Dice;
  readonly dm: number;
  /** Woraus der DM kam (2026-11-21i): Entfernung in Raumbändern und Computer-Treffer des Schützen; fehlt in Einträgen von vorher. */
  readonly bands?: number;
  readonly computerHits?: number;
  /** Ein Small Craft ohne Computer schoss mit DM −1 (SE 13, 2026-11-22); fehlt heißt nein. */
  readonly noComputer?: boolean;
  /** Die DM der Programme in der CPU (2026-11-23, Domänenmodell 2026-11-22d): Predict und Gunner beim Schützen, Ausweichen beim Ziel. */
  readonly predict?: number;
  readonly gunnery?: number;
  readonly evade?: number;
  /** Der Schuss war ein Rückfeuer (2026-11-23); fehlt heißt nein. */
  readonly returnFire?: boolean;
  /** Raumbänder Sand im Weg des Schusses, je −3 (SE 12, 2026-11-30); fehlt heißt keine. */
  readonly sand?: number;
  /** Ein Schuss auf eine Rakete mit dem Programm Anti-Missile (SR 40, 2026-11-30); trifft er, ist sie zerstört. Fehlt heißt nein. */
  readonly antiMissile?: boolean;
  readonly hits: readonly HitZone[];
}

/**
 * Ein Start im Raumkampf (Domänenmodell 2026-11-30, `OrdnanceLaunch`): Hardpoint `turret` der Einheit
 * `unit` startet `count` Raketen auf `target` oder stößt `count` Sandladungen aus. Die Art heißt hier
 * `ordnance`, weil `kind` die Art des Logeintrags ist (im Modell: `kind: UnitKind`).
 */
export interface OrdnanceLaunch extends LogEntryBase {
  readonly kind: 'ordnanceLaunch';
  readonly round: number;
  readonly unit: string;
  readonly turret: number;
  readonly ordnance: 'missile' | 'sand';
  readonly count: number;
  readonly target?: string;
}

/**
 * Eine abfangende Rakete am Ende der Feuerphase (Domänenmodell 2026-11-30, `MissileStrike`): von
 * `attacker` auf `target`, nächste Annäherung `distance` km bei `speed` km/s. ECM (2W6, 7+) und
 * Sand (je 2W6, 12+) können sie aufhalten (`/stopped`); sonst 1W (`dice`) Treffer, bei Kontakt
 * (unter 100 km) doppelt, je volle 30 km/s einer mehr (`/hitCount`), mit ihren Trefferzonen.
 */
export interface MissileStrike extends LogEntryBase {
  readonly kind: 'missileStrike';
  readonly round: number;
  readonly attacker: string;
  readonly target: string;
  readonly distance: number;
  readonly speed: number;
  readonly ecm?: Dice;
  readonly sand?: readonly Dice[];
  readonly dice?: number;
  /** Die Raumrunde des Starts (2026-11-30c): Kontakt gibt es nur in der Bewegung direkt danach. */
  readonly launchedRound?: number;
  readonly hits: readonly HitZone[];
}

/**
 * Schadenskontrolle (SR 42, Domänenmodell 2026-11-22d): Der Engineer (`by`) einer Einheit (`unit`,
 * ihr Name wie bei `SpaceAttack`) versucht in Raumrunde `round`, einen Treffer der Zone `zone` zu
 * flicken: 2W6 + `dm` (Engineering), 9+ gelingt (`/success`). Ein fremdes Schiff hat keinen `by`.
 */
export interface DamageControl extends LogEntryBase {
  readonly kind: 'damageControl';
  readonly round: number;
  readonly unit: string;
  readonly dice: Dice;
  readonly dm: number;
  readonly zone: HitZone;
  readonly by?: CharacterId;
}

/**
 * Ein Reparaturversuch außerhalb des Kampfs (Domänenmodell 2026-11-27d): Charakter `by` an einem
 * Treffer der Zone `zone` von Schiff `ship`, 2W6 + Engineering (`dm`). `yard`: in der Werft (8+, ganz
 * repariert), sonst unterwegs (10+, geflickt).
 */
export interface ShipRepair extends LogEntryBase {
  readonly kind: 'shipRepair';
  readonly ship: string;
  readonly by: CharacterId;
  readonly dice: Dice;
  readonly dm: number;
  readonly zone: HitZone;
  readonly yard: boolean;
}

/** Der Beginn einer Begegnung (2026-11-29): verweist auf sie; Name, Art und Reaktion stehen dort. */
export interface EncounterStart extends LogEntryBase {
  readonly kind: 'encounterStart';
  readonly encounter: string;
}

/**
 * Das Ende einer Begegnung (2026-11-29) mit dem Ausgang, festgehalten beim Beenden: wer als Letzter
 * steht (`winner`, fehlt ohne Sieger) und welche SC tot (`dead`) und bewusstlos (`down`) sind.
 */
export interface EncounterEnd extends LogEntryBase {
  readonly kind: 'encounterEnd';
  readonly encounter: string;
  readonly winner?: 'pcs' | 'npcs';
  readonly dead: readonly CharacterId[];
  readonly down: readonly CharacterId[];
}

/** Die Ankunft einer Reise (2026-11-29b): verweist auf ihren Abflug, die Stelle des `Journey` bzw. `SystemJourney` im Log. */
export interface Arrival extends LogEntryBase {
  readonly kind: 'arrival';
  readonly of: number;
}

/** Das Ende eines Raumkampfs (2026-11-21h). */
export interface SpaceBattleEnd extends LogEntryBase {
  readonly kind: 'spaceBattleEnd';
  readonly foe: string;
  readonly outcome: 'destroyed' | 'disabled' | 'escaped' | 'broken' | 'lost' | 'departed';
}

/**
 * Die Reise im System (2026-11-20d): von Welt zu Welt desselben Systems, mit Ticket (ohne `ship`)
 * oder mit dem eigenen Schiff. `hours` ist die Flugzeit nach T = 2·√(D/A); `day` der Abflugtag,
 * danach ist die Kampagne `/days` Tage weiter (Stunden ÷ 24, aufgerundet, mindestens 1).
 */
export interface SystemJourney extends LogEntryBase {
  readonly kind: 'systemJourney';
  readonly from: string;
  readonly to: string;
  readonly hours: number;
  readonly travellers: readonly string[];
  readonly ship?: string;
  /** Der Begegnungswurf beim Start bzw. bei der Ankunft (2W6, SE 13), wenn kein Schiff kam (2026-11-22b). */
  readonly departureRoll?: Dice;
  readonly arrivalRoll?: Dice;
}

/**
 * Eine Orakelantwort von vor 2026-11-14d, als sie ein eigener Logeintrag war. Gibt es nur noch beim
 * Laden alter Spielstände und Dateien; `upgradeOracle` macht eine Kartenauswahl daraus.
 */
export interface LegacyOracleAnswer extends LogEntryBase {
  readonly kind: 'oracle';
  readonly question?: string;
  readonly roll: number;
  readonly chance: number;
  readonly odds: string;
}

/** Die sechs Antworten des Orakels: Ja!, Ja, Ja?, Nein?, Nein, Nein!. */
export type Answer = 'yesStrong' | 'yes' | 'yesWeak' | 'noWeak' | 'no' | 'noStrong';

export interface DiceRoll extends LogEntryBase {
  readonly kind: 'dice';
  readonly dice: Dice;
}

export interface CardPick extends LogEntryBase {
  readonly kind: 'card';
  readonly question?: Writing;
  /** Die Werte der ausgewählten Wurffelder; nicht ausgewählte fehlen. */
  readonly bell?: number;
  readonly scatter?: Scatter;
  readonly map?: MapIcon;
  /**
   * Die Antwort des Orakels, falls auf der Karte eine Stufe gewählt war: der Wurf 1–100 der Karte,
   * der Verweis auf die Stufe und ihre Chance zum Zeitpunkt des Wurfs. Alle drei oder keins.
   */
  readonly oracle?: number;
  readonly odds?: string;
  readonly chance?: number;
  /** Der Wurf 1–100 auf den Ereignisfokus, nur bei einem Zufallsereignis mit gewählter Stufe. */
  readonly eventFocus?: number;
  /** Der Handlungsfaden: die Mission, die die Karte bei einem Fadenfokus ausgelost hat (2026-11-18). */
  readonly thread?: string;
  /** In der Reihenfolge der Karte. Zusammen mit Wurffeldern und Antwort mindestens eins. */
  readonly items: readonly PickedItem[];
}

export interface PickedItem {
  /** Verweis auf die übernommenen Einträge eines Feldes: einer, beim Paar beide in der Reihenfolge der Spalten. */
  readonly picked: readonly string[];
}

export interface TaskResult extends LogEntryBase {
  readonly kind: 'task';
  readonly for: CharacterId;
  /** Die Fertigkeit, deren Stufe der Charakter genutzt hat; keine heißt „ohne Fertigkeit“. */
  readonly uses?: string;
  readonly counts: readonly Characteristic[];
  /** Verweis auf die Stufe. */
  readonly odds: string;
  readonly dice: Dice;
  readonly dm: number;
  readonly target: number;
}

/**
 * Psionik (2026-12-10b): ein SC sucht die Zweigstelle des Psionic Institute auf einer Welt (`on`,
 * Hexfeld bzw. Id der Welt). `branchDice`: der verdeckte Wurf, ob es dort eine gibt, nur beim ersten
 * Suchen auf der Welt; `branch`: ob die Welt zu diesem Zeitpunkt eine hatte. Gelungen ist der Wurf
 * mit `dice` + `dm` ≥ `target`.
 */
export interface PsiBranchSearch extends LogEntryBase {
  readonly kind: 'psiSearch';
  readonly for: CharacterId;
  readonly on: string;
  readonly branchDice?: Dice;
  readonly branch: boolean;
  readonly dice: Dice;
  readonly dm: number;
  readonly target: number;
}

/**
 * Die Prüfung (2026-12-10b): frei mit `freeDice` (10+) oder bezahlt mit `fee` (die Stelle der
 * Buchung in der Gruppenkasse). `dice` fehlt, wenn die freie Prüfung misslang; sonst ist die PSR
 * `dice` + `dm`, mindestens 0; `dm` ist −Terms.
 */
export interface PsiTest extends LogEntryBase {
  readonly kind: 'psiTest';
  readonly for: CharacterId;
  readonly freeDice?: Dice;
  readonly dice?: Dice;
  readonly dm: number;
  readonly fee?: number;
}

/** Ein Talentwurf in Training oder Erfahrung: gelungen mit `dice` + `dm` ≥ `target`. */
export interface PsiTalentRoll {
  readonly talent: PsiTalentId;
  readonly dice: Dice;
  readonly dm: number;
  readonly target: number;
}

/**
 * Das Training (2026-12-10b): bezahlt oder mit Stipendium, `fee` ist die Stelle der Buchung. Die
 * Talentwürfe kommen Schritt für Schritt dazu, in der gewürfelten Reihenfolge; mit weniger als
 * sechs ist es offen.
 */
export interface PsiTraining extends LogEntryBase {
  readonly kind: 'psiTraining';
  readonly for: CharacterId;
  readonly scholarship: boolean;
  readonly fee?: number;
  readonly rolls: readonly PsiTalentRoll[];
}

/** Die Erfahrung eines Monatsendes (2026-12-10b): je Talent, das noch steigen kann, ein Wurf. */
export interface PsiPractice extends LogEntryBase {
  readonly kind: 'psiPractice';
  readonly for: CharacterId;
  readonly rolls: readonly PsiTalentRoll[];
}

/**
 * Ein Einsatz (2026-12-10b): eine Tätigkeit (`ability`, fehlt bei Special) eines Charakters, mit den
 * festgehaltenen Kosten. `range` nur bei Tätigkeiten mit Reichweite, `points` nur bei solchen, die je
 * Punkt kosten, `throw` bei Telekinesis mit Wurfkraft. Würfe nur bei Assault gegen Abgeschirmte und
 * fürs Stolpern der Teleportation (gelungen heißt dort: gestolpert).
 */
export interface PsiUse extends LogEntryBase {
  readonly kind: 'psiUse';
  readonly for?: CharacterId;
  readonly ability?: string;
  readonly range?: PsiRange;
  readonly points?: number;
  readonly throw?: boolean;
  readonly cost: number;
  readonly dice?: Dice;
  readonly dm?: number;
  readonly target?: number;
  readonly against?: CharacterId;
  readonly minds?: number;
}

/**
 * Ein gewürfelter Angriff: Treffer oder nicht. Rüstung und Reichweite sind die des Ziels. Der
 * Angreifer (`for`) und das Ziel, wenn es eines gibt (`against`), sind Charaktere: SC oder NSC einer
 * Begegnung. `target` ist der Zielwert.
 */
export interface AttackResult extends LogEntryBase {
  readonly kind: 'attack';
  readonly for: CharacterId;
  readonly against?: CharacterId;
  /** Verweis auf die Waffe. */
  readonly with: string;
  /** Die Fertigkeit der Waffe, wenn der Charakter eine Stufe darin hat; sonst zählte Stufe 0. */
  readonly uses?: string;
  readonly armor: ArmorClass;
  readonly range: Range;
  readonly dice: Dice;
  readonly dm: number;
  readonly target: number;
  /**
   * Garbe: Die weiteren Würfe eines Feuerstoßes oder Schrotschusses verweisen auf den ersten. Im
   * Code die Stelle des ersten Wurfs im Log; sie liegt immer davor.
   */
  readonly volley?: number;
  /** Bei Schlägen und Hieben: wie der Schlag zählt (SR 22). Fehlt bei Schüssen und bei Angriffen von vorher. */
  readonly strike?: Strike;
}

/** Wie ein Schlag oder Hieb zählt: mit Überraschung, Combat (kostet END), geschwächt oder Special (gegen Wehrlose). */
export const strikes = ['surprise', 'combat', 'weakened', 'special'] as const;
export type Strike = (typeof strikes)[number];

/**
 * Der Schadenswurf zu einem Treffer: so viele W6, wie die Waffe `wounds` hat. `of` ist im Code die
 * Stelle des Treffers im Log; sie liegt immer davor.
 */
export interface DamageRoll extends LogEntryBase {
  readonly kind: 'damage';
  /** Die Stelle des Treffers; fehlt bei Schaden aus einem Ereignis, dann gilt `after`. */
  readonly of?: number;
  /** Die Stelle des misslungenen Rettungswurfs, nach dem der Schaden eines Ereignisses kommt. */
  readonly after?: number;
  /** Die Schadenswürfel; leer, wenn ein Tier traf: dann gilt `fixed`. */
  readonly dice: readonly number[];
  /** Der feste Schaden eines Tiers je Treffer (SR 48); er geht als ein Block auf ein Attribut. */
  readonly fixed?: number;
  /**
   * Bei einem Treffer mit Ziel: je Block das Attribut (SR 21). Ein Würfel ist ein Block; bringt er sein
   * Attribut auf 0, wird der Rest ein weiterer Block. Vor dem Überlauf: je Würfel das Attribut.
   */
  readonly to?: readonly PhysicalCharacteristic[];
  /** Je Block die Punkte, so lang wie `to`; fehlt bei Schadenswürfen von vor dem Überlauf. */
  readonly points?: readonly number[];
  /** Fiel das Ziel mit Überraschung lautlos: der Wurf, ob ein Kamerad es sieht und Alarm gibt (9+, SR 20). */
  readonly alarmDice?: readonly [number, number];
  /** Die Stelle des gelungenen Assault (2026-12-10b): zwei Würfel und `fixed` 6; das Ziel ist bewusstlos. */
  readonly assault?: number;
}

/** Aufwachen, Behandlung, Ruhe (S. 7). */
export const recoveryKinds = ['wake', 'treatment', 'rest'] as const;
export type RecoveryKind = (typeof recoveryKinds)[number];

/**
 * Eine Heilung: nimmt Wunden eines Charakters (`for`, SC oder NSC einer Begegnung) zurück. Bei der
 * Behandlung der Behandelnde (`by`), bei einer schweren Wunde die 5W6 Tage (`dice`). `how` ist im
 * Modell `kind`.
 */
export interface Recovery extends LogEntryBase {
  readonly kind: 'recovery';
  readonly how: RecoveryKind;
  readonly for: CharacterId;
  readonly by?: CharacterId;
  readonly dice?: readonly number[];
}

/**
 * Ein Wurf auf eine Patron-Liste (SE, Charts S. 20): zwei Würfel nacheinander, jeder mit seinem DM,
 * die DMs beim Würfeln festgehalten. `list` ist im Code der Verweis `of` auf die Liste; die Zeile
 * folgt aus Würfeln und DMs (siehe `patronOfRoll`).
 */
export interface PatronRoll extends LogEntryBase {
  readonly kind: 'patron';
  readonly list: 1 | 2;
  readonly dice: Dice;
  readonly dms: readonly [number, number];
}

/** Ein Wurf auf die Rumors Matrix (SE, Charts S. 21): zwei Würfel nacheinander, ohne DMs; das Gerücht folgt allein aus ihnen. */
export interface RumorRoll extends LogEntryBase {
  readonly kind: 'rumor';
  readonly dice: Dice;
}

/**
 * Ein Tierwurf, der auf ein Ereignis fiel (SR 49–50). Im Code ist der Verweis auf die Zeile Welt
 * (`in`), Gelände und die Summe der Würfel.
 */
export interface EventResult extends LogEntryBase {
  readonly kind: 'event';
  readonly in: string;
  readonly terrain: string;
  readonly tableDice: Dice;
}

/**
 * Der Rettungswurf eines SC gegen ein Ereignis (SR 49): 2W6 gegen den Zielwert von damals, bei
 * „8+“ mindestens, bei einem Attribut höchstens so hoch. `of` ist die Stelle des Ereignis-Eintrags.
 */
export interface SaveRoll extends LogEntryBase {
  readonly kind: 'save';
  readonly for: CharacterId;
  readonly of: number;
  readonly dice: Dice;
  readonly target: number;
}

/**
 * Das Ausweiden eines Tiers (Hausregel nach SR 48): wer die Beute bekommt (`for`), welches Tier
 * (`of`), der Fleischwürfel, wenn die Art essbar ist, und die Stufen von damals in Steward/Medical
 * (Fleisch) und Klinge (Fell).
 */
export interface Butchering extends LogEntryBase {
  readonly kind: 'butchering';
  readonly of: CharacterId;
  readonly meatDie?: number;
  readonly meatSkill: number;
  readonly furSkill: number;
}

/** Wen ein Schaden trifft: das Ziel des Treffers bzw. wer den Rettungswurf nicht geschafft hat. */
export function damageVictim(log: readonly LogEntry[], roll: DamageRoll): CharacterId | undefined {
  if (roll.assault !== undefined) {
    const use = log[roll.assault];
    return use?.kind === 'psiUse' ? use.against : undefined;
  }
  if (roll.of !== undefined) {
    const hit = log[roll.of];
    return hit?.kind === 'attack' ? hit.against : undefined;
  }
  const save = roll.after === undefined ? undefined : log[roll.after];
  return save?.kind === 'save' ? save.for : undefined;
}

/** Die Rettungswürfe zum Ereignis an der Stelle `index`. */
export function savesOf(log: readonly LogEntry[], index: number): readonly number[] {
  return log.flatMap((entry, i) => (entry.kind === 'save' && entry.of === index ? [i] : []));
}

/** Die Schadenswürfe nach dem Rettungswurf an der Stelle `index`. */
export function damageAfterOf(log: readonly LogEntry[], index: number): readonly number[] {
  return log.flatMap((entry, i) => (entry.kind === 'damage' && entry.after === index ? [i] : []));
}

/** Die körperlichen Attribute, die Wunden nehmen (S. 7). */
export const physical = ['STR', 'DEX', 'END'] as const;
export type PhysicalCharacteristic = (typeof physical)[number];

/**
 * Eine Schreibspur mit dem Stift (2026-12-03): Punkte mit Druck in der Formatgröße der Fläche.
 * Jeder Strich liegt als Dreierefolge `x, y, druck` in `strokes` für sich; radierte Punkte fallen
 * heraus, der Rest bleibt in Reststücken stehen.
 */
export interface Ink {
  readonly width: number;
  readonly height: number;
  readonly strokes: readonly (readonly number[])[];
}

/**
 * Schriftliches: getippter Text oder Schreibspur, nie beides und nie leer. Kopf und Körper der
 * Notiz sind je ein Writing, so auch die Frage an die Karte.
 */
export interface Writing {
  readonly text?: string;
  readonly ink?: Ink;
}

/** Getippter Text als Schriftliches; Leerraum am Rand fällt weg, leer wird nichts. */
export function textWriting(value: string): Writing {
  const trimmed = value.trim();
  if (!trimmed) throw new DomainError('Leer geschrieben wird nicht.');
  return { text: trimmed };
}

/** Schreibspur als Schriftliches; eine leere Spur gibt es nicht. */
export function inkWriting(ink: Ink): Writing {
  if (ink.strokes.length === 0) throw new DomainError('Eine leere Schreibspur gibt es nicht.');
  return { ink };
}

/** Schriftliches hat Inhalt: getippten Text oder eine Schreibspur. */
export function hasWriting(value: Writing): boolean {
  return (value.text !== undefined && value.text.trim() !== '') || (value.ink !== undefined && value.ink.strokes.length > 0);
}
/** Zwei Schriftliches sind gleich, solange Text und Spur dieselben sind. */
export function sameWriting(a: Writing | undefined, b: Writing | undefined): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Eine Notiz, oder mit `interprets` eine Deutung. `interprets` ist im Code die Stelle des gedeuteten
 * Ergebnisses im Log; sie liegt immer vor der Deutung selbst. Der **Kopf** ist die Zeile im Log,
 * der **Körper** der Fließtext darunter – je getippt oder als Schreibspur (2026-12-03).
 */
export interface Note extends LogEntryBase {
  readonly kind: 'note';
  readonly head: Writing;
  readonly body?: Writing;
  readonly interprets?: number;
  /** Wann die Notiz zuletzt geändert wurde; fehlt, solange sie ist, wie sie geschrieben wurde. */
  readonly editedAt?: string;
}

export function isResult(entry: LogEntry): entry is LogResult {
  return entry.kind !== 'note';
}

/**
 * Schreibt eine Notiz, oder mit `interprets` eine Deutung zu dem Ergebnis an dieser Stelle des Logs.
 * Der Kopf hat immer Inhalt; ein Körper ist freiwillig, dann aber nicht leer.
 */
export function writeNote(log: readonly LogEntry[], head: Writing, clock: Clock, interprets?: number, body?: Writing): Note {
  const kurz = written(head, 'Eine Notiz braucht einen Kurztext.');
  const lang = body === undefined ? undefined : written(body, 'Ein Körper braucht Inhalt; eine kurze Notiz hat keinen.');
  const rest = lang === undefined ? {} : { body: lang };
  if (interprets === undefined) return { kind: 'note', at: clock.now(), head: kurz, ...rest };
  checkInterprets(log, interprets, log.length);
  return { kind: 'note', at: clock.now(), head: kurz, ...rest, interprets };
}

/** Schriftliches mit Inhalt; getippter Text ohne Randleerraum. */
function written(value: Writing, error: string): Writing {
  if (value.text !== undefined) {
    const trimmed = value.text.trim();
    if (!trimmed) throw new DomainError(error);
    return { text: trimmed };
  }
  if (!hasWriting(value)) throw new DomainError(error);
  return value;
}

/** Eine Deutung an der Stelle `at` verweist auf ein früheres Ergebnis. */
export function checkInterprets(log: readonly LogEntry[], interprets: number, at: number): void {
  const target = log[interprets];
  if (!Number.isInteger(interprets) || interprets < 0 || interprets >= at || !target) throw new DomainError('Eine Deutung verweist auf einen Eintrag, den es davor nicht gibt.');
  if (!isResult(target)) throw new DomainError('Deuten lässt sich nur ein Ergebnis, keine Notiz oder Deutung.');
}

/**
 * Ändert eine Notiz oder Deutung an der Stelle `index` – Kopf und, wo einer da ist oder sein soll,
 * der Körper: Zeitpunkt, Stelle und das gedeutete Ergebnis bleiben, `editedAt` ist jetzt. Der Kopf
 * hat immer Inhalt; ein leerer Körper fällt weg, zum Entfernen einer ganzen Notiz gibt es Löschen.
 */
export function editNoteWriting(log: readonly LogEntry[], index: number, head: Writing, body: Writing | undefined, clock: Clock): Note {
  const note = log[index];
  if (!note || note.kind !== 'note') throw new DomainError('Ändern lässt sich nur eine Notiz oder Deutung.');
  const kurz = written(head, 'Eine Notiz braucht einen Kurztext.');
  const lang = body === undefined ? undefined : written(body, 'Ein Körper braucht Inhalt; eine kurze Notiz hat keinen.');
  if (sameWriting(note.head, kurz) && sameWriting(note.body, lang)) return note;
  const rest = Object.fromEntries(Object.entries(note).filter(([key]) => key !== 'body' && key !== 'editedAt'));
  return { ...rest, head: kurz, ...(lang === undefined ? {} : { body: lang }), editedAt: clock.now() } as Note;
}

/** Die Stellen der Deutungen, die das Ergebnis an der Stelle `index` hat. */
export function interpretationsOf(log: readonly LogEntry[], index: number): number[] {
  return log.flatMap((entry, i) => (entry.kind === 'note' && entry.interprets === index ? [i] : []));
}

/** Eine Frage ist freiwillig; eine leere Frage gibt es nicht, auch keine leere Schreibspur. */
export function withQuestion<T extends object>(value: T, question: Writing | undefined): T & { question?: Writing } {
  return question !== undefined && hasWriting(question) ? { ...value, question } : value;
}

/**
 * Die Antwort aus einem Wurf 1–100 und einer Chance: Ja bis zur Chance. Ja! und Nein! nach der Fate
 * Chart von Mythic bei Chaosfaktor 5, also je ein Fünftel der Ja- bzw. Nein-Spanne am äußeren Rand;
 * Ja? und Nein? gespiegelt am inneren Rand (Hausregel). Allein aus Wurf und festgehaltener Chance,
 * nie aus dem heutigen Stand der Stufe.
 */
export function answerOf(roll: number, chance: number): Answer {
  const yes = Math.floor(chance / 5);
  const no = Math.floor((100 - chance) / 5);
  if (roll <= yes) return 'yesStrong';
  if (roll <= chance - yes) return 'yes';
  if (roll <= chance) return 'yesWeak';
  if (roll <= chance + no) return 'noWeak';
  if (roll <= 100 - no) return 'no';
  return 'noStrong';
}

/** Höchster Chaosfaktor, bis zu dem ein Pasch ein Zufallsereignis ist; die App führt ihn fest auf 5. */
export const CHAOS_FACTOR = 5;

/** `/randomEvent`: Der Orakelwurf ist ein Pasch bis zum Chaosfaktor (11, 22, 33, 44, 55), nach Mythic. */
export function isRandomEvent(roll: number): boolean {
  return roll % 11 === 0 && roll / 11 <= CHAOS_FACTOR;
}

/** Ob eine Antwort Ja ist (Ja!, Ja oder Ja?). */
export function isYesAnswer(answer: Answer): boolean {
  return answer === 'yesStrong' || answer === 'yes' || answer === 'yesWeak';
}

/** `/answer` einer Kartenauswahl; ohne gewählte Stufe keine. */
export function answerOfPick(pick: CardPick): Answer | undefined {
  return pick.oracle === undefined || pick.chance === undefined ? undefined : answerOf(pick.oracle, pick.chance);
}

/**
 * Macht aus einer Orakelantwort von vor 2026-11-14d eine Kartenauswahl ohne Felder: Frage, Wurf,
 * Stufe und Chance bleiben, ebenso die Stelle im Log und damit die Deutungen.
 */
export function upgradeOracle<T extends { readonly log: readonly LogEntry[] }>(campaign: T): T {
  const old = (entry: LogEntry): boolean => (entry as { readonly kind: string }).kind === 'oracle';
  if (!campaign.log.some(old)) return campaign;
  const log = campaign.log.map((entry): LogEntry => {
    if (!old(entry)) return entry;
    const { roll, question, ...rest } = entry as unknown as LegacyOracleAnswer;
    return withQuestion({ ...rest, kind: 'card', oracle: roll, items: [] } as CardPick, writingFromLegacy(question));
  });
  return { ...campaign, log };
}

/**
 * Schriftliches von vor dem Stift: stand als Text da, ist aber schon Schriftliches, wenn der Stand
 * teils umgestellt ist. Leerer Text wird keins, denn Schriftliches ist nie leer.
 */
function writingFromLegacy(value: string | Writing | undefined): Writing | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'string') return value.trim() === '' ? undefined : { text: value };
  if (value.text !== undefined) return { text: value.text };
  const ink = value.ink!;
  return { ink: { width: ink.width, height: ink.height, strokes: ink.strokes.map((points) => [...points]) } };
}

/**
 * Der eine Text einer Notiz von vor dem Stift (2026-12-03): die erste Zeile wird der Kurztext, der
 * Rest der Körper – zusammen gelesen sind sie wieder der alte Text. Ohne zweite Zeile bleibt alles
 * Kurztext, mit leerer erster Zeile ebenso, denn leer darf ein Kurztext nicht sein.
 */
export function legacyWritings(text: string): { head: Writing; body?: Writing } {
  const line = text.indexOf('\n');
  if (line < 0) return { head: { text } };
  const head = text.slice(0, line).replace(/\r$/, '');
  const body = text.slice(line + 1);
  if (head.trim() === '' || body.trim() === '') return { head: { text } };
  return { head: { text: head }, body: { text: body } };
}

/**
 * Macht Schriftliches von vor dem Stift (2026-12-03, Formatversion 1) zu Köpfen, Körpern und Fragen:
 * Eine Notiz hatte einen einzigen Text, eine Kartenfrage stand als Text da. Orakelantworten von vor
 * 2026-11-14d läßt diese Umstellung `upgradeOracle` – die macht aus ihrer Textfrage schon Schriftliches.
 */
export function upgradeWritings<T extends { readonly log: readonly LogEntry[] }>(campaign: T): T {
  const old = (entry: LogEntry): boolean => {
    const e = entry as unknown as { kind: string; text?: unknown; head?: unknown; question?: unknown };
    return (e.kind === 'note' && e.head === undefined && typeof e.text === 'string') || (e.kind === 'card' && typeof e.question === 'string');
  };
  if (!campaign.log.some(old)) return campaign;
  const log = campaign.log.map((entry): LogEntry => {
    const e = entry as unknown as { kind: string; text?: string; head?: unknown; question?: string };
    if (e.kind === 'note' && e.head === undefined && typeof e.text === 'string') {
      const { text, ...rest } = e;
      return { ...rest, ...legacyWritings(text) } as unknown as LogEntry;
    }
    if (e.kind === 'card' && typeof e.question === 'string') {
      const { question, ...rest } = e;
      const writing = writingFromLegacy(question);
      return (writing === undefined ? rest : { ...rest, question: writing }) as unknown as LogEntry;
    }
    return entry;
  });
  return { ...campaign, log };
}

export function rollDice(random: Random, clock: Clock): DiceRoll {
  return { kind: 'dice', at: clock.now(), dice: roll2d6(random) };
}

/** `/total` */
export function totalOf(roll: DiceRoll): number {
  return sum(roll.dice);
}

/** `/in`: Das Feld folgt aus den Einträgen; alle gehören zu Spalten desselben Feldes. */
export function slotOf(item: PickedItem): Slot {
  return slotOfEntry(item.picked[0]!);
}

/** `/success`: Würfel + DM ≥ Zielwert, allein aus dem, was der Eintrag festhält. */
export function isSuccess(result: TaskResult | AttackResult): boolean {
  return sum(result.dice) + result.dm >= result.target;
}

/** Die Würfel eines Schadens, wie sie verteilt werden: fester Schaden (Tier) zählt wie ein Würfel. */
export function damageDiceOf(roll: DamageRoll): readonly number[] {
  // Ein Tier hat nur den festen Schaden; beim Assault kommt er als dritter Block zu den Würfeln.
  return roll.fixed === undefined ? roll.dice : [...roll.dice, roll.fixed];
}

/** `/damage`: die Summe der Schadenswürfel, bei einem Tier der feste Schaden. */
export function damageOf(roll: DamageRoll): number {
  return roll.dice.reduce((total, d) => total + d, roll.fixed ?? 0);
}

/** Die Stellen der Schadenswürfe, die auf den Eintrag an der Stelle `index` verweisen; höchstens einer. */
export function damageRollsOf(log: readonly LogEntry[], index: number): number[] {
  return log.flatMap((entry, i) => (entry.kind === 'damage' && entry.of === index ? [i] : []));
}

/** Die Stelle des ersten Wurfs der Garbe, zu der der Angriff an der Stelle `index` gehört; allein ist er selbst der erste. */
export function volleyStart(log: readonly LogEntry[], index: number): number {
  const entry = log[index];
  return entry?.kind === 'attack' && entry.volley !== undefined ? entry.volley : index;
}

/** Die Stellen aller Würfe der Garbe, zu der der Angriff an der Stelle `index` gehört, der erste zuerst. */
export function volleyOf(log: readonly LogEntry[], index: number): number[] {
  const first = volleyStart(log, index);
  return log.flatMap((entry, i) => (i === first || (entry.kind === 'attack' && entry.volley === first) ? [i] : []));
}

/** `/neighbour`: Der Wurf gehört zu einer Garbe und trifft ein anderes Ziel als der erste. */
export function isNeighbour(log: readonly LogEntry[], index: number): boolean {
  const entry = log[index];
  if (entry?.kind !== 'attack' || entry.volley === undefined) return false;
  const first = log[entry.volley];
  if (first?.kind !== 'attack') return false;
  return entry.against !== first.against;
}
