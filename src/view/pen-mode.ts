import { useEffect, useState } from 'react';

/**
 * Stift-Betrieb (2026-12-03): gilt als erkannt, sobald irgendwo ein Zeigerkontakt mit
 * `pointerType: pen` stattfand; das Gerät merkt sich das. Ohne Stift-Erkennung bleibt
 * alles beim Tippweg.
 */
const key = 'sre-stift-gesehen';

let seen = read() || forcedByUrl();
const listeners = new Set<() => void>();

function forcedByUrl(): boolean {
  // `?stift=1` schaltet den Stift-Betrieb an – zum Anschauen auf Geräten ohne Stift und für Tests.
  try {
    return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('stift') === '1';
  } catch {
    return false;
  }
}

function read(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(key) === '1';
  } catch {
    return false;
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
      for (const notify of listeners) notify();
    },
    { capture: true },
  );
}

/** Ist auf diesem Gerät schon einmal ein Stift benutzt worden? */
export function penSeen(): boolean {
  return seen;
}

/** Der Stift-Betrieb als Reaktor: Seiten, die ihn benutzen, zeichnen neu, sobald ein Stift auftritt. */
export function usePenMode(): boolean {
  const [, rerender] = useState(0);
  useEffect(() => {
    const notify = () => rerender((n) => n + 1);
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
    };
  }, []);
  return seen;
}
