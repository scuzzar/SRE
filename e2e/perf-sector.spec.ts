import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openSector, schwererLauf } from './layout';

/**
 * Leistung mit vollem Sektor (2026-12-11, Owner: „Wichtig sind Performance tests.“): die Kampagne
 * aus `fixtures/voller-sektor.json` (alle 1280 Felder gewürfelt, gut 600 Welten mit Sternsystem,
 * zwölf mit Globus, gut 10 MB; geschrieben vor jedem Lauf von `global-setup.ts`). Gemessen wird, was
 * man spürt: wie lange die Karte zum Erscheinen braucht, wie schnell ein Tippen antwortet und ob
 * Verschieben und Zoomen den Hauptthread blockieren (Long Tasks). Die Grenzen lassen viel Luft für
 * die CI und langsame Rechner; sie fangen ein Vielfaches, nicht ein paar Prozent.
 */

test.use({ reducedMotion: 'reduce' });

/** So viel lassen die Messungen zu, im CI (zwei Worker auf zwei Kernen) das Doppelte. */
const slack = process.env.CI ? 2 : 1;

async function importFullSector(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Menü', exact: true }).click();
  await page.getByRole('navigation', { name: 'Menü' }).getByRole('button', { name: 'Kampagnen wechseln und verwalten' }).click();
  const dialog = page.getByRole('dialog', { name: 'Kampagnen' });
  await expect(dialog).toBeVisible();
  await dialog.locator('input[type=file]').setInputFiles({ name: 'voller-sektor.json', mimeType: 'application/json', buffer: readFileSync(new URL('fixtures/voller-sektor.json', import.meta.url)) });
  await expect(dialog).toBeHidden({ timeout: 30_000 });
}

/** Zählt ab jetzt die Long Tasks (über 50 ms) des Hauptthreads; `longest` liefert die längste seit dem Start. */
async function watchLongTasks(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __long: number[]; __observer?: PerformanceObserver };
    w.__long = [];
    w.__observer?.disconnect();
    w.__observer = new PerformanceObserver((list) => list.getEntries().forEach((e) => w.__long.push(e.duration)));
    w.__observer.observe({ type: 'longtask' });
  });
  return async () => {
    // Ein Bild abwarten, damit die letzte Arbeit gemeldet ist.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50))));
    return page.evaluate(() => Math.max(0, ...(window as unknown as { __long: number[] }).__long));
  };
}

const map = (page: Page) => page.getByRole('group', { name: 'Karte des Sektors' });

test('Voller Sektor: Karte erscheint schnell, ein Tippen antwortet sofort, Verschieben und Zoomen blockieren nicht', async ({ page }, testInfo) => {
  schwererLauf(120_000);
  await page.goto('/');
  await importFullSector(page);

  // Die Karte mit allen Feldern: vom Schließen des Globus bis zur gezeichneten Karte.
  let begun = Date.now();
  await openSector(page);
  await expect(map(page).locator('.hex-here')).toBeVisible();
  const opened = Date.now() - begun;
  // Gezeichnet ist nur der Ausschnitt mit Rand, nicht alle 1280 Felder.
  const drawn = await map(page).locator('.hex').count();
  expect(drawn).toBeGreaterThan(80);
  expect(drawn).toBeLessThan(700);

  // Sie schaut auf den Subsektor der Gruppe (in der Mitte des Sektors), nicht auf den ganzen Sektor.
  const here = map(page).locator('.hex-here');
  await expect(here).toBeInViewport();
  const width = Number((await map(page).getAttribute('viewBox'))!.split(' ')[2]);
  expect(width).toBeLessThan(1000);

  // Ein Tippen auf eine Welt: bis ihr Feld unten steht.
  const longest = await watchLongTasks(page);
  // Eine Welt im Bild, nicht die der Gruppe.
  const id = await map(page).evaluate((svg) => {
    const frame = svg.getBoundingClientRect();
    const cells = [...svg.querySelectorAll<SVGGElement>('.hex-world:not(.hex-here)')];
    const inside = cells.find((c) => {
      const r = c.getBoundingClientRect();
      return r.left > frame.left && r.right < frame.right && r.top > frame.top && r.bottom < frame.top + frame.height / 2;
    });
    return inside?.getAttribute('aria-label')?.slice(0, 4);
  });
  expect(id).toBeTruthy();
  begun = Date.now();
  await map(page).getByRole('button', { name: new RegExp(`^${id}, `) }).click();
  await expect(page.getByRole('region', { name: new RegExp(` · ${id}$`) })).toBeVisible();
  const tapped = Date.now() - begun;
  const tapTask = await longest();

  // Verschieben: 30 Schritte mit gehaltener Maus bzw. Finger, oben, wo das Ziehblatt nicht liegt.
  const box = (await page.locator('.sector-viewport').boundingBox())!;
  const panTasks = await watchLongTasks(page);
  begun = Date.now();
  await page.mouse.move(box.x + box.width / 2, box.y + 120);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) await page.mouse.move(box.x + box.width / 2 - i * 8, box.y + 120 + i * 4);
  await page.mouse.up();
  const panned = Date.now() - begun;
  const panTask = await panTasks();

  // Ganz herauszoomen, bis der ganze Sektor zu sehen ist, und wieder hinein.
  const zoomTasks = await watchLongTasks(page);
  await page.mouse.move(box.x + box.width / 2, box.y + 120);
  begun = Date.now();
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 200);
  await expect.poll(async () => Number((await map(page).getAttribute('viewBox'))!.split(' ')[2])).toBeGreaterThan(width * 2.5);
  // Ganz verkleinert ist der ganze Sektor zu sehen, mit allen Feldern.
  await expect(map(page).locator('.hex')).toHaveCount(1280);
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -200);
  const zoomed = Date.now() - begun;
  const zoomTask = await zoomTasks();

  const report = { drawn, opened, tapped, tapTask, panned, panTask, zoomed, zoomTask };
  testInfo.annotations.push({ type: 'Leistung', description: JSON.stringify(report) });
  console.log(`[${testInfo.project.name}] Leistung voller Sektor`, report);

  // Gemessen am 11. Dezember 2026 (lokal, ohne Grafikkarte): Karte ~150 ms, Tippen ~200 ms, längste
  // Blockade bei Tippen, Verschieben und Zoomen unter 100 ms. Vor dem Zeichnen nur des Ausschnitts und
  // den Symbolen in freier Zeit blockierte Verschieben je Bild ~180 ms, Herauszoomen ~1,4 s.
  expect(opened).toBeLessThan(1500 * slack);
  expect(tapped).toBeLessThan(1000 * slack);
  expect(tapTask).toBeLessThan(250 * slack);
  expect(panned).toBeLessThan(4500 * slack);
  expect(panTask).toBeLessThan(200 * slack);
  expect(zoomed).toBeLessThan(4000 * slack);
  expect(zoomTask).toBeLessThan(250 * slack);
});
