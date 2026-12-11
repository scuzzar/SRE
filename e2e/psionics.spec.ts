import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openHomeGlobe, openTab, schwererLauf, wuerfelgleich } from './layout';

/**
 * Psionik (2026-12-10b): Die Demo mit Kessra auf Bevölkerung 10, einer Zweigstelle (schon gewürfelt) und
 * Streetwise-6 beim ersten SC; exportiert, geändert und wieder eingelesen.
 */
async function withInstitute(page: Page) {
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Menü', exact: true }).click();
  await page.getByRole('navigation', { name: 'Menü' }).getByRole('button', { name: 'Kampagnen wechseln und verwalten' }).click();
  const sheet = page.getByRole('dialog', { name: 'Kampagnen' });
  const downloading = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Kampagne exportieren' }).click();
  const file = JSON.parse(readFileSync(await (await downloading).path(), 'utf8')) as {
    campaign: { name: string; hexes: { main?: string; worlds: { id: string; uwp: { population?: number }; institute?: boolean }[] }[]; characters: { npc?: boolean; skills: { of: string; level: number; retired: boolean }[] }[] };
  };
  const world = file.campaign.hexes.find((h) => h.main === '0405')!.worlds.find((w) => w.id === '0405')!;
  world.uwp.population = 10;
  world.institute = true;
  const pc = file.campaign.characters.find((c) => !c.npc)!;
  pc.skills = [...pc.skills.filter((s) => s.of !== 'streetwise'), { of: 'streetwise', level: 6, retired: false }];
  file.campaign.name = 'Psionik';
  await sheet.locator('input[type=file]').setInputFiles({ name: 'psionik.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await expect(sheet).toBeHidden();
}

test('Psionik: PI suchen an der Welt, an der Zweigstelle prüfen und trainieren, die blaue Stelle im UPP', async ({ page }) => {
  schwererLauf(120_000);
  await wuerfelgleich(page);
  await withInstitute(page);
  await openHomeGlobe(page);
  // Gleich nach der Landung nimmt der Globus den Tipp auf den Namen noch nicht immer an.
  const title = page.getByRole('button', { name: /^Kessra, UWP .*: die Weltkarte$/ });
  await expect(async () => {
    if ((await title.getAttribute('aria-expanded')) !== 'true') await title.click();
    await expect(title).toHaveAttribute('aria-expanded', 'true', { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  // Wer sucht, wählt die App: der mit Streetwise-6; darunter Zielwert und DM, nie Prozent.
  const search = page.getByRole('button', { name: /^PI suchen: Kira, 9\+ · DM \+6$/ });
  await expect(search).toBeVisible();
  await search.click();
  const stage = page.getByRole('alertdialog');
  await expect(stage).toContainText('Psionik · Suche');
  await expect(stage.getByRole('heading')).toHaveText('ZWEIGSTELLE GEFUNDEN');
  await stage.getByRole('button', { name: 'Zur Zweigstelle' }).click();
  // Am Feld der Zweigstelle: Prüfen und Training, solange die Gruppe nicht dort ist, ausgegraut.
  const move = page.getByRole('button', { name: /^Gruppe (hierher|in diese Stadt) setzen$/ });
  if (await move.isEnabled()) {
    await expect(page.getByRole('button', { name: 'Prüfen', exact: true })).toBeDisabled();
    await move.click();
  }
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  const choose = page.getByRole('dialog', { name: 'Wer lässt sich prüfen?' });
  await choose.getByRole('textbox').fill('30');
  await choose.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await expect(stage).toContainText('Psionik · Prüfung');
  await expect(stage.getByRole('heading')).toHaveText(/^PSR \d+$/);
  await stage.getByRole('button', { name: 'Weiter', exact: true }).click();
  // Training: buchen, dann sechs Würfe Schritt für Schritt, je mit Zielwert und DM.
  await page.getByRole('button', { name: 'Training', exact: true }).click();
  await page.getByRole('dialog', { name: 'Wer trainiert?' }).getByRole('button', { name: 'Weiter', exact: true }).click();
  const training = page.getByRole('dialog', { name: /^Training · / });
  await training.getByRole('button', { name: 'Trainieren · Cr 100.000' }).click();
  for (let dm = 1; dm <= 6; dm++) {
    await training.getByRole('radio').first().click();
    await training.getByRole('button', { name: new RegExp(`^Würfeln · .* DM −${dm}$`) }).click();
    await expect(stage).toContainText('Psionik · Training');
    await stage.getByRole('button', { name: 'Weiter', exact: true }).click();
  }
  await training.getByRole('button', { name: 'Fertig' }).click();
  await openTab(page, 'Charaktere');
  await expect(page.getByRole('article', { name: /^Kira/ }).getByLabel(/^Psi-Punkte \d+$/)).toBeVisible();
  await expect(page.getByRole('article', { name: /^Kira/ })).toContainText('Psionik');
});
