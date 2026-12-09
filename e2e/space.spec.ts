import { expect, test, type Page } from '@playwright/test';
import { expandTray, foeByHand, schwererLauf, openHomeGlobe, openPeople, openSector, openTab, startFlightAt, wuerfelgleich } from './layout';

// Jeder Test lädt die App selbst (2026-11-26): Der letzte von ihnen würfelt fest und muss die
// Zahlenfolge setzen, bevor die App zum ersten Mal lädt.

// Die Raumkarte rechnet und zeichnet viel (Schubringe, Bahnen, Salven); zwei Tester nebeneinander
// brauchen schon mal das Doppelte der Zeit, darum hier mehr Luft als die 30 Sekunden Grundzeit.
schwererLauf(90_000);

/** Der Unterreiter des Systemflugs; im Raumkampf trägt der Reiter Kampf Raumrunde und Phase („Kampf · R1 Feuer“, 2026-11-30). */
const flightTabs = (page: Page) => page.getByRole('tablist', { name: 'Systemflug' });

test('Systemflug: Starten an der Weltkarte setzt das Schiff in die Systemkarte, Schub im Schubkreis setzen, bewegen, landen (2026-12-07d, 2026-12-07e)', async ({ page }) => {
  await page.goto('/');
  // Die Demo-Kampagne hat eine Yacht im Hafen von Kessra (2026-11-21b; vorher ein Scout).
  await openHomeGlobe(page);
  await startFlightAt(page, 'Kessra');
  const map = page.getByRole('region', { name: /^Systemkarte · System Kessra/ });
  await expect(map).toBeVisible();
  const card = page.getByRole('region', { name: 'Systemflug' });
  await expect(card).toContainText('Raumrunde 1');
  await expect(card).toContainText('Kestrel · Yacht · 1 G');
  await expect(card).toContainText('kein Schub');

  // Zieleingabe (2026-11-22): Ein Tipp in den Zielkreis um den Punkt „ohne Schub“ setzt das Ziel; halb zum Rand ist der halbe Schub.
  const canvas = page.locator('canvas.system-flight');
  await expect(canvas).toHaveAttribute('data-coast', /\d/);
  const box = (await canvas.boundingBox())!;
  const [cx, cy, r] = (await canvas.getAttribute('data-coast'))!.split(',').map(Number) as [number, number, number];
  // Unterhalb tippen: Rechts steht der Name der Welt, und ein Tipp darauf öffnet sie (2026-12-07g).
  await page.mouse.click(box.x + cx, box.y + cy + Math.max(r / 2, 18));
  await expect(card).toContainText(/\d,\d G/);
  await expect(card).not.toContainText('kein Schub');

  await page.getByRole('button', { name: 'Bewegen' }).click();
  await expect(card).toContainText('Raumrunde 2');
  await expect(card).toContainText('kein Schub');

  // „Landen“ statt „Systemflug beenden“ (2026-12-07e): Nach einer schnellen Runde mit halbem Schub ist die
  // Welt nah genug, denn die Nähe zählt in Raumrunden der laufenden Länge (2026-12-07g); der Tipp landet.
  // Zu weit weg (dann nur mit langem Druck) prüfen die Unit-Tests.
  await card.getByRole('button', { name: 'Landen auf Kessra' }).click();
  await expect(page.getByText(/ist auf Kessra gelandet/)).toBeVisible();
  await expect(canvas).toHaveCount(0);
});

test('Starten und Landen von der Welt aus, ohne Begegnung die schnelle Raumrunde; ein Tipp auf die Welt im Schubkreis öffnet sie (2026-12-07e, 2026-12-07g)', async ({ page }) => {
  await page.goto('/');
  await openHomeGlobe(page);
  await startFlightAt(page, 'Kessra');
  const card = page.getByRole('region', { name: 'Systemflug' });
  await expect(card).toContainText('Raumrunde 1 · schnell');
  await expect(card).toContainText('Runde 10.000 s');
  // Im Schubkreis liegt Kessra; ein Tipp ohne Zug auf die Welt öffnet ihre Weltkarte mit „Landen“, statt Schub
  // zu geben (2026-12-07g). Der Bereich Schiff sagt, wo „Landen“ landet.
  await expect(page.getByRole('button', { name: 'Landen auf Kessra' })).toBeVisible();
  const canvas = page.locator('canvas.system-flight');
  await expect(canvas).toHaveAttribute('data-world', /\d/);
  await page.waitForTimeout(800);
  const box = (await canvas.boundingBox())!;
  const [wx, wy] = (await canvas.getAttribute('data-world'))!.split(',').map(Number) as [number, number];
  await page.mouse.click(box.x + wx, box.y + wy);
  const land = page.getByRole('region', { name: 'An der Welt' }).getByRole('button', { name: 'Landen' });
  await land.click();
  await expect(page.getByText(/ist auf Kessra gelandet/)).toBeVisible();
  await expect(page.locator('canvas.system-flight')).toHaveCount(0);
});

