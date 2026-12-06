import type { HexView } from '../../controller';

// Welche Feldkanten den Sprungbereich begrenzen (2026-12-05): reine Zeichnung, wie die Karte
// selbst. Welche Felder dazu gehören, rechnet das Model (`jumpReachOf` in `model/travel.ts`); hier
// steht nur, wo ihre Grenze läuft – entlang der Kanten der Felder, nicht als Sechseck darum.

/** Ein Feld der Karte, so weit es für die Nachbarschaft gebraucht wird. */
export interface Field {
  readonly column: number;
  readonly row: number;
}

/** Eine Kante der Karte: die beiden Felder, die sie teilt. */
export interface ReachEdge {
  readonly a: Field;
  readonly b: Field;
}

/**
 * Die sechs Nachbarn eines Feldes: zwei in der eigenen Spalte und je zwei links und rechts. Die
 * Karte schiebt Spalten mit gerader Nummer eine halbe Zeile nach unten, deshalb liegen die Nachbarn
 * in der Nachbarspalte um eine halbe Zeile versetzt: über dem eigenen Feld bei geraden Spalten,
 * darunter bei ungeraden.
 */
export function neighbours({ column, row }: Field): readonly Field[] {
  const hoeher = column % 2 === 0 ? 0 : -1;
  return [
    { column, row: row - 1 },
    { column, row: row + 1 },
    { column: column - 1, row: row + hoeher },
    { column: column - 1, row: row + hoeher + 1 },
    { column: column + 1, row: row + hoeher },
    { column: column + 1, row: row + hoeher + 1 },
  ];
}

/** Ein Feld an Spalte und Zeile erkannt; die Kartenids bleiben der View vorbehalten. */
const key = ({ column, row }: Field) => `${column},${row}`;

/**
 * Die Kanten, auf denen der Sprungbereich endet: je eine Kante eines Feldes im Bereich zu einem
 * Feld außerhalb. Fehlt das Feld (der Kartenrand), endet der Bereich dort ebenfalls. Zählt jedes
 * Feld nur seine eigenen Kanten, wird keine zweimal gezeichnet.
 */
export function reachEdges(sector: readonly HexView[]): readonly ReachEdge[] {
  const inReach = new Set(sector.filter((hex) => hex.reach).map(key));
  const edges: ReachEdge[] = [];
  for (const hex of sector) {
    if (!hex.reach) continue;
    for (const next of neighbours(hex)) {
      if (!inReach.has(key(next))) edges.push({ a: { column: hex.column, row: hex.row }, b: next });
    }
  }
  return edges;
}
