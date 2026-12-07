import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref, type RefObject } from 'react';
import type { SpaceUnitView, SpaceView } from '../../controller';
import { FARBTAFEL, mitDeckkraft } from '../farbtafel';
import { useGame } from '../game-context';

// Der Systemflug in der Systemkarte (2026-12-07d; vorher die Raumkarte, 2026-11-18c): eine Zeichenebene
// über der Systemkarte, im selben linearen Maßstab. Welt, Monde, Ringe und Sprunggrenzen zeichnet die
// Systemkarte; hier stehen die Einheiten mit Spur, Vorschau, Zielkreis und Raumbändern, Raketen, Sand und
// Schüsse. Alles, was eine Regel ist (Bahnen, Vorschau, Marken, Einrasten), kommt aus dem Snapshot; hier
// steht nur, wie es gezeichnet wird und wie ein Fingerzug zu einem Ziel und damit zu einem Schubvektor wird.

/** Ein Finger näher an der Mitte als das heißt kein Schub. */
const DEAD = 14;
/** So nah um die Mitte eines kleinen Zielkreises trifft der Finger ihn trotzdem, in Bildpunkten. */
const MIN_TARGET = 34;
/** So lange spielt die Karte eine Raumrunde ab, in ms. */
const PLAY_MS = 1800;
const OWN = FARBTAFEL.weltGlobus;
const WARN = FARBTAFEL.statusWarnung;
/** Fremde Schiffe im Raumkampf (2026-11-21h). */
const FOE = FARBTAFEL.statusFeind;

/** Wo die Welt des Flugs auf dem Bildschirm steht und wie viele px ein km ist; setzt die Systemkarte. */
export interface LayerCamera {
  readonly ox: number;
  readonly oy: number;
  readonly scale: number;
}

/** Was die Systemkarte die Ebene fragt: Gehört ein Finger dem Schub? */
export interface SpaceLayerHandle {
  /** Ein Finger setzt auf: true, wenn er den Schub zieht (dann verschiebt er die Karte nicht). Ein Tipp auf ein fremdes Schiff wählt es als Ziel. */
  down(p: Point): boolean;
  /** Der Finger zieht: true, solange er den Schub zieht. */
  move(p: Point): boolean;
  /** Der Finger hebt ab: ein gezogener Schub wird gesetzt. */
  up(): void;
  /** Der Finger war ein Tipp auf eine Welt, kein Schub (2026-12-07g): die Vorschau verwerfen. */
  cancel(): void;
}

/** Unter dieser Größe in px blenden Zielkreis, Vorschau und Raumbänder aus; das Schiff bleibt als Abzeichen. */
const TINY = 10;

type Point = { readonly x: number; readonly y: number };

/** Ort auf der Spur zwischen zwei Punkten mit Geschwindigkeit (Hermite über 1.000 s), für eine glatte Kurve. */
function hermite(p0: Point, v0: Point, p1: Point, v1: Point, t: number): Point {
  const T = 1000;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return { x: h00 * p0.x + h10 * T * v0.x + h01 * p1.x + h11 * T * v1.x, y: h00 * p0.y + h10 * T * v0.y + h01 * p1.y + h11 * T * v1.y };
}

/** Die Punkte der Spur einer Einheit bis zu ihrem jetzigen Ort. */
function trailOf(unit: SpaceUnitView): Point[] {
  const states = [...unit.track, { position: unit.position, velocity: unit.velocity }];
  const points: Point[] = [];
  for (let i = 0; i + 1 < states.length; i++) {
    const a = states[i]!;
    const b = states[i + 1]!;
    for (let k = 0; k < 12; k++) points.push(hermite(a.position, a.velocity, b.position, b.velocity, k / 12));
  }
  points.push(unit.position);
  return points;
}

/** Ein Laserschuss, den die Karte zeigt (2026-11-21i): wer auf wen, Treffer oder nicht, die Trefferzonen. */
export interface ShotEffect {
  readonly id: string;
  readonly attacker: string;
  readonly target: string;
  readonly hit: boolean;
  readonly hits: readonly string[];
  /** Ein Raketentreffer (2026-11-30): kein Strahl, nur der Blitz im Ziel. */
  readonly missile?: boolean;
}

/** Wie lange ein Schuss auf der Karte zu sehen ist, in ms: Strahl, Blitz, aufsteigender Text. */
const SHOT_MS = 2200;

