import { describe, expect, it } from 'vitest';
import { createCampaign, type Campaign } from './campaign';
import { burdenOf, capacityOf, vehicleCargoOf } from './stash';

describe('Zuladung der Fahrzeuge (2026-12-08)', () => {
  const base = createCampaign();
  const strength = capacityOf(base);

  it('ein eigenes Fahrzeug im Gepäck erhöht die Traglast um seine Zuladung, je Stück', () => {
    const c: Campaign = { ...base, stash: [...base.stash, { of: 'vehicle-air-raft', count: 2 }] };
    expect(vehicleCargoOf(c)).toBe(8000);
    expect(capacityOf(c)).toBe(strength + 8000);
  });

  it('ein abgestelltes Fahrzeug trägt nichts, ebenso eines ohne Zuladung', () => {
    const c: Campaign = {
      ...base,
      stash: [...base.stash, { of: 'vehicle-ground-car', count: 1, leftAt: { world: '0101' } }, { of: 'vehicle-grav-belt', count: 1 }],
    };
    expect(vehicleCargoOf(c)).toBe(0);
    expect(capacityOf(c)).toBe(strength);
  });

  it('ohne lebenden SC bleibt die Belastung 0, auch mit Fahrzeug', () => {
    const c: Campaign = { ...base, characters: [], stash: [{ of: 'vehicle-ground-car', count: 1 }] };
    expect(capacityOf(c)).toBe(250);
    expect(burdenOf(c)).toBe(0);
  });
});
