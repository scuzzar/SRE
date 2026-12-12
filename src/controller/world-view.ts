import {
  canArriveAt,
  canHaveMap,
  ehex,
  surfaceGrid,
  type SurfaceGrid,
  type SurfaceMap,
  hexAt,
  hexId,
  isWorld,
  mainOf,
  mainWorld,
  OCCURRENCE_TARGET,
  DENSITY,
  densities,
  fieldsOf,
  subsectorAt,
  subsectorLetter,
  type Density,
  type Sector,
  SECTOR_COLUMNS,
  SECTOR_ROWS,
  nextWorldAction,
  onlyArchipelagos,
  onlyLakes,
  stepOf,
  temperatureOf,
  tradeCodesOf,
  uwpCode,
  uwpDigitOf,
  uwpKinds,
  worldLabel,
  type Hex,
  type Surface,
  type UwpKind,
  type World,
  type WorldDmPart,
  type WorldRollKind,
  type WorldStep,
  orbitMillionKm,
  sizeCode,
  temperatureOfWorld,
  gravityOf,
  zonesOf,
  zoneOfOrbit,
  type Zone,
  type Facility,
  type BaseKind,
  surfaceDue,
  mapPossible,
  type Spaceport,
  type NpcRole,
} from '../model';
import { nextWorldRoll, totalOf, type WorldRoll } from '../model/draft';

/**
 * Was das Weltsymbol braucht: die Stellen des UWP, die man sieht, Wasseranteil, Temperatur und
 * Leben. `seed` (das Feld) legt fest, wo Kontinente und Städte liegen, damit jede Welt anders aussieht.
 * In der Weltenerschaffung fehlt, was noch nicht gewürfelt ist; das Symbol zeigt es grau.
 */
export interface WorldLook {
  readonly seed: string;
  /** Nur Gasriesen (groß oder klein) und kleine Welten (Größe S) sehen anders aus als eine Welt ihrer Größe. */
  readonly kind?: 'giant' | 'small';
  readonly large?: boolean;
  readonly size: number;
  readonly atmosphere: number | undefined;
  readonly hydrographics: number | undefined;
  /** Wasseranteil 0 bis 1: aus der Oberfläche, sonst aus der Hydrographie. */
  readonly water: number | undefined;
  readonly population: number | undefined;
  readonly tech: number | undefined;
  readonly temperature: 'frozen' | 'cold' | 'temperate' | 'hot' | 'boiling' | undefined;
  readonly life: boolean | undefined;
  /** Die Oberflächenkarte, wenn es eine gibt: Dann zeigt das Symbol die echten Felder. */
  readonly surface?: { readonly grid: SurfaceGrid; readonly map: SurfaceMap };
}

/**
 * Das Weltsymbol: für eine fertige Welt vollständig, für eine Welt in Erschaffung ab der Größe mit
 * dem, was schon gewürfelt ist; sonst `undefined`.
 */
export function lookOf(hex: Hex | undefined): WorldLook | undefined {
  const world = hex && mainOf(hex);
  if (!hex || !world || world.uwp.size === undefined) return undefined;
  if (hexState(hex) !== 'world') {
    const { size, atmosphere, hydrographics, population, tech } = world.uwp;
    return {
      seed: hexId(hex.column, hex.row),
      size,
      atmosphere,
      hydrographics,
      water: world.surface ? world.surface.water / 100 : undefined,
      population,
      tech,
      temperature: world.temperature,
      life: world.surface?.life,
    };
  }
  return lookOfWorld(world, hexId(hex.column, hex.row));
}

/** Das Symbol einer fertigen Welt; `seed` macht es unverwechselbar. */
export function lookOfWorld(world: World, seed: string): WorldLook {
  const { size = 0, atmosphere = 0, hydrographics = 0, population = 0, tech = 0 } = world.uwp;
  return {
    seed,
    size,
    atmosphere,
    hydrographics,
    water: world.surface ? world.surface.water / 100 : hydrographics >= 10 ? 0.985 : hydrographics / 10,
    population,
    tech,
    // Welten von vor der Temperatur gelten als gemäßigt, Welten von vor der Oberfläche als belebt,
    // wenn Luft und Wasser es erlauben.
    temperature: world.temperature ?? 'temperate',
    life: world.surface?.life ?? (atmosphere >= 2 && atmosphere <= 9 && hydrographics > 0),
    ...(world.map && size > 0 ? { surface: { grid: surfaceGrid(size), map: world.map } } : {}),
  };
}