test('„Schub steuern“ aus: Der Schubkreis gehört der Karte, ein Zug verschiebt sie; ein Tipp auf den Namen öffnet die Welt (2026-12-07h)', async ({ page }) => {
  await page.goto('/');
  await openHomeGlobe(page);
  await startFlightAt(page, 'Kessra');
  const card = page.getByRole('region', { name: 'Systemflug' });
  const steer = page.getByRole('button', { name: /^Schub steuern/ });
  await expect(steer).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Anlanden' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Entern' })).toHaveCount(0);
  await steer.click();
  await expect(steer).toHaveAttribute('aria-pressed', 'false');
  await expect(steer).toContainText('aus');
  // Ein Zug im Zielkreis verschiebt jetzt die Karte und setzt keinen Schub.
  const canvas = page.locator('canvas.system-flight');
  const box = (await canvas.boundingBox())!;
  const [cx, cy, r] = (await canvas.getAttribute('data-coast'))!.split(',').map(Number) as [number, number, number];
  const before = await canvas.getAttribute('data-world');
  const from = { x: box.x + cx - Math.min(r / 2, 40), y: box.y + cy };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let k = 1; k <= 5; k++) await page.mouse.move(from.x - 10 * k, from.y + 6 * k);
  await page.mouse.up();
  await expect.poll(() => canvas.getAttribute('data-world')).not.toBe(before);
  await expect(card).toContainText('kein Schub');
  // Wieder an: Ein Tipp auf den Namen der Welt im Zielkreis öffnet trotzdem die Welt, statt Schub zu setzen.
  await steer.click();
  await expect(steer).toHaveAttribute('aria-pressed', 'true');
  const name = page.locator('.system-body[aria-label="Kessra"] text.system-label');
  const nb = (await name.boundingBox())!;
  await page.mouse.click(nb.x + nb.width / 2, nb.y + nb.height / 2);
  await expect(page.getByRole('region', { name: 'An der Welt' }).getByRole('button', { name: 'Landen' })).toBeVisible();
});

test('„Schnell“ schaltet die schnelle Raumrunde um; in der Begegnung gesperrt, und der Schubkreis bleibt sichtbar (2026-12-07i, 2026-12-07g)', async ({ page }) => {
  await page.goto('/');
  await openHomeGlobe(page);
  await startFlightAt(page, 'Kessra');
  const card = page.getByRole('region', { name: 'Systemflug' });
  const fast = page.getByRole('button', { name: /^Schnell/ });
  await expect(fast).toHaveAttribute('aria-pressed', 'true');
  await expect(card).toContainText('Raumrunde 1 · schnell');
  await fast.click();
  await expect(fast).toHaveAttribute('aria-pressed', 'false');
  await expect(fast).toContainText('1.000 s');
  await expect(card).not.toContainText('schnell');
  await fast.click();
  await expect(card).toContainText('Raumrunde 1 · schnell');
  // Ein fremdes Schiff: Die Runde ist 1.000 s, der Schalter gesperrt; die Karte fährt auf Schiff, Kreis und Gegner.
  await foeByHand(page, 'A', 'ignore');
  await expect(fast).toBeDisabled();
  await expect(fast).toContainText('Begegnung');
  const canvas = page.locator('canvas.system-flight');
  await expect
    .poll(async () => {
      const a = await canvas.getAttribute('data-coast');
      await page.waitForTimeout(300);
      return a === (await canvas.getAttribute('data-coast'));
    })
    .toBe(true);
  await expect(canvas).toHaveAttribute('data-coast', /\d/);
  const r = Number((await canvas.getAttribute('data-coast'))!.split(',')[2]);
  expect(r).toBeGreaterThanOrEqual(6);
});

