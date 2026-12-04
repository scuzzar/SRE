import { useEffect, useState } from 'react';

/**
 * Stift-Betrieb (2026-12-03): gilt als erkannt, sobald irgendwo ein Zeigerkontakt mit
 * `pointerType: pen` stattfand; das Gerät merkt sich das. Ohne Stift-Erkennung bleibt
 * alles beim Tippweg.
 *
 * Der **Stift-Schalter** (2026-12-04) legt den Betrieb dauerhaft fest und geht der Erkennung vor:
 * aus, auch wenn ein Stift da ist, an, auch ohne Stift. Das Gerät merkt sich die Wahl.
 */
const key = 'sre-stift-gesehen';
const choiceKey = 'sre-stift-betrieb';

let seen = read(key) === '1' || forcedByUrl();
let choice: boolean | undefined = readChoice();
const listeners = new Set<() => void>();

function readChoice(): boolean | undefined {
  const stored = read(choiceKey);
  return stored === 'an' ? true : stored === 'aus' ? false : undefined;
}

function notifyAll(): void {
  for (const notify of listeners) notify();
}

function forcedByUrl(): boolean {
  // `?stift=1` schaltet den Stift-Betrieb an – zum Anschauen auf Geräten ohne Stift und für Tests.
  try {
    return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('stift') === '1';
  } catch {
    return false;
  }
}

function read(name: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(name);
  } catch {
    return null;
  }
}

if (typeof window !== 'undefined') {
  // Abhören, ohne irgendetwas zu verändern: das erste Stift-Ereignis genügt.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'pen' || seen) return;
      seen = true;
      try {
        localStorage.setItem(key, '1');
      } catch {
        /* gemerkt nur für diese Sitzung */
      }
      if (choice === undefined) notifyAll();
    },
    { capture: true },
  );
}

/** Ist auf diesem Gerät schon einmal ein Stift benutzt worden? */
export function penSeen(): boolean {
  return seen;
}

/** Gilt gerade der Stift-Betrieb: die Wahl am Stift-Schalter, sonst die Erkennung. */
export function penMode(): boolean {
  return choice ?? seen;
}

/** Der Stift-Schalter: legt den Betrieb dauerhaft fest, gleich ob ein Stift da ist. */
export function setPenMode(on: boolean): void {
  choice = on;
  try {
    localStorage.setItem(choiceKey, on ? 'an' : 'aus');
  } catch {
    /* gemerkt nur für diese Sitzung */
  }
  notifyAll();
}

/** Der Stift-Betrieb als Reaktor: Seiten, die ihn benutzen, zeichnen neu, sobald er wechselt. */
export function usePenMode(): boolean {
  const [, rerender] = useState(0);
  useEffect(() => {
    const notify = () => rerender((n) => n + 1);
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
    };
  }, []);
  return penMode();
}
