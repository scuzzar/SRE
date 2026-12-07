import { useEffect, useLayoutEffect, useRef, useState, type ReactElement, type SVGProps } from 'react';
import type { SpaceView, SystemMapBody, SystemMapView, WorldLook } from '../../controller';
import { useGame } from '../game-context';
import { SpaceLayer, type LayerCamera, type ShotEffect, type SpaceLayerHandle } from '../space/SpaceLayer';
import { WorldIcon } from './WorldIcon';
import { worldImageUrl, worldRadiusShare } from './world-icon';

// Die Systemkarte (GUI-Handbuch *Zoomstufen und Systemkarte*, 2026-12-07): ein Sternsystem als SVG, damit
// jede Welt ein Knopf mit Namen ist. Seit 2026-12-07d überall linear in km (Owner: „wie im alten Elite 3,
// nur in 2D“): ganz herausgezoomt das ganze System, stufenlos hinein bis an eine Welt; nur Symbole und
// Schrift behalten ihre Mindestgröße. Ein Systemflug steht als Ebene darüber (`SpaceLayer`), im selben
// Maßstab; eine eigene Raumkarte gibt es nicht mehr.

/** Höhe der Leiste oben (Titel, Maßstab), die die Karte freilässt. */
const TOP = 74;
/** So nah geht es höchstens heran: px je km (80 px ≈ 400 km). */
const MAX_SCALE = 0.2;
/** So lange fährt die Karte zu einem Ziel, in ms. */
const FLY_MS = 450;
/** Ab diesem Halbmesser in px zeichnet SVG einen Kreis nicht mehr ganz, sondern nur das Stück im Bild. */
const HUGE = 20_000;

interface Camera {
  /** Mitte des Bildes in km vom Hauptstern (y nach oben). */
  x: number;
  y: number;
  /** px je km. */
  s: number;
}

type Point = { readonly x: number; readonly y: number };

/**
 * Die Rangfolge der Namen, wenn sie sich überdecken: gewählt, Gruppe, Hauptwelt, bewohnte Welt, Gasriese, Welt, Mond.
 * Bis zur bewohnten Welt (Rang 3) stehen die Namen immer da (Owner 2026-12-07: bewohnte Welten immer sichtbar).
 */
function rank(body: SystemMapBody, map: SystemMapView): number {
  if (body.id === map.selected) return 0;
  if (body.id === map.party) return 1;
  if (body.main) return 2;
  if (body.populated) return 3;
  if (body.moonOf !== undefined) return 6;
  return body.kind === 'giant' ? 4 : 5;
}

/** Rang, bis zu dem ein Name immer steht, auch wo er sich mit anderem überdeckt. */
const ALWAYS = 3;

/** Welcher Anteil des Symbols die Kugel ist (wie im Weltsymbol). */
function shareOf(look: WorldLook): number {
  return look.kind === 'giant' ? 0.9 : look.kind === 'small' ? 0.24 : worldRadiusShare(look.size);
}

const nf = new Intl.NumberFormat('de-DE', { maximumSignificantDigits: 2 });

/** Ein Abstand in Worten: „210 Mio. km“, „58.000 km“. */
function kmText(km: number): string {
  return km >= 1_000_000 ? `${nf.format(km / 1_000_000)} Mio. km` : `${nf.format(km)} km`;
}

/**
 * Ein Kreis um `c` (Bildschirm) mit Halbmesser `r` px. Liegt er ganz außerhalb des Bildes, keiner; ist er
 * riesig (hineingezoomt), nur das Stück im Bild als Linie, damit der Browser nicht an Millionen px rechnet.
 */
function ringShape(key: string, className: string, c: Point, r: number, w: number, h: number, props: SVGProps<SVGCircleElement> = {}): ReactElement | undefined {
  if (!(r > 0.5)) return undefined;
  const sw = Number(props.strokeWidth ?? 1);
  const diag = Math.hypot(w, h);
  const mid = { x: w / 2, y: h / 2 };
  const d = Math.hypot(mid.x - c.x, mid.y - c.y);
  if (r - d > diag + sw / 2 || d - r > diag + sw / 2) return undefined;
  if (r < HUGE) return <circle key={key} className={className} cx={c.x} cy={c.y} r={r} {...props} />;
  const a = Math.atan2(mid.y - c.y, mid.x - c.x);
  const span = Math.min(Math.PI, (2 * diag + sw) / r);
  const points: string[] = [];
  for (let k = 0; k <= 48; k++) {
    const t = a - span + (2 * span * k) / 48;
    points.push(`${c.x + r * Math.cos(t)},${c.y + r * Math.sin(t)}`);
  }
  return <polyline key={key} className={className} points={points.join(' ')} fill="none" strokeWidth={props.strokeWidth} opacity={props.opacity} />;
}

