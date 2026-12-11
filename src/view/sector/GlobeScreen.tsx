import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { landformAt, type GlobeView, type LandingPick, type LogItem, type TripPlanView, type TripView, type WorldView } from '../../controller';
import { FARBTAFEL, mitDeckkraft } from '../farbtafel';
import { TripHint, TripPlanCard } from './TripPanels';
import { resultLine, roleText, writingLine } from '../format';
import { useGame } from '../game-context';
import { CloseIcon, FlagIcon, LocateIcon, PencilIcon, ShipIcon } from '../icons';
import { createGlobeRenderer, type GlobeRenderer } from './globe-gl';
import { hideLoading, showLoading } from '../loading';
import { cellAt, radiusOf, renderGlobe, screenOf, screenOfPoint, type Camera, type Viewport } from './globe-render';
import { LogList } from '../oracle/LogList';
import { NoteSheet } from '../oracle/NoteSheet';
import { CellNoteSheet } from './CellNoteSheet';
import { LeftGroups } from '../characters/LeftItems';
import { trayTop } from '../Tray';
import { Touchdown, TOUCHDOWN_MS } from './Touchdown';

const DEG = Math.PI / 180;
const LOADING = 'Welt wird aufgebaut …';
/** So lange wartet ein Tippen auf ein zweites (Doppeltippen zoomt statt zu wählen). */
const DOUBLE_TAP_MS = 260;

