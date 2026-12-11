import type { AttackItem, CardItem, CardView, CheckItem, DamageItem, DmPart, EncounterEndItem, ButcheringItem, EventItem, JourneyItem, LogItem, MonthEndItem, TripDayItem, PatronItem, RecoveryItem, RumorItem, SaveItem, TaskItem, SpaceAttackItem, DamageControlItem, MissileStrikeItem, ShipRepairItem, PsiRollItem } from '../controller';
import type { Answer, ArmorClass, AttackKind, BookingKind, ShipCost, ShipIncome, MissionState, NpcRole, RecoveryKind, WoundState, Characteristic, ItemKind, MapDirection, MapIcon, PathKind, Range, Scatter, Writing } from '../model';

// Reine Darstellung: Schreibweisen, die keine Regel sind.

const hexDigits = '0123456789ABCDEFG';

/** Der getippte Text eines Schriftlichen für Felder; eine Schreibspur hat keinen. */
export function writingText(writing: Writing | undefined): string {
  return writing?.text ?? '';
}

/**
 * Die Zeile eines Schriftlichen, wo nur Text stehen kann (Bezugszeile, Liste des Geschehenen):
 * getippter Text, sonst das Kennzeichen der Schreibspur. Wo Platz für ein Bild ist, zeigen
 * `InkThumb` und `QuestionView` die Spur selbst.
 */
export function writingLine(writing: Writing): string {
  return writing.text ?? 'Handschrift (Stift)';
}

/** Ein Attributwert in der Hex-Schreibweise der UPP (10 → A). */
export function hex(value: number): string {
  return hexDigits[value] ?? String(value);
}

/** Kürzel der Attribute, wie Classic Traveller sie schreibt. */
export const characteristicLabel: Record<Characteristic, string> = {
  STR: 'STR',
  DEX: 'DEX',
  END: 'END',
  INT: 'INT',
  EDU: 'EDU',
  SOC: 'SOC',
};

/** Die Arten der Gegenstände, wie Editor und Shop sie gruppieren. */
export const kindNames: Record<ItemKind, string> = {
  weapon: 'Waffen',
  ammunition: 'Munition',
  armor: 'Rüstungen',
  equipment: 'Ausrüstung',
  vehicle: 'Fahrzeuge',
  ship: 'Schiffe und Small Craft',
  passage: 'Passagen',
  membership: 'Mitgliedschaften',
  game: 'Jagdbeute',
};

export const woundStateText: Record<WoundState, string> = {
  unhurt: 'unverletzt',
  wounded: 'verwundet',
  unconscious: 'bewusstlos',
  serious: 'schwer verwundet',
  dead: 'tot',
  destroyed: 'zerstört',
};

/** Die Rollen eines NSC, wie sie in der Tabelle „Begriffe“ heißen. */
/** Die Zustände einer Mission in Worten, in der Reihenfolge des Unterreiters (2026-11-18). */
export const missionStateText: Record<MissionState, string> = { open: 'Offen', done: 'Erledigt', failed: 'Gescheitert' };

export const roleText: Record<NpcRole, string> = {
  patron: 'Patron',
  encounter: 'Begegnung',
  enemy: 'Feind',
  rival: 'Rivale',
  ally: 'Verbündeter',
  contact: 'Kontakt',
  official: 'Behörde',
  merchant: 'Händler',
  broker: 'Makler',
  captain: 'Captain',
  crew: 'Crew',
  passenger: 'Passagier',
  other: 'Sonstige',
};

export const recoveryText: Record<RecoveryKind, string> = { wake: 'Aufwachen', treatment: 'Behandlung', rest: 'Ruhe' };

/** Eine Heilung in einer Zeile: „Jonas Reyl · Behandlung durch Kira Vant (30 Minuten)“. */
export function recoveryLine(item: RecoveryItem): string {
  const how = item.how === 'treatment' ? `Behandlung durch ${item.healer}` : recoveryText[item.how];
  const time = item.how === 'wake' ? '' : item.how === 'rest' ? ' (3 Tage)' : item.days === undefined ? ' (30 Minuten)' : ` (${item.days} Tage)`;
  return `${item.patient} · ${how}${time}`;
}