export function SystemScreen({ map, space, shot }: { map: SystemMapView; space?: SpaceView | undefined; shot?: ShotEffect | undefined }) {
  const game = useGame();
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0, tray: 0 });
  const [camera, setCamera] = useState<Camera | undefined>(undefined);
  /** Die Liste *Orte* oben (wie auf dem Globus): alle Welten des Systems nach Bahnen. */
  const [places, setPlaces] = useState(false);
  const drag = useRef<{ kind: 'pan'; x: number; y: number; cx: number; cy: number; moved: boolean } | { kind: 'thrust'; x: number; y: number; moved: boolean; body: SystemMapBody | undefined } | undefined>(undefined);
  // Die gezeichneten Welten mit Ort und Halbmesser auf dem Bildschirm, für einen Tipp im Zielkreis (2026-12-07g).
  const placedRef = useRef<readonly { body: SystemMapBody; at: Point; r: number }[]>([]);
  // Wo die Namen der Welten stehen: Auch ein Tipp auf den Namen öffnet die Welt (2026-12-07h).
  const nameBoxes = useRef<ReadonlyMap<string, { x0: number; y0: number; x1: number; y1: number }>>(new Map());
  const pinch = useRef<{ d: number; s: number; p: Point } | undefined>(undefined);
  const pointers = useRef(new Map<number, Point>());
  const swallow = useRef(false);
  const layer = useRef<SpaceLayerHandle>(null);
  const flying = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    // Das Ziehblatt deckt unten einen Teil ab: Das System steht über ihm (gemessen, wenn die Karte aufgeht).
    const tray = parseFloat(getComputedStyle(el).getPropertyValue('--tray-h')) || 0;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight, tray: Math.min(tray, 0.55 * el.clientHeight) });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { w, h } = size;
  /** Die freie Höhe zwischen Leiste und Ziehblatt. */
  const free = Math.max(80, h - TOP - size.tray);
  const short = Math.max(1, Math.min(w, free));
  const midY = TOP + free / 2;
  /** Ganz herausgezoomt: das ganze System mit Rand im Bild. */
  const fit = Math.min(MAX_SCALE, Math.max(1e-12, Math.min(w - 24, free - 12) / (2 * map.extent * 1.04)));
  const bodies = map.bodies;
  const flight = space?.flight ? space : undefined;
  const flightWorld = flight ? bodies.find((b) => b.id === flight.world.id) : undefined;

  /** Die Kamera im erlaubten Bereich; ganz heraus steht der Stern in der Mitte. */
  const clamp = (c: Camera): Camera => {
    const s = Math.min(MAX_SCALE, Math.max(fit, c.s));
    return s <= fit * 1.0001 ? { x: 0, y: 0, s: fit } : { x: c.x, y: c.y, s };
  };

  /** Der Systemflug im Bild: die Welt und alle Einheiten mit Rand (wie früher die Raumkarte beim Öffnen). */
  const flightCamera = (): Camera | undefined => {
    if (!flight || !flightWorld) return undefined;
    const units = flight.flight?.units ?? [];
    // Der Zielkreis der Gruppe soll ganz hinein; in der schnellen Raumrunde ist er 100-mal so groß (2026-12-07e).
    const own = units[flight.flight?.party ?? -1];
    // In einer Begegnung (2026-12-07g): Schiff, Zielkreis und fremde Schiffe ins Bild, ohne die Welt; sonst
    // wäre der Zielkreis der Runde zu 1.000 s oft so klein, dass er ausgeblendet ist.
    const foes = units.filter((u) => u.foe && !u.wreck && !u.crashed);
    if (own !== undefined && !own.crashed && foes.length > 0) {
      const xs = [own.position.x, own.coast.x - own.reach, own.coast.x + own.reach, ...foes.map((u) => u.position.x)];
      const ys = [own.position.y, own.coast.y - own.reach, own.coast.y + own.reach, ...foes.map((u) => u.position.y)];
      const span = Math.max((Math.max(...xs) - Math.min(...xs)) / (w - 24), (Math.max(...ys) - Math.min(...ys)) / (free - 12), 1e-12);
      return clamp({ x: flightWorld.at.x + (Math.max(...xs) + Math.min(...xs)) / 2, y: flightWorld.at.y + (Math.max(...ys) + Math.min(...ys)) / 2, s: 1 / (span * 1.15) });
    }
    const aim = own === undefined || own.crashed ? 0 : 1.05 * (Math.hypot(own.coast.x, own.coast.y) + own.reach);
    const reach = Math.max(4 * (flight.world.radius ?? 5000), ...units.map((u) => 1.3 * Math.hypot(u.position.x, u.position.y)), aim, 30_000);
    return clamp({ x: flightWorld.at.x, y: flightWorld.at.y, s: Math.min(w - 24, free - 12) / (2 * reach) });
  };

  /** Eine Welt im Bild, so nah, dass ihre Monde getrennt liegen. */
  const bodyCamera = (body: SystemMapBody): Camera => {
    const host = body.moonOf === undefined ? body : (bodies.find((b) => b.id === body.moonOf) ?? body);
    const moonKm = Math.max(0, ...bodies.filter((b) => b.moonOf === host.id).map((b) => b.localOrbit ?? b.band?.outer ?? 0));
    const span = moonKm > 0 ? moonKm : (host.radius ?? 3000) * 60;
    return clamp({ x: body.at.x, y: body.at.y, s: (0.6 * short) / (2 * span) });
  };

  // Wo die Kamera beginnt: das ganze System, im Systemflug der Flug.
  // Ist ein Wert keine Zahl (etwa ein Flug aus einem alten Spielstand), zeigt sie das ganze System statt Schwarz.
  const finite = (c: Camera | undefined): c is Camera => c !== undefined && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.s) && c.s > 0;
  if (camera === undefined && w > 0) {
    const start = flightCamera();
    setCamera(finite(start) ? start : { x: 0, y: 0, s: fit });
  }
  const cam = finite(camera) ? camera : { x: 0, y: 0, s: fit };
  const s = cam.s;
  const toScreen = (p: Point): Point => ({ x: w / 2 + (p.x - cam.x) * s, y: midY - (p.y - cam.y) * s });

  // Die Kamera und die Maße des letzten Bildes, für die Gesten sofort greifbar: Mehrere Fingerbewegungen
  // zwischen zwei Bildern rechnen so immer vom wirklichen Stand aus, nicht von einem veralteten.
  const camRef = useRef<Camera>(cam);
  const geo = useRef({ w, midY, fit });
  // Wo die Welt des Flugs auf dem Bildschirm steht, für die Ebene des Systemflugs.
  const origin = flightWorld ? toScreen(flightWorld.at) : undefined;
  const layerCam = useRef<LayerCamera>({ ox: origin?.x ?? 0, oy: origin?.y ?? 0, scale: s });
  useLayoutEffect(() => {
    camRef.current = cam;
    geo.current = { w, midY, fit };
    layerCam.current = { ox: origin?.x ?? 0, oy: origin?.y ?? 0, scale: s };
  });
  const place = (next: Camera) => {
    camRef.current = next;
    setCamera(next);
  };
  const stopFlying = () => {
    if (flying.current !== undefined) cancelAnimationFrame(flying.current);
    flying.current = undefined;
  };
  /** Fährt die Karte zu `target`: kurz animiert, mit reduzierter Bewegung springt sie. Der Zoom läuft logarithmisch, der Ort so, dass das Ziel nicht aus dem Bild rutscht. */
  const flyTo = (target: Camera) => {
    stopFlying();
    const from = camRef.current;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || (from.x === target.x && from.y === target.y && from.s === target.s)) return place(target);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / FLY_MS);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const sNow = Math.exp(Math.log(from.s) + (Math.log(target.s) - Math.log(from.s)) * e);
      const u = Math.abs(target.s - from.s) / Math.max(from.s, target.s) < 1e-6 ? e : (1 / from.s - 1 / sNow) / (1 / from.s - 1 / target.s);
      place({ x: from.x + (target.x - from.x) * u, y: from.y + (target.y - from.y) * u, s: sNow });
      flying.current = t < 1 ? requestAnimationFrame(step) : undefined;
    };
    flying.current = requestAnimationFrame(step);
  };
  useEffect(() => stopFlying, []);

  // Beginnt ein Systemflug oder taucht ein fremdes Schiff auf, fährt die Karte so, dass alles im Bild ist.
  const flightOn = flight?.flight !== undefined;
  const foes = flight?.flight?.units.filter((u) => u.foe).length ?? 0;
  const seenFlight = useRef({ on: flightOn, foes });
  const flyRef = useRef(flyTo);
  const flightCamRef = useRef(flightCamera);
  useLayoutEffect(() => {
    flyRef.current = flyTo;
    flightCamRef.current = flightCamera;
  });
  useEffect(() => {
    const before = seenFlight.current;
    seenFlight.current = { on: flightOn, foes };
    if (w === 0 || !flightOn || (before.on && foes <= before.foes)) return;
    const target = flightCamRef.current();
    if (target) flyRef.current(target);
  }, [flightOn, foes, w]);

  // Nach jeder Raumrunde (und wenn sich der Zielkreis ändert) muss er ganz im Bild sein (2026-12-07f): Ragt er
  // hinaus, fährt die Karte so, dass Schiff und Zielkreis hineinpassen; hineingezoomt wird dabei nie.
  const round = flight?.flight?.round;
  const party = flight?.flight?.party;
  const seenRound = useRef<string | undefined>(undefined);
  useEffect(() => {
    const own = flight?.flight?.units[party ?? -1];
    const key = round === undefined ? undefined : `${round}/${party}`;
    const before = seenRound.current;
    seenRound.current = key;
    // Beim Beginn des Flugs fährt die Karte schon auf den ganzen Flug (oben).
    if (before === undefined || key === before) return;
    if (w === 0 || !flightWorld || !own || own.crashed || own.foe) return;
    const c = camRef.current;
    const { x: ox, y: oy } = flightWorld.at;
    const box = {
      x0: ox + Math.min(own.position.x, own.coast.x - own.reach),
      x1: ox + Math.max(own.position.x, own.coast.x + own.reach),
      y0: oy + Math.min(own.position.y, own.coast.y - own.reach),
      y1: oy + Math.max(own.position.y, own.coast.y + own.reach),
    };
    const pad = 12;
    const inside = (cam: Camera) =>
      w / 2 + (box.x0 - cam.x) * cam.s >= pad && w / 2 + (box.x1 - cam.x) * cam.s <= w - pad && midY - (box.y1 - cam.y) * cam.s >= TOP + pad && midY - (box.y0 - cam.y) * cam.s <= TOP + free - pad;
    if (inside(c)) return;
    const span = Math.max((box.x1 - box.x0) / (w - 2 * pad), (box.y1 - box.y0) / (free - 2 * pad), 1e-12);
    flyRef.current(clamp({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2, s: Math.min(c.s, 1 / (span * 1.1)) }));
    // Nur bei neuer Runde oder anderer Einheit der Gruppe, nicht bei jeder Bewegung der Karte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, party, w]);

  /** Der Punkt der Karte (km) unter einem Punkt des Bildschirms. */
  const mapPoint = (c: Camera, p: Point): Point => ({ x: c.x + (p.x - geo.current.w / 2) / c.s, y: c.y - (p.y - geo.current.midY) / c.s });
  /** Die Kamera mit `ns` px je km, bei der der Kartenpunkt `m` unter dem Bildschirmpunkt `p` liegt. */
  const cameraAt = (ns: number, m: Point, p: Point): Camera => clamp({ x: m.x - (p.x - geo.current.w / 2) / ns, y: m.y + (p.y - geo.current.midY) / ns, s: ns });

  /** Zoomt um `factor` mit festem Punkt unter `anchor` (Bildschirm). */
  const zoomAt = (factor: number, anchor: Point) => {
    stopFlying();
    const from = camRef.current;
    place(cameraAt(from.s * factor, mapPoint(from, anchor), anchor));
  };

  /** Der Ort eines Zeigers auf der Bühne (auch über einem Symbol). */
  const local = (e: { clientX: number; clientY: number }): Point => {
    const rect = stage.current?.getBoundingClientRect();
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) };
  };
  /** Fängt einen Zeiger; ist er schon losgelassen, wirft der Browser, dann eben nicht. */
  const capture = (id: number) => {
    try {
      stage.current?.setPointerCapture(id);
    } catch {
      // Der Zeiger ist schon weg.
    }
  };
  /** Zwei Finger: Abstand, Maßstab und der Kartenpunkt unter ihrer Mitte zu Beginn; der Punkt bleibt unter der Mitte. */
  const startPinch = () => {
    const [a, b] = [...pointers.current.values()];
    const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
    pinch.current = { d: Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y)), s: camRef.current.s, p: mapPoint(camRef.current, mid) };
    drag.current = undefined;
    swallow.current = true;
  };
  const onPointerDown = (e: React.PointerEvent) => {
    stopFlying();
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 1) {
      swallow.current = false;
      // Im Systemflug gehört ein Finger im Zielkreis dem Schub (2026-12-07d), sonst verschiebt er die Karte.
      // Liegt eine Welt unter ihm und bleibt es ein Tipp ohne Zug, öffnet sie stattdessen ihre Weltkarte (2026-12-07g).
      if (layer.current?.down(p)) {
        drag.current = { kind: 'thrust', x: p.x, y: p.y, moved: false, body: bodyAt(p) };
        swallow.current = true;
        capture(e.pointerId);
      } else drag.current = { kind: 'pan', x: p.x, y: p.y, cx: camRef.current.x, cy: camRef.current.y, moved: false };
    } else if (pointers.current.size === 2) {
      // Zwei Finger zoomen, auch im Zielkreis (2026-12-07g): Der angefangene Schub fällt, der alte bleibt.
      if (drag.current?.kind === 'thrust') layer.current?.cancel();
      // Beide Finger fangen, damit die Geste nicht abreißt, wenn einer über den Rand oder ein Symbol gleitet.
      for (const id of pointers.current.keys()) capture(id);
      startPinch();
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    const d = drag.current;
    if (d?.kind === 'thrust') {
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) >= 6) d.moved = true;
      layer.current?.move(p);
    } else if (d && pointers.current.size === 1) {
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 6) return;
      // Erst ein Zug fängt den Zeiger; ein Tipp bleibt ein Klick auf die Welt darunter.
      if (!d.moved) capture(e.pointerId);
      d.moved = true;
      swallow.current = true;
      const c = camRef.current;
      place(clamp({ x: d.cx - (p.x - d.x) / c.s, y: d.cy + (p.y - d.y) / c.s, s: c.s }));
    } else if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      place(cameraAt((pinch.current.s * Math.hypot(a!.x - b!.x, a!.y - b!.y)) / pinch.current.d, pinch.current.p, mid));
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d?.kind === 'thrust' && pointers.current.size === 1) {
      if (!d.moved && d.body) {
        layer.current?.cancel();
        openInFlight(d.body);
      } else layer.current?.up();
    }
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = undefined;
    // Bleibt ein Finger liegen, verschiebt er von hier aus weiter.
    const rest = [...pointers.current.values()][0];
    drag.current = rest && pointers.current.size === 1 ? { kind: 'pan', x: rest.x, y: rest.y, cx: camRef.current.x, cy: camRef.current.y, moved: true } : undefined;
  };

  // Das Mausrad zoomt um den Zeiger; React hängt `onWheel` passiv an, darum hier von Hand.
  const zoomRef = useRef(zoomAt);
  useLayoutEffect(() => {
    zoomRef.current = zoomAt;
  });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      // Touchpads schicken viele kleine Schritte, Mausräder wenige große: beides gleich weich.
      zoomRef.current(Math.exp(-Math.max(-300, Math.min(300, e.deltaY)) * 0.0015), { x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  /** Die Welt unter einem Punkt des Bildschirms; Monde zuerst, wie sie gezeichnet sind (zuletzt, also oben). */
  const bodyAt = (p: Point): SystemMapBody | undefined =>
    [...placedRef.current].reverse().find((q) => {
      if (Math.hypot(p.x - q.at.x, p.y - q.at.y) <= (q.body.moonOf !== undefined ? Math.max(8, q.r + 3) : Math.max(14, q.r + 4))) return true;
      const box = nameBoxes.current.get(q.body.id);
      return box !== undefined && p.x >= box.x0 - 4 && p.x <= box.x1 + 4 && p.y >= box.y0 - 4 && p.y <= box.y1 + 4;
    })?.body;

  /** Im Flug öffnet jede Welt ihre Weltkarte über dem Flug, an den Welten um den Flug mit „Landen“ (2026-12-07g). */
  const openInFlight = (body: SystemMapBody) => game.showFlightWorld(body.id);

  /** Aus der Liste *Orte*: zur Welt fahren und ihre Weltkarte öffnen. */
  const pick = (body: SystemMapBody) => {
    flyTo(bodyCamera(body));
    setPlaces(false);
    if (!flight) game.openWorld(body.id);
    else openInFlight(body);
  };

  /** ⌖: im Systemflug zum Schiff (steht die Karte schon dort, der ganze Flug), sonst zur Gruppe bzw. zum Schiff. */
  const locate = () => {
    const unit = flight?.flight?.units[flight.flight.party];
    if (flight && flightWorld && unit) {
      const whole = flightCamera()!;
      const target = { x: flightWorld.at.x + unit.position.x, y: flightWorld.at.y + unit.position.y, s: Math.max(camRef.current.s, whole.s) };
      const there = Math.hypot((target.x - camRef.current.x) * camRef.current.s, (target.y - camRef.current.y) * camRef.current.s) < 2;
      return flyTo(there ? whole : clamp(target));
    }
    const at = bodies.find((b) => b.id === (map.party ?? map.ship));
    if (at) flyTo(bodyCamera(at));
  };

  const open = (body: SystemMapBody) => {
    // Solange ein Systemflug läuft, gehört das Blatt ihm (2026-12-07d); eine Welt öffnet ihre Weltkarte
    // darüber, an den Welten um den Flug mit „Landen“ (2026-12-07e, 2026-12-07g).
    if (swallow.current) return;
    if (flight) return openInFlight(body);
    game.openWorld(body.id);
  };

  // --- Zeichnen --------------------------------------------------------------------------------
  const center = toScreen({ x: 0, y: 0 });
  const layers: ReactElement[] = [];
  const add = (el: ReactElement | undefined) => {
    if (el) layers.push(el);
  };

  if (map.habitable) {
    const r = ((map.habitable.inner + map.habitable.outer) / 2) * s;
    add(ringShape('hab', 'system-habitable', center, r, w, h, { strokeWidth: Math.max(1, (map.habitable.outer - map.habitable.inner) * s) }));
  }
  map.orbits.forEach((o, i) => {
    const belt = bodies.some((b) => b.kind === 'belt' && b.moonOf === undefined && Math.abs(Math.hypot(b.at.x, b.at.y) - o.km) < 0.02 * o.km);
    const r = o.km * s;
    add(ringShape(`o${o.orbit}`, o.empty ? 'system-orbit-line empty' : belt ? 'system-orbit-line belt' : 'system-orbit-line', center, r, w, h));
    // Die Bahnnummer, wo die Bahnen weit genug auseinander liegen.
    const gap = (o.km - (map.orbits[i - 1]?.km ?? 0)) * s;
    const x = center.x + r * Math.cos(-2.2) + 3;
    const y = center.y - r * Math.sin(-2.2);
    if (gap > 28 && x > 0 && x < w && y > TOP && y < h) {
      layers.push(
        <text key={`n${o.orbit}`} className="system-orbit-no" x={x} y={y}>
          {Number.isInteger(o.orbit) ? o.orbit : o.orbit.toFixed(1)}
        </text>,
      );
    }
  });

  // Die Sterne: der Hauptstern in der Mitte mit Typ, nahe Begleiter daneben, mit Bahn auf ihr, ferne als Pfeil am Rand.
  map.stars.forEach((star, i) => {
    const cls = `system-star star-${star.type.toLowerCase()}`;
    if (star.place === 'primary') {
      layers.push(<circle key={`s${i}`} className={cls} cx={center.x} cy={center.y} r={7} />);
      layers.push(<text key={`st${i}`} className="system-star-name" x={center.x} y={center.y + 20} textAnchor="middle">{star.name}</text>);
    } else if (star.place === 'close') {
      layers.push(<circle key={`s${i}`} className={cls} cx={center.x + 12 + 6 * i} cy={center.y - 8} r={4.5} />);
    } else if (star.place === 'orbit' && star.at) {
      const p = toScreen(star.at);
      layers.push(<circle key={`s${i}`} className={cls} cx={p.x} cy={p.y} r={4.5} />);
      layers.push(<text key={`st${i}`} className="system-label-code" x={p.x + 8} y={p.y + 4}>{star.name}</text>);
    } else if (star.place === 'far' && star.direction !== undefined) {
      const dx = Math.cos(star.direction);
      const dy = -Math.sin(star.direction);
      const t = Math.min((w / 2 - 22) / Math.max(1e-6, Math.abs(dx)), (free / 2 - 22) / Math.max(1e-6, Math.abs(dy)));
      const x = w / 2 + dx * t;
      const y = midY + dy * t;
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      layers.push(
        <g key={`s${i}`} className="system-far" transform={`translate(${x} ${y})`}>
          <path className={cls} d="M8 0 L-6 -6 L-3 0 L-6 6 Z" transform={`rotate(${deg})`} />
          <text x={dx > 0 ? -10 : 10} y={dy > 0 ? -10 : 16} textAnchor={dx > 0 ? 'end' : 'start'}>
            {star.name} · {nf.format(star.au ?? 0)} AU
          </text>
        </g>,
      );
    }
  });

  // Mondbahnen, Ringe und Sprunggrenzen um jede Welt.
  for (const body of bodies) {
    const host = toScreen(body.around ?? body.at);
    if (body.localOrbit !== undefined && body.localOrbit * s > 6) add(ringShape(`mo${body.id}`, 'system-moon-orbit', host, body.localOrbit * s, w, h));
    if (body.band && body.band.outer * s > 3) {
      add(ringShape(`ring${body.id}`, 'system-ring', host, ((body.band.inner + body.band.outer) / 2) * s, w, h, { strokeWidth: Math.max(1, (body.band.outer - body.band.inner) * s) }));
    }
    // Die Sprunggrenzen (10 und 100 Durchmesser) der Welten um den Stern; ein Mond liegt in denen seiner Welt.
    if (body.moonOf === undefined) {
      body.limits.forEach((km, k) => {
        const r = km * s;
        if (r < 25) return;
        add(ringShape(`lim${body.id}-${k}`, 'system-limit', host, r, w, h));
        const ly = host.y - r - 6;
        if (ly > TOP && ly < h && host.x > -40 && host.x < w) {
          layers.push(
            <text key={`limt${body.id}-${k}`} className="system-limit-text" x={host.x + 6} y={ly}>
              {k === 0 ? '10 D' : '100 D'}
            </text>,
          );
        }
      });
    }
  }

  // Der Weg einer Reise im System, gestrichelt in Gelb, gerade.
  if (map.route) {
    const a = toScreen(map.route.start);
    const b = toScreen(map.route.end);
    layers.push(<line key="route" className="system-route" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />);
  }

  // Die Welten: Weltsymbol in echter Größe, mindestens 4 px (Gasriesen 6 px, Monde 2,5 px) Halbmesser.
  const placed: { body: SystemMapBody; at: Point; r: number }[] = [];
  for (const body of bodies) {
    if (body.kind === 'ring') continue;
    const at = toScreen(body.at);
    const min = body.kind === 'giant' ? 6 : body.moonOf !== undefined ? 2.5 : 4;
    const r = Math.max(min, (body.radius ?? 0) * s);
    if (body.moonOf !== undefined) {
      const host = placed.find((p) => p.body.id === body.moonOf);
      if (host && Math.hypot(at.x - host.at.x, at.y - host.at.y) < host.r + r + 2) continue;
    }
    if (at.x + r < -200 || at.y + r < -200 || at.x - r > w + 200 || at.y - r > h + 200) continue;
    placed.push({ body, at, r });
  }
  // Die Monde zuletzt, damit man sie neben ihrer Welt antippen kann.
  placed.sort((a, b) => Number(a.body.moonOf !== undefined) - Number(b.body.moonOf !== undefined));

  // Namen nach Rangfolge; was sich überdeckt, kommt beim Hineinzoomen.
  const showCode = s >= 3 * fit;
  // Der Typ des Hauptsterns steht schon unter ihm.
  const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [{ x0: center.x - 24, y0: center.y + 8, x1: center.x + 24, y1: center.y + 24 }];
  // Rechts stehen die Knöpfe der Zoomstufen: Namen enden davor.
  const rightEdge = w - 72;
  const labels = new Map<string, { x: number; y: number; anchor: 'start' | 'end'; code: boolean; box: { x0: number; y0: number; x1: number; y1: number } }>();
  for (const p of [...placed].sort((a, b) => rank(a.body, map) - rank(b.body, map))) {
    const name = p.body.main ? p.body.name.toUpperCase() : p.body.name;
    const code = showCode && p.body.code !== undefined && p.body.moonOf === undefined;
    const width = Math.max(name.length * 7, code ? (p.body.code!.length + (p.body.bases ? p.body.bases.length + 1 : 0)) * 6.2 : 0);
    const side = (right: boolean) => {
      const x = right ? p.at.x + p.r + 5 : p.at.x - p.r - 5;
      const box = { x0: right ? x : x - width, y0: p.at.y - 8, x1: right ? x + width : x, y1: p.at.y + (code ? 16 : 5) };
      const free = !boxes.some((b) => b.x0 < box.x1 && box.x0 < b.x1 && b.y0 < box.y1 && box.y0 < b.y1) && !placed.some((q) => q !== p && q.at.x + q.r > box.x0 && q.at.x - q.r < box.x1 && q.at.y + q.r > box.y0 && q.at.y - q.r < box.y1);
      return { right, x, box, free };
    };
    const preferred = side(p.at.x + p.r + 6 + width < rightEdge);
    // Ein Name, der immer steht, weicht erst auf die andere Seite aus, bevor er sich überdeckt (nicht über den rechten Rand).
    const alt = preferred.free ? preferred : side(!preferred.right);
    const chosen = alt.free && (alt.right ? alt.box.x1 < rightEdge : alt.box.x0 > 0) ? alt : preferred;
    if (!chosen.free && rank(p.body, map) > ALWAYS) continue;
    boxes.push(chosen.box);
    labels.set(p.body.id, { x: chosen.x, y: p.at.y + 4, anchor: chosen.right ? 'start' : 'end', code, box: chosen.box });
  }
  useLayoutEffect(() => {
    placedRef.current = placed;
    nameBoxes.current = new Map([...labels].map(([id, l]) => [id, l.box]));
  });

  for (const { body, at, r } of placed) {
    const label = labels.get(body.id);
    const selected = body.id === map.selected;
    layers.push(
      <g key={`b${body.id}`} className={selected ? 'system-body selected' : 'system-body'} role="button" tabIndex={0} aria-label={body.name} onClick={() => open(body)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && open(body)}>
        <circle className="system-hit" cx={at.x} cy={at.y} r={body.moonOf !== undefined ? Math.max(8, r + 3) : Math.max(14, r + 4)} />
        {body.look ? (
          <image href={worldImageUrl(body.look, Math.min(512, Math.max(32, 2 ** Math.ceil(Math.log2((4 * r) / shareOf(body.look))))), { orbits: false })} x={at.x - r / shareOf(body.look)} y={at.y - r / shareOf(body.look)} width={(2 * r) / shareOf(body.look)} height={(2 * r) / shareOf(body.look)} />
        ) : (
          <circle className="system-dot" cx={at.x} cy={at.y} r={r} />
        )}
        {selected && <circle className="system-selected" cx={at.x} cy={at.y} r={r + 5} />}
        {body.id === map.party && <circle className="system-party" cx={at.x} cy={at.y} r={r + (selected ? 9 : 5)} />}
        {body.id === map.ship && <path className="system-ship" d={`M${at.x + r + 4} ${at.y - r - 4} l5 -3 l0 6 z`} />}
        {label && (
          <text className={`system-label${body.main ? ' main' : ''}${body.populated ? ' populated' : ''}`} x={label.x} y={label.y} textAnchor={label.anchor}>
            {body.main ? body.name.toUpperCase() : body.name}
            {label.code && (
              <tspan className="system-label-code" x={label.x} dy={12}>
                {body.code}
                {body.bases ? ` ${body.bases}` : ''}
              </tspan>
            )}
          </text>
        )}
      </g>,
    );
  }

  // Das Schiff mit der Gruppe unterwegs.
  if (map.route) {
    const p = toScreen(map.route.ship);
    layers.push(
      <g key="voyage" className="system-voyage" aria-label={map.route.daysLeft > 0 ? `Unterwegs, noch ${map.route.daysLeft} ${map.route.daysLeft === 1 ? 'Tag' : 'Tage'}` : 'Angekommen'}>
        <path className="system-ship" d={`M${p.x + 7} ${p.y} L${p.x - 5} ${p.y - 5} L${p.x - 2} ${p.y} L${p.x - 5} ${p.y + 5} Z`} />
        <circle className="system-party" cx={p.x} cy={p.y} r={10} />
      </g>,
    );
  }

  const scale = `80 px ≈ ${kmText(80 / s)}`;
  const canLocate = flight !== undefined || map.party !== undefined || map.ship !== undefined;

  return (
    <div className="globe-full system-full" role="region" aria-label={`Systemkarte · ${map.title}`}>
      <div
        ref={stage}
        className="globe-stage system-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => zoomAt(2, local(e))}
      >
        {w > 0 && (
          <svg className="system-map" width={w} height={h} role="group" aria-label={`Systemkarte von ${map.title}`}>
            {layers}
          </svg>
        )}
        {flight && origin && <SpaceLayer ref={layer} space={flight} shot={shot} camera={layerCam} />}
      </div>
      <div className="globe-top">
        <div className="globe-bar">
          <div className="globe-title system-title">
            <span className="globe-title-name">{map.title}</span>
            <span className="globe-title-uwp system-scale">{scale}</span>
          </div>
          <button type="button" className={places ? 'globe-chip on' : 'globe-chip'} aria-expanded={places} onClick={() => setPlaces(!places)}>
            Orte ▾
          </button>
        </div>
        {places && <SystemPlaces map={map} onPick={pick} />}
      </div>
      {canLocate && (
        <div className="globe-zoom system-zoom">
          <button type="button" className="globe-round globe-locate" aria-label={flight ? 'Zum Schiff' : 'Zur Gruppe'} title={flight ? 'Zum Schiff (nochmal: der ganze Flug)' : 'Zur Gruppe'} onClick={locate}>
            ⌖
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Die Liste *Orte* der Systemkarte (wie früher der Reiter System der Weltkarte, Owner 7. Dezember 2026):
 * die Sterne, dann jede Bahn um den Hauptstern von innen nach außen mit Abstand und Zone, darunter die
 * Monde. Ein Tipp wählt die Welt und fährt hin.
 */
function SystemPlaces({ map, onPick }: { map: SystemMapView; onPick: (body: SystemMapBody) => void }) {
  const byId = new Map(map.bodies.map((b) => [b.id, b]));
  const row = (body: SystemMapBody, moon: boolean) => (
    <button key={body.id} type="button" className={`globe-row system-place${moon ? ' moon' : ''}${body.populated ? ' populated' : ''}${body.main ? ' main' : ''}${body.id === map.selected ? ' on' : ''}`} onClick={() => onPick(body)}>
      {body.look ? <WorldIcon look={body.look} size={24} className="system-place-icon" /> : <span className="system-place-icon system-place-dot" aria-hidden="true" />}
      <span className="globe-row-text">
        <span>
          {body.name}
          {body.code && <span className="mono system-place-code"> {body.code}</span>}
          {body.id === map.party && <span className="system-place-party"> · Gruppe</span>}
          {body.id === map.ship && <span className="system-place-ship"> · Schiff</span>}
          {body.globe && <span className="system-place-globe" aria-label="hat einen Globus"> ●</span>}
        </span>
        {body.detail && <small>{body.detail}</small>}
      </span>
    </button>
  );
  return (
    <div className="globe-panel system-places" role="region" aria-label="Orte">
      <p className="system-places-stars">{map.starLine}</p>
      {map.rows.map((r) => {
        const body = r.body === undefined ? undefined : byId.get(r.body);
        return (
          <div key={`${r.orbit}-${r.body ?? r.label}`} className="system-place-orbit">
            <span className="system-place-no mono" title={`Bahn ${r.orbit} · ${r.distance} · ${r.zone}`}>
              {r.orbit}
              <small>
                {r.distance}
                <br />
                {r.zone}
              </small>
            </span>
            <div className="system-place-bodies">
              {body ? row(body, false) : <span className="globe-row static">{r.label}</span>}
              {r.moons.map((id) => byId.get(id)).filter((m) => m !== undefined).map((m) => row(m, true))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
