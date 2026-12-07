import { describe, expect, it } from 'vitest';
import { book, createDemoCampaign, isSystemDestination, startFlight, systemJourneyBlocker, travelInSystem } from '../model';
import { fixedClock } from '../model/testing';
import { liftoffOf, liftoffView } from './liftoff';

const clock = fixedClock();

describe('Startbühne (2026-12-07j)', () => {
  const campaign = book(createDemoCampaign(clock), 'income', 5_000_000, clock);
  const from = campaign.location!.world;

  it('„Starten“ verlässt den Planeten: Systemflug mit dem Schiff der Gruppe', () => {
    const flying = startFlight(campaign, from, clock);
    const lift = liftoffOf(campaign, flying);
    expect(lift).toMatchObject({ kind: 'flight', from, ship: flying.flight!.party });
    expect(liftoffView(flying, { ...lift!, id: 1 })).toMatchObject({ title: 'Kestrel startet von Kessra', sub: 'Systemflug' });
  });

  it('Eine Reise im System mit dem eigenen Schiff bricht vom Planeten auf; aus dem Flug heraus nicht', () => {
    const to = campaign.hexes[0]!.worlds.find((w) => w.id !== from && isSystemDestination(w) && systemJourneyBlocker(campaign, w.id, 'ship') === undefined)!;
    const away = travelInSystem(campaign, to.id, 'ship', clock);
    const lift = liftoffOf(campaign, away);
    expect(lift).toMatchObject({ kind: 'system', from, to: to.id });
    expect(liftoffView(away, { ...lift!, id: 2 }).sub).toBe(`Reise nach ${to.name ?? to.id}`);
    const flying = startFlight(campaign, from, clock);
    expect(liftoffOf(flying, { ...flying, log: [...flying.log, away.log.at(-1)!] })).toBeUndefined();
    // Nichts Neues: keine Bühne.
    expect(liftoffOf(campaign, campaign)).toBeUndefined();
  });
});
