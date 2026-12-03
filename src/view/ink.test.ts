import { describe, expect, it } from 'vitest';
import { eraseSpur, eraseStroke, toInk } from './ink';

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
