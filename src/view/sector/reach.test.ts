import { describe, expect, it } from 'vitest';
import type { HexView } from '../../controller';
import { neighbours, reachEdges, type Field } from './reach';

/** Ein Feld der Karte, wie die Zeichnung es bekommt. */
function feld(column: number, row: number, reach = false): HexView {
  return {
    id: `${String(column).padStart(2, '0')}${String(row).padStart(2, '0')}`,
    column,
    row,
    state: 'open',
    name: undefined,
    starport: undefined,
    navalBase: false,
    scoutBase: false,
    gasGiant: false,
    travelZone: undefined,
    size: undefined,
    hydrographics: undefined,
    population: undefined,
    uwp: undefined,
    trade: [],
    look: undefined,
    marked: false,
    mission: false,
    ship: false,
    reach,
  };
}

/**
 * Die Parsec zwischen zwei Feldern, nach der Rechnung des Models (`parsecs`), hier noch einmal
 * aus Würfelkoordinaten: die Karte schiebt gerade Spalten eine halbe Zeile tiefer.
 */
function parsec(a: Field, b: Field): number {
  const cube = ({ column, row }: Field) => ({ q: column - 1, r: row - (column - 1 - ((column - 1) & 1)) / 2 });
  const p = cube(a);
  const o = cube(b);
  return (Math.abs(p.q - o.q) + Math.abs(p.r - o.r) + Math.abs(p.q + p.r - o.q - o.r)) / 2;
}

/** Alle 80 Felder; im Bereich liegt, was die Rechnung hergibt (oder, mit `nur`, ein einziges Feld). */
function bereich(around?: Field, weite?: number, nur?: Field): readonly HexView[] {
  const felder: HexView[] = [];
  for (let column = 1; column <= 8; column++) {
    for (let row = 1; row <= 10; row++) {
      const hier = { column, row };
      const weit = nur !== undefined ? nur.column === column && nur.row === row : around !== undefined && parsec(hier, around) <= (weite ?? 0);
      felder.push(feld(column, row, weit));
    }
  }
  return felder;
}

describe('Nachbarn der Karte', () => {
  it('hat sechs Nachbarn, auch in der ersten und letzten Zeile', () => {
    expect(neighbours({ column: 4, row: 5 })).toHaveLength(6);
    expect(neighbours({ column: 1, row: 1 })).toHaveLength(6);
    expect(neighbours({ column: 8, row: 10 })).toHaveLength(6);
  });

  it('liegt an den Mittelpunkten der Karte: jeder Nachbar ist 69 weit weg', () => {
    // Nachbarn sind die Felder, deren Mittelpunkte √3 · S (= 69,3) weit auseinander liegen; die
    // Mittelpunkte rechnet die Karte selbst (S = 40, H = √3/2 · S, gerade Spalten H tiefer).
    const mitte = (column: number, row: number) => ({ x: 42 + 60 * (column - 1), y: 36.6 + 69.3 * (row - 1) + (column % 2 === 0 ? 34.6 : 0) });
    for (const [column, row] of [[1, 1], [2, 3], [4, 5], [7, 8], [8, 10]] as const) {
      const own = mitte(column, row);
      for (const next of neighbours({ column, row })) {
        const spot = mitte(next.column, next.row);
        expect(Math.hypot(spot.x - own.x, spot.y - own.y)).toBeCloseTo(69.3, 0);
      }
    }
  });

  it('ist symmetrisch: wer Nachbarsfeld ist, hat das andere auch', () => {
    for (const column of [1, 4, 8]) {
      for (const row of [1, 5, 10]) {
        for (const next of neighbours({ column, row })) {
          expect(neighbours(next).some((n) => n.column === column && n.row === row)).toBe(true);
        }
      }
    }
  });
});

describe('Kanten des Sprungbereichs', () => {
  it('hat keinen Rand ohne Bereich', () => {
    expect(reachEdges(bereich())).toHaveLength(0);
  });

  it('zieht um ein einzelnes Feld sechs Kanten', () => {
    const edges = reachEdges(bereich(undefined, undefined, { column: 4, row: 5 }));
    expect(edges).toHaveLength(6);
    expect(edges.every((edge) => edge.a.column === 4 && edge.a.row === 5)).toBe(true);
  });

  it('hat bei Sprung 2 um 19 Felder 30 Kanten', () => {
    const felder = bereich({ column: 4, row: 5 }, 2);
    expect(felder.filter((hex) => hex.reach)).toHaveLength(19);
    expect(reachEdges(felder)).toHaveLength(30);
  });

  it('zeichnet jeden Rand nur einmal', () => {
    const edges = reachEdges(bereich({ column: 4, row: 5 }, 2));
    const paare = edges.map((edge) => [edge.a, edge.b].map(({ column, row }) => `${column},${row}`).sort().join('|'));
    expect(new Set(paare).size).toBe(paare.length);
  });

  it('läuft am Kartenrand mit: dort endet der Bereich', () => {
    const edges = reachEdges([feld(1, 1, true), feld(2, 1), feld(1, 2)]);
    // Alle sechs Nachbarn von (1,1) liegen außerhalb, ihre Kanten laufen bis zum Kartenrand.
    expect(edges).toHaveLength(6);
    expect(edges.every((edge) => edge.a.column === 1 && edge.a.row === 1)).toBe(true);
  });

  it('lässt zwei Felder im Bereich ohne Kante zwischen ihnen', () => {
    const edges = reachEdges([feld(4, 5, true), feld(4, 6, true), feld(3, 5), feld(3, 6)]);
    expect(edges.some((edge) => [edge.a, edge.b].every((f) => f.column === 4 && (f.row === 5 || f.row === 6)))).toBe(false);
  });
});