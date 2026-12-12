import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SECTOR_COLUMNS, SECTOR_ROWS, SUBSECTOR_COLUMNS, SUBSECTOR_ROWS, type HexView, type SectorInfoView, type SelectedHexView, type Snapshot } from '../../controller';
import { useGame } from '../game-context';
import { animated } from '../haptics';
import { HoldButton } from '../HoldButton';
import { withLoading } from '../loading';
import { CloseIcon, DiceIcon, LocateIcon, ShipIcon } from '../icons';
import { trayTop } from '../Tray';
import { RollStage } from './WorldSheet';
import { H, PAD, S, center, sharedEdge } from './hex-geometry';
import { neighbours, reachEdges } from './reach';
import { SectorNameSheet, SubsectorSheet } from './SubsectorSheets';
import { knownWorldImageUrl, orderWorldImage } from './world-icon';

// Reine Darstellung: die Karte des Sektors (32 × 40, 16 Subsektoren wie TAS Form 6), mit den
// Zeichen, die in Classic Traveller üblich sind. Welche Felder es gibt und was in ihnen steht, kommt
// aus dem Snapshot.

const width = (columns: number) => 1.5 * S * (columns - 1) + 2 * S + 2 * PAD;
const height = (rows: number) => 2 * H * rows + H + 2 * PAD;
const WIDTH = width(SECTOR_COLUMNS);
const HEIGHT = height(SECTOR_ROWS);
/** Ein Subsektor: So viel zeigt die Karte bei Zoom 1. */
const SUB_WIDTH = width(SUBSECTOR_COLUMNS);
const SUB_HEIGHT = height(SUBSECTOR_ROWS);

/** Die Mitte des Subsektors, in dem ein Feld liegt, in Einheiten der Zeichnung. */
function subsectorCenter(column: number, row: number): { x: number; y: number } {
  const left = Math.floor((column - 1) / SUBSECTOR_COLUMNS) * SUBSECTOR_COLUMNS;
  const top = Math.floor((row - 1) / SUBSECTOR_ROWS) * SUBSECTOR_ROWS;
  const a = center(left + 1, top + 1);
  const b = center(left + SUBSECTOR_COLUMNS, top + SUBSECTOR_ROWS);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Die Ecken eines Feldes mit flacher Oberkante. */
function corners(x: number, y: number): string {
  return [0, 60, 120, 180, 240, 300]
    .map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return `${(x + S * Math.cos(rad)).toFixed(1)},${(y + S * Math.sin(rad)).toFixed(1)}`;
    })
    .join(' ');
}

/**
 * Der Sprungbereich (2026-12-05): die goldene Linie um die Felder, die das eigene Schiff von hier
 * aus erreicht. Gezeichnet wird nur der Rand entlang der Feldkanten, nicht die Fläche; welche Felder
 * dazu gehören, rechnet das Model (`jumpReachOf`), hier steht nur, wo die Grenze läuft.
 */
