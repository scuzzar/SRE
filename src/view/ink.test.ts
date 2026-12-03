import { describe, expect, it } from 'vitest';
import { eraseSpur, eraseStroke, inkBand, inkBounds, toInk } from './ink';

describe('Radiieren auf der Schreibfläche', () => {
  // Zwei Striche: ein waagerechter über (0,0) (30,0) (45,0) (60,0) (90,0), ein senkrechter durch (45,0).
  const spur = [[0, 0, 0.5, 30, 0, 0.5, 45, 0, 0.5, 60, 0, 0.5, 90, 0, 0.5], [45, -20, 0.5, 45, 0, 0.5, 45, 20, 0.5]];

  it('wirft getroffene Punkte raus und lässt den Strich in Reststücken stehen', () => {
    expect(eraseStroke(spur[0]!, 45, 0, 10)).toEqual([
      [0, 0, 0.5, 30, 0, 0.5],
      [60, 0, 0.5, 90, 0, 0.5],
    ]);
  });

  it('trifft der Radierer beide Striche, fallen bei beiden die Punkte', () => {
    expect(eraseSpur(spur, 45, 0, 12)).toEqual([[0, 0, 0.5, 30, 0, 0.5], [60, 0, 0.5, 90, 0, 0.5]]);
  });

  it('restlos radierte Striche verschwinden ganz; ein einzelner Punkt ist kein Reststück', () => {
    expect(eraseSpur(spur, 45, 0, 200)).toEqual([]);
    expect(eraseStroke([0, 0, 0.5, 80, 0, 0.5], 40, 0, 45)).toEqual([]);
  });

  it('ohne Treffer bleibt die Spur, wie sie ist', () => {
    expect(eraseSpur(spur, 400, 400, 10)).toEqual(spur);
  });
});

describe('Schreibspur als Modellwert', () => {
  it('aus Strichen wird eine Spur im Format; ohne Striche keine Spur', () => {
    expect(toInk(600, 220, [[1, 2, 0.5]])).toEqual({ width: 600, height: 220, strokes: [[1, 2, 0.5]] });
    expect(toInk(600, 220, [[]])).toBeUndefined();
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

  it('hat die Spur nicht mehr Zeilen als gezeigt werden, ist der Streifen die ganze Spur', () => {
    const zwei = { ...spur, strokes: [zeile(100), zeile(170)] };
    expect(inkBand(zwei, 3)).toEqual(inkBounds(zwei));
  });

  it('hängt die Schrift zusammen (etwa mit Bögen bis in die Nachbarzeile), wird nicht geschnitten', () => {
    const zusammen = { ...spur, strokes: [zeile(30), [10, 30, 0.5, 300, 230, 0.5, 560, 230, 0.5]] };
    expect(inkBand(zusammen, 3)).toEqual(inkBounds(zusammen));
  });
});
