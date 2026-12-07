import {
  dockBlocker,
  dockPlan,
  dockableCraft,
  highportDockBlocker,
  highportPlan,
  stationAt,
  stationAtWorld,
  stationOf,
  launchableCraft,
  flightStartBlocker,
  LANDING_KMS,
  BAND_KM,
  elapsedOf,
  flightTime,
  dayStart,
  G_KMS2,
  gravityAt,
  hexById,
  hexIdOfWorld,
  isWorld,
  jumpLimitsOf,
  lengthOf,
  maxGOf,
  moonAt,
  originAt,
  previewOf,
  radiusOf,
  ROUND_STEPS,
  roundStepsOf,
  sceneOf,
  shipDesignOf,
  STEP_SECONDS,
  thrustMarks,
  worldById,
  type Campaign,
  type Hex,
  type Scene,
  type ThrustMark,
  type TrackPoint,
  type Vec,
  type World,
  encounterBlocker,
  battleRunning,
  encounterColumn,
  ref,
  designOfUnit,
  damageOfUnit,
  nameOfUnit,
  bandOf,
  spaceRangeDm,
  lineOfSight,
  laserCountOf,
  fireBlocker,
  firePreview,
  hardpointBlocker,
  damageControlBlocker,
  DAMAGE_CONTROL_TARGET,
  engineerOf,
  patchableHits,
  hardpointsOf,
  phaseOf,
  partyIndexOf,
  coastOf,
  reachPerG,
  landBlocker,
  landForced,
  quietFlight,
  nearestLanding,
  shipWeaponOf,
  departureBlocker,
  departureOf,
  isVessel,
  launchBlocker,
  reloadBlocker,
  magazinesOf,
  readyOf,
  targetOf as missileTargetOf,
  turretsOfUnit,
  SAND_RADIUS_KM,
  SAND_ROUNDS,
} from '../model';
import { worldName } from './generation-view';
import { systemLook, type WorldLook } from './world-view';
import { dmLines, hitZoneNames, intentNames, type DmLine } from './time-view';

/** Was die Laser des Schiffs `from` auf die Einheit `index` jetzt bräuchten; `turret` beschränkt es auf einen Hardpoint. */
function fireLines(campaign: Campaign, from: number, index: number, turret?: number): SpaceUnitView['fire'] {
  const preview = firePreview(campaign, from, index, turret);
  if (preview === undefined) return [];
  return preview.weapons.map((w) => ({ weapon: shipWeaponOf(w.weapon).name, count: w.count, parts: dmLines(w.parts, preview.bands, preview.computerHits), dm: w.dm, need: w.need }));
}

/** Die offene Raumkarte im Zustand des Controllers: die Welt, ein gezogener (noch nicht gesetzter) Schubvektor und die letzte Wiedergabe. */
export interface OpenSpace {
  readonly world: string;
  /** Das angetippte fremde Schiff, auf das die Hardpoints zielen (2026-11-23); sonst das erste, das kämpft. */
  readonly target?: number;
  /** Der Schubvektor, den der Finger gerade zieht; erst beim Loslassen wird er gesetzt (`setThrust`). */
  readonly aim?: { readonly unit: number; readonly thrust: Vec | undefined; readonly snap?: ThrustMark['name'] };
  /** „Schub steuern“ ist aus (2026-12-07h): Ein Finger im Zielkreis setzt keinen Schub, er wählt Welten, verschiebt und zoomt. */
  readonly steerOff?: boolean;
  /**
   * Die letzte Raumrunde für die Wiedergabe: Orte aller Einheiten (wie sie in der Szene liegen) alle
   * `every` Schritte ab der Zeit `t`; `round` ist die Runde danach.
   */
  readonly run?: { readonly round: number; readonly t: number; readonly every: number; readonly frames: readonly (readonly Vec[])[] };
  /** Die Weltkarte einer Welt liegt über dem Flug (2026-12-07e), an einer Welt der Szene mit „Landen“ (2026-12-07g): ihre Id. */
  readonly card?: string;
}

/** Ein Hardpoint im Kampfblatt (2026-11-23): was dort liegt, was er braucht und warum er stillsteht. */
export interface SpaceHardpointView {
  readonly turret: number;
  readonly name: string;
  /** Die Waffen zusammengefasst, z. B. „2× Pulse Laser“. */
  readonly label: string;
  /** Der nötige Wurf auf das gewählte Ziel, z. B. „5+“; ohne Ziel der DM je Waffe. */
  readonly need: string;
  readonly fired: boolean;
  readonly out: boolean;
  /** Warum der Hardpoint jetzt nicht feuert; `undefined`, wenn er feuern darf. */
  readonly blocker: string | undefined;
}

