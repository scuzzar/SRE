import { expect, test } from '@playwright/test';
import { host, revealed, openTab, schwererLauf, openOracle, openSector, openPeople, openHomeGlobe, land, rollDice } from './layout';

test.use({ reducedMotion: 'reduce' });

test('Sektor: Hex-Karte, Weltenerschaffung Wurf für Wurf, Welt öffnen', async ({ page }) => {
  await page.goto('/');
  await openSector(page);
  const map = page.getByRole('group', { name: 'Karte des Sektors' });
  // Die Demo-Kampagne hat schon die Startwelt Kessra auf 0405. Gezeichnet ist der Ausschnitt um ihren
  // Subsektor (2026-12-11: ein Sektor aus 32 × 40, gezeichnet nur, was zu sehen ist, mit Rand).
  await expect(map.getByRole('button', { name: '0405, Kessra: Weltkarte öffnen, die Gruppe ist hier' })).toBeVisible();
  await expect(map.getByRole('button', { name: '0810, nicht erzeugt' })).toHaveCount(1);
  await expect(map.getByRole('button', { name: '3240, nicht erzeugt' })).toHaveCount(0);

  // Das Vorkommen wird im Sektor gewürfelt, nicht auf der Weltkarte.
  let named = false;
  for (const id of ['0101', '0202', '0303', '0404', '0505', '0606', '0707', '0408', '0109', '0210']) {
    // Untere Reihen liegen am Handy unter dem Ziehblatt; das Feld wird direkt angetippt.
    await map.getByRole('button', { name: `${id}, nicht erzeugt` }).dispatchEvent('click');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const dock = page.locator('.sector-dock');
    await expect(dock).toContainText(`Feld ${id}`);
    await dock.getByRole('button', { name: /Vorkommen würfeln/ }).click();
    if (await dock.getByText('Kein System in diesem Feld').isVisible()) {
      await expect(map.getByRole('button', { name: `${id}, leer` })).toBeVisible();
      continue;
    }
    await dock.getByRole('button', { name: 'Welt erschaffen' }).click();
    // Die Weltkarte steht jetzt im Ziehblatt bzw. in der Seitenspalte, schiebbar wie jedes Feld.
    const dialog = page.getByRole('region', { name: `Weltenerschaffung ${id}` });
    // Der Hinweis und der Würfelknopf stehen in der Aktionsleiste unten, wie beim Orakel, nicht im Feld.
    await expect(page.locator('.generation-prompt')).toHaveText('Systeminhalt: Raumhafen');
    // „Später weiter“ behält die Welt in Erschaffung.
    await dialog.getByRole('button', { name: 'Später weiter' }).click();
    await map.getByRole('button', { name: `${id}, in Erschaffung: fortsetzen` }).click();
    await expect(dialog.getByRole('button', { name: 'Verwerfen' })).toBeVisible();
    // Nach dem TL steht die Oberfläche da, wo früher die Würfe standen; eine Liste der Würfe gibt es nicht.
    for (let i = 0; i < 30 && !(await page.getByRole('button', { name: 'Sternsystem würfeln' }).isVisible()); i++) await page.locator('.generation-main').click();
    await expect(dialog.getByRole('region', { name: 'Oberfläche' })).toContainText('% Wasser');
    // Danach kommt das Sternsystem mit eigenem Knopf; die Übersicht zeigt Sterne und Bahnen.
    await expect(page.locator('.generation-prompt')).toContainText('Sternsystem nach Book 6');
    await page.getByRole('button', { name: 'Sternsystem würfeln' }).click();
    // Das System zeigt die Systemkarte (2026-12-07); die Weltkarte nennt Art und Lage der Welt, ohne Unterreiter.
    await expect(dialog.getByRole('tab', { name: 'System' })).toHaveCount(0);
    await expect(dialog.locator('.world-place')).toContainText(/Bahn \d|Mond/);
    await expect(dialog.getByRole('region', { name: 'Würfe' })).toHaveCount(0);
    // Das Weltsymbol steht auf der Karte, nicht im Blatt.
    await expect(dialog.getByRole('img', { name: /^Weltsymbol von / })).toHaveCount(0);
    // Ein Name ist schon vorgeschlagen (2026-11-30); hier wird er ersetzt.
    await expect(page.getByLabel('Name der Welt')).not.toHaveValue('');
    await page.getByLabel('Name der Welt').fill('Regina');
    await page.getByRole('button', { name: 'Übernehmen' }).click();
    const done = page.getByRole('region', { name: `Regina · ${id}` });
    await expect(done.getByRole('article', { name: 'Welt' })).toContainText(/[A-EX][0-9A-Z]{6}-[0-9A-Z]/);
    await expect(done.getByRole('article', { name: 'Welt' })).toContainText(/Temperatur(Gefroren|Kalt|Gemäßigt|Heiß|Kochend)/);
    await done.getByRole('button', { name: 'Schließen' }).click();
    await map.getByRole('button', { name: `${id}, Regina: Weltkarte öffnen` }).click();
    // Wieder geöffnet: erst die Weltkarte mit den Werten, kein Globus gleich.
    const sheet = page.getByRole('region', { name: `Regina · ${id}` });
    await expect(sheet.getByRole('article', { name: 'Welt' })).toBeVisible();
    await expect(sheet.getByRole('region', { name: 'Oberfläche' })).toContainText('einheimisches Leben');
    // Unten wie am Hexfeld des Globus: Hierher reisen, Gruppe platzieren, Globus erzeugen. Der Globus
    // entsteht nur auf Knopfdruck (2026-11-20d); oben klappen Name und UWP die Werte auf.
    await expect(page.getByRole('button', { name: 'Hierher reisen', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Öffnen', exact: true })).toHaveCount(0);
    // Ein Asteroidengürtel (Größe 0) hat keinen Globus; dann bleibt es bei der Weltkarte.
    if ((await page.getByRole('button', { name: 'Globus erzeugen', exact: true }).count()) === 0) {
      await sheet.getByRole('button', { name: 'Schließen' }).click();
      named = true;
      break;
    }
    await page.getByRole('button', { name: 'Globus erzeugen', exact: true }).click();
    const globe = page.getByRole('region', { name: 'Globus · Regina' });
    // Der Globus geht auf, die Weltkarte bleibt unten im Blatt stehen; der Name oben schließt und öffnet sie (Owner, 21. November 2026).
    const reopened = page.getByRole('region', { name: `Regina · ${id}` });
    await expect(reopened).toBeVisible();
    await globe.getByRole('button', { name: /^Regina, UWP / }).click();
    await expect(reopened).toHaveCount(0);
    await globe.getByRole('button', { name: /^Regina, UWP / }).click();
    await expect(reopened.getByRole('article', { name: 'Welt' })).toBeVisible();
    await expect(reopened.getByRole('region', { name: 'Oberfläche' })).toContainText(/einheimisches Leben/);
    await globe.getByRole('button', { name: 'Schließen', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Die Welten klappen oben über der Karte auf.
    await page.getByRole('button', { name: /^Welten \d+/ }).click();
    await expect(page.locator('.world-list')).toContainText('Regina');
    named = true;
    break;
  }
  expect(named).toBe(true);
});

test('Sektor: Die Karte lässt sich vergrößern und wieder verkleinern, ohne Bildlaufleisten', async ({ page }) => {
  await page.goto('/');
  await openSector(page);
  const viewport = page.locator('.sector-viewport');
  const svg = page.getByRole('group', { name: 'Karte des Sektors' });
  const width = async () => Number((await svg.getAttribute('viewBox'))!.split(' ')[2]);
  // Statt + und − stehen dort die Knöpfe der Zoomstufen (2026-12-07); gezoomt wird mit Gesten und Mausrad.
  await expect(page.getByRole('button', { name: 'Vergrößern' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Zoomstufen' }).getByRole('button', { name: 'Sektor' })).toHaveAttribute('aria-pressed', 'true');
  const before = await width();
  const box = (await viewport.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
  // Je Raste ein Schritt (× 1,2): Der Ausschnitt der Zeichnung wird kleiner.
  for (let i = 0; i < 2; i++) await page.mouse.wheel(0, -100);
  await expect.poll(width).toBeLessThan(before / 1.4);
  for (let i = 0; i < 2; i++) await page.mouse.wheel(0, -100);
  await expect.poll(width).toBeLessThan(before / 2);
  // Verschoben wird durch Ziehen, nicht durch Scrollen: Bildlaufleisten gibt es nicht.
  expect(await viewport.evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight])).toEqual([0, 0]);
  // Auch vergrößert lässt sich ein Feld antippen.
  await page.getByRole('button', { name: '0404, nicht erzeugt' }).click();
  await expect(page.locator('.sector-dock')).toBeVisible();
  // Herauszoomen hält, wenn der ganze Sektor zu sehen ist, und wechselt nicht die Stufe (oben, wo das
  // Ziehblatt die Karte nicht deckt). Zu Beginn war ein Subsektor zu sehen (2026-12-11).
  await page.mouse.move(box.x + box.width / 2, box.y + 80);
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 200);
  await expect.poll(width).toBeGreaterThan(before * 2.5);
  const all = await width();
  await page.mouse.wheel(0, 200);
  await expect.poll(width).toBe(all);
  await expect(page.getByRole('button', { name: '3240, nicht erzeugt' })).toHaveCount(1);
  await expect(page.getByRole('group', { name: 'Karte des Sektors' })).toBeVisible();
});

test('Sektor: nach dem Vorkommen „Welt erschaffen“ lange drücken würfelt die Welt bis zum Namen; ein Name steht schon da (2026-11-30)', async ({ page }) => {
  schwererLauf(60_000);
  await page.goto('/');
  await openSector(page);
  const map = page.getByRole('group', { name: 'Karte des Sektors' });
  for (const id of ['0101', '0202', '0303', '0404', '0505', '0606', '0707', '0408', '0109', '0210']) {
    await map.getByRole('button', { name: `${id}, nicht erzeugt` }).dispatchEvent('click');
    const dock = page.locator('.sector-dock');
    await dock.getByRole('button', { name: /Vorkommen würfeln/ }).click();
    if (await dock.getByText('Kein System in diesem Feld').isVisible()) continue;
    const create = dock.getByRole('button', { name: 'Welt erschaffen' });
    await create.scrollIntoViewIfNeeded();
    const box = (await create.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1100);
    await page.mouse.up();
    // Die ganze Welt ist durchgewürfelt; im Namensfeld steht schon ein Vorschlag.
    const name = page.getByLabel('Name der Welt');
    await expect(name).toBeVisible();
    await expect(page.getByRole('region', { name: `Weltenerschaffung ${id}` }).getByRole('article', { name: 'Welt' })).toContainText(/[A-EX][0-9A-Z]{6}-[0-9A-Z]/);
    await expect(name).not.toHaveValue('');
    return;
  }
  throw new Error('Kein Feld mit Welt gefunden.');
});

test('Sektor: Lange drücken auf „Vorkommen würfeln“ würfelt die Welt bis zum Namen; die fertige Welt bekommt eine Notiz', async ({ page }) => {
  // Am Ende entsteht der Globus der neuen Welt; ohne Grafikkarte und neben anderen Tests dauert das.
  schwererLauf(60_000);
  await page.goto('/');
  await openSector(page);
  const map = page.getByRole('group', { name: 'Karte des Sektors' });
  for (const id of ['0101', '0202', '0303', '0404', '0505', '0606', '0707', '0408', '0109', '0210']) {
    // Untere Reihen liegen am Handy unter dem Ziehblatt; das Feld wird direkt angetippt.
    await map.getByRole('button', { name: `${id}, nicht erzeugt` }).dispatchEvent('click');
    const button = page.locator('.sector-dock').getByRole('button', { name: /Vorkommen würfeln/ });
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1100);
    await page.mouse.up();
    if (await page.locator('.sector-dock').getByText('Kein System in diesem Feld').isVisible()) continue;
    const dialog = page.getByRole('region', { name: `Weltenerschaffung ${id}` });
    await expect(page.getByLabel('Name der Welt')).toBeVisible();
    await expect(dialog.getByRole('article', { name: 'Welt' })).toContainText(/[A-EX][0-9A-Z]{6}-[0-9A-Z]/);
    // In Erschaffung gibt es keine Notiz; die fertige Welt bekommt eine, die Liste zeigt ihre erste Zeile.
    await expect(dialog.getByLabel('Notiz zur Welt')).toHaveCount(0);
    // Name von der Karte: Vor- und Nachnamen getrennt; ein Nachname allein geht auch.
    await page.getByRole('button', { name: 'Karte', exact: true }).click();
    const picker = page.getByRole('dialog', { name: 'Name von der Karte' });
    await expect(picker.getByRole('group', { name: 'Vornamen' }).getByRole('button')).toHaveCount(12);
    const surname = picker.getByRole('group', { name: 'Nachnamen' }).getByRole('button').last();
    const text = await surname.innerText();
    await surname.click();
    await picker.getByRole('button', { name: 'Übernehmen' }).click();
    await expect(picker).toBeHidden();
    await expect(page.getByLabel('Name der Welt')).toHaveValue(text);
    await page.getByLabel('Name der Welt').fill('Regina');
    await page.getByRole('button', { name: 'Übernehmen' }).click();
    const done = page.getByRole('region', { name: `Regina · ${id}` });
    await done.getByLabel('Notiz zur Welt').fill('Halveks Werft am Südpol.\nDer Zoll ist bestechlich.');
    await done.getByRole('button', { name: 'Schließen' }).click();
    await expect(done).toBeHidden();
    await page.getByRole('button', { name: /^Welten \d+/ }).click();
    await expect(page.locator('.world-list-note').filter({ hasText: 'Halvek' })).toHaveText('Halveks Werft am Südpol.');
    await page.reload();
    await openSector(page);
    await page.getByRole('button', { name: /^Welten \d+/ }).click();
    await page.locator('.world-list').getByRole('button', { name: /Regina/ }).click();
    // Die Weltkarte zeigt die Notiz gleich, ohne Umweg über den Globus.
    const sheet = page.getByRole('region', { name: `Regina · ${id}` });
    await expect(sheet.getByLabel('Notiz zur Welt')).toHaveValue('Halveks Werft am Südpol.\nDer Zoll ist bestechlich.');
    return;
  }
  throw new Error('Kein Feld mit Welt gefunden');
});

test('Sektor: UWP und Handelscodes erscheinen auf der Karte, sobald sie beim Zoomen lesbar sind', async ({ page }, testInfo) => {
  await page.goto('/');
  const efate = { column: 2, row: 1, empty: false, name: 'Efate', navalBase: false, scoutBase: false, gasGiant: true, uwp: { starport: 10, size: 6, atmosphere: 4, hydrographics: 6, population: 6, government: 2, law: 4, tech: 12 } };
  const file = { format: 'solo-rpg-engine/kampagne', version: 1, campaign: { name: 'Karte', odds: 'medium', characters: [], log: [], hexes: [efate] } };
  await page.getByRole('banner').getByRole('button', { name: 'Menü', exact: true }).click();
  await page.getByRole('navigation', { name: 'Menü' }).getByRole('button', { name: 'Kampagnen wechseln und verwalten' }).click();
  await page.getByRole('dialog', { name: 'Kampagnen' }).locator('input[type=file]').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await openSector(page);
  const world = page.getByRole('button', { name: '0201, Efate: Weltkarte öffnen' });
  await expect(world).toBeVisible();
  // In der Mitte des Feldes steht das Weltsymbol.
  await expect(world.locator('.hex-icon')).toHaveCount(1);
  await expect(world.locator('.hex-icon')).toHaveAttribute('href', /^data:image\/png/);
  // Ganz herausgezoomt auf dem Smartphone: nur Zeichen und Name. Im Desktop-Modus hat die Karte den
  // Bereich für sich und ist so groß, dass das UWP schon zu lesen ist. Vergrößern zeigt erst das UWP,
  // dann die Handelscodes.
  if (testInfo.project.name !== 'desktop') await expect(world.locator('.hex-uwp')).toHaveCount(0);
  const box = (await world.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const zoomIn = () => page.mouse.wheel(0, -300);
  for (let i = 0; i < 8 && (await world.locator('.hex-uwp').count()) === 0; i++) await zoomIn();
  await expect(world.locator('.hex-uwp')).toHaveText('A646624-C');
  await expect(world.locator('.hex-trade')).toHaveCount(0);
  for (let i = 0; i < 8 && (await world.locator('.hex-trade').count()) === 0; i++) await zoomIn();
  await expect(world.locator('.hex-trade')).toHaveText('Ag Ni');
});

test('Sektor: Eine ältere Welt ohne Temperatur würfelt sie auf der Weltkarte nach', async ({ page }) => {
  await page.goto('/');
  const regina = { column: 1, row: 1, empty: false, name: 'Regina', navalBase: false, scoutBase: true, gasGiant: true, uwp: { starport: 12, size: 7, atmosphere: 8, hydrographics: 8, population: 5, government: 4, law: 5, tech: 7 } };
  const file = { format: 'solo-rpg-engine/kampagne', version: 1, campaign: { name: 'Alte Welt', odds: 'medium', characters: [], log: [], hexes: [regina] } };
  await page.getByRole('banner').getByRole('button', { name: 'Menü', exact: true }).click();
  await page.getByRole('navigation', { name: 'Menü' }).getByRole('button', { name: 'Kampagnen wechseln und verwalten' }).click();
  await page.getByRole('dialog', { name: 'Kampagnen' }).locator('input[type=file]').setInputFiles({ name: 'welt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await expect(page.getByRole('dialog', { name: 'Kampagnen' })).toBeHidden();
  await openSector(page);
  await page.getByRole('group', { name: 'Karte des Sektors' }).getByRole('button', { name: '0101, Regina: Weltkarte öffnen' }).click();
  const dialog = page.getByRole('region', { name: 'Regina · 0101' });
  // Eine fertige Welt lässt sich nicht verwerfen, auch wenn sie noch etwas zu würfeln hat.
  await expect(dialog.getByRole('button', { name: 'Verwerfen' })).toHaveCount(0);
  await page.locator('.generation-main').click();
  await expect(dialog.getByRole('article', { name: 'Welt' })).toContainText(/Temperatur(Gefroren|Kalt|Gemäßigt|Heiß|Kochend)/);
  await expect(dialog.getByRole('article', { name: 'Welt' })).toContainText('C788545-7');
  // Gleich danach entsteht die Oberfläche mit; zu würfeln bleibt nichts.
  await expect(dialog.getByRole('region', { name: 'Oberfläche' })).toContainText('% Wasser');
  await expect(page.locator('.generation-main')).toHaveCount(0);
});

test('Sektor: Eine Welt doppelt antippen öffnet sie; einmal antippen zeigt nur die Weltkarte', async ({ page }) => {
  await page.goto('/');
  await openSector(page);
  const kessra = page.getByRole('group', { name: 'Karte des Sektors' }).getByRole('button', { name: /^0405, Kessra: Weltkarte öffnen/ });
  await kessra.click();
  await expect(page.getByRole('region', { name: 'Kessra · 0405' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Globus · Kessra' })).toHaveCount(0);
  await page.getByRole('region', { name: 'Kessra · 0405' }).getByRole('button', { name: 'Schließen' }).click();
  // Ohne Globus öffnet auch doppelt antippen nur die Weltkarte; „Globus erzeugen“ macht ihn (2026-11-20d).
  await kessra.dblclick();
  await expect(page.getByRole('region', { name: 'Kessra · 0405' })).toBeVisible();
  await page.getByRole('button', { name: 'Globus erzeugen', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Globus · Kessra' })).toBeVisible();
  // Die Gruppe ist auf Kessra: Mit dem Globus wählt sie zuerst ihren Landeplatz (2026-11-21).
  await land(page);
  await page.getByRole('region', { name: 'Globus · Kessra' }).getByRole('button', { name: 'Schließen', exact: true }).click();
  await kessra.dblclick();
  await expect(page.getByRole('region', { name: 'Globus · Kessra' })).toBeVisible();
});

test('Sektor: Ein Tipp in die Navigationsleiste schließt die offene Weltkarte (2026-12-06)', async ({ page }) => {
  await page.goto('/');
  await openSector(page);
  const kessra = page.getByRole('group', { name: 'Karte des Sektors' }).getByRole('button', { name: /^0405, Kessra: Weltkarte öffnen/ });
  await kessra.click();
  const world = page.getByRole('region', { name: 'Kessra · 0405' });
  await expect(world).toBeVisible();
  // Sie steht an der Stelle des Bereichs, in beiden Layouts; kein Bereich ist markiert, solange sie da ist.
  await expect(host(page)).toContainText('Die Gruppe ist hier');
  await expect(page.locator('.nav button[aria-current="page"]')).toHaveCount(0);
  // Ein Tipp auf einen Reiter schließt sie wie ✕ und zeigt den Bereich.
  await openTab(page, 'Charaktere');
  await expect(world).toHaveCount(0);
  await expect(page.locator('.nav button[aria-current="page"]')).toContainText('Charaktere');
  await expect(host(page)).toContainText('Kira Vant');
});

test('Globus: aus dem Sektor öffnen, Feld antippen, zurück zum Sektor', async ({ page }) => {
  await page.goto('/');
  // Die Demo-Kampagne steht auf Kessra; der Knopf ⌖ in der Leiste des Sektors öffnet ihren Globus.
  await openHomeGlobe(page);
  const globe = page.getByRole('region', { name: 'Globus · Kessra' });
  await expect(globe).toBeVisible();
  // Oben klappt die Liste der Orte auf, mit Maßstab und Städten; ein Tippen fliegt hin und zeigt unten das Feld.
  await globe.getByRole('button', { name: /^Orte/ }).click();
  const places = globe.getByRole('region', { name: 'Orte' });
  await expect(places).toContainText('1 Feld ≈ 251 km');
  await places.getByRole('button', { name: /Hauptstadt ·/ }).click();
  await expect(places).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Angetipptes Feld' })).toContainText('°C im Jahresmittel');
  // „Zur Gruppe“ gibt es, sobald die Gruppe ein Feld auf dieser Welt hat (hier nach dem Landeplatz); wie im Navi führt er zu ihr zurück.
  // Unten beim Feld steht die Aktionsleiste des Felds: Hierhin reisen, Gruppe setzen, NSC platzieren.
  const actions = page.getByRole('region', { name: 'Am Feld' });
  await globe.getByRole('button', { name: 'Zur Gruppe' }).click();
  await expect(page.getByRole('region', { name: 'Angetipptes Feld' })).toContainText('Die Gruppe ist hier');
  await expect(actions.getByRole('button', { name: 'Hierhin reisen' })).toBeDisabled();
  await expect(actions.getByRole('button', { name: 'Gruppe in diese Stadt setzen' })).toBeDisabled();
  // Gewürfelt wird mit der Aktionsleiste im Log; der Wurf steht dann am Feld der Gruppe unter dem, was dort geschah.
  await openOracle(page);
  await rollDice(page);
  await expect(page.locator('.dice-roll')).toBeHidden();
  await globe.getByRole('button', { name: /^Orte/ }).click();
  await globe.getByRole('region', { name: 'Orte' }).getByRole('button', { name: /Die Gruppe/ }).click();
  const field = page.getByRole('region', { name: 'Angetipptes Feld' });
  // Der Log des Felds ist der Log selbst, gefiltert auf dieses Feld (2026-11-29).
  await field.getByRole('tablist', { name: 'Ansichten des Felds' }).getByRole('tab', { name: /^Log/ }).click();
  await expect(field.locator('.log')).toContainText('2W6');
  // Die Liste der Felder mit Einträgen: der Wurf eben, am Feld der Gruppe.
  await globe.getByRole('button', { name: /^Einträge/ }).click();
  await expect(globe.getByRole('region', { name: 'Felder mit Einträgen' })).toContainText('1 Eintrag');
  // Antippen der Karte wählt ein anderes Feld (die Mitte ist die Hauptstadt; nochmal antippen hebt die Wahl auf).
  const canvas = globe.getByRole('img', { name: /Globus von Kessra/ });
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width * 0.35, y: box.height * 0.4 } });
  await expect(page.getByRole('region', { name: 'Angetipptes Feld' })).toContainText('°C im Jahresmittel');
  // Der Name oben öffnet die Weltkarte im Blatt, wie im Sektor, mit Oberfläche, Notiz und der Aktionsleiste unten.
  await globe.getByRole('button', { name: /^Kessra, UWP A766754-A/ }).click();
  const world = page.getByRole('region', { name: 'Kessra · 0405' });
  await expect(page.getByRole('region', { name: 'Angetipptes Feld' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Gruppe platzieren' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Öffnen', exact: true })).toHaveCount(0);
  await expect(world.getByRole('article', { name: 'Welt' })).toContainText('Raumhafen');
  await expect(world.getByRole('region', { name: 'Oberfläche' })).toContainText('% Wasser');
  await expect(world.getByLabel('Notiz zur Welt')).toBeVisible();
  // Schließen führt zum Sektor.
  await globe.getByRole('button', { name: 'Schließen', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Karte des Sektors' })).toBeVisible();
});

test('Globus: Ein Feld ohne Stadt bekommt mit der Schreibfeder einen Namen; er steht in der Liste Orte und sperrt das Neuwürfeln (2026-11-29c)', async ({ page }) => {
  await page.goto('/');
  await openHomeGlobe(page);
  const globe = page.getByRole('region', { name: 'Globus · Kessra' });
  const canvas = globe.getByRole('img', { name: /Globus von Kessra/ });
  const box = (await canvas.boundingBox())!;
  const field = page.getByRole('region', { name: 'Angetipptes Feld' });
  // Ein Feld ohne Stadt suchen: nur dort benennt die Feder das Feld (auf einer Stadt benennt sie die Stadt um).
  for (const [x, y] of [[0.3, 0.3], [0.7, 0.3], [0.35, 0.42], [0.65, 0.42], [0.5, 0.2], [0.25, 0.4]]) {
    await canvas.click({ position: { x: box.width * x!, y: box.height * y! } });
    if (await field.getByRole('button', { name: 'Feld benennen' }).isVisible()) break;
  }
  await field.getByRole('button', { name: 'Feld benennen' }).click();
  await field.getByLabel('Name des Felds').fill('  Glasebene ');
  await field.getByRole('button', { name: 'OK' }).click();
  await expect(field.getByRole('heading', { name: 'Glasebene' })).toBeVisible();
  await globe.getByRole('button', { name: /^Orte/ }).click();
  const places = globe.getByRole('region', { name: 'Orte' });
  await expect(places.getByRole('button', { name: /Glasebene/ })).toBeVisible();
  await expect(places).toContainText('Feldnamen stehen auf dieser Karte');
  // Leer nimmt den Namen wieder weg.
  await places.getByRole('button', { name: /Glasebene/ }).click();
  await field.getByRole('button', { name: 'Feld benennen' }).click();
  await field.getByLabel('Name des Felds').fill('');
  await field.getByRole('button', { name: 'OK' }).click();
  await expect(field.getByRole('heading', { name: 'Glasebene' })).toHaveCount(0);
});

test('Globus: Beim angetippten Feld steht unten statt des Orakels die Aktionsleiste des Felds; NSC platzieren wählt in der NSC-Liste aus, Hierhin reisen plant die Route', async ({ page }) => {
  // Zwei Globen hintereinander: auf dem Desktop knapp 30 s, also schwer.
  schwererLauf(60_000);
  await page.goto('/');
  // Ein NSC auf Kessra, dem Aufenthaltsort, noch ohne Feld.
  await openPeople(page, 'NSC');
  await page.getByRole('button', { name: '+ Neuer NSC' }).click();
  await page.getByRole('dialog', { name: 'Neuer NSC' }).getByLabel('Rolle').selectOption({ label: 'Kontakt' });
  await page.getByRole('button', { name: 'Leer anlegen' }).click();
  const editor = page.getByRole('region', { name: 'Neuer NSC' });
  await editor.getByLabel('Name').fill('Mara Voss');
  await editor.getByRole('button', { name: 'Speichern' }).click();
  await expect(editor).toHaveCount(0);
  await openHomeGlobe(page);
  const globe = page.getByRole('region', { name: 'Globus · Kessra' });
  await expect(globe).toBeVisible();
  // Die Gruppe ist am Hafen gelandet (Landeplatz, 2026-11-21); angetippt wird ein anderes Feld.
  const actions = page.getByRole('region', { name: 'Am Feld' });
  const canvas = globe.getByRole('img', { name: /Globus von Kessra/ });
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width * 0.35, y: box.height * 0.4 } });
  const field = page.getByRole('region', { name: 'Angetipptes Feld' });
  await expect(field).not.toContainText('Die Gruppe ist hier');
  await expect(actions).toBeVisible();
  // Auf dem Smartphone steht die Aktionsleiste des Felds an der Stelle des Orakels, im Desktop-Modus unter dem Feld.
  if (test.info().project.name === 'mobil') await expect(page.locator('.tray').getByRole('region', { name: 'Orakel und Proben' })).toHaveCount(0);
  await expect(actions.getByRole('button', { name: /Gruppe .* setzen/ })).toBeEnabled();
  await expect(actions).not.toContainText('kein Feld');
  // NSC platzieren öffnet die NSC-Liste mit Kästchen; Abbrechen führt zurück zum Feld, ohne etwas zu ändern.
  const placeNpcs = actions.getByRole('button', { name: 'NSC platzieren' });
  await placeNpcs.click();
  const placing = page.getByRole('region', { name: 'NSC auswählen' });
  await expect(page.getByText(/^Welche NSC kommen nach /)).toBeVisible();
  await expect(placing.getByRole('button', { name: 'OK' })).toBeDisabled();
  await placing.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(field).toBeVisible();
  await expect(field).not.toContainText('Mara Voss');
  // Angehakt und OK: Mara kommt aufs Feld; danach ist keiner mehr zu holen.
  await placeNpcs.click();
  await expect(page.getByRole('checkbox', { name: 'Alle zeigen' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Mara Voss wählen' }).check();
  await placing.getByRole('button', { name: /^OK, 1 NSC nach / }).click();
  await expect(field).toContainText('Mara Voss · NSC, Kontakt');
  // Danach ist keiner mehr zu holen: Ein Tippen tut nichts.
  await placeNpcs.click();
  await expect(placing).toHaveCount(0);
  await expect(field).toBeVisible();
  // Lange gedrückt erzeugt es einen neuen NSC aus einer Laufbahn, der hier lebt.
  const hold = (await placeNpcs.boundingBox())!;
  await page.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
  const create = page.getByRole('dialog', { name: /^Neuer NSC (auf diesem Feld|in )/ });
  await expect(create.getByRole('button', { name: 'Leer anlegen' })).toHaveCount(0);
  await create.getByLabel('Rolle').selectOption({ label: 'Händler' });
  await create.getByRole('button', { name: 'Scouts', exact: true }).click();
  await page.getByRole('region', { name: 'Charakter bearbeiten' }).getByRole('button', { name: /schließen$/ }).click();
  await expect(field).toContainText('NSC, Händler');
  // Hierhin reisen plant die Route; dann stehen unten Abbrechen und Losfahren statt der Knöpfe des Felds.
  await actions.getByRole('button', { name: 'Hierhin reisen' }).click();
  await expect(actions.getByRole('button', { name: 'Hierhin reisen' })).toHaveCount(0);
  await expect(actions.getByRole('button', { name: /Gruppe .* setzen/ })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Route' }).getByRole('button', { name: 'Losfahren' })).toHaveCount(0);
  // Abbrechen führt zurück zu den Knöpfen des Felds.
  await actions.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(page.getByRole('region', { name: 'Route' })).toHaveCount(0);
  await actions.getByRole('button', { name: 'Hierhin reisen' }).click();
  // Losfahren öffnet den Bereich Begegnung: Dort unten ist Weiterfahren, die einzige Stelle dafür.
  await actions.getByRole('button', { name: 'Losfahren' }).click();
  const nav = page.getByRole('navigation', { name: 'Bereiche' });
  await expect(nav.getByRole('button', { name: 'Begegnung', exact: true })).toHaveAttribute('aria-current', 'page');
  const dock = page.getByRole('region', { name: 'Begegnung und Zeit' });
  await expect(dock.getByRole('button', { name: 'Weiterfahren' })).toBeVisible();
  await expect(dock.getByRole('button', { name: /Tage? vergehen/ })).toHaveCount(0);
  // Auf dem Globus steht nur ein Hinweis; er führt zurück in den Bereich Begegnung.
  if (test.info().project.name === 'mobil') await nav.getByRole('button', { name: 'Log', exact: true }).click();
  else await nav.getByRole('button', { name: 'Begegnung', exact: true }).click();
  await expect(globe.getByRole('button', { name: /Einen Tag fahren/ })).toHaveCount(0);
  await globe.getByRole('button', { name: /^Fahrt nach .* · Tag 1\// }).click();
  await expect(dock.getByRole('button', { name: 'Weiterfahren' })).toBeVisible();
});

// Notiz zum Feld (2026-12-09): im Detailblatt eines Felds, auch fern der Gruppe; „Karte ziehen“ hängt die
// Auswahl an den Text an, „Speichern“ legt sie ab, der Text steht danach im Detailblatt.
test('Globus: Ein Feld bekommt eine Notiz, mit einer Zeile von der Karte', async ({ page }) => {
  schwererLauf(90_000);
  await page.goto('/');
  await openHomeGlobe(page);
  const globe = page.getByRole('region', { name: 'Globus · Kessra' });
  const canvas = globe.getByRole('img', { name: /Globus von Kessra/ });
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width * 0.35, y: box.height * 0.4 } });
  const field = page.getByRole('region', { name: 'Angetipptes Feld' });
  await field.getByRole('button', { name: 'Notiz', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Notiz zum Feld' });
  await sheet.getByLabel('Notiz zum Feld').fill('Ruinen eines Wachturms.');
  await sheet.getByRole('button', { name: 'Karte ziehen' }).click();
  const card = page.getByRole('dialog', { name: 'Inspirationskarte' });
  await revealed(card);
  await card.getByRole('group', { name: /^Orakel, W100 \d+$/ }).getByRole('button').nth(1).click();
  await card.getByRole('button', { name: /1 Eintrag in die Notiz übernehmen/ }).click();
  await expect(card).toBeHidden();
  await expect(sheet.getByLabel('Notiz zum Feld')).toHaveValue(/^Ruinen eines Wachturms\.\n.+/);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/notiz-dialog.png` });
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(sheet).toBeHidden();
  await expect(field).toContainText('Ruinen eines Wachturms.');
  await expect(field.getByRole('button', { name: 'Notiz bearbeiten' })).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/notiz-feld.png` });
});
