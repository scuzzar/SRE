import { expect, test, type Page } from '@playwright/test';

// Wo etwas steht, hängt vom Layout ab: Auf dem Smartphone liegt unten das Ziehblatt mit der Navigationsleiste
// (Log ist einer davon) und der Aktionsleiste Notiz, 2W6, Karte; im Desktop-Modus steht links eine Spalte
// mit derselben Navigationsleiste, darunter das Log oder an seiner Stelle der Bereich. Diese Helfer halten die
// Tests davon frei.

/**
 * Zeit für schwere Läufe (Globus, Shop mit vielen Gegenständen, Raumkarte). Lokal gilt der
 * Wert; mit `CI` derselbe Faktor wie in `playwright.config.ts`, das Vierfache. Ein
 * `test.setTimeout` allein überschreibt nämlich die Zeit aus der Konfiguration – mit einem
 * kleineren Faktor fiele ein schwerer Lauf unter die Zeit eines gewöhnlichen.
 */
export function schwererLauf(ms: number) {
  test.setTimeout(process.env.CI !== undefined ? ms * 4 : ms);
}

/** Der gerade gewählte Bereich: auf dem Smartphone der Inhalt des Ziehblatts, im Desktop-Modus der Inhalt der Seitenspalte. */
export const host = (page: Page) => page.locator('.screen-host');

/** Log und die Aktionsleiste Notiz, 2W6, Karte: die Seitenspalte, sonst das Ziehblatt. */
export const oracle = (page: Page) => page.locator('.side-panel, .app:not(:has(.side-panel)) .tray');

/** Wo der Charakter oben steht: im gewählten Bereich, im Ziehblatt wie in der Seitenspalte. */
export const characters = (page: Page) => page.locator('.screen-host');

/** Die Detailseite Probe (2026-11-27): alle Charaktere untereinander, an der Stelle des offenen Bereichs. */
export const taskPage = (page: Page) => host(page).getByRole('region', { name: 'Probe', exact: true });

/** Die Charakterkarte eines Charakters auf der Detailseite Probe. */
export const taskCard = (page: Page, name: string) => taskPage(page).getByRole('article', { name });

/** Die Aktionsleiste des Logs; ist die Detailseite Probe offen, mit 2W6 und den drei Schwierigkeiten. */
export const dock = (page: Page) => oracle(page).getByRole('region', { name: 'Orakel und Proben' });

/** „2W6“ im Log antippen: Die Detailseite Probe geht auf. */
export async function openTaskPage(page: Page) {
  await dock(page).getByRole('button', { name: '2W6', exact: true }).click();
  await taskPage(page).waitFor();
}

/** 2W6 würfeln wie im Spiel: „2W6“ öffnet die Detailseite Probe, dort würfelt „2W6“ und schließt sie. */
export async function rollDice(page: Page) {
  await openTaskPage(page);
  await dock(page).getByRole('button', { name: '2W6', exact: true }).click();
  await expect(taskPage(page)).toBeHidden();
}

/**
 * Eine Probe würfeln: Detailseite Probe öffnen, beim Charakter die Fertigkeit antippen, dann den Knopf
 * der Schwierigkeit (Leicht, Mittel, Schwer).
 */
export async function rollTask(page: Page, name: string, skill: string, difficulty: 'Leicht' | 'Mittel' | 'Schwer' = 'Mittel') {
  await openTaskPage(page);
  await taskCard(page, name).getByRole('button', { name: skill, exact: true }).click();
  await dock(page).getByRole('button', { name: new RegExp(`^Probe ${difficulty}`) }).click();
}

/** Zum Log mit dem Charakter oben wechseln, über den Bereich Log. */
export async function openOracle(page: Page) {
  await page.getByRole('navigation', { name: 'Bereiche' }).getByRole('button', { name: 'Log', exact: true }).click();
}

/**
 * Zieht das Ziehblatt ganz hoch (nur auf dem Smartphone), damit Gesten wie langes Drücken oder Ziehen
 * den ganzen Bereich erreichen. Im Desktop-Modus tut es nichts.
 */
export async function expandTray(page: Page) {
  const grip = page.locator('.tray-grip');
  if ((await grip.count()) === 0) return;
  const box = (await grip.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, 0, { steps: 8 });
  await page.mouse.up();
}

/** Zum Subsektor: Er ist die Grundkarte, solange kein Globus offen ist; ✕ auf dem Globus führt hin. */
export async function openSector(page: Page) {
  const close = page.locator('.globe-full').getByRole('button', { name: 'Schließen', exact: true });
  if ((await close.count()) > 0) await close.click();
  await page.getByRole('group', { name: 'Karte des Subsektors' }).waitFor();
}

