import { expect, test, type Locator, type Page } from '@playwright/test';
import { oracle } from './layout';

// Der Stift-Betrieb (2026-12-03): Notiz und Deutung sind eine Detailseite mit Schreibflächen, im
// Log steht die Handschrift als Bild. Diese Tests schalten den Stift-Betrieb über `?stift=1` an und
// schreiben mit der Maus (auf der Fläche schreiben Stiftspitze und Maus).

test.beforeEach(async ({ page }) => {
  await page.goto('/?stift=1');
});

/** Einen Zug über die Fläche ziehen, pro Zeile einer. */
async function write(page: Page, pad: Locator, rows: readonly number[]) {
  const box = (await pad.boundingBox())!;
  for (const row of rows) {
    const y = box.y + box.height * row;
    await page.mouse.move(box.x + 12, y);
    await page.mouse.down();
    for (let x = 12; x < box.width - 14; x += 8) await page.mouse.move(box.x + x, y + Math.sin(x / 6) * 4, { steps: 2 });
    await page.mouse.up();
  }
}

/** Die Notiz-Seite öffnen, beide Felder in den Schreibmodus schalten und beschreiben. */
async function writeNote(page: Page, bodyRows: readonly number[]) {
  await oracle(page).getByRole('button', { name: 'Notiz', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: /^Notiz/ });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Stattdessen schreiben' }).first().click();
  const pads = sheet.locator('.ink-pad canvas');
  await write(page, pads.nth(0), [0.5]);
  if (bodyRows.length > 0) await write(page, pads.nth(1), bodyRows);
  await sheet.getByRole('button', { name: 'Notieren' }).click();
  await expect(sheet).toBeHidden();
}

test('Die Schreibflächen halten ihr Format: die Höhe skaliert mit der Breite wie die Breite', async ({ page }) => {
  await oracle(page).getByRole('button', { name: 'Notiz', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: /^Notiz/ });
  await sheet.getByRole('button', { name: 'Stattdessen schreiben' }).first().click();
  const pads = sheet.locator('.ink-pad canvas');
  const head = (await pads.nth(0).boundingBox())!;
  const body = (await pads.nth(1).boundingBox())!;
  // Kopf 72 und Körper 240 Punkte im selben Format: dieselbe Höhe-Breiten-Proportion, sonst
  // schriebe man unter das Format hinaus und die Zeilen fielen weg, wo die Spur klein gezeigt wird.
  expect(Math.abs(body.height / body.width - (head.height / head.width) * (240 / 72))).toBeLessThan(0.05);
  // Der Kopf bleibt eine Zeile, der Körper ein Feld aus mehreren.
  expect(head.height).toBeLessThan(body.height / 2);
});

test('Der Kopf hat Hilfslinien: ohne Vorgabe schreibt man über die Zeile hinaus', async ({ page }) => {
  await oracle(page).getByRole('button', { name: 'Notiz', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: /^Notiz/ });
  await sheet.getByRole('button', { name: 'Stattdessen schreiben' }).first().click();
  const head = sheet.locator('.ink-pad').first();
  const body = sheet.locator('.ink-pad').nth(1);
  // Ober- und Grundlinie umspannen die eine Zeile des Kopfes, der Körper steht auf Schreibpapier.
  expect(await head.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('linear-gradient');
  expect(await body.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('linear-gradient');
});

test('Handschrift im Log: nichts ist abgeschnitten, der Kopf ist lesbar groß', async ({ page }) => {
  await writeNote(page, [0.12, 0.32, 0.52, 0.72, 0.92]);
  const entry = page.locator('.entry.latest');
  await expect(entry).toBeVisible();
  const thumb = entry.locator('.note-text .ink-thumb').first();
  const box = (await thumb.boundingBox())!;
  const entryBox = (await entry.boundingBox())!;
  // Die Spur steht ganz im Eintrag und füllt die Breite aus – sie ist kein schmaler Rest.
  expect(box.x).toBeGreaterThanOrEqual(entryBox.x - 1);
  expect(box.x + box.width).toBeLessThanOrEqual(entryBox.x + entryBox.width + 1);
  expect(box.width).toBeGreaterThan(entryBox.width * 0.55);
  expect(box.height).toBeGreaterThanOrEqual(12);
  // Der Körper zeigt Zeilen und „ganze Notiz“ öffnet die Detailseite mit dem ganzen Körper.
  expect((await entry.locator('.note-body .ink-thumb').boundingBox())!.height).toBeGreaterThanOrEqual(24);
  await entry.getByRole('button', { name: /ganze Notiz/i }).click();
  const detail = page.getByRole('dialog', { name: /Notiz ändern/ });
  await expect(detail).toBeVisible();
  // Auf der Detailseite steht der Körper wieder in voller Größe (sein Format, nicht beschnitten).
  const pad = detail.locator('.ink-pad canvas').nth(1);
  expect((await pad.boundingBox())!.height).toBeGreaterThan(120);
  await detail.getByRole('button', { name: 'Schließen' }).click();
});

test('Eine geschriebene Notiz bleibt beim Ändern ganz erhalten', async ({ page }) => {
  await writeNote(page, [0.3, 0.7]);
  const entry = page.locator('.entry.latest');
  const before = (await entry.locator('.note-body .ink-thumb').getAttribute('viewBox'))!;
  await entry.getByRole('button', { name: 'Notiz ändern' }).click();
  const detail = page.getByRole('dialog', { name: /Notiz ändern/ });
  await expect(detail).toBeVisible();
  await detail.getByRole('button', { name: 'Speichern' }).click();
  await expect(detail).toBeHidden();
  expect((await page.locator('.entry.latest .note-body .ink-thumb').getAttribute('viewBox'))).toBe(before);
});
