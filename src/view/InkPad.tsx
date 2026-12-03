import { useEffect, useRef, useState } from 'react';
import type { Ink } from '../model';
import { eraseSpur, fromInk, toInk, type Spur } from './ink';
import { haptic } from './haptics';

/** Wie weit der Radierer reicht, in Punkten des Formats. */
const eraserRadius = 14;

/** Die Hilfslinien einer Schreibfläche, in Punkten des Formats. */
export interface InkLines {
  /** Abstand der Linien. */
  readonly every: number;
  /** Höhe der ersten Linie von oben; sonst eine Zeile über dem ersten Abstand. */
  readonly from?: number;
}

/** Die Schreiblinien des Körpers: Grundlinien wie Schreibpapier, alle 34 Punkte des Formats. */
export const paperLines: InkLines = { every: 34 };

/** Die Hilfslinien einer einzelnen Zeile (Kopf, Kartenfrage): Ober- und Grundlinie, dieselbe Größe wie eine Zeile des Körpers. */
export const oneLine: InkLines = { every: 32, from: 20 };

/**
 * Die Schreibfläche (2026-12-03): darauf schreiben nur Stiftspitze und Maus (für Tests und
 * Desktop), nie Finger oder Handballen. Gespeichert wird die Schreibspur in der Formatgröße der
 * Fläche; auf anderen Breiten skaliert die Fläche nur die Anzeige. Radiert wird mit dem
 * physischen Radierer-Ende des Stifts (wo er eins hat) oder mit dem Radierer-Knopf – der ganze
 * Strich und was mit ihm zusammenhängt.
 *
 * Die angezeigte Höhe folgt immer derselben Skalierung wie die Breite: sonst schriebe man unter
 * das Format hinaus, und die Zeilen, die im Format keinen Platz haben, fehlten überall, wo die
 * Spur kleiner gezeigt wird – im Log etwa. `fill` lässt die Fläche deshalb nach unten den Raum
 * füllen (2026-12-04): ihr Format wächst mit dem Raum und mit jeder Zeile, die darunter gesetzt
 * wird; die Bauvorgabe drumherum scrollt.
 *
 * `lines` malt die Hilfslinien – der Körper auf Schreibpapier, der Kopf zwischen Ober- und
 * Grundlinie (2026-12-03): ohne Linie fehlt die Vorgabe, wie groß man schreiben soll. Gezeichnet
 * werden sie auf der Fläche selbst, in Punkten des Formats – so halten sie jede Skalierung und
 * jedes Wachstum der Fläche mit.
 *
 * Hovern mit dem Stift zeigt die Spitze als Punkt statt als Kreuz (2026-12-04), der Radierer als
 * Kreis, was er wegnimmt.
 *
 * Der **Finger** schreibt nie, aber er scrollt (2026-12-04): weil die Fläche dem Finger nichts
 * wegnehmen darf, ohne daß der Stift beim Schreiben scrollt, übernimmt die Fläche das Scrollen selbst
 * – der Finger schiebt die scrollende Bauvorgabe, in der die Fläche steht, von der Handbewegung aus.
 * Die Bauvorgabe ist der Fließtext; alles andere an der Seite bleibt stehen.
 */
