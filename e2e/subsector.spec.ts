import { expect, test, type Page } from '@playwright/test';
import { openSector } from './layout';

test.use({ reducedMotion: 'reduce' });

const map = (page: Page) => page.getByRole('group', { name: 'Karte des Sektors' });

/** Mit dem Mausrad so weit heraus- bzw. hineinzoomen, bis die Subsektoren antippbar sind bzw. nicht mehr. */
async function zoom(page: Page, far: boolean): Promise<void> {
  const box = (await map(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 4);
  const any = map(page).getByRole('button', { name: /^Subsektor A/ });
  for (let i = 0; i < 15 && ((await any.count()) > 0) !== far; i++) await page.mouse.wheel(0, far ? 300 : -300);
  await expect(any).toHaveCount(far ? 1 : 0);
}

// Namen und Dichte (2026-12-12): Die Demo hat den festen Sektor „Kessra-Weite“; Subsektor B ist dicht,
// F dünn. Weit herausgezoomt öffnet ein Tipp auf einen Subsektor seinen Kurzdialog.
test('Subsektoren: weit herausgezoomt antippen, Sektor umbenennen, Dichte ändern, Subsektor würfeln', async ({ page }) => {
  await page.goto('/');
  await openSector(page);
  // Herangezoomt sind es Felder, keine Subsektoren.
  await expect(map(page).getByRole('button', { name: /^Subsektor / })).toHaveCount(0);
  await zoom(page, true);
  await expect(map(page).getByRole('button', { name: 'Subsektor B Vantor, dicht: öffnen' })).toHaveCount(1);
  await expect(map(page).getByRole('button', { name: 'Subsektor F Avery, dünn: öffnen' })).toHaveCount(1);
  // Der Name des Sektors steht groß über dem Sektor (oben in der Leiste kürzt ihn das Handy).
  await expect(map(page).locator('.sector-label')).toHaveText('Kessra-Weite');

  // Subsektor P: Name und Dichte ändern, den Sektor umbenennen, dann alles würfeln.
  await map(page).getByRole('button', { name: 'Subsektor P Ennis, normal: öffnen' }).dispatchEvent('click');
  let sheet = page.getByRole('dialog', { name: 'Subsektor P' });
  await expect(sheet).toContainText('0 Welten · 80 offen');
  await sheet.getByRole('button', { name: 'Sektor Kessra-Weite ✎' }).click();
  const nameSheet = page.getByRole('dialog', { name: 'Name des Sektors' });
  await nameSheet.getByLabel('Name').fill('Randlande');
  await nameSheet.getByRole('button', { name: 'Übernehmen' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(map(page).locator('.sector-label')).toHaveText('Randlande');

  await map(page).getByRole('button', { name: 'Subsektor P Ennis, normal: öffnen' }).dispatchEvent('click');
  sheet = page.getByRole('dialog', { name: 'Subsektor P' });
  await expect(sheet.getByRole('button', { name: 'Sektor Randlande ✎' })).toBeVisible();
  await sheet.getByLabel('Name').fill('Sturmgrenze');
  await sheet.getByRole('radio', { name: /dicht/ }).click();
  await expect(sheet.getByRole('radio', { name: /dicht/ })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByRole('button', { name: 'Subsektor würfeln · 80 Felder' }).click();
  const ask = page.getByRole('dialog', { name: 'Subsektor P würfeln?' });
  await expect(ask).toContainText('80 offene Felder bekommen ihr Vorkommen (dicht, Welt bei 3+)');
  await ask.getByRole('button', { name: 'Würfeln' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Name und Dichte gelten, alle 80 Felder sind gewürfelt; bei 3+ gibt es fast immer über 40 Welten.
  await map(page).getByRole('button', { name: 'Subsektor P Sturmgrenze, dicht: öffnen' }).dispatchEvent('click');
  sheet = page.getByRole('dialog', { name: 'Subsektor P' });
  await expect(sheet).toContainText('· 0 offen');
  const worlds = Number((await sheet.locator('.subsector-facts').textContent())?.match(/(\d+) Welt/)?.[1]);
  expect(worlds).toBeGreaterThan(40);
  await expect(sheet.getByRole('button', { name: 'Alle Felder sind gewürfelt' })).toBeDisabled();
  await sheet.getByRole('button', { name: 'Abbrechen' }).click();

  // Wieder herangezoomt: Ein Feld im dünnen Subsektor F nennt seinen Subsektor und den Zielwert.
  await zoom(page, false);
  await map(page).getByRole('button', { name: '0911, nicht erzeugt' }).dispatchEvent('click');
  const dock = page.locator('.sector-dock');
  await expect(dock).toContainText('Feld 0911 · F · Avery · dünn');
  await expect(dock.getByRole('button', { name: /Vorkommen würfeln/ })).toContainText('Welt bei 5+');
});