/** Eine Einheit auf der Raumkarte, wie die View sie zeichnet. */
/** Ein Hardpoint mit Racks oder Sandcastern im Blatt (2026-11-30): Magazin und warum Start oder Nachladen nicht gehen. */
export interface SpaceLauncherView {
  readonly turret: number;
  /** Z. B. „Missile Rack 2/3 · Sandcaster 3/3“. */
  readonly label: string;
  readonly missiles: number;
  readonly sand: number;
  readonly hasRack: boolean;
  readonly hasCaster: boolean;
  /** `undefined`: es geht. */
  readonly missileBlocker: string | undefined;
  readonly sandBlocker: string | undefined;
  readonly reloadBlocker: string | undefined;
  /** Nachladen nur der Racks bzw. nur der Sandcaster (der lange Druck auf die Waffe, 2026-11-30b). */
  readonly reloadMissileBlocker: string | undefined;
  readonly reloadSandBlocker: string | undefined;
}

/** Eine Rakete oder Sandwolke auf der Karte (2026-11-30). */
export interface SpaceOrdnanceView {
  /** Die Stelle in den Einheiten des Systemflugs (für die Bilder der Wiedergabe). */
  readonly index: number;
  readonly kind: 'missile' | 'sand';
  readonly name: string;
  readonly own: boolean;
  readonly position: Vec;
  readonly velocity: Vec;
  /** Sand: Halbmesser der Wolke in km. */
  readonly radius: number;
  /** Rakete: Ziel, übrige G-Runden, abgefangen (nächste Annäherung in km). */
  readonly target: string | undefined;
  readonly burn: number;
  readonly intercept: number | undefined;
  /** Sand: wie viele Raumrunden die Wolke noch hält. */
  readonly rounds: number;
  /** Vom eigenen Schiff aus: Raumbänder und freie Sicht (für das Ziel der Laser). */
  readonly bands: number;
  readonly sight: boolean;
}

/** Die Schadenskontrolle eines eigenen Schiffs im Blatt (2026-11-22d). */
export interface SpaceRepairView {
  readonly engineer: string | undefined;
  readonly skill: number;
  readonly need: number;
  readonly blocker: string | undefined;
  readonly hits: readonly { readonly at: number; readonly label: string }[];
}

export interface SpaceUnitView {
  readonly index: number;
  /** In dieser Einheit sitzt die Gruppe (2026-11-21b); nur sie landet. */
  readonly party: boolean;
  /** Ein Small Craft. */
  readonly craft: boolean;
  readonly name: string;
  readonly designName: string;
  readonly position: Vec;
  readonly velocity: Vec;
  readonly maxG: number;
  /** Der Schubvektor dieser Runde in G (gezogen oder gesetzt); fehlt ohne Schub. */
  readonly thrust: Vec | undefined;
  readonly thrustG: number;
  /** Woran er eingerastet ist. */
  readonly snap: ThrustMark['name'] | undefined;
  readonly crashed: boolean;
  readonly track: readonly TrackPoint[];
  /** Bahnvorschau: diese Runde mit Schub, danach fünf ohne; `impact` = Raumrunde ab jetzt, in der sie aufschlüge. */
  /** `landing`: in welcher Raumrunde ab jetzt sie langsam aufsetzte und wo (Owner, 21. November 2026). */
  /** `landing.skims`: am Gasriesen, das Schiff schöpft dort (2026-11-21f). */
  readonly preview: { readonly now: readonly Vec[]; readonly after: readonly Vec[]; readonly impact: number | undefined; readonly landing: { readonly round: number; readonly name: string; readonly skims: boolean } | undefined };
  /** Treibstoff im Tank, davon unraffiniert, und was der Tank fasst, in Tonnen. */
  readonly fuel: number;
  readonly unrefined: number;
  readonly fuelMax: number;
  /** Stromlinienförmig: kann an einem Gasriesen schöpfen (SR 32). */
  readonly streamlined: boolean;
  /** Raumkampf (2026-11-21h): ein fremdes Schiff, seine Absicht (fehlt beim Wrack), der Schaden als Trefferzonen. */
  readonly foe: boolean;
  readonly intent: string | undefined;
  readonly wreck: boolean;
  readonly damage: readonly string[];
  /**
   * Schadenskontrolle eines eigenen Schiffs (SR 42, 2026-11-22d): der Engineer mit Fertigkeit, was auf
   * 2W6 nötig ist, warum es gerade nicht geht, und die Treffer, die sich flicken lassen. Fehlt bei
   * fremden Schiffen und ohne Treffer, die sich flicken lassen.
   */
  readonly repair: SpaceRepairView | undefined;
  /** Laser, die noch feuern können; welche Hardpoints in dieser Raumrunde schon gefeuert haben (2026-11-21i, 2026-11-23). */
  readonly lasers: number;
  readonly firedTurrets: readonly number[];
  /** Die Nummer auf der Karte und im Blatt: M1, M2 … bei eigenen Schiffen, F1, F2 … bei fremden (2026-11-23). */
  readonly mark: string;
  /** Die Hardpoints des Schiffs mit Waffen und Stand (2026-11-23); ein fremdes Schiff hat keine im Blatt. */
  readonly hardpoints: readonly SpaceHardpointView[];
  /** Hardpoints mit Racks oder Sandcastern (2026-11-30); ein fremdes Schiff hat keine im Blatt. */
  readonly launchers: readonly SpaceLauncherView[];
  /** Munition: schussbereit und im Vorrat (2026-11-30). */
  readonly ready: { readonly missiles: number; readonly sand: number };
  readonly stock: { readonly missiles: number; readonly sand: number };
  /** Bei einem fremden Schiff: warum das eigene Schiff jetzt nicht auf es feuern kann (`undefined`: es kann). */
  readonly fireBlocker: string | undefined;
  /** Bei einem fremden Schiff: was die Laser des eigenen Schiffs jetzt bräuchten, je Waffe mit DMs und Zielwert auf 2W6 (2026-11-21i). */
  readonly fire: readonly { readonly weapon: string; readonly count: number; readonly parts: readonly DmLine[]; readonly dm: number; readonly need: number }[];
  /** Vom eigenen Schiff aus: Entfernung in Raumbändern, DM der Entfernung und ob die Sichtlinie frei ist. */
  readonly bands: number;
  readonly rangeDm: number;
  readonly sight: boolean;
  readonly marks: readonly ThrustMark[];
  /** km/s gegenüber der Welt der Raumkarte. */
  readonly speed: number;
  /** km über der Oberfläche der Welt; ohne Körper der Abstand zu ihrer Mitte. */
  readonly altitude: number;
  /** Schwerkraft am Ort in G, von allen Körpern zusammen. */
  readonly gravity: number;
  /** Zieleingabe (2026-11-22): wo die Einheit am Ende der Raumrunde ohne Schub stünde (von der Welt aus gesehen) und wie weit der höchste Schub den Endpunkt verschiebt, in km. */
  readonly coast: Vec;
  readonly reach: number;
}

