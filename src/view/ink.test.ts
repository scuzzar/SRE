import { describe, expect, it } from 'vitest';
import { eraseSpur, inkBand, inkBounds, strokeHit, toInk, verbund } from './ink';

describe('Radiieren auf der Schreibfläche (2026-12-04)', () => {
  it('getroffen wird der Zug, nicht nur ein gesetzter Punkt', () => {
    const strich = [0, 0, 0.5, 100, 0, 0.5];
    expect(strokeHit(strich, 50, 2, 3)).toBe(true);
    expect(strokeHit(strich, 50, 20, 3)).toBe(false);
    expect(strokeHit([70, 40, 0.5], 72, 41, 3)).toBe(true);
  });

  it('ein getroffener Strich geht ganz, auch seine weit entfernten Punkte', () => {
    const zeile = [0, 0, 0.5, 60, 0, 0.5, 120, 0, 0.5, 300, 0, 0.5];
    expect(eraseSpur([zeile], 10, 0, 5)).toEqual([]);
  });

  it('was mit dem getroffenen Strich zusammenhängt, geht mit', () => {
    // Der i-Punkt über dem Schaft: zwei Striche, ein Buchstabe; der Radierer reicht 14 Punkte.
    const schaft = [40, 0, 0.5, 40, 12, 0.5, 40, 24, 0.5];
    const punkt = [40, -6, 0.5];
    const anderes = [400, 180, 0.5, 460, 180, 0.5];
    expect(eraseSpur([schaft, punkt, anderes], 40, 10, 14)).toEqual([anderes]);
  });

  it('der Zusammenhang reicht über Zwischenstriche hinweg', () => {
    const a = [0, 0, 0.5, 0, 20, 0.5];
    const b = [0, 24, 0.5, 0, 44, 0.5];
    const c = [0, 48, 0.5, 0, 68, 0.5];
    const fern = [500, 500, 0.5, 520, 520, 0.5];
    expect(verbund([a, b, c, fern], [0], 6)).toEqual(new Set([0, 1, 2]));
    expect(eraseSpur([a, b, c, fern], 0, 5, 4)).toEqual([fern]);
  });

  it('ohne Treffer bleibt die Spur, wie sie ist', () => {
    const spur = [[0, 0, 0.5, 60, 0, 0.5]];
    expect(eraseSpur(spur, 400, 400, 10)).toEqual(spur);
  });
});

describe('Schreibspur als Modellwert', () => {
  it('aus Strichen wird eine Spur im Format; ohne Striche keine Spur', () => {
    expect(toInk(600, 220, [[1, 2, 0.5]])).toEqual({ width: 600, height: 220, strokes: [[1, 2, 0.5]] });
    expect(toInk(600, 220, [[]])).toBeUndefined();
  });

  it('legt Punkte über den Rand hinaus an den Rand, damit die Datei sie annimmt', () => {
    expect(toInk(600, 220, [[-5, -1, 0.5, 610, 300, 1.4]])).toEqual({ width: 600, height: 220, strokes: [[0, 0, 0.5, 600, 220, 1]] });
  });
});

describe('Schreibspur zeigen (2026-12-03)', () => {
  // Eine Spur im Format 600 x 240: drei Zeilen um y = 30, 100 und 170, die letzte bei 230.
  const zeile = (y: number): number[] => [10, y, 0.5, 200, y - 6, 0.5, 420, y + 6, 0.5, 560, y, 0.5];
  const spur = { width: 600, height: 240, strokes: [zeile(30), zeile(100), zeile(170), zeile(230)] };

  it('die Umrandung lässt das leere Papier weg und zeigt, was geschrieben ist', () => {
    expect(inkBounds({ ...spur, strokes: [zeile(100)] })).toEqual({ x: 10, y: 94, width: 550, height: 12 });
  });

  it('der Rand wächst mit der Strichdicke, damit nichts angeschnitten wirkt', () => {
    expect(inkBounds({ ...spur, strokes: [zeile(100)] }, 4)).toEqual({ x: 6, y: 90, width: 558, height: 20 });
  });

  it('ohne Punkte gibt es keine Umrandung', () => {
    expect(inkBounds({ width: 600, height: 240, strokes: [] })).toBeUndefined();
  });

  it('der Streifen holt die obersten Zeilen und schneidet keine an', () => {
    const band = inkBand(spur, 3)!;
    expect(band.x).toBe(10);
    expect(band.width).toBe(550);
    // Geschnitten in der Lücke zwischen der dritten und der vierten Zeile: die vierte fällt ganz weg.
    expect(band.y).toBe(24);
    expect(band.height).toBeGreaterThan(170);
    expect(band.height).toBeLessThan(200);
  });

  it('eine Fläche, die den Raum füllt, hat ihre Zeilen doch getrennt', () => {
    // Die Körperfläche füllt den Bildschirm (2026-12-04): die Lücke darf nicht mit ihrer Höhe wachsen.
    const hoch = { width: 684, height: 520, strokes: [zeile(31), zeile(66), zeile(102), zeile(500)] };
    const band = inkBand(hoch, 3)!;
    expect(band.y).toBe(25);
    expect(band.height).toBeGreaterThan(200);
    expect(band.height).toBeLessThan(400);
  });

  it('hat die Spur nicht mehr Zeilen als gezeigt werden, ist der Streifen die ganze Spur', () => {
    const zwei = { ...spur, strokes: [zeile(100), zeile(170)] };
    expect(inkBand(zwei, 3)).toEqual(inkBounds(zwei));
  });

  it('hängt die Schrift zusammen (etwa mit Bögen bis in die Nachbarzeile), wird nicht geschnitten', () => {
    const zusammen = { ...spur, strokes: [zeile(30), [10, 30, 0.5, 300, 230, 0.5, 560, 230, 0.5]] };
    expect(inkBand(zusammen, 3)).toEqual(inkBounds(zusammen));
  });
});