/** Ein Feld der Karte. */
export interface HexView {
  /** Spalte und Zeile, z. B. 0304. */
  readonly id: string;
  readonly column: number;
  readonly row: number;
  /** Nicht erzeugt, in Erschaffung, leer oder mit fertiger Welt. */
  readonly state: 'open' | 'pending' | 'empty' | 'world';
  readonly name: string | undefined;
  /** Raumhafen als Buchstabe, sobald gewürfelt. */
  readonly starport: string | undefined;
  readonly navalBase: boolean;
  readonly scoutBase: boolean;
  readonly gasGiant: boolean;
  /** Die Reisezone (2026-11-27): Amber oder Red; grün fehlt sie. */
  readonly travelZone: 'amber' | 'red' | undefined;
  readonly size: number | undefined;
  readonly hydrographics: number | undefined;
  readonly population: number | undefined;
  /** Das UWP einer fertigen Welt, z. B. C788545-7. */
  readonly uwp: string | undefined;
  /** Die Handelscodes einer fertigen Welt, z. B. Ag Ni. */
  readonly trade: readonly string[];
  /** Das Weltsymbol einer fertigen Welt. */
  readonly look: WorldLook | undefined;
  /** Auf der Welt ist etwas geschehen (Logeinträge mit Ort) oder es leben dort dauerhafte NSC. */
  readonly marked: boolean;
  /** Eine offene Mission hat hier einen Ort (Fahne, 2026-11-18). */
  readonly mission: boolean;
  /** Hier steht das Schiff der Gruppe, in einem anderen System als sie (QoL 2026-11-29). */
  readonly ship: boolean;
  /** Das Feld liegt im Sprungbereich des eigenen Schiffs (2026-12-05). */
  readonly reach: boolean;
}

/** Das gewählte Feld auf der Karte: noch nicht erzeugt, oder mit seinem Vorkommen. */
export interface SelectedHexView {
  readonly id: string;
  readonly column: number;
  readonly row: number;
  /** Nicht erzeugt: Vorkommen würfeln. Sonst steht da, was es ergeben hat. */
  readonly state: HexView['state'];
  /** Ab welchem Wurf auf 1W6 es eine Welt gibt, mit dem DM der Dichte (2026-12-12). */
  readonly target: number;
  /** Der Subsektor des Feldes: Buchstabe, Name und Dichte, z. B. „C · Regina · dicht“. */
  readonly subsector: string;
  /** Der Wurf auf das Vorkommen, sobald gewürfelt. */
  readonly occurrence: WorldLine | undefined;
  readonly error: string | undefined;
}

/** Eine Welt in der Liste unter der Karte. */
export interface WorldListItem {
  readonly id: string;
  readonly column: number;
  readonly row: number;
  readonly name: string;
  readonly uwp: string;
  readonly bases: string;
  readonly trade: readonly string[];
  readonly gasGiant: boolean;
  /** Die erste Zeile der Notiz zur Welt, falls es eine gibt. */
  readonly note: string | undefined;
  readonly look: WorldLook;
}

/** Eine Zeile im Verlauf der Weltenerschaffung: ein Wurf mit dem, was er ergeben hat. */
export interface WorldLine {
  readonly index: number;
  readonly kind: WorldRollKind;
  readonly label: string;
  readonly dice: readonly number[];
  readonly dm: number;
  /** Woraus der DM besteht; ohne Namen ist es der feste Teil der Formel (−7). */
  readonly parts: readonly WorldDmPart[];
  readonly total: number;
  readonly target: number | undefined;
  readonly success: boolean | undefined;
  readonly result: string;
}

export type WorldAction =
  | { readonly kind: 'roll'; readonly label: string; readonly dice: 1 | 2; readonly parts: readonly WorldDmPart[]; readonly target: number | undefined }
  | { readonly kind: 'surface'; readonly label: string }
  | { readonly kind: 'system'; readonly label: string }
  | { readonly kind: 'name' }
  | { readonly kind: 'done' };

