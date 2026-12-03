import type { Ink } from '../model';

/**
 * Eine Schreibspur als kleines Bild (2026-12-03): dasselbe Bild wie die Schreibfläche, nur
 * verkleinert – für die Zeile im Log und das Aufklappen. Kein OCR; die Spur bleibt ein Bild.
 */
export function InkThumb({ ink, wide = false, band = false }: { ink: Ink; wide?: boolean; band?: boolean }) {
  return (
    <svg
      className="ink-thumb"
      viewBox={`0 0 ${ink.width} ${ink.height}`}
      preserveAspectRatio={band ? 'xMinYMin slice' : 'xMidYMid meet'}
      role="img"
      aria-label="Handschrift"
      style={band ? { width: '100%', height: '4.5em' } : wide ? { width: '100%', height: 'auto', maxHeight: '9em' } : undefined}
    >
      {ink.strokes.map((stroke, i) => (
        <path key={i} d={pathOf(stroke)} fill="none" stroke="currentColor" strokeWidth={Math.max(ink.width, ink.height) / 180} strokeLinecap="round" strokeLinejoin="round" />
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