export const bookingText: Record<BookingKind, string> = {
  income: 'Einnahme',
  expense: 'Ausgabe',
  deposit: 'Einzahlung',
  payout: 'Auszahlung',
  purchase: 'Kauf',
  sale: 'Verkauf',
  lottery: 'Low Lottery',
  rent: 'Miete',
  fare: 'Fahrpreis',
  ship: 'Schiff',
  ticket: 'Ticket',
  psionics: 'Psionik',
};

/** Wofür eine Schiffs-Buchung ist, wie das Kassenbuch es schreibt. */
export const shipCostText: Record<ShipCost, string> = {
  price: 'Schiff · Kauf',
  rate: 'Schiff · Rate',
  fuel: 'Schiff · Treibstoff',
  berthing: 'Schiff · Liegegebühr',
  lifeSupport: 'Schiff · Lebenserhaltung',
  armament: 'Schiff · Bewaffnung',
  software: 'Schiff · Software',
  ammunition: 'Schiff · Munition',
  repair: 'Schiff · Reparatur',
  goods: 'Schiff · Wareneinkauf',
  handling: 'Schiff · Teilkaufgebühr',
  broker: 'Schiff · Makler',
  lottery: 'Schiff · Low Lottery',
  payoff: 'Schiff · Ablöse',
};

/** Wofür eine Einnahme des Schiffs ist, wie das Kassenbuch es schreibt (2026-11-27). */
export const shipIncomeText: Record<ShipIncome, string> = {
  freight: 'Schiff · Fracht',
  passage: 'Schiff · Passage',
  goods: 'Schiff · Warenverkauf',
  mail: 'Schiff · Postvertrag',
  message: 'Schiff · Botschaft',
  sale: 'Schiff · Verkauf',
};

/** Die Rüstungsklassen, wie die Matrix sie schreibt. */
export const armorText: Record<ArmorClass, string> = {
  nothing: 'Nothing',
  jack: 'Jack',
  mesh: 'Mesh',
  cloth: 'Cloth',
  reflec: 'Reflec',
  ablat: 'Ablat',
  combat: 'Combat',
};

/** Die Reichweiten, wie die Matrix sie schreibt. */
export const rangeText: Record<Range, string> = {
  close: 'Close',
  short: 'Short',
  medium: 'Medium',
  long: 'Long',
  veryLong: 'Very Long',
};

/** Knapp, für die Köpfe der Tabelle. */
export const rangeShort: Record<Range, string> = {
  close: 'Close',
  short: 'Short',
  medium: 'Med.',
  long: 'Long',
  veryLong: 'V. Long',
};

/** Ganz kurz für schmale Spalten, wie auf dem Strahl der Entfernung. */
export const rangeTiny: Record<Range, string> = {
  close: 'C',
  short: 'S',
  medium: 'M',
  long: 'L',
  veryLong: 'VL',
};

/** Die Reichweiten in Metern (S. 7). */
export const rangeMeters: Record<Range, string> = {
  close: 'Berührung',
  short: '1–5 m',
  medium: '6–50 m',
  long: '51–250 m',
  veryLong: '251–500 m',
};

export const attackText: Record<AttackKind, string> = {
  blow: 'Schlag',
  swing: 'Hieb',
  shot: 'Schuss',
};

/** Was ein Feld gezogen hat, in einer Zeile: ein Begriff, beim Paar beide (verraten · Technologie). */
export function pairText(texts: readonly string[]): string {
  return texts.join(' · ');
}

/** Ein Name aus Vor- und Nachname, wie man ihn schreibt: „Vera Tan“. */
export function nameText(texts: readonly string[]): string {
  return texts.join(' ');
}

/** Was ein übernommenes Feld im Log zeigt: ein Name am Stück, sonst Begriff · Begriff. */
export function pickText(name: boolean, texts: readonly string[]): string {
  return name ? nameText(texts) : pairText(texts);
}

/** Der Streuwürfel in Worten: Richtung mit deutschen Kürzeln (Osten ist O), Volltreffer oder Fehlschlag. */
/** Die sechs Antworten des Orakels, wie sie auf Karte und Log stehen. */
export const answerText: Record<Answer, string> = { yesStrong: 'JA!', yes: 'JA', yesWeak: 'JA?', noWeak: 'NEIN?', no: 'NEIN', noStrong: 'NEIN!' };

/** Ob eine Antwort Ja ist; Nein steht rot. */
export function isYesAnswer(answer: Answer): boolean {
  return answer === 'yesStrong' || answer === 'yes' || answer === 'yesWeak';
}

