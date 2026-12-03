import type { Ink, Writing } from '../model';
import { inkBand, inkBounds } from './ink';

/** Wie viele Zeilen des Körpers im aufgeklappten Eintrag stehen (wie beim getippten Text drei Zeilen). */
const bandLines = 3;

/**
 * Eine Schreibspur als kleines Bild (2026-12-03): dasselbe Bild wie die Schreibfläche, nur
 * verkleinert – für die Zeile im Log und das Aufklappen. Kein OCR; die Spur bleibt ein Bild.
 *
 * Gezeigt wird immer, was wirklich geschrieben ist: Die Umrandung der Schrift ersetzt das leere
 * Papier der Fläche, darum füllt die Schrift die Breite aus, statt darin zu versinken. `band` holt
 * die obersten drei Zeilen des Körpers heran (wie drei Zeilen Text), `wide` nimmt die ganze Spur –
 * beides skaliert nur, nichts wird abgeschnitten (2026-12-03). Größer als geschrieben steht die
 * Schrift nie: die Breite der geschriebenen Zeile ist die Obergrenze, damit das Log nicht mit
 * überlebensgroßen Buchstaben vollsteht (2026-12-04).
 */
export function InkThumb({ ink, wide = false, band = false }: { ink: Ink; wide?: boolean; band?: boolean }) {
  // So dick wie auf der Fläche, damit Kopf und Körper gleich schwer dastehen.
  const stroke = Math.max(ink.width, ink.height) / 180;
  const box = (band ? inkBand(ink, bandLines) : undefined) ?? inkBounds(ink, stroke) ?? { x: 0, y: 0, width: ink.width, height: ink.height };
  const pad = stroke;
  return (
    <svg
      className="ink-thumb"
      viewBox={`${box.x - pad} ${box.y - pad} ${box.width + 2 * pad} ${box.height + 2 * pad}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Handschrift"
      style={
        wide || band
          ? { width: `min(100%, ${Math.round(box.width + 2 * pad)}px)`, height: 'auto', maxHeight: band ? '11em' : '9em' }
          : undefined
      }
    >
      {ink.strokes.map((s, i) => (
        <path key={i} d={pathOf(s)} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

function pathOf(stroke: readonly number[]): string {
  let d = '';
  for (let i = 0; i + 2 < stroke.length; i += 3) {
    d += `${i === 0 ? 'M' : 'L'}${stroke[i]} ${stroke[i + 1]}`;
  }
  if (stroke.length === 3) d += 'l0.01 0';
  return d;
}

/**
 * Eine Frage an die Karte in Anführungszeichen: getippt als Text, geschrieben als kleines Bild der
 * Schreibspur – nie als bloßes Kennzeichen (2026-12-03).
 */
export function QuestionView({ question }: { question: Writing }) {
  if (question.ink === undefined) return <>„{question.text}“</>;
  return (
    <>
      „<InkThumb ink={question.ink} />“
    </>
  );
}
