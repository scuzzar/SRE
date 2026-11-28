import { describe, expect, it } from 'vitest';
import { book, createCampaign, type Campaign, type Random } from '../model';
import { atStarport, countingKeys, fixedClock, fixedRandom, memoryDownload, memoryRepository } from '../model/testing';
import { GameController } from './game';

async function started(random: Random = fixedRandom(), repository = memoryRepository(), download = memoryDownload()) {
  const game = new GameController({ repository, random, clock: fixedClock(), download, keys: countingKeys() });
  await game.init();
  await game.whenSaved();
  return { game, repository, download };
}

/** Geld in die Gruppenkasse, das eine Schiff kostet. */
const fund = (game: GameController, cr: number) => game.book('income', cr, 'Testgeld');

/** Der Tag vergeht um 30: fünf Kurzurlaube zu je 6 Tagen. */
/** Wartet, bis geladene Deckpläne angekommen sind. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Was die Yacht „Kestrel“ der Demo neu beim Verkauf bringt: 90 % von Cr51.060.000 (2026-11-28c); ihr Beiboot hat Preis 0. */
const KESTREL_SALE = 45_954_000;

const passMonth = (game: GameController) => {
  for (let i = 0; i < 5; i++) game.passDays(6);
};

describe('Bereich Schiff', () => {
  it('zeigt das gekaufte Schiff mit seinen Ständen und macht die alte Kasse klein', async () => {
    const { game } = await started();
    game.showScreen('ship');
    fund(game, 40_000_000);
    const before = game.snapshot().ship!.funds;
    game.buyShipDesign('S', 'cash');
    await game.whenSaved();
    const view = game.snapshot();
    expect(view.screen).toBe('ship');
    // Der Kauf verkauft zuerst die Kestrel der Demo (2026-11-28c).
    expect(view.ship?.funds).toBe(before + KESTREL_SALE - 29_430_000);
    expect(view.ship?.ship).toMatchObject({ designCode: 'S', designName: 'Scout/Courier', name: 'Scout/Courier', fuel: 40, fuelMax: 40, cabins: 2, thruster: 'Jump-2 · 2G', computerName: 'Modell/1bis' });
    expect(view.ship?.ship?.computers[0]?.programs.map((p) => `${p.name}:${p.slot}`).join(' ')).toBe('Maneuver:cpu Jump-2:archive Navigation:archive Generate:archive Anti-Hijack:archive Library:archive Target:cpu');
    expect(view.ship?.yard.find((d) => d.designId === 'S')?.owned).toBe(true);
  });

  it('ohne Schiff zeigt der Bereich den Hinweis und die Werft offen', async () => {
    const { game } = await started();
    // Die Demo-Kampagne hat eine Yacht (2026-11-21b); eine neue Kampagne beginnt ohne Schiff.
    game.createCampaign('Ohne Schiff');
    game.showScreen('ship');
    const view = game.snapshot();
    expect(view.ship?.ship).toBeUndefined();
    // Elf Standardentwürfe (der Corsair seit 2026-11-24a, der Seeker aus B4 S. 15 seit 2026-11-24c) und acht Small Craft; ohne Schiff wäre ein Boot eigenständig.
    expect(view.ship?.yard).toHaveLength(19);
    expect(view.ship?.yard.find((d) => d.designId === 'shuttle')).toMatchObject({ smallCraft: true, becomes: 'eigenständig, ohne Mutterschiff' });
  });

  it('ein Small Craft einzeln kaufen: als Beiboot im Laderaum, solange es hineinpasst (2026-11-21c)', async () => {
    const { game } = await started();
    fund(game, 40_000_000);
    // Die Yacht hat 11 t Laderaum: ein Fighter (10 t) passt, ein Launch (20 t) nicht.
    const yard = game.snapshot().ship!.yard;
    expect(game.snapshot().ship!.freeCargo).toBe(11);
    expect(yard.find((d) => d.designId === 'launch')!.blocker).toMatch(/20 t im Laderaum; frei sind 11 t/);
    expect(yard.find((d) => d.designId === 'fighter')).toMatchObject({ becomes: 'Beiboot von Kestrel, im Laderaum (10 t)', blocker: undefined });
    game.buyShipDesign('fighter', 'cash');
    const ship = game.snapshot().ship!.ship!;
    expect(ship.name).toBe('Kestrel');
    expect(ship.cargoMax).toBe(1);
    expect(ship.craft.map((c) => [c.name, c.where])).toEqual([
      ['Beiboot 1', 'an Bord'],
      ['Beiboot 2', 'im Laderaum'],
    ]);
  });

  it('verkauft an Raumhafen C nichts, an B nur Small Craft und ohne Ort gar nichts (SR 29, 2026-11-28)', async () => {
    // Eine Kampagne ohne Schiff, aber mit Geld, die Gruppe auf einer Welt mit dem Raumhafen `port`.
    const at = (port: 'A' | 'B' | 'C' | 'X'): Campaign => atStarport(book(createCampaign([], 'Werft', 'k1'), 'income', 45_000_000, fixedClock()), port);
    const { game } = await started(fixedRandom(), memoryRepository(at('C')));
    game.showScreen('ship');
    const view = game.snapshot().ship!;
    expect(view.yardPlace).toEqual({ name: 'Werftwelt', port: 'C' });
    expect(view.shipsBlocker).toMatch(/Hier gibt es keine Werft/);
    expect(view.craftBlocker).toMatch(/Hier gibt es keine Werft/);
    expect(view.yard.every((d) => !d.affordable)).toBe(true);
    game.buyShipDesign('S', 'cash');
    expect(game.snapshot().ship!.error).toMatch(/Hier gibt es keine Werft/);

    // Raumhafen B: die Standardentwürfe sind gesperrt, die Small Craft nicht.
    const b = await started(fixedRandom(), memoryRepository(at('B')));
    const atB = b.game.snapshot().ship!;
    expect(atB.shipsBlocker).toMatch(/Raumhafen B baut keine Schiffe mit Jump Drive/);
    expect(atB.craftBlocker).toBeUndefined();
    expect(atB.yard.find((d) => d.designId === 'S')?.blocker).toMatch(/Raumhafen B/);
    expect(atB.yard.find((d) => d.designId === 'fighter')?.blocker).toBeUndefined();
    b.game.buyShipDesign('fighter', 'cash');
    expect(b.game.snapshot().ship!.ship?.designId).toBe('fighter');

    // Ohne Aufenthaltsort verkauft die Werft nichts; ihr Ort ist dann leer.
    const off = await started(fixedRandom(), memoryRepository(createCampaign([], 'Ohne Ort', 'k1')));
    expect(off.game.snapshot().ship!.yardPlace).toBeUndefined();
    expect(off.game.snapshot().ship!.shipsBlocker).toMatch(/Die Gruppe ist an keinem Ort/);
    expect(off.game.snapshot().ship!.craftBlocker).toMatch(/Die Gruppe ist an keinem Ort/);
  });

  it('bei der Bank entstehen Kreditsumme, Restschuld und Rate', async () => {
    const { game } = await started();
    fund(game, 10_000_000);
    const before = game.snapshot().ship!.funds;
    game.buyShipDesign('A', 'bank');
    await game.whenSaved();
    const ship = game.snapshot().ship!.ship!;
    expect(ship).toMatchObject({ initialLoan: 74_160_000, monthlyPayment: 154_500 });
    expect(ship.loanBalance).toBe(74_160_000);
    expect(game.snapshot().ship!.funds).toBe(before + KESTREL_SALE - 7_416_000);
  });

  it('ein neues Schiff verkauft das alte', async () => {
    const { game, repository } = await started();
    fund(game, 80_000_000);
    game.buyShipDesign('S', 'cash');
    game.buyShipDesign('A', 'cash');
    await game.whenSaved();
    expect(game.snapshot().ship!.ship?.designId).toBe('A');
    const ships = repository.saved!.ships;
    // Vorne die Yacht der Demo-Kampagne mit ihrem Beiboot (2026-11-21b), dann die beiden gekauften.
    expect(ships).toHaveLength(4);
    expect(ships[0]).toMatchObject({ name: 'Kestrel', retired: true });
    expect(ships[1]).toMatchObject({ design: 'boat', mother: ships[0]!.id, retired: true });
    expect(ships[2]).toMatchObject({ design: 'S', retired: true });
  });

  it('Bearbeiten, Umbenennen und Treibstoff gehen durch den Bereich', async () => {
    const { game } = await started();
    fund(game, 45_000_000);
    const before = game.snapshot().ship!.funds;
    game.buyShipDesign('A', 'cash');
    game.editShip({ name: 'Eiserne Meridian', fuel: 18 });
    game.buyFuelTons(10);
    game.renameShip('Eiserne Meridian II');
    await game.whenSaved();
    const ship = game.snapshot().ship!.ship!;
    expect(ship).toMatchObject({ name: 'Eiserne Meridian II', fuel: 28, fuelMax: 30 });
    expect(game.snapshot().ship!.funds).toBe(before + KESTREL_SALE - 37_080_000 - 5_000);
    // Was die Regeln nicht zulassen, steht im Bereich statt im Spielstand.
    game.buyFuelTons(20);
    expect(game.snapshot().ship!.error).toMatch(/fasst noch 2/);
    expect(game.snapshot().ship!.ship!.fuel).toBe(28);
  });

  it('die Bank hebt die Rate von selbst ein, sobald die Zeit fällig ist', async () => {
    const { game } = await started();
    fund(game, 10_000_000);
    game.buyShipDesign('A', 'bank');
    passMonth(game);
    await game.whenSaved();
    const ship = game.snapshot().ship!.ship!;
    expect(ship.loanBalance).toBe(74_160_000 - 154_500);
    const paid = game.snapshot().shop!.bookings.find((b) => b.kind === 'ship' && b.amount === -154_500);
    expect(paid).toBeDefined();
  });

  it('ohne Deckung bleibt die Rate als Hinweis in der Kasse', async () => {
    const { game } = await started();
    // Ohne die Kestrel, sonst füllt ihr Verkauf die Kasse.
    game.retireShip();
    // Ohne das Startkapital der Demo: genau die Anzahlung in der Kasse.
    game.book('expense', 10_000_000, 'Startkapital weg');
    fund(game, 7_416_000);
    game.buyShipDesign('A', 'bank');
    passMonth(game);
    await game.whenSaved();
    const booking = game.snapshot().shop!.bookings.find((b) => b.text === 'Rate nicht bezahlt');
    expect(booking).toMatchObject({ kind: 'ship', amount: 0, ship: 'Free Trader' });
    // Die Restschuld sinkt nur mit jeder bezahlten Rate (modell/schiffe.md, *Erwerb*).
    expect(game.snapshot().ship!.ship!.loanBalance).toBe(74_160_000);
  });
});