test('Zwei Finger zoomen auch im Schubkreis, ohne Schub zu setzen (2026-12-07g)', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Zwei Finger gibt es nur auf dem Handy.');
  await page.goto('/');
  await openHomeGlobe(page);
  await startFlightAt(page, 'Kessra');
  const canvas = page.locator('canvas.system-flight');
  const box = (await canvas.boundingBox())!;
  const [cx, cy, r] = (await canvas.getAttribute('data-coast'))!.split(',').map(Number) as [number, number, number];
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: readonly { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ x: box.x + p.x, y: box.y + p.y, id })) });
  // Der erste Finger liegt im Zielkreis neben dem Punkt „ohne Schub“, dann kommt der zweite, und beide gehen auseinander.
  const a = { x: cx - Math.min(r / 2, 40), y: cy };
  await touch('touchStart', [a]);
  await touch('touchStart', [a, { x: cx + 20, y: cy }]);
  for (let k = 1; k <= 5; k++) await touch('touchMove', [{ x: a.x - 8 * k, y: cy }, { x: cx + 20 + 8 * k, y: cy }]);
  await touch('touchEnd', []);
  // Herangezoomt: Der Zielkreis ist größer; Schub ist keiner gesetzt.
  await expect.poll(async () => Number((await canvas.getAttribute('data-coast'))!.split(',')[2])).toBeGreaterThan(r * 1.2);
  await expect(page.getByRole('region', { name: 'Systemflug' })).toContainText('kein Schub');
});

test('Beiboot im Systemflug aussetzen und mit „Andocken“ wieder an Bord (2026-11-21b, der Andockflug 2026-11-23c)', async ({ page }) => {
  await page.goto('/');
  await openHomeGlobe(page);
  await startFlightAt(page, 'Kessra');
  const card = page.getByRole('region', { name: 'Systemflug' });
  const boot = (name: string | RegExp) => page.getByRole('button', { name });
  await card.getByRole('button', { name: 'Beiboot 1 aussetzen' }).click();
  await expect(card).toContainText("Beiboot 1 · Ship's Boat · 6 G");
  await expect(card).toContainText('Die Gruppe ist an Bord von Beiboot 1');
  // Am Platz des Launch-Knopfs sitzt jetzt „Andocken“: nah, freier Liegeplatz – es dockt sofort an.
  await expect(boot(/^Andocken/)).toBeEnabled();
  await expect(boot(/^Andocken/)).toHaveAttribute('title', /Beiboot 1 an Kestrel andocken/);
  await boot(/^Andocken/).click();
  await expect(card).toContainText('Kestrel · Yacht · 1 G');
  await expect(boot('Launch (1)')).toBeEnabled();

  // Zurückgeblieben: „Andocken“ bleibt frei, setzt aber den Andockflug und dockt erst mit der
  // nächsten Bewegung an – genug Schub vorausgesetzt (der Schubring hier: 6 G = 30.000 km).
  const canvas = page.locator('canvas.system-flight');
  await expect(canvas).toHaveAttribute('data-coast', /\d/);
  const box = (await canvas.boundingBox())!;
  const [cx, cy, r] = (await canvas.getAttribute('data-coast'))!.split(',').map(Number) as [number, number, number];
  await boot('Launch (1)').click();
  // Unterhalb des Schiffs tippen: Rechts davon steht der Name der Welt, und ein Tipp auf eine Welt im
  // Schubkreis öffnet sie (2026-12-07g), statt das Ziel zu setzen.
  await page.mouse.click(box.x + cx, box.y + cy + Math.max(r / 2, 18));
  await boot('Bewegen').click();
  await page.waitForTimeout(2200);
  await expect(boot(/^Andocken/)).toHaveAttribute('title', /G bis Kestrel, Beiboot 1 hat 6 G/);
  await boot(/^Andocken/).click();
  await expect(boot(/^Andocken ✓/)).toBeEnabled();
  await expect(card).toContainText('Andockflug');
  await boot('Bewegen').click();
  await page.waitForTimeout(2200);
  await expect(card).toContainText('Kestrel · Yacht · 1 G');
  await expect(boot('Launch (1)')).toBeEnabled();

  // Weit draußen reicht der Schub nicht und der Knopf sperrt: Das prüfen seit der schnellen Raumrunde
  // (500.000 km je G, 2026-12-07e) die Unit-Tests mit 40 Mio. km; so weit fliegt hier keiner.
});