/** Die Einträge des Logs: das Neueste als Kasten, Älteres als Zeile; ohne die Trennzeilen der Spieltage. */
export const entries = (page: Page) => oracle(page).locator('.log ol > li:not(.log-day)');

/** Solange die Karte hereinkommt, beendet ein Tippen nur die Animation; das Tippen auf die Zählung tut sonst nichts. */
export async function revealed(card: ReturnType<Page['getByRole']>) {
  await card.locator('.sheet-foot .count').click();
}

/** Einen der fünf Bereiche in der Navigationsleiste wählen: Log, Begegnung, Charaktere, Schiff, Missionen. */
export async function openTab(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Bereiche' }).getByRole('button', { name, exact: true }).click();
}

/**
 * Lässt im laufenden Systemflug ein fremdes Schiff von Hand auftauchen (2026-11-30): im Bereich Begegnung,
 * Abschnitt Raumbegegnung, dann zurück in den Bereich Schiff (dort springt der Systemflug auf Kampf).
 */
export async function foeByHand(page: Page, design: string, intent: 'attack' | 'flee' | 'ignore') {
  await openTab(page, 'Begegnung');
  const area = page.getByRole('region', { name: 'Begegnung' });
  await area.getByRole('button', { name: 'Von Hand …' }).click();
  await area.getByRole('combobox', { name: 'Entwurf des fremden Schiffs' }).selectOption(design);
  await area.getByRole('combobox', { name: 'Absicht' }).selectOption(intent);
  await area.getByRole('button', { name: 'Auftauchen lassen' }).click();
  await openTab(page, 'Schiff');
}

/** In einem Bereich mit Unterreiter oben (Begegnung, Charaktere) einen Teil wählen; der Bereich öffnet sich dafür, wenn nötig. */
export async function openPart(page: Page, area: 'Begegnung' | 'Charaktere', part: string) {
  const tab = page.getByRole('tablist', { name: area }).getByRole('tab', { name: part, exact: true });
  if ((await tab.count()) === 0) await openTab(page, area);
  await tab.click();
}

/** Im Bereich Charaktere oben auf SC, NSC oder Kasse umschalten. */
export const openPeople = (page: Page, part: 'SC' | 'NSC' | 'Kasse') => openPart(page, 'Charaktere', part);

/** Im Bereich Begegnung oben auf Kampf umschalten. */
export const openCombat = (page: Page) => openPart(page, 'Begegnung', 'Kampf');

/**
 * Der Knopf ⌖ öffnet die Weltkarte des Aufenthaltsorts und, hat sie einen, den Globus; sonst erzeugt
 * ihn „Globus erzeugen“ (2026-11-20d: der Globus entsteht nur auf Knopfdruck).
 */
export async function openHomeGlobe(page: Page) {
  await page.getByRole('button', { name: /^Aufenthaltsort .*Globus öffnen/ }).click();
  const create = page.getByRole('button', { name: 'Globus erzeugen' });
  await expect(page.locator('.globe-full').or(create).first()).toBeVisible();
  const created = await create.isVisible();
  if (created) await create.click();
  await page.locator('.loading-overlay').waitFor({ state: 'detached', timeout: 30_000 });
  await expect(page.locator('.globe-full')).toBeVisible();
  // Mit dem neuen Globus wählt die Gruppe zuerst ihren Landeplatz (2026-11-21).
  if (created) await land(page);
  else await landAtFirstPort(page);
}

/** Landet die Gruppe, steht die Seite Landeplatz da (2026-11-21, auf dem Globus seit 2026-12-06). */
export async function landAtFirstPort(page: Page) {
  const landing = landingSheet(page);
  if (await landing.isVisible()) await land(page);
}

/** Die Seite Landeplatz (2026-12-06): das Blatt unter dem Globus, im Ziehblatt. */
export function landingSheet(page: Page) {
  return page.getByRole('region', { name: /^Landeplatz auf / });
}

/**
 * Landet über die Seite Landeplatz: ein Klick auf eine Zeile genügt. Hat die Welt keinen Hafen, tippt
 * man zuerst ein Feld auf dem Globus an; es steht dann als erste Zeile mit fettem Rand da.
 */