/** Der kürzere Weg um die Kugel für einen Unterschied der Länge (Bogenmaß). */
function shortest(delta: number): number {
  return ((((delta + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
}

/** Wie weit man hineinzoomen kann: etwa 10 Felder über die kürzere Seite. */
function maxZoom(globe: GlobeView): number {
  return Math.max(2, (5 * globe.grid.n) / (10 * Math.PI) / 0.46);
}

type Panel = 'places' | 'logs' | undefined;

/** Die zuletzt gespielte Landung (`GlobeView.touchdown`): Öffnet man den Globus später wieder, spielt sie nicht noch einmal. */
let playedTouchdown = 0;

/** Die Linien des Schiffssymbols (wie `ShipIcon`) für das Abzeichen auf dem Globus; erst beim ersten Zeichnen gebaut. */
const SHIP_HULL_D = 'M12 2.5c2.8 2.8 4.2 6.8 4.2 11.2L12 19l-4.2-5.3C7.8 9.3 9.2 5.3 12 2.5z';
const SHIP_WINGS_D = 'M8.1 10.7 4 14.2v3.3l4.3-2.4M15.9 10.7 20 14.2v3.3l-4.3-2.4';
let shipPaths: { hull: Path2D; wings: Path2D } | undefined;
function shipPath(): { hull: Path2D; wings: Path2D } {
  return (shipPaths ??= { hull: new Path2D(SHIP_HULL_D), wings: new Path2D(SHIP_WINGS_D) });
}

/**
 * Der Globus einer Welt wie eine Karten-App, die Grundkarte unter allem: Die Karte füllt ihre Fläche
 * (auf dem Smartphone liegt unten das Ziehblatt darüber). Oben eine Leiste mit Schließen (zum
 * Subsektor, ebenso ganz herausgezoomt), Name und UWP (klappt die Welt im Klartext auf, mit
 * Oberfläche, Aufenthalt, Reise und Notiz) und zwei aufklappbaren Listen (Orte: Städte, Vulkane,
 * Gruppe, NSC; Einträge: die Felder mit Logeinträgen). Ein angetipptes Feld zeigt `FieldCard` im
 * Ziehblatt bzw. in der Seitenspalte des Desktops. Wohin die Karte schaut und welche Liste offen ist, ist reine
 * Darstellung; welches Feld angetippt ist, hält der Controller.
 */
export function GlobeScreen({
  globe,
  world,
  card,
  logDays,
  trip,
  focus,
  pick,
}: {
  globe: GlobeView;
  world: WorldView | undefined;
  /** Die Weltkarte steht im Blatt (ein Tipp auf den Namen oben, wie im Subsektor; Owner, 21. November 2026). */
  card: boolean;
  logDays: readonly (string | undefined)[];
  trip: TripView | undefined;
  /** Ein angetippter Ortsverweis: zu diesem Feld fliegen und hineinzoomen (`n` wechselt je Verweis). */
  focus?: { readonly cell: number; readonly n: number } | undefined;
  /** Der auf dem Globus angewählte Landeplatz (2026-12-06): ringt ihn ein und steht oben in der Liste. */
  pick?: LandingPick | undefined;
}) {
  const game = useGame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const base = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<GlobeRenderer | null | undefined>(undefined);
  const building = useRef(false);
  const firstFrame = useRef(false);
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<Viewport>({ width: 390, height: 700 });
  const [camera, setCamera] = useState<Camera>(() => {
    const start = globe.partyCell ?? globe.cities.find((c) => c.cell !== undefined)?.cell;
    return start === undefined ? { lat: 15 * DEG, lon: 0, zoom: 1 } : { lat: globe.grid.lat[start]! * DEG, lon: globe.grid.lon[start]! * DEG, zoom: 1.4 };
  });
  const [moving, setMoving] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [panel, setPanel] = useState<Panel>(undefined);
  const [confirmReroll, setConfirmReroll] = useState(false);
  // Die Landeanimation am Bildschirmpunkt des Landeplatzes (siehe unten).
  const [touch, setTouch] = useState<{ x: number; y: number; label: string } | undefined>(undefined);
  const touchTimer = useRef(0);

  // Die Karte füllt den Platz.
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => setView({ width: Math.max(160, el.clientWidth), height: Math.max(160, el.clientHeight) });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Verliert der Browser den Grafikkontext (etwa bei einer Systemgeste oder knappem Speicher), zeichnet
  // sofort der Prozessor weiter; kommt der Kontext zurück, entsteht WebGL neu.
  const [glEpoch, setGlEpoch] = useState(0);
  useEffect(() => {
    const under = base.current;
    if (!under) return;
    const lost = (e: Event) => {
      e.preventDefault();
      renderer.current = null;
      setGlEpoch((n) => n + 1);
    };
    const restored = () => {
      renderer.current = undefined;
      setGlEpoch((n) => n + 1);
    };
    under.addEventListener('webglcontextlost', lost);
    under.addEventListener('webglcontextrestored', restored);
    return () => {
      under.removeEventListener('webglcontextlost', lost);
      under.removeEventListener('webglcontextrestored', restored);
    };
  }, []);

  // Zeichnen: die Kugel mit WebGL in voller Auflösung, auch beim Ziehen; darüber die Zeichen. Ohne
  // WebGL rechnet der Prozessor die Kugel, beim Bewegen dann in geringerer Auflösung.
  useEffect(() => {
    const el = canvas.current;
    const under = base.current;
    if (!el || !under) return;
    // Die Grafik entsteht in Schritten; solange zeigt der Ladebalken den Fortschritt.
    if (renderer.current === undefined && !building.current) {
      building.current = true;
      showLoading(LOADING, 0.4, 'globe');
      void createGlobeRenderer(under, globe, (done) => showLoading(LOADING, 0.4 + 0.6 * done, 'globe')).then((made) => {
        renderer.current = made ?? null;
        building.current = false;
        // Der Balken geht erst nach dem ersten echten Bild (siehe unten).
        firstFrame.current = true;
        setGlEpoch((n) => n + 1);
      });
    }
    if (building.current) return;
    const gl = renderer.current ?? null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = gl || !moving ? dpr : Math.min(1, dpr) * 0.55;
    const w = Math.round(view.width * scale);
    const h = Math.round(view.height * scale);
    if (el.width !== w) el.width = w;
    if (el.height !== h) el.height = h;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (gl) {
      if (under.width !== w) under.width = w;
      if (under.height !== h) under.height = h;
      gl.draw(globe, camera, { width: w, height: h }, showGrid, globe.picked?.cell);
    } else {
      const img = ctx.createImageData(w, h);
      renderGlobe(img, globe, camera, showGrid);
      ctx.putImageData(img, 0, 0);
    }
    drawMarkers(ctx, globe, camera, { width: w, height: h }, scale, !gl, touch !== undefined, pick);
    if (firstFrame.current) {
      firstFrame.current = false;
      gl?.finish();
      requestAnimationFrame(() => hideLoading('globe'));
    }
  }, [globe, camera, view, moving, showGrid, glEpoch, touch, pick]);

  // Drehen, Zoomen, Antippen.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: number; pinch?: number; zoom?: number; double?: boolean; startY?: number }>({ moved: 0 });
  const clampZoom = useCallback((z: number) => (Number.isFinite(z) ? Math.min(maxZoom(globe), Math.max(1, z)) : 1), [globe]);
  const zoomBy = useCallback((factor: number) => setCamera((c) => ({ ...c, zoom: clampZoom(c.zoom * factor) })), [clampZoom]);
  // Gesten und Mausrad zoomen nur innerhalb des Globus und halten an seinen Grenzen an; die Stufe wechseln
  // die Knöpfe der Zoomstufen (Owner, 7. Dezember 2026).
  // Die Knöpfe gleiten: Ziel merken und in wenigen Bildern hinzoomen, solange in grober Auflösung.
  const zoomTarget = useRef<number | undefined>(undefined);
  const zoomFrame = useRef(0);
  const glideZoom = (factor: number) => {
    const target = clampZoom((zoomTarget.current ?? camera.zoom) * factor);
    zoomTarget.current = target;
    cancelAnimationFrame(zoomFrame.current);
    setMoving(true);
    let zoom = camera.zoom;
    const step = () => {
      zoom += (target - zoom) * 0.35;
      const done = Math.abs(target - zoom) < 0.01 * target;
      if (done) zoom = target;
      setCamera((c) => ({ ...c, zoom }));
      if (done) {
        zoomTarget.current = undefined;
        setMoving(false);
      } else zoomFrame.current = requestAnimationFrame(step);
    };
    zoomFrame.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(zoomFrame.current), []);
  // Gesten wie in einer Karten-App: ziehen dreht, zwei Finger zoomen, Doppeltippen zoomt auf die
  // Stelle hinein, Doppeltippen und Ziehen zoomt einhändig (nach unten hinein, nach oben heraus).
  // Ein einfaches Tippen wählt das Feld erst, wenn kein zweites Tippen folgt.
  const lastTap = useRef<{ x: number; y: number; at: number } | undefined>(undefined);
  const pendingTap = useRef<number | undefined>(undefined);
  const cancelPendingTap = () => {
    if (pendingTap.current !== undefined) window.clearTimeout(pendingTap.current);
    pendingTap.current = undefined;
  };
  useEffect(() => cancelPendingTap, []);
  const pointAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  /** Zwei Finger: Kneifen beginnt beim jetzigen Abstand und Zoom (auch wenn ein dritter Finger gerade abhebt). */
  const startPinch = () => {
    const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
    gesture.current = { moved: 99, pinch: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom: camera.zoom };
  };
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Wer die Karte anfasst, beendet die Landeanimation (sie stünde sonst am falschen Fleck).
    if (touch) {
      window.clearTimeout(touchTimer.current);
      setTouch(undefined);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = { moved: 0 };
    if (pointers.current.size >= 2) {
      cancelPendingTap();
      lastTap.current = undefined;
      // Ab drei Fingern tut die Karte nichts (Systemgesten wie der Screenshot mit drei Fingern).
      if (pointers.current.size === 2) startPinch();
      else gesture.current = { moved: 99 };
      return;
    }
    const before = lastTap.current;
    if (before && e.timeStamp - before.at < DOUBLE_TAP_MS && Math.hypot(e.clientX - before.x, e.clientY - before.y) < 30) {
      // Zweites Tippen: das erste wählt kein Feld mehr.
      cancelPendingTap();
      lastTap.current = undefined;
      gesture.current = { moved: 0, double: true, startY: e.clientY, zoom: camera.zoom };
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const last = pointers.current.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size > 2) return;
    if (pointers.current.size === 2 && !gesture.current.pinch) startPinch();
    if (pointers.current.size === 2 && gesture.current.pinch) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      setMoving(true);
      // Sofort rechnen, nicht erst im Updater: Bis React ihn ausführt, kann die Geste schon zurückgesetzt sein.
      const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const wanted = (gesture.current.zoom ?? camera.zoom) * (distance / gesture.current.pinch);
      const zoom = clampZoom(wanted);
      // Am Anschlag neu ansetzen: Wer weiter spreizt und dann zurückkneift, zoomt sofort wieder heraus.
      if (zoom !== wanted) gesture.current = { ...gesture.current, pinch: distance, zoom };
      setCamera((c) => ({ ...c, zoom }));
      return;
    }
    gesture.current.moved += Math.abs(dx) + Math.abs(dy);
    if (gesture.current.moved < 6) return;
    setMoving(true);
    setPanel(undefined);
    if (gesture.current.double) {
      const start = gesture.current.zoom ?? camera.zoom;
      const travel = e.clientY - (gesture.current.startY ?? e.clientY);
      const wanted = start * Math.exp(travel / 160);
      const zoom = clampZoom(wanted);
      // Auch hier am Anschlag neu ansetzen, damit die Gegenrichtung sofort wirkt.
      if (zoom !== wanted) gesture.current = { ...gesture.current, zoom, startY: e.clientY };
      setCamera((c) => ({ ...c, zoom }));
      return;
    }
    const R = radiusOf(view, camera);
    setCamera((c) => ({ ...c, lon: c.lon - dx / R / Math.max(0.2, Math.cos(c.lat)), lat: Math.max(-85 * DEG, Math.min(85 * DEG, c.lat + dy / R)) }));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const tap = gesture.current.moved < 6 && pointers.current.size === 1;
    const double = gesture.current.double === true;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) setMoving(false);
    // Hebt ein Finger von mehreren ab, geht es mit den übrigen weiter, ohne Sprung und ohne Antippen.
    if (pointers.current.size === 2) startPinch();
    if (pointers.current.size === 1) gesture.current = { moved: 99 };
    if (!tap) return;
    setPanel(undefined);
    const point = pointAt(e);
    // Das Abzeichen des Highports (2026-11-28b) öffnet ihn wie die Liste *Orte*; wird dabei ein
    // Landeplatz gewählt, dockt man dort (2026-12-06).
    const station = double ? undefined : highportHit(globe, camera, view, 1, point.x, point.y);
    if (station !== undefined) {
      cancelPendingTap();
      if (globe.landing) game.pickLanding({ city: station });
      else game.pickOrbit(station);
      return;
    }
    // Ein Hafen-Abzeichen (A–H) wählt diese Stadt als Landeplatz aus (2026-12-06).
    const port = double ? undefined : portHit(globe, camera, view, 1, point.x, point.y);
    if (port !== undefined) {
      cancelPendingTap();
      game.pickLanding({ city: port });
      return;
    }
    const cell = cellAt(globe, camera, view, point.x, point.y);
    if (double) {
      // Doppeltippen: auf die Stelle zu drehen und eine Stufe hineinzoomen.
      if (cell !== undefined) {
        const lat = globe.grid.lat[cell]! * DEG;
        const lon = globe.grid.lon[cell]! * DEG;
        setCamera((c) => ({ lat: c.lat + (lat - c.lat) * 0.5, lon: c.lon + shortest(lon - c.lon) * 0.5, zoom: c.zoom }));
      }
      glideZoom(2);
      return;
    }
    lastTap.current = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    cancelPendingTap();
    pendingTap.current = window.setTimeout(() => {
      pendingTap.current = undefined;
      // Solange ein Landeplatz gewählt wird, tippt man auf der Kugel ihn an, statt ein Feld zu öffnen
      // (Seite Landeplatz, 2026-12-06); ein zweiter Tipp auf dasselbe Feld hebt die Wahl wieder auf.
      if (globe.landing) {
        // Gewählt ist das Feld selbst oder die Stadt darauf (ein Feld in einer Stadt gilt als ihre Stadt).
        const chosen = pick?.cell ?? globe.cities.find((c) => c.index === pick?.city)?.cell;
        game.pickLanding(cell === undefined || cell === chosen ? {} : { cell });
        return;
      }
      game.pickCell(cell === globe.picked?.cell ? undefined : cell);
    }, DOUBLE_TAP_MS);
  };
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  /** Wie im Navi: gleitet zur Gruppe zurück und zoomt so weit hinein, dass man die Umgebung sieht. */
  const flyFrame = useRef(0);
  const flyToParty = () => {
    const cell = globe.partyCell;
    if (cell === undefined) return;
    cancelAnimationFrame(flyFrame.current);
    const from = camera;
    const lat = globe.grid.lat[cell]! * DEG;
    const dLon = shortest(globe.grid.lon[cell]! * DEG - from.lon);
    const zoom = Math.max(from.zoom, clampZoom(3));
    const start = performance.now();
    setMoving(true);
    setPanel(undefined);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 450);
      const e = 1 - (1 - t) ** 3;
      setCamera({ lat: from.lat + (lat - from.lat) * e, lon: from.lon + dLon * e, zoom: from.zoom + (zoom - from.zoom) * e });
      if (t < 1) flyFrame.current = requestAnimationFrame(step);
      else setMoving(false);
    };
    flyFrame.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(flyFrame.current), []);

  // Ein angetipptes Feld, das hinter dem hochfahrenden Ziehblatt verschwände, dreht die Karte in die
  // Mitte (sie liegt immer über dem halben Blatt). Gemessen wird, wenn das Blatt seine Stufe hat.
  const seen = useRef({ camera, view });
  useEffect(() => {
    seen.current = { camera, view };
  });
  const pickedCell = globe.picked?.cell;
  useEffect(() => {
    if (pickedCell === undefined) return;
    const timer = window.setTimeout(() => {
      const el = stage.current;
      if (!el) return;
      const { camera: from, view: size } = seen.current;
      const at = screenOf(globe, from, size, pickedCell);
      const r = el.getBoundingClientRect();
      const bottom = trayTop(el);
      // Steht das Blatt ganz oben, ist vom Globus kaum etwas zu sehen; dann bleibt er, wie er ist.
      if (bottom - r.top < 160 || (at && r.top + at.y < bottom - 28)) return;
      cancelAnimationFrame(flyFrame.current);
      const lat = globe.grid.lat[pickedCell]! * DEG;
      const dLon = shortest(globe.grid.lon[pickedCell]! * DEG - from.lon);
      const start = performance.now();
      setMoving(true);
      const glide = (now: number) => {
        const t = Math.min(1, (now - start) / 380);
        const e = 1 - (1 - t) ** 3;
        setCamera((c) => ({ ...c, lat: from.lat + (lat - from.lat) * e, lon: from.lon + dLon * e }));
        if (t < 1) flyFrame.current = requestAnimationFrame(glide);
        else setMoving(false);
      };
      flyFrame.current = requestAnimationFrame(glide);
    }, 90);
    return () => window.clearTimeout(timer);
    // Nur ein neu angetipptes Feld zählt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedCell]);

  // Ein angetippter Ortsverweis (etwa ein Ort einer Mission): Die Karte fliegt zum Feld und zoomt hinein,
  // so dass es mitten im sichtbaren Teil über dem Blatt steht. Gemessen wird, wenn das Blatt seine Stufe hat.
  useEffect(() => {
    if (!focus) return;
    const cell = focus.cell;
    const timer = window.setTimeout(() => {
      const el = stage.current;
      if (!el) return;
      const { camera: from, view: size } = seen.current;
      const r = el.getBoundingClientRect();
      const bottom = Math.min(r.bottom, trayTop(el));
      const zoom = Math.max(from.zoom, clampZoom(3));
      // Wo das Feld stehen soll (Pixel im Canvas) und wie weit die Mitte der Kamera dafür darunter liegt.
      const target = Math.max(40, (bottom - r.top) / 2);
      const R = radiusOf(size, { ...from, zoom });
      const shift = Math.asin(Math.max(-0.9, Math.min(0.9, (size.height / 2 - target) / R)));
      const lat = globe.grid.lat[cell]! * DEG - shift;
      const dLon = shortest(globe.grid.lon[cell]! * DEG - from.lon);
      cancelAnimationFrame(flyFrame.current);
      const start = performance.now();
      setMoving(true);
      const glide = (now: number) => {
        const t = Math.min(1, (now - start) / 600);
        const e = 1 - (1 - t) ** 3;
        setCamera({ lat: from.lat + (lat - from.lat) * e, lon: from.lon + dLon * e, zoom: from.zoom + (zoom - from.zoom) * e });
        if (t < 1) flyFrame.current = requestAnimationFrame(glide);
        else setMoving(false);
      };
      flyFrame.current = requestAnimationFrame(glide);
    }, 320);
    return () => window.clearTimeout(timer);
    // Nur ein neuer Verweis zählt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.n, focus?.cell]);

  // Die Landeanimation (2026-11-21): Nach einer Landung fliegt die Karte zum Landeplatz und zoomt
  // hinein, so dass er über dem Blatt steht; dann sinkt das Schiff dort herab. Ohne Bewegung (reduzierte
  // Bewegung) springt die Karte nur hin.
  useEffect(() => {
    const n = globe.touchdown;
    const cell = globe.partyCell;
    if (n <= playedTouchdown || cell === undefined) return;
    const city = globe.cities.find((c) => c.cell === cell);
    const label = city ? `Gelandet in ${city.label}` : `Gelandet auf ${globe.name}`;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let cancelled = false;
    const begin = () => {
      if (cancelled) return;
      // Erst wenn die Kugel gebaut ist (der Ladebalken ist weg).
      if (renderer.current === undefined || building.current) {
        touchTimer.current = window.setTimeout(begin, 120);
        return;
      }
      const el = stage.current;
      if (!el) return;
      playedTouchdown = n;
      const { camera: from, view: size } = seen.current;
      const r = el.getBoundingClientRect();
      const bottom = Math.min(r.bottom, trayTop(el));
      const zoom = Math.max(from.zoom, clampZoom(3.2));
      const target = Math.max(80, (bottom - r.top) * 0.55);
      const R = radiusOf(size, { ...from, zoom });
      const shift = Math.asin(Math.max(-0.9, Math.min(0.9, (size.height / 2 - target) / R)));
      const to: Camera = { lat: globe.grid.lat[cell]! * DEG - shift, lon: from.lon + shortest(globe.grid.lon[cell]! * DEG - from.lon), zoom };
      if (reduced) {
        setCamera(to);
        return;
      }
      const land = () => {
        const at = screenOf(globe, to, size, cell);
        if (!at || cancelled) return;
        setTouch({ x: at.x, y: at.y, label });
        touchTimer.current = window.setTimeout(() => setTouch(undefined), TOUCHDOWN_MS);
      };
      cancelAnimationFrame(flyFrame.current);
      const start = performance.now();
      setMoving(true);
      const glide = (now: number) => {
        const t = Math.min(1, (now - start) / 900);
        const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        setCamera({ lat: from.lat + (to.lat - from.lat) * e, lon: from.lon + (to.lon - from.lon) * e, zoom: from.zoom + (to.zoom - from.zoom) * e });
        if (t < 1) flyFrame.current = requestAnimationFrame(glide);
        else {
          setMoving(false);
          land();
        }
      };
      flyFrame.current = requestAnimationFrame(glide);
    };
    touchTimer.current = window.setTimeout(begin, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(touchTimer.current);
    };
    // Nur eine neue Landung zählt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globe.touchdown]);

  /** Dreht die Karte zu einem Feld, zoomt etwas hinein und tippt es an. */
  const flyTo = (cell: number) => {
    setCamera((c) => ({ lat: globe.grid.lat[cell]! * DEG, lon: globe.grid.lon[cell]! * DEG, zoom: Math.max(c.zoom, clampZoom(3)) }));
    setPanel(undefined);
    game.pickCell(cell);
  };

  // Schiff und Gruppe getrennt auf dieser Welt: am Boden auf verschiedenen Feldern oder einer von beiden am Highport.
  const shipAway =
    (globe.shipCell !== undefined && globe.shipCell !== globe.partyCell) || (globe.shipOrbit !== undefined && globe.shipOrbit !== globe.partyOrbit);
  const toggle = (p: Panel) => {
    if (card) game.hideWorldCard();
    setPanel(panel === p ? undefined : p);
  };
  return (
    <div className="globe-full" role="region" aria-label={`Globus · ${globe.name}`}>
      <div className="globe-stage" ref={stage}>
        <canvas ref={base} className="globe-canvas globe-base" aria-hidden />
        <canvas
          ref={canvas}
          className="globe-canvas"
          role="img"
          aria-label={`Globus von ${globe.name}; ziehen zum Drehen, antippen für ein Feld`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        {touch && <Touchdown x={touch.x} y={touch.y} label={touch.label} />}
      </div>

      <div className="globe-top">
        <div className="globe-bar">
          <button type="button" className="globe-round" aria-label="Schließen" title="Zum Subsektor" onClick={() => game.closeWorld()}>
            <CloseIcon />
          </button>
          <button
            type="button"
            className={card ? 'globe-title on' : 'globe-title'}
            aria-expanded={card}
            aria-label={`${globe.name}, UWP ${world?.uwp ?? ''}: die Weltkarte`}
            onClick={() => {
              // Ein Tipp auf den Globus, der noch auf einen möglichen Doppeltipp wartet, gilt nicht mehr.
              cancelPendingTap();
              setPanel(undefined);
              game.showWorldCard();
            }}
          >
            <span className="globe-title-name">{globe.name}</span>
            {world && <span className="mono globe-title-uwp">{world.uwp} ▾</span>}
          </button>
          <button type="button" className={panel === 'places' ? 'globe-chip on' : 'globe-chip'} aria-expanded={panel === 'places'} onClick={() => toggle('places')}>
            Orte ▾
          </button>
          <button type="button" className={panel === 'logs' ? 'globe-chip on' : 'globe-chip'} aria-expanded={panel === 'logs'} onClick={() => toggle('logs')}>
            Einträge{globe.events.length > 0 ? ` ${globe.events.length}` : ''} ▾
          </button>
        </div>
        {trip && globe.partyHere && panel === undefined && <TripHint trip={trip} />}
        {panel === 'places' && (
          <div className="globe-panel" role="region" aria-label="Orte">
            {globe.partyCell !== undefined && (
              <button type="button" className="globe-row" onClick={() => flyTo(globe.partyCell!)}>
                <span className="globe-dot party">G</span> Die Gruppe
              </button>
            )}
            {globe.shipCell !== undefined && (
              <button type="button" className="globe-row" onClick={() => flyTo(globe.shipCell!)}>
                <span className="globe-dot ship">
                  <ShipIcon />
                </span>{' '}
                Das Schiff{globe.shipName ? ` · ${globe.shipName}` : ''}
              </button>
            )}
            {globe.npcs.filter((n) => n.cell !== undefined).map((n) => (
              <button key={n.id} type="button" className="globe-row" onClick={() => flyTo(n.cell!)}>
                <span className="globe-dot npc">N</span> {n.name}
              </button>
            ))}
            {globe.cities.map((c) =>
              c.cell === undefined ? (
                // Orbitalstädte lassen sich antippen wie ein Feld (Highport, 2026-11-28b).
                <button key={c.index} type="button" className={c.highport ? 'globe-row highport' : 'globe-row'} onClick={() => game.pickOrbit(c.index)}>
                  <span className="globe-dot orbit">{globe.partyOrbit === c.index ? 'G' : '○'}</span>
                  <span className="globe-row-text">
                    {c.label}
                    <small>{c.detail}</small>
                  </span>
                </button>
              ) : (
                <button key={c.index} type="button" className="globe-row" onClick={() => flyTo(c.cell!)}>
                  <span className={c.index === 0 ? 'globe-dot capital' : 'globe-dot city'}>●</span>
                  <span className="globe-row-text">
                    {c.label}
                    <small>{c.detail}</small>
                  </span>
                </button>
              ),
            )}
            {globe.named.map((n) => (
              // Benannte Felder (2026-11-29c), dezent wie auf dem Globus.
              <button key={`name-${n.cell}`} type="button" className="globe-row" onClick={() => flyTo(n.cell)}>
                <span className="globe-dot named">◦</span> <em>{n.label}</em>
              </button>
            ))}
            {globe.volcanoes.map((v, i) => (
              <button key={v.cell} type="button" className="globe-row" onClick={() => flyTo(v.cell)}>
                <span className="globe-dot volcano">▲</span> {v.label} {i + 1}
              </button>
            ))}
            <div className="globe-panel-foot">
              <label className="globe-check">
                <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} /> Hexgitter zeigen
              </label>
              <span className="globe-scale">1 Feld ≈ {globe.cellKm} km</span>
              {globe.rerollBlocker ? (
                <span className="combat-hint">{globe.rerollBlocker}</span>
              ) : confirmReroll ? (
                <span className="globe-actions">
                  <button
                    type="button"
                    className="ghost danger compact"
                    onClick={() => {
                      setConfirmReroll(false);
                      game.rerollMap();
                    }}
                  >
                    Ja, Karte neu würfeln
                  </button>
                  <button type="button" className="ghost compact" onClick={() => setConfirmReroll(false)}>
                    Abbrechen
                  </button>
                </span>
              ) : (
                <button type="button" className="ghost compact" onClick={() => setConfirmReroll(true)}>
                  Karte neu würfeln
                </button>
              )}
            </div>
          </div>
        )}
        {panel === 'logs' && (
          <div className="globe-panel" role="region" aria-label="Felder mit Einträgen">
            <label className="globe-check globe-trace">
              <input type="checkbox" checked={globe.trace} onChange={() => game.toggleTrace()} /> Wo ich war: Reisen zeigen
            </label>
            {globe.events.length === 0 && <p className="combat-hint">Auf dieser Welt ist noch nichts an einem Feld geschehen.</p>}
            {globe.events.map((e) => (
              <button key={e.cell} type="button" className="globe-row" onClick={() => flyTo(e.cell)}>
                <span className="globe-dot event">{e.count > 9 ? '9+' : e.count}</span>
                <span className="globe-row-text">
                  {e.label}
                  <small>
                    {e.count === 1 ? '1 Eintrag' : `${e.count} Einträge`}
                    {logDays[e.latest] ? ` · zuletzt ${logDays[e.latest]}` : ''}
                  </small>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="globe-zoom">
        {globe.partyCell !== undefined && (
          <button type="button" className="globe-round globe-locate" aria-label="Zur Gruppe" title="Zur Gruppe" onClick={flyToParty}>
            <LocateIcon />
          </button>
        )}
        {shipAway && (
          // Zum Schiff (QoL 2026-11-29): steht es nicht bei der Gruppe, fliegt die Karte hin, tippt sein Feld an und plant die Fahrt.
          <button type="button" className="globe-round globe-to-ship" aria-label="Zum Schiff" title={`Zum Schiff${globe.shipName ? ` · ${globe.shipName}` : ''}`} onClick={() => game.goToShip()}>
            <ShipIcon />
          </button>
        )}
      </div>

    </div>
  );
}

/**
 * Das angetippte Feld des Globus mit allem, was dort ist, und dem, was dort geschah. Es steht im
 * Ziehblatt bzw. in der Seitenspalte des Desktops an der Stelle des Bereichs; ✕ lässt das Feld los. Was man am
 * Feld tun kann (hinreisen, Gruppe setzen, NSC platzieren), steht darunter in der Aktionsleiste `FieldDock`.
 * Der Name beim Umbenennen ist reine Darstellung.
 */
export function FieldCard({
  globe,
  error,
  log,
  logDays,
  tripPlan,
}: {
  globe: GlobeView;
  error: string | undefined;
  log: readonly LogItem[];
  logDays: readonly (string | undefined)[];
  tripPlan: TripPlanView | undefined;
}) {
  const game = useGame();
  const [renaming, setRenaming] = useState<number | undefined>(undefined);
  // Ein Feld ohne Stadt benennen (2026-11-29c); was man tippt, ist reine Darstellung.
  const [naming, setNaming] = useState<number | undefined>(undefined);
  const [newName, setNewName] = useState('');
  // Details oder der Log dieses Felds (2026-11-29); welcher Reiter offen ist, ist reine Darstellung.
  const [part, setPart] = useState<'details' | 'log'>('details');
  // Ob der Kurzdialog der Notiz zum Feld offen ist (2026-12-09), reine Darstellung.
  const [noting, setNoting] = useState<number | undefined>(undefined);
  const picked = globe.picked;
  if (!picked) return null;
  // Was auf diesem Feld bzw. in seiner Stadt zurückgelassen ist, auch in einem Schiff, das hier steht (2026-12-10).
  const fieldLeft = globe.left.filter((g) => (picked.orbit ? g.cell === undefined && g.city === picked.city : g.cell === picked.cell));
  return (
    <section className={part === 'log' ? 'field-card field-log' : 'field-card scroll'} aria-label="Angetipptes Feld">
      <div className="globe-sheet-head" data-tray-peek>
          {picked.cities[0] && renaming === picked.cities[0].index ? (
          <form
            className="globe-rename"
            onSubmit={(e) => {
              e.preventDefault();
              game.renameCity(renaming, newName);
              setRenaming(undefined);
            }}
          >
            <input aria-label="Name der Stadt" value={newName} autoFocus onChange={(e) => setNewName(e.target.value)} />
            <button type="submit" className="primary compact" disabled={!newName.trim()}>
              OK
            </button>
          </form>
        ) : !picked.orbit && !picked.cities[0] && picked.cell !== undefined && naming === picked.cell ? (
          <form
            className="globe-rename"
            onSubmit={(e) => {
              e.preventDefault();
              game.renameCell(naming, newName);
              setNaming(undefined);
            }}
          >
            <input aria-label="Name des Felds" placeholder={picked.landform} value={newName} autoFocus onChange={(e) => setNewName(e.target.value)} />
            <button type="submit" className="primary compact">
              OK
            </button>
          </form>
        ) : (
          <h3>
            {picked.cities[0]?.name ?? picked.name ?? picked.landform}
            {!picked.orbit && !picked.cities[0] && picked.cell !== undefined && (
              <button
                type="button"
                className="icon-button globe-pencil"
                aria-label="Feld benennen"
                title="Feld benennen; leer nimmt den Namen weg"
                onClick={() => {
                  setNaming(picked.cell);
                  setNewName(picked.name ?? '');
                }}
              >
                <PencilIcon />
              </button>
            )}
            {picked.cities[0] && (
              <button
                type="button"
                className="icon-button globe-pencil"
                aria-label="Stadt umbenennen"
                onClick={() => {
                  setRenaming(picked.cities[0]!.index);
                  setNewName(picked.cities[0]!.name);
                }}
              >
                <PencilIcon />
              </button>
            )}
          </h3>
        )}
        <button type="button" className="icon-button" aria-label="Feld schließen" onClick={() => game.pickCell(undefined)}>
          <CloseIcon />
        </button>
      </div>
      <p className="globe-sheet-sub">{picked.orbit ? `${picked.landform} · ${picked.position}` : `${picked.landform} · ${picked.position} · ${picked.temperature}`}</p>
      {picked.fromParty && <p className="globe-sheet-sub globe-distance">{picked.fromParty}</p>}
      <div className="shop-tabs" role="tablist" aria-label="Ansichten des Felds">
        <button type="button" role="tab" aria-selected={part === 'details'} onClick={() => setPart('details')}>
          Details
        </button>
        <button type="button" role="tab" aria-selected={part === 'log'} onClick={() => setPart('log')}>
          Log{picked.happened.length > 0 ? ` (${picked.happened.length})` : ''}
        </button>
      </div>
      {part === 'log' ? (
        <FieldLog log={log} logDays={logDays} only={picked.happened} />
      ) : (
      <>
      <ul className="globe-facts">
        {picked.cities.map((c, i) => (
          <li key={c.index}>{i === 0 ? c.detail : `${c.name}: ${c.detail}`}</li>
        ))}
        {picked.towns > 0 && <li>Kleinstadt</li>}
        {picked.volcano && <li>{picked.volcano}</li>}
        {picked.river && <li>Fluss</li>}
        {picked.road && <li>Straße</li>}
        {(picked.orbit ? globe.partyOrbit === picked.city : globe.partyCell === picked.cell) && <li>Die Gruppe ist hier</li>}
        {picked.orbit ? globe.shipOrbit === picked.city && <li>Das Schiff ist hier angedockt</li> : globe.shipCell === picked.cell && <li>Das Schiff steht hier</li>}
        {picked.npcs.map((n) => (
          <li key={n.id}>
            <button type="button" className="link-button" aria-label={`NSC ${n.name} (${roleText[n.role]}) öffnen`} onClick={() => game.editCharacter(n.id)}>
              {n.name}
            </button>{' '}
            · NSC, {roleText[n.role]}
          </li>
        ))}
      </ul>
      {fieldLeft.length > 0 && (
        <div className="field-left">
          <h4 className="section-title">Zurückgelassen</h4>
          <LeftGroups groups={fieldLeft} />
        </div>
      )}
      {picked.missions.length > 0 && (
        <div className="field-missions">
          <h4 className="section-title">Missionen hier ({picked.missions.length})</h4>
          <ul className="here-missions">
            {picked.missions.map((m) => (
              <li key={m.id}>
                <button type="button" aria-label={`Mission ${m.title} öffnen`} onClick={() => game.editMission(m.id)}>
                  <FlagIcon />
                  <span>
                    {m.title}
                    {m.labels.length > 0 && <small>{m.labels.join(' · ')}</small>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* Die Notiz zum Feld (2026-12-09): auch fern der Gruppe; eine Orbitalstadt hat kein Feld. */}
      {!picked.orbit && picked.cell !== undefined && (
        <div className="field-note">
          {picked.note !== undefined && <p className="field-note-text">{picked.note}</p>}
          <button type="button" className="ghost compact" onClick={() => setNoting(picked.cell)}>
            <PencilIcon /> {picked.note === undefined ? 'Notiz' : 'Notiz bearbeiten'}
          </button>
        </div>
      )}
      {noting !== undefined && noting === picked.cell && (
        <CellNoteSheet cell={noting} place={picked.cities[0]?.name ?? picked.name ?? `${picked.landform} · ${picked.position}`} note={picked.note} onClose={() => setNoting(undefined)} />
      )}
      {tripPlan && <TripPlanCard plan={tripPlan} />}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      </>
      )}
    </section>
  );
}

/**
 * Der Unterreiter Log eines Felds (2026-11-29, Owner: „das genau unser Log ist, aber gefiltert auf dieses
 * Feld“): derselbe Log mit Zusammenfassungen, Deuten und Löschen, nur mit den Einträgen dieses Orts.
 */
function FieldLog({ log, logDays, only }: { readonly log: readonly LogItem[]; readonly logDays: readonly (string | undefined)[]; readonly only: readonly number[] }) {
  const [sheet, setSheet] = useState<{ readonly reading?: number; readonly edit?: number } | undefined>(undefined);
  const reading = sheet?.reading === undefined ? undefined : log[sheet.reading];
  const edited = sheet?.edit === undefined ? undefined : log[sheet.edit];
  const interpret = useCallback((index: number) => setSheet({ reading: index }), []);
  const edit = useCallback((index: number) => setSheet({ edit: index }), []);
  return (
    <>
      <LogList log={log} days={logDays} onInterpret={interpret} onEdit={edit} only={only} empty="Hier ist noch nichts geschehen." />
      {sheet && (
        <NoteSheet
          target={sheet.reading !== undefined && reading ? { index: sheet.reading, ...resultLine(reading) } : undefined}
          edit={sheet.edit !== undefined && edited?.kind === 'note' ? { index: sheet.edit, text: writingLine(edited.head) } : undefined}
          onClose={() => setSheet(undefined)}
        />
      )}
    </>
  );
}

/**
 * Zeichen auf dem Globus: Kleinstädte außerhalb des besiedelten Gebiets, Städte, Vulkane, Ereignisse, NSC, die Gruppe, das angetippte
 * Feld als Ring (nur ohne WebGL). Flüsse und Straßen zeichnet die Grafikkarte (globe-gl.ts), ohne WebGL stehen sie in der Textur.
 */
/** Wo das Abzeichen des Highports neben seinem Feld sitzt, in Punkten (über dem Feld). */
const HIGHPORT_OFFSET = [0, -16] as const;
/** Wo das Abzeichen eines Hafens (A–H) neben seinem Feld sitzt, in Punkten; wie der Highport. */
const PORT_OFFSET = HIGHPORT_OFFSET;

/** Trifft ein Tipp das Abzeichen des Highports? Dann die Nummer seiner Stadt. */
function highportHit(globe: GlobeView, camera: Camera, view: Viewport, scale: number, x: number, y: number): number | undefined {
  if (!globe.highport) return undefined;
  const p = screenOf(globe, camera, view, globe.highport.cell);
  if (!p) return undefined;
  const bx = p.x + HIGHPORT_OFFSET[0] * scale;
  const by = p.y + HIGHPORT_OFFSET[1] * scale;
  return Math.hypot(x - bx, y - by) <= 14 * scale ? globe.highport.city : undefined;
}

/**
 * Trifft ein Tipp das Abzeichen eines Hafens (A–H, Seite Landeplatz 2026-12-06)? Dann die Nummer
 * seiner Stadt. Nur solange ein Landeplatz gewählt wird, hängen diese Abzeichen an der Kugel.
 */
function portHit(globe: GlobeView, camera: Camera, view: Viewport, scale: number, x: number, y: number): number | undefined {
  if (!globe.landing) return undefined;
  for (const c of globe.cities) {
    if (c.port === undefined || c.cell === undefined) continue;
    const p = screenOf(globe, camera, view, c.cell);
    if (!p) continue;
    const bx = p.x + PORT_OFFSET[0] * scale;
    const by = p.y + PORT_OFFSET[1] * scale;
    if (Math.hypot(x - bx, y - by) <= 14 * scale) return c.index;
  }
  return undefined;
}

function drawMarkers(ctx: CanvasRenderingContext2D, globe: GlobeView, camera: Camera, view: Viewport, scale: number, ring: boolean, landing = false, pick?: LandingPick): void {
  const at = (cell: number) => screenOf(globe, camera, view, cell);
  // Kleinstädte außerhalb des besiedelten Gebiets: ein kleines helles Haus, sobald man etwas
  // hineinzoomt. Im besiedelten Gebiet zeigt schon die Farbe, dass dort Menschen leben.
  if (camera.zoom >= 2.2) {
    const s = (camera.zoom >= 3 ? 3.2 : 2.4) * scale;
    for (const [cell] of globe.map.towns ?? []) {
      if (landformAt(globe.map, cell) === 'settled' || globe.cities.some((c) => c.cell === cell)) continue;
      const p = at(cell);
      if (!p) continue;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y + s);
      ctx.lineTo(p.x - s, p.y - s * 0.2);
      ctx.lineTo(p.x, p.y - s * 1.3);
      ctx.lineTo(p.x + s, p.y - s * 0.2);
      ctx.lineTo(p.x + s, p.y + s);
      ctx.closePath();
      ctx.fillStyle = mitDeckkraft(FARBTAFEL.weltKleinstadt, 0.95);
      ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltKonturWeich, 0.8);
      ctx.lineWidth = scale;
      ctx.fill();
      ctx.stroke();
    }
  }
  const badge = (cell: number, dx: number, dy: number, fill: string, text: string) => {
    const p = at(cell);
    if (!p) return;
    const r = 7 * scale;
    const x = p.x + dx * scale;
    const y = p.y + dy * scale;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltKontur, 0.9);
    ctx.lineWidth = scale;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = FARBTAFEL.ink;
    ctx.font = `bold ${Math.round(9 * scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5 * scale);
  };
  for (const v of globe.volcanoes) {
    const p = at(v.cell);
    if (!p) continue;
    const s = 5 * scale;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s);
    ctx.lineTo(p.x + s, p.y + s * 0.8);
    ctx.lineTo(p.x - s, p.y + s * 0.8);
    ctx.closePath();
    ctx.fillStyle = mitDeckkraft(FARBTAFEL.weltVulkan, 0.95);
    ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltKonturGlut, 0.8);
    ctx.lineWidth = scale;
    ctx.fill();
    ctx.stroke();
  }
  for (const c of globe.cities) {
    if (c.cell === undefined) continue;
    const p = at(c.cell);
    if (!p) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (c.rank === 'primary' ? 4 : 2.6) * scale, 0, Math.PI * 2);
    ctx.fillStyle = c.index === 0 ? FARBTAFEL.weltHauptwelt : mitDeckkraft(FARBTAFEL.weltStadt, 0.95);
    ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltKonturWeich, 0.85);
    ctx.lineWidth = scale;
    ctx.fill();
    ctx.stroke();
  }
  // Namen wie auf einer Karte: ab etwas Zoom die Hauptstädte, weiter hinein alle Städte.
  if (camera.zoom >= 1.8) {
    ctx.font = `600 ${Math.round(11 * scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const c of globe.cities) {
      if (c.cell === undefined || (c.rank !== 'primary' && camera.zoom < 3)) continue;
      const p = at(c.cell);
      if (!p) continue;
      const x = p.x + 13 * scale;
      ctx.lineWidth = 3 * scale;
      ctx.strokeStyle = mitDeckkraft(FARBTAFEL.shadowSolid, 0.75);
      ctx.strokeText(c.label, x, p.y);
      ctx.fillStyle = mitDeckkraft(FARBTAFEL.weltStadttext, 0.98);
      ctx.fillText(c.label, x, p.y);
    }
  }
  // Feldnamen (2026-11-29c): wie Städtenamen, aber dezenter – ein kleiner Ring statt des Punkts,
  // kursiv, kleiner und blasser, und erst ab dem Zoom, bei dem auch die Nebenstädte ihre Namen zeigen.
  if (camera.zoom >= 3 && globe.named.length > 0) {
    ctx.font = `italic 500 ${Math.round(10 * scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const n of globe.named) {
      const p = at(n.cell);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2 * scale, 0, Math.PI * 2);
      ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltStadttext, 0.7);
      ctx.lineWidth = 1.2 * scale;
      ctx.stroke();
      const x = p.x + 7 * scale;
      ctx.lineWidth = 2.5 * scale;
      ctx.strokeStyle = mitDeckkraft(FARBTAFEL.shadowSolid, 0.55);
      ctx.strokeText(n.label, x, p.y);
      ctx.fillStyle = mitDeckkraft(FARBTAFEL.weltStadttext, 0.72);
      ctx.fillText(n.label, x, p.y);
    }
  }
  // Die Route: am Boden eine durchgezogene Linie von Feld zu Feld, ein Flug gestrichelt und gerade.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const leg of globe.route) {
    ctx.setLineDash(leg.flight ? [6 * scale, 5 * scale] : []);
    ctx.strokeStyle = leg.flight ? mitDeckkraft(FARBTAFEL.onFill, 0.95) : mitDeckkraft(FARBTAFEL.weltGruppe, 0.95);
    ctx.lineWidth = 2.5 * scale;
    const steps = leg.flight ? flightPath(globe, camera, view, leg.cells[0]!, leg.cells.at(-1)!) : leg.cells.map((c) => at(c));
    ctx.beginPath();
    let drawing = false;
    for (const p of steps) {
      if (!p) {
        drawing = false;
        continue;
      }
      if (drawing) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
      drawing = true;
    }
    ctx.stroke();
  }
  // Wo ich war: die gereisten Strecken, orange und gepunktet, je als Großkreis von Tag zu Tag.
  ctx.setLineDash([2 * scale, 4 * scale]);
  ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltEreignis, 0.95);
  ctx.lineWidth = 2.5 * scale;
  for (const [a, b] of globe.traceSegments) {
    ctx.beginPath();
    let drawing = false;
    for (const p of flightPath(globe, camera, view, a, b)) {
      if (!p) {
        drawing = false;
        continue;
      }
      if (drawing) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
      drawing = true;
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const v of globe.vehicles) badge(v.cell, 8, 8, mitDeckkraft(FARBTAFEL.weltFahrzeug, 0.95), v.count > 1 ? String(v.count) : 'F');
  // Zurückgelassene Gegenstände (2026-12-10): „K“ wie Kiste, unten links, mit Anzahl der Stücke.
  for (const k of globe.crates) badge(k.cell, -8, 8, mitDeckkraft(FARBTAFEL.weltFahrzeug, 0.95), k.count > 9 ? '9+' : k.count > 1 ? String(k.count) : 'K');
  for (const e of globe.events) badge(e.cell, 8, -8, mitDeckkraft(FARBTAFEL.weltEreignis, 0.95), e.count > 9 ? '9+' : String(e.count));
  const npcCells = new Map<number, number>();
  for (const n of globe.npcs) if (n.cell !== undefined) npcCells.set(n.cell, (npcCells.get(n.cell) ?? 0) + 1);
  for (const [cell, count] of npcCells) badge(cell, -8, -8, mitDeckkraft(FARBTAFEL.weltNsc, 0.95), count > 1 ? String(count) : 'N');
  if (globe.partyCell !== undefined) badge(globe.partyCell, 0, 10, FARBTAFEL.weltGruppe, 'G');
  // Die Häfen (Seite Landeplatz, 2026-12-06): wie der Highport ein helles Abzeichen, nur mit seinem
  // Hafenbuchstaben A–H; sie stehen nur, solange ein Landeplatz gewählt wird.
  if (globe.landing) {
    const [dx, dy] = PORT_OFFSET;
    for (const c of globe.cities) {
      if (c.port === undefined || c.cell === undefined) continue;
      badge(c.cell, dx, dy, FARBTAFEL.weltHighport, c.port);
    }
    // Der Name steht immer dabei (Owner, 6. Dezember 2026): Wer wählt, soll nicht raten müssen,
    // welcher Buchstabe welcher Hafen ist. Er steht am Abzeichen, nicht am Ort selbst, damit er
    // nicht mit dem Städtenamen kollidiert.
    ctx.font = `600 ${Math.round(10 * scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const c of globe.cities) {
      if (c.port === undefined || c.cell === undefined) continue;
      const p = at(c.cell);
      if (!p) continue;
      const x = p.x + (dx + 9) * scale;
      const y = p.y + dy * scale;
      ctx.lineWidth = 3 * scale;
      ctx.strokeStyle = mitDeckkraft(FARBTAFEL.shadowSolid, 0.8);
      ctx.strokeText(c.label, x, y);
      ctx.fillStyle = mitDeckkraft(FARBTAFEL.weltStadttext, 0.98);
      ctx.fillText(c.label, x, y);
    }
  }
  // Der Highport (2026-11-28b): ein Abzeichen „H“ über dem Feld am Äquator, über dem er steht; ist
  // die Gruppe dort, daneben „G“. Ein Tipp darauf öffnet ihn (siehe `highportHit`).
  if (globe.highport) {
    const [dx, dy] = HIGHPORT_OFFSET;
    badge(globe.highport.cell, dx, dy, FARBTAFEL.weltHighport, 'H');
    if (globe.partyOrbit === globe.highport.city) badge(globe.highport.cell, dx + 15, dy, FARBTAFEL.weltGruppe, 'G');
  }
  // Der auf dem Globus angewählte Landeplatz (2026-12-06, wie im Entwurf `docs/mock/landeplatz-globus.html`):
  // ein fetter Ring um das Abzeichen des Hafens bzw. des Highports, beim freien Feld um das Feld.
  if (pick !== undefined) {
    const station = globe.highport !== undefined && pick.city === globe.highport.city;
    const cell = pick.cell ?? (station ? globe.highport!.cell : globe.cities.find((c) => c.index === pick.city)?.cell);
    const p = cell === undefined ? undefined : at(cell);
    if (p) {
      const [dx, dy] = pick.cell !== undefined ? [0, 0] : station ? HIGHPORT_OFFSET : PORT_OFFSET;
      ctx.beginPath();
      ctx.arc(p.x + dx * scale, p.y + dy * scale, 11 * scale, 0, Math.PI * 2);
      ctx.strokeStyle = mitDeckkraft(FARBTAFEL.accentText, 0.95);
      ctx.lineWidth = 3 * scale;
      ctx.stroke();
    }
  }
  // Das Schiff der Gruppe, wo es steht (2026-11-21).
  // Das Schiff der Gruppe: ein gelbes Abzeichen mit dem Keil des Schiffs, etwas größer als die
  // anderen. Während der Landeanimation steht dort das landende Schiff statt des Zeichens.
  if (globe.shipCell !== undefined && !landing) {
    const p = at(globe.shipCell);
    if (p) {
      const x = p.x + 12 * scale;
      const y = p.y - 4 * scale;
      const r = 9.5 * scale;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = FARBTAFEL.weltSchiff;
      ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltKontur, 0.95);
      ctx.lineWidth = 1.5 * scale;
      ctx.fill();
      ctx.stroke();
      // Dasselbe Schiff wie im Knopf „Raumkarte“ und in der Liste der Orte (ShipIcon, 24er Raster).
      ctx.save();
      ctx.translate(x - 6.6 * scale, y - 6.6 * scale);
      ctx.scale(0.55 * scale, 0.55 * scale);
      ctx.strokeStyle = FARBTAFEL.weltKonturGold;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(shipPath().hull);
      ctx.stroke(shipPath().wings);
      ctx.restore();
    }
  }
  // Die Zweigstelle des Psionic Institute: ein kleines blaues Ψ am Feld (2026-12-10b).
  if (globe.psiBranch !== undefined) {
    const p = at(globe.psiBranch);
    if (p) {
      ctx.font = `700 ${Math.round(15 * scale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3 * scale;
      ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltKontur, 0.9);
      ctx.strokeText('Ψ', p.x + 9 * scale, p.y - 9 * scale);
      ctx.fillStyle = FARBTAFEL.psi;
      ctx.fillText('Ψ', p.x + 9 * scale, p.y - 9 * scale);
    }
  }
  // Offene Missionen: eine rote Fahne am Feld (2026-11-18).
  for (const cell of globe.missionCells) {
    const p = at(cell);
    if (!p) continue;
    const x = p.x - 2 * scale;
    const y = p.y - 2 * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 18 * scale);
    ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltKontur, 0.9);
    ctx.lineWidth = 3.5 * scale;
    ctx.stroke();
    ctx.strokeStyle = FARBTAFEL.accentText;
    ctx.lineWidth = 1.8 * scale;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 18 * scale);
    ctx.lineTo(x + 11 * scale, y - 18 * scale);
    ctx.lineTo(x + 8 * scale, y - 14 * scale);
    ctx.lineTo(x + 11 * scale, y - 10 * scale);
    ctx.lineTo(x, y - 10 * scale);
    ctx.closePath();
    ctx.fillStyle = FARBTAFEL.accentText;
    ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltKontur, 0.9);
    ctx.lineWidth = scale;
    ctx.fill();
    ctx.stroke();
  }
  // Ohne WebGL ein Ring um das angetippte Feld; mit WebGL rahmt die Grafikkarte das Feld ein.
  const picked = globe.picked?.cell;
  if (ring && picked !== undefined) {
    const p = at(picked);
    if (p) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10 * scale, 0, Math.PI * 2);
      ctx.strokeStyle = mitDeckkraft(FARBTAFEL.onFill, 0.95);
      ctx.lineWidth = 2.5 * scale;
      ctx.stroke();
    }
  }
}

/** Ein Flug als Großkreis zwischen zwei Feldern, in Punkten auf dem Bildschirm; verdeckte Stücke fehlen. */
function flightPath(globe: GlobeView, camera: Camera, view: Viewport, a: number, b: number): readonly ({ x: number; y: number } | undefined)[] {
  const p = globe.grid.xyz;
  const [ax, ay, az, bx, by, bz] = [p[a * 3]!, p[a * 3 + 1]!, p[a * 3 + 2]!, p[b * 3]!, p[b * 3 + 1]!, p[b * 3 + 2]!];
  const angle = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz)));
  const steps = Math.max(2, Math.ceil(angle / 0.03));
  const points: ({ x: number; y: number } | undefined)[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = Math.sin(angle);
    const [u, v] = s < 1e-6 ? [1 - t, t] : [Math.sin((1 - t) * angle) / s, Math.sin(t * angle) / s];
    points.push(screenOfPoint(camera, view, u * ax + v * bx, u * ay + v * by, u * az + v * bz));
  }
  return points;
}