test('Systemflug aus dem Bereich Schiff: „Starten“ setzt das Schiff in die Systemkarte, die Bedienung steht im Bereich Schiff; der Sektor bleibt offen (Owner, 21. November 2026; 2026-12-07d, 2026-12-07f)', async ({ page }) => {
  await page.goto('/');
  await openHomeGlobe(page);
  await openTab(page, 'Schiff');
  await page.getByRole('button', { name: 'Starten', exact: true }).click();
  // Die Startbühne zeigt den Abflug vom Planeten (2026-12-07j); ein Tipp überspringt sie.
  const stage = page.getByRole('status', { name: 'Kestrel startet von Kessra · Systemflug' });
  await expect(stage).toBeVisible();
  await stage.click();
  await expect(stage).toHaveCount(0);
  await expect(page.locator('canvas.system-flight')).toBeVisible();
  await expect(page.getByRole('region', { name: /^Systemkarte · System Kessra/ })).toBeVisible();
  const card = page.getByRole('region', { name: 'Systemflug' });
  await expect(card).toContainText('Raumrunde 1');
  await expect(page.getByRole('navigation', { name: 'Bereiche' }).getByRole('button', { name: 'Schiff' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Bewegen' }).click();
  await expect(card).toContainText('Raumrunde 2');
  // Während des Flugs ist der Globus gesperrt, der Sektor offen (2026-12-07f): Der Flug läuft weiter, „System“ führt zurück.
  const levels = page.getByRole('group', { name: 'Zoomstufen' });
  await expect(levels.getByRole('button', { name: 'Globus' })).toBeDisabled();
  await expect(levels.getByRole('button', { name: 'Sektor' })).toBeEnabled();
  await levels.getByRole('button', { name: 'Sektor' }).click();
  await expect(levels.getByRole('button', { name: 'Sektor' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('canvas.system-flight')).toHaveCount(0);
  await levels.getByRole('button', { name: 'System' }).click();
  await expect(page.locator('canvas.system-flight')).toBeVisible();
  await expect(card).toContainText('Raumrunde 2');
});

test('Werft und Raumkampf: der Beam Laser der Demo-Yacht, ein fremdes Schiff von Hand, Feuer auf es (2026-11-21g/h)', async ({ page }) => {
  // Fest gewürfelt (2026-11-26): Der Schuss trifft immer gleich. Fiel das fremde Schiff mit echten
  // Würfeln schon nach dieser Salve aus, war danach „Kein Ziel“ übrig und der Hinweis „schon
  // gefeuert“ fehlte. Mit diesem Anfang überlebt das fremde Schiff die Salve (neu seit dem Highport, 2026-11-28b: er verschiebt die Würfelfolge beim Erzeugen des Globus).
  await wuerfelgleich(page, 20261128);
  await page.goto('/');
  await openHomeGlobe(page);
  await openTab(page, 'Schiff');
  await page.getByRole('button', { name: 'Werft', exact: true }).click();
  const yard = page.getByRole('region', { name: 'Werft' });
  await expect(yard).toContainText('Bewaffnung von Kestrel');
  // Die Demo bringt einen Beam Laser mit; er steht als Chip, und ausbauen fragt im Kurzdialog nach (2026-11-28).
  const loaded = yard.getByRole('button', { name: 'Beam Laser in Hardpoint 1 ausbauen' });
  await expect(loaded).toBeVisible();
  await loaded.click();
  const ask = page.getByRole('dialog', { name: 'Beam Laser ausbauen?' });
  await expect(ask).toContainText('Dafür gibt es kein Geld zurück.');
  await page.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);
  await expect(loaded).toBeVisible();
  // Die Werft füllt jetzt das ganze Ziehblatt; vor dem Start muss sie geschlossen sein (2026-11-28).
  await page.getByRole('button', { name: 'Werft schließen' }).click();
  await expect(yard).toHaveCount(0);
  await page.getByRole('button', { name: 'Starten', exact: true }).click();
  const card = page.getByRole('region', { name: 'Systemflug' });
  await foeByHand(page, 'A', 'ignore');
  await expect(card).toContainText('F1 Free Trader');
  // 2026-11-23: Erst die Schubphase mit „Bewegen“, dann die Feuerphase mit den Hardpoints.
  // Die Waffen als verbundene Gruppen je Hardpoint (Owner, 30. November 2026), vorn die Ziffer des Schiffs.
  const chip = page.getByRole('group', { name: 'Waffen' }).getByRole('button', { name: /Beam Laser/ });
  await expect(chip).toBeDisabled();
  await page.getByRole('button', { name: 'Bewegen' }).click();
  await expect(flightTabs(page)).toContainText('Feuer');
  await expect(chip).toBeEnabled();
  // Ein Tipp feuert sofort, die Würfe rollen im Vordergrund (2026-11-21i).
  await chip.click();
  const volley = page.locator('.space-volley');
  await expect(volley).toBeVisible();
  await expect(volley).toContainText('Beam Laser');
  while (await volley.isVisible()) await volley.click();
  await expect(flightTabs(page)).toContainText('R1');
  // Jeder Hardpoint feuert einmal je Raumrunde.
  await expect(chip).toBeDisabled();
  // Das fremde Schiff ist seit 2026-11-30 bewaffnet und feuert zurück; legt es den Hardpoint still, sagt der Titel das.
  await expect(chip).toHaveAttribute('title', /schon gefeuert|ausgefallen/);
  // „End Turn“: die fremden Schiffe feuern, dann rückt die Raumrunde weiter.
  await page.getByRole('button', { name: 'End Turn' }).click();
  while (await volley.isVisible().catch(() => false)) await volley.click();
  await expect(flightTabs(page)).toContainText('R2');
});

test('Werft: die Kasse sagt, wenn sie nicht reicht, und der Kurzdialog baut eine Waffe ein (2026-11-28)', async ({ page }) => {
  await page.goto('/');
  await openHomeGlobe(page);
  await openTab(page, 'Schiff');
  await page.getByRole('button', { name: 'Werft', exact: true }).click();
  const yard = page.getByRole('region', { name: 'Werft' });
  // Die Demo hat Cr 10.000.000 (2026-11-29); erst auf Cr 5.000 herunter, dann ist im Reiter nichts bezahlbar.
  const funds = yard.getByRole('group', { name: 'Kapazität' });
  await expect(funds).toContainText('MCr 10,00');
  await yard.getByRole('button', { name: 'Werft schließen' }).click();
  await openPeople(page, 'Kasse');
  await page.getByRole('radio', { name: 'Ausgabe' }).click();
  await page.getByRole('spinbutton').first().fill('9995000');
  await page.getByRole('button', { name: 'Ausgabe buchen' }).click();
  await openTab(page, 'Schiff');
  await page.getByRole('button', { name: 'Werft', exact: true }).click();
  await expect(funds).toContainText('Cr 5.000');
  await expect(funds.locator('.tile-text')).toHaveClass(/negative/);
  // Rot ist mehr als eine Klasse: die Zahl muss es auch zeigen (GUI-Handbuch *Kapazitätskopf*).
  await expect(funds.locator('.tile-text')).toHaveCSS('color', 'rgb(239, 90, 95)');
  // Der offene Unterreiter ist deutlich markiert, die anderen nicht (Entwurf Bild 1, 2026-11-28).
  await expect(yard.getByRole('tab', { name: 'Mein Schiff', exact: true })).toHaveCSS('background-color', 'rgb(236, 234, 228)');
  await expect(yard.getByRole('tab', { name: 'Schiffe', exact: true })).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const add = yard.getByRole('button', { name: 'Waffe in Hardpoint 1 einbauen' });
  await add.click();
  const sheet = page.getByRole('dialog', { name: 'Waffe in Hardpoint 1' });
  await expect(sheet).toContainText('Double Turret · Platz 2 von 2');
  // Was die Kasse nicht hergibt, steht ausgegraut da und sagt es; ohne Wahl hat der Knopf keinen Preis.
  await expect(sheet.getByRole('radio', { name: /Pulse Laser/ })).toBeDisabled();
  await expect(sheet.getByRole('radio', { name: /Pulse Laser/ })).toContainText('Kasse zu klein');
  await expect(sheet.getByRole('button', { name: 'Einbauen' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  await openPeople(page, 'Kasse');
  await page.getByRole('spinbutton').first().fill('1000000');
  await page.getByRole('button', { name: 'Einnahme buchen' }).click();
  await openTab(page, 'Schiff');
  await page.getByRole('button', { name: 'Werft', exact: true }).click();
  await expect(funds).toContainText('MCr 1,01');
  await yard.getByRole('button', { name: 'Waffe in Hardpoint 1 einbauen' }).click();
  const fill = page.getByRole('dialog', { name: 'Waffe in Hardpoint 1' });
  await fill.getByRole('radio', { name: /Pulse Laser/ }).click();
  await fill.getByRole('button', { name: 'Einbauen · MCr 0,50' }).click();
  // Eingebaut: der Dialog ist zu, der Hardpoint ist voll, die Kasse hat sich geändert.
  await expect(fill).toHaveCount(0);
  await expect(yard.getByRole('button', { name: 'Pulse Laser in Hardpoint 1 ausbauen' })).toBeVisible();
  // Die erste Karte ist das Schiff; darunter steht seit 2026-11-30 die Bewaffnung des Beiboots.
  await expect(yard.locator('.yard-hp-n').first()).toHaveText('2/2');
  // 1.005.000 weniger die 500.000 für den Pulse Laser; ab Cr 200.000 zeigt die Kachel MCr.
  await expect(funds).toContainText(/MCr 0,5\d/);
});

test('Highport (2026-11-28b): in der Liste Orte antippen, Route mit dem Shuttle, Gruppe hinsetzen', async ({ page }) => {
  await page.goto('/');
  await openHomeGlobe(page);
  await page.locator('.globe-full').getByRole('button', { name: /^Orte/ }).click();
  const orte = page.getByRole('region', { name: 'Orte' });
  await orte.getByRole('button', { name: /Kessra Highport/ }).click();
  const card = page.getByRole('region', { name: 'Angetipptes Feld' });
  await expect(card).toContainText('Highport · im Orbit');
  const actions = page.getByRole('region', { name: 'Am Feld' });
  await actions.getByRole('button', { name: 'Hierhin reisen' }).click();
  const route = page.getByRole('region', { name: 'Route' });
  await expect(route).toContainText('Route nach Kessra Highport');
  await expect(route).toContainText('Shuttle');
  await actions.getByRole('button', { name: 'Abbrechen' }).click();
  // Ohne Fahrt hinsetzen: Die Gruppe steht am Highport, Einkaufen geht dort.
  await actions.getByRole('button', { name: 'Gruppe in diese Stadt setzen' }).click();
  await expect(card).toContainText('Die Gruppe ist hier');
  await expect(actions.getByRole('button', { name: 'Einkaufen' })).toBeEnabled();
});

test('Highport im Systemflug (2026-11-28b): in der schnellen Raumrunde reicht der Schub schon von der Startbahn (2026-12-07e)', async ({ page }) => {
  // „Zu weit weg“ (aus der Raumrunde zu 1.000 s, mit einem fremden Schiff) prüfen die Unit-Tests und der Test Schaden.
  await page.goto('/');
  await openHomeGlobe(page);
  await startFlightAt(page, 'Kessra');
  const chip = page.getByRole('group', { name: 'Highport' }).getByRole('button', { name: 'Am Kessra Highport andocken' });
  await expect(chip).toBeEnabled();
  await chip.click();
  await page.getByRole('button', { name: 'Bewegen' }).click();
  await expect(page.getByText(/hat am Kessra Highport angedockt/)).toBeVisible();
});

test('Schadenskontrolle: der Engineer flickt im Raumkampf einen Treffer, einmal je Raumrunde (2026-11-22d)', async ({ page }) => {
  await wuerfelgleich(page, 20261127);
  await page.goto('/');
  await openHomeGlobe(page);
  // Jonas Reyl wird Engineer (er bleibt Gunner; zwei Posten zählen je einen Punkt weniger).
  await openTab(page, 'Schiff');
  await expandTray(page);
  await page.getByRole('tablist', { name: 'Ansichten des Schiffs' }).getByRole('tab', { name: 'Crew', exact: true }).click();
  await page.getByRole('tabpanel', { name: 'Crew' }).getByRole('button', { name: /Engineer/ }).click();
  await page.getByRole('region', { name: 'Engineer besetzen' }).getByRole('button', { name: /Jonas Reyl/ }).click();
  await expect(page.getByRole('tabpanel', { name: 'Crew' }).getByRole('group', { name: 'Engineer' })).toContainText('Jonas Reyl');
  // Im Desktop-Modus bleibt der Bereich offen; ein zweiter Tipp auf „Schiff“ würde ihn schließen.
  const start = page.getByRole('button', { name: 'Starten', exact: true });
  if (!(await start.isVisible())) await openTab(page, 'Schiff');
  await start.click();
  await foeByHand(page, 'J', 'attack');
  const volley = page.locator('.space-volley');
  const repair = page.getByRole('group', { name: /^Schadenskontrolle / });
  // Raumrunden, bis das fremde Schiff die Yacht getroffen hat.
  for (let round = 0; round < 12 && !(await repair.isVisible()); round++) {
    await page.getByRole('button', { name: 'Bewegen' }).click();
    await expect(flightTabs(page)).toContainText('Feuer');
    if (await repair.isVisible()) break;
    await page.getByRole('button', { name: 'End Turn' }).click();
    while (await volley.isVisible().catch(() => false)) await volley.click();
  }
  if (!(await flightTabs(page).getByText(/Feuer/).isVisible())) {
    await page.getByRole('button', { name: 'Bewegen' }).click();
    await expect(flightTabs(page)).toContainText('Feuer');
  }
  const chip = repair.getByRole('button').first();
  await expect(chip).toBeEnabled();
  await chip.click();
  await expect(volley).toContainText('SCHADENSKONTROLLE');
  while (await volley.isVisible().catch(() => false)) await volley.click();
  // Einmal je Raumrunde; der Versuch steht im Log.
  if (await repair.isVisible()) await expect(repair.getByRole('button').first()).toHaveAttribute('title', /schon geflickt/);
});

test('Detailseite Schaden: nach dem Kampf Treffer auswählen und in der Werft reparieren lassen (2026-11-27d)', async ({ page }) => {
  await wuerfelgleich(page, 20261127);
  await page.goto('/');
  await openHomeGlobe(page);
  await openTab(page, 'Schiff');
  await page.getByRole('button', { name: 'Starten', exact: true }).click();
  const card = page.getByRole('region', { name: 'Systemflug' });
  await foeByHand(page, 'J', 'attack');
  const volley = page.locator('.space-volley');
  // Raumrunden, bis das fremde Schiff die Yacht getroffen hat.
  // Die Trefferzeile steht im Blatt, auf dem Handy aber erst auf der Stufe voll sichtbar (2026-11-30).
  for (let round = 0; round < 12 && (await card.getByText(/^Treffer: /).count()) === 0; round++) {
    await page.getByRole('button', { name: 'Bewegen' }).click();
    await expect(flightTabs(page)).toContainText('Feuer');
    await page.getByRole('button', { name: 'End Turn' }).click();
    while (await volley.isVisible().catch(() => false)) await volley.click();
  }
  // „Landen“ steht im Teil Flug (2026-11-30, vorher „Systemflug beenden“); im Raumkampf ist der Teil Kampf
  // offen. Lange drücken landet auch mitten im Raumkampf (2026-12-07e).
  await page.getByRole('tablist', { name: 'Systemflug' }).getByRole('tab', { name: 'Flug' }).click();
  const land = card.getByRole('button', { name: 'Landen' });
  await land.scrollIntoViewIfNeeded();
  const lb = (await land.boundingBox())!;
  await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
  await expect(page.getByText(/ist auf Kessra gelandet/)).toBeVisible();
  // Gelandet wird wie beim Aufsetzen: Die Gruppe wählt den Landeplatz.
  await page.getByRole('region', { name: /^Landeplatz auf / }).getByRole('button').first().click();
  // Der Weg über die Werft: im Reiter Mein Schiff steht die Zeile Schaden (2026-11-28). Im Desktop-Modus
  // schlösse ein zweiter Klick auf den offenen Bereich das Panel, darum wird der Knopf nur geholt, wenn er fehlt.
  const werft = page.getByRole('button', { name: /^Werft( öffnen)?$/ });
  if (!(await werft.isVisible())) await openTab(page, 'Schiff');
  await werft.click();
  const yard = page.getByRole('region', { name: 'Werft' });
  await expect(yard.getByRole('tab', { name: 'Mein Schiff', exact: true })).toHaveAttribute('aria-selected', 'true');
  await yard.getByRole('button', { name: 'Schaden: Treffer ansehen und reparieren' }).click();
  const sheet = page.getByRole('region', { name: 'Schaden' });
  await expect(sheet).toContainText('Treffer · auswählen, was repariert wird');
  // In der Werft von Kessra (Raumhafen A): auswählen, die Werft nennt den Preis; die Kasse der Demo (Cr 10.000.000) reicht.
  const hit = sheet.getByRole('group', { name: 'Treffer' }).getByRole('button').first();
  await hit.click();
  await expect(hit).toHaveAttribute('aria-pressed', 'true');
  const byYard = page.getByRole('button', { name: /^Werft · .*MCr/ });
  await expect(byYard).toContainText('MCr 0,10');
  await expect(byYard).toBeEnabled();
  // Selbst reparieren braucht Engineering-1; Kira Vant hat es nicht.
  await expandTray(page);
  await sheet.getByRole('group', { name: 'Wer repariert' }).getByRole('button', { name: /Kira Vant/ }).click();
  const self = page.getByRole('button', { name: /^Selbst reparieren/ });
  await expect(self).toBeDisabled();
  await expect(self).toHaveAttribute('title', /Engineering-1/);
  // ✕ auf der Detailseite Schaden führt in den Reiter der Werft zurück, aus dem man kam.
  await sheet.getByRole('button', { name: 'Schaden schließen' }).click();
  await expect(yard).toBeVisible();
  await expect(yard.getByRole('tab', { name: 'Mein Schiff', exact: true })).toHaveAttribute('aria-selected', 'true');
});

test('Raketen und Sand (2026-11-30): Rack einbauen, Munition kaufen, im Raumkampf der Abschnitt mit Start und Nachladen', async ({ page }) => {
  await page.goto('/');
  await openHomeGlobe(page);
  await openTab(page, 'Schiff');
  await page.getByRole('button', { name: 'Werft', exact: true }).click();
  const yard = page.getByRole('region', { name: 'Werft' });
  await yard.getByRole('button', { name: 'Waffe in Hardpoint 1 einbauen' }).click();
  const fill = page.getByRole('dialog', { name: 'Waffe in Hardpoint 1' });
  await fill.getByRole('radio', { name: /Missile Rack/ }).click();
  await fill.getByRole('button', { name: /Einbauen/ }).click();
  // Ein neuer Rack ist leer; drei Raketen füllen ihn, drei weitere gehen in den Vorrat (SR 33, SR 41).
  await expect(yard).toContainText('Raketen: 0 schussbereit · 0 im Vorrat · Cr 5.000 je Stück');
  await yard.getByRole('button', { name: '+3 · Cr 15.000' }).click();
  await yard.getByRole('button', { name: '+3 · Cr 15.000' }).click();
  await expect(yard).toContainText('Raketen: 3 schussbereit · 3 im Vorrat');
  // Das Beiboot an Bord wird mit umgerüstet (2026-11-30): ein Ship's Boat trägt einen Laser, dazu Racks oder Sandcaster.
  await expect(yard).toContainText("Bewaffnung von Beiboot 1 · Ship's Boat");
  await yard.getByRole('button', { name: 'Waffe in Beiboot 1 einbauen' }).first().click();
  const craftDialog = page.getByRole('dialog', { name: 'Waffe für Beiboot 1' });
  await expect(craftDialog.getByRole('radio', { name: /Pulse Laser/ })).toBeDisabled();
  await expect(craftDialog.getByRole('radio', { name: /Pulse Laser/ })).toContainText('höchstens 1 Laser');
  await craftDialog.getByRole('radio', { name: /Sandcaster/ }).click();
  await craftDialog.getByRole('button', { name: /Einbauen/ }).click();
  await expect(yard.getByRole('button', { name: 'Sandcaster aus Beiboot 1 ausbauen' })).toBeVisible();
  await page.getByRole('button', { name: 'Werft schließen' }).click();
  await page.getByRole('button', { name: 'Starten', exact: true }).click();
  const card = page.getByRole('region', { name: 'Systemflug' });
  await foeByHand(page, 'A', 'ignore');
  await page.getByRole('button', { name: 'Bewegen' }).click();
  await expect(flightTabs(page)).toContainText('Feuer');
  // Rack und Laser hängen als eine Gruppe zusammen (Owner, 30. November 2026); kein eigener Knopf zum Nachladen.
  const start = page.getByRole('group', { name: /Hardpoint 1$/ });
  const rack = start.getByRole('button', { name: /Rakete starten \(3 bereit\)/ });
  // Ohne Launch in der CPU startet nichts; der Grund steht als Zeile da (die Yacht hat nur Maneuver und Target).
  await expect(card).toContainText('Ohne Launch und Target in der CPU startet nichts');
  // Der Rack ist voll, also geht auch der lange Druck nicht: der Knopf ist gesperrt.
  await expect(rack).toBeDisabled();
  await expect(start.getByRole('button', { name: 'Nachladen' })).toHaveCount(0);
  await expect(card).toContainText('Vorrat: 3 Raketen, 0 Sand');
});

test('Eine Karte (2026-12-07d): Die Systemkarte zoomt linear bis an Kessra, ohne Wechsel; der Knopf „Raum“ ist weg', async ({ page }) => {
  await page.goto('/');
  await openSector(page);
  await page.getByRole('group', { name: 'Karte des Subsektors' }).getByRole('button', { name: '0405, Kessra: Weltkarte öffnen' }).click();
  await expect(page.getByRole('region', { name: 'An der Welt' }).getByRole('button', { name: 'Raum', exact: true })).toHaveCount(0);
  await page.getByRole('group', { name: 'Zoomstufen' }).getByRole('button', { name: 'System' }).click();
  const map = page.getByRole('region', { name: /^Systemkarte · System Kessra/ });
  const scale = map.locator('.system-scale');
  await expect(scale).toContainText('Mio. km');
  const hit = (await page.getByRole('group', { name: /^Systemkarte von / }).getByRole('button', { name: 'Kessra', exact: true }).locator('.system-hit').boundingBox())!;
  await page.mouse.move(hit.x + hit.width / 2, hit.y + hit.height / 2);
  for (let i = 0; i < 60; i++) await page.mouse.wheel(0, -300);
  // Ganz nah: dieselbe Karte, im Maßstab der früheren Raumkarte, ohne Schiff darin.
  await expect(map).toBeVisible();
  await expect(scale).not.toContainText('Mio.');
  await expect(page.locator('canvas.system-flight')).toHaveCount(0);
});
