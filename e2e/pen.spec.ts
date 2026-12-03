import { expect, test, type Locator, type Page } from '@playwright/test';
import { oracle, revealed } from './layout';

// Der Stift-Betrieb (2026-12-03): Notiz und Deutung sind eine Detailseite mit Schreibflächen, im
// Log steht die Handschrift als Bild. Diese Tests schalten den Stift-Betrieb über `?stift=1` an und
// schreiben mit der Maus (auf der Fläche schreiben Stiftspitze und Maus). Der Finger wird über echte
// Berührungsereignisse gespielt – er schreibt nie, er scrollt.

test.use({ hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.goto('/?stift=1');
});

/** Die Notiz-Seite öffnen: beide Felder stehen im Stift-Betrieb von vornherein auf Handschrift. */
async function openNote(page: Page): Promise<Locator> {
  await oracle(page).getByRole('button', { name: 'Notiz', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: /^Notiz/ });
  await expect(sheet).toBeVisible();
  return sheet;
}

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

/** Die Notiz-Seite öffnen, Kopf und Körper beschreiben und notieren. */
async function writeNote(page: Page, bodyRows: readonly number[]) {
  const sheet = await openNote(page);
  const pads = sheet.locator('.ink-pad canvas');
  await write(page, pads.nth(0), [0.5]);
  if (bodyRows.length > 0) await write(page, pads.nth(1), bodyRows);
  await sheet.getByRole('button', { name: 'Notieren' }).click();
  await expect(sheet).toBeHidden();
}

/** Wie viel die Fläche zeigt – linienlos wäre eine leere Fläche ganz frei. */
async function inkZeilen(pad: Locator): Promise<{ ink: number; höhe: number; pixel: number }> {
  return pad.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const ctx = c.getContext('2d')!;
    const bilder = ctx.getImageData(0, 0, c.width, c.height).data;
    let ink = 0;
    let pixel = 0;
    for (let y = 0; y < c.height; y++) {
      let zeile = false;
      for (let x = 0; x < c.width; x++) {
        if (bilder[(y * c.width + x) * 4 + 3]! > 0) {
          pixel++;
          zeile = true;
        }
      }
      if (zeile) ink++;
    }
    return { ink, höhe: c.height, pixel };
  });
}

