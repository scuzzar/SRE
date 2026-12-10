import { expect, test } from '@playwright/test';
import { expandTray, host, openHomeGlobe, openTab, schwererLauf } from './layout';

// Zurücklassen (2026-12-10): Ein Stück im Gepäck antippen öffnet den Kurzdialog; die Demo steht noch ohne
// Landeplatz auf Kessra, darum geht „Hier“ nicht, wohl aber das eigene Schiff, bei dem die Gruppe ist.

test.beforeEach(async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Bereiche' }).getByRole('button', { name: 'Charaktere', exact: true }).click();
  if (testInfo.project.name === 'mobil') await expandTray(page);
});

test('Antippen: ins Schiff zurücklassen, dann wieder abholen', async ({ page }) => {
  const pack = host(page).getByRole('list', { name: 'Gepäck' });
  await pack.locator('.stash-item', { hasText: 'Vacc Suit' }).locator('.stash-item-name').click();
  const sheet = page.getByRole('dialog', { name: 'Zurücklassen' });
  await expect(sheet).toContainText('Hier: Die Gruppe steht nicht auf einem Feld oder in einer Stadt.');
  await expect(sheet.getByRole('radio', { name: /Kestrel/ })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByRole('button', { name: 'Zurücklassen' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(pack).not.toContainText('Vacc Suit');
  await host(page).getByText('Zurückgelassen (1)').click();
  const left = host(page).getByRole('list', { name: 'Zurückgelassen: Kestrel' });
  await expect(left).toContainText('Vacc Suit');
  await left.getByRole('button', { name: /Vacc Suit.*abholen/ }).click();
  await expect(pack).toContainText('Vacc Suit');
  await expect(host(page).getByText(/Zurückgelassen \(/)).toHaveCount(0);
});

test('Abbrechen lässt alles, wie es ist', async ({ page }) => {
  const pack = host(page).getByRole('list', { name: 'Gepäck' });
  await pack.locator('.stash-item', { hasText: 'Hand Computer' }).locator('.stash-item-name').click();
  await page.getByRole('dialog', { name: 'Zurücklassen' }).getByRole('button', { name: 'Abbrechen' }).click();
  await expect(pack).toContainText('Hand Computer');
});

test('auf dem Globus: hier zurücklassen, am Feld sehen und abholen', async ({ page }, testInfo) => {
  schwererLauf(90_000);
  await openHomeGlobe(page);
  await openTab(page, 'Charaktere');
  if (testInfo.project.name === 'mobil') await expandTray(page);
  const pack = host(page).getByRole('list', { name: 'Gepäck' });
  await pack.locator('.stash-item', { hasText: 'Hand Computer' }).locator('.stash-item-name').click();
  const sheet = page.getByRole('dialog', { name: 'Zurücklassen' });
  await sheet.getByRole('radio', { name: /Hier lassen/ }).click();
  await sheet.getByRole('button', { name: 'Zurücklassen' }).click();
  await expect(pack).not.toContainText('Hand Computer');
  // Gelandet ist die Gruppe in einer Stadt mit Hafen; die Hauptstadt ist es nicht immer, darum über die Liste Zurückgelassen.
  await host(page).getByText('Zurückgelassen (1)').click();
  await expect(host(page).locator('.left-where').first()).toContainText('hier');
  await host(page).getByRole('button', { name: /Hand Computer.*abholen/ }).click();
  await expect(pack).toContainText('Hand Computer');
});