describe('Deckpläne im Bereich Schiff', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';

  it('legen Bilder auf die freien Plätze und bleiben auf dem Gerät', async () => {
    const { game, repository } = await started();
    fund(game, 45_000_000);
    game.buyShipDesign('A', 'cash');
    await game.whenSaved();
    await game.addDeckPlan(png);
    await game.addDeckPlan(png.replace('=', 'A'));
    expect(game.snapshot().ship!.deckPlans.map((p) => p.name)).toEqual(['Deck A', 'Deck B']);
    expect(game.snapshot().ship!.freeDeckSlots).toBe(1);
    expect(repository.deckPlans).toHaveLength(2);
    expect(repository.deckPlans[0]).toMatchObject({ design: 'A', name: 'Deck A' });
    // Ins Kampagnenarchiv reisen die Pläne nicht.
    expect(JSON.stringify(repository.saved)).not.toContain('deckPlans');
  });

  it('sind drei belegt, sagt der Bereich warum', async () => {
    const { game } = await started();
    fund(game, 45_000_000);
    game.buyShipDesign('A', 'cash');
    for (let i = 0; i < 3; i++) await game.addDeckPlan(`${png}${i}`);
    expect(game.snapshot().ship!.freeDeckSlots).toBe(0);
    await game.addDeckPlan(`${png}x`);
    expect(game.snapshot().ship!.error).toMatch(/Mehr als 3/);
    expect(game.snapshot().ship!.deckPlans).toHaveLength(3);
  });

  it('ein entfernter Plan ist auch auf dem Gerät weg', async () => {
    const { game, repository } = await started();
    fund(game, 45_000_000);
    game.buyShipDesign('A', 'cash');
    await game.addDeckPlan(png);
    expect(game.snapshot().ship!.deckPlans).toHaveLength(1);
    await game.removeDeckPlan('Deck A');
    expect(game.snapshot().ship!.deckPlans).toHaveLength(0);
    expect(repository.deckPlans).toHaveLength(0);
  });

  it('ein Bild von der alten Werft bleibt, wenn die Gruppe denselben Entwurf kauft', async () => {
    const repository = memoryRepository();
    repository.deckPlans.push({ key: 'k-alt', design: 'A', name: 'Deck A', image: png });
    const { game } = await started(fixedRandom(), repository);
    fund(game, 45_000_000);
    game.buyShipDesign('A', 'cash');
    // Der Entwurf ist jetzt aktiv; der Plan des Geräts kommt beim nächsten Blick in den Bereich.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(game.snapshot().ship!.deckPlans.map((p) => p.name)).toEqual(['Deck A']);
  });

  it('bleiben beim Wechsel zwischen Kampagnen mit demselben Entwurf zu sehen', async () => {
    // Beide Kampagnen stehen an Raumhafen A; gekauft wird nur an einer Werft (SR 29).
    const repository = memoryRepository(atStarport(createCampaign([], 'Erste', 'k1')), atStarport(createCampaign([], 'Zweite', 'k2')));
    const { game } = await started(fixedRandom(), repository);
    const first = game.snapshot().campaign.id;
    fund(game, 45_000_000);
    game.buyShipDesign('A', 'cash');
    await game.addDeckPlan(png);
    const second = 'k2';
    game.openCampaign(second);
    fund(game, 45_000_000);
    game.buyShipDesign('A', 'cash');
    await tick();
    expect(game.snapshot().ship!.deckPlans.map((p) => p.name)).toEqual(['Deck A']);
    game.openCampaign(first);
    await tick();
    expect(game.snapshot().ship!.deckPlans.map((p) => p.name)).toEqual(['Deck A']);
    game.openCampaign(second);
    await tick();
    expect(game.snapshot().ship!.deckPlans.map((p) => p.name)).toEqual(['Deck A']);
    expect(repository.deckPlans).toHaveLength(1);
  });

  it('ein neues Bild überschreibt nie einen Plan, der noch lädt', async () => {
    const repository = memoryRepository();
    repository.deckPlans.push({ key: 'k-alt', design: 'A', name: 'Deck A', image: png });
    const { game } = await started(fixedRandom(), repository);
    fund(game, 45_000_000);
    game.buyShipDesign('A', 'cash');
    // Noch bevor die Pläne des Entwurfs geladen sind, kommt ein Bild dazu.
    await game.addDeckPlan(`${png}neu`);
    await tick();
    expect(repository.deckPlans.map((p) => [p.name, p.image])).toEqual([
      ['Deck A', png],
      ['Deck B', `${png}neu`],
    ]);
    expect(game.snapshot().ship!.deckPlans.map((p) => p.name)).toEqual(['Deck A', 'Deck B']);
  });

  it('Nichtbilder weist der Bereich ab', async () => {
    const { game } = await started();
    fund(game, 45_000_000);
    game.buyShipDesign('A', 'cash');
    await game.addDeckPlan('data:text/plain,hallo');
    expect(game.snapshot().ship!.error).toMatch(/Bild/);
  });
});