/** Eine Berührung über die Fläche ziehen – so wie ein Finger es tut. */
async function touch(page: Page, from: { x: number; y: number }, dy: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const punkt = (y: number) => [{ x: from.x, y, radiusX: 8, radiusY: 8 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punkt(from.y) });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punkt(from.y + (dy * i) / 6) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('Im Stift steht jedes Feld auf Handschrift, die Handlung steht in der Aktionsleiste', async ({ page }) => {
  const sheet = await openNote(page);
  // Kein Tippfeld weit und breit: geschrieben wird, umgeschaltet wird, wenn getippt werden soll.
  await expect(sheet.locator('textarea')).toHaveCount(0);
  await expect(sheet.locator('.ink-pad')).toHaveCount(2);
  // Umgeschaltet wird, wenn getippt werden soll.
  await expect(sheet.getByRole('button', { name: 'Stattdessen tippen' })).toHaveCount(2);
  // Die eine Handlung unten in der Aktionsleiste wie auf jeder anderen Detailseite.
  const foot = sheet.locator('.dock .actions');
  await expect(foot.locator('.action')).toHaveCount(1);
  await expect(foot.getByRole('button', { name: 'Notieren' })).toBeVisible();
  const box = (await foot.boundingBox())!;
  const sheetBox = (await sheet.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(sheetBox.y + sheetBox.height + 1);
});

test('Die Hilfslinien stehen auf der Fläche: der Kopf zwischen zwei, der Körper auf Linien', async ({ page }) => {
  const sheet = await openNote(page);
  const pads = sheet.locator('.ink-pad canvas');
  const kopf = await inkZeilen(pads.nth(0));
  const körper = await inkZeilen(pads.nth(1));
  // Gezeichnete Linien, nicht ein Hintergrund: was nichts zeigt, ist frei, und Linien sind schmal.
  expect(kopf.ink).toBeGreaterThanOrEqual(2);
  expect(kopf.ink).toBeLessThan(kopf.höhe * 0.2);
  expect(körper.ink).toBeGreaterThanOrEqual(kopf.ink);
  expect(körper.ink).toBeLessThan(körper.höhe * 0.2);
});

test('Der Körper füllt die Bauvorgabe nach unten und wächst mit jeder Zeile', async ({ page }) => {
  const sheet = await openNote(page);
  const pads = sheet.locator('.ink-pad canvas');
  const head = (await pads.nth(0).boundingBox())!;
  const body = (await pads.nth(1).boundingBox())!;
  const sheetBox = (await sheet.boundingBox())!;
  // Der Kopf bleibt eine Zeile, der Körper füllt, was der Bildschirm hergibt.
  expect(body.height).toBeGreaterThan(head.height * 3);
  expect(body.height).toBeGreaterThan(sheetBox.height * 0.35);
  // Geschrieben wird nur auf der Fläche: unter ihr steht kein Feld, auf dem man nicht schreiben kann.
  const foot = (await sheet.locator('.dock').boundingBox())!;
  expect(body.y + body.height).toBeLessThanOrEqual(foot.y + 1);
});

test('Das Papier wächst nach unten, wenn die Spitze über den Rand will', async ({ page }) => {
  const sheet = await openNote(page);
  const pad = sheet.locator('.ink-pad canvas').nth(1);
  const vorher = (await pad.boundingBox())!;
  await write(page, pad, [0.98]);
  const nachher = (await pad.boundingBox())!;
  expect(nachher.height).toBeGreaterThan(vorher.height);
});

test('Der Radierer nimmt den ganzen Zug, nicht den Strichstückchen', async ({ page }) => {
  const sheet = await openNote(page);
  const pad = sheet.locator('.ink-pad canvas').nth(0);
  // Die Hilfslinien malt die Fläche selbst – gemessen wird gegen diesen leeren Stand.
  const leer = (await inkZeilen(pad)).ink;
  await write(page, pad, [0.5]);
  expect((await inkZeilen(pad)).ink).toBeGreaterThan(leer);
  await sheet.locator('.ink-pad').first().locator('.ink-eraser').click();
  // In der Mitte angesetzt: was der Stift in einem Zug schrieb, geht ganz.
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5, { steps: 2 });
  await page.mouse.up();
  expect((await inkZeilen(pad)).ink).toBe(leer);
});

test('Die Spitze des Stifts steht als Punkt auf der Fläche, kein Fadenkreuz', async ({ page }) => {
  const sheet = await openNote(page);
  const pad = sheet.locator('.ink-pad canvas').nth(0);
  const tip = sheet.locator('.ink-tip').first();
  // Finger schreiben nie – die Fläche nimmt keine Finger- und Handballenberührung.
  expect(await pad.evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
  await expect(tip).toHaveCSS('opacity', '0');
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
  await expect(tip).toHaveCSS('opacity', '1');
  // Ein Punkt, kein Kreuz: rund und so klein wie die Spitze.
  await expect(tip).toHaveCSS('border-radius', '50%');
  const width = await tip.evaluate((el) => el.getBoundingClientRect().width);
  expect(width).toBeLessThanOrEqual(10);
});

test('Der Finger scrollt allein den Fließtext, schreiben tut er nie', async ({ page }) => {
  const sheet = await openNote(page);
  const pads = sheet.locator('.ink-pad canvas');
  const kopf = pads.nth(0);
  const körper = pads.nth(1);
  const bau = sheet.locator('.note-detail-body');
  await write(page, kopf, [0.5]);
  // Über den Rand hinweg geschrieben: das Papier wächst, der Fließtext wird länger als der Raum.
  await write(page, körper, [0.97]);
  await expect(async () => {
    expect(await bau.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(10);
  }).toPass();
  const vorher = await inkZeilen(körper);
  const kopfOben = (await kopf.boundingBox())!.y;
  const oben = await bau.evaluate((el) => el.scrollTop);
  const box = (await körper.boundingBox())!;
  await touch(page, { x: box.x + box.width * 0.5, y: box.y + box.height * 0.6 }, -70);
  // Der Fließtext folgt dem Finger.
  await expect(async () => {
    expect(await bau.evaluate((el) => el.scrollTop)).toBeGreaterThan(oben);
  }).toPass();
  // Der Rest der Seite bleibt stehen: Kopf, Beschriftung und Aktionsleiste rühren sich nicht.
  expect((await kopf.boundingBox())!.y).toBe(kopfOben);
  // Und der Finger hat nichts geschrieben: die Spur ist pixelgleich.
  expect((await inkZeilen(körper)).pixel).toBe(vorher.pixel);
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
  // Nie größer als geschrieben: die kleine Zeile im Log steht in ihrer eigenen Größe.
  const geschrieben = await thumb.evaluate((el) => {
    const svg = el as SVGSVGElement;
    const viewBox = svg.getAttribute('viewBox')!.split(' ').map(Number);
    return viewBox[2]!;
  });
  expect(box.width).toBeLessThanOrEqual(Math.round(geschrieben) + 2);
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

test('Ein Tupfer mit dem Stift steht auf der Fläche – der Punkt über dem i', async ({ page }) => {
  const sheet = await openNote(page);
  const pad = sheet.locator('.ink-pad canvas').nth(0);
  const leer = (await inkZeilen(pad)).pixel;
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
  await page.mouse.down();
  await page.mouse.up();
  expect((await inkZeilen(pad)).pixel).toBeGreaterThan(leer);
});

test('Eine geschriebene Kartenfrage steht im Log als Bild, nicht als Kennzeichen', async ({ page }) => {
  await page.getByRole('button', { name: 'Karte ziehen' }).click();
  const card = page.getByRole('dialog', { name: 'Inspirationskarte' });
  await revealed(card);
  await write(page, card.locator('.card-question-pad canvas'), [0.5]);
  await card.getByRole('group', { name: 'Zufallsereignis' }).getByRole('button').first().click();
  await card.getByRole('button', { name: /in den Log übernehmen/ }).click();
  await expect(card).toBeHidden();
  const entry = page.locator('.entry.latest');
  await expect(entry.locator('.entry-question .ink-thumb')).toBeVisible();
  await expect(entry).not.toContainText('Handschrift (Stift)');
});

test('Ohne Stift ändert eine geschriebene Notiz die Detailseite – die Spur wird nie zu Text', async ({ page }) => {
  await writeNote(page, []);
  // Dasselbe Gerät ohne Stift-Betrieb, etwa das Handy nach dem Abgleich.
  await page.goto('/');
  const entry = page.locator('.entry.latest');
  const before = (await entry.locator('.note-text .ink-thumb').getAttribute('viewBox'))!;
  await entry.getByRole('button', { name: 'Notiz ändern' }).click();
  const detail = page.getByRole('dialog', { name: /Notiz ändern/ });
  await expect(detail.locator('.ink-pad')).toHaveCount(1);
  await expect(detail).not.toContainText('Handschrift (Stift)');
  // Das leere Körperfeld steht ohne Stift auf Tippen.
  await expect(detail.locator('textarea')).toHaveCount(1);
  await detail.getByRole('button', { name: 'Speichern' }).click();
  await expect(detail).toBeHidden();
  expect(await page.locator('.entry.latest .note-text .ink-thumb').getAttribute('viewBox')).toBe(before);
});