export const scatterText: Record<Scatter, string> = {
  n: 'N',
  ne: 'NO',
  e: 'O',
  se: 'SO',
  s: 'S',
  sw: 'SW',
  w: 'W',
  nw: 'NW',
  hit: 'Volltreffer',
  miss: 'Fehlschlag',
};

export const pathText: Record<PathKind, string> = {
  none: 'kein Weg',
  path: 'Weg',
  deadEnd: 'Sackgasse',
  hidden: 'verborgen',
  obstacle: 'Hindernis',
};

export const directionText: Record<MapDirection, string> = { north: 'N', east: 'O', south: 'S', west: 'W', up: 'oben', down: 'unten' };

/** In dieser Reihenfolge nennt die Anzeige die Richtungen. */
const directionOrder: readonly MapDirection[] = ['north', 'east', 'south', 'west', 'up', 'down'];

/** Das Kartensymbol in Worten: jede Richtung mit Weg, z. B. „N Weg · O verborgen · unten Hindernis“. */
export function mapText(map: MapIcon): string {
  return directionOrder
    .filter((d) => map[d] !== 'none')
    .map((d) => `${directionText[d]} ${pathText[map[d]]}`)
    .join(' · ');
}

/** Das Kartensymbol ganz knapp: nur die Richtungen mit Weg, mit schmalem Abstand, z. B. „N O S ↓“. */
export function mapShort(map: MapIcon): string {
  const short: Record<MapDirection, string> = { north: 'N', east: 'O', south: 'S', west: 'W', up: '↑', down: '↓' };
  return directionOrder
    .filter((d) => map[d] !== 'none')
    .map((d) => short[d])
    .join('\u2009');
}

/** Eine Kartenauswahl in einer Zeile: Wurffelder, dann die Felder. */
export function cardPickText(item: CardItem): string {
  return [
    ...(item.bell === undefined ? [] : [`1–10: ${item.bell}`]),
    ...(item.scatter === undefined ? [] : [`Streuwürfel ${scatterText[item.scatter]}`]),
    ...(item.map === undefined ? [] : [`Kartensymbol ${mapText(item.map)}`]),
    ...item.items.map((i) => pickText(i.name, i.texts)),
  ].join(', ');
}

/** Was auf der offenen Karte ausgewählt ist, in einer Zeile: die Antwort des Orakels, Wurffelder, dann die Felder. */
export function cardSelectionText(card: CardView): string {
  const odds = card.oracle.choices.find((c) => c.picked);
  return [
    ...(odds ? [`${answerText[odds.answer]} (${odds.name})`] : []),
    ...(card.bell.picked ? [`1–10: ${card.bell.value}`] : []),
    ...(card.scatter.picked ? [`Streuwürfel ${scatterText[card.scatter.value]}`] : []),
    ...(card.map.picked ? [`Kartensymbol ${mapText(card.map.value)}`] : []),
    ...card.sections.flatMap((s) => s.slots.filter((slot) => slot.picked).map((slot) => pickText(slot.name, slot.texts))),
  ].join(', ');
}

/** Ein DM mit Vorzeichen: +2, −1, ±0. */
export function signed(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return '±0';
}