const ReachLines = memo(function ReachLines({ sector }: { sector: readonly HexView[] }) {
  return (
    <g className="hex-reach" aria-hidden="true">
      {reachEdges(sector).map((edge, index) => {
        const { x1, y1, x2, y2 } = sharedEdge(edge.a, edge.b);
        return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
    </g>
  );
});

/** In welchem Subsektor (Spalte, Zeile ab 0) ein Feld liegt. */
const subsectorOf = (column: number, row: number) => `${Math.floor((column - 1) / SUBSECTOR_COLUMNS)},${Math.floor((row - 1) / SUBSECTOR_ROWS)}`;

/** Die Kanten zwischen Feldern verschiedener Subsektoren; der Sektor ist fest, sie also auch. */
let subsectorBorder: string | undefined;
function subsectorBorderPath(): string {
  if (subsectorBorder !== undefined) return subsectorBorder;
  const parts: string[] = [];
  for (let column = 1; column <= SECTOR_COLUMNS; column++) {
    for (let row = 1; row <= SECTOR_ROWS; row++) {
      for (const next of neighbours({ column, row })) {
        // Jede Kante nur einmal: vom Feld links bzw. oben aus.
        if (next.column < column || (next.column === column && next.row < row)) continue;
        if (next.column > SECTOR_COLUMNS || next.row < 1 || next.row > SECTOR_ROWS) continue;
        if (subsectorOf(column, row) === subsectorOf(next.column, next.row)) continue;
        const { x1, y1, x2, y2 } = sharedEdge({ column, row }, next);
        parts.push(`M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
      }
    }
  }
  return (subsectorBorder = parts.join(''));
}

/** Buchstabe und Name eines Subsektors, blass in seiner Mitte. */
function SubsectorLabel({ subsector: s, x, y }: { subsector: SectorInfoView['subsectors'][number]; x: number; y: number }) {
  return (
    <text className="subsector-label" x={x} y={y} aria-hidden="true">
      <tspan className="subsector-label-letter" x={x} dy={s.name ? -14 : 18}>
        {s.letter}
      </tspan>
      {s.name && (
        <tspan x={x} dy={64}>
          {s.name}
        </tspan>
      )}
    </text>
  );
}

/**
 * Die Grenzen der Subsektoren (2026-12-12), entlang der Feldkanten; weit herausgezoomt steht in der
 * Mitte jedes Subsektors sein Buchstabe und sein Name, und ein Tipp auf den Subsektor öffnet seinen
 * Kurzdialog statt eines Feldes (Owner, 12. Dezember 2026; nicht beim Wählen für die Erschaffung,
 * dann fehlt `onOpen`). Die Fläche zum Tippen ist das Rechteck um seine Felder bis zur Mitte der
 * Kante zum Nachbarn, damit die Flächen lückenlos aneinanderliegen.
 */
const SubsectorMarks = memo(function SubsectorMarks({ info, far, onOpen }: { info: SectorInfoView; far: boolean; onOpen: ((letter: string) => void) | undefined }) {
  return (
    <g className="subsector-marks">
      <path className="subsector-border" d={subsectorBorderPath()} aria-hidden="true" />
      {/* Der Name des Sektors steht weit herausgezoomt über dem Sektor; die Leiste oben kürzt ihn auf dem Handy. */}
      {far && info.name && (
        <text className="sector-label" x={WIDTH / 2} y={-36} aria-hidden="true">
          {info.name}
        </text>
      )}
      {far &&
        info.subsectors.map((s) => {
          const left = (s.column - 1) * SUBSECTOR_COLUMNS + 1;
          const top = (s.row - 1) * SUBSECTOR_ROWS + 1;
          const { x, y } = subsectorCenter(left, top);
          if (!onOpen) return <SubsectorLabel key={s.letter} subsector={s} x={x} y={y} />;
          const corner = center(left, top);
          const open = () => onOpen(s.letter);
          return (
            <g
              key={s.letter}
              className="subsector-hit"
              role="button"
              tabIndex={0}
              aria-label={`Subsektor ${s.letter}${s.name ? ` ${s.name}` : ''}, ${s.densityLabel}: öffnen`}
              onClick={open}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                open();
              }}
            >
              <rect x={corner.x - 0.75 * S} y={corner.y - H} width={1.5 * S * SUBSECTOR_COLUMNS} height={2 * H * SUBSECTOR_ROWS} />
              <SubsectorLabel subsector={s} x={x} y={y} />
            </g>
          );
        })}
    </g>
  );
});

/** Ein fünfzackiger Stern für die Marinebasis. */
function star(x: number, y: number, r: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const rad = ((i * 36 - 90) * Math.PI) / 180;
    const radius = i % 2 === 0 ? r : r * 0.45;
    return `${(x + radius * Math.cos(rad)).toFixed(1)},${(y + radius * Math.sin(rad)).toFixed(1)}`;
  }).join(' ');
}

/** Namen werden in der Karte gekürzt; die Liste darunter zeigt sie ganz. */
function shortName(name: string, capitals: boolean): string {
  const text = capitals ? name.toUpperCase() : name;
  return text.length > 10 ? `${text.slice(0, 9)}…` : text;
}

function label(hex: HexView): string {
  switch (hex.state) {
    case 'open':
      return `${hex.id}, nicht erzeugt`;
    case 'pending':
      return `${hex.id}, in Erschaffung: fortsetzen`;
    case 'empty':
      return `${hex.id}, leer`;
    case 'world':
      return `${hex.id}, ${hex.name}: Weltkarte öffnen`;
  }
}

/**
 * Wie viel ein Feld zeigt, je nachdem, wie groß es gerade auf dem Bildschirm ist: -1 (weit
 * herausgezoomt, 2026-12-11) nur Feld, Weltsymbol und Abzeichen, ohne Schrift, die dort nicht zu
 * lesen wäre; 0 die Zeichen und der Name, 1 dazu das UWP, 2 dazu die Handelscodes.
 */
type Detail = -1 | 0 | 1 | 2;

/** Ab so vielen Bildschirmpixeln je Einheit der Zeichnung sind Zeichen und Namen, das UWP bzw. die Handelscodes lesbar. */
const SIGNS_FROM = 0.45;
const UWP_FROM = 1;
const TRADE_FROM = 1.4;

function detailAt(pixelsPerUnit: number): Detail {
  return pixelsPerUnit >= TRADE_FROM ? 2 : pixelsPerUnit >= UWP_FROM ? 1 : pixelsPerUnit >= SIGNS_FROM ? 0 : -1;
}

/**
 * Kantenlänge des Weltsymbols in Einheiten der Zeichnung, und wie fein es dafür gerechnet wird:
 * weit herausgezoomt nur ein paar Pixel groß, dafür reicht ein kleines Bild, das viel schneller
 * entsteht (ein ganzer Sektor hat über 600 Welten).
 */
const ICON = 26;
const ICON_PX = 104;

/**
 * Die Welt in der Mitte: das Weltsymbol (Größe, Atmosphäre, Wasser, Lichter, Umlaufbahnen). Weit
 * herausgezoomt und solange das Symbol noch nicht gerechnet ist, steht dort der Punkt wie auf TAS
 * Form 6: gefüllt mit Wasser, hohl ohne (2026-12-11). Die Symbole entstehen nach und nach in freier
 * Zeit, damit Verschieben und Zoomen über einen vollen Sektor nicht anhalten.
 */
function WorldSymbol({ hex, x, y, size, far }: { hex: HexView; x: number; y: number; size: number; far: boolean }) {
  const look = hex.look;
  const [, setReady] = useState(0);
  const url = look && !far ? knownWorldImageUrl(look, ICON_PX) : undefined;
  useEffect(() => {
    if (!look || far || url !== undefined) return;
    return orderWorldImage(look, ICON_PX, () => setReady((n) => n + 1));
  }, [look, far, url]);
  if (!look) return null;
  if (url) return <image className="hex-icon" href={url} x={x - size / 2} y={y - size / 2} width={size} height={size} />;
  const wet = (look.hydrographics ?? 0) > 0;
  return <circle className={wet ? 'hex-dot wet' : 'hex-dot'} cx={x} cy={y} r={size * 0.28} />;
}

/** So schnell muss das zweite Tippen auf eine Welt kommen, damit es sie öffnet. */
const DOUBLE_TAP_MS = 400;

interface HexCellProps {
  readonly hex: HexView;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly detail: Detail;
  readonly here?: boolean;
  /** Ob Doppeltippen eine Welt öffnet (nicht beim Wählen für die Erschaffung). */
  readonly opens?: boolean;
}

/** Was ein Feld zeigt; gleich gebliebene Felder zeichnet die Karte nicht neu (ein Sektor hat 1280). */
function sameHex(a: HexView, b: HexView): boolean {
  if (a === b) return true;
  const keys = Object.keys(a) as (keyof HexView)[];
  return keys.length === Object.keys(b).length && keys.every((k) => (k === 'trade' ? a.trade.join() === b.trade.join() : k === 'look' ? sameLook(a.look, b.look) : a[k] === b[k]));
}

/** Gleiches Aussehen: die Werte einzeln, die Oberflächenkarte als dieselbe (sie ist groß, nie vergleichen). */
function sameLook(a: HexView['look'], b: HexView['look']): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const keys = Object.keys(a) as (keyof NonNullable<HexView['look']>)[];
  return keys.length === Object.keys(b).length && keys.every((k) => (k === 'surface' ? a.surface?.map === b.surface?.map && a.surface?.grid === b.surface?.grid : a[k] === b[k]));
}

const HexCell = memo(function HexCell({ hex, selected, disabled, detail, here = false, opens = false }: HexCellProps) {
  const game = useGame();
  const { x, y: middle } = center(hex.column, hex.row);
  // Mit UWP rückt alles ein Stück nach oben, damit darunter Platz ist.
  const detailed = detail > 0 && hex.uwp !== undefined;
  const y = detailed ? middle - 9 : middle;
  const far = detail < 0;
  const shown = !far && (hex.state === 'world' || hex.state === 'pending');
  // Wann dieses Feld zuletzt angetippt wurde; reine Darstellung, wie das Erkennen von langem Drücken.
  // Noch nie: -∞, denn `performance.now()` zählt ab dem Laden, kurz danach wäre 0 sonst „gerade eben“.
  const lastTap = useRef(Number.NEGATIVE_INFINITY);
  const choose = () => {
    if (disabled) return;
    const now = performance.now();
    const twice = now - lastTap.current < DOUBLE_TAP_MS;
    lastTap.current = twice ? Number.NEGATIVE_INFINITY : now;
    // Das erste Tippen öffnet die Weltkarte, das zweite gleich darauf die Welt selbst, wie „Öffnen“.
    if (twice && opens && hex.state === 'world') withLoading('Welt wird aufgebaut …', () => game.openGlobeAt(hex.column, hex.row));
    else game.chooseHex(hex.column, hex.row);
  };
  return (
    <g
      className={`hex hex-${hex.state}${selected ? ' hex-selected' : ''}${here ? ' hex-here' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`${here ? `${label(hex)}, die Gruppe ist hier` : label(hex)}${hex.ship ? ', euer Schiff steht hier' : ''}${hex.mission ? ', mit offener Mission' : ''}`}
      aria-pressed={hex.state === 'open' || hex.state === 'empty' ? selected : undefined}
      onClick={choose}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        choose();
      }}
    >
      <polygon points={corners(x, middle)} />
      {hex.travelZone && <circle className={`hex-zone hex-zone-${hex.travelZone}`} cx={x} cy={middle} r={S * 0.78} />}
      {!far && (
        <text className="hex-id" x={x} y={detailed ? middle - 27 : y - S * 0.58}>
          {hex.id}
        </text>
      )}
      {shown && hex.starport !== undefined && (
        <text className="hex-port" x={x} y={y - S * 0.2}>
          {hex.starport}
        </text>
      )}
      {hex.state === 'world' && <WorldSymbol hex={hex} x={x} y={detailed ? y + S * 0.06 : y + S * 0.12} size={detailed ? ICON * 0.72 : ICON} far={far} />}
      {shown && hex.state === 'pending' && (
        <text className="hex-pending" x={x} y={y + S * 0.22}>
          …
        </text>
      )}
      {shown && hex.navalBase && <polygon className="hex-base" points={star(x - S * 0.45, y - S * 0.12, 5.5)} />}
      {shown && hex.scoutBase && <polygon className="hex-base" points={`${x - S * 0.45},${y + S * 0.1} ${x - S * 0.45 - 5},${y + S * 0.1 + 8.5} ${x - S * 0.45 + 5},${y + S * 0.1 + 8.5}`} />}
      {shown && hex.gasGiant && <circle className="hex-giant" cx={x + S * 0.45} cy={y - S * 0.12} r={3.2} />}
      {hex.marked && <circle className="hex-marked" cx={x + S * 0.45} cy={y + S * 0.18} r={2.8} />}
      {hex.ship && (
        // Das Schiff der Gruppe steht hier, in einem anderen System als sie (QoL 2026-11-29): gelb wie auf dem Globus.
        <g className="hex-ship" aria-hidden="true">
          <circle cx={x - S * 0.5} cy={y + S * 0.3} r={7} />
          <path d={`M${x - S * 0.5} ${y + S * 0.3 - 4}l3.3 7h-6.6z`} />
        </g>
      )}
      {hex.mission && (
        <g className="hex-mission" aria-hidden="true">
          <line x1={x + S * 0.66} y1={y + S * 0.34} x2={x + S * 0.66} y2={y - S * 0.04} />
          <path d={`M${x + S * 0.66} ${y - S * 0.04}h${S * 0.22}l${-S * 0.06} ${S * 0.08} ${S * 0.06} ${S * 0.08}h${-S * 0.22}z`} />
        </g>
      )}
      {shown && hex.state === 'world' && hex.name && (
        <text className={detailed ? 'hex-name small' : 'hex-name'} x={x} y={detailed ? middle + 9 : y + S * 0.62}>
          {shortName(hex.name, (hex.population ?? 0) >= 9)}
        </text>
      )}
      {detailed && (
        <text className="hex-uwp" x={x} y={middle + 19}>
          {hex.uwp}
        </text>
      )}
      {detailed && detail === 2 && hex.trade.length > 0 && (
        <text className="hex-trade" x={x} y={middle + 27.5}>
          {hex.trade.join(' ')}
        </text>
      )}
    </g>
  );
},
(a, b) => a.selected === b.selected && a.disabled === b.disabled && a.detail === b.detail && a.here === b.here && a.opens === b.opens && sameHex(a.hex, b.hex));

/**
 * Unten im Sektor: das gewählte Feld. Ist es nicht erzeugt, würfelt der Knopf das Vorkommen; die
 * Würfel rollen hier, nicht auf der Weltkarte. Gibt es eine Welt, geht es mit „Welt erschaffen“ auf
 * die Weltkarte.
 */
function SectorDock({
  selected,
  rolled,
  rolling,
  skips,
  onRoll,
  onSettled,
}: {
  selected: SelectedHexView;
  rolled: boolean;
  rolling: boolean;
  skips: number;
  onRoll: () => void;
  onSettled: () => void;
}) {
  const game = useGame();
  const line = selected.occurrence;
  return (
    <div className="generation-dock sector-dock" aria-label={`Feld ${selected.id}`}>
      <div className="sector-dock-head" data-tray-peek>
        <span className="kicker">
          Feld {selected.id} <span className="sector-dock-subsector">· {selected.subsector}</span>
        </span>
        <button type="button" className="icon-button" aria-label="Feld abwählen" onClick={() => game.clearHex()}>
          <CloseIcon />
        </button>
      </div>
      {line && <RollStage key={line.index} line={line} animate={rolled && animated()} onSettled={onSettled} skips={skips} />}
      {selected.state === 'open' && (
        <HoldButton className="roll generation-main" onPress={onRoll} onHold={() => game.runOccurrence()}>
          <DiceIcon />
          <span>
            Vorkommen würfeln
            <span className="small-label">1W6 · Welt bei {selected.target}+</span>
          </span>
        </HoldButton>
      )}
      {!rolling && selected.state === 'empty' && <p className="generation-prompt">Kein System in diesem Feld</p>}
      {!rolling && (selected.state === 'pending' || selected.state === 'world') && (
        // Lange drücken lässt die Welt gleich bis zum Namen durchlaufen (Owner, 30. November 2026).
        <HoldButton className="primary" hint="Lange drücken: die ganze Welt durchwürfeln" onPress={() => game.chooseHex(selected.column, selected.row)} onHold={() => game.createWorld(selected.column, selected.row)}>
          Welt erschaffen
        </HoldButton>
      )}
      {selected.error && (
        <p className="error" role="alert">
          {selected.error}
        </p>
      )}
    </div>
  );
}

/**
 * Wie weit die Karte sich vergrößern lässt: bis zum Vierfachen eines Subsektors. Verkleinern geht,
 * bis der ganze Sektor zu sehen ist (`allZoom`, hängt von der Fläche ab).
 */
const MAX_ZOOM = 4;
const ZOOM_STEP = 1.5;
/** Erst ab so vielen Pixeln wird aus einem Tippen ein Verschieben. */
const PAN_FROM = 4;

/** Wohin die Karte schaut: die Mitte in Einheiten der Zeichnung und der Zoom (1 = ein Subsektor füllt die Fläche). */
interface MapView {
  readonly cx: number;
  readonly cy: number;
  readonly zoom: number;
}

/**
 * Die Karte wie in einer Karten-App: Sie füllt ihre Fläche ohne Bildlaufleisten; bei Zoom 1 ist ein
 * Subsektor zu sehen (nach Breite oder Höhe, was knapper ist), zu Beginn der um `start`; ganz
 * verkleinert der ganze Sektor (2026-12-11). Mit zwei Fingern, dem Mausrad
 * oder mit + und − zoomen, mit einem Finger oder der gehaltenen Maustaste verschieben; der Punkt
 * unter Fingern bzw. Cursor (bei den Knöpfen die Mitte) bleibt dabei stehen. Gezeichnet wird über den
 * Ausschnitt der Zeichnung (`viewBox`); als Grundkarte (`fill`) reicht sie über ihre Fläche hinaus
 * unter Leiste und Ziehblatt und lässt sich auch bei Zoom 1 verschieben; das Ziehblatt schiebt sich
 * darüber, ohne dass sie Größe oder Lage ändert. Ein neu gewähltes Feld (`focus`), das danach unter dem
 * Ziehblatt oder unter dem Rand läge, holt sie in die Mitte der sichtbaren Fläche, gleitend.
 * Reine Darstellung: Zoom und Ausschnitt gehören der Ansicht.
 */
function ZoomableMap({
  fill,
  focus,
  start,
  children,
}: {
  fill: boolean;
  /** Das gewählte Feld und seine Mitte in Einheiten der Zeichnung. */
  focus?: { readonly id: string; readonly x: number; readonly y: number } | undefined;
  /** Wohin die Karte beim Öffnen schaut, in Einheiten der Zeichnung. */
  start: { readonly x: number; readonly y: number };
  /** Zeichnet die Felder: wie groß eine Einheit gerade ist und welcher Ausschnitt zu sehen ist. */
  children: (pixelsPerUnit: number, shown: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(el);
    return () => observer?.disconnect();
  }, []);
  const [view, setView] = useState<MapView>({ cx: start.x, cy: start.y, zoom: 1 });
  // Wechselt der Subsektor der Gruppe (andere Kampagne, Sprung über seinen Rand), schaut die Karte
  // dorthin; Verschieben und Zoomen dazwischen bleiben, wie sie sind.
  const [startedAt, setStartedAt] = useState(start);
  if (startedAt.x !== start.x || startedAt.y !== start.y) {
    setStartedAt(start);
    setView({ cx: start.x, cy: start.y, zoom: view.zoom });
  }
  // Einheiten der Zeichnung je Bildschirmpixel bei Zoom 1: Ein Subsektor passt hinein.
  const ready = size.w > 0 && size.h > 0;
  const fit = ready ? Math.max(SUB_WIDTH / size.w, SUB_HEIGHT / size.h) : 1;
  // Ganz verkleinert passt der ganze Sektor hinein.
  const allZoom = ready ? fit / Math.max(WIDTH / size.w, HEIGHT / size.h) : 1;
  const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(allZoom, zoom));
  /** Hält die Karte im Bild: Ist der Ausschnitt breiter (höher) als die Karte, steht sie in der Mitte. */
  const bounded = (v: MapView): MapView => {
    const zoom = clampZoom(v.zoom);
    const upp = fit / zoom;
    // Als Grundkarte frei verschiebbar, auch bei Zoom 1, solange die Mitte des Ausschnitts auf der Karte
    // liegt: So holt man Reihen unter dem Ziehblatt hervor, wie auf dem Globus.
    if (fill) return { zoom, cx: Math.min(WIDTH, Math.max(0, v.cx)), cy: Math.min(HEIGHT, Math.max(0, v.cy)) };
    const half = (span: number, full: number, c: number) => (span >= full ? full / 2 : Math.min(full - span / 2, Math.max(span / 2, c)));
    return { zoom, cx: half(size.w * upp, WIDTH, v.cx), cy: half(size.h * upp, HEIGHT, v.cy) };
  };
  const shown = bounded(view);
  const upp = fit / shown.zoom;
  const area = ready ? { x: shown.cx - (size.w * upp) / 2, y: shown.cy - (size.h * upp) / 2, w: size.w * upp, h: size.h * upp } : { x: start.x - SUB_WIDTH / 2, y: start.y - SUB_HEIGHT / 2, w: SUB_WIDTH, h: SUB_HEIGHT };
  const viewBox = `${area.x.toFixed(2)} ${area.y.toFixed(2)} ${area.w.toFixed(2)} ${area.h.toFixed(2)}`;

  /** Zoomt um einen Faktor; der Punkt (px, py) im Ausschnitt bleibt stehen. */
  const zoomAt = (from: MapView, zoom: number, px: number, py: number): MapView => {
    const base = bounded(from);
    const before = fit / base.zoom;
    const after = fit / clampZoom(zoom);
    const ox = px - size.w / 2;
    const oy = py - size.h / 2;
    return bounded({ zoom, cx: base.cx + ox * before - ox * after, cy: base.cy + oy * before - oy * after });
  };

  // Die neuesten Werte für die Fenster-Listener während einer Geste und für das Mausrad.
  const latest = useRef({ view: shown, zoomAt, bounded, upp });
  useEffect(() => {
    latest.current = { view: shown, zoomAt, bounded, upp };
  });

  // Ein neu gewähltes Feld sichtbar halten. Das Ziehblatt fährt dafür erst hoch (der Controller stellt
  // die Stufe, das Blatt rechnet seine Höhe); danach steht seine Oberkante in `--tray-h`.
  const glide = useRef(0);
  const focusId = focus?.id;
  useEffect(() => {
    if (!focus) return;
    const timer = window.setTimeout(() => {
      const el = box.current;
      if (!el) return;
      const { view: v, bounded: bound, upp: perPixel } = latest.current;
      const r = el.getBoundingClientRect();
      const above = r.top;
      const below = Math.min(r.bottom, trayTop(el));
      // Steht das Blatt ganz oben, ist von der Karte kaum etwas zu sehen; dann bleibt sie, wie sie ist.
      if (below - above < 120) return;
      const margin = H / perPixel + 12;
      const x = r.left + r.width / 2 + (focus.x - v.cx) / perPixel;
      const y = r.top + r.height / 2 + (focus.y - v.cy) / perPixel;
      if (y >= above + margin && y <= below - margin && x >= r.left + margin && x <= r.right - margin) return;
      const goal = bound({ zoom: v.zoom, cx: x < r.left + margin || x > r.right - margin ? focus.x : v.cx, cy: focus.y - ((above + below) / 2 - (r.top + r.height / 2)) * perPixel });
      const from = v;
      const begun = performance.now();
      cancelAnimationFrame(glide.current);
      const frame = (now: number) => {
        const t = Math.min(1, (now - begun) / 320);
        const e = 1 - (1 - t) ** 3;
        setView({ zoom: from.zoom, cx: from.cx + (goal.cx - from.cx) * e, cy: from.cy + (goal.cy - from.cy) * e });
        if (t < 1) glide.current = requestAnimationFrame(frame);
      };
      glide.current = requestAnimationFrame(frame);
    }, 90);
    return () => window.clearTimeout(timer);
    // Nur ein neu gewähltes Feld zählt, nicht jede neue Zeichnung desselben.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId]);
  useEffect(() => () => cancelAnimationFrame(glide.current), []);

  // Verschieben und Kneifen: verfolgt am Fenster, damit die Geste weiterläuft, wenn der Finger die Fläche verlässt.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const swallowClick = useRef(false);
  const gesture = useRef<{ start: MapView; x: number; y: number; dist?: number; moved: boolean }>({ start: shown, x: 0, y: 0, moved: false });
  const local = (x: number, y: number) => {
    const r = box.current!.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  };
  const begin = () => {
    const pts = [...pointers.current.values()];
    const moved = gesture.current.moved;
    if (pts.length >= 2) {
      const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
      gesture.current = { start: latest.current.view, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), moved };
    } else if (pts.length === 1) gesture.current = { start: latest.current.view, x: pts[0]!.x, y: pts[0]!.y, moved };
  };
  const onMove = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const pts = [...pointers.current.values()];
    const { upp: perPixel } = latest.current;
    if (pts.length >= 2 && g.dist) {
      const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const zoom = g.start.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist);
      const at = local(g.x, g.y);
      const zoomed = latest.current.zoomAt(g.start, zoom, at.x, at.y);
      const after = fit / clampZoom(zoom);
      g.moved = true;
      setView(latest.current.bounded({ ...zoomed, cx: zoomed.cx - (mid.x - g.x) * after, cy: zoomed.cy - (mid.y - g.y) * after }));
      return;
    }
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) < PAN_FROM) return;
    g.moved = true;
    setView(latest.current.bounded({ ...g.start, cx: g.start.cx - dx * perPixel, cy: g.start.cy - dy * perPixel }));
  };
  const onUp = (e: PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    if (pointers.current.size > 0) return begin();
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    if (!gesture.current.moved) return;
    swallowClick.current = true;
    window.setTimeout(() => (swallowClick.current = false), 0);
  };
  useEffect(
    () => () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    },
    // Die Listener hängen nur während einer Geste; beim Abbau der Karte gehen sie mit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Das Mausrad zoomt am Cursor; ein eigener Listener, weil React das Rad passiv registriert und es
  // ohne preventDefault an die Seite durchreichen würde.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const { view: v, zoomAt: at } = latest.current;
      setView(at(v, v.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX - r.left, e.clientY - r.top));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const zoomButton = (factor: number) => setView(zoomAt(shown, shown.zoom * factor, size.w / 2, size.h / 2));

  return (
    <div className="sector-zoom-frame">
      <div
        ref={box}
        className="sector-viewport"
        style={fill ? undefined : ({ '--ratio': `${SUB_WIDTH.toFixed(1)} / ${SUB_HEIGHT.toFixed(1)}` } as CSSProperties)}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          cancelAnimationFrame(glide.current);
          const first = pointers.current.size === 0;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (first) gesture.current.moved = false;
          begin();
          if (!first) return;
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onUp);
        }}
        onClickCapture={(e) => {
          if (!swallowClick.current) return;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <svg className="sector-map" viewBox={viewBox} preserveAspectRatio="xMidYMid meet" role="group" aria-label="Karte des Sektors">
          {children(1 / upp, area)}
        </svg>
      </div>
      {/* Als Grundkarte stehen dort die Knöpfe der Zoomstufen (2026-12-07); gezoomt wird mit Gesten und Mausrad. */}
      {!fill && (
        <div className="sector-zoom" role="group" aria-label="Zoom">
          <button type="button" className="icon-button" aria-label="Verkleinern" disabled={shown.zoom <= allZoom} onClick={() => zoomButton(1 / ZOOM_STEP)}>
            −
          </button>
          <button type="button" className="icon-button" aria-label="Vergrößern" disabled={shown.zoom >= MAX_ZOOM} onClick={() => zoomButton(ZOOM_STEP)}>
            +
          </button>
        </div>
      )}
    </div>
  );
}

