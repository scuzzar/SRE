import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openCombat, wuerfelgleich } from './layout';

/**
 * Psionik im Kampf (2026-12-10b): der Kampf aus `fixtures/moral-flucht.json`, Kira als trainierte
 * Telepathin (Psi-Stärke 12, Telepathy 10, Awareness 9). Assault steht neben den Waffen, Awareness
 * als Zeile über der Leiste.
 */
async function importPsiFight(page: Page) {
  const file = JSON.parse(readFileSync(new URL('fixtures/moral-flucht.json', import.meta.url), 'utf8')) as { campaign: { name: string; characters: { id: string; psionics?: unknown }[] } };
  const kira = file.campaign.characters.find((c) => c.id === 'c1')!;
  kira.psionics = { rating: 12, trained: 403000, talents: [{ talent: 'telepathy', level: 10 }, { talent: 'awareness', level: 9 }] };
  file.campaign.name = 'Psi-Kampf';
  await page.getByRole('banner').getByRole('button', { name: 'Menü', exact: true }).click();
  await page.getByRole('navigation', { name: 'Menü' }).getByRole('button', { name: 'Kampagnen wechseln und verwalten' }).click();
  const sheet = page.getByRole('dialog', { name: 'Kampagnen' });
  await sheet.locator('input[type=file]').setInputFiles({ name: 'psi-kampf.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await expect(sheet).toBeHidden();
}

test('Psionik im Kampf: Awareness ohne Zug, Assault macht das Ziel bewusstlos', async ({ page }) => {
  test.setTimeout(90_000);
  await wuerfelgleich(page);
  await page.goto('/');
  await importPsiFight(page);
  await openCombat(page);
  const live = page.locator('.fight-dock .visually-hidden[aria-live]');
  const morale = page.getByRole('dialog', { name: 'Moral' });
  // Bis Kira am Zug ist: die anderen setzen aus.
  for (let zug = 0; zug < 8 && !(await live.textContent())?.includes('Am Zug: Kira'); zug += 1) {
    if (await morale.isVisible().catch(() => false)) await morale.getByRole('button', { name: 'Weiter' }).click();
    else await page.locator('.fight-dock').getByRole('button', { name: /^(Ausweichen|Aussetzen)$/ }).click();
  }
  await expect(live).toContainText('Am Zug: Kira');
  if (!(await live.textContent())?.includes('Ziel:')) await page.locator('.fcard.npcs:not(.out) .fcard-main').first().click();

  // Awareness: Kurzdialog, Einsetzen kostet Punkte, aber keinen Zug.
  const boost = page.getByRole('button', { name: /^Awareness · noch 12 Punkte$/ });
  await expect(boost).toBeVisible();
  await boost.click();
  const sheet = page.getByRole('dialog', { name: 'Awareness · Kira Vant' });
  await sheet.getByRole('button', { name: /^Einsetzen · 1 Punkt$/ }).click();
  await expect(page.getByRole('button', { name: /^Awareness · noch 11 Punkte$/ })).toBeVisible();
  await expect(live).toContainText('Am Zug: Kira');

  // Assault: neben den Waffen, gegen ungeschirmte Marines ohne Wurf; dann 2W6 + 6 Wunden.
  const before = await page.locator('.fcard.npcs .state-icon.unconscious, .fcard.npcs .state-icon.dead, .fcard.npcs .state-icon.serious').count();
  await page.locator('.fight-dock .atk.psi-atk').click();
  const stage = page.getByRole('alertdialog');
  await expect(stage).toContainText('Psionik · Assault');
  await expect(stage.getByRole('heading')).toHaveText(/WUNDEN/);
  await stage.getByRole('button', { name: 'Weiter', exact: true }).click();
  await expect(stage).toBeHidden();
  await expect(page.locator('.fcard.npcs .state-icon.unconscious, .fcard.npcs .state-icon.dead, .fcard.npcs .state-icon.serious')).toHaveCount(before + 1);
});
