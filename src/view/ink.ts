import type { Ink } from '../model';

/**
 * Punkte einer Schreibspur: ein Strich als Dreierefolge `x, y, druck`. Radierte Punkte fallen
 * heraus, übrig bleiben Reststücke – genau das hält das Modell als `Ink.strokes`.
 */
export type Spur = number[];

/** Ein Punkt der Spur an Position `i` (Dreierefolge). */
export function pointAt(stroke: readonly number[], i: number): readonly [number, number] {
  return [stroke[i]!, stroke[i + 1]!];
}

/** Ist ein Punkt (`x, y`) innerhalb des Radierers um (`cx, cy`)? */
export function hit(x: number, y: number, cx: number, cy: number, radius: number): boolean {
  return (x - cx) * (x - cx) + (y - cy) * (y - cy) <= radius * radius;
}

/**
 * Radiert den Strich: Punkte im Radierer fallen, zusammenhängende Reste bleiben als eigene
 * Striche stehen. Ein Strich mit zwei Reststücken wird zu zwei Strichen.
 */
export function eraseStroke(stroke: readonly number[], cx: number, cy: number, radius: number): number[][] {
  const pieces: number[][] = [];
  let piece: number[] = [];
  const keep = (p: number[]): boolean => p.length >= 6 || (p.length === 3 && stroke.length === 3);
  for (let i = 0; i + 2 < stroke.length; i += 3) {
    if (hit(stroke[i]!, stroke[i + 1]!, cx, cy, radius)) {
      if (keep(piece)) pieces.push(piece);
      piece = [];
    } else {
      piece.push(stroke[i]!, stroke[i + 1]!, stroke[i + 2]!);
    }
  }
  if (keep(piece)) pieces.push(piece);
  return pieces;
}

/** Radiert alle Striche; ein Reststück aus einem Punkt ist zu wenig und fällt ganz weg – der Punktstich einer ganzen Fläche bleibt. */
export function eraseSpur(spur: readonly Spur[], cx: number, cy: number, radius: number): Spur[] {
  return spur.flatMap((stroke) => eraseStroke(stroke, cx, cy, radius));
}

/** Striche als Schreibspur im Format; ohne Striche gibt es keine Spur. */
export function toInk(width: number, height: number, spur: readonly Spur[]): Ink | undefined {
  const strokes = spur.filter((s) => s.length >= 3);
  return strokes.length === 0 ? undefined : { width, height, strokes };
}

/** Punkte einer gespeicherten Schreibspur als Striche zum Weiterarbeiten. */
export function fromInk(ink: Ink): Spur[] {
  return ink.strokes.map((s) => [...s]);
}
