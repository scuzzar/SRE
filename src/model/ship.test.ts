import { describe, expect, it } from 'vitest';
import {
  activeShip,
  addShip,
  book,
  buyFuel,
  buyShip,
  chooseShipGain,
  createCampaign,
  freeDeckSlot,
  nextDeckSlot,
  fundsOf,
  gainShip,
  monthlyPaymentOf,
  pendingShipGain,
  renameShip,
  resolveShipGains,
  shipOf,
  standardSoftware,
  updateShip,
  without,
  type Campaign,
  type CareerRoll,
  type DeckPlan,
} from '.';
import { fixedClock, atStarport } from './testing';

const clock = fixedClock();
// Gekauft wird nur an einer Werft (SR 29): die Testgruppe steht an Raumhafen A.
const base = atStarport(createCampaign());

/** Aus der Gruppenkasse, was der Test braucht. */
const withFunds = (cr: number): Campaign => (cr === 0 ? base : book(base, 'income', cr, clock, 'Testgeld'));

/** Ein Vorteile-Wurf, der ein Schiff anbietet: Scout (schuldenfrei) oder Merchant (mit Kredit). */
const shipRoll = (gained: string, choice?: CareerRoll['shipChoice']): CareerRoll => ({ kind: 'benefit', dice: [6], dm: 0, gained, ...(choice === undefined ? {} : { shipChoice: choice }) });

const withRolls = (campaign: Campaign, rolls: readonly CareerRoll[]): Campaign => ({ ...campaign, generation: { career: { rolls, worlds: [] } } });

describe('Schiffe der Kampagne', () => {
  it('ein neues Schiff kommt vom Standardentwurf: voller Tank, Standardsoftware, Preis des Entwurfs', () => {
    const added = addShip(base, 'A', undefined);
    expect(added.ship).toMatchObject({ id: 's1', design: 'A', name: 'Free Trader', fuel: 30, price: 37_080_000, retired: false });
    expect(added.ship.initialLoan).toBeUndefined();
    expect(added.ship.software.map((s) => s.program)).toEqual(['maneuver', 'jump-1', 'navigation', 'generate', 'anti-hijack', 'library']);
    expect(shipOf(added.campaign)).toEqual(added.ship);
  });

  it('das Standardprogramm folgt der Sprungzahl des Entwurfs', () => {
    expect(standardSoftware('S').map((s) => s.program)).toContain('jump-2');
  });

  it('kommt eines hinzu, wird das bisher aktive ausgeblendet; /ship ist nur das neue', () => {
    const first = addShip(base, 'S', undefined).campaign;
    const second = addShip(first, 'A', undefined);
    expect(second.campaign.ships).toHaveLength(2);
    expect(second.campaign.ships[0]!.retired).toBe(true);
    expect(activeShip(second.campaign).id).toBe('s2');
  });
});

