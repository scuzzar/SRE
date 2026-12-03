import { expect, test, type Locator, type Page } from '@playwright/test';
import { oracle } from './layout';

// Alte Spielstände (2026-12-03): Vor dem Stift hatte eine Notiz einen einzigen Text und eine Kartenfrage
// stand als Text da. Liegt so etwas im lokalen Speicher, muß die App damit starten – sonst hilft sie dem
// Spieler nicht einmal mehr, seine Stände zu sichern (gemeldet 3. Dezember 2026: „Die App konnte nicht
// starten“). Die Umstellung selbst prüft `platform.test.ts`; dieser Test spielt den Notfall: Speicher von
// Hand belegen, App neu laden, sehen, daß alles da ist und sich weiterführen läßt.

/** Ein Stand, wie er vor dem Stift im Gerät lag: Notizen mit `text`, eine Frage als Text. */
const alt = {
  id: 'alt',
  key: 'key-alt',
  changedAt: '2026-12-01T09:20:00.000Z',
  name: 'Vor dem Stift',
  characters: [],
  log: [
    { kind: 'note', at: '2026-12-01T09:00:00.000Z', text: 'Wir landen auf Regina.\nDie Werft will drei Tage, also warten wir.' },
    { kind: 'note', at: '2026-12-01T09:05:00.000Z', text: 'Nur eine Zeile.' },
    { kind: 'card', at: '2026-12-01T09:07:00.000Z', question: 'Ist Halvek ehrlich?', oracle: 61, odds: 'medium', chance: 50, items: [] },
  ],
  hexes: [],
  bookings: [],
  ships: [],
  stash: [],
  encounters: [],
  missions: [],
  day: 0,
};

/** Legt den Stand in den lokalen Speicher, wie er dort von früher liegt, und macht ihn zum offenen. */
async function seed(page: Page): Promise<void> {
  await page.evaluate(async (campaign) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('solo-rpg-engine');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const finished = (tx: IDBTransaction) =>
      new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    const tx = db.transaction(['campaigns', 'settings'], 'readwrite');
    tx.objectStore('campaigns').clear();
    tx.objectStore('campaigns').put({ key: campaign.id, campaign });
    tx.objectStore('settings').put({ key: 'open', value: campaign.id });
    await finished(tx);
    db.close();
  }, alt);
}

/** Die App mit dem alten Stand starten: erst der Speicher, dann neu laden, dann ins Log. */
async function boot(page: Page, url = '/'): Promise<Locator> {
  await page.goto('/');
  await seed(page);
  await page.goto(url);
  await expect(page.getByText('Die App konnte nicht starten')).toHaveCount(0);
  await page.locator('nav').getByRole('button', { name: 'Log', exact: true }).click();
  return oracle(page);
}

/** Die Zeile der alten Notiz mit dem mehrzeiligen Text; ist sie zu, klappt sie diese Hilfe auf. */
const notiz = (log: Locator, kopf: string, körper?: string) => {
  const zeile = log.locator('.log-row', { hasText: kopf });
  return {
    zeile,
    /** Aufklappen, falls der Körper noch nicht zu sehen ist (eine offene Notiz hat keinen Zeilenknopf mehr). */
    async show() {
      if (körper === undefined || (await log.getByText(körper).count()) === 0) await zeile.locator('.log-row-button').click();
      await expect(log.getByText(kopf)).toBeVisible();
      if (körper !== undefined) await expect(log.getByText(körper)).toBeVisible();
    },
  };
};

test('ein Stand von vor dem Stift startet und zeigt Kopf und Körper seiner Notizen', async ({ page }) => {
  const log = await boot(page);
  const dreiTage = notiz(log, 'Wir landen auf Regina.', 'Die Werft will drei Tage, also warten wir.');
  // In der Zeile steht der Kopf, ein „lang ▾" sagt, daß noch ein Körper dahinterkommt.
  await expect(dreiTage.zeile).toContainText('Wir landen auf Regina.');
  await expect(dreiTage.zeile.locator('.row-note-lang')).toHaveText('lang ▾');
  const eineZeile = notiz(log, 'Nur eine Zeile.');
  await expect(eineZeile.zeile).toContainText('Nur eine Zeile.');
  await expect(eineZeile.zeile.locator('.row-note-lang')).toHaveCount(0);
  await dreiTage.show();
});

test('die Frage einer Karte von vor dem Stift steht als Text im Log', async ({ page }) => {
  const log = await boot(page);
  await expect(log.getByText('„Ist Halvek ehrlich?“')).toBeVisible();
});

test('eine Notiz von vor dem Stift läßt sich weiterführen, Kopf und Körper bleiben der alte Text', async ({ page }) => {
  const log = await boot(page, '/?stift=1');
  const dreiTage = notiz(log, 'Wir landen auf Regina.', 'Die Werft will drei Tage, also warten wir.');
  await dreiTage.show();
  await log.getByRole('button', { name: 'Notiz ändern' }).click();
  const sheet = page.getByRole('dialog', { name: /^Notiz/ });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('textarea').first()).toHaveValue('Wir landen auf Regina.');
  await expect(sheet.locator('textarea').nth(1)).toHaveValue('Die Werft will drei Tage, also warten wir.');
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(sheet).toBeHidden();
  await dreiTage.show();
});