/** In Blöcken von so vielen Spalten und Zeilen kommen Felder auf die Karte oder gehen. */
const BLOCK_COLUMNS = 4;
const BLOCK_ROWS = 5;

/**
 * Welche Felder gezeichnet werden (2026-12-11): die im Ausschnitt und ein Rand von einem Viertel
 * seiner Größe ringsum, auf ganze Blöcke gerundet, damit beim Verschieben nicht jedes Bild Felder
 * kommen und gehen. Ein ganzer Sektor hat 1280 Felder; alle zu zeichnen kostete jedes Bild beim
 * Verschieben über 150 ms.
 */
function drawnRange(area: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }): { c0: number; c1: number; r0: number; r1: number } {
  const column = (x: number) => (x - PAD - S) / (1.5 * S) + 1;
  const row = (y: number) => (y - PAD - H) / (2 * H) + 1;
  const mx = area.w / 4 + S;
  const my = area.h / 4 + 2 * H;
  const down = (v: number, block: number) => Math.floor((v - 1) / block) * block + 1;
  const up = (v: number, block: number) => Math.ceil(v / block) * block;
  return {
    c0: down(Math.floor(column(area.x - mx)), BLOCK_COLUMNS),
    c1: up(Math.ceil(column(area.x + area.w + mx)), BLOCK_COLUMNS),
    r0: down(Math.floor(row(area.y - my)), BLOCK_ROWS),
    r1: up(Math.ceil(row(area.y + area.h + my)), BLOCK_ROWS),
  };
}

