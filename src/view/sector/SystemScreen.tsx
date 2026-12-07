import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import type { SystemMapBody, SystemMapView, SystemPoint, WorldLook } from '../../controller';
import { useGame } from '../game-context';
import { WorldIcon } from './WorldIcon';
import { worldImageUrl, worldRadiusShare } from './world-icon';

// Die Systemkarte (GUI-Handbuch *Zoomstufen und Systemkarte*, 2026-12-07): das ganze System auf einem
// Bildschirm, als SVG, damit jede Welt ein Knopf mit Namen ist. Um den Stern liegt jede Bahnnummer gleich
// weit (verdichtet), um jede Welt ist der Maßstab linear. Beide wachsen gleich mit dem Zoom; nur Symbole
// und Schrift behalten ihre Mindestgröße. Ganz nah an einer Welt wird die Systemkarte zu ihrer Raumkarte
// (2026-12-07b, `zoomToSpace`), beim Herauszoomen aus der Raumkarte kommt man hierher zurück.

/** Ganz herausgezoomt füllt die größte Mondbahn des Systems diesen Anteil eines Bahnabstands. */
const SPAN = 0.42;
/** Höhe der Leiste oben (Titel, Maßstab), die die Karte freilässt. */
const TOP = 74;
/** Ab diesem Durchmesser der 100-D-Grenze, gemessen an der kürzeren Seite, geht die Raumkarte auf. */
const TO_SPACE = 1;
/** So groß steht die 100-D-Grenze, wenn man aus der Raumkarte zurückkommt (unter `TO_SPACE`, damit es nicht hin- und herspringt). */
const FROM_SPACE = 0.45;
/** Ohne Körper (Gürtel) zählt dieser Abstand in km als Grenze. */
const LIMIT_FALLBACK = 100_000;
const MAX_ZOOM = 1e6;

/** Aus der Raumkarte zurück: um welche Welt die Systemkarte beginnen soll (reine Darstellung, ein Mal). */
let comingBack: string | undefined;
/** Die Raumkarte meldet beim Herauszoomen, von welcher Welt man kommt. */
export function leaveSpaceTo(world: string): void {
  comingBack = world;
}

/** Nimmt die Welt, von der man aus der Raumkarte kommt, und vergisst sie. */
function takeComingBack(): string | undefined {
  const world = comingBack;
  comingBack = undefined;
  return world;
}

