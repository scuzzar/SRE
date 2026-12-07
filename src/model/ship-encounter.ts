import type { Campaign } from './campaign';
import { DomainError } from './errors';
import { activeFlight, endFlight, flightStartBlocker, flightTime, launchWorld, partyIndexOf, sceneOf, sphereLeft } from './flight';
import type { Journey, SystemJourney } from './log';
import type { Clock, Random } from './ports';
import type { Dice } from './rules';
import { activeFoe, battleRunning, nameOfUnit } from './space-combat';
import type { SpaceBattleEnd } from './log';
import { shipJourneyBlocker, travelShip } from './travel';
import { systemJourneyBlocker, travelInSystem } from './system-journey';

// Schiffsbegegnungen bei Abreise und Ankunft (Domänenmodell 2026-11-22b; SR 42, SE 13 in
// docs/regeln-schiffe.md unter *Schiffsbegegnungen im System*).

/**
 * Hängt den Begegnungswurf der Ankunft ohne Schiff an die letzte Reise (2026-11-22b): an die Reise
 * bzw. Reise im System, mit der die Gruppe eben angekommen ist.
 */
export function recordArrivalRoll(campaign: Campaign, dice: Dice): Campaign {
  const index = campaign.log.findLastIndex((e) => e.kind === 'journey' || e.kind === 'systemJourney');
  if (index < 0) throw new DomainError('Es gibt keine Reise, an der der Wurf stehen könnte.');
  const entry = campaign.log[index] as Journey | SystemJourney;
  return { ...campaign, log: campaign.log.map((e, i) => (i === index ? { ...entry, arrivalRoll: dice } : e)) };
}

/** Warum der Knopf „Schiffsbegegnung“ im Bereich Begegnung gerade nichts würfeln kann; `undefined`, wenn er kann (2026-11-22b). */
export function manualEncounterBlocker(campaign: Campaign): string | undefined {
  if (campaign.flight !== undefined) return undefined;
  const world = launchWorld(campaign);
  if (world === undefined) return 'Die Gruppe hat kein Schiff.';
  return flightStartBlocker(campaign, world);
}

/** Was der Knopf der Weiterreise im Systemflug tut: springen oder im System reisen, und wohin. */
export function departureOf(campaign: Campaign): { readonly kind: 'jump' | 'system'; readonly to: string } | undefined {
  const departure = campaign.flight?.departure;
  if (departure?.jumpTo !== undefined) return { kind: 'jump', to: departure.jumpTo };
  if (departure?.travelTo !== undefined) return { kind: 'system', to: departure.travelTo };
  return undefined;
}

/**
 * Warum die Gruppe aus dem Systemflug jetzt nicht nach `to` springen kann; `undefined`, wenn sie kann
 * (2026-12-07f). Ohne Begegnung springt sie von überall, ohne DM auf den Fehlsprung: Man nimmt an, sie
 * fliegt vorher aus der Einflusssphäre. Ist ein fremdes Schiff da, muss sie erst wirklich hinaus,
 * über 100 Durchmesser jedes Körpers. Sonst gilt alles, was beim Sprung von der Welt gilt.
 */
export function flightJumpBlocker(campaign: Campaign, to: string): string | undefined {
  const flight = activeFlight(campaign);
  const own = flight.units[partyIndexOf(flight)];
  if (own === undefined) return 'Das Schiff der Gruppe fliegt nicht mit.';
  if (own.crashed) return 'Das Schiff der Gruppe ist aufgeschlagen.';
  if (battleRunning(campaign)) {
    const left = sphereLeft(sceneOf(campaign.hexes, flight.world), own.position, flightTime(campaign, flight));
    if (left > 0) return `In der Begegnung erst aus der Einflusssphäre: noch ${Math.ceil(left).toLocaleString('de-DE')} km bis 100 Durchmesser.`;
  }
  return shipJourneyBlocker(endFlight(campaign), to);
}

/** Warum das eigene Schiff jetzt nicht nach `to` springen kann: aus dem Systemflug oder von der Welt. */
export function shipJumpBlocker(campaign: Campaign, to: string): string | undefined {
  return campaign.flight === undefined ? shipJourneyBlocker(campaign, to) : flightJumpBlocker(campaign, to);
}

/**
 * Die Gruppe springt aus dem Systemflug nach `to` (2026-12-07f), ohne Wurf beim Start und ohne DM
 * der Sprunggrenzen. Der Systemflug endet; ein fremdes Schiff bleibt zurück.
 */
export function jumpFromFlight(campaign: Campaign, to: string, random: Random, clock: Clock): Campaign {
  const blocker = flightJumpBlocker(campaign, to);
  if (blocker) throw new DomainError(blocker);
  return travelShip(leaveFlight(campaign, clock), to, random, clock);
}

/** Der Systemflug endet für die Weiterreise: Ein fremdes Schiff, das noch da ist, bleibt zurück (Ausgang *abgereist*). */
function leaveFlight(campaign: Campaign, clock: Clock): Campaign {
  let result = campaign;
  for (const u of activeFlight(campaign).units) {
    if (!activeFoe(campaign, u)) continue;
    const entry: SpaceBattleEnd = { kind: 'spaceBattleEnd', at: clock.now(), day: result.day, foe: nameOfUnit(campaign, u), outcome: 'departed' };
    result = { ...result, log: [...result.log, entry] };
  }
  return endFlight(result);
}

/** Warum die unterbrochene Reise jetzt nicht weitergehen kann; `undefined`, wenn sie kann. */
export function departureBlocker(campaign: Campaign): string | undefined {
  const departure = departureOf(campaign);
  if (departure === undefined) return 'Dieser Systemflug unterbrach keine Reise.';
  if (departure.kind === 'jump') return flightJumpBlocker(campaign, departure.to);
  const own = activeFlight(campaign).units[partyIndexOf(activeFlight(campaign))];
  if (own?.crashed) return 'Das Schiff der Gruppe ist aufgeschlagen.';
  return systemJourneyBlocker(endFlight(campaign), departure.to, 'ship');
}

/**
 * Die unterbrochene Reise geht aus dem Systemflug weiter (2026-11-22b): „Springen nach …“ bzw.
 * „Reisen nach …“, ohne neuen Wurf beim Start. Der Sprung folgt `jumpFromFlight` (2026-12-07f):
 * ohne DM, in einer Begegnung erst außerhalb der Einflusssphäre. Der Systemflug endet; ein fremdes
 * Schiff bleibt zurück.
 */
export function departFromFlight(campaign: Campaign, random: Random, clock: Clock): Campaign {
  const blocker = departureBlocker(campaign);
  if (blocker) throw new DomainError(blocker);
  const departure = departureOf(campaign)!;
  if (departure.kind === 'jump') return jumpFromFlight(campaign, departure.to, random, clock);
  return travelInSystem(leaveFlight(campaign, clock), departure.to, 'ship', clock);
}
