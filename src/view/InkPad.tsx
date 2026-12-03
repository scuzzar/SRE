import { useEffect, useRef, useState } from 'react';
import type { Ink } from '../model';
import { eraseSpur, fromInk, toInk, type Spur } from './ink';
import { haptic } from './haptics';

/** Wie weit der Radierer reicht, in Punkten des Formats. */
const eraserRadius = 14;

/**
 * Die Schreibfläche (2026-12-03): darauf schreiben nur Stiftspitze und Maus (für Tests und
 * Desktop), nie Finger oder Handballen. Gespeichert wird die Schreibspur in der Formatgröße der
 * Fläche; auf anderen Breiten skaliert die Fläche nur die Anzeige. Radiert wird mit dem
 * physischen Radierer-Ende des Stifts (wo er eins hat) oder mit dem Radierer-Knopf.
 */
export function InkPad({
  ink,
  onChange,
  height = 220,
  lines = true,
  label,
}: {
  ink: Ink | undefined;
  onChange: (next: Ink | undefined) => void;
  /** Höhe der Fläche in Punkten des Formats. */
  height?: number;
  /** Linierte Fläche wie Schreibpapier. */
  lines?: boolean;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const spur = useRef<Spur[]>(ink === undefined ? [] : fromInk(ink));
  const [eraser, setEraser] = useState(false);
  // Der Radierer des Stifts selbst ist immer an, wo er benutzt wird.
  const [penEraser, setPenEraser] = useState(false);
  const active = useRef(false);
  const erasing = useRef(false);
  const [, redraw] = useState(0);
  const width = ink?.width ?? 0;
  const format = useRef<{ width: number; height: number }>({ width, height });

  function view(): { scale: number; rect: DOMRect } | undefined {
    const canvasEl = canvas.current;
    if (!canvasEl) return undefined;
    const rect = canvasEl.getBoundingClientRect();
    if (format.current.width === 0) format.current = { width: rect.width, height };
    return { scale: rect.width / format.current.width, rect };
  }

  function at(e: React.PointerEvent, rect: DOMRect, scale: number): [number, number] {
    return [(e.clientX - rect.left) / scale, (e.clientY - rect.top) / scale];
  }

  function draw(): void {
    const canvasEl = canvas.current;
    const ctx = canvasEl?.getContext('2d');
    if (!canvasEl || !ctx) return;
    const rect = canvasEl.getBoundingClientRect();
    const scale = rect.width / format.current.width || 1;
    const dpr = window.devicePixelRatio || 1;
    if (canvasEl.width !== Math.round(rect.width * dpr) || canvasEl.height !== Math.round(rect.height * dpr)) {
      canvasEl.width = Math.round(rect.width * dpr);
      canvasEl.height = Math.round(rect.height * dpr);
    }
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.clearRect(0, 0, format.current.width, format.current.height);
    ctx.strokeStyle = getComputedStyle(canvasEl).color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of spur.current) {
      for (let i = 3; i + 2 < stroke.length + 1; i += 3) {
        ctx.lineWidth = 1.1 + 2.6 * (stroke[i + 2] ?? 0.5);
        ctx.beginPath();
        ctx.moveTo(stroke[i - 3]!, stroke[i - 2]!);
        ctx.lineTo(stroke[i]!, stroke[i + 1]!);
        ctx.stroke();
      }
    }
  }

  function commit(): void {
    onChange(toInk(format.current.width, format.current.height, spur.current));
  }

  function onDown(e: React.PointerEvent): void {
    // Nur Stift und Maus schreiben; Finger und Handballen nie.
    if (e.pointerType !== 'pen' && e.pointerType !== 'mouse') return;
    const v = view();
    if (!v) return;
    e.preventDefault();
    canvas.current?.setPointerCapture(e.pointerId);
    active.current = true;
    erasing.current = eraser || isPenEraser(e);
    if (isPenEraser(e)) setPenEraser(true);
    const [x, y] = at(e, v.rect, v.scale);
    if (erasing.current) {
      spur.current = eraseSpur(spur.current, x, y, eraserRadius);
      redraw((n) => n + 1);
      return;
    }
    spur.current = [...spur.current, [x, y, pressure(e)]];
    redraw((n) => n + 1);
  }

  function onMove(e: React.PointerEvent): void {
    if (!active.current) return;
    const v = view();
    if (!v) return;
    const [x, y] = at(e, v.rect, v.scale);
    if (erasing.current) {
      spur.current = eraseSpur(spur.current, x, y, eraserRadius);
    } else {
      const stroke = spur.current[spur.current.length - 1]!;
      stroke.push(x, y, pressure(e));
    }
    redraw((n) => n + 1);
  }

  function onUp(e: React.PointerEvent): void {
    if (!active.current) return;
    active.current = false;
    const wasErasing = erasing.current;
    erasing.current = false;
    if (isPenEraser(e)) setPenEraser(false);
    if (wasErasing) haptic('pick');
    commit();
  }

  useEffect(() => {
    draw();
  });

  return (
    <div className={`ink-pad${lines ? ' lined' : ''}${eraser || penEraser ? ' erasing' : ''}`} ref={box}>
      <canvas
        ref={canvas}
        aria-label={label}
        style={{ touchAction: 'none' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      <button
        type="button"
        className={`ink-eraser${eraser ? ' on' : ''}`}
        aria-pressed={eraser}
        aria-label="Radierer"
        onClick={() => {
          haptic(eraser ? 'unpick' : 'pick');
          setEraser((on) => !on);
        }}
      >
        ⌫
      </button>
    </div>
  );
}

/** Das Radierer-Ende des Stifts: Chrome und Edge melden Knopf 5 / Druckknopf-Bit 16. */
function isPenEraser(e: React.PointerEvent): boolean {
  return e.buttons === 32 || e.buttons === 16 || e.button === 5;
}

/** Druck 0,05 bis 1; Geräte ohne Druckmeldung schreiben mit halbem Druck. */
function pressure(e: React.PointerEvent): number {
  const p = e.pressure;
  return p > 0 && p <= 1 ? Math.max(0.05, Math.min(1, p)) : 0.5;
}
