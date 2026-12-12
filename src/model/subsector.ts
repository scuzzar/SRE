import { DomainError } from './errors';
import type { Random } from './ports';
import { SECTOR_COLUMNS, SECTOR_ROWS, SUBSECTOR_COLUMNS, SUBSECTOR_ROWS, type WorldDmPart } from './sector';

// Sektor mit Namen und Dichte (2026-12-12, docs/modell/sektor.md, *Namen und Dichte*): der Sektor
// mit Namen, seine 16 Subsektoren mit Namen und Dichte. Die Dichte gibt dem Vorkommen DM −1, 0
// oder +1 (Starter Edition, Rules Booklet, *World Occurrence*).

/** Wie häufig Welten im Subsektor sind. */
export type Density = 'sparse' | 'standard' | 'dense';
export const densities: readonly Density[] = ['sparse', 'standard', 'dense'];

/** Name und DM aufs Vorkommen je Dichte. */
export const DENSITY: Readonly<Record<Density, { readonly label: string; readonly dm: number }>> = {
  sparse: { label: 'dünn', dm: -1 },
  standard: { label: 'normal', dm: 0 },
  dense: { label: 'dicht', dm: 1 },
};

/** Ein Sechzehntel des Sektors: Spalte und Zeile 1–4, Name und Dichte. */
export interface Subsector {
  readonly column: number;
  readonly row: number;
  readonly name?: string;
  readonly density: Density;
}

/** Der Sektor der Kampagne: sein Name und seine 16 Subsektoren, zeilenweise von A bis P. */
export interface Sector {
  readonly name?: string;
  readonly subsectors: readonly Subsector[];
}

/** Subsektoren je Zeile und je Spalte des Sektors. */
export const SUBSECTORS_ACROSS = SECTOR_COLUMNS / SUBSECTOR_COLUMNS;
export const SUBSECTORS_DOWN = SECTOR_ROWS / SUBSECTOR_ROWS;

/** Die Lagen der 16 Subsektoren, zeilenweise: A–D oben von links nach rechts, P rechts unten. */
const positions = Array.from({ length: SUBSECTORS_ACROSS * SUBSECTORS_DOWN }, (_, i) => ({ column: (i % SUBSECTORS_ACROSS) + 1, row: Math.floor(i / SUBSECTORS_ACROSS) + 1 }));

/** Der Sektor ohne Namen, alle Subsektoren normal: neue Kampagnen ohne Wurf und alte Kampagnen. */
export function plainSector(): Sector {
  return { subsectors: positions.map((p) => ({ ...p, density: 'standard' })) };
}

/** `/letter`: A bis P, zeilenweise. */
export function subsectorLetter(subsector: Pick<Subsector, 'column' | 'row'>): string {
  return String.fromCharCode(65 + (subsector.row - 1) * SUBSECTORS_ACROSS + subsector.column - 1);
}

/** Der Subsektor zu einem Buchstaben A–P. */
export function subsectorByLetter(sector: Sector, letter: string): Subsector {
  const found = sector.subsectors.find((s) => subsectorLetter(s) === letter);
  if (found === undefined) throw new DomainError(`Den Subsektor ${letter} gibt es nicht.`);
  return found;
}

/** `Hex./subsector`: der Subsektor, in dem das Feld an Spalte und Zeile liegt. */
export function subsectorAt(sector: Sector, column: number, row: number): Subsector {
  const at = { column: Math.ceil(column / SUBSECTOR_COLUMNS), row: Math.ceil(row / SUBSECTOR_ROWS) };
  return sector.subsectors.find((s) => s.column === at.column && s.row === at.row) ?? { ...at, density: 'standard' };
}

/** Die Felder eines Subsektors, spaltenweise. */
export function fieldsOf(subsector: Pick<Subsector, 'column' | 'row'>): readonly { readonly column: number; readonly row: number }[] {
  const fields: { column: number; row: number }[] = [];
  for (let c = 1; c <= SUBSECTOR_COLUMNS; c++) for (let r = 1; r <= SUBSECTOR_ROWS; r++) fields.push({ column: (subsector.column - 1) * SUBSECTOR_COLUMNS + c, row: (subsector.row - 1) * SUBSECTOR_ROWS + r });
  return fields;
}

/** Die DM des Vorkommens an einem Feld: die Dichte seines Subsektors, ohne Teil bei normal. */
export function occurrenceParts(sector: Sector, column: number, row: number): readonly WorldDmPart[] {
  const { density } = subsectorAt(sector, column, row);
  const { label, dm } = DENSITY[density];
  return dm === 0 ? [] : [{ label: `Dichte ${label}`, dm }];
}

/** Die Dichte zu einem Wurf auf 2W6 (Hausregel des Owners): 2–4 dünn, 5–9 normal, 10–12 dicht. */
export function densityFor(total: number): Density {
  return total <= 4 ? 'sparse' : total >= 10 ? 'dense' : 'standard';
}

/**
 * Würfelt den Sektor beim Anlegen der Kampagne: je Subsektor die Dichte auf 2W6. Die Namen kommen
 * von außen (die Namenskarte gehört den Entwürfen): `names` liefert für den Sektor und jeden
 * Subsektor einen.
 */
export function rollSector(random: Random, names: () => string): Sector {
  const name = names();
  return {
    ...(name ? { name } : {}),
    subsectors: positions.map((p) => {
      const sub = names();
      return { ...p, ...(sub ? { name: sub } : {}), density: densityFor(random.int(1, 6) + random.int(1, 6)) };
    }),
  };
}

function cleanName(name: string): string | undefined {
  const trimmed = name.trim();
  if (trimmed.length > 60) throw new DomainError('Der Name ist zu lang (höchstens 60 Zeichen).');
  return trimmed || undefined;
}

/** Benennt den Sektor um; ein leerer Name nimmt ihn weg. */
export function renameSector(sector: Sector, name: string): Sector {
  const clean = cleanName(name);
  return clean === undefined ? { subsectors: sector.subsectors } : { name: clean, subsectors: sector.subsectors };
}

/** Ändert Name oder Dichte eines Subsektors; ein leerer Name nimmt ihn weg. */
export function changeSubsector(sector: Sector, letter: string, change: { readonly name?: string; readonly density?: Density }): Sector {
  subsectorByLetter(sector, letter);
  return {
    ...sector,
    subsectors: sector.subsectors.map((s) => {
      if (subsectorLetter(s) !== letter) return s;
      const name = change.name === undefined ? s.name : cleanName(change.name);
      return { column: s.column, row: s.row, ...(name === undefined ? {} : { name }), density: change.density ?? s.density };
    }),
  };
}

/** Prüft einen Sektor aus einer Datei: 16 Subsektoren, jede Lage einmal. */
export function checkSector(sector: Sector): void {
  if (sector.subsectors.length !== positions.length) throw new DomainError(`Der Sektor braucht ${positions.length} Subsektoren.`);
  for (const p of positions) {
    if (sector.subsectors.filter((s) => s.column === p.column && s.row === p.row).length !== 1) throw new DomainError(`Den Subsektor ${subsectorLetter(p)} gibt es nicht genau einmal.`);
  }
}
