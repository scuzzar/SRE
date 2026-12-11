import type { Campaign } from './campaign';
import { DomainError } from './errors';
import type { LogEntry, TimePassed } from './log';
import type { Clock } from './ports';
import { afterTime } from './upkeep';

/**
 * Die Spielzeit im Imperialen Kalender: 365 Tage im Jahr, `day` = Jahr × 365 + Tag des Jahres − 1.
 * Tag 001 jedes Jahres ist der Feiertag ohne Wochentag; ab Tag 002 folgen 52 Wochen von Montag bis
 * Sonntag (Hausregel nach dem Imperialen Kalender, siehe modell/reise.md, *Spielzeit*).
 */
export const DAYS_PER_YEAR = 365;

/** Eine neue Kampagne beginnt am 001-1105. */
export const START_DAY = 1105 * DAYS_PER_YEAR;

/** Wie viele Tage man mit „Tage“ höchstens auf einmal vergehen lässt. */
export const MAX_DAYS = 6;

/** Eine Reise dauert immer eine Woche (SE S. 8). */
export const JOURNEY_DAYS = 7;

export const weekdayNames = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'] as const;

/** Der heutige Tag der Kampagne. */
export function dayOf(campaign: Campaign): number {
  return campaign.day;
}

/** Tag des Jahres (1–365) und Jahr. */
export function dateParts(day: number): { readonly dayOfYear: number; readonly year: number } {
  return { dayOfYear: (day % DAYS_PER_YEAR) + 1, year: Math.floor(day / DAYS_PER_YEAR) };
}

/** `/date`: „Tag-Jahr“ mit drei Stellen für den Tag, z. B. 123-1105. */
export function dateOf(day: number): string {
  const { dayOfYear, year } = dateParts(day);
  return `${String(dayOfYear).padStart(3, '0')}-${year}`;
}

/** `/weekday`: 1 (Montag) bis 7 (Sonntag); am Feiertag (Tag 001) keiner. */
export function weekdayOf(day: number): number | undefined {
  const { dayOfYear } = dateParts(day);
  return dayOfYear === 1 ? undefined : ((dayOfYear - 2) % 7) + 1;
}

/** Der Name des Wochentags, am Feiertag „Feiertag“. */
export function weekdayName(day: number): string {
  const weekday = weekdayOf(day);
  return weekday === undefined ? 'Feiertag' : weekdayNames[weekday - 1]!;
}

/** Das Datum mit Wochentag, z. B. „Sonntag, 008-1105“. */
export function dateLabel(day: number): string {
  return `${weekdayName(day)}, ${dateOf(day)}`;
}

/** Ein Monat sind vier Wochen (2026-11-17b); ein Jahr hat damit 13 Monate. */
export const MONTH_DAYS = 28;

/** Wie viele Monate ein Jahr hat; der letzte hat dazu Tag 365. */
export const MONTHS_PER_YEAR = 13;

/** `/month`: Monat (1–13) und Jahr eines Tages. Der erste Monat beginnt mit dem Feiertag. */
export function monthOf(day: number): { readonly month: number; readonly year: number } {
  const { dayOfYear, year } = dateParts(day);
  return { month: Math.min(MONTHS_PER_YEAR, Math.floor((dayOfYear - 1) / MONTH_DAYS) + 1), year };
}

/** Ob mit diesem Tag ein neuer Monat beginnt: der Feiertag oder der Sonntag vor der 5., 9., …, 49. Woche. */
export function isMonthStart(day: number): boolean {
  const { dayOfYear } = dateParts(day);
  return (dayOfYear - 1) % MONTH_DAYS === 0 && dayOfYear <= (MONTHS_PER_YEAR - 1) * MONTH_DAYS + 1;
}

/** Das nächste Monatsende nach `day`: der Tag, mit dem der folgende Monat beginnt. */
export function nextMonthStart(day: number): number {
  let next = day + 1;
  while (!isMonthStart(next)) next++;
  return next;
}

/** Die Monatsenden, die die Zeit von `from` bis `to` erreicht: die Monatsanfänge in (from, to]. */
export function monthStartsIn(from: number, to: number): readonly number[] {
  const out: number[] = [];
  for (let m = nextMonthStart(from); m <= to; m = nextMonthStart(m)) out.push(m);
  return out;
}

/** Wie viele Tage bis zum nächsten Sonntag; am Sonntag 7. */
export function daysToSunday(day: number): number {
  const weekday = weekdayOf(day);
  // Der Feiertag gehört zur ersten Woche: Bis zum ersten Sonntag (Tag 008) sind es 7 Tage.
  return weekday === undefined || weekday === 7 ? 7 : 7 - weekday;
}

/**
 * Der erste Tag der Woche, zu der `day` gehört. Eine Woche beginnt mit dem Sonntag, auf den „Woche
 * beenden“ springt, und reicht bis Samstag; die erste Woche des Jahres beginnt mit dem Feiertag.
 */
export function weekStart(day: number): number {
  const weekday = weekdayOf(day);
  if (weekday === undefined || weekday === 7) return day;
  // Montag bis Samstag: zurück zum Sonntag davor; in der ersten Woche ist das der Feiertag.
  return day - weekday;
}

