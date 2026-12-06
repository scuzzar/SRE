// Die Geometrie der Subsektorkarte (Zeichnung wie TAS Form 6): Feldgröße, Mitten und Kanten, in
// Einheiten der Zeichnung. Reine Darstellung; die Karte und ihre Tests rechnen mit denselben Werten.

/** Abstand von der Mitte eines Feldes zu seinen Ecken, in Einheiten der Zeichnung. */
export const S = 40;
/** Halbe Höhe eines Feldes mit flacher Oberkante. */
export const H = (Math.sqrt(3) / 2) * S;
/** Rand um die Karte. */
export const PAD = 2;

/** Die Mitte eines Feldes: Spalten mit gerader Nummer liegen eine halbe Zeile tiefer. */
export function center(column: number, row: number): { x: number; y: number } {
  return { x: PAD + S + 1.5 * S * (column - 1), y: PAD + H + 2 * H * (row - 1) + (column % 2 === 0 ? H : 0) };
}

/** Eine Linie der Zeichnung von (x1, y1) nach (x2, y2). */
export interface Segment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/**
 * Die gemeinsame Kante zweier benachbarter Felder. Sie steht senkrecht auf der Linie der beiden
 * Mittelpunkte (die √3 · S auseinander liegen), ist genau eine Feldkante lang (S) und liegt um ihre
 * Hälfte zu beiden Seiten des Mittelpunkts zwischen ihnen.
 */
export function sharedEdge(a: { readonly column: number; readonly row: number }, b: { readonly column: number; readonly row: number }): Segment {
  const p = center(a.column, a.row);
  const q = center(b.column, b.row);
  const mx = (p.x + q.x) / 2;
  const my = (p.y + q.y) / 2;
  const nx = -(q.y - p.y) / (Math.sqrt(3) * S);
  const ny = (q.x - p.x) / (Math.sqrt(3) * S);
  return { x1: mx + nx * (S / 2), y1: my + ny * (S / 2), x2: mx - nx * (S / 2), y2: my - ny * (S / 2) };
}