export async function land(page: Page) {
  const landing = landingSheet(page);
  await expect(landing).toBeVisible();
  const rows = landing.getByRole('button');
  if ((await rows.count()) > 0) {
    await rows.first().click();
  } else {
    const canvas = page.locator('.globe-full').getByRole('img', { name: /^Globus von / });
    const box = (await canvas.boundingBox())!;
    await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
    // Ein Tipp wartet kurz auf ein zweites (Doppeltippen zoomt), dann steht die Auswahl in der Liste.
    await expect(rows).toHaveCount(1, { timeout: 5_000 });
    await rows.first().click();
  }
  await expect(landing).toHaveCount(0);
}

/** Auf dem Globus des Aufenthaltsorts die Hauptstadt antippen (über „Orte“); öffnet erst den Globus, wenn nötig. */
export async function pickCapital(page: Page) {
  const globe = page.locator('.globe-full');
  if ((await globe.count()) === 0) await openHomeGlobe(page);
  await page.locator('.loading-overlay').waitFor({ state: 'detached', timeout: 30_000 });
  await page.locator('.globe-full').getByRole('button', { name: /^Orte/ }).click();
  await page.getByRole('region', { name: 'Orte' }).getByRole('button').filter({ has: page.locator('.globe-dot.capital') }).click();
}

/** Den Shop öffnen: Einkaufen geht nur in einer Stadt, also die Hauptstadt des Aufenthaltsorts antippen und dort „Einkaufen“. */
export async function openShop(page: Page) {
  await pickCapital(page);
  await page.getByRole('button', { name: 'Einkaufen', exact: true }).click();
}

/**
 * Würfelt fest: legt vor dem ersten Laden der App eine gleichbleibende Zahlenfolge unter
 * `crypto.getRandomValues`, die Quelle aller Würfe (`src/platform/random.ts`). Der Test würfelt
 * damit wie beim letzten Lauf: Welten, Tabellenzeilen und Entfernungen stehen jedes Mal gleich,
 * sodass er sein Ergebnis verlangen kann, statt auf den Zufall zu warten. `anfang` ist der Start
 * der Folge – ein anderer Wert heißt andere, aber wieder dieselben Würfe. Vor `page.goto` aufrufen.
 */
export async function wuerfelgleich(page: Page, anfang = 20261126): Promise<void> {
  await page.addInitScript((start: number) => {
    let zustand = (start >>> 0) || 1;
    // xorshift32: Periode 2^32 − 1, in allen Bits brauchbar verteilt.
    const weiter = (): number => {
      zustand = (zustand ^ (zustand << 13)) >>> 0;
      zustand = (zustand ^ (zustand >>> 17)) >>> 0;
      zustand = (zustand ^ (zustand << 5)) >>> 0;
      return zustand;
    };
    // Nur diese eine Eigenschaft wird verdeckt; `crypto.randomUUID` (Schlüssel) bleibt die echte.
    Object.defineProperty(window.crypto, 'getRandomValues', {
      value: (feld: { readonly length: number; [index: number]: number }) => {
        for (let i = 0; i < feld.length; i++) feld[i] = weiter();
        return feld;
      },
    });
  }, anfang);
}

/** Die Systemkarte (2026-12-07): Knopf „System“ der Zoomstufen, dann ein Tipp auf eine Welt öffnet ihre Weltkarte. */
export async function openSystemWorld(page: Page, name: string) {
  await page.getByRole('group', { name: 'Zoomstufen' }).getByRole('button', { name: 'System' }).click();
  await page.getByRole('group', { name: /^Systemkarte von / }).getByRole('button', { name, exact: true }).click();
}

/**
 * Der Systemflug an einer Welt (2026-12-07d): Knopf „System“, ein Tipp auf die Welt, dann „Starten“ an ihrer
 * Weltkarte; das Schiff steht danach in der Systemkarte (eine eigene Raumkarte gibt es nicht mehr).
 */
export async function startFlightAt(page: Page, name: string) {
  await openSystemWorld(page, name);
  await page.getByRole('region', { name: 'An der Welt' }).getByRole('button', { name: 'Starten', exact: true }).click();
  // Die Startbühne (2026-12-07j) deckt kurz alles; ein Mausklick ginge sonst an sie.
  await expect(page.locator('.liftoff-stage')).toHaveCount(0, { timeout: 5_000 });
  const canvas = page.locator('canvas.system-flight');
  await expect(canvas).toHaveAttribute('data-coast', /\d/);
  // Die Karte fährt kurz animiert an die Welt heran: warten, bis der Schubkreis still steht.
  await expect
    .poll(async () => {
      const a = await canvas.getAttribute('data-coast');
      await page.waitForTimeout(150);
      return a === (await canvas.getAttribute('data-coast'));
    })
    .toBe(true);
}
