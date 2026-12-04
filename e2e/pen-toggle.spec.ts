import { expect, test } from '@playwright/test';
import { oracle } from './layout';

// Der Stift-Schalter (2026-12-04): im Kopf von Notiz und Deutung wechselt er dauerhaft zwischen
// Tippdialog und Stift-Detailseite – an ohne Stift, aus trotz Stift; was getippt ist, geht mit.

test('Der Stift-Schalter wechselt dauerhaft zwischen Tippen und Handschrift', async ({ page }) => {
  await page.goto('/');
  await oracle(page).getByRole('button', { name: 'Notiz', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: /^Notiz/ });
  const toggle = sheet.getByRole('button', { name: 'Stift-Betrieb' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await sheet.locator('textarea').fill('Ein Schuss fällt');

  // An: die Detailseite, der getippte Text bleibt der Kurztext, der Körper steht auf Handschrift.
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('textarea')).toHaveValue('Ein Schuss fällt');
  await expect(sheet.locator('.ink-pad canvas')).toHaveCount(1);

  // Die Wahl hält über das Neuladen hinweg.
  await page.reload();
  await oracle(page).getByRole('button', { name: 'Notiz', exact: true }).click();
  await expect(sheet.locator('.ink-pad canvas')).toHaveCount(2);

  // Aus, auch im Stift-Betrieb: zurück zum Tippdialog, und das bleibt so.
  await sheet.getByRole('button', { name: 'Stift-Betrieb' }).click();
  await expect(sheet.locator('.ink-pad canvas')).toHaveCount(0);
  await expect(sheet.locator('textarea')).toHaveCount(1);
  await page.reload();
  await oracle(page).getByRole('button', { name: 'Notiz', exact: true }).click();
  await expect(sheet.getByRole('button', { name: 'Stift-Betrieb' })).toHaveAttribute('aria-pressed', 'false');
  await expect(sheet.locator('.ink-pad canvas')).toHaveCount(0);
});

test('Ausschalten lässt geschriebene Handschrift stehen, leere Felder wechseln aufs Tippen', async ({ page }) => {
  await page.goto('/');
  await oracle(page).getByRole('button', { name: 'Notiz', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: /^Notiz/ });
  await sheet.getByRole('button', { name: 'Stift-Betrieb' }).click();
  const pad = sheet.locator('.ink-pad canvas').first();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 12, box.y + box.height / 2);
  await page.mouse.down();
  for (let x = 12; x < 120; x += 8) await page.mouse.move(box.x + x, box.y + box.height / 2 + Math.sin(x / 6) * 4);
  await page.mouse.up();

  await sheet.getByRole('button', { name: 'Stift-Betrieb' }).click();
  // Die Seite bleibt offen, der Kurztext bleibt Handschrift, der leere Körper wird Tippfeld.
  await expect(sheet.locator('.ink-pad canvas')).toHaveCount(1);
  await expect(sheet.locator('textarea')).toHaveCount(1);
  await sheet.getByRole('button', { name: 'Notieren' }).click();
  await expect(sheet).toBeHidden();
});
