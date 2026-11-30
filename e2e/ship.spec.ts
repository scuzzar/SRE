import { expect, test, type Locator, type Page } from '@playwright/test';
import { openPeople, openSector, land, schwererLauf, wuerfelgleich } from './layout';

/** Ein Bild aus dem Browser, als Datei für das Feld: `type` PNG oder JPEG, in der Größe `width` × `height`. */
async function picture(page: Page, width: number, height: number, type: 'image/png' | 'image/jpeg'): Promise<Buffer> {
  const base64 = await page.evaluate(
    ({ width, height, type }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d')!;
      const gradient = context.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, '#2a6');
      gradient.addColorStop(1, '#fd4');
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
      return canvas.toDataURL(type, 0.95).split(',')[1]!;
    },
    { width, height, type },
  );
  return Buffer.from(base64, 'base64');
}

/** Öffnet den Bereich Schiff; im Desktop-Modus schlösse ein zweiter Klick auf den offenen Bereich das Panel. */
async function openTab(page: Page, name: string) {
  const tab = page.getByRole('navigation', { name: 'Bereiche' }).getByRole('button', { name, exact: true });
  if ((await tab.getAttribute('aria-current')) !== 'page') await tab.click();
}

/**
 * Geld in die Kasse und einen Scout/Courier bar kaufen; der Bereich Schiff bleibt offen. Die
 * Demo-Kampagne hat schon die Yacht „Kestrel“ (2026-11-21b), darum heißt der Knopf dann nur „Werft“ und
 * die Werft öffnet im Reiter Mein Schiff – der Scout liegt im Reiter Schiffe (2026-11-28).
 * Gekauft wird nur an Raumhafen A: steht die Gruppe an keinem Ort, würfelt sie sich erst eine Welt.
 */
async function buyScout(page: Page) {
  await openPeople(page, 'Kasse');
  await page.getByRole('spinbutton').first().fill('30000000');
  await page.getByRole('button', { name: 'Einnahme buchen' }).click();
  await openTab(page, 'Schiff');
  let yard = await openYard(page);
  if (await yard.locator('.lock-hint').isVisible()) {
    await yard.getByRole('button', { name: 'Werft schließen' }).click();
    await weltMitHafen(page, 'A');
    await openTab(page, 'Schiff');
    yard = await openYard(page);
  }
  await priceButton(yard, /Scout\/Courier/).click();
  await page.getByRole('button', { name: 'Bar kaufen' }).click();
}

/** Die Werft öffnen und in den Reiter **Schiffe** wechseln; die Demo hat ein Schiff, öffnet also in „Mein Schiff“. */
export async function openYard(page: Page, tab: 'Mein Schiff' | 'Schiffe' | 'Small Craft' | 'Verkauf' = 'Schiffe') {
  await page.getByRole('button', { name: /^Werft( öffnen)?$/ }).click();
  const yard = page.getByRole('region', { name: 'Werft' });
  await yard.getByRole('tablist', { name: 'Werft' }).getByRole('tab', { name: tab, exact: true }).click();
  return yard;
}

/** Der Preis-Knopf einer Werftzeile. */
const priceButton = (yard: Locator, design: RegExp) => yard.getByRole('row', { name: design }).locator('.shop-price');

/**
 * Eine fertige Welt mit dem Raumhafen `port` (2026-11-28): im Subsektor so lange Welten würfeln, bis ihre
 * UWP-Zeile diesen Buchstaben hat und genug Bevölkerung für Städte; dann die Gruppe auf ihr landen. Die
 * Hauptstadt einer Hauptwelt hat den Raumhafen ihrer Welt, die Gruppe steht also an einem Hafen dieses
 * Buchstabens. Die Felder heißen wie auf TAS Form 6: zwei Ziffern Spalte, zwei Ziffern Zeile.
 */
