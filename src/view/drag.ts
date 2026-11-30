import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { haptic } from './haptics';

/** Mit der Maus beginnt das Ziehen nach so viel Weg. */
const MOUSE_SLOP = 4;
/** Mit dem Finger: so weit darf er beim Halten wackeln; wischt er weiter, scrollt er. */
const TOUCH_SLOP = 8;
/** So lange hält der Finger, bis er greift (wie im Gepäck, GUI-Handbuch *Gesten*: kurz halten, dann ziehen). */
export const PICK_MS = 250;
/** So nah an der Kante der Liste rollt sie beim Ziehen mit (2026-11-30). */
const EDGE_PX = 36;
/** Höchstens so viele Pixel je Bild rollt sie dann. */
const EDGE_SPEED = 14;
/** Erst wenn der Finger so lange am Rand verweilt, rollt sie: Ziele nahe am Rand bleiben treffbar. */
const EDGE_DWELL_MS = 300;

/** Die nächste Fläche über `el`, die senkrecht scrollt. */
function scrollerOf(el: HTMLElement): HTMLElement | undefined {
  for (let at = el.parentElement; at !== null; at = at.parentElement) {
    const y = getComputedStyle(at).overflowY;
    if ((y === 'auto' || y === 'scroll') && at.scrollHeight > at.clientHeight) return at;
  }
  return undefined;
}

/**
 * Ob gerade etwas gegriffen ist (2026-11-30): Das Ziehblatt zieht dann nicht mit, auch wenn der
 * Finger im Inhalt nach unten wandert. Gesetzt von `useDrag` und vom Gepäck.
 */
export const dragActive = { current: false };

/**
 * Ziehen mit Finger oder Maus für Listen und Ablagen (2026-11-22d, seit 2026-11-30 wie das Gepäck).
 *
 * Eine Karte bekommt `drag.props(payload)`; ein Ziel, das etwas annehmen kann, bekommt
 * `drag.target(id)` und meldet über `blocker`, warum es das Payload gerade nicht nimmt. Mit der Maus
 * wird die Karte ab 4 px Weg gezogen; mit dem Finger erst, wenn er sie kurz hält (250 ms, mit
 * Vibration) – wischt er vorher, scrollt die Liste. Solange gezogen wird, scrollt nichts und das
 * Ziehblatt bleibt stehen; nur wenn der Finger kurz an der Ober- oder Unterkante der Liste verweilt,
 * rollt sie mit, damit man auch Ziele erreicht, die gerade nicht zu sehen sind. `drag.dragging` sagt, was wo gezogen wird und über welchem Ziel.
 * Loslassen über einem Ziel ruft `onDrop`, ein Tippen ruft `onTap` – beides hier, damit kein
 * zusätzliches `onClick` nötig ist.
 */
