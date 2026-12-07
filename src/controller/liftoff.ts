import { hexById, hexIdOfWorld, isWorld, worldById, worldOf, type Campaign } from '../model';
import { systemLook, type WorldLook } from './world-view';

// Die Startbühne (Owner, 7. Dezember 2026, 2026-12-07j; GUI-Handbuch *Startbühne*): Verlässt die Gruppe
// den Planeten, zeigt die App kurz, wie ihr Schiff von ihm aufsteigt.

/** Ein Abflug vom Planeten, den die Startbühne zeigt; `id` zählt, damit zwei Abflüge hintereinander je eine Bühne bekommen. */
export interface Liftoff {
  readonly id: number;
  readonly kind: 'flight' | 'jump' | 'system';
  /** Das Schiff der Gruppe; fehlt bei einer Passage oder einem Ticket. */
  readonly ship: string | undefined;
  /** Die Welt, die die Gruppe verlässt. */
  readonly from: string;
  /** Das Ziel einer Reise: Feld eines Sprungs bzw. Welt einer Reise im System. */
  readonly to: string | undefined;
}

/** Was die Startbühne zeigt. */
export interface LiftoffView {
  readonly id: number;
  readonly title: string;
  readonly sub: string;
  readonly look: WorldLook | undefined;
}

/**
 * Ob mit dem Schritt von `before` zu `after` die Gruppe den Planeten verlässt (2026-12-07j): ein Systemflug
 * beginnt auf dem Planeten („Starten“, auch eine Begegnung beim Start), oder eine Reise bricht von ihm auf
 * (Sprung, Reise im System, mit eigenem Schiff, Beiboot, Passage oder Ticket). Wer schon im Systemflug ist,
 * ist nicht mehr auf dem Planeten; eine Begegnung bei der Ankunft ist kein Abflug.
 */
export function liftoffOf(before: Campaign | undefined, after: Campaign): Omit<Liftoff, 'id'> | undefined {
  if (before === undefined || before.id !== after.id || before.flight !== undefined) return undefined;
  const from = before.location?.world;
  if (from === undefined) return undefined;
  const added = after.log.slice(before.log.length);
  if (added.some((e) => e.kind === 'spaceBattle' && e.occasion === 'arrival')) return undefined;
  const trip = added.find((e) => e.kind === 'journey' || e.kind === 'systemJourney');
  if (trip?.kind === 'journey') return { kind: 'jump', ship: trip.ship, from, to: trip.to };
  if (trip?.kind === 'systemJourney') return { kind: 'system', ship: trip.ship, from, to: trip.to };
  if (after.flight !== undefined) return { kind: 'flight', ship: after.flight.party, from, to: undefined };
  return undefined;
}

/** Text und Bild der Startbühne. */
export function liftoffView(campaign: Campaign, liftoff: Liftoff): LiftoffView {
  const world = worldById(campaign.hexes, liftoff.from);
  const hex = hexById(campaign.hexes, hexIdOfWorld(liftoff.from));
  const fromName = world?.name ?? liftoff.from;
  const ship = campaign.ships.find((s) => s.id === liftoff.ship)?.name;
  const to = liftoff.to;
  const toName = to === undefined ? undefined : (worldById(campaign.hexes, to)?.name ?? (isWorld(hexById(campaign.hexes, to)) ? worldOf(campaign.hexes, to).name : to));
  const title = ship === undefined ? `Abflug von ${fromName}` : `${ship} startet von ${fromName}`;
  const sub = liftoff.kind === 'flight' ? 'Systemflug' : liftoff.kind === 'jump' ? `Sprung nach ${toName}` : `Reise nach ${toName}`;
  return { id: liftoff.id, title, sub, look: world && hex && isWorld(hex) ? systemLook(hex, world) : undefined };
}