async function weltMitHafen(page: Page, port: 'A' | 'B' | 'C') {
  await openSector(page);
  const map = page.getByRole('group', { name: 'Karte des Subsektors' });
  const fields = Array.from({ length: 8 }, (_, c) => Array.from({ length: 10 }, (_, r) => `${String(c + 1).padStart(2, '0')}${String(r + 1).padStart(2, '0')}`)).flat();
  for (const id of fields) {
    const cell = map.getByRole('button', { name: `${id}, nicht erzeugt` });
    if ((await cell.count()) === 0) continue;
    // Untere Reihen liegen am Handy unter dem Ziehblatt; das Feld wird direkt angetippt.
    await cell.dispatchEvent('click');
    const button = page.locator('.sector-dock').getByRole('button', { name: /Vorkommen würfeln/ });
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1100);
    await page.mouse.up();
    if (await page.locator('.sector-dock').getByText('Kein System in diesem Feld').isVisible()) continue;
    await page.getByLabel('Name der Welt').fill('Regina');
    await page.getByRole('button', { name: 'Übernehmen' }).click();
    const world = page.getByRole('region', { name: `Regina · ${id}` });
    // Die UWP-Zeile „0102 · B746584-9“: Hafen, Größe, Atmosphäre, Hydrosphäre, Bevölkerung. Ohne Größe
    // (Asteroidengürtel) gibt es keinen Globus, unter der Bevölkerung 4 selten eine Stadt zum Landen.
    const uwp = (await world.getByRole('article', { name: 'Welt' }).locator('p').first().innerText()).match(/· ([A-EX])(\w)\w\w([4-9A-F])/);
    if (!uwp || uwp[1] !== port || uwp[2] === '0') {
      await world.getByRole('button', { name: 'Schließen' }).click();
      continue;
    }
    await page.getByRole('button', { name: 'Gruppe platzieren' }).click();
    // Mit der Gruppe entsteht der Globus; sie landet am ersten Hafen – der Hauptstadt mit dem Hafen der Welt.
    await land(page);
    return world;
  }
  throw new Error(`Keine Welt mit Raumhafen ${port} entstanden`);
}

test('Werft: Raumhafen B verkauft nur Small Craft, ein Raumhafen C gar nichts (2026-11-28)', async ({ page }) => {
  schwererLauf(240_000);
  // Fest gewürfelt: welche Welten entstehen und wo die Suche nach dem ersten Hafen B endet, steht fest.
  await wuerfelgleich(page, 20261128);
  await page.goto('/');
  // Die Kasse her: sonst wäre jede Zeile wegen des Geldes gesperrt und der Grund nicht zu erkennen.
  await openPeople(page, 'Kasse');
  await page.getByRole('spinbutton').first().fill('30000000');
  await page.getByRole('button', { name: 'Einnahme buchen' }).click();
  await weltMitHafen(page, 'B');
  await openTab(page, 'Schiff');
  const yard = page.getByRole('region', { name: 'Werft' });
  await page.getByRole('button', { name: /^Werft( öffnen)?$/ }).click();
  // Der Kopf nennt den Ort mit seinem Hafen (der Name der Stadt, in der die Gruppe steht).
  await expect(yard.locator('.sheet-aside')).toContainText('· Raumhafen B');
  // Schiffe: seit dem 30. November 2026 nur ein Banner oben; gekauft wird trotzdem, nichts ist gedimmt.
  await yard.getByRole('tablist', { name: 'Werft' }).getByRole('tab', { name: 'Schiffe', exact: true }).click();
  await expect(yard.locator('.rule-hint')).toContainText('Raumhafen B baut keine Schiffe mit Jump Drive.');
  await expect(yard.locator('.yard-tab.locked')).toHaveCount(0);
  await expect(priceButton(yard, /Scout\/Courier/)).toBeEnabled();
  // Der Grund steht einmal im Banner, nicht unter jeder Zeile (dort stehen nur Gründe wie „Kasse zu klein“).
  await expect(yard.locator('.yard-why').filter({ hasText: 'Raumhafen B' })).toHaveCount(0);
  // Small Craft: an Raumhafen B auch nach den Regeln erlaubt – kein Banner.
  await yard.getByRole('tablist', { name: 'Werft' }).getByRole('tab', { name: 'Small Craft', exact: true }).click();
  await expect(yard.locator('.rule-hint')).toHaveCount(0);
  await expect(yard).toContainText(/Laderaum von Kestrel: \d+ t frei/);
  const fighter = priceButton(yard, /Fighter/);
  await expect(fighter).toBeEnabled();
  await fighter.click();
  await expect(page.getByRole('region', { name: 'Fighter kaufen' })).toBeVisible();
});

