import { describe, expect, it } from 'vitest';
import { createDemoCampaign, hexId, setLocation, type Campaign, type ShipDamage } from '.';
import { jumpReachOf } from './travel';
import { fixedClock } from './testing';

const clock = fixedClock();
const demo = (): Campaign => createDemoCampaign(clock);

/** Die Demo mit einem anderen Entwurf, damit sich die Sprungzahl wählen lässt (Yacht: 1, Scout: 2). */
function entwurf(c: Campaign, design: string): Campaign {
  return { ...c, ships: c.ships.map((ship) => ({ ...ship, design })) };
}

/** Die Demo mit Schaden an einem Feld, bis zur Reparatur. */
function schaden(c: Campaign, hits: readonly ShipDamage["hits"][number][]): Campaign {
  return { ...c, ships: c.ships.map((ship) => ({ ...ship, damage: { hits, turretsOut: [] } })) };
}

describe('Sprungbereich (2026-12-05)', () => {
  it('ist bei der Yacht der Demo Sprung 1: sechs Nachbarn und das eigene Feld', () => {
    const c = demo();
    const from = c.hexes[0]!;
    const reach = jumpReachOf(c);
    expect(reach.has(hexId(from.column, from.row))).toBe(true);
    expect(reach.size).toBe(7);
  });

  it('wächst mit der Sprungzahl des Schiffs: Sprung 2 kommt auf 19 Felder', () => {
    const scout = entwurf(demo(), 'S');
    expect(jumpReachOf(scout).size).toBe(19);
    // Die Kanten selbst rechnet die Zeichnung (`view/sector/reach.test.ts`); dort liegt bei
    // Sprung 2 eine Rechnung nebeneinander, die auf 30 Kanten kommt.
  });

  it('reicht über den Rand des alten Subsektors in den ganzen Sektor (2026-12-11)', () => {
    const c = entwurf(demo(), 'S');
    const kessra = c.hexes[0]!;
    const rand = { ...kessra, column: 8, row: 10, worlds: kessra.worlds.map((w) => ({ ...w, id: w.id.replace(/^0405/, '0810') })), main: '0810' };
    const am = setLocation({ ...c, hexes: [rand] }, '0810');
    const reach = jumpReachOf(am);
    expect(reach.size).toBe(19);
    expect(reach.has('1010')).toBe(true);
    expect(reach.has('0812')).toBe(true);
  });

  it('zieht mit dem Schaden zusammen: ein Treffer auf den Jump nimmt ihn, ein kritischer alles', () => {
    const scout = entwurf(demo(), 'S');
    expect(jumpReachOf(schaden(scout, ['jump'])).size).toBe(0);
    expect(jumpReachOf(schaden(scout, ['criticalJump'])).size).toBe(0);
    // Ein Treffer woanders hin lässt den Bereich in Ruhe.
    expect(jumpReachOf(schaden(scout, ['hull'])).size).toBe(19);
  });

  it('bleibt leer ohne Aufenthaltsort, ohne Schiff und wenn die Gruppe nicht bei ihm ist', () => {
    const c = demo();
    expect(jumpReachOf(setLocation(c, undefined)).size).toBe(0);
    expect(jumpReachOf({ ...c, ships: [] }).size).toBe(0);
    // Das Schiff steht auf einer anderen Welt: von hier aus kann die Gruppe nicht springen.
    const fern = { ...c, ships: c.ships.map((ship) => ({ ...ship, place: { world: '0101-1' } })) };
    expect(jumpReachOf(fern).size).toBe(0);
  });

  it('legt auch leere und nicht erzeugte Felder hinein: die Entfernung entscheidet, nicht die Welten', () => {
    const c = demo();
    // Das einzige Feld der Demo hat eine Welt; alle anderen liegen im Bereich trotzdem mit drin.
    expect(c.hexes).toHaveLength(1);
    expect(jumpReachOf(c).size).toBe(7);
    expect(jumpReachOf(c).has(hexId(c.hexes[0]!.column + 1, c.hexes[0]!.row))).toBe(true);
  });
});