/** Eine Stelle des UWP auf der Weltkarte. */
export interface ProfileItem {
  readonly kind: UwpKind;
  readonly label: string;
  /** Die Ziffer in eHex; fehlt, solange sie offen ist. */
  readonly code: string | undefined;
  /** Der Text aus den Charts; manche Ziffern haben keinen. */
  readonly text: string | undefined;
}

/** Die Temperatur auf der Weltkarte. */
export interface TemperatureView {
  readonly name: string;
  /** Die mittlere Temperatur, z. B. „0 bis 30 °C“. */
  readonly average: string;
  readonly text: string;
  /** Bei Atmosphäre 0 oder 1 schwankt sie stark zwischen Tag und Nacht. */
  readonly swings: boolean;
}

export interface WorldView {
  readonly id: string;
  readonly name: string | undefined;
  readonly step: WorldStep;
  readonly empty: boolean;
  /** Was als Nächstes dran ist, in Worten. */
  readonly prompt: string;
  readonly uwp: string;
  readonly profile: readonly ProfileItem[];
  /** `undefined`, solange es noch nicht feststeht. */
  readonly navalBase: boolean | undefined;
  readonly scoutBase: boolean | undefined;
  readonly gasGiant: boolean | undefined;
  /** `undefined`, solange sie noch nicht feststeht, und bei Welten von vor der Temperatur. */
  readonly temperature: TemperatureView | undefined;
  /** Die Oberfläche in Worten, je Zeile ein Wert; `undefined`, solange sie fehlt. */
  readonly surface: readonly string[] | undefined;
  readonly trade: readonly { readonly code: string; readonly name: string }[];
  readonly lines: readonly WorldLine[];
  readonly action: WorldAction;
  readonly error: string | undefined;
  /** Die Notiz zur Welt; `undefined`, solange keine geschrieben ist. */
  readonly note: string | undefined;
  /** Nur eine fertige Welt hat eine Notiz. */
  readonly canNote: boolean;
  /** Das Weltsymbol, sobald die Welt fertig ist. */
  readonly look: WorldLook | undefined;
  /** Die Welt kann einen Globus haben (fertig, ab Größe 1, mit Oberfläche). */
  readonly canGlobe: boolean;
  /** Die Oberflächenkarte gibt es schon. */
  readonly hasMap: boolean;
  /** Die Stellen der Logeinträge, die auf dieser Welt geschahen (Was hier geschah), das Neueste zuletzt. */
  readonly happened: readonly number[];
  /** Eine Nebenwelt (2026-11-20d): Sie lässt sich jederzeit benennen; ihr Raumhafen ist ein Spaceport. */
  readonly subordinate: boolean;
  /** Warum man hier nicht ankommt, weder mit „Hierher reisen“ noch mit „Gruppe platzieren“ (Owner, 8. Dezember 2026): Gasriesen und Ringe. */
  readonly arriveBlocker: string | undefined;
  /** Art und Lage im System (2026-12-07, statt der Übersicht im Reiter System): „Welt · Bahn 2 · 105 Mio. km vom Stern · bewohnbar“, „Mond von Kaskad · 8 Radien“. */
  readonly place: string | undefined;
  /** Die Reisezone des Systems (2026-11-27): Amber, Red oder grün (`undefined`). */
  readonly travelZone: 'amber' | 'red' | undefined;
  /** Die dauerhaften NSC auf dieser Welt (2026-11-27), auf der ganzen Welt oder genauer; `where` sagt, wo genau. */
  readonly npcs: readonly { readonly id: string; readonly name: string; readonly role: NpcRole; readonly where: string | undefined }[];
  /** Die offenen Missionen mit einem Ort auf dieser Welt (2026-11-27), je mit den Etiketten ihrer Orte dort. */
  readonly missions: readonly { readonly id: string; readonly title: string; readonly labels: readonly string[] }[];
}

function yesNo(value: boolean | undefined): string {
  return value ? 'ja' : 'nein';
}

function resultOf(roll: WorldRoll): string {
  switch (roll.kind) {
    case 'occurrence':
      return roll.success ? 'Welt' : 'leer';
    case 'navalBase':
    case 'scoutBase':
    case 'gasGiant':
      return yesNo(roll.row?.[roll.kind]);
    case 'temperature':
      return `${roll.temperature!.name} · ${roll.temperature!.average}`;
    default: {
      const value = roll.value!;
      const text = uwpDigitOf(roll.kind, value)?.text;
      return text ? `${ehex(value)} · ${text}` : ehex(value);
    }
  }
}