/** Ein Körper auf der Raumkarte außer der Welt selbst: die Mitte (wenn die Welt ein Mond ist) und die Monde. */
export interface SpaceBodyView {
  readonly id: string;
  readonly name: string;
  readonly look: WorldLook | undefined;
  readonly radius: number;
  /** Wo er jetzt steht, von der Welt aus gesehen. */
  readonly position: Vec;
  /** Seine Bahn als Kreis um `around` (von der Welt aus gesehen) mit diesem Halbmesser; die Mitte hat keine. */
  readonly orbit: { readonly around: Vec; readonly distance: number } | undefined;
  /** Während der Wiedergabe der letzten Raumrunde: seine Orte, ein Bild je Bild der Einheiten. */
  readonly frames: readonly Vec[] | undefined;
}

/** Die Raumkarte einer Welt (Domänenmodell 2026-11-18c, mit Monden 2026-11-18d). */
export interface SpaceView {
  /** Die Welt der Raumkarte; sie steht immer in der Mitte, alles andere ist von ihr aus gesehen. */
  readonly world: { readonly id: string; readonly name: string; readonly look: WorldLook; readonly radius: number | undefined; /** Ein Gasriese: Dort schöpft man (2026-11-21f). */ readonly giant: boolean };
  /** Die übrigen Körper: der Gasriese, um den die Welt kreist, und die Monde. */
  readonly bodies: readonly SpaceBodyView[];
  /** Ringe: Bänder um `around` von `inner` bis `outer` km. */
  readonly rings: readonly { readonly id: string; readonly around: Vec; readonly inner: number; readonly outer: number }[];
  /** Sprunggrenzen: Abstand von der Mitte in km und der DM auf den Fehlsprung innerhalb davon. */
  readonly jumpLimits: readonly { readonly km: number; readonly dm: number }[];
  /** Ein Raumband in km, für die Ringe um die Einheit. */
  readonly band: number;
  /** Die Gruppe ist auf dieser Welt. */
  readonly here: boolean;
  /** Welche Raumkarten der Knopf „Raum“ anbietet: die Hauptwelt und jeder Gasriese des Systems. */
  readonly choices: readonly { readonly id: string; readonly name: string }[];
  /** Warum hier kein Systemflug beginnen kann; fehlt, wenn er kann (oder schon läuft). */
  readonly startBlocker: string | undefined;
  /** Bis zu dieser Geschwindigkeit gegenüber der Oberfläche ist Aufsetzen eine Landung, in km/s. */
  readonly landingKms: number;
  readonly flight:
    | {
        readonly round: number;
        /** Länge der laufenden Raumrunde in Sekunden: 1.000, ohne Begegnung 10.000 (2026-12-07e). */
        readonly roundSeconds: number;
        /** Schalter „Schnell“ (2026-12-07i): ob ohne Begegnung die schnelle Raumrunde gewählt ist, und warum er gerade nichts ändert. */
        readonly fast: boolean;
        readonly fastBlocker: string | undefined;
        /** Ob ein Finger im Zielkreis den Schub steuert (Schalter „Schub steuern“ in der Aktionsleiste, 2026-12-07h). */
        readonly steer: boolean;
        /** „Landen“ im Bereich Schiff: auf der Welt der Szene, die am schnellsten erreichbar ist (2026-12-07g). */
        readonly land: LandView;
        /** Die Weltkarte, die über dem Flug offen ist (ein Tipp auf eine Welt, 2026-12-07e); ✕ führt zurück zum Flug. */
        readonly card: string | undefined;
        /** „Landen“ auf der Welt dieser Weltkarte; fehlt, wenn sie nicht zur Szene gehört. */
        readonly cardLand: LandView | undefined;
        /** Phase der Raumrunde im Raumkampf (2026-11-23): Schub wählen oder feuern. */
        readonly phase: 'thrust' | 'fire';
        /** Das gewählte Ziel der Hardpoints (2026-11-23): die Stelle in `units`; ohne fremdes Schiff fehlt es. */
        readonly target: number | undefined;
        /** Dauer des Systemflugs, z. B. „2 h 30 min“. */
        readonly elapsed: string;
        readonly units: readonly SpaceUnitView[];
        /** Die Stelle der Einheit der Gruppe in `units`. */
        readonly party: number;
        /** Beiboote an Bord der Einheit der Gruppe, die sie jetzt aussetzen kann (2026-11-21b). */
        readonly launchable: readonly { readonly id: string; readonly name: string }[];
        /**
         * Das Small Craft, in dem die Gruppe sitzt und das zu seinem Mutterschiff zurückkönnte
         * (2026-11-23, Andockflug 2026-11-23c): Id, Name, warum es jetzt nicht kann (`undefined`: der
         * Knopf „Andocken“ geht), ob es schon näher als 100 km steht (`now`), ob der Andockflug schon
         * läuft (`armed`), und wie viel G bis zum Andockpunkt gegen die höchsten G des Small Craft.
         */
        readonly dock:
          | { readonly id: string; readonly name: string; readonly mother: string; readonly blocker: string | undefined; readonly now: boolean; readonly armed: boolean; readonly g: number; readonly maxG: number }
          | undefined;
        /** Small Craft, die jetzt an ihrem Mutterschiff andocken können (`armed`: ihr Andockflug läuft). */
        readonly dockable: readonly { readonly id: string; readonly name: string; readonly armed: boolean }[];
        /** Sitzt die Gruppe in einem Small Craft, das noch nicht andocken kann: warum nicht. */
        readonly dockHint: string | undefined;
        /**
         * Andocken am Highport (2026-11-28b) mit der Einheit der Gruppe: sein Name, warum es jetzt nicht
         * geht, ob die Einheit schon näher als 100 km ist und ob der Andockflug schon läuft; ohne Highport keins.
         */
        readonly highport: { readonly id: string; readonly name: string; readonly blocker: string | undefined; readonly now: boolean; readonly armed: boolean } | undefined;
        /** Raketen und Sandwolken (2026-11-30). */
        readonly ordnance: readonly SpaceOrdnanceView[];
        /** Die Orte der Einheiten während der letzten Raumrunde, von der Welt aus gesehen. */
        readonly run: { readonly round: number; readonly frames: readonly (readonly Vec[])[] } | undefined;
      }
    | undefined;
  /** Ein Systemflug läuft, aber an einer anderen Welt. */
  readonly elsewhere: string | undefined;
  /** Raumkampf (2026-11-21h): warum gerade kein fremdes Schiff auftauchen kann, ob einer läuft, Spalte der Begegnungstabelle, Entwürfe für „von Hand“. */
  readonly encounterBlocker: string | undefined;
  readonly battle: boolean;
  readonly encounterColumn: string | undefined;
  readonly designs: readonly { readonly id: string; readonly name: string }[];
  /**
   * Die Weiterreise (2026-11-22b): Unterbrach eine Begegnung beim Start eine Reise, der Knopf „Springen
   * nach …“ bzw. „Reisen nach …“, mit dem DM auf den Fehlsprung jetzt und warum es gerade nicht geht.
   */
  readonly departure: { readonly label: string; readonly jump: boolean; readonly blocker: string | undefined } | undefined;
}