export function useDrag<P>(options: {
  /** Was beim Loslassen über einem Ziel geschehen soll. */
  readonly onDrop: (payload: P, target: string) => void;
  /** Warum ein Ziel das Payload nicht annimmt; `undefined` heißt: es nimmt es. */
  readonly blocker?: (payload: P, target: string) => string | undefined;
}): {
  readonly props: (payload: P, onTap?: () => void) => { onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void; onContextMenu: (e: ReactMouseEvent<HTMLElement>) => void };
  readonly target: (id: string) => { 'data-drag-target': string };
  readonly dragging: { readonly payload: P; readonly x: number; readonly y: number; readonly over: string | undefined; readonly refused: boolean } | undefined;
} {
  const [dragging, setDragging] = useState<{ payload: P; x: number; y: number; over: string | undefined; refused: boolean } | undefined>(undefined);
  // Was beim Ziehen gilt, wechselt mit jeder Ansicht; gemerkt wird es erst nach dem Zeichnen.
  const block = useRef(options.blocker);
  const fall = useRef(options.onDrop);
  useEffect(() => {
    block.current = options.blocker;
    fall.current = options.onDrop;
  });
  const cleanup = useRef<() => void>(() => undefined);
  useEffect(() => () => cleanup.current(), []);

  const unter = (x: number, y: number): string | undefined => {
    const el = document.elementFromPoint(x, y);
    return el?.closest('[data-drag-target]')?.getAttribute('data-drag-target') ?? undefined;
  };

  return {
    dragging,
    target: (id: string) => ({ 'data-drag-target': id }),
    props: (payload: P, onTap?: () => void) => ({
      // Langes Halten öffnet sonst das Kontextmenü des Browsers.
      onContextMenu: (e) => {
        if (e.nativeEvent instanceof PointerEvent ? e.nativeEvent.pointerType !== 'mouse' : true) e.preventDefault();
      },
      onPointerDown: (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (e.target instanceof HTMLElement && e.target.closest('button') !== null) return;
        cleanup.current();
        const touch = e.pointerType !== 'mouse';
        const start = { x: e.clientX, y: e.clientY };
        let active = false;
        let moved = false;
        const scroller = scrollerOf(e.currentTarget);
        let last = start;
        let frame: number | undefined;
        let edgeSince: number | undefined;
        // Am Rand der Liste rollt sie mit, solange der Finger dort steht.
        const roll = () => {
          frame = undefined;
          if (!active || scroller === undefined) return;
          const box = scroller.getBoundingClientRect();
          const below = last.y - (box.bottom - EDGE_PX);
          const above = box.top + EDGE_PX - last.y;
          const step = below > 0 ? Math.min(EDGE_SPEED, Math.ceil(below / 4)) : above > 0 ? -Math.min(EDGE_SPEED, Math.ceil(above / 4)) : 0;
          if (step === 0) {
            edgeSince = undefined;
            return;
          }
          const t = performance.now();
          edgeSince ??= t;
          if (t - edgeSince < EDGE_DWELL_MS) {
            frame = requestAnimationFrame(roll);
            return;
          }
          const before = scroller.scrollTop;
          scroller.scrollTop += step;
          if (scroller.scrollTop === before) return;
          // `show` merkt sich den Ort und plant das nächste Bild.
          show(last.x, last.y);
        };
        const show = (x: number, y: number) => {
          last = { x, y };
          const over = unter(x, y);
          const refused = over !== undefined && block.current?.(payload, over) !== undefined;
          setDragging({ payload, x, y, over, refused });
          if (frame === undefined && active) frame = requestAnimationFrame(roll);
        };
        const begin = (x: number, y: number) => {
          active = true;
          dragActive.current = true;
          if (touch) haptic('pick');
          show(x, y);
        };
        const timer = touch ? window.setTimeout(() => begin(start.x, start.y), PICK_MS) : undefined;
        const move = (ev: PointerEvent) => {
          if (!active) {
            if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) <= (touch ? TOUCH_SLOP : MOUSE_SLOP)) return;
            moved = true;
            // Der Finger wischt, bevor er gehalten hat: Das ist Scrollen, kein Ziehen.
            if (touch) return stop();
            begin(ev.clientX, ev.clientY);
          }
          show(ev.clientX, ev.clientY);
        };
        // Solange gezogen wird, scrollt der Finger die Seite nicht.
        const noScroll = (ev: TouchEvent) => {
          if (active && ev.cancelable) ev.preventDefault();
        };
        const up = (ev: PointerEvent) => {
          const was = active;
          stop();
          if (was) {
            const over = unter(ev.clientX, ev.clientY);
            if (over !== undefined && block.current?.(payload, over) === undefined) {
              if (touch) haptic('pick');
              fall.current(payload, over);
            }
          } else if (!moved && onTap !== undefined && !(ev.target instanceof HTMLElement && ev.target.closest('button') !== null)) {
            onTap();
          }
        };
        const stop = () => {
          window.clearTimeout(timer);
          if (frame !== undefined) cancelAnimationFrame(frame);
          frame = undefined;
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', cancel);
          window.removeEventListener('touchmove', noScroll);
          cleanup.current = () => undefined;
          dragActive.current = false;
          setDragging(undefined);
        };
        const cancel = () => stop();
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
        window.addEventListener('touchmove', noScroll, { passive: false });
        cleanup.current = stop;
      },
    }),
  };
}
