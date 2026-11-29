// Die Fahrt im Log (siehe docs/modell/logistik.md, *Fahrt*): welche Einträge zu ihr gehören und wo die
// Gruppe gereist ist. Begegnungen unterwegs würfelt der Spieler selbst (Owner, 29. November 2026).

import type { Campaign } from './campaign';
import type { LogEntry } from './log';
import { placeCell } from './place';

/**
 * Ob ein Logeintrag zur Reise gehört: ein Reisetag. Den Begegnungstest würfelt seit dem 29. November 2026
 * der Spieler selbst; er ist ein Ereignis des Ortes wie jeder andere.
 */
export function isTravelEntry(log: readonly LogEntry[], index: number): boolean {
  return log[index]?.kind === 'tripDay';
}

/**
 * Wo die Gruppe auf dieser Welt gereist ist, aus dem Log: je Reisetag eine Strecke vom Ort davor (dem
 * letzten Eintrag mit Feld auf dieser Welt) zum erreichten Feld. Ohne Eintrag davor fehlt das erste Stück.
 */
export function travelTrace(campaign: Campaign, world: string): readonly (readonly [number, number])[] {
  const segments: [number, number][] = [];
  let last: number | undefined;
  campaign.log.forEach((entry) => {
    if (entry.place?.world !== world) return;
    const cell = placeCell(campaign.hexes, entry.place);
    if (cell === undefined) return;
    if (entry.kind === 'tripDay' && last !== undefined && last !== cell) segments.push([last, cell]);
    last = cell;
  });
  return segments;
}