test('Werft: ohne Werft hier steht ein Banner, gekauft wird trotzdem (2026-11-28; Owner, 30. November 2026)', async ({ page }) => {
  schwererLauf(240_000);
  // Fest gewürfelt, aber ein anderer Lauf: hier sucht die Helferin nach dem ersten Hafen C.
  await wuerfelgleich(page, 20261129);
  await page.goto('/');
  await openPeople(page, 'Kasse');
  await page.getByRole('spinbutton').first().fill('30000000');
  await page.getByRole('button', { name: 'Einnahme buchen' }).click();
  await weltMitHafen(page, 'C');
  await openTab(page, 'Schiff');
  const yard = page.getByRole('region', { name: 'Werft' });
  await page.getByRole('button', { name: /^Werft( öffnen)?$/ }).click();
  await expect(yard.locator('.sheet-aside')).toContainText('· Raumhafen C');
  for (const tab of ['Schiffe', 'Small Craft'] as const) {
    await yard.getByRole('tablist', { name: 'Werft' }).getByRole('tab', { name: tab, exact: true }).click();
    await expect(yard.locator('.rule-hint')).toContainText('Hier gibt es keine Werft.');
    await expect(yard.locator('.rule-hint')).toContainText('Kaufen geht trotzdem.');
    await expect(yard.locator('.yard-tab.locked')).toHaveCount(0);
    // Gekauft wird trotzdem: die Preise sind antippbar.
    await expect(yard.locator('.shop-price:enabled').first()).toBeVisible();
  }
});

test('Werft: im Reiter Verkauf die Kestrel samt Beiboot verkaufen, danach hat die Gruppe kein Schiff (2026-11-28c)', async ({ page }) => {
  schwererLauf(240_000);
  await wuerfelgleich(page, 20261130);
  await page.goto('/');
  await weltMitHafen(page, 'A');
  await openTab(page, 'Schiff');
  const yard = await openYard(page, 'Verkauf');
  await expect(yard.locator('.lock-hint')).toHaveCount(0);
  // Die Yacht der Demo mit dem Beiboot ihres Entwurfs: es geht mit und steht nicht als eigene Zeile da.
  const row = yard.getByRole('row').filter({ hasText: 'Kestrel' });
  await expect(row).toContainText('mit Beiboot 1');
  await expect(yard.getByRole('row')).toHaveCount(1);
  await row.getByRole('button').click();
  // Ein Kurzdialog mit der Rechnung; ein Fehltipp verkauft nichts.
  const dialog = page.getByRole('dialog', { name: 'Kestrel verkaufen?' });
  await expect(dialog).toContainText('In die Kasse');
  await dialog.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(yard.getByRole('row')).toHaveCount(1);
  await row.getByRole('button').click();
  await page.getByRole('dialog', { name: 'Kestrel verkaufen?' }).getByRole('button', { name: /^Verkaufen · \+/ }).click();
  await expect(yard.locator('.lock-hint')).toContainText('Die Gruppe hat kein Schiff.');
});

test("Schiff: der Unterreiter Beiboote zeigt das Ship's Boat der Kestrel mit seinem Ort (2026-11-28c)", async ({ page }) => {
  await page.goto('/');
  await openTab(page, 'Schiff');
  await page.getByRole('tablist', { name: 'Ansichten des Schiffs' }).getByRole('tab', { name: 'Beiboote', exact: true }).click();
  const row = page.getByRole('table', { name: 'Beiboote' }).getByRole('row').filter({ hasText: 'Beiboot 1' });
  await expect(row).toContainText("Ship's Boat");
  await expect(row).toContainText('an Bord');
});

test('Schiff: Werft und Bestellung sind Felder im Ziehblatt, kein Dialog; ✕ und Esc schließen', async ({ page }) => {
  await page.goto('/');
  await openPeople(page, 'Kasse');
  await page.getByRole('spinbutton').first().fill('30000000');
  await page.getByRole('button', { name: 'Einnahme buchen' }).click();
  await openTab(page, 'Schiff');
  await page.getByRole('button', { name: /^Werft( öffnen)?$/ }).click();
  const yard = page.getByRole('region', { name: 'Werft' });
  await expect(yard).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Am Handy steht das Feld im Ziehblatt, das sich ziehen lässt; im Desktop-Modus in der Seitenspalte.
  const host = test.info().project.name === 'desktop' ? page.locator('.side-panel') : page.getByRole('region', { name: 'Ziehblatt' });
  await expect(host.getByRole('region', { name: 'Werft' })).toBeVisible();
  // Die Unterreiter: die Demo hat ein Schiff, also öffnet die Werft in „Mein Schiff“.
  const tabs = yard.getByRole('tablist', { name: 'Werft' });
  await expect(tabs.getByRole('tab', { name: 'Mein Schiff', exact: true })).toHaveAttribute('aria-selected', 'true');
  await tabs.getByRole('tab', { name: 'Schiffe', exact: true }).click();
  await expect(tabs.getByRole('tab', { name: 'Schiffe', exact: true })).toHaveAttribute('aria-selected', 'true');

  await priceButton(yard, /Scout\/Courier/).click();
  const order = page.getByRole('region', { name: 'Scout/Courier (S) kaufen' });
  await expect(order).toBeVisible();
  await page.getByRole('button', { name: '← Werft' }).click();
  // „← Werft“ führt in denselben Reiter zurück.
  await expect(yard).toBeVisible();
  await expect(tabs.getByRole('tab', { name: 'Schiffe', exact: true })).toHaveAttribute('aria-selected', 'true');
  await yard.getByRole('button', { name: 'Werft schließen' }).click();
  await expect(yard).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Werft( öffnen)?$/ })).toBeVisible();

  await page.getByRole('button', { name: /^Werft( öffnen)?$/ }).click();
  await expect(yard).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(yard).toHaveCount(0);
});

