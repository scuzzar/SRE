import type { EncounterEndItem, LogItem, TimeItem, TripDayItem } from '../../controller';

/** Was zu einem Kampf gehört und im Log zu einer Zeile gefaltet wird (Owner, 28. November 2026). */
export const COMBAT_KINDS: ReadonlySet<LogItem['kind']> = new Set(['attack', 'damage', 'spaceBattle', 'spaceAttack', 'ordnanceLaunch', 'missileStrike', 'damageControl', 'spaceBattleEnd']);

/** Was unterwegs geschah, für die Zeile einer Reise (Owner, 29. November 2026): „3 Begegnungen · 1 Kampf · 1 NSC gestorben“. */
export function travelStats(items: readonly LogItem[]): string {
  const encounters = items.filter((t) => t.kind === 'encounterStart').length;
  const ends = items.filter((t): t is EncounterEndItem => t.kind === 'encounterEnd');
  const fights = ends.filter((t) => t.fought).length + items.filter((t) => t.kind === 'spaceBattle').length;
  const npcsDead = ends.reduce((sum, t) => sum + t.npcsDead, 0);
  const pcsDead = ends.reduce((sum, t) => sum + t.dead.length, 0);
  return [
    encounters === 0 ? '' : `${encounters} ${encounters === 1 ? 'Begegnung' : 'Begegnungen'}`,
    fights === 0 ? '' : `${fights} ${fights === 1 ? 'Kampf' : 'Kämpfe'}`,
    npcsDead === 0 ? '' : `${npcsDead} NSC gestorben`,
    pcsDead === 0 ? '' : `${pcsDead} SC gestorben`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Vergangene Zeit in einer Zeile (2026-11-28): „6 Tage vergangen“, rechts bis wann. */
export function timeSummary(items: readonly LogItem[]): { readonly head: string; readonly result: string } {
  const times = items.filter((t): t is TimeItem => t.kind === 'time');
  const total = times.reduce((sum, t) => sum + t.days, 0);
  return { head: `${total} ${total === 1 ? 'Tag' : 'Tage'} vergangen`, result: `bis ${times.at(-1)?.to ?? ''}` };
}

/** Ein Kampf in einer Zeile (2026-11-28): „Kampf · 7 Angriffe“, rechts die Treffer oder das Ende des Raumkampfs. */
export function combatSummary(items: readonly LogItem[]): { readonly head: string; readonly result: string } {
  const attacks = items.filter((t) => t.kind === 'attack' || t.kind === 'spaceAttack');
  const hits = attacks.filter((t) => (t.kind === 'attack' ? t.success : t.kind === 'spaceAttack' && t.hit)).length;
  const end = items.findLast((t) => t.kind === 'spaceBattleEnd');
  return { head: `Kampf · ${attacks.length} ${attacks.length === 1 ? 'Angriff' : 'Angriffe'}`, result: end?.kind === 'spaceBattleEnd' ? end.outcome : `${hits} Treffer` };
}

/**
 * Der Teil einer Reise in einem Feld (Owner, 29. November 2026: „Durchreise – Ziel xy“): links
 * „Durchreise“, rechts das Ziel der ganzen Reise, darunter was hier geschah.
 */
export function passSummary(whole: readonly LogItem[], part: readonly LogItem[]): { readonly head: string; readonly result: string; readonly stats: string } {
  const start = whole.find((t) => t.kind === 'journey' || t.kind === 'systemJourney');
  const lastDay = whole.findLast((t): t is TripDayItem => t.kind === 'tripDay');
  const to = start !== undefined && (start.kind === 'journey' || start.kind === 'systemJourney') ? start.to : (lastDay?.where ?? '');
  return { head: start !== undefined ? 'Durchreise · Reise' : 'Durchreise · Fahrt', result: to === '' ? '' : `Ziel ${to}`, stats: travelStats(part) };
}

/** Eine Reise oder Fahrt in einer Zeile (2026-11-29b): „Reise · Kessra → Regina“, rechts angekommen oder unterwegs, darunter was geschah. */
export function travelSummary(items: readonly LogItem[]): { readonly head: string; readonly result: string; readonly stats: string } {
  const start = items.find((t) => t.kind === 'journey' || t.kind === 'systemJourney');
  const tripDays = items.filter((t): t is TripDayItem => t.kind === 'tripDay');
  const lastDay = tripDays.at(-1);
  const stats = travelStats(items);
  if (start !== undefined && (start.kind === 'journey' || start.kind === 'systemJourney')) {
    const arrived = items.some((t) => t.kind === 'arrival') || start.arrived;
    const result = arrived ? 'angekommen' : start.left === undefined ? 'unterwegs' : `unterwegs · noch ${start.left === 1 ? '1 Tag' : `${start.left} Tage`}`;
    return { head: `${start.kind === 'journey' ? 'Reise' : 'Reise im System'} · ${start.from} → ${start.to}`, result, stats };
  }
  return { head: `Fahrt · ${tripDays.length} ${tripDays.length === 1 ? 'Reisetag' : 'Reisetage'}`, result: lastDay === undefined ? '' : lastDay.arrived ? `angekommen: ${lastDay.where}` : `bis ${lastDay.where}`, stats };
}