function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} min` : `${h} h ${m} min`;
}

const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });

/** Der Name einer Welt des Systems auf der Raumkarte: die Hauptwelt mit ihrem Namen, sonst nach ihrer Art. */
export function bodyName(hex: Hex, world: World): string {
  if (world.name !== undefined) return world.name;
  if (world.id === hex.main) return world.id;
  if (world.kind === 'giant') return world.large ? 'Großer Gasriese' : 'Kleiner Gasriese';
  // Ohne Namen heißt eine Nebenwelt wie auf Weltkarte und im Log nach der Hauptwelt mit ihrer Nummer.
  const main = hex.worlds.find((w) => w.id === hex.main);
  return `${main?.name ?? hex.main} ${world.id.split('-')[1]}`;
}

/**
 * Die Raumkarten, die das Blatt zur Wahl anbietet: die Welt der Weltkarte (jede außer Ringen, Owner,
 * 21. November 2026), die Hauptwelt und jeder Gasriese.
 */
export function spaceChoices(hex: Hex, current?: string): readonly { readonly id: string; readonly name: string }[] {
  return hex.worlds.filter((w) => w.kind !== 'ring' && (w.id === current || w.id === hex.main || w.kind === 'giant')).map((w) => ({ id: w.id, name: bodyName(hex, w) }));
}

/** Die Körper der Szene außer der Welt, von ihr aus gesehen zur Zeit `t`. */
function bodiesOf(hex: Hex, scene: Scene, worldId: string, t: number, run: OpenSpace['run']): readonly SpaceBodyView[] {
  const origin = originAt(scene, worldId, t).position;
  const frameTimes = run ? run.frames.map((_, k) => run.t + k * run.every * STEP_SECONDS) : undefined;
  const result: SpaceBodyView[] = [];
  const center = hex.worlds.find((w) => w.id === scene.center);
  if (center && center.id !== worldId) {
    result.push({
      id: center.id,
      name: bodyName(hex, center),
      look: systemLook(hex, center),
      radius: radiusOf(center) ?? 0,
      position: sub({ x: 0, y: 0 }, origin),
      orbit: undefined,
      frames: frameTimes?.map((ft) => sub({ x: 0, y: 0 }, originAt(scene, worldId, ft).position)),
    });
  }
  // Der Highport (2026-11-28b): ein kleiner Körper auf seiner geostationären Bahn um die Welt.
  const station = stationAtWorld([hex], worldId);
  if (station) {
    const rel = (ft: number) => sub(stationAt(station, ft).position, originAt(scene, worldId, ft).position);
    result.push({ id: 'highport', name: station.name, look: undefined, radius: 0, position: rel(t), orbit: { around: { x: 0, y: 0 }, distance: station.distance }, frames: frameTimes?.map(rel) });
  }
  for (const moon of scene.moons) {
    if (moon.world === worldId) continue;
    const world = hex.worlds.find((w) => w.id === moon.world)!;
    result.push({
      id: moon.world,
      name: bodyName(hex, world),
      look: systemLook(hex, world),
      radius: moon.body?.radius ?? radiusOf(world) ?? 0,
      position: sub(moonAt(moon, t).position, origin),
      orbit: { around: sub({ x: 0, y: 0 }, origin), distance: moon.distance },
      frames: frameTimes?.map((ft) => sub(moonAt(moon, ft).position, originAt(scene, worldId, ft).position)),
    });
  }
  return result;
}

/**
 * Das gewählte Ziel der Hardpoints (2026-11-23): das zuletzt angetippte fremde Schiff, sonst das
 * erste, das kämpft; `undefined` ohne fremdes Schiff.
 */
export function targetIndex(campaign: Campaign, space: OpenSpace): number | undefined {
  const flight = campaign.flight;
  if (flight === undefined) return undefined;
  // Auch eine fremde Rakete kann Ziel der Laser sein (Owner, 30. November 2026).
  const chosen = flight.units.findIndex((u, i) => i === space.target && u.ship === undefined && (isVessel(u) || (u.kind === 'missile' && u.own !== true)) && !u.crashed);
  if (chosen >= 0) return space.target;
  const fighting = flight.units.findIndex((u) => u.ship === undefined && isVessel(u) && u.intent !== undefined && !u.crashed);
  return fighting >= 0 ? fighting : undefined;
}

/** „Landen“ auf einer Welt (2026-12-07g): wohin, warum der kurze Tipp nicht geht, ob der lange Druck landet. */
export interface LandView {
  readonly world: string;
  readonly name: string;
  readonly blocker: string | undefined;
  readonly force: boolean;
}

function landView(campaign: Campaign, world: string): LandView {
  return { world, name: worldName(campaign.hexes, world), blocker: landBlocker(campaign, world), force: landForced(campaign, world) };
}

export function spaceView(campaign: Campaign, space: OpenSpace): SpaceView | undefined {
  const hex = hexById(campaign.hexes, hexIdOfWorld(space.world));
  if (!isWorld(hex) || !worldById(campaign.hexes, space.world)) return undefined;
  const world = worldById(campaign.hexes, space.world)!;
  const scene = sceneOf(campaign.hexes, space.world);
  const center = hex.worlds.find((w) => w.id === scene.center)!;
  const look = systemLook(hex, world)!;
  const here = hexIdOfWorld(campaign.location?.world ?? '') === hexIdOfWorld(space.world) && campaign.location?.world !== undefined;
  const flight = campaign.flight?.world === space.world ? campaign.flight : undefined;
  const t = flight ? flightTime(campaign, flight) : dayStart(campaign.day);
  const origin = originAt(scene, space.world, t);
  const [ten, hundred] = jumpLimitsOf(center);
  const blocker = flight ? undefined : flightStartBlocker(campaign, space.world);
  const radius = radiusOf(world);
  const worldBody = scene.moons.find((m) => m.world === space.world)?.body ?? (scene.center === space.world ? scene.body : undefined);
  const tStart = flight ? t - elapsedOf(flight) : t;
  // Die laufende Raumrunde: 1.000 s, ohne Begegnung 10.000 s (2026-12-07e).
  const steps = flight ? roundStepsOf(flight) : ROUND_STEPS;
  const roundSeconds = steps * STEP_SECONDS;
  const run = flight && space.run?.round === flight.round ? space.run : undefined;
  // Das gewählte Ziel der Hardpoints (2026-11-23): das zuletzt angetippte fremde Schiff, sonst das
  // erste, das kämpft. Nummern auf der Karte: eigene Schiffe M1, M2 …, fremde F1, F2 …
  const target = targetIndex(campaign, space);
  let ownCount = 0;
  let foeCount = 0;
  return {
    world: { id: space.world, name: bodyName(hex, world), look, radius: worldBody?.radius ?? radius, giant: world.kind === 'giant' },
    bodies: bodiesOf(hex, scene, space.world, t, run),
    rings: scene.rings.map((r) => ({ id: r.world, around: sub({ x: 0, y: 0 }, origin.position), inner: r.inner, outer: r.outer })),
    jumpLimits: ten === undefined || hundred === undefined ? [] : [{ km: ten, dm: 15 }, { km: hundred, dm: 5 }],
    band: BAND_KM,
    here,
    choices: spaceChoices(hex, space.world),
    startBlocker: blocker,
    landingKms: LANDING_KMS,
    elsewhere: campaign.flight && !flight ? campaign.flight.world : undefined,
    encounterBlocker: flight ? encounterBlocker(campaign) : undefined,
    battle: flight ? battleRunning(campaign) : false,
    encounterColumn: flight ? (({ column, dm }) => `Raumhafen ${column}${dm ? `, DM +${dm}` : ''}`)(encounterColumn(campaign)) : undefined,
    designs: ref.ships.map((d) => ({ id: d.id, name: d.name })),
    departure: (() => {
      const departure = flight ? departureOf(campaign) : undefined;
      if (departure === undefined) return undefined;
      const name = worldName(campaign.hexes, departure.to);
      return { label: departure.kind === 'jump' ? `Springen nach ${name}` : `Reisen nach ${name}`, jump: departure.kind === 'jump', blocker: departureBlocker(campaign) };
    })(),
    flight: flight && {
      round: flight.round,
      roundSeconds,
      steer: space.steerOff !== true,
      fast: flight.slow !== true,
      fastBlocker: quietFlight(flight) ? undefined : 'In einer Begegnung dauert die Raumrunde immer 1.000 s.',
      land: landView(campaign, nearestLanding(campaign)),
      card: space.card,
      // An jeder Welt der Szene steht „Landen“ (am Gasriesen gesperrt); andere Welten zeigen nur ihre Karte.
      cardLand: space.card !== undefined && [scene.center, ...scene.moons.map((m) => m.world)].includes(space.card) ? landView(campaign, space.card) : undefined,
      phase: phaseOf(flight),
      target,
      party: Math.max(0, flight.units.findIndex((u) => u.ship === flight.party)),
      launchable: launchableCraft(campaign).map((c) => ({ id: c.id, name: c.name })),
      dock: (() => {
        // Die Gruppe sitzt in einem Small Craft? Dann gehört ihr der Knopf „Andocken“ (2026-11-23).
        const craft = campaign.ships.find((s) => s.id === flight.party);
        if (craft?.mother === undefined) return undefined;
        const mother = campaign.ships.find((s) => s.id === craft.mother);
        const plan = dockPlan(campaign, craft.id);
        const unit = flight.units.find((u) => u.ship === craft.id);
        return {
          id: craft.id,
          name: craft.name,
          mother: mother?.name ?? 'Mutterschiff',
          blocker: dockBlocker(campaign, craft.id),
          now: plan?.now === true,
          armed: unit?.docking === true,
          g: plan?.g ?? 0,
          maxG: plan?.maxG ?? 0,
        };
      })(),
      dockable: dockableCraft(campaign).map((c) => ({ id: c.id, name: c.name, armed: flight.units.some((u) => u.ship === c.id && u.docking === true) })),
      dockHint: (() => {
        const ship = campaign.ships.find((s) => s.id === flight.party);
        if (ship?.mother === undefined) return undefined;
        if (flight.units.some((u) => u.ship === ship.id && u.docking === true)) {
          const mother = campaign.ships.find((s) => s.id === ship.mother);
          return `Andockflug: mit der nächsten Bewegung an ${mother?.name ?? 'Mutterschiff'} andocken; ein eigener Schub hebt ihn auf.`;
        }
        return dockableCraft(campaign).some((c) => c.id === ship.id) ? undefined : dockBlocker(campaign, ship.id);
      })(),
      highport: (() => {
        const station = stationOf(campaign);
        if (station === undefined) return undefined;
        const unit = flight.units.find((u) => u.ship === flight.party);
        return { id: flight.party, name: station.name, blocker: highportDockBlocker(campaign, flight.party), now: highportPlan(campaign, flight.party)?.now === true, armed: unit?.docking === true && unit.dockAt !== undefined };
      })(),
      elapsed: duration(elapsedOf(flight)),
      run: run && { round: run.round, frames: run.frames.map((frame, k) => frame.map((p) => sub(p, originAt(scene, space.world, run.t + k * run.every * STEP_SECONDS).position))) },
      ordnance: flight.units.flatMap((unit, index): SpaceOrdnanceView[] => {
        if (unit.kind === undefined) return [];
        const at = unit.kind === 'missile' ? missileTargetOf(flight, unit) : undefined;
        return [
          {
            index,
            kind: unit.kind,
            name: unit.name ?? '',
            own: unit.own === true,
            position: sub(unit.position, origin.position),
            velocity: sub(unit.velocity, origin.velocity),
            radius: SAND_RADIUS_KM,
            target: at === undefined ? undefined : nameOfUnit(campaign, flight.units[at]!),
            burn: unit.burn ?? 0,
            intercept: unit.interceptKm,
            rounds: Math.max(0, SAND_ROUNDS - (flight.round - (unit.launchedRound ?? flight.round))),
            bands: bandOf(lengthOf(sub(unit.position, flight.units[partyIndexOf(flight)]!.position))),
            sight: lineOfSight(scene, flight.units[partyIndexOf(flight)]!.position, unit.position, t),
          },
        ];
      }),
      // Schiffe stehen vor Raketen und Sand (2026-11-30): die Stelle hier ist die in `units`.
      units: flight.units.filter(isVessel).map((unit, index): SpaceUnitView => {
        const design = shipDesignOf(designOfUnit(campaign, unit));
        const ship = unit.ship === undefined ? undefined : campaign.ships.find((s) => s.id === unit.ship)!;
        const damage = damageOfUnit(campaign, unit);
        const own = flight.units[partyIndexOf(flight)]!;
        const km = lengthOf(sub(unit.position, own.position));
        const aim = space.aim?.unit === index ? space.aim : undefined;
        const thrust = aim ? aim.thrust : unit.thrust;
        const position = sub(unit.position, origin.position);
        const velocity = sub(unit.velocity, origin.velocity);
        const r = lengthOf(position);
        // Nur die Einheit der Gruppe landet, mit Landeautomatik (2026-11-21b), und schöpft (2026-11-21f).
        const party = unit.ship !== undefined && unit.ship === flight.party;
        const plan = design;
        const preview = party ? previewOf(scene, unit, thrust, t, 2, space.world, maxGOf(campaign, unit), true, plan.streamlined, steps) : previewOf(scene, unit, thrust, t, 2, space.world, undefined, false, false, steps);
        return {
          index,
          party,
          mark: unit.ship === undefined ? `F${++foeCount}` : `M${++ownCount}`,
          craft: ship?.mother !== undefined,
          name: nameOfUnit(campaign, unit),
          designName: plan.name,
          position,
          velocity,
          maxG: maxGOf(campaign, unit),
          thrust,
          thrustG: thrust === undefined ? 0 : Math.round(lengthOf(thrust) * 10) / 10,
          snap: aim?.snap,
          crashed: unit.crashed,
          track: unit.track.map((p, i) => {
            // ⚑ Seit die Raumrunden verschieden lang sind (2026-12-07e), kennt die Spur die Zeit ihrer Punkte
            // nicht mehr; für die Lage eines Mondes wird sie gleichmäßig über die Dauer verteilt.
            const at = originAt(scene, space.world, tStart + (unit.track.length === 0 ? 0 : (i * elapsedOf(flight)) / unit.track.length));
            return { position: sub(p.position, at.position), velocity: sub(p.velocity, at.velocity) };
          }),
          preview: { now: preview.now, after: preview.after, impact: preview.impact, landing: preview.landing && { round: preview.landing.round, name: bodyName(hex, hex.worlds.find((w) => w.id === preview.landing!.world)!), skims: preview.landing.skims === true } },
          fuel: ship?.fuel ?? 0,
          unrefined: ship?.unrefined ?? 0,
          fuelMax: plan.fuel,
          streamlined: plan.streamlined,
          foe: unit.ship === undefined,
          intent: unit.intent === undefined ? undefined : intentNames[unit.intent],
          wreck: unit.ship === undefined && unit.intent === undefined,
          damage: (damage?.hits ?? []).map((h, at) => (damage?.patched?.includes(at) ? `${hitZoneNames[h]} (geflickt)` : hitZoneNames[h])),
          repair: (() => {
            if (ship === undefined || patchableHits(damage).length === 0) return undefined;
            const engineer = engineerOf(campaign, ship);
            return {
              engineer: engineer?.who.name,
              skill: engineer?.skill ?? 0,
              need: DAMAGE_CONTROL_TARGET - (engineer?.skill ?? 0),
              blocker: damageControlBlocker(campaign, index),
              hits: patchableHits(damage).map((at) => ({ at, label: hitZoneNames[damage!.hits[at]!] })),
            };
          })(),
          lasers: laserCountOf(campaign, unit),
          firedTurrets: unit.firedTurrets ?? [],
          hardpoints:
            unit.ship === undefined
              ? []
              : hardpointsOf(campaign, index).map((h) => {
                  const lines = target === undefined ? [] : fireLines(campaign, index, target, h.turret);
                  return {
                    turret: h.turret,
                    name: h.name,
                    label: h.weapons.length === 1 ? shipWeaponOf(h.weapons[0]!).name : `${h.weapons.length}× ${shipWeaponOf(h.weapons[0]!).name}`,
                    need: lines.length === 0 ? '−' : [...new Set(lines.map((w) => `${w.need}+`))].join('/'),
                    fired: h.fired,
                    out: h.out,
                    blocker: target === undefined ? 'Kein Ziel' : hardpointBlocker(campaign, index, target, h.turret),
                  };
                }),
          launchers:
            unit.ship === undefined
              ? []
              : turretsOfUnit(campaign, unit).flatMap((t, turret): SpaceLauncherView[] => {
                  const mags = magazinesOf(campaign, unit)[turret] ?? [];
                  const parts = t.weapons.flatMap((w, k) => (w === 'missile-rack' || w === 'sandcaster' ? [`${shipWeaponOf(w).name} ${mags[k] ?? 0}/3`] : []));
                  if (parts.length === 0) return [];
                  const count = (w: string) => t.weapons.reduce((n, x, k) => n + (x === w ? (mags[k] ?? 0) : 0), 0);
                  return [
                    {
                      turret,
                      label: parts.join(' · '),
                      missiles: count('missile-rack'),
                      sand: count('sandcaster'),
                      hasRack: t.weapons.includes('missile-rack'),
                      hasCaster: t.weapons.includes('sandcaster'),
                      missileBlocker: launchBlocker(campaign, index, turret, 'missile', target),
                      sandBlocker: launchBlocker(campaign, index, turret, 'sand'),
                      reloadBlocker: reloadBlocker(campaign, index, turret),
                      reloadMissileBlocker: reloadBlocker(campaign, index, turret, 'missile'),
                      reloadSandBlocker: reloadBlocker(campaign, index, turret, 'sand'),
                    },
                  ];
                }),
          ready: readyOf(campaign, unit),
          stock: { missiles: ship?.missiles ?? 0, sand: ship?.sand ?? 0 },
          fireBlocker: unit.ship === undefined ? fireBlocker(campaign, partyIndexOf(flight), index) : undefined,
          fire: unit.ship === undefined ? [] : target === undefined || index === target ? [] : fireLines(campaign, index, target),
          bands: bandOf(km),
          rangeDm: spaceRangeDm(bandOf(km)),
          sight: lineOfSight(scene, own.position, unit.position, t),
          marks: thrustMarks({ position, velocity, crashed: unit.crashed }),
          speed: lengthOf(velocity),
          altitude: worldBody === undefined ? r : r - worldBody.radius,
          gravity: lengthOf(gravityAt(scene, unit.position, t)) / G_KMS2,
          coast: sub(coastOf(scene, unit, t, steps), originAt(scene, space.world, t + roundSeconds).position),
          reach: maxGOf(campaign, unit) * reachPerG(roundSeconds),
        };
      }),
    },
  };
}