interface Camera {
  /** Mitte des Bildes in Einheiten der Karte bei Zoom 1 (y nach oben). */
  x: number;
  y: number;
  z: number;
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

/** Welcher Anteil des Symbols die Kugel ist (wie auf der Raumkarte). */
function shareOf(look: WorldLook): number {
  return look.kind === 'giant' ? 0.9 : look.kind === 'small' ? 0.24 : worldRadiusShare(look.size);
}

/** Ein Ort um den Stern in Einheiten bei Zoom 1: die Bahnnummer + 1 mal die Einheit. */
function starFrame(p: SystemPoint, unit: number): Point {
  const r = Math.max(0, p.orbit + 1) * unit;
  return { x: r * Math.cos(p.angle), y: r * Math.sin(p.angle) };
}

const nf = new Intl.NumberFormat('de-DE', { maximumSignificantDigits: 2 });

export function SystemScreen({ map }: { map: SystemMapView }) {
  const game = useGame();
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0, tray: 0 });
  const [camera, setCamera] = useState<Camera | undefined>(undefined);
  const [back] = useState(takeComingBack);
  /** Die Liste *Orte* oben (wie auf dem Globus): alle Welten des Systems nach Bahnen. */
  const [places, setPlaces] = useState(false);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | undefined>(undefined);
  const pinch = useRef<{ d: number; z: number; p: Point } | undefined>(undefined);
  const pointers = useRef(new Map<number, Point>());
  const swallow = useRef(false);
  const latest = useRef(map);
  useLayoutEffect(() => {
    latest.current = map;
  }, [map]);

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
  // Die Einheit: ein Bahnabstand bei Zoom 1, so dass die äußerste Bahn mit Rand in den Bildschirm passt.
  const unit = Math.max(4, Math.min(w - 24, free - 12) / (2 * (map.outer + 1.7)));
  const kmUnit = (unit * SPAN) / map.maxMoonKm;
  const bodies = map.bodies;
  const hostOf = (body: SystemMapBody): Point => starFrame(body.at, unit);
  const atOf = (body: SystemMapBody): Point => {
    const host = hostOf(body);
    return body.local ? { x: host.x + body.local.x * kmUnit, y: host.y + body.local.y * kmUnit } : host;
  };

  // Wo die Kamera beginnt: das ganze System, aus der Raumkarte kommend um deren Welt.
  if (camera === undefined && w > 0) {
    const from = back === undefined ? undefined : bodies.find((b) => b.id === back);
    if (from) {
      const p = atOf(from);
      const z = (FROM_SPACE * short) / (2 * (from.limit ?? LIMIT_FALLBACK) * kmUnit);
      setCamera({ x: p.x, y: p.y, z: Math.max(1, z) });
    } else setCamera({ x: 0, y: 0, z: 1 });
  }
  const cam = camera ?? { x: 0, y: 0, z: 1 };
  const z = cam.z;
  const midY = TOP + free / 2;
  const toScreen = (p: Point): Point => ({ x: w / 2 + (p.x - cam.x) * z, y: midY - (p.y - cam.y) * z });
  const pxPerKm = kmUnit * z;

  // Die Kamera und die Maße des letzten Bildes, für die Gesten sofort greifbar: Mehrere Fingerbewegungen
  // zwischen zwei Bildern rechnen so immer vom wirklichen Stand aus, nicht von einem veralteten.
  const camRef = useRef<Camera>(cam);
  const geo = useRef({ w, midY, kmUnit, short });
  useLayoutEffect(() => {
    camRef.current = cam;
    geo.current = { w, midY, kmUnit, short };
  });
  const place = (next: Camera) => {
    camRef.current = next;
    setCamera(next);
  };
  /** Der Punkt der Karte (Einheiten bei Zoom 1) unter einem Punkt des Bildschirms. */
  const mapPoint = (c: Camera, s: Point): Point => ({ x: c.x + (s.x - geo.current.w / 2) / c.z, y: c.y - (s.y - geo.current.midY) / c.z });
  /** Die Kamera mit Zoom `nz`, bei der der Kartenpunkt `p` unter dem Bildschirmpunkt `s` liegt; ganz heraus steht das System in der Mitte. */
  const cameraAt = (nz: number, p: Point, s: Point): Camera => {
    const zoom = Math.min(MAX_ZOOM, Math.max(1, nz));
    if (zoom <= 1) return { x: 0, y: 0, z: 1 };
    return { x: p.x - (s.x - geo.current.w / 2) / zoom, y: p.y + (s.y - geo.current.midY) / zoom, z: zoom };
  };

  /** Zoomt um `factor` mit festem Punkt unter `anchor` (Bildschirm); ganz nah an einer Welt geht ihre Raumkarte auf. */
  const zoomAt = (factor: number, anchor: Point) => {
    const from = camRef.current;
    const next = cameraAt(from.z * factor, mapPoint(from, anchor), anchor);
    place(next);
    if (next.z > from.z) toSpace(next, anchor);
  };

  /** Ist die nächste Welt am Ankerpunkt so groß, dass ihre 100-D-Grenze den Bildschirm füllt, wird die Systemkarte zur Raumkarte. */
  const toSpace = (next: Camera, anchor: Point) => {
    const view = latest.current;
    const { w: gw, midY: gy, kmUnit: gk, short: gs } = geo.current;
    let best: { body: SystemMapBody; d: number } | undefined;
    for (const body of view.bodies) {
      if (!body.space || (view.flight !== undefined && body.id !== view.flight)) continue;
      const p = atOf(body);
      const s = { x: gw / 2 + (p.x - next.x) * next.z, y: gy - (p.y - next.y) * next.z };
      const d = Math.hypot(s.x - anchor.x, s.y - anchor.y);
      if (!best || d < best.d) best = { body, d };
    }
    if (best && 2 * (best.body.limit ?? LIMIT_FALLBACK) * gk * next.z >= TO_SPACE * gs) {
      pointers.current.clear();
      pinch.current = undefined;
      game.zoomToSpace(best.body.id);
    }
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
  /** Zwei Finger: Abstand, Zoom und der Kartenpunkt unter ihrer Mitte zu Beginn; der Punkt bleibt unter der Mitte. */
  const startPinch = () => {
    const [a, b] = [...pointers.current.values()];
    const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
    pinch.current = { d: Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y)), z: camRef.current.z, p: mapPoint(camRef.current, mid) };
    drag.current = undefined;
    swallow.current = true;
  };
  const onPointerDown = (e: React.PointerEvent) => {
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 1) {
      drag.current = { x: p.x, y: p.y, cx: camRef.current.x, cy: camRef.current.y, moved: false };
      swallow.current = false;
    } else if (pointers.current.size === 2) {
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
    if (d && pointers.current.size === 1) {
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 6) return;
      // Erst ein Zug fängt den Zeiger; ein Tipp bleibt ein Klick auf die Welt darunter.
      if (!d.moved) capture(e.pointerId);
      d.moved = true;
      swallow.current = true;
      const c = camRef.current;
      if (c.z <= 1) return;
      place({ x: d.cx - (p.x - d.x) / c.z, y: d.cy + (p.y - d.y) / c.z, z: c.z });
    } else if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      const from = camRef.current;
      const next = cameraAt((pinch.current.z * Math.hypot(a!.x - b!.x, a!.y - b!.y)) / pinch.current.d, pinch.current.p, mid);
      place(next);
      if (next.z > from.z) toSpace(next, mid);
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = undefined;
    // Bleibt ein Finger liegen, verschiebt er von hier aus weiter.
    const rest = [...pointers.current.values()][0];
    drag.current = rest && pointers.current.size === 1 ? { x: rest.x, y: rest.y, cx: camRef.current.x, cy: camRef.current.y, moved: true } : undefined;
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

  /** Aus der Liste *Orte*: die Welt wählen und die Karte zu ihr fliegen lassen, nah genug, dass man ihre Monde sieht, nicht so nah, dass die Raumkarte aufgeht. */
  const flyTo = (body: SystemMapBody) => {
    const p = atOf(body);
    const host = body.moonOf === undefined ? body : bodies.find((b) => b.id === body.moonOf);
    const moonKm = Math.max(body.localOrbit ?? 0, ...bodies.filter((b) => b.moonOf === host?.id).map((b) => b.localOrbit ?? b.band?.outer ?? 0));
    const want = moonKm > 0 ? (0.6 * short) / (2 * moonKm * kmUnit) : 3;
    const cap = (0.6 * TO_SPACE * short) / (2 * ((host ?? body).limit ?? LIMIT_FALLBACK) * kmUnit);
    const zoom = Math.min(Math.max(z, want, 2), cap);
    place(zoom <= 1 ? { x: 0, y: 0, z: 1 } : { x: p.x, y: p.y, z: zoom });
    setPlaces(false);
    game.openWorld(body.id);
  };

  const open = (body: SystemMapBody) => {
    if (swallow.current) return;
    game.openWorld(body.id);
  };

  // --- Zeichnen --------------------------------------------------------------------------------
  const center = toScreen({ x: 0, y: 0 });
  const orbitPx = unit * z;
  // Die Bahnen um den Stern blenden beim Hineinzoomen aus.
  const starFade = z < 6 ? 1 : Math.max(0, 1 - (z - 6) / 20);
  const layers: ReactElement[] = [];

  if (map.habitableOrbit !== undefined && map.habitableOrbit >= map.firstOrbit && starFade > 0) {
    layers.push(<circle key="hab" className="system-habitable" cx={center.x} cy={center.y} r={(map.habitableOrbit + 1) * orbitPx} strokeWidth={orbitPx * 0.5} opacity={starFade} />);
  }
  if (starFade > 0) {
    for (const o of map.orbits) {
      const belt = bodies.some((b) => b.kind === 'belt' && b.moonOf === undefined && Math.abs(b.at.orbit - o.orbit) < 0.01);
      layers.push(<circle key={`o${o.orbit}`} className={o.empty ? 'system-orbit-line empty' : belt ? 'system-orbit-line belt' : 'system-orbit-line'} cx={center.x} cy={center.y} r={(o.orbit + 1) * orbitPx} opacity={starFade} />);
      if (orbitPx > 34) layers.push(<text key={`n${o.orbit}`} className="system-orbit-no" x={center.x + (o.orbit + 1) * orbitPx * Math.cos(-2.2) + 3} y={center.y - (o.orbit + 1) * orbitPx * Math.sin(-2.2)} opacity={starFade}>{Number.isInteger(o.orbit) ? o.orbit : o.orbit.toFixed(1)}</text>);
    }
  }

  // Die Sterne: der Hauptstern in der Mitte mit Typ, nahe Begleiter daneben, mit Bahn auf ihr, ferne als Pfeil am Rand.
  map.stars.forEach((star, i) => {
    const cls = `system-star star-${star.type.toLowerCase()}`;
    if (star.place === 'primary') {
      layers.push(<circle key={`s${i}`} className={cls} cx={center.x} cy={center.y} r={7} />);
      layers.push(<text key={`st${i}`} className="system-star-name" x={center.x} y={center.y + 20} textAnchor="middle">{star.name}</text>);
    } else if (star.place === 'close') {
      layers.push(<circle key={`s${i}`} className={cls} cx={center.x + 12 + 6 * i} cy={center.y - 8} r={4.5} />);
    } else if (star.place === 'orbit' && star.at) {
      const p = toScreen(starFrame(star.at, unit));
      layers.push(<circle key={`s${i}`} className={cls} cx={p.x} cy={p.y} r={4.5} opacity={Math.max(0.3, starFade)} />);
      layers.push(<text key={`st${i}`} className="system-label-code" x={p.x + 8} y={p.y + 4}>{star.name}</text>);
    } else if (star.place === 'far' && star.at) {
      const a = star.at.angle;
      const dx = Math.cos(a);
      const dy = -Math.sin(a);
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

  // Mondbahnen, Ringe und Sprunggrenzen um jede Welt, linear.
  for (const body of bodies) {
    const host = toScreen(hostOf(body));
    if (body.localOrbit !== undefined && body.localOrbit * pxPerKm > 6) layers.push(<circle key={`mo${body.id}`} className="system-moon-orbit" cx={host.x} cy={host.y} r={body.localOrbit * pxPerKm} />);
    if (body.band && body.band.outer * pxPerKm > 3) {
      const r = ((body.band.inner + body.band.outer) / 2) * pxPerKm;
      layers.push(<circle key={`ring${body.id}`} className="system-ring" cx={host.x} cy={host.y} r={r} strokeWidth={Math.max(1, (body.band.outer - body.band.inner) * pxPerKm)} />);
    }
    if (body.limit !== undefined && body.moonOf === undefined && z >= 2 && 2 * body.limit * pxPerKm > 50) {
      layers.push(<circle key={`lim${body.id}`} className="system-limit" cx={host.x} cy={host.y} r={body.limit * pxPerKm} />);
    }
  }

  // Der Weg einer Reise im System, gestrichelt in Gelb.
  if (map.route) {
    const points = map.route.points.map((p) => toScreen(starFrame(p, unit)));
    layers.push(<polyline key="route" className="system-route" points={points.map((p) => `${p.x},${p.y}`).join(' ')} />);
  }

  // Die Welten: Weltsymbol in echter Größe, mindestens 4 px (Gasriesen 6 px) Halbmesser.
  const placed: { body: SystemMapBody; at: Point; r: number }[] = [];
  for (const body of bodies) {
    if (body.kind === 'ring') continue;
    const at = toScreen(atOf(body));
    const min = body.kind === 'giant' ? 6 : body.moonOf !== undefined ? 2.5 : 4;
    const r = Math.max(min, (body.radius ?? 0) * pxPerKm);
    if (body.moonOf !== undefined) {
      const host = placed.find((p) => p.body.id === body.moonOf);
      if (host && Math.hypot(at.x - host.at.x, at.y - host.at.y) < host.r + r + 2) continue;
    }
    if (at.x < -200 || at.y < -200 || at.x > w + 200 || at.y > h + 200) continue;
    placed.push({ body, at, r });
  }
  // Die Monde zuletzt, damit man sie neben ihrer Welt antippen kann.
  placed.sort((a, b) => Number(a.body.moonOf !== undefined) - Number(b.body.moonOf !== undefined));

  // Namen nach Rangfolge; was sich überdeckt, kommt beim Hineinzoomen.
  const showCode = orbitPx >= 40;
  // Der Typ des Hauptsterns steht schon unter ihm.
  const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [{ x0: center.x - 24, y0: center.y + 8, x1: center.x + 24, y1: center.y + 24 }];
  // Rechts stehen die Knöpfe der Zoomstufen: Namen enden davor.
  const rightEdge = w - 72;
  const labels = new Map<string, { x: number; y: number; anchor: 'start' | 'end'; code: boolean }>();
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
    const pick = alt.free && (alt.right ? alt.box.x1 < rightEdge : alt.box.x0 > 0) ? alt : preferred;
    if (!pick.free && rank(p.body, map) > ALWAYS) continue;
    boxes.push(pick.box);
    labels.set(p.body.id, { x: pick.x, y: p.at.y + 4, anchor: pick.right ? 'start' : 'end', code });
  }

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
    const s = toScreen(starFrame(map.route.ship, unit));
    layers.push(
      <g key="voyage" className="system-voyage" aria-label={map.route.daysLeft > 0 ? `Unterwegs, noch ${map.route.daysLeft} ${map.route.daysLeft === 1 ? 'Tag' : 'Tage'}` : 'Angekommen'}>
        <path className="system-ship" d={`M${s.x + 7} ${s.y} L${s.x - 5} ${s.y - 5} L${s.x - 2} ${s.y} L${s.x - 5} ${s.y + 5} Z`} />
        <circle className="system-party" cx={s.x} cy={s.y} r={10} />
      </g>,
    );
  }

  // Was der Maßstab heißt: um den Stern verdichtet, um die gewählte Welt (sonst die nächste an der Mitte) linear.
  const focus = bodies.find((b) => b.id === map.selected && b.kind !== 'ring') ?? nearest(bodies, (b) => toScreen(atOf(b)), { x: w / 2, y: midY });
  const scaleKm = 80 / pxPerKm;
  const scale = focus ? `Bahnen verdichtet · Umgebung von ${focus.name}: linear, ${nf.format(scaleKm)} km je 80 px` : 'Bahnen verdichtet';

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
        {places && <SystemPlaces map={map} onPick={flyTo} />}
      </div>
    </div>
  );
}

function nearest(bodies: readonly SystemMapBody[], at: (b: SystemMapBody) => Point, to: Point): SystemMapBody | undefined {
  let best: { b: SystemMapBody; d: number } | undefined;
  for (const b of bodies) {
    if (b.kind === 'ring') continue;
    const p = at(b);
    const d = Math.hypot(p.x - to.x, p.y - to.y);
    if (!best || d < best.d) best = { b, d };
  }
  return best?.b;
}

/**
 * Die Liste *Orte* der Systemkarte (wie früher der Reiter System der Weltkarte, Owner 7. Dezember 2026):
 * die Sterne, dann jede Bahn um den Hauptstern von innen nach außen mit Abstand und Zone, darunter die
 * Monde. Ein Tipp wählt die Welt und fliegt hin.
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