test('Schiff: Deckpläne hochladen, große Fotos verkleinert, Löschen erst nach Rückfrage, über Kampagnen hinweg', async ({ page }) => {
  schwererLauf(360_000);
  // Fest gewürfelt: die zweite Kampagne würfelt sich eine Welt mit Raumhafen A, und die Suche endet immer gleich.
  await wuerfelgleich(page, 20261128);
  await page.goto('/');
  await buyScout(page);
  await expect(page.locator('.deck-empty')).toHaveText('Noch 3 von 3 Plätzen frei');

  // Ein kleiner Plan als PNG bleibt, wie er ist.
  const [upload] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'PNG hochladen' }).click()]);
  await upload.setFiles({ name: 'deck.png', mimeType: 'image/png', buffer: await picture(page, 600, 300, 'image/png') });
  const first = page.locator('.deck-card').first();
  await expect(first).toContainText('Deck A');
  expect(await first.locator('img').evaluate((img: HTMLImageElement) => [img.src.slice(0, 15), img.naturalWidth])).toEqual(['data:image/png;', 600]);

  // Ein großes Foto wird auf 2048 Pixel verkleinert und als JPEG abgelegt.
  const [photo] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Kamera' }).click()]);
  await photo.setFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: await picture(page, 4000, 3000, 'image/jpeg') });
  const second = page.locator('.deck-card').nth(1);
  await expect(second).toContainText('Deck B');
  expect(await second.locator('img').evaluate((img: HTMLImageElement) => [img.src.slice(0, 16), img.naturalWidth, img.naturalHeight])).toEqual(['data:image/jpeg;', 2048, 1536]);
  await expect(page.locator('.deck-empty')).toHaveText('Noch 1 von 3 Plätzen frei');

  // Der Mülleimer fragt erst; „Behalten“ lässt den Plan stehen.
  await second.getByRole('button', { name: 'Deck B löschen' }).click();
  await second.getByRole('button', { name: 'Behalten' }).click();
  await expect(page.locator('.deck-card')).toHaveCount(2);
  await second.getByRole('button', { name: 'Deck B löschen' }).click();
  await second.getByRole('button', { name: 'Löschen?' }).click();
  await expect(page.locator('.deck-card')).toHaveCount(1);

  // Eine zweite Kampagne mit demselben Entwurf sieht denselben Plan, und zurück in der ersten ist er noch da.
  await page.getByRole('banner').getByRole('button', { name: 'Menü', exact: true }).click();
  await page.getByRole('navigation', { name: 'Menü' }).getByRole('button', { name: 'Kampagnen wechseln und verwalten' }).click();
  const sheet = page.getByRole('dialog', { name: 'Kampagnen' });
  await sheet.getByLabel('Neue Kampagne').fill('Zweite');
  await sheet.getByRole('button', { name: 'Anlegen' }).click();
  await buyScout(page);
  await expect(page.locator('.deck-card')).toHaveCount(1);
  await page.getByRole('banner').getByRole('button', { name: 'Menü', exact: true }).click();
  await page.getByRole('navigation', { name: 'Menü' }).getByRole('button', { name: 'Kampagnen wechseln und verwalten' }).click();
  await sheet.getByText('Demo-Kampagne', { exact: true }).click();
  await openTab(page, 'Schiff');
  await expect(page.locator('.deck-card')).toHaveCount(1);
  await expect(page.locator('.deck-card').first()).toContainText('Deck A');
});