/** Ein Wurf als Zeile; `index` zählt die Würfe, seit die Weltkarte offen ist. */
function worldLine(roll: WorldRoll, index: number): WorldLine {
  return {
    index,
    kind: roll.kind,
    label: worldLabel(roll.kind),
    dice: roll.dice,
    dm: roll.dm,
    parts: roll.parts,
    total: totalOf(roll),
    target: roll.target,
    success: roll.success,
    result: resultOf(roll),
  };
}

/** Welche Basen eine Welt hat, wie in der Liste eines Sektors: N für Marine, S für Scouts. */
function basesText(hex: Hex): string {
  return `${hex.navalBase ? 'N' : ''}${hex.scoutBase ? 'S' : ''}`;
}

function hexState(hex: Hex | undefined): HexView['state'] {
  if (!hex) return 'open';
  if (hex.empty) return 'empty';
  return stepOf(hex) === 'done' ? 'world' : 'pending';
}

/** Alle Felder des Sektors (32 × 40), spaltenweise. */
export function sectorView(hexes: readonly Hex[], marked: ReadonlySet<string> = new Set(), missions: ReadonlySet<string> = new Set(), shipHex?: string, reach: ReadonlySet<string> = new Set()): readonly HexView[] {
  const cells: HexView[] = [];
  for (let column = 1; column <= SECTOR_COLUMNS; column++) {
    for (let row = 1; row <= SECTOR_ROWS; row++) {
      const hex = hexAt(hexes, column, row);
      const world = hex && mainOf(hex);
      cells.push({
        id: hexId(column, row),
        column,
        row,
        state: hexState(hex),
        name: world?.name,
        starport: world?.uwp.starport === undefined ? undefined : ehex(world.uwp.starport),
        navalBase: hex?.navalBase ?? false,
        scoutBase: hex?.scoutBase ?? false,
        gasGiant: hex?.gasGiant ?? false,
        travelZone: hex?.travelZone,
        size: world?.uwp.size,
        hydrographics: world?.uwp.hydrographics,
        population: world?.uwp.population,
        uwp: world && hexState(hex) === 'world' ? uwpCode(world.uwp) : undefined,
        trade: world && hexState(hex) === 'world' ? tradeCodesOf(world).map((t) => t.id) : [],
        look: lookOf(hex),
        marked: marked.has(hexId(column, row)),
        mission: missions.has(hexId(column, row)),
        ship: shipHex === hexId(column, row),
        reach: reach.has(hexId(column, row)),
      });
    }
  }
  return cells;
}

/** Die fertigen Welten, nach Feld, wie die Liste eines Sektors. */
export function worldList(hexes: readonly Hex[]): readonly WorldListItem[] {
  return [...hexes]
    .sort((a, b) => a.column - b.column || a.row - b.row)
    .flatMap((hex) => {
      if (hexState(hex) !== 'world') return [];
      const world = mainWorld(hex);
      return [
        {
          id: hexId(hex.column, hex.row),
          column: hex.column,
          row: hex.row,
          name: world.name!,
          uwp: uwpCode(world.uwp),
          bases: basesText(hex),
          trade: tradeCodesOf(world).map((t) => t.id),
          gasGiant: hex.gasGiant ?? false,
          note: world.note?.split('\n')[0],
          look: lookOf(hex)!,
        },
      ];
    });
}

/** Das gewählte Feld; `occurrence` ist das Vorkommen, wenn es gerade hier gewürfelt wurde. */
export function selectedView(hexes: readonly Hex[], sector: Sector, column: number, row: number, occurrence: WorldRoll | undefined, error: string | undefined): SelectedHexView {
  const sub = subsectorAt(sector, column, row);
  return {
    id: hexId(column, row),
    column,
    row,
    state: hexState(hexAt(hexes, column, row)),
    target: OCCURRENCE_TARGET - DENSITY[sub.density].dm,
    subsector: [subsectorLetter(sub), sub.name, DENSITY[sub.density].label].filter(Boolean).join(' · '),
    occurrence: occurrence && worldLine(occurrence, 0),
    error,
  };
}