/** Uhrzeit eines Logeintrags, in Ortszeit. */
export function clockTime(iso: string): string {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Tag und Uhrzeit mit Sekunden, für die Stände im Konflikt: „13.11.2026, 14:05:12“; oft liegen beide in derselben Minute. */
export function dayTime(iso: string): string {
  return new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function credits(amount: number): string {
  return `Cr ${amount.toLocaleString('de-DE')}`;
}

/**
 * Ein Preis, knapp: unter Cr 200.000 in Cr, sonst in MCr mit zwei Stellen (Owner, 23. November 2026) –
 * also „MCr 2,00“, aber „Cr 100.000“ für *Maneuver* und die Kasse der Werft.
 */
export function price(cr: number): string {
  return cr < 200_000 ? credits(cr) : mcr(cr);
}

/** Ein großer Betrag in Megacredits mit zwei Nachkommastellen: „MCr 37,08“. */
export function mcr(amount: number): string {
  return `MCr ${(amount / 1_000_000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function quoted(text: string): string {
  return `„${text}“`;
}

/** Eine Fertigkeit mit Stufe („Pilot-2“), ohne, wenn sie keine zeigt („JoT“). */
export function withLevel(name: string, level: number | undefined): string {
  return level === undefined ? name : `${name}-${level}`;
}

export function partLabel(part: DmPart): string {
  switch (part.kind) {
    case 'skill':
      return `${withLevel(part.name, part.level)} ${signed(part.dm)}`;
    case 'unskilled':
      return `ohne Fertigkeit ${signed(part.dm)}`;
    case 'characteristic':
      return `${characteristicLabel[part.characteristic]} ${hex(part.value)} ${signed(part.dm)}`;
    case 'armor':
      return `gegen ${armorText[part.armor]} ${signed(part.dm)}`;
    case 'range':
      return `auf ${rangeText[part.range]} ${signed(part.dm)}`;
    case 'neighbour':
      return `Nachbar ${signed(part.dm)}`;
    case 'weakened':
      return `geschwächt ${signed(part.dm)}`;
    case 'parry':
      return `Parade ${signed(part.dm)}`;
    case 'evade':
      return `weicht aus ${signed(part.dm)}`;
    case 'natural':
      return `Tierangriff ${signed(part.dm)}`;
    case 'hide':
      return `Tierrüstung ${signed(part.dm)}`;
    case 'named':
      return `${part.name} ${signed(part.dm)}`;
  }
}

/** Die Fertigkeit einer Probe, wie sie im Titel steht: „Pilot-2“ oder „ohne Fertigkeit“. */
export function skillTitle(parts: readonly DmPart[]): string {
  const first = parts[0];
  if (first?.kind === 'skill') return withLevel(first.name, first.level);
  return 'ohne Fertigkeit';
}

/** Das Wichtigste einer Probe in Vorbereitung: die Fertigkeit ausgeschrieben und der Zielwert. */
export function taskHeadline(parts: readonly DmPart[], target: number): string {
  const skill = skillTitle(parts);
  return `${skill.charAt(0).toUpperCase()}${skill.slice(1)} · ${target}+`;
}

/** Die gewählten Attribute knapp, als Zusatz zum DM: „ (DEX +1, SOC −1)“, ohne Attribute leer. */
export function taskFigures(parts: readonly DmPart[]): string {
  const counted = parts.flatMap((p) => (p.kind === 'characteristic' ? [`${characteristicLabel[p.characteristic]} ${signed(p.dm)}`] : []));
  return counted.length > 0 ? ` (${counted.join(', ')})` : '';
}

export function taskTitle(item: TaskItem): string {
  return `${item.character} · ${skillTitle(item.parts)} · ${item.target}+`;
}

/** Ein Angriff in einer Zeile: „Kira Vant · Automatic Pistol · Jack, Short“, mit Ziel „Kira Vant → Ada Abara · …“. */
export function attackTitle(item: AttackItem): string {
  return `${item.character}${item.victim ? ` → ${item.victim}` : ''} · ${item.weapon} · ${armorText[item.armor]}, ${rangeText[item.range]}`;
}

/** Der Titel im Popup: Probe oder Angriff. */
export function rollTitle(item: TaskItem | AttackItem | PsiRollItem): string {
  return item.kind === 'attack' ? attackTitle(item) : item.kind === 'psiRoll' ? item.title : taskTitle(item);
}

/** Ein Schadenswurf: „3W6: 4 + 2 + 6 = 12“. */
export function damageDetail(item: DamageItem): string {
  const to = item.blocks ? ` (${item.blocks.map((b) => `${b.to} ${b.points}`).join(', ')})` : '';
  if (item.fixed !== undefined) return `fester Schaden ${item.fixed}${to}`;
  return `${item.dice.length}W6: ${item.dice.join(' + ')} = ${item.damage}${to}`;
}

/** Ein Ergebnis in einer Zeile, für die kompakten Zeilen des Logs und das Blatt der Deutung: Urteil, dann die Frage. */
export function resultLine(item: LogItem): { head: string; rest: string } {
  switch (item.kind) {
    case 'dice':
      return { head: `2W6: ${item.total}`, rest: `${item.dice[0]} + ${item.dice[1]}` };
    case 'card':
      return item.answer
        ? { head: answerText[item.answer.answer], rest: item.question ? quoted(writingLine(item.question)) : `Orakel · ${item.answer.odds}` }
        : { head: 'Karte', rest: item.question ? quoted(writingLine(item.question)) : cardPickText(item) };
    case 'task':
      return { head: item.success ? 'ERFOLG' : 'FEHLSCHLAG', rest: taskTitle(item) };
    case 'attack':
      return { head: item.success ? 'TREFFER' : 'DANEBEN', rest: attackTitle(item) };
    case 'damage':
      return { head: `Schaden ${item.damage}`, rest: `${item.weapon} · ${item.dice.join(' + ')}` };
    case 'recovery':
      return { head: 'Heilung', rest: recoveryLine(item) };
    case 'patron':
      return { head: patronName(item), rest: patronDetail(item) };
    case 'rumor':
      return { head: rumorName(item), rest: rumorDetail(item) };
    case 'event':
      return { head: item.name, rest: eventDetail(item) };
    case 'save':
      return { head: item.success ? 'GESCHAFFT' : 'MISSLUNGEN', rest: saveDetail(item) };
    case 'butchering':
      return { head: `${item.meat} kg Fleisch, ${item.fur} kg Fell`, rest: butcheringDetail(item) };
    case 'check':
      return { head: `Test ${item.name}: ${item.passed ? 'JA' : 'NEIN'}`, rest: checkDetail(item) };
    case 'time':
      return { head: item.week ? 'Woche beendet' : `${item.days} ${item.days === 1 ? 'Tag' : 'Tage'} vergangen`, rest: `bis ${item.to}` };
    case 'monthEnd':
      return { head: `Monatsabrechnung: ${credits(item.total)}`, rest: `${item.month} · ${monthEndDetail(item)}` };
    case 'journey':
      return { head: `Reise nach ${item.to}`, rest: journeyDetail(item) };
    case 'systemJourney':
      return { head: `Reise im System nach ${item.to}`, rest: `${item.fromDate} → ${item.toDate} · ${item.flight} · ${item.how}` };
    case 'skimming':
      return { head: `Treibstoff geschöpft: ${item.tons} t`, rest: `${item.ship} am Gasriesen ${item.giant}, unraffiniert` };
    case 'trade':
      return { head: item.head, rest: item.detail };
    case 'spaceBattle':
      return { head: `Fremdes Schiff: ${item.foe}`, rest: `${item.design}, ${item.intent}` };
    case 'spaceAttack':
      return { head: `${item.attacker} → ${item.target}: ${item.hit ? 'Treffer' : 'daneben'}`, rest: spaceAttackDetail(item) };
    case 'damageControl':
      return { head: `Schadenskontrolle · ${damageControlTitle(item)}`, rest: damageControlDetail(item) };
    case 'ordnanceLaunch':
      return { head: item.head, rest: `Runde ${item.round}` };
    case 'missileStrike':
      return { head: missileStrikeTitle(item), rest: item.detail };
    case 'shipRepair':
      return { head: `Reparatur · ${shipRepairTitle(item)}`, rest: shipRepairDetail(item) };
    case 'spaceBattleEnd':
      return { head: `Raumkampf vorbei: ${item.foe} ${item.outcome}`, rest: '' };
    case 'tripDay':
      return { head: item.arrived ? `Angekommen: ${item.where}` : `Reisetag: ${item.where}`, rest: tripDayDetail(item) };
    case 'encounterStart':
      return { head: item.reaction, rest: `Begegnung · ${item.name}` };
    case 'encounterEnd':
      return { head: encounterOutcomeText(item), rest: `Ende · ${item.name}` };
    case 'arrival':
      return { head: `Ankunft auf ${item.to}`, rest: item.system ? 'Reise im System' : 'Reise' };
    case 'note':
      return { head: item.interprets === undefined ? 'Notiz' : 'Deutung', rest: writingLine(item.head) };
    case 'psi':
      return { head: item.head, rest: item.detail };
  }
}

/** Der Ausgang einer Begegnung in Worten (2026-11-29): wer als Letzter steht, sonst „beendet“. */
export function encounterOutcomeText(item: EncounterEndItem): string {
  return item.winner === 'pcs' ? 'SC gewonnen' : item.winner === 'npcs' ? 'NSC gewonnen' : 'beendet';
}

/** Was der Kampf die SC gekostet hat und wie viele NSC tot sind: „Kira tot · Jonas bewusstlos · 2 NSC tot“. */
export function encounterEndText(item: EncounterEndItem): string {
  return [...item.dead.map((n) => `${n} tot`), ...item.down.map((n) => `${n} bewusstlos`), item.npcsDead === 0 ? '' : `${item.npcsDead} NSC tot`].filter(Boolean).join(' · ');
}

/** Ein Laserschuss in Zahlen: „Beam Laser (Turret 1): 4 + 5 − 2 = 7 (8+)“ und die Trefferzonen. */
export function spaceAttackDetail(item: SpaceAttackItem): string {
  const parts = item.parts.map((p) => ` ${p.dm > 0 ? '+' : '−'} ${Math.abs(p.dm)} (${p.label})`).join('');
  return `Runde ${item.round} · ${item.weapon} (Turret ${item.turret + 1}): ${item.dice[0]} + ${item.dice[1]}${parts} = ${item.total}, 8+ nötig${item.hits.length > 0 ? ` · ${item.hits.join(', ')}` : ''}`;
}

/** Die Kopfzeile eines Raketentreffers (2026-11-30): „Rakete 1 · Yacht → Pirat: 4 Treffer“. */
export function missileStrikeTitle(item: MissileStrikeItem): string {
  return `${item.attacker} → ${item.target}: ${item.stopped ? 'aufgehalten' : item.hitCount === 0 ? 'ohne Treffer' : `${item.hitCount} ${item.hitCount === 1 ? 'Treffer' : 'Treffer'}`}`;
}

/** Die Kopfzeile einer Schadenskontrolle: „Free Trader: Maneuver geflickt“ (2026-11-22d). */
export function damageControlTitle(item: DamageControlItem): string {
  return `${item.unit}: ${item.zone} ${item.success ? 'geflickt' : 'nicht geflickt'}`;
}

/** Eine Schadenskontrolle in Zahlen: „Runde 3 · Kira Vant (Engineer): 5 + 3 + 1 (Engineering) = 9, 9+ nötig“. */
export function damageControlDetail(item: DamageControlItem): string {
  const dm = item.dm === 0 ? '' : ` ${item.dm > 0 ? '+' : '−'} ${Math.abs(item.dm)} (Engineering)`;
  return `Runde ${item.round} · ${item.by === undefined ? 'Engineer des fremden Schiffs' : `${item.by} (Engineer)`}: ${item.dice[0]} + ${item.dice[1]}${dm} = ${item.total}, 9+ nötig`;
}

/** Ein Reparaturversuch (2026-11-27d): Kopf „Jonas Reyl flickt Maneuver: gelungen“, Rest in Zahlen. */
export function shipRepairTitle(item: ShipRepairItem): string {
  return `${item.by} ${item.yard ? 'repariert' : 'flickt'} ${item.zone}: ${item.success ? 'gelungen' : 'misslungen'}`;
}

export function shipRepairDetail(item: ShipRepairItem): string {
  return `${item.ship}${item.yard ? ', in der Werft' : ', unterwegs'} · ${item.dice[0]} + ${item.dice[1]} + ${item.dm} (Engineering) = ${item.total}, ${item.target}+ nötig`;
}

/** Ein Test in Zahlen: „3 (5+ nötig): heute keine Begegnung“, bei der Polizei mit Gesetz und Reaktion. */
export function checkDetail(item: CheckItem): string {
  const thrown = item.dice.length === 1 ? String(item.total) : `${item.dice.join(' + ')} = ${item.total}`;
  const need = item.check === 'legal' ? `Gesetz ${item.target}, ${item.target}+ für Ruhe` : `${item.target}+ nötig`;
  const reaction = item.reaction === undefined ? '' : ` · Reaktion ${item.reaction}: ${item.reactionText}`;
  return `${thrown} (${need}): ${item.text}${reaction}`;
}

/** Eine Reise in einer Zeile: „von Regina, 7 Tage, bis Montag, 016-1105 · Lotterie Cr 40: Kira Vant“. */
export function journeyDetail(item: JourneyItem): string {
  const lottery = item.winner === undefined ? '' : ` · Lotterie Cr ${item.pot}: ${item.paid ? item.winner : `${item.winner} (überlebte nicht, der Kapitän behält den Topf)`}`;
  const dead = item.berths.filter((b) => b.name !== undefined && !b.survived).map((b) => b.name);
  return `von ${item.from} bis ${item.toDate}${dead.length > 0 ? ` · nicht aufgewacht: ${dead.join(', ')}` : ''}${lottery}`;
}

/** Der Patron eines Wurfs, oder „Gerücht“ bei den Rumor-Zeilen. */
export function patronName(item: PatronItem): string {
  return item.rumor ? 'Gerücht statt Patron' : item.name;
}

/** Ein Patron-Wurf in Zahlen: „Liste 1 · 3 und 4 (DM −1, ±0) → 24“. */
export function patronDetail(item: PatronItem): string {
  const dms = item.dms[0] === 0 && item.dms[1] === 0 ? '' : ` (DM ${signed(item.dms[0])}, ${signed(item.dms[1])})`;
  return `Liste ${item.list} · ${item.dice[0]} und ${item.dice[1]}${dms} → ${item.roll}`;
}

/** Ein Ereignis aus der Tiertabelle in Zahlen: „Clear · 6 und 4 → 10 · Animals“. */
export function eventDetail(item: EventItem): string {
  return `${item.terrain.split(',')[0]} · ${item.dice[0]} und ${item.dice[1]} → ${item.roll} · ${item.group}`;
}

/** Ein Ausweiden knapp: „Grazer · 12 kg Fleisch, 200 kg Fell · Wert Cr 230 (Verkauf 115)“. */
export function butcheringDetail(item: ButcheringItem): string {
  return `${item.animal} → Gepäck · Wert ${credits(item.list)} (Verkauf ${credits(item.sale)})`;
}

/** Ein Preis je kg mit einer Nachkommastelle: „Cr 1,3/kg“. */
export function perKg(value: number): string {
  return `Cr ${value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: value % 1 === 0 ? 0 : 1 })}/kg`;
}

/** Ein Rettungswurf in Zahlen: „Kira · Stampede · 5 + 4 = 9 gegen 8+“ bzw. „… gegen DEX 7 oder weniger“. */
export function saveDetail(item: SaveItem): string {
  const total = item.dice[0] + item.dice[1];
  const need = item.under ? `${item.attribute} ${item.target} oder weniger` : `${item.target}+`;
  return `${item.name.split(' ')[0]} · ${item.event} · ${item.dice[0]} + ${item.dice[1]} = ${total} gegen ${need}`;
}

/** Ein Gerücht mit seinem Buchstaben: „F · Information leading to trap“. */
export function rumorName(item: RumorItem): string {
  return `${item.letter} · ${item.text}`;
}

/** Ein Gerüchte-Wurf in Zahlen: „allgemein · 2 und 3 → 23“. */
export function rumorDetail(item: RumorItem): string {
  return `${item.general ? 'allgemein' : 'bestimmt'} · ${item.dice[0]} und ${item.dice[1]} → ${item.roll}`;
}

export function taskDetail(item: TaskItem | AttackItem | PsiRollItem): string {
  const [a, b] = item.dice;
  return `2W6: ${a} + ${b} = ${a + b}, DM ${signed(item.dm)} → ${item.total}`;
}

/** Was auf 2W6 nötig ist, in Worten. */
export function needText(need: number, chance: number): string {
  if (chance >= 100) return 'Gelingt immer';
  if (chance <= 0) return 'Unmöglich';
  return `Braucht ${need}+`;
}

/** Ein Reisetag in Zahlen: „8 Fahrstunden · Miete Cr1 000“. */
/** Die Zeilen der Monatsabrechnung in einem Satz: „Rate Cr 154.500 · Treibstoff Cr 20.000 (offen: 1×)“. */
export function monthEndDetail(item: MonthEndItem): string {
  if (item.lines.length === 0) return 'keine laufenden Kosten';
  return item.lines.map((l) => `${l.name} ${credits(l.amount)}${l.unpaid > 0 ? ` (${l.unpaid}× nicht bezahlt)` : ''}`).join(' · ');
}

export function tripDayDetail(item: TripDayItem): string {
  const hours = `${String(item.hours).replace('.', ',')} ${item.hours === 1 ? 'Fahrstunde' : 'Fahrstunden'}`;
  const costs = [...(item.rent > 0 ? [`Miete Cr${item.rent.toLocaleString('de-DE')}`] : []), ...(item.fare > 0 ? [`Fahrpreis Cr${item.fare.toLocaleString('de-DE')}`] : [])];
  return [hours, ...costs].join(' · ');
}