/** Lässt 1 bis 6 Tage vergehen (`week` = false) oder beendet die Woche: bis zum nächsten Sonntag. */
export function passTime(campaign: Campaign, how: { readonly days: number } | 'week', clock: Clock, voyaging = false): Campaign {
  const today = dayOf(campaign);
  const week = how === 'week';
  const days = week ? daysToSunday(today) : how.days;
  if (!week && (!Number.isInteger(days) || days < 1 || days > MAX_DAYS)) throw new DomainError(`Es vergehen 1 bis ${MAX_DAYS} Tage.`);
  if (campaign.encounters.some((e) => !e.ended)) throw new DomainError('Während einer laufenden Begegnung vergeht keine Zeit.');
  // Unterwegs vergehen die Tage nur mit „Weiterreisen“ (2026-11-22c).
  if (campaign.voyage !== undefined && !voyaging) throw new DomainError('Unterwegs vergeht die Zeit mit „Weiterreisen“, Tag für Tag.');
  const entry: TimePassed = { kind: 'time', at: clock.now(), day: today, days, week };
  // Mit der Zeit fallen die laufenden Kosten der Schiffe an (siehe `upkeep.ts`).
  return afterTime({ ...campaign, day: today + days, log: [...campaign.log, entry] }, today, clock);
}

/**
 * Lässt für eine Tätigkeit, die Tage dauert, die Zeit für die ganze Gruppe vergehen (Psionik:
 * Suchen, Prüfung, Training; 2026-12-10b), als `TimePassed` wie *Tage vergehen*, mit denselben
 * Sperren und allem, was dabei geschieht.
 */
export function passDays(campaign: Campaign, days: number, clock: Clock): Campaign {
  const today = dayOf(campaign);
  if (!Number.isInteger(days) || days < 1 || days > MAX_PASSED_DAYS) throw new DomainError(`Es vergehen 1 bis ${MAX_PASSED_DAYS} Tage.`);
  if (campaign.encounters.some((e) => !e.ended)) throw new DomainError('Während einer laufenden Begegnung vergeht keine Zeit.');
  if (campaign.voyage !== undefined) throw new DomainError('Unterwegs vergeht die Zeit mit „Weiterreisen“, Tag für Tag.');
  const entry: TimePassed = { kind: 'time', at: clock.now(), day: today, days, week: false };
  return afterTime({ ...campaign, day: today + days, log: [...campaign.log, entry] }, today, clock);
}

/** Am längsten vergeht die Zeit auf einmal mit dem Training der Psionik: 4 Monate. */
export const MAX_PASSED_DAYS = 4 * MONTH_DAYS;

/**
 * Setzt das Startdatum (Tag des Jahres und Jahr); das geht nur, solange kein Logeintrag einen Tag
 * hat. Danach vergeht die Zeit nur vorwärts.
 */
export function setStartDate(campaign: Campaign, dayOfYear: number, year: number): Campaign {
  if (campaign.log.some((e) => e.day !== undefined)) throw new DomainError('Das Datum lässt sich nur ändern, solange der Log keinen Tag hat.');
  if (!Number.isInteger(dayOfYear) || dayOfYear < 1 || dayOfYear > DAYS_PER_YEAR) throw new DomainError(`Der Tag des Jahres ist 1 bis ${DAYS_PER_YEAR}.`);
  if (!Number.isInteger(year) || year < 0 || year > 9999) throw new DomainError('Das Jahr ist 0 bis 9999.');
  const day = year * DAYS_PER_YEAR + dayOfYear - 1;
  // Das Baudatum der Schiffe rückt mit (2026-11-28c): ein Schiff aus der Erschaffung bleibt so neu.
  return { ...campaign, day, ships: campaign.ships.map((s) => ({ ...s, builtDay: s.builtDay + day - campaign.day })) };
}

/** Ob sich das Startdatum noch ändern lässt. */
export function canSetStartDate(campaign: Campaign): boolean {
  return !campaign.log.some((e) => e.day !== undefined);
}

/**
 * Welche Einträge im Log neu sind, also noch nicht in `before` standen. Am Eintrag selbst lässt sich
 * das nicht ablesen: Ändern und Löschen ersetzen alte Einträge durch Kopien (der geänderte Text, die
 * nachgerückten Verweise einer Deutung, eines Schadens oder einer Garbe). Neu ist darum nur, was hinter
 * dem alten Ende steht oder einen Zeitpunkt (`at`) hat, den kein alter Eintrag hat; eine Kopie behält
 * den Zeitpunkt ihres Vorbilds.
 */
function newEntries(before: readonly LogEntry[] | undefined): (entry: LogEntry, index: number) => boolean {
  const old = new Set(before ?? []);
  const times = new Set((before ?? []).map((e) => e.at));
  const length = before?.length ?? 0;
  return (entry, index) => !old.has(entry) && (index >= length || !times.has(entry.at));
}

/**
 * Gibt neuen Logeinträgen (`newEntries`) den Aufenthaltsort der Gruppe, falls sie keinen eigenen Ort
 * haben (2026-11-14j, *Orte*). Eine Reise bekommt so ihr Ziel: Die Gruppe ist nach ihr dort.
 */
export function stampPlaces(before: readonly LogEntry[] | undefined, campaign: Campaign): Campaign {
  const here = campaign.location;
  if (!here) return campaign;
  const isNew = newEntries(before);
  if (!campaign.log.some((e, i) => isNew(e, i) && e.place === undefined)) return campaign;
  return { ...campaign, log: campaign.log.map((e, i) => (isNew(e, i) && e.place === undefined ? { ...e, place: here } : e)) };
}

/** Neue Logeinträge (`newEntries`) bekommen den heutigen Spieltag, wenn sie noch keinen haben. */
export function stampDays(before: readonly LogEntry[] | undefined, campaign: Campaign): Campaign {
  const isNew = newEntries(before);
  if (!campaign.log.some((e, i) => isNew(e, i) && e.day === undefined)) return campaign;
  const today = dayOf(campaign);
  return { ...campaign, log: campaign.log.map((e, i) => (isNew(e, i) && e.day === undefined ? { ...e, day: today } : e)) };
}