const rollLabels: Record<WorldRollKind, string> = {
  occurrence: 'Vorkommen würfeln',
  starport: 'Raumhafen würfeln',
  navalBase: 'Marinebasis würfeln',
  scoutBase: 'Scoutbasis würfeln',
  gasGiant: 'Gasriese würfeln',
  size: 'Größe würfeln',
  atmosphere: 'Atmosphäre würfeln',
  temperature: 'Temperatur würfeln',
  hydrographics: 'Hydrographie würfeln',
  population: 'Bevölkerung würfeln',
  government: 'Regierung würfeln',
  law: 'Gesetz würfeln',
  tech: 'TL würfeln',
};

const prompts: Record<WorldRollKind, string> = {
  occurrence: 'Gibt es hier eine Welt? Bei 4+ ja',
  starport: 'Systeminhalt: Raumhafen',
  navalBase: 'Systeminhalt: Marinebasis (8+)',
  scoutBase: 'Systeminhalt: Scoutbasis (7+)',
  gasGiant: 'Systeminhalt: Gasriese (bis 9)',
  size: 'UWP: Größe, 2W6 − 2',
  atmosphere: 'UWP: Atmosphäre, 2W6 − 7 + Größe',
  temperature: 'Temperatur (Mongoose Traveller): 2W6 + DM der Atmosphäre',
  hydrographics: 'UWP: Hydrographie, 2W6 − 7 + Größe',
  population: 'UWP: Bevölkerung, 2W6 − 2',
  government: 'UWP: Regierung, 2W6 − 7 + Bevölkerung',
  law: 'UWP: Gesetz, 2W6 − 7 + Regierung',
  tech: 'UWP: Tech Level, 1W6 + DMs',
};

/** Eine Menge mit Wort in Einzahl oder Mehrzahl: „1 großer Kontinent“, „4 kleine Kontinente“. */
function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Die Oberfläche in Worten; Mengen, die es nicht gibt, fallen weg. */
export function surfaceLines(surface: Surface): readonly string[] {
  const join = (parts: readonly string[]) => parts.join(', ');
  const lines = [`${surface.water} % Wasser`];
  if (surface.plates > 0) lines.push(count(surface.plates, 'tektonische Platte', 'tektonische Platten'));
  const land = [
    surface.majorContinents && count(surface.majorContinents, 'großer Kontinent', 'große Kontinente'),
    surface.minorContinents && count(surface.minorContinents, 'kleiner Kontinent', 'kleine Kontinente'),
    surface.majorIslands && count(surface.majorIslands, 'große Insel', 'große Inseln'),
    surface.archipelagos && count(surface.archipelagos, 'Archipel', 'Archipele'),
  ].filter((x): x is string => Boolean(x));
  const sea = [
    surface.majorOceans && count(surface.majorOceans, 'großer Ozean', 'große Ozeane'),
    surface.minorOceans && count(surface.minorOceans, 'kleiner Ozean', 'kleine Ozeane'),
    surface.smallSeas && count(surface.smallSeas, 'kleines Meer', 'kleine Meere'),
    surface.scatteredLakes && count(surface.scatteredLakes, 'verstreuter See', 'verstreute Seen'),
  ].filter((x): x is string => Boolean(x));
  if (onlyArchipelagos(surface)) lines.push('Land nur als Archipele');
  else if (land.length > 0) lines.push(join(land));
  if (onlyLakes(surface)) lines.push('Wasser nur als verstreute Seen');
  else if (sea.length > 0) lines.push(join(sea));
  if (surface.water === 0) lines.push('kein Wasser an der Oberfläche');
  if (surface.water === 100) lines.push('kein nennenswertes Land');
  lines.push(surface.life ? 'einheimisches Leben' : 'kein einheimisches Leben');
  return lines;
}

function temperatureViewOf(world: World): TemperatureView {
  const { name, average, text } = temperatureOf(world.temperature!);
  const atmosphere = world.uwp.atmosphere;
  return { name, average, text, swings: atmosphere !== undefined && atmosphere <= 1 };
}

