import { defineConfig, devices } from '@playwright/test';

/**
 * Die Suite läuft nach jeder Änderung lokal. `CI` ist gesetzt, wo sie trotzdem irgendwo
 * automatisch läuft – auf einem Runner oder mit `CI=1 npx playwright test`, was hier ein
 * stehengebliebenes Vorschaufenster umgeht. Dort gilt pro Test das Vierfache und je Erwartung
 * das Vierfache, weil zwei Worker auf zwei Kernen die App als ein Bundle laden; lokal bleibt
 * alles knapp, damit langsame Stellen auffallen. Dazu auf dem Runner Chromium ohne
 * geteilten Speicher: `/dev/shm` ist dort 64 MB klein, und die App sprengt das, der Renderer
 * stirbt mitten im Test („session closed“).
 */
const ci = process.env.CI !== undefined;

/** Die Leistungstests mit vollem Sektor (`e2e/perf-sector.spec.ts`). */
const perf = /perf-.*\.spec\.ts/;
const mobil = { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: 'e2e',
  // Schreibt die Kampagne mit vollem Sektor für die Leistungstests (`e2e/perf-sector.spec.ts`).
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  timeout: ci ? 120_000 : 30_000,
  expect: { timeout: ci ? 20_000 : 5_000 },
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    // Nur dort, wo die Suite automatisch läuft: `/dev/shm` ist auf Runern 64 MB klein, die App
    // als ein Bundle sprengt das und der Renderer stirbt mitten im Test („session closed“).
    // Ohne geteilten Speicher weicht Chromium auf die Festplatte aus; lokal ist das nicht nötig.
    launchOptions: { args: ci ? ['--disable-dev-shm-usage'] : [] },
  },
  projects: [
    {
      name: 'mobil',
      testIgnore: perf,
      use: mobil,
    },
    {
      // Der Desktop-Modus der App: ab 1024 px Breite links die Seitenspalte, rechts die Grundkarte.
      name: 'desktop',
      testIgnore: perf,
      use: desktop,
    },
    // Die Leistungstests (2026-12-11) laufen zuletzt, wenn die übrigen fertig sind: Sie laden eine
    // Kampagne von 10 MB, nehmen parallel laufenden Tests die Rechenzeit (langes Drücken kam dort zu
    // spät an) und messen selbst genauer, wenn nichts anderes läuft.
    { name: 'leistung-mobil', testMatch: perf, dependencies: ['mobil', 'desktop'], use: mobil },
    { name: 'leistung-desktop', testMatch: perf, dependencies: ['mobil', 'desktop'], use: desktop },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: ci ? 300_000 : 120_000,
  },
});