export function InkPad({
  ink,
  onChange,
  height = 220,
  lines,
  fill = false,
  label,
}: {
  ink: Ink | undefined;
  onChange: (next: Ink | undefined) => void;
  /** Höhe der Fläche in Punkten des Formats; bei `fill` die kleinste Höhe. */
  height?: number;
  /** Hilfslinien in Punkten des Formats; ohne sie ist die Fläche leer. */
  lines?: InkLines;
  /** Füllt die Fläche den Raum nach unten und wächst mit, was darunter geschrieben wird (2026-12-04). */
  fill?: boolean;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const spur = useRef<Spur[]>(ink === undefined ? [] : fromInk(ink));
  const [eraser, setEraser] = useState(false);
  // Der Radierer des Stifts selbst ist immer an, wo er benutzt wird.
  const [penEraser, setPenEraser] = useState(false);
  const active = useRef(false);
  const erasing = useRef(false);
  // Der Finger schreibt nie, aber er scrollt: gemerkt wird, wo er angefaßt hat und wie weit oben.
  const pan = useRef<{ y: number; top: number } | undefined>(undefined);
  const [, redraw] = useState(0);
  const inkWidth = ink?.width ?? 0;
  const format = useRef<{ width: number; height: number }>({ width: inkWidth, height: ink?.height ?? height });
  const armed = (): boolean => eraser || penEraser;

  function view(): { scale: number; rect: DOMRect } | undefined {
    const canvasEl = canvas.current;
    if (!canvasEl) return undefined;
    const rect = canvasEl.getBoundingClientRect();
    if (format.current.width === 0) format.current = { width: rect.width, height };
    return { scale: rect.width / format.current.width, rect };
  }

  /**
   * Die Höhe der Fläche in Bildschirmpunkten: dieselbe Skalierung wie in der Breite. Eine Fläche,
   * die füllt, ist mindestens so hoch, wie der Bildschirm hergibt – und ihr Format wächst mit,
   * damit unter ihr kein Feld steht, auf dem man nicht schreiben kann (2026-12-04). Auf anderen
   * Breiten als der geschriebenen wird nur gezeigt, nichts gewachst.
   */
  function fit(): void {
    const canvasEl = canvas.current;
    if (!canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    if (rect.width === 0) return;
    if (format.current.width === 0) format.current = { width: rect.width, height };
    const scale = rect.width / format.current.width;
    const least = fill && Math.abs(scale - 1) < 0.01 ? roomToFill(canvasEl) : 0;
    const px = Math.max(Math.round(format.current.height * scale), least);
    if (canvasEl.style.height !== `${px}px`) canvasEl.style.height = `${px}px`;
    if (px / scale > format.current.height + 0.5) format.current = { width: format.current.width, height: px / scale };
    draw();
  }

  /** Das Papier wächst nach unten, wenn die Stiftspitze über seinen Rand hinweg will. */
  function grow(y: number): void {
    const need = Math.round(y + 2 * eraserRadius);
    if (need <= format.current.height) return;
    format.current = { width: format.current.width, height: need };
    const canvasEl = canvas.current;
    if (canvasEl === null) return;
    const scale = canvasEl.getBoundingClientRect().width / format.current.width;
    canvasEl.style.height = `${Math.round(need * scale)}px`;
  }

  /** Der Punkt im Format; über den linken, rechten oder oberen Rand hinaus wird an den Rand gelegt. */
  function at(e: React.PointerEvent, rect: DOMRect, scale: number): [number, number] {
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;
    return [Math.min(format.current.width, Math.max(0, x)), Math.max(0, y)];
  }

  /** Der Finger schiebt die Bauvorgabe, in der die Fläche steht – 1:1 mit der Hand (2026-12-04). */
  function fingerPan(e: React.PointerEvent): boolean {
    const host = scrollHost(e.currentTarget as HTMLElement);
    if (host === null) return false;
    const start = pan.current;
    if (start === undefined) {
      pan.current = { y: e.clientY, top: host.scrollTop };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return true;
    }
    host.scrollTop = start.top - (e.clientY - start.y);
    return true;
  }

  /** Steht der Anschluß unter dem Sichtbaren, rückt die Bauvorgabe nach, bis er zu sehen ist. */
  function keepInView(y: number): void {
    const canvasEl = canvas.current;
    if (canvasEl === null) return;
    const host = scrollHost(canvasEl);
    if (host === null) return;
    const scale = canvasEl.getBoundingClientRect().width / format.current.width;
    const bottom = canvasEl.getBoundingClientRect().top + (y + 2 * eraserRadius) * scale;
    const visible = host.getBoundingClientRect().bottom - 8;
    if (bottom <= visible) return;
    host.scrollTop += bottom - visible;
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
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (lines !== undefined) {
      const style = getComputedStyle(canvasEl);
      ctx.strokeStyle = style.getPropertyValue('--line-strong').trim() || '#5a5a5a';
      ctx.lineWidth = 1 / scale;
      for (let y = lines.from ?? lines.every; y < format.current.height; y += lines.every) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(format.current.width, y);
        ctx.stroke();
      }
      ctx.strokeStyle = style.color;
    } else {
      ctx.strokeStyle = getComputedStyle(canvasEl).color;
    }
    for (const stroke of spur.current) {
      // Ein Strich aus einem Punkt (i-Punkt, Satzpunkt) ist ein Tupfer.
      if (stroke.length === 3) {
        ctx.lineWidth = 1.1 + 2.6 * stroke[2]!;
        ctx.beginPath();
        ctx.moveTo(stroke[0]!, stroke[1]!);
        ctx.lineTo(stroke[0]! + 0.01, stroke[1]!);
        ctx.stroke();
        continue;
      }
      for (let i = 3; i + 2 < stroke.length; i += 3) {
        ctx.lineWidth = 1.1 + 2.6 * (stroke[i + 2] ?? 0.5);
        ctx.beginPath();
        ctx.moveTo(stroke[i - 3]!, stroke[i - 2]!);
        ctx.lineTo(stroke[i]!, stroke[i + 1]!);
        ctx.stroke();
      }
    }
  }

  /** Die Spitze des Stifts als Punkt, der Radierer als Kreis – kein Fadenkreuz (2026-12-04). */
  function hover(e: React.PointerEvent): void {
    const tipEl = tip.current;
    const boxEl = box.current;
    const v = view();
    if (tipEl === null || boxEl === null || v === undefined) return;
    boxEl.classList.toggle('pen-cursor', e.pointerType === 'pen');
    if (e.pointerType === 'touch') {
      tipEl.style.opacity = '0';
      return;
    }
    const r = armed() ? eraserRadius * v.scale : 4;
    tipEl.style.width = `${r * 2}px`;
    tipEl.style.height = `${r * 2}px`;
    tipEl.style.transform = `translate(${e.clientX - v.rect.left - r}px, ${e.clientY - v.rect.top - r}px)`;
    tipEl.style.opacity = '1';
  }

  function hideTip(): void {
    if (tip.current !== null) tip.current.style.opacity = '0';
    box.current?.classList.remove('pen-cursor');
  }

  function commit(): void {
    onChange(toInk(format.current.width, format.current.height, spur.current));
  }

  function onDown(e: React.PointerEvent): void {
    // Der Finger schreibt nicht – er scrollt den Fließtext.
    if (e.pointerType === 'touch') {
      fingerPan(e);
      return;
    }
    // Nur Stift und Maus schreiben; Handballen nie.
    if (e.pointerType !== 'pen' && e.pointerType !== 'mouse') return;
    const v = view();
    if (!v) return;
    e.preventDefault();
    canvas.current?.setPointerCapture(e.pointerId);
    hover(e);
    active.current = true;
    erasing.current = eraser || isPenEraser(e);
    if (isPenEraser(e)) setPenEraser(true);
    const [x, y] = at(e, v.rect, v.scale);
    if (erasing.current) {
      spur.current = eraseSpur(spur.current, x, y, eraserRadius);
    } else {
      grow(y);
      keepInView(y);
      spur.current = [...spur.current, [x, y, pressure(e)]];
    }
    redraw((n) => n + 1);
  }

  function onMove(e: React.PointerEvent): void {
    if (pan.current !== undefined && e.pointerType === 'touch') {
      fingerPan(e);
      return;
    }
    hover(e);
    if (!active.current) return;
    const v = view();
    if (!v) return;
    const [x, y] = at(e, v.rect, v.scale);
    if (erasing.current) {
      spur.current = eraseSpur(spur.current, x, y, eraserRadius);
    } else {
      grow(y);
      const stroke = spur.current[spur.current.length - 1]!;
      stroke.push(x, y, pressure(e));
    }
    redraw((n) => n + 1);
  }

  function onUp(e: React.PointerEvent): void {
    if (pan.current !== undefined) {
      pan.current = undefined;
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        /* der Finger ist längst weg */
      }
      return;
    }
    if (!active.current) return;
    active.current = false;
    const wasErasing = erasing.current;
    erasing.current = false;
    // Auch wenn das Loslassen den Radierer nicht mehr meldet (pointercancel): er ist jetzt aus.
    setPenEraser(false);
    if (wasErasing) haptic('pick');
    commit();
  }

  useEffect(() => {
    draw();
  });

  // Das Format ist die Spur, wo eine steht, sonst die Bauvorgabe; die Fläche paßt sich ihrer Breite an.
  useEffect(() => {
    const canvasEl = canvas.current;
    if (!canvasEl) return;
    format.current = ink === undefined ? { width: 0, height } : { width: ink.width, height: ink.height };
    fit();
    const observer = new ResizeObserver(() => fit());
    observer.observe(canvasEl);
    const onResize = (): void => fit();
    if (fill) window.addEventListener('resize', onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, inkWidth, ink?.height, fill]);

  return (
    <div className={`ink-pad${armed() ? ' erasing' : ''}`} ref={box}>
      <canvas
        ref={canvas}
        aria-label={label}
        style={{ touchAction: 'none', height }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={hideTip}
      />
      <span className="ink-tip" ref={tip} aria-hidden />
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

/**
 * Die scrollende Bauvorgabe, in der ein Element steht – der Fließtext, der allein scrollt. Von hier
 * aufwärts bis zur ersten, die `overflow` auf auto oder scroll hat.
 */
function scrollHost(el: HTMLElement | null): HTMLElement | null {
  let host = el;
  while (host !== null) {
    const overflow = getComputedStyle(host).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return host;
    host = host.parentElement;
  }
  return null;
}

/**
 * Der Raum, den eine füllende Fläche nach unten hat: der sichtbare Teil der Bauvorgabe von hier an,
 * abzüglich des Beschrifteten über ihr (2026-12-04). Nicht kleiner als 180 Punkte; ohne scrollende
 * Bauvorgabe 240.
 */
function roomToFill(canvasEl: HTMLCanvasElement): number {
  const host = scrollHost(canvasEl.parentElement);
  if (host === null) return 240;
  const hostRect = host.getBoundingClientRect();
  const padRect = canvasEl.getBoundingClientRect();
  const room = hostRect.bottom - Math.max(padRect.top, hostRect.top) - (parseFloat(getComputedStyle(host).paddingBottom) || 0);
  return Math.max(180, Math.round(room));
}

/**
 * Das Radierer-Ende des Stifts: nach Pointer Events Knopf 5, im Bitfeld `buttons` die 32. Die 16
 * gehört der Vor-Taste der Maus und radiert nicht.
 */
function isPenEraser(e: React.PointerEvent): boolean {
  return e.pointerType === 'pen' && ((e.buttons & 32) !== 0 || e.button === 5);
}

/** Druck 0,05 bis 1; Geräte ohne Druckmeldung schreiben mit halbem Druck. */
function pressure(e: React.PointerEvent): number {
  const p = e.pressure;
  return p > 0 && p <= 1 ? Math.max(0.05, Math.min(1, p)) : 0.5;
}