/** Die Weltkarte eines Feldes mit den Würfen, die man gemacht hat, seit sie offen ist. */
export function worldView(hexes: readonly Hex[], column: number, row: number, rolls: readonly WorldRoll[], error: string | undefined, happened: readonly number[] = [], id?: string): WorldView {
  const sub = id === undefined ? undefined : hexAt(hexes, column, row);
  if (sub && id !== sub.main) return subordinateView(sub, id!, error, happened);
  const hex: Hex = hexAt(hexes, column, row) ?? { column, row, empty: false, worlds: [{ id: hexId(column, row), kind: 'world', uwp: {} }], main: hexId(column, row) };
  const world: World = mainOf(hex) ?? { id: hexId(column, row), kind: 'world', uwp: {} };
  const step = stepOf(hex);
  const next = nextWorldRoll(hex);
  const surfaceDue = nextWorldAction(hex) === 'surface';
  const systemDue = nextWorldAction(hex) === 'system';
  const action: WorldAction = next
    ? { kind: 'roll', label: rollLabels[next.kind], dice: next.dice, parts: next.parts, target: undefined }
    : surfaceDue
      ? { kind: 'surface', label: 'Oberfläche würfeln' }
      : systemDue
        ? { kind: 'system', label: 'Sternsystem würfeln' }
        : step === 'name'
        ? { kind: 'name' }
        : { kind: 'done' };
  const prompt = next
    ? prompts[next.kind]
    : surfaceDue
      ? "Oberfläche nach dem World Builder's Handbook: Wasser, Platten, Land, Leben"
      : systemDue
        ? 'Sternsystem nach Book 6: Sterne, Bahnen, Gasriesen, Gürtel, weitere Welten, Monde'
        : step === 'name'
        ? 'Fertig gewürfelt: Namen eingeben und übernehmen'
        : hex.empty
          ? 'Kein System in diesem Feld'
          : '';
  return {
    id: hexId(column, row),
    name: world.name,
    step,
    empty: hex.empty,
    prompt,
    uwp: uwpCode(world.uwp),
    profile: uwpKinds.map((kind) => {
      const value = world.uwp[kind];
      return { kind, label: worldLabel(kind), code: value === undefined ? undefined : ehex(value), text: value === undefined ? undefined : uwpDigitOf(kind, value)?.text };
    }),
    navalBase: hex.navalBase,
    scoutBase: hex.scoutBase,
    gasGiant: hex.gasGiant,
    temperature: world.temperature === undefined ? undefined : temperatureViewOf(world),
    surface: world.surface === undefined ? undefined : surfaceLines(world.surface),
    trade: (hex.empty ? [] : tradeCodesOf(world)).map((t) => ({ code: t.id, name: t.name })),
    lines: rolls.map(worldLine),
    action,
    note: world.note,
    look: lookOf(hex),
    canNote: isWorld(hex),
    canGlobe: canHaveMap(hex),
    hasMap: world.map !== undefined,
    happened,
    error,
    subordinate: false,
    arriveBlocker: canArriveAt(world) ? undefined : NO_ARRIVAL,
    place: placeOf(hex, hex.worlds.find((w) => w.id === hex.main)),
    travelZone: hex.travelZone,
    npcs: [],
    missions: [],
  };
}

const NO_ARRIVAL = 'Auf einem Gasriesen oder Ring kann man nicht ankommen';

const SPACEPORT_TEXT: Record<Spaceport, string> = { F: 'Good quality', G: 'Poor quality', H: 'Primitive facilities', Y: 'No spaceport' };

/**
 * Die Weltkarte einer Nebenwelt (2026-11-20d): ihr UWP mit Spaceport, Temperatur (gespeichert oder
 * aus der Zone), Oberfläche, Notiz und Globus; würfeln lässt sich nur die Oberfläche.
 */
