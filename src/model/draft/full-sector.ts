import { cityNamesTaken, createDemoCampaign, occurrenceParts, hexAt, hexById, hexId, isWorld, mainWorld, mapPossible, nameWorld, setLocation, withSurfaceMapOf, SECTOR_COLUMNS, SECTOR_ROWS, type Campaign, type Hex, type Random } from '..';
import { fixedClock, seededRandom } from '../testing';
import { rollOccurrence, runWorld } from './world-roll';

// Nur für Tests: die Kampagne mit voll erzeugtem Sektor, Grundlage der Leistungstests in Modell,
// Controller und Oberfläche.

/** Ein Name aus Silben, damit die Karte lange und kurze Namen hat wie im Spiel. */
function nameOf(random: Random): string {
  const syllables = ['ka', 'res', 'tor', 'vi', 'lan', 'dra', 'mo', 'sek', 'ul', 'thar', 'ne', 'qu', 'is', 'ber', 'an'];
  const count = random.int(2, 4);
  const text = Array.from({ length: count }, () => syllables[random.int(0, syllables.length - 1)]).join('');
  return text[0]!.toUpperCase() + text.slice(1);
}

/** Die Welt am nächsten an der Mitte des Sektors (1620), Spalte für Spalte gesucht. */
function middleWorld(hexes: readonly Hex[]): Hex {
  for (let d = 0; d < SECTOR_COLUMNS; d++) {
    for (let c = 16 - d; c <= 16 + d; c++) {
      for (let r = 20 - d; r <= 20 + d; r++) {
        const hex = hexAt(hexes, c, r);
        if (isWorld(hex)) return hex;
      }
    }
  }
  throw new Error('Keine Welt im Sektor.');
}

/**
 * Ein voll erzeugter Sektor (2026-12-11, Owner: „Wichtig sind Performance tests.“): die
 * Demo-Kampagne, dazu jedes der übrigen 1279 Felder gewürfelt wie im Spiel, jede Welt bis zum Namen,
 * gut 600 Welten; zwölf davon mit Globus, nicht die der Gruppe. Die Gruppe steht mit ihrem Schiff auf der Welt nächst der
 * Mitte. Gleicher Startwert, gleiche Kampagne.
 */
export function fullSector(): Campaign {
  const random = seededRandom(1620);
  const demo = createDemoCampaign(fixedClock());
  let hexes = demo.hexes;
  for (let column = 1; column <= SECTOR_COLUMNS; column++) {
    for (let row = 1; row <= SECTOR_ROWS; row++) {
      if (hexAt(hexes, column, row)) continue;
      const occurrence = rollOccurrence(hexes, column, row, random, occurrenceParts(demo.sector, column, row));
      hexes = occurrence.hexes;
      if (!occurrence.roll.success) continue;
      hexes = nameWorld(runWorld(hexes, column, row, random).hexes, column, row, nameOf(random));
    }
  }
  const middle = middleWorld(hexes);
  // Zwölf Welten mit Globus, wie nach einer langen Kampagne: die Mitte und jede fünfzigste.
  const mappable = hexes.filter((h) => isWorld(h) && mapPossible(h, mainWorld(h)));
  // Die Welt der Gruppe bleibt ohne Globus: Mit einem müsste sie erst einen Landeplatz wählen.
  const globes = mappable.filter((h) => h !== middle && mappable.indexOf(h) % 40 === 0).slice(0, 12);
  for (const hex of globes) {
    const world = mainWorld(hexById(hexes, hexId(hex.column, hex.row))!);
    if (world.map === undefined && mapPossible(hex, world)) hexes = withSurfaceMapOf(hexes, world.id, random, cityNamesTaken(hexes));
  }
  const all = { ...demo, name: 'Voller Sektor', hexes };
  return setLocation(all, mainWorld(middle).id);
}