describe('Werft', () => {
  it('bar kostet den vollen Preis als Schiffs-Buchung, ohne Schuld', () => {
    const bought = buyShip(withFunds(40_000_000), 'S', 'cash', clock);
    expect(fundsOf(bought)).toBe(40_000_000 - 29_430_000);
    const ship = activeShip(bought);
    expect(ship.initialLoan).toBeUndefined();
    expect(ship.fuel).toBe(40);
    expect(bought.bookings.at(-1)).toMatchObject({ kind: 'ship', forShip: ship.id, amount: -29_430_000 });
  });

  it('bei der Bank: 20 % Anzahlung, doppelte Kreditsumme, die erste Rate am Monatsende vier Wochen später', () => {
    const bought = buyShip(withFunds(10_000_000), 'A', 'bank', clock);
    expect(fundsOf(bought)).toBe(10_000_000 - 7_416_000);
    expect(activeShip(bought)).toMatchObject({ initialLoan: 74_160_000, loanBalance: 74_160_000, nextPaymentDay: base.day + 28 });
    expect(monthlyPaymentOf(activeShip(bought))).toBe(154_500);
  });

  it('ohne Geld in der Kasse stoppt die Werft bei der Buchung', () => {
    expect(() => buyShip(base, 'A', 'cash', clock)).toThrow(/Gruppenkasse/);
    expect(() => buyShip(base, 'A', 'bank', clock)).toThrow(/Gruppenkasse/);
  });

  // Die neue Kaufregel (SR 29, *Wo gekauft wird*, 2026-11-28): der Raumhafen des Aufenthaltsorts entscheidet.
  it('an Raumhafen A gibt es alles, an B nur Small Craft', () => {
    expect(activeShip(buyShip(withFunds(40_000_000), 'S', 'cash', clock)).design).toBe('S');
    expect(activeShip(buyShip(withFunds(30_000_000), 'fighter', 'cash', clock)).design).toBe('fighter');
    const b = atStarport(withFunds(40_000_000), 'B');
    expect(activeShip(buyShip(b, 'fighter', 'cash', clock)).design).toBe('fighter');
    expect(() => buyShip(b, 'S', 'cash', clock)).toThrow(/Raumhafen B baut keine Schiffe mit Jump Drive/);
    expect(() => buyShip(b, 'S', 'bank', clock)).toThrow(/Raumhafen B baut keine Schiffe mit Jump Drive/);
  });

  it('an Raumhafen C und ohne Ort verkauft die Werft nichts', () => {
    expect(() => buyShip(atStarport(withFunds(40_000_000), 'C'), 'S', 'cash', clock)).toThrow(/Hier gibt es keine Werft/);
    expect(() => buyShip(atStarport(withFunds(40_000_000), 'C'), 'fighter', 'cash', clock)).toThrow(/Hier gibt es keine Werft/);
    const nowhere = without(withFunds(40_000_000), 'location');
    expect(() => buyShip(nowhere, 'S', 'cash', clock)).toThrow(/Die Gruppe ist an keinem Ort/);
    expect(() => buyShip(nowhere, 'fighter', 'bank', clock)).toThrow(/Die Gruppe ist an keinem Ort/);
  });

  it('die Abmusterung legt ihr Schiff auch ohne Werft an', () => {
    expect(activeShip(addShip(atStarport(base, 'C'), 'S', undefined).campaign).design).toBe('S');
    expect(activeShip(gainShip(without(base, 'location'), 'S', true)).design).toBe('S');
  });
});

describe('Treibstoff', () => {
  const trader = buyShip(withFunds(45_000_000), 'A', 'cash', clock);
  const id = activeShip(trader).id;
  const partly = updateShip(trader, id, { name: activeShip(trader).name, fuel: 18 });

  it('Cr 500 je Tonne aus der Kasse', () => {
    const filled = buyFuel(partly, 10, clock);
    expect(activeShip(filled).fuel).toBe(28);
    expect(fundsOf(filled)).toBe(7_920_000 - 5_000);
    expect(filled.bookings.at(-1)).toMatchObject({ kind: 'ship', forShip: id, amount: -5_000 });
  });

  it('der Tank läuft nicht über, ganze Tonnen zählen', () => {
    expect(() => buyFuel(partly, 13, clock)).toThrow(/fasst noch 12/);
    expect(() => buyFuel(partly, 0, clock)).toThrow(/ganzen Tonnen/);
  });

  it('ohne Geld in der Kasse gibt es keinen Treibstoff', () => {
    const poor = buyShip(withFunds(37_081_000), 'A', 'cash', clock);
    const low = updateShip(poor, activeShip(poor).id, { name: activeShip(poor).name, fuel: 10 });
    expect(() => buyFuel(low, 3, clock)).toThrow(/Gruppenkasse/);
  });
});

describe('Schiffsbogen', () => {
  const scout = buyShip(withFunds(30_000_000), 'S', 'cash', clock);
  const id = activeShip(scout).id;

  it('hält Name, Treibstoff und Fracht in ganzen Tonnen', () => {
    const edited = updateShip(scout, id, { name: 'Keterzelle', fuel: 12 });
    expect(activeShip(edited)).toMatchObject({ name: 'Keterzelle', fuel: 12 });
    expect(() => updateShip(scout, id, { name: '  ', fuel: 12 })).toThrow(/Namen/);
    expect(() => updateShip(scout, id, { name: 'x', fuel: 41 })).toThrow(/fasst 40/);
  });

  it('der Stift benennt um, ohne Tank und Laderaum anzufassen', () => {
    const named = renameShip(scout, id, 'Eiserne Meridian');
    expect(activeShip(named)).toMatchObject({ name: 'Eiserne Meridian', fuel: 40 });
  });
});

