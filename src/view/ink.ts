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

/** Ein Ausschnitt einer Schreibspur, in Punkten des Formats. */
export interface InkBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Was auf der Spur wirklich steht: die Umrandung aller Punkte, mit `rand` Abstand ringsum (ohne
 * Punkte gibt es nichts). Leeres Papier über und unter der Schrift fällt so weg und die Schrift
 * kann so groß gezeigt werden, wie das Feld breit ist (2026-12-03).
 */
export function inkBounds(ink: Ink, rand = 0): InkBox | undefined {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const stroke of ink.strokes) {
    for (let i = 0; i + 2 <= stroke.length; i += 3) {
      minX = Math.min(minX, stroke[i]!);
      maxX = Math.max(maxX, stroke[i]!);
      minY = Math.min(minY, stroke[i + 1]!);
      maxY = Math.max(maxY, stroke[i + 1]!);
    }
  }
  if (minX > maxX) return undefined;
  return { x: minX - rand, y: minY - rand, width: maxX - minX + 2 * rand, height: maxY - minY + 2 * rand };
}

/**
 * Die ersten `lines` Schreibzeilen der Spur: die Zeilen sind die Höhenlagen, die durch eine Lücke
 * voneinander getrennt sind. Geschnitten wird immer in der Lücke, nie mitten durch eine Zeile –
 * ist die Schrift zusammenhängend (oder hat es gar nicht so viele Zeilen), ist der Ausschnitt die
 * ganze Spur. Zeigt also stets ganze Zeilen und schneidet nie eine an (2026-12-03).
 */
export function inkBand(ink: Ink, lines: number): InkBox | undefined {
  const whole = inkBounds(ink);
  if (whole === undefined) return undefined;
  const ys: number[] = [];
  for (const stroke of ink.strokes) for (let i = 0; i + 2 <= stroke.length; i += 3) ys.push(stroke[i + 1]!);
  ys.sort((a, b) => a - b);
  const luecke = Math.max(4, ink.height / 14);
  const rows: { top: number; bottom: number }[] = [];
  let start = ys[0]!;
  let end = ys[0]!;
  for (const y of ys) {
    if (y - end > luecke) {
      rows.push({ top: start, bottom: end });
      start = y;
    }
    end = y;
  }
  rows.push({ top: start, bottom: end });
  if (rows.length <= lines) return whole;
  const bottom = (rows[lines - 1]!.bottom + rows[lines]!.top) / 2;
  return { x: whole.x, y: whole.y, width: whole.width, height: bottom - whole.y };
}