function subordinateView(hex: Hex, id: string, error: string | undefined, happened: readonly number[]): WorldView {
  const world = hex.worlds.find((w) => w.id === id)!;
  // Die Oberfläche entsteht mit der Welt (21. November 2026); nur Stände von davor würfeln sie hier noch.
  const due = surfaceDue(hex, world);
  const temperature = world.kind === 'small' || (world.kind === 'world' && (world.uwp.size ?? 0) >= 1) ? (world.temperature ?? temperatureOfWorld(hex, world)) : undefined;
  return {
    id,
    name: world.name ?? `${mainWorld(hex).name ?? hexId(hex.column, hex.row)} ${id.split('-')[1]}`,
    step: 'done',
    empty: false,
    prompt: due ? "Oberfläche nach dem World Builder's Handbook: Wasser, Platten, Land, Leben" : '',
    uwp: codeOf(world) ?? sizeCode(world),
    profile: uwpKinds.map((kind) => {
      if (kind === 'starport') return { kind, label: 'Raumhafen', code: world.spaceport, text: world.spaceport && SPACEPORT_TEXT[world.spaceport] };
      if (kind === 'size' && world.kind !== 'world') return { kind, label: worldLabel(kind), code: sizeCode(world), text: undefined };
      const value = world.uwp[kind];
      return { kind, label: worldLabel(kind), code: value === undefined ? undefined : ehex(value), text: value === undefined ? undefined : uwpDigitOf(kind, value)?.text };
    }),
    navalBase: (world.bases ?? []).includes('naval'),
    scoutBase: (world.bases ?? []).includes('scout'),
    gasGiant: undefined,
    temperature: temperature === undefined ? undefined : temperatureViewOf({ ...world, temperature }),
    surface: world.surface === undefined ? undefined : surfaceLines(world.surface),
    trade: [],
    lines: [],
    action: due ? { kind: 'surface', label: 'Oberfläche würfeln' } : { kind: 'done' },
    note: world.note,
    look: systemLook(hex, world),
    canNote: true,
    canGlobe: mapPossible(hex, world),
    hasMap: world.map !== undefined,
    happened,
    error,
    subordinate: true,
    arriveBlocker: canArriveAt(world) ? undefined : NO_ARRIVAL,
    place: placeOf(hex, world),
    travelZone: hex.travelZone,
    npcs: [],
    missions: [],
  };
}