test('Schiff: Deckpläne kommen über den Abgleich aufs andere Gerät, Löschen reist mit', async ({ page, context }) => {
  schwererLauf(360_000);
  // Zwei Seiten mit eigenem Speicher (`geraet`) an derselben Probe-Wolke sind zwei Geräte.
  const suffix = test.info().project.name;
  await page.goto(`/?probe-wolke&geraet=handy-deck-${suffix}`);
  await page.getByRole('banner').getByRole('button', { name: 'Menü', exact: true }).click();
  await page.getByRole('navigation', { name: 'Menü' }).getByRole('button', { name: 'Kampagnen wechseln und verwalten' }).click();
  const sheet = page.getByRole('dialog', { name: 'Kampagnen' });
  await expect(sheet.locator('.sync')).toContainText('Kampagnen und Deckpläne');
  await sheet.locator('.sync').getByRole('button', { name: 'Bei OneDrive anmelden' }).click();
  await expect(sheet.locator('.sync')).toContainText('Abgeglichen um');
  await sheet.getByRole('button', { name: 'Schließen' }).first().click();

  await buyScout(page);
  const [upload] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'PNG hochladen' }).click()]);
  await upload.setFiles({ name: 'deck.png', mimeType: 'image/png', buffer: await picture(page, 600, 300, 'image/png') });
  await expect(page.locator('.deck-card')).toHaveCount(1);
  const cloudHas = (p: Page) => p.evaluate(() => Object.keys((JSON.parse(localStorage.getItem('sre-probe-wolke') ?? '{}') as { decks?: object }).decks ?? {}));
  await expect.poll(() => cloudHas(page)).toEqual(['S/Deck A']);

  // Das Tablet ist schon angemeldet; sein Scout zeigt denselben Plan.
  const tablet = await context.newPage();
  await tablet.goto(`/?probe-wolke&geraet=tablet-deck-${suffix}`);
  await buyScout(tablet);
  await expect(tablet.locator('.deck-card')).toHaveCount(1);
  await expect(tablet.locator('.deck-card').first()).toContainText('Deck A');

  // Am Tablet gelöscht, ist er nach dem nächsten Abgleich auch am Handy weg.
  await tablet.locator('.deck-card').first().getByRole('button', { name: 'Deck A löschen' }).click();
  await tablet.locator('.deck-card').first().getByRole('button', { name: 'Löschen?' }).click();
  await expect.poll(() => cloudHas(tablet)).toEqual([]);
  await page.reload();
  await openTab(page, 'Schiff');
  await expect(page.locator('.deck-empty')).toHaveText('Noch 3 von 3 Plätzen frei');
  await expect(page.locator('.deck-card')).toHaveCount(0);
});

test('Monatsabrechnung: nach vier Wochen mit Schiff steht sie im Log, mit Liegegebühren', async ({ page }) => {
  await page.goto('/');
  await buyScout(page);
  await openTab(page, 'Begegnung');
  const dock = page.getByRole('region', { name: 'Begegnung und Zeit' });
  // Lange gedrückt beendet „Woche beenden“ die Woche ohne Erinnerung an fehlende Tests.
  for (let week = 0; week < 4; week++) {
    await dock.getByRole('button', { name: /Woche beenden/ }).hover();
    await page.mouse.down();
    await page.waitForTimeout(1000);
    await page.mouse.up();
  }
  await expect(page.getByRole('region', { name: 'Spielzeit' })).toContainText('029-1105');
  await openTab(page, 'Log');
  await expect(page.getByText('Monatsabrechnung · Monat 1 · 1105')).toBeVisible();
  await expect(page.getByText(/Liegegebühren Cr 2\.200/)).toBeVisible();
});

test('Schiff von Hand ausblenden: unter Bearbeiten, erst der zweite Tipper; danach kein Schiff', async ({ page }) => {
  await page.goto('/');
  await openTab(page, 'Schiff');
  await page.getByRole('button', { name: 'Bearbeiten' }).click();
  const retire = page.getByRole('button', { name: /^(Wirklich )?ausblenden\??$/i });
  await retire.click();
  await expect(retire).toHaveText('Wirklich ausblenden?');
  await retire.click();
  await expect(page.getByRole('button', { name: 'Schiff umbenennen' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Werft( öffnen)?$/ })).toBeVisible();
});
