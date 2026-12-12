import { execSync } from 'node:child_process';

/**
 * Vor jedem GUI-Lauf: die Kampagne mit voll erzeugtem Sektor (`e2e/fixtures/voller-sektor.json`,
 * gut 10 MB, nicht im Repository) aus dem Modell neu schreiben, damit sie zum Stand des Codes passt.
 * Das übernimmt der Unit-Test, der sie auch prüft (`src/model/draft/full-sector.test.ts`).
 */
export default function globalSetup(): void {
  execSync('npx vitest run src/model/draft/full-sector.test.ts', { stdio: 'inherit', env: { ...process.env, SECTOR_FIXTURE: '1' } });
}