const ZONE_NAMES: Record<Zone, string> = { inner: 'innen', habitable: 'bewohnbar', outer: 'außen' };
const num = (n: number, digits = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Die Bahn um den Stern als Text, eingefangene mit Nachkomma (5,4). */
function orbitText(orbit: number): string {
  return Number.isInteger(orbit) ? String(orbit) : num(orbit, 1);
}

/** Der Abstand vom Stern: in AU, nah am Stern in Millionen km. */
function distanceText(orbit: number): string {
  const km = orbitMillionKm(orbit);
  const au = km / 149.6;
  return au < 1 ? `${num(km)} Mio. km` : `${num(au, au < 10 ? 1 : 0)} AU`;
}

/**
 * Das UWP einer Nebenwelt mit ihrem Raumhafen (2026-11-20c), z. B. G552531-8; Systeme von davor nur
 * Größe, Atmosphäre, Hydrographie, Bevölkerung. Gasriesen und Ringe haben keins.
 */
export function codeOf(world: World): string | undefined {
  if (world.kind === 'giant' || world.kind === 'ring') return undefined;
  const digit = (v: number | undefined) => (v === undefined ? '?' : ehex(v));
  const middle = `${sizeCode(world)}${digit(world.uwp.atmosphere)}${digit(world.uwp.hydrographics)}${digit(world.uwp.population)}`;
  if (world.spaceport === undefined) return middle;
  return `${world.spaceport}${middle}${digit(world.uwp.government)}${digit(world.uwp.law)}-${digit(world.uwp.tech)}`;
}

const FACILITY_NAMES: Record<Facility, string> = { farming: 'Landwirtschaft', mining: 'Bergbau', colony: 'Kolonie', research: 'Forschungslabor', military: 'Militärbasis' };
const BASE_NAMES: Record<BaseKind, string> = { naval: 'Marinestützpunkt', scout: 'Scoutbasis' };

/** Eine Bahn um den Hauptstern in Worten (für die Liste *Orte* der Systemkarte): Nummer, Abstand, Zone. */
export function orbitWords(hex: Hex, orbit: number): { readonly orbit: string; readonly distance: string; readonly zone: string } {
  const zone = hex.system ? zoneOfOrbit(zonesOf(hex.system.stars[0]!), orbit) : undefined;
  return { orbit: orbitText(orbit), distance: distanceText(orbit), zone: ZONE_NAMES[zone ?? 'inner'] };
}

/** Art und Lage einer Welt im System, mit Schwerkraft, Basen und Einrichtungen; ohne System keine. Ohne `orbit` fehlt die Bahn (die Liste *Orte* nennt sie selbst). */
export function placeOf(hex: Hex, world: World | undefined, orbit = true): string | undefined {
  const system = hex.system;
  if (!system || !world || world.orbit === undefined) return undefined;
  const kind =
    world.kind === 'giant'
      ? `Gasriese, ${world.large ? 'groß' : 'klein'}`
      : world.kind === 'belt'
        ? world.id === hex.main
          ? 'Asteroidengürtel'
          : 'Planetoidengürtel'
        : world.kind === 'small'
          ? 'Kleine Welt'
          : world.kind === 'ring'
            ? 'Ring'
            : world.moonOf === undefined
              ? 'Welt'
              : 'Mond';
  const parts = [world.captured ? `${kind}, eingefangen` : kind];
  if (world.moonOf !== undefined) {
    const host = hex.worlds.find((w) => w.id === world.moonOf);
    const hostName = host?.id === hex.main ? mainWorld(hex).name : host?.name;
    parts[0] = hostName !== undefined ? `${kind} von ${hostName}` : host?.kind === 'giant' ? `${kind} eines ${host.large ? 'großen' : 'kleinen'} Gasriesen` : kind;
    parts.push(`${num(world.orbit)} Radien`);
  } else if (orbit) {
    parts.push(`Bahn ${orbitText(world.orbit)}`, `${distanceText(world.orbit)} vom Stern`, ZONE_NAMES[zoneOfOrbit(zonesOf(system.stars[0]!), world.orbit) ?? 'inner']);
  }
  const g = gravityOf(world);
  if (g > 0) parts.push(`${num(g, 2)} G`);
  for (const b of world.bases ?? []) parts.push(BASE_NAMES[b]);
  for (const f of world.facilities ?? []) parts.push(FACILITY_NAMES[f]);
  return parts.join(' · ');
}

/** Das Weltsymbol einer Welt des Systems; die Hauptwelt wie auf der Karte, Ringe und Gürtel ohne. */
export function systemLook(hex: Hex, world: World): WorldLook | undefined {
  if (world.id === hex.main) return lookOf(hex);
  if (world.kind === 'ring') return undefined;
  if (world.kind === 'giant') return { seed: world.id, kind: 'giant', large: world.large ?? false, size: 10, atmosphere: undefined, hydrographics: undefined, water: undefined, population: undefined, tech: undefined, temperature: undefined, life: undefined };
  const look = lookOfWorld({ ...world, temperature: temperatureOfWorld(hex, world) }, world.id);
  if (world.kind === 'belt') return { ...look, size: 0 };
  return world.kind === 'small' ? { ...look, kind: 'small', size: 1, life: false } : { ...look, life: false };
}


/** Ein Subsektor in der Liste am Sektor (2026-12-12). */
export interface SubsectorView {
  readonly letter: string;
  readonly name: string | undefined;
  readonly density: Density;
  /** „dünn“, „normal“ oder „dicht“. */
  readonly densityLabel: string;
  /** Ab welchem Wurf auf 1W6 es hier eine Welt gibt. */
  readonly target: number;
  readonly column: number;
  readonly row: number;
  /** Die fertigen Welten im Subsektor. */
  readonly worlds: number;
  /** Die Felder, die noch nicht erzeugt sind: so viele würfelt „Subsektor würfeln“. */
  readonly open: number;
}

/** Der Sektor mit Namen und Subsektoren, A bis P. */
export interface SectorInfoView {
  readonly name: string | undefined;
  readonly subsectors: readonly SubsectorView[];
  /** Die Dichten zur Wahl, mit Zielwert. */
  readonly densities: readonly { readonly id: Density; readonly label: string; readonly target: number }[];
  readonly error: string | undefined;
}

export function sectorInfoView(hexes: readonly Hex[], sector: Sector, error: string | undefined): SectorInfoView {
  return {
    name: sector.name,
    subsectors: sector.subsectors.map((s) => {
      const fields = fieldsOf(s).map((f) => hexAt(hexes, f.column, f.row));
      return {
        letter: subsectorLetter(s),
        name: s.name,
        density: s.density,
        densityLabel: DENSITY[s.density].label,
        target: OCCURRENCE_TARGET - DENSITY[s.density].dm,
        column: s.column,
        row: s.row,
        worlds: fields.filter((h) => hexState(h) === 'world').length,
        open: fields.filter((h) => h === undefined).length,
      };
    }),
    densities: densities.map((id) => ({ id, label: DENSITY[id].label, target: OCCURRENCE_TARGET - DENSITY[id].dm })),
    error,
  };
}
