import { expect, test, type Locator, type Page } from '@playwright/test';
import { land, openOracle, openSector, openSystemWorld } from './layout';

test.use({ reducedMotion: 'reduce' });

test('Nebenwelt auf der Systemkarte öffnen, benennen und mit dem eigenen Schiff hinreisen; dort entsteht der Globus, die Karte zeigt sie zuerst (2026-11-20d, 2026-11-21)', async ({ page }) => {
  await page.goto('/');
  await openSector(page);
  const kessraHex = page.getByRole('group', { name: 'Karte des Subsektors' }).getByRole('button', { name: /^0405, Kessra: Weltkarte öffnen/ });
  await kessraHex.click();
  const kessra = page.getByRole('region', { name: 'Kessra · 0405' });
  // Der Knopf „System“ zeigt die Systemkarte (2026-12-07); ein Tipp auf eine Welt öffnet ihre Weltkarte.
  await expect(kessra).toBeVisible();
  await openSystemWorld(page, 'Kessra 3');
  const name = page.getByLabel('Name der Welt');
  await name.fill('Tertius');
  await name.blur();
  const tertius = page.getByRole('region', { name: /^Tertius · 0405-/ });
  await expect(tertius).toBeVisible();
  // Die Oberfläche kam mit der Welt (21. November 2026), den Globus gibt es noch nicht: Die Ankunft erzeugt ihn.
  await expect(tertius.getByRole('region', { name: 'Oberfläche' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oberfläche würfeln' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Globus erzeugen', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Hierher reisen', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /Reise im System: Kessra → Tertius/ });
  await dialog.getByRole('radio', { name: 'Eigenes Schiff' }).click();
  await expect(dialog).toContainText('Kestrel · 1 G');
  await dialog.getByRole('button', { name: 'Reisen' }).click();
  // Mit dem eigenen Schiff erst die Begegnungsprüfung beim Start (2026-11-22b): Zielwert, und lang
  // gedrücktes „Abbrechen“ lässt den Wurf aus.
  const check = page.getByRole('dialog', { name: 'Schiffsbegegnung' });
  await expect(check).toContainText('Start von Kessra');
  await expect(check).toContainText(/Schiff bei \d/);
  await skipCheck(page);
  // Unterwegs (2026-11-22c): Die Tage vergehen mit „Weiterreisen“ in der Aktionsleiste unter dem Log.
  // Der Dialog Unterwegs reist selbst weiter (QoL 2026-11-29); danach geht es unter dem Log weiter, bis sie ankommt.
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
  // Der Ankunftsdialog (2026-12-05): Die Prüfung der Ankunft steht im Blatt der Reise, erst der Wurf,
  // dann was wirkt; solange er offen ist, gibt es weder ✕ noch „Weiter“.
  await expect(arrived).toContainText('Ankunft in Tertius');
  await expect(arrived).toContainText(/Schiff bei \d/);
  await expect(arrived.getByRole('button', { name: 'Weiter', exact: true })).toBeDisabled();
  await expect(arrived.getByRole('button', { name: 'Schließen' })).toHaveCount(0);
  await skipArrivalCheck(page, arrived);
  await expect(arrived.getByRole('button', { name: 'Weiter', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Weiter', exact: true }).click();
  // Mit dem eigenen Schiff: Die Seite Landeplatz (2026-12-06) sagt, ein Tipp auf die Kugel wählt jedes Feld.
  const landing = page.getByRole('region', { name: 'Landeplatz auf Tertius' });
  await expect(landing).toContainText('Ein Tipp auf die Kugel wählt ein Feld.');
  await land(page);
  // Ohne Hafen landet die Gruppe auf dem Globus; der bleibt dann offen.
  const tertiusGlobe = page.getByRole('region', { name: 'Globus · Tertius' });
  if (await tertiusGlobe.isVisible()) await tertiusGlobe.getByRole('button', { name: 'Schließen', exact: true }).click();

  // Im Subsektor öffnet das Feld jetzt zuerst die Welt der Gruppe, mit Oberfläche und Globus.
  await kessraHex.click();
  await expect(tertius.getByRole('region', { name: 'Oberfläche' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Öffnen', exact: true })).toBeVisible();
  // Auf der Systemkarte steht Tertius mit der Gruppe; „Öffnen“ führt auf den Globus.
  await page.getByRole('group', { name: 'Zoomstufen' }).getByRole('button', { name: 'System' }).click();
  await expect(page.getByRole('group', { name: /^Systemkarte von / }).getByRole('button', { name: 'Tertius', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Öffnen', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Globus · Tertius' })).toBeVisible();
});

/** Lang gedrücktes „Abbrechen“ in der Begegnungsprüfung: Der Wurf fällt aus. */
async function skipCheck(page: Page): Promise<void> {
  await page.getByRole('dialog', { name: 'Schiffsbegegnung' }).getByRole('button', { name: 'Abbrechen' }).hover();
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: 'Schiffsbegegnung' })).toHaveCount(0);
}

/** Dasselbe im Ankunftsdialog (2026-12-05): Die Prüfung steht im Blatt der Reise, nicht darüber. */
async function skipArrivalCheck(page: Page, dialog: Locator): Promise<void> {
  await dialog.getByRole('button', { name: 'Abbrechen' }).hover();
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
  await expect(dialog.getByRole('button', { name: 'Abbrechen' })).toHaveCount(0);
}

test('Orte auf der Systemkarte: alle Welten nach Bahnen, ein Tipp fährt hin und öffnet die Weltkarte (2026-12-07)', async ({ page }) => {
  await page.goto('/');
  await openSector(page);
  await page.getByRole('group', { name: 'Karte des Subsektors' }).getByRole('button', { name: /^0405, Kessra: Weltkarte öffnen/ }).click();
  await page.getByRole('group', { name: 'Zoomstufen' }).getByRole('button', { name: 'System' }).click();
  const chip = page.getByRole('button', { name: 'Orte ▾' });
  await expect(chip).toHaveAttribute('aria-expanded', 'false');
  await chip.click();
  const places = page.getByRole('region', { name: 'Orte' });
  await expect(places).toContainText('F0 V');
  await expect(places).toContainText('leere Bahn');
  await expect(places.getByRole('button', { name: /^Kessra · Gruppe|^KESSRA|^Kessra / }).first()).toBeVisible();
  await places.getByRole('button', { name: /^Kessra 3 / }).click();
  await expect(places).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^Kessra 3 · 0405-/ })).toBeVisible();
  await expect(page.getByRole('group', { name: /^Systemkarte von / }).getByRole('button', { name: 'Kessra 3', exact: true })).toHaveClass(/selected/);
});