/** Der Zielkreis auf dem Bildschirm: in echter Größe, so weit wie der höchste Schub den Endpunkt verschiebt (2026-12-07f). */
function targetRadius(unit: SpaceUnitView, scale: number): number {
  return unit.reach * scale;
}

export function SpaceLayer({ space, shot, camera, ref }: { space: SpaceView; shot?: ShotEffect | undefined; camera: RefObject<LayerCamera>; ref?: Ref<SpaceLayerHandle> }) {
  const game = useGame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(space);
  // Schüsse auf der Karte (reine Darstellung) und wo jede Einheit zuletzt gezeichnet wurde, nach Namen.
  const shots = useRef<{ readonly effect: ShotEffect; readonly start: number }[]>([]);
  const seen = useRef(new Map<string, Point>());
  useEffect(() => {
    if (shot !== undefined && !shots.current.some((s) => s.effect.id === shot.id)) shots.current = [...shots.current, { effect: shot, start: performance.now() }];
  }, [shot]);
  useLayoutEffect(() => {
    latest.current = space;
  }, [space]);
  // Die Wiedergabe der letzten Raumrunde: ab wann und welche Runde; reine Darstellung.
  const play = useRef<{ round: number; start: number } | undefined>(undefined);
  const seenRound = useRef(space.flight?.run?.round);
  const drag = useRef<{ unit: number } | undefined>(undefined);

  // Eine neue Raumrunde abspielen, sobald der Snapshot sie bringt.
  const runRound = space.flight?.run?.round;
  useEffect(() => {
    if (runRound !== undefined && runRound !== seenRound.current) play.current = { round: runRound, start: performance.now() };
    seenRound.current = runRound;
  }, [runRound]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    let frame = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const view = latest.current;
      const dpr = window.devicePixelRatio || 1;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w === 0 || h === 0) return;
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
      }
      const cam = camera.current;
      const sx = (x: number) => cam.ox + x * cam.scale;
      const sy = (y: number) => cam.oy - y * cam.scale;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';

      const flight = view.flight;
      const playing = play.current && flight?.run && play.current.round === flight.run.round ? play.current : undefined;
      // Der Zeitstempel des Bildes kann knapp vor dem Start liegen: nie unter 0.
      const progress = playing ? Math.max(0, Math.min(1, (now - playing.start) / PLAY_MS)) : 1;
      if (playing && progress >= 1) play.current = undefined;

      const path = (pts: readonly Point[], color: string, width: number, dash: number[] = []) => {
        if (pts.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(sx(pts[0]!.x), sy(pts[0]!.y));
        for (const p of pts) ctx.lineTo(sx(p.x), sy(p.y));
        ctx.setLineDash(dash);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
        ctx.setLineDash([]);
      };

      for (const unit of flight?.units ?? []) {
        let at: Point = unit.position;
        let trail = trailOf(unit);
        if (playing && flight?.run) {
          const frames = flight.run.frames;
          const k = progress * (frames.length - 1);
          const i = Math.min(frames.length - 1, Math.floor(k));
          const j = Math.min(frames.length - 1, i + 1);
          const a = frames[i]![unit.index]!;
          const b = frames[j]![unit.index]!;
          at = { x: a.x + (b.x - a.x) * (k - i), y: a.y + (b.y - a.y) * (k - i) };
          trail = [...trailOf({ ...unit, track: unit.track.slice(0, -1), position: unit.track.at(-1)?.position ?? unit.position, velocity: unit.track.at(-1)?.velocity ?? unit.velocity }), ...frames.slice(0, i + 1).map((f) => f[unit.index]!), at];
        }
        path(trail, unit.foe ? mitDeckkraft(FARBTAFEL.statusFeind, 0.35) : mitDeckkraft(FARBTAFEL.weltGlobus, 0.35), 1.2);
        // Raumkampf (2026-11-21i, Ziel 2026-11-23): die Sichtlinie zum gewählten Ziel, rot gestrichelt, wenn frei.
        if (!playing && unit.foe && !unit.wreck && unit.sight && flight?.units[flight.party] && flight.target === unit.index) path([flight.units[flight.party]!.position, unit.position], mitDeckkraft(FARBTAFEL.statusFeind, 0.45), 1, [4, 6]);
        // Zu klein (herausgezoomt): nur das Schiff als Abzeichen (2026-12-07d).
        const big = unit.reach * cam.scale >= TINY;
        if (!playing && !unit.crashed && !unit.foe && big) {
          path(unit.preview.after, mitDeckkraft(FARBTAFEL.weltGlobus, 0.75), 1.4, [6, 5]);
          path(unit.preview.now, OWN, 2.4);
          const end = unit.preview.now.at(-1);
          if (end) {
            ctx.beginPath();
            ctx.arc(sx(end.x), sy(end.y), 6, 0, 2 * Math.PI);
            ctx.strokeStyle = OWN;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          if (unit.preview.landing !== undefined && unit.preview.impact === undefined) {
            const p = unit.preview.landing.round === 0 ? end : (unit.preview.after.at(-1) ?? end);
            if (p) {
              ctx.fillStyle = FARBTAFEL.statusLandung;
              ctx.font = 'bold 13px system-ui, sans-serif';
              ctx.fillText('↓ Landung', sx(p.x) + 8, sy(p.y));
              ctx.font = '11px system-ui, sans-serif';
            }
          }
          if (unit.preview.impact !== undefined) {
            const p = unit.preview.after.at(-1) ?? end;
            if (p) {
              ctx.fillStyle = WARN;
              ctx.font = 'bold 13px system-ui, sans-serif';
              ctx.fillText('✕ Aufschlag', sx(p.x) + 8, sy(p.y));
              ctx.font = '11px system-ui, sans-serif';
            }
          }
          // Raumbänder um die Einheit
          if (view.band * cam.scale > 26 && view.band * cam.scale < 2 * Math.max(w, h)) {
            for (let b = 1; b <= 5; b++) {
              ctx.beginPath();
              ctx.arc(sx(at.x), sy(at.y), b * view.band * cam.scale, 0, 2 * Math.PI);
              ctx.strokeStyle = mitDeckkraft(FARBTAFEL.weltGlobus, 0.1);
              ctx.lineWidth = 1;
              ctx.stroke();
              ctx.fillStyle = mitDeckkraft(FARBTAFEL.weltGlobus, 0.4);
              ctx.fillText(`${b} RB`, sx(at.x + b * view.band) + 3, sy(at.y) - 3);
            }
          }
          // Zieleingabe (Owner, 2026-11-22): Um den Punkt „ohne Schub“ liegt der Zielkreis, so weit wie der
          // höchste Schub den Endpunkt der Raumrunde verschiebt; der Endpunkt mit Schub ist das Ziel.
          const X = sx(unit.coast.x);
          const Y = sy(unit.coast.y);
          const R = targetRadius(unit, cam.scale);
          const active = drag.current?.unit === unit.index;
          ctx.save();
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(X, Y, R, 0, 2 * Math.PI);
          // Mit „Schub steuern“ aus ist der Kreis nur ein Hinweis auf die Reichweite: blasser (2026-12-07h).
          ctx.strokeStyle = active ? mitDeckkraft(FARBTAFEL.onFill, 0.6) : mitDeckkraft(FARBTAFEL.onFill, flight?.steer === false ? 0.12 : 0.25);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
          // Der Punkt „ohne Schub“: wo die Einheit ohne Schub nach der Runde stünde.
          ctx.beginPath();
          ctx.arc(X, Y, 3.5, 0, 2 * Math.PI);
          ctx.fillStyle = mitDeckkraft(FARBTAFEL.onFill, 0.7);
          ctx.fill();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (const mark of unit.marks) {
            const c = Math.cos(mark.angle);
            const s = Math.sin(mark.angle);
            const on = unit.snap === mark.name;
            ctx.beginPath();
            ctx.moveTo(X + c * (R - 5), Y - s * (R - 5));
            ctx.lineTo(X + c * (R + 5), Y - s * (R + 5));
            ctx.strokeStyle = on ? FARBTAFEL.onFill : OWN;
            ctx.lineWidth = on ? 2.5 : 1.5;
            ctx.stroke();
            if (active || on) {
              ctx.fillStyle = on ? FARBTAFEL.onFill : OWN;
              ctx.fillText(mark.name === 'prograd' ? 'pro' : 'retro', X + c * (R + 16), Y - s * (R + 16));
            }
          }
          ctx.textAlign = 'start';
          ctx.textBaseline = 'alphabetic';
          const goal = unit.preview.now.at(-1);
          if (unit.thrust && goal) {
            // Vom Punkt „ohne Schub“ zum Ziel: dorthin verschiebt der Schub das Schiff in dieser Runde.
            ctx.beginPath();
            ctx.moveTo(X, Y);
            ctx.lineTo(sx(goal.x), sy(goal.y));
            ctx.strokeStyle = FARBTAFEL.onFill;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(sx(goal.x), sy(goal.y), 6, 0, 2 * Math.PI);
            ctx.fillStyle = FARBTAFEL.onFill;
            ctx.fill();
            if (active) {
              ctx.font = 'bold 13px system-ui, sans-serif';
              ctx.fillText(`${unit.thrustG.toLocaleString('de-DE', { minimumFractionDigits: 1 })} G`, sx(goal.x) + 10, sy(goal.y) - 10);
              ctx.font = '11px system-ui, sans-serif';
            }
          }
          // Für die GUI-Tests: wo der Punkt „ohne Schub“ der Einheit der Gruppe und die Welt des Flugs
          // auf dem Bildschirm liegen.
          if (unit.party) {
            el.dataset['coast'] = `${Math.round(X)},${Math.round(Y)},${Math.round(R)}`;
            el.dataset['world'] = `${Math.round(cam.ox)},${Math.round(cam.oy)}`;
          }
        } else if (unit.party) {
          delete el.dataset['coast'];
        }
        // Das Schiff, zur Flugrichtung gedreht
        const angle = Math.atan2(unit.velocity.y, unit.velocity.x);
        ctx.save();
        ctx.translate(sx(at.x), sy(at.y));
        ctx.rotate(-angle);
        // Ein Small Craft ist kleiner gezeichnet, sein Name steht darunter (2026-11-21b).
        if (unit.craft) ctx.scale(0.7, 0.7);
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-6, 5.5);
        ctx.lineTo(-3.5, 0);
        ctx.lineTo(-6, -5.5);
        ctx.closePath();
        const tone = unit.crashed ? WARN : unit.foe ? FOE : OWN;
        ctx.fillStyle = tone;
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = tone;
        ctx.font = '12px system-ui, sans-serif';
        // Das gewählte Ziel (2026-11-23): ein roter Ring, dazu die Nummer der Einheit wie im Blatt.
        if (flight?.target === unit.index) {
          ctx.beginPath();
          ctx.arc(sx(at.x), sy(at.y), 15, 0, Math.PI * 2);
          ctx.strokeStyle = FOE;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.fillText(
          `${unit.foe || flight?.units.some((u) => !u.foe) ? `${unit.mark} ` : ''}${unit.crashed ? `${unit.name} (Aufschlag)` : unit.foe ? `${unit.name} · ${unit.wreck ? 'Wrack' : unit.intent} · ${unit.bands} RB` : unit.name}`,
          sx(at.x) + 12,
          sy(at.y) + (unit.craft ? 18 : -10),
        );
        ctx.font = '11px system-ui, sans-serif';
        seen.current.set(unit.name, at);
      }

      // Raketen und Sandwolken (2026-11-30): eine Wolke als zarter Kreis in echter Größe, eine Rakete
      // als kleine Raute mit ihrer Spur in dieser Runde; eigene in der Farbe der Gruppe, fremde rot.
      for (const o of flight?.ordnance ?? []) {
        let at: Point = o.position;
        if (playing && flight?.run) {
          const frames = flight.run.frames;
          const k = progress * (frames.length - 1);
          const i = Math.min(frames.length - 1, Math.floor(k));
          const j = Math.min(frames.length - 1, i + 1);
          const a = frames[i]?.[o.index];
          const b = frames[j]?.[o.index];
          if (a && b) {
            at = { x: a.x + (b.x - a.x) * (k - i), y: a.y + (b.y - a.y) * (k - i) };
            path([...frames.slice(0, i + 1).map((f) => f[o.index]!), at], o.own ? mitDeckkraft(FARBTAFEL.weltGlobus, 0.45) : mitDeckkraft(FARBTAFEL.statusFeind, 0.45), 1);
          }
        }
        const tone = o.own ? OWN : FOE;
        if (o.kind === 'sand') {
          ctx.save();
          ctx.beginPath();
          ctx.arc(sx(at.x), sy(at.y), Math.max(5, o.radius * cam.scale), 0, 2 * Math.PI);
          ctx.fillStyle = mitDeckkraft(o.own ? FARBTAFEL.weltGlobus : FARBTAFEL.statusFeind, 0.12);
          ctx.fill();
          ctx.setLineDash([2, 4]);
          ctx.strokeStyle = mitDeckkraft(o.own ? FARBTAFEL.weltGlobus : FARBTAFEL.statusFeind, 0.5);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(sx(at.x), sy(at.y));
          ctx.beginPath();
          ctx.moveTo(0, -4.5);
          ctx.lineTo(4.5, 0);
          ctx.lineTo(0, 4.5);
          ctx.lineTo(-4.5, 0);
          ctx.closePath();
          ctx.fillStyle = tone;
          ctx.fill();
          ctx.restore();
          // Das gewählte Ziel der Laser (2026-11-30): ein roter Ring wie beim fremden Schiff.
          if (flight?.target === o.index) {
            ctx.beginPath();
            ctx.arc(sx(at.x), sy(at.y), 11, 0, Math.PI * 2);
            ctx.strokeStyle = FOE;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
          if (!playing) {
            ctx.fillStyle = tone;
            ctx.font = '10px system-ui, sans-serif';
            ctx.fillText(o.name.split(' · ')[0]!, sx(at.x) + 7, sy(at.y) - 6);
            ctx.font = '11px system-ui, sans-serif';
          }
        }
        seen.current.set(o.name, at);
      }

      // Laserschüsse (2026-11-21i): Strahl vom Schützen, ein Treffer endet mit Blitz im Ziel, ein
      // Fehlschuss zischt daneben vorbei; die getroffenen Komponenten steigen als Text auf.
      shots.current = shots.current.filter((s) => now - s.start < SHOT_MS);
      for (const { effect, start } of shots.current) {
        const to = seen.current.get(effect.target);
        const from = effect.missile ? to : seen.current.get(effect.attacker);
        if (!from || !to) continue;
        const k = now - start;
        const ax = sx(from.x);
        const ay = sy(from.y);
        let bx = sx(to.x);
        let by = sy(to.y);
        if (!effect.hit && !effect.missile) {
          // Vorbei: seitlich versetzt und ein Stück weiter als das Ziel.
          const dx = bx - ax;
          const dy = by - ay;
          const len = Math.hypot(dx, dy) || 1;
          bx += (dx / len) * 60 + (-dy / len) * 22;
          by += (dy / len) * 60 + (dx / len) * 22;
        }
        if (k < 700 && !effect.missile) {
          const grow = Math.min(1, k / 180);
          const fade = k < 350 ? 1 : 1 - (k - 350) / 350;
          ctx.save();
          ctx.globalAlpha = Math.max(0, fade);
          ctx.strokeStyle = effect.hit ? FARBTAFEL.strahlTreffer : mitDeckkraft(FARBTAFEL.strahlFaden, 0.8);
          ctx.shadowColor = FARBTAFEL.strahlGlut;
          ctx.shadowBlur = effect.hit ? 14 : 6;
          ctx.lineWidth = effect.hit ? 3 : 1.6;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax + (bx - ax) * grow, ay + (by - ay) * grow);
          ctx.stroke();
          ctx.restore();
        }
        if (effect.hit && k > 180 && k < 900) {
          const p = (k - 180) / 720;
          ctx.save();
          ctx.globalAlpha = 1 - p;
          ctx.fillStyle = FARBTAFEL.weltSystem;
          ctx.shadowColor = FARBTAFEL.strahlBrand;
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.arc(bx, by, 4 + 18 * p, 0, 2 * Math.PI);
          ctx.fill();
          ctx.restore();
        }
        if (k > 250) {
          const p = (k - 250) / (SHOT_MS - 250);
          const lines = effect.hit ? (effect.hits.length > 0 ? effect.hits : ['Treffer']) : ['daneben'];
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p * p);
          ctx.font = effect.hit ? 'bold 14px system-ui, sans-serif' : '12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = effect.hit ? FARBTAFEL.statusFeindLicht : mitDeckkraft(FARBTAFEL.statusDaneben, 0.85);
          ctx.shadowColor = mitDeckkraft(FARBTAFEL.shadowSolid, 0.9);
          ctx.shadowBlur = 4;
          lines.forEach((line, i) => ctx.fillText(line, bx, by - 18 - 46 * p - i * 17));
          ctx.restore();
        }
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [camera]);

  /** Welche eigene Einheit hat ihren Zielkreis unter dem Finger? Die nächste gewinnt; zu klein gezeichnete zählen nicht. */
  const unitAt = (x: number, y: number): SpaceUnitView | undefined => {
    const cam = camera.current;
    const flight = latest.current.flight;
    // „Schub steuern“ aus (2026-12-07h): Der Zielkreis gehört der Karte.
    if (!flight || play.current || !flight.steer) return undefined;
    let best: { unit: SpaceUnitView; d: number } | undefined;
    for (const unit of flight.units) {
      if (unit.crashed || unit.foe || unit.reach * cam.scale < TINY) continue;
      const d = Math.hypot(x - (cam.ox + unit.coast.x * cam.scale), y - (cam.oy - unit.coast.y * cam.scale));
      // Liegen zwei Einheiten übereinander (ein Beiboot gerade ausgesetzt), zieht der Finger an der Einheit der Gruppe (2026-11-21b).
      // Der Finger trifft auch einen kleinen Kreis: mindestens `MIN_TARGET` um seine Mitte.
      if (d <= Math.max(MIN_TARGET, targetRadius(unit, cam.scale)) + 16 && (!best || d < best.d - 1 || (Math.abs(d - best.d) <= 1 && unit.party))) best = { unit, d };
    }
    return best?.unit;
  };

  /** Das Ziel für einen Finger an (x, y), von der Welt aus gesehen; auf dem Punkt „ohne Schub“ keins (kein Schub). */
  const pointAt = (unit: SpaceUnitView, x: number, y: number) => {
    const cam = camera.current;
    const dx = x - (cam.ox + unit.coast.x * cam.scale);
    const dy = -(y - (cam.oy - unit.coast.y * cam.scale));
    const len = Math.hypot(dx, dy);
    if (len < DEAD) return undefined;
    return { x: unit.coast.x + dx / cam.scale, y: unit.coast.y + dy / cam.scale };
  };

  /** Das fremde Schiff unter dem Finger (2026-11-23): ein Tipp darauf wählt es als Ziel der Hardpoints. */
  const foeAt = (x: number, y: number): number | undefined => {
    const cam = camera.current;
    const flight = latest.current.flight;
    if (!flight || play.current) return undefined;
    let best: { unit: SpaceUnitView; d: number } | undefined;
    for (const unit of flight.units) {
      if (!unit.foe) continue;
      const d = Math.hypot(x - (cam.ox + unit.position.x * cam.scale), y - (cam.oy - unit.position.y * cam.scale));
      if (d <= 22 && (!best || d < best.d)) best = { unit, d };
    }
    if (best) return best.unit.index;
    // Eine fremde Rakete unter dem Finger wird ebenso Ziel der Laser (2026-11-30).
    let missile: { index: number; d: number } | undefined;
    for (const o of flight.ordnance) {
      if (o.kind !== 'missile' || o.own) continue;
      const d = Math.hypot(x - (cam.ox + o.position.x * cam.scale), y - (cam.oy - o.position.y * cam.scale));
      if (d <= 18 && (!missile || d < missile.d)) missile = { index: o.index, d };
    }
    return missile?.index;
  };

  useImperativeHandle(ref, () => ({
    down(p) {
      const foe = foeAt(p.x, p.y);
      if (foe !== undefined) {
        game.spaceTarget(foe);
        return false;
      }
      const unit = unitAt(p.x, p.y);
      if (!unit || latest.current.flight?.phase === 'fire') return false;
      drag.current = { unit: unit.index };
      game.aimAt(unit.index, pointAt(unit, p.x, p.y));
      return true;
    },
    move(p) {
      const d = drag.current;
      if (!d) return false;
      const unit = latest.current.flight?.units[d.unit];
      if (unit) game.aimAt(d.unit, pointAt(unit, p.x, p.y));
      return true;
    },
    up() {
      const d = drag.current;
      drag.current = undefined;
      const unit = d === undefined ? undefined : latest.current.flight?.units[d.unit];
      if (d && unit) game.setThrust(d.unit, unit.thrust);
    },
    cancel() {
      // Ein Tipp auf eine Welt war kein Schub (2026-12-07g): Die Vorschau fällt, der Schub bleibt, wie er war.
      if (drag.current === undefined) return;
      drag.current = undefined;
      game.cancelAim();
    },
  }));

  return <canvas ref={canvas} className="system-flight" aria-hidden="true" />;
}
