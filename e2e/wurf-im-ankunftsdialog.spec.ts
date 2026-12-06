import { expect, test, type Page } from '@playwright/test';
import { land, openOracle, openSector, wuerfelgleich } from './layout';

// Ohne `reducedMotion` läuft dieser Test: Er prüft gerade die Würfelanimation (2026-12-05).
test('Ankunftsdialog: Der Wurf rollt, er springt nicht direkt zum Ergebnis (2026-12-05)', async ({ page }) => {
  test.setTimeout(120_000);
  // Dieselben Würfe in jedem Lauf; mit Anfang 1 kommt bei der Ankunft kein Pirat, der das Blatt der Reise beendet.
  await wuerfelgleich(page, 1);
  await page.goto('/');
  await openSector(page);
  const kessraHex = page.getByRole('group', { name: 'Karte des Subsektors' }).getByRole('button', { name: /^0405, Kessra: Weltkarte öffnen/ });
  await kessraHex.click();
  const kessra = page.getByRole('region', { name: 'Kessra · 0405' });
  await kessra.getByRole('tab', { name: 'System' }).click();
  await kessra.getByRole('region', { name: 'Sternsystem' }).locator('.system-open').filter({ hasText: /^Welt / }).first().click();
  const name = page.getByLabel('Name der Welt');
  await name.fill('Tertius');
  await name.blur();
  await expect(page.getByRole('region', { name: /^Tertius · 0405-/ })).toBeVisible();

  await page.getByRole('button', { name: 'Hierher reisen', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /Reise im System: Kessra → Tertius/ });
  await dialog.getByRole('radio', { name: 'Eigenes Schiff' }).click();
  await dialog.getByRole('button', { name: 'Reisen' }).click();
  await skipDepartureCheck(page);
  const underway = page.getByRole('dialog', { name: /Unterwegs: Kessra → Tertius/ });
  await expect(underway).toBeVisible();
  await underway.getByRole('button', { name: /^Weiterreisen/ }).click();
  await expect(underway).toHaveCount(0);
  const arrived = page.getByRole('dialog', { name: /Angekommen: Kessra → Tertius/ });
  if (!(await arrived.isVisible())) {
    await openOracle(page);
    const travelOn = page.getByRole('region', { name: 'Orakel und Proben' }).getByRole('button', { name: 'Weiterreisen' });
    for (let i = 0; i < 30 && !(await arrived.isVisible()); i++) await travelOn.click();
  }
  await expect(arrived).toBeVisible();
  // Die Prüfung der Ankunft steht im Blatt der Reise (2026-12-05); ihr Wurf rollt hier hindurch.
  await expect(arrived.getByRole('button', { name: 'Würfeln' })).toBeVisible();
  await arrived.getByRole('button', { name: 'Würfeln' }).click();
  await expect(arrived).toBeVisible();
  // Erst die Würfel, dann das Urteil: Der Wurf steht nicht schon am Ergebnis (Zeitleiste neu gestartet).
  await expect(arrived.locator('.dice-stage')).toBeVisible();
  await expect(arrived.locator('.surprise-verdict')).toHaveText('');
  await expect(arrived.locator('.surprise-verdict')).toHaveText(/\d+( ·| \(mit DM)/, { timeout: 10_000 });
  // Kommt ein Schiff und wird gesichtet, steht die Antwort („Weiter“ oder „Zur Raumkarte“) im selben Blatt;
  // „Weiter“ lässt das Schiff ziehen, dann führt der Knopf unten zum Landeplatz.
  const answer = arrived.locator('.ship-check-body').getByRole('button', { name: 'Weiter', exact: true });
  if (await answer.count()) await answer.click();
  await expect(arrived.getByRole('button', { name: 'Weiter', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  await expect(page.getByRole('region', { name: /Landeplatz auf Tertius/ })).toBeVisible();
  await land(page);
});

/** Lang gedrücktes „Abbrechen“ in der Begegnungsprüfung vor der Reise: Der Wurf fällt aus. */
async function skipDepartureCheck(page: Page): Promise<void> {
  const check = page.getByRole('dialog', { name: 'Schiffsbegegnung' });
  await check.getByRole('button', { name: 'Abbrechen' }).hover();
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
  await expect(check).toHaveCount(0);
}