/**
 * Wohin die Karte beim Öffnen schaut (2026-12-11): auf den Subsektor des Aufenthaltsorts, sonst des
 * gewählten Feldes, sonst der ersten Welt, sonst den Subsektor links oben.
 */
function startOf(view: Snapshot, marked: { readonly column: number; readonly row: number } | undefined): { x: number; y: number } {
  const here = view.location === undefined ? undefined : view.sector.find((h) => h.id === view.location?.slice(0, 4));
  const at = here ?? marked ?? view.worlds[0];
  return at ? subsectorCenter(at.column, at.row) : subsectorCenter(1, 1);
}

/**
 * Der Sektor: 32 × 40 Felder, 16 Subsektoren wie TAS Form 6. Ein nicht erzeugtes Feld (dunkel) antippen wählt es;
 * unten würfelt man dann das Vorkommen. Eine Welt antippen öffnet ihre Weltkarte, auch eine, die
 * noch entsteht. Die Karte füllt ihre Fläche; Welten und Legende klappen oben über ihr auf. Während
 * die Würfel rollen, zeigt die Karte noch den Stand davor. Als Grundkarte (`fill`) reicht sie über die
 * ganze Fläche, die Leiste schwebt darüber, und das gewählte Feld steht im Ziehblatt bzw. im Panel neben
 * dem Log.
 */
