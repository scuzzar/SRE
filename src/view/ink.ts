import type { Ink } from '../model';

/**
 * Punkte einer Schreibspur: ein Strich als Dreierefolge `x, y, druck`. Genannt sind die Punkte, die
 * dastehen – radierte fallen heraus, übrig bleiben Reststücke –, genau das hält das Modell als
 * `Ink.strokes`. Was der Radierer mitnimmt, entscheidet der Zusammenhang, nicht der Radius
 * (2026-12-04).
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

/** Berührt der Zug von (`x1`, `y1`) nach (`x2`, `y2`) den Radierer? Auch ein langer Strich wird getroffen, wo man ihn sieht. */
function segmentHit(x1: number, y1: number, x2: number, y2: number, cx: number, cy: number, radius: number): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / len));
  return hit(x1 + t * dx, y1 + t * dy, cx, cy, radius);
}

/** Trifft der Radierer den Strich? Gesehen wird der Zug zwischen zwei Punkten, nicht nur der Punkt selbst. */
export function strokeHit(stroke: readonly number[], cx: number, cy: number, radius: number): boolean {
  if (stroke.length === 3) return hit(stroke[0]!, stroke[1]!, cx, cy, radius);
  for (let i = 0; i + 5 < stroke.length; i += 3) {
    if (segmentHit(stroke[i]!, stroke[i + 1]!, stroke[i + 3]!, stroke[i + 4]!, cx, cy, radius)) return true;
  }
  return false;
}

/**
 * Alle Striche, die mit den getroffenen (`seeds`) zusammenhängen: Striche, deren Punkte einander
 * berühren oder fast berühren, sind für den Radierer ein Strich – der Bogen eines Buchstabens, der
 * Punkt über dem i, der Zug, den der Stift in einem Atemzug schrieb. Wird über ein Raster gesucht,
 * damit es auch bei langer Schrift flink bleibt.
 */
export function verbund(spur: readonly Spur[], seeds: readonly number[], abstand: number): Set<number> {
  const dabei = new Set(seeds);
  if (seeds.length === 0) return dabei;
  // Die Kästen der Striche halten die Suche kurz: was weitab liegt, kann niemanden berühren.
  const kasten = spur.map(kastenVon);
  const zellen = new Map<string, number[]>();
  const ablegen = (x: number, y: number): void => {
    const k = `${Math.floor(x / abstand)},${Math.floor(y / abstand)}`;
    const liste = zellen.get(k);
    if (liste === undefined) zellen.set(k, [x, y]);
    else liste.push(x, y);
  };
  const inDerNaehe = (x: number, y: number): boolean => {
    const cx = Math.floor(x / abstand);
    const cy = Math.floor(y / abstand);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const liste = zellen.get(`${cx + i},${cy + j}`);
        if (liste === undefined) continue;
        for (let p = 0; p + 1 < liste.length; p += 2) {
          if (hit(liste[p]!, liste[p + 1]!, x, y, abstand)) return true;
        }
      }
    }
    return false;
  };
  const ablegenVon = (i: number): void => {
    const s = spur[i];
    if (s === undefined) return;
    for (let p = 0; p + 2 < s.length; p += 3) ablegen(s[p]!, s[p + 1]!);
  };
  seeds.forEach(ablegenVon);
  const zuTun = [...seeds];
  while (zuTun.length > 0) {
    const aktuell = zuTun.pop()!;
    const s = spur[aktuell];
    const k = kasten[aktuell];
    if (s === undefined || k === undefined) continue;
    for (let i = 0; i < spur.length; i++) {
      const ki = kasten[i];
      if (dabei.has(i) || ki === undefined) continue;
      if (ki.maxX < k.minX - abstand || ki.minX > k.maxX + abstand || ki.maxY < k.minY - abstand || ki.minY > k.maxY + abstand) continue;
      for (let p = 0; p + 2 < s.length; p += 3) {
        if (inDerNaehe(s[p]!, s[p + 1]!)) {
          dabei.add(i);
          ablegenVon(i);
          zuTun.push(i);
          break;
        }
      }
    }
  }
  return dabei;
}

/** Der Kasten um einen Strich, ohne Punkte gibt es keinen. */
function kastenVon(stroke: readonly number[] | undefined): { minX: number; minY: number; maxX: number; maxY: number } | undefined {
  if (stroke === undefined || stroke.length < 3) return undefined;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let p = 0; p + 2 < stroke.length; p += 3) {
    minX = Math.min(minX, stroke[p]!);
    minY = Math.min(minY, stroke[p + 1]!);
    maxX = Math.max(maxX, stroke[p]!);
    maxY = Math.max(maxY, stroke[p + 1]!);
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Radiert die Schreibspur (2026-12-04): wo der Radierer einen Strich trifft, geht er ganz – samt
 * allem, was mit ihm zusammenhängt. Was der Radierer nicht anrührt und nichts Angehörtes bleibt
 * stehen.
 */
export function eraseSpur(spur: readonly Spur[], cx: number, cy: number, radius: number, verbindung = radius): Spur[] {
  const seeds: number[] = [];
  spur.forEach((stroke, i) => {
    if (strokeHit(stroke, cx, cy, radius)) seeds.push(i);
  });
  if (seeds.length === 0) return [...spur];
  const dabei = verbund(spur, seeds, verbindung);
  return spur.filter((_, i) => !dabei.has(i));
}

/**
 * Striche als Schreibspur im Format; ohne Striche gibt es keine Spur. Jeder Punkt liegt danach im
 * Format und hat Druck von 0 bis 1: Ein Stift, der über den Rand der Fläche hinauszieht, darf keine
 * Punkte außerhalb hinterlassen – die Kampagnendatei nimmt sie nicht an.
 */
export function toInk(width: number, height: number, spur: readonly Spur[]): Ink | undefined {
  const strokes = spur.filter((s) => s.length >= 3).map((s) => s.map((v, i) => clamp(v, i % 3 === 0 ? width : i % 3 === 1 ? height : 1)));
  return strokes.length === 0 ? undefined : { width, height, strokes };
}

/** Ein Wert zwischen 0 und `max`. */
function clamp(value: number, max: number): number {
  return Math.min(max, Math.max(0, value));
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
 * voneinander getrennt sind. Die Lücke bemißt sich an der Schreibgröße, nicht an der Höhe der
 * Fläche – die füllt sonst den ganzen Bildschirm und ihre Zeilen würden zu einer (2026-12-04).
 * Geschnitten wird immer in der Lücke, nie mitten durch eine Zeile – ist die Schrift zusammenhängend
 * (oder hat es gar nicht so viele Zeilen), ist der Ausschnitt die ganze Spur. Zeigt also stets ganze
 * Zeilen und schneidet nie eine an (2026-12-03).
 */
export function inkBand(ink: Ink, lines: number): InkBox | undefined {
  const whole = inkBounds(ink);
  if (whole === undefined) return undefined;
  const ys: number[] = [];
  for (const stroke of ink.strokes) for (let i = 0; i + 2 <= stroke.length; i += 3) ys.push(stroke[i + 1]!);
  ys.sort((a, b) => a - b);
  const luecke = 20;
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