describe('Ship-Vorteil der Abmusterung', () => {
  const scoutsRow = 'scouts.benefits.6';
  const merchantsRow = 'merchants.benefits.7';

  it('ohne Schiff legt der Vorteil es an: Scout schuldenfrei, Merchant mit Kreditsumme', () => {
    expect(activeShip(gainShip(base, 'S', true)).initialLoan).toBeUndefined();
    expect(activeShip(gainShip(base, 'A', false))).toMatchObject({ initialLoan: 37_080_000, loanBalance: 37_080_000 });
  });

  it('derselbe Entwurf zahlt die Restschuld ab; die Kreditsumme bleibt', () => {
    const bought = buyShip(withFunds(10_000_000), 'A', 'bank', clock);
    const ship = activeShip(gainShip(bought, 'A', false));
    expect(ship.id).toBe(activeShip(bought).id);
    expect(ship.initialLoan).toBe(74_160_000);
    expect(Object.keys(ship)).not.toContain('loanBalance');
  });

  it('wirkt sofort, wo es kann, und lässt die Wahl beim andern Entwurf offen', () => {
    const acted = resolveShipGains(withRolls(base, [shipRoll(scoutsRow)]));
    expect(activeShip(acted)).toMatchObject({ design: 'S' });
    expect(pendingShipGain(acted)).toBeUndefined();

    const scout = buyShip(withFunds(30_000_000), 'S', 'cash', clock);
    const rolling = withRolls(scout, [shipRoll(merchantsRow)]);
    expect(pendingShipGain(rolling)).toEqual({ design: 'A', debtFree: false });
    expect(resolveShipGains(rolling).ships).toHaveLength(1);
  });

  it('wechseln blendet das alte Schiff aus und legt das neue an', () => {
    const scout = buyShip(withFunds(30_000_000), 'S', 'cash', clock);
    const switched = chooseShipGain(withRolls(scout, [shipRoll(merchantsRow)]), 'switch');
    expect(switched.ships).toHaveLength(2);
    expect(activeShip(switched)).toMatchObject({ design: 'A', initialLoan: 37_080_000 });
    expect(pendingShipGain(switched)).toBeUndefined();
  });

  it('behalten lässt den Vorteil wirkungslos am Wurf stehen', () => {
    const scout = buyShip(withFunds(30_000_000), 'S', 'cash', clock);
    const kept = chooseShipGain(withRolls(scout, [shipRoll(merchantsRow)]), 'keep');
    expect(kept.ships).toHaveLength(1);
    expect(activeShip(kept).design).toBe('S');
    expect(kept.generation?.career.rolls[0]!.shipChoice).toBe('keep');
    expect(pendingShipGain(kept)).toBeUndefined();
  });

  it('ein entschiedener Schiffswurf fragt nie wieder', () => {
    const scout = buyShip(withFunds(30_000_000), 'S', 'cash', clock);
    expect(pendingShipGain(withRolls(scout, [shipRoll(merchantsRow, 'keep')]))).toBeUndefined();
  });
});

describe('Deckpläne', () => {
  const plan = (name: string): DeckPlan => ({ key: `k-${name}`, design: 'A', name, image: 'data:image/png;base64,x' });

  it('sind die Plätze Deck A, B und C; drei je Entwurf sind das Ende', () => {
    expect(freeDeckSlot([])).toBe('Deck A');
    expect(freeDeckSlot([plan('Deck A')])).toBe('Deck B');
    expect(freeDeckSlot([plan('Deck B')])).toBe('Deck A');
    expect(() => freeDeckSlot([plan('Deck A'), plan('Deck B'), plan('Deck C')])).toThrow(/Mehr als 3/);
  });

  it('nach dem Abgleich zählen auch Pläne auf Deck D: drei sind drei, auch wenn Deck C frei ist', () => {
    expect(() => freeDeckSlot([plan('Deck A'), plan('Deck B'), plan('Deck D')])).toThrow(/Mehr als 3/);
    expect(freeDeckSlot([plan('Deck A'), plan('Deck D')])).toBe('Deck B');
  });

  it('der nächste Platz für „beide behalten“ geht nach Deck C weiter', () => {
    expect(nextDeckSlot([])).toBe('Deck A');
    expect(nextDeckSlot(['Deck A', 'Deck C'])).toBe('Deck B');
    expect(nextDeckSlot(['Deck A', 'Deck B', 'Deck C'])).toBe('Deck D');
  });
});