export function SectorScreen({ view, heading, fill = false, dockTo = null }: { view: Snapshot; heading?: string; fill?: boolean; /** Wohin das gewählte Feld gehört, wenn der Sektor die Grundkarte ist. */ dockTo?: Element | null }) {
  // Als Grundkarte führt ein Knopf zum Globus des Aufenthaltsorts (nicht beim Wählen für die Erschaffung).
  // Der Aufenthaltsort kann eine Nebenwelt sein (0405-3); der Knopf führt zu ihrem Feld und ihrer Weltkarte.
  const here = view.picking ? undefined : view.worlds.find((w) => w.id === view.location || view.location?.startsWith(`${w.id}-`));
  const game = useGame();
  // Das Feld, dessen Vorkommen hier gerade gewürfelt wurde, und ob sein Ergebnis schon feststeht.
  const [rolled, setRolled] = useState<string>();
  const [settled, setSettled] = useState<string>();
  const selected = view.selected;
  // Markiert ist das gewählte Feld oder die Welt, deren Weltkarte im Ziehblatt steht, wie das
  // angetippte Feld auf dem Globus; die Karte holt es über das Blatt.
  const worldId = view.world?.id;
  const marked = selected ?? (worldId === undefined ? undefined : view.sector.find((h) => h.id === worldId));
  const rolling = rolled !== undefined && rolled === selected?.id && settled !== rolled && selected.occurrence !== undefined && animated();
  const [shown, setShown] = useState(view.sector);
  if (!rolling && shown !== view.sector) setShown(view.sector);
  const sector = rolling ? shown : view.sector;
  // Ein Tippen irgendwo, solange der Würfel rollt, springt zum Ergebnis; der Zähler sagt es der Bühne.
  const [skips, setSkips] = useState(0);
  const dock = selected && (
    <SectorDock
      key={selected.id}
      selected={selected}
      rolled={rolled === selected.id}
      rolling={rolling}
      skips={skips}
      onRoll={() => {
        setRolled(selected.id);
        setSettled(undefined);
        game.rollOccurrence();
      }}
      onSettled={() => setSettled(selected.id)}
    />
  );
  // Welche Liste oben über der Karte aufgeklappt ist, wie im Globus; reine Darstellung.
  const [panel, setPanel] = useState<'worlds' | 'legend' | undefined>(undefined);
  const toggle = (p: 'worlds' | 'legend') => setPanel(panel === p ? undefined : p);
  // Welcher Kurzdialog zu Sektor bzw. Subsektor offen ist; reine Darstellung.
  const [editing, setEditing] = useState<string>();
  const info = view.sectorInfo;
  const editedSubsector = info.subsectors.find((s) => s.letter === editing);
  return (
    <div
      className="screen"
      onClickCapture={(e) => {
        if (!rolling) return;
        e.stopPropagation();
        e.preventDefault();
        setSkips((n) => n + 1);
      }}
    >
      <section className="scroll sector" aria-labelledby="sector-title">
        <div className={view.shipAway && !view.picking ? 'sector-bar with-ship' : 'sector-bar'}>
          <h2 id="sector-title" className="section-title">
            {heading ?? info.name ?? 'Sektor'}
          </h2>
          {view.worlds.length > 0 && (
            <button type="button" className={panel === 'worlds' ? 'globe-chip on' : 'globe-chip'} aria-expanded={panel === 'worlds'} onClick={() => toggle('worlds')}>
              Welten {view.worlds.length} ▾
            </button>
          )}
          <button type="button" className={panel === 'legend' ? 'globe-chip on' : 'globe-chip'} aria-expanded={panel === 'legend'} onClick={() => toggle('legend')}>
            Legende ▾
          </button>
          {here && (
            <button type="button" className="globe-round globe-locate sector-locate" aria-label={`Aufenthaltsort ${here.name}, Globus öffnen`} title={`Zur Gruppe: ${here.name}`} onClick={() => withLoading('Welt wird aufgebaut …', () => game.openGlobeAt(here.column, here.row, view.location))}>
              <LocateIcon />
            </button>
          )}
          {view.shipAway && !view.picking && (
            // Zum Schiff (QoL 2026-11-29): öffnet seine Welt, auf ihrer Welt mit dem Globus beim Schiff.
            <button type="button" className="globe-round globe-to-ship sector-locate" aria-label="Zum Schiff" title={view.shipAway} onClick={() => withLoading('Welt wird aufgebaut …', () => game.goToShip())}>
              <ShipIcon />
            </button>
          )}
        </div>
        <div className="sector-body">
          <ZoomableMap fill={fill} focus={fill && marked ? { id: marked.id, ...center(marked.column, marked.row) } : undefined} start={startOf(view, marked)}>
            {(pixelsPerUnit, area) => {
              const { c0, c1, r0, r1 } = drawnRange(area);
              const detail = detailAt(pixelsPerUnit);
              return <>
                {sector.filter((hex) => hex.column >= c0 && hex.column <= c1 && hex.row >= r0 && hex.row <= r1).map((hex) => <HexCell key={hex.id} hex={hex} selected={hex.id === marked?.id} disabled={rolling} detail={detail} here={hex.id === view.location} opens={!view.picking} />)}
                <SubsectorMarks info={info} far={detail < 0} onOpen={view.picking ? undefined : setEditing} />
                <ReachLines sector={sector} />
              </>;
            }}
          </ZoomableMap>
          {panel === 'legend' && (
            <div className="sector-panel" role="region" aria-label="Legende">
              <p className="sector-legend small-label">
                Dunkle Felder sind nicht erzeugt: antippen, dann unten das Vorkommen würfeln. Helle ohne Zeichen sind leer. Eine Welt antippen zeigt ihre Werte, doppelt antippen öffnet sie. Das Bild zeigt die Welt: Größe, Atmosphäre als Leuchten, Wasser und Land, Lichter der Städte, ab TL 8 Umlaufbahnen. ★ Marinebasis, ▲ Scoutbasis, • rechts oben Gasriese. Die goldene Linie umschließt die Felder, die das eigene Schiff von hier aus erreicht.
              </p>
            </div>
          )}
          {info.error && (
            <div className="sector-panel" role="region" aria-label="Sektor">
              <p className="error" role="alert">
                {info.error}
              </p>
            </div>
          )}
          {panel === 'worlds' && view.worlds.length > 0 && (
            <div className="sector-panel" role="region" aria-label="Welten">
              <ul className="world-list">
                {view.worlds.map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPanel(undefined);
                        game.chooseHex(w.column, w.row);
                      }}
                    >
                      <span className="world-list-name">{w.name}</span>
                      <span className="mono world-list-hex">{w.id}</span>
                      <span className="mono world-list-uwp">{w.uwp}</span>
                      <span className="mono world-list-bases">{w.bases}</span>
                      <span className="world-list-trade">
                        {[...w.trade, ...(w.gasGiant ? ['G'] : [])].join(' ')}
                      </span>
                      {w.id === view.location && <span className="world-list-here">Die Gruppe ist hier</span>}
                      {w.note && <span className="world-list-note">{w.note}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
      {/* Als Grundkarte steht das gewählte Feld im Ziehblatt bzw. in der Seitenspalte, an der Stelle,
          die die App dafür freihält (`dockTo`); Würfel und Zustand bleiben hier. */}
      {dock && (fill ? dockTo && createPortal(dock, dockTo) : dock)}
      {editing === 'sector' && <SectorNameSheet info={info} onClose={() => setEditing(undefined)} />}
      {editedSubsector && <SubsectorSheet key={editedSubsector.letter} info={info} subsector={editedSubsector} onClose={() => setEditing(undefined)} onSector={() => setEditing('sector')} />}
    </div>
  );
}

/**
 * Die Karte über der Charaktererschaffung, um die Heimatwelt oder die Welt eines Terms zu wählen:
 * Eine fertige Welt antippen wählt sie; ein freies Feld antippen, Vorkommen würfeln und die Welt
 * erschaffen wählt die neue Welt, sobald sie ihren Namen hat.
 */
export function SectorPicker({ view, title }: { view: Snapshot; title: string }) {
  const game = useGame();
  return (
    <div className="overlay">
      <section className="sheet sector-picker" role="dialog" aria-modal="true" aria-labelledby="picker-title">
        <div className="sheet-head centered">
          <h2 id="picker-title">{title}</h2>
          <button data-escape type="button" className="icon-button" aria-label="Zurück zur Erschaffung" onClick={() => game.closePicker()}>
            <CloseIcon />
          </button>
        </div>
        <SectorScreen view={view} heading="Welt antippen oder freies Feld wählen" />
      </section>
    </div>
  );
}
