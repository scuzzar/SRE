import {
  cellTemperature,
  happenedAt,
  missionCells,
  missionsAt,
  openMissions,
  landformAt,
  mapLocked,
  placeCell,
  roleOf,
  surfaceGrid,
  type Campaign,
  type City,
  type Landform,
  type NpcRole,
  type SurfaceGrid,
  type SurfaceMap,
  type Trip,
  isTravelEntry,
  travelTrace,
  flies,
  vehicleOf,
  hexById,
  hexIdOfWorld,
  worldById,
  worldOf,
  gridSize,
  cellNameOf,
  cellNoteOf,
  distanceKm,
  diameterKm,
  shipOf,
  animalName,
  animalRowOf,
  atShip,
  groupAt,
  itemOf,
  pickUpBlocker,
  pickUpPlace,
  possessionKey,
  vehicleOfItem,
  withGroup,
  type Place,
  type Possession,
} from '../model';
import { itemLabel } from './generation-view';
import { systemLook, type WorldLook } from './world-view';

/** Die Geländearten in Worten. */
export const LANDFORM_NAMES: Readonly<Record<Landform, string>> = {
  water: 'Wasser',
  waterIce: 'Eis auf Wasser',
  landIce: 'Eis auf Land',
  tundra: 'Tundra',
  mountain: 'Gebirge',
  rugged: 'Zerklüftet',
  desert: 'Wüste',
  jungle: 'Dschungel',
  swamp: 'Sumpf',
  open: 'Offen/Wald',
  settled: 'Besiedelt',
};

/** Eine Stadt in der Liste neben dem Globus. */
export interface GlobeCity {
  /** Die Nummer der Stadt in der Liste der Karte. */
  readonly index: number;
  /** Das Feld; fehlt bei einer Orbitalstadt. */
  readonly cell: number | undefined;
  readonly rank: 'primary' | 'secondary';
  /** Der Highport der Welt (2026-11-28b). */
  readonly highport: boolean;
  /** Der Hafenbuchstabe A–H am Boden (2026-12-06, Seite Landeplatz); fehlt ohne Hafen. */
  readonly port: string | undefined;
  readonly label: string;
  /** z. B. „3 Mrd. Einwohner · Raumhafen A“ */
  readonly detail: string;
}

export interface GlobeVolcano {
  readonly cell: number;
  readonly label: string;
}

/** Was im angetippten Feld ist. */
export interface PickedCell {
  /** Das Feld; fehlt bei einer angetippten Orbitalstadt (Highport, 2026-11-28b). */
  readonly cell: number | undefined;
  /** Eine Orbitalstadt statt eines Felds. */
  readonly orbit: boolean;
  readonly landform: string;
  readonly temperature: string;
  readonly position: string;
  /** Der Feldname (2026-11-29c); fehlt ohne Namen und auf Feldern mit Stadt. */
  readonly name: string | undefined;
  /** Die Notiz zum Feld (2026-12-09); fehlt ohne Notiz und an einer Orbitalstadt. */
  readonly note: string | undefined;
  /** Wie weit es von der Gruppe ist, „≈ 750 km von der Gruppe“ (QoL 2026-11-29); fehlt, wenn sie nicht auf dieser Welt am Boden ist oder hier steht. */
  readonly fromParty: string | undefined;
  /** Die Städte auf dem Feld, mit Nummer (zum Umbenennen), Name und Beschreibung. */
  readonly cities: readonly { readonly index: number; readonly name: string; readonly detail: string }[];
  readonly towns: number;
  readonly volcano: string | undefined;
  readonly river: boolean;
  readonly road: boolean;
  /** Die Stadt, in die „hierher“ versetzt: die erste Stadt auf dem Feld. */
  readonly city: number | undefined;
  /** Die dauerhaften NSC, die hier leben. */
  readonly npcs: readonly GlobeNpc[];
  /** Die Stellen der Logeinträge, die hier geschahen (Was hier geschah). */
  readonly happened: readonly number[];
  /** Die offenen Missionen mit einem Ort hier (Missionen hier, 2026-11-18), mit den Etiketten ihrer Orte hier. */
  readonly missions: readonly { readonly id: string; readonly title: string; readonly labels: readonly string[] }[];
}

/** Ein dauerhafter NSC dieser Welt, mit seinem Feld, wenn er eins hat. */
export interface GlobeNpc {
  readonly id: string;
  readonly name: string;
  readonly role: NpcRole;
  readonly cell: number | undefined;
}

/** Der Globus einer Welt: Raster und gepackte Karte zum Zeichnen, dazu die Listen in Worten. */
export interface GlobeView {
  readonly id: string;
  readonly name: string;
  readonly look: WorldLook;
  readonly grid: SurfaceGrid;
  readonly map: SurfaceMap;
  /** Breite eines Feldes in km. */
  readonly cellKm: number;
  readonly cities: readonly GlobeCity[];
  readonly volcanoes: readonly GlobeVolcano[];
  /** Die benannten Felder (2026-11-29c), zum Zeichnen und für die Liste *Orte*. */
  readonly named: readonly { readonly cell: number; readonly label: string }[];
  readonly picked: PickedCell | undefined;
  /** Die Gruppe ist auf dieser Welt; `partyCell` ist ihr Feld, wenn sie eins hat. */
  readonly partyHere: boolean;
  readonly partyCell: number | undefined;
  /** Die Orbitalstadt, in der die Gruppe steht (etwa am Highport, 2026-11-28b); fehlt sonst. */
  readonly partyOrbit: number | undefined;
  /** Die Orbitalstadt, an der das Schiff der Gruppe angedockt ist; fehlt sonst. */
  readonly shipOrbit: number | undefined;
  /**
   * Der Highport auf dem Globus (2026-11-28b): seine Stadt und das Feld am Äquator, über dem er
   * geostationär steht – auf der Länge des Downports, ohne Stadt am Boden auf einer festen Länge aus
   * dem Schlüssel der Welt. Fehlt ohne Highport.
   */
  readonly highport: { readonly city: number; readonly cell: number } | undefined;
  /** Das Feld, auf dem das Schiff der Gruppe auf dieser Welt steht (2026-11-21); fehlt sonst. */
  readonly shipCell: number | undefined;
  /** Der Name des Schiffs der Gruppe, für die Liste der Orte. */
  readonly shipName: string | undefined;
  /** Der Landeplatz wird gerade gewählt: ein Feld oder ein Hafen auf dem Globus antippen (2026-12-06). */
  readonly landing: boolean;
  /** Zählt die Landungen; ein neuer Wert heißt: Die Gruppe ist gerade auf `partyCell` gelandet (Landeanimation). */
  readonly touchdown: number;
  /** Die dauerhaften NSC dieser Welt (lebend). */
  readonly npcs: readonly GlobeNpc[];
  /** Felder mit Logeinträgen: wie viele, ein Name für die Liste und der neueste Eintrag; das jüngste Feld zuerst. */
  readonly events: readonly { readonly cell: number; readonly count: number; readonly label: string; readonly latest: number }[];
  /** Warum die Karte nicht neu gewürfelt werden kann; sonst `undefined`. */
  readonly rerollBlocker: string | undefined;
  /** Die Route der geplanten bzw. laufenden Fahrt auf dieser Welt, je Abschnitt die Felder; ein Flug geht gerade. */
  readonly route: readonly { readonly cells: readonly number[]; readonly flight: boolean }[];
  /** Felder mit abgestellten eigenen Fahrzeugen und wie viele. */
  readonly vehicles: readonly { readonly cell: number; readonly count: number }[];
  /** Felder mit anderen zurückgelassenen Gegenständen und wie viele Stück (Abzeichen „K“, 2026-12-10). */
  readonly crates: readonly { readonly cell: number; readonly count: number }[];
  /** Was auf dieser Welt zurückgelassen ist, je Ort bzw. Schiff, mit Feld; für die Detailseite eines Felds. */
  readonly left: readonly StashLeftGroup[];
  /** Felder, auf denen eine offene Mission einen Ort hat (Fahnen, 2026-11-18). */
  readonly missionCells: readonly number[];
  /** Das Feld der gefundenen Zweigstelle des Psionic Institute (2026-12-10b): ein blaues Ψ. */
  readonly psiBranch: number | undefined;
  /** Der Modus „Wo ich war“: Die Reise zählt bei den Einträgen, und ihre Strecken stehen auf dem Globus. */
  readonly trace: boolean;
  /** Im Modus „Wo ich war“: die gereisten Strecken, je von Feld zu Feld. */
  readonly traceSegments: readonly (readonly [number, number])[];
}

/** Einwohner in Worten: 3 × 10^9 → „3 Mrd.“ */
export function peopleText(multiplier: number, digit: number): string {
  const n = multiplier * 10 ** digit;
  const units: [number, string][] = [
    [1e12, 'Bio.'],
    [1e9, 'Mrd.'],
    [1e6, 'Mio.'],
    [1e3, 'Tsd.'],
  ];
  for (const [value, unit] of units) if (n >= value) return `${trim(n / value)} ${unit}`;
  return String(n);
}

function trim(value: number): string {
  return value >= 100 ? String(Math.round(value)) : String(Math.round(value * 10) / 10).replace('.', ',');
}

function portText(port: City['port']): string {
  if (port === undefined) return 'kein Hafen';
  return port <= 'E' ? `Raumhafen ${port}` : `Landeplatz ${port}`;
}

function cityKind(city: City, index: number, highport = false): string {
  return city.cell === undefined ? (highport ? 'Highport' : 'Orbitalstadt') : city.rank === 'primary' ? (index === 0 ? 'Hauptstadt' : 'Großstadt') : 'Stadt';
}

/** Das Feld am Äquator unter dem Highport (siehe `GlobeView.highport`). */
function highportMark(map: SurfaceMap, grid: SurfaceGrid, worldId: string): GlobeView['highport'] {
  if (map.highport === undefined) return undefined;
  const down = map.cities?.find((c) => c.cell !== undefined);
  let lon: number;
  if (down) lon = grid.lon[down.cell!]!;
  else {
    let hash = 0;
    for (const ch of worldId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    lon = (hash % 360) - 180;
  }
  let best = 0;
  let score = Infinity;
  for (let c = 0; c < grid.cells; c++) {
    const d = Math.abs(((grid.lon[c]! - lon + 540) % 360) - 180);
    const s = Math.abs(grid.lat[c]!) * 4 + d;
    if (s < score) {
      score = s;
      best = c;
    }
  }
  return { city: map.highport, cell: best };
}

/** Die Lage eines Felds in Worten, z. B. „12° N, 40° O“. */
export function position(grid: SurfaceGrid, cell: number): string {
  const lat = grid.lat[cell]!;
  const lon = grid.lon[cell]!;
  return `${Math.abs(Math.round(lat))}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(Math.round(lon))}° ${lon >= 0 ? 'O' : 'W'}`;
}

/** Der Globus der Welt `worldId` (Hauptwelt oder Nebenwelt, 2026-11-20d); `undefined`, solange sie keine Oberflächenkarte hat. */
export function globeView(campaign: Campaign, worldId: string, picked: number | undefined, plan?: Trip, trace = false, landing = false, touchdown = 0, orbit?: number): GlobeView | undefined {
  const hexes = campaign.hexes;
  const hex = hexById(hexes, hexIdOfWorld(worldId));
  const found = worldById(hexes, worldId);
  if (!hex || !found?.map || gridSize(found) === undefined || found.temperature === undefined) return undefined;
  const world = worldOf(hexes, worldId);
  const map = found.map;
  const size = gridSize(found)!;
  const grid = surfaceGrid(size);
  const cities = (map.cities ?? []).map(
    (city, index): GlobeCity => ({
      index,
      cell: city.cell,
      rank: city.rank,
      highport: index === map.highport,
      port: city.port,
      label: city.name,
      detail: `${cityKind(city, index, index === map.highport)} · ${city.population === 0 ? 'nur Personal' : `${peopleText(city.multiplier, city.population)} Einwohner`} · ${portText(city.port)}`,
    }),
  );
  const volcanoes = (map.volcanoes ?? []).map(([cell, kind]): GlobeVolcano => ({ cell, label: kind === 'major' ? 'Großer Vulkan' : 'Vulkanfeld' }));
  const id = worldId;
  const npcs = campaign.characters.filter((c) => c.npc && !c.dead && c.place?.world === id).map((c): GlobeNpc => ({ id: c.id, name: c.name, role: roleOf(c), cell: placeCell(hexes, c.place) }));
  const counts = new Map<number, { count: number; latest: number }>();
  // Die Reise (Reisetage und ihre Tests) zählt auf dem Globus nur im Modus „Wo ich war“.
  const shown = (i: number) => trace || !isTravelEntry(campaign.log, i);
  for (const i of happenedAt(campaign, id).filter(shown)) {
    const cell = placeCell(hexes, campaign.log[i]!.place);
    if (cell !== undefined) counts.set(cell, { count: (counts.get(cell)?.count ?? 0) + 1, latest: i });
  }
  const cellName = (cell: number) => cities.find((c) => c.cell === cell)?.label ?? cellNameOf(map, cell) ?? `${LANDFORM_NAMES[landformAt(map, cell)]} · ${position(grid, cell)}`;
  const partyHere = campaign.location?.world === id;
  let pickedCell: PickedCell | undefined;
  if (picked !== undefined && picked >= 0 && picked < grid.cells) {
    const volcano = volcanoes.find((v) => v.cell === picked);
    pickedCell = {
      cell: picked,
      orbit: false,
      landform: LANDFORM_NAMES[landformAt(map, picked)],
      temperature: `${Math.round(cellTemperature(size, found.temperature, grid.lat[picked]!))} °C im Jahresmittel`,
      position: position(grid, picked),
      name: cellNameOf(map, picked),
      note: cellNoteOf(map, picked),
      fromParty: (() => {
        const party = partyHere ? placeCell(hexes, campaign.location) : undefined;
        if (party === undefined || party === picked) return undefined;
        const km = distanceKm(grid, size, party, picked);
        return `≈ ${(km < 100 ? Math.round(km / 10) * 10 : Math.round(km / 50) * 50).toLocaleString('de-DE')} km von der Gruppe`;
      })(),
      cities: cities.filter((c) => c.cell === picked).map((c) => ({ index: c.index, name: c.label, detail: c.detail })),
      towns: map.towns?.find(([c]) => c === picked)?.[1] ?? 0,
      volcano: volcano?.label,
      river: (map.rivers ?? []).some((r) => r.includes(picked)),
      road: (map.roads ?? []).some((r) => r.includes(picked)),
      city: cities.find((c) => c.cell === picked)?.index,
      npcs: npcs.filter((n) => n.cell === picked),
      happened: happenedAt(campaign, id, picked).filter(shown),
      missions: missionsAt(campaign, id, picked).map(({ mission, places }) => ({ id: mission.id, title: mission.title, labels: places.flatMap((p) => (p.label === undefined ? [] : [p.label])) })),
    };
  }
  const station = orbit === undefined ? undefined : map.cities?.[orbit];
  if (station !== undefined && station.cell === undefined) {
    const own = cities[orbit!]!;
    const atCity = (p: { readonly world: string; readonly city?: number } | undefined) => p?.world === id && p.city === orbit;
    pickedCell = {
      cell: undefined,
      orbit: true,
      landform: orbit === map.highport ? 'Highport' : 'Orbitalstadt',
      temperature: '',
      position: 'im Orbit',
      name: undefined,
      note: undefined,
      fromParty: undefined,
      cities: [{ index: own.index, name: own.label, detail: own.detail }],
      towns: 0,
      volcano: undefined,
      river: false,
      road: false,
      city: orbit,
      npcs: campaign.characters.filter((c) => c.npc && !c.dead && atCity(c.place)).map((c) => npcs.find((n) => n.id === c.id)!),
      happened: campaign.log.flatMap((e, i) => (atCity(e.place) && shown(i) ? [i] : [])),
      missions: openMissions(campaign).flatMap((m) => {
        const places = m.places.filter((p) => atCity(p.place));
        return places.length ? [{ id: m.id, title: m.title, labels: places.flatMap((p) => (p.label === undefined ? [] : [p.label])) }] : [];
      }),
    };
  }
  return {
    id: worldId,
    name: world.name,
    look: systemLook(hex, found)!,
    grid,
    map,
    cellKm: Math.round((Math.PI * diameterKm(found)) / (5 * grid.n)),
    cities,
    volcanoes,
    named: (map.names ?? []).map(([cell, label]) => ({ cell, label })),
    picked: pickedCell,
    partyHere,
    partyCell: partyHere ? placeCell(hexes, campaign.location) : undefined,
    highport: highportMark(map, grid, worldId),
    partyOrbit: partyHere && campaign.location?.city !== undefined && map.cities?.[campaign.location.city]?.cell === undefined ? campaign.location.city : undefined,
    shipOrbit: (() => {
      const ship = shipOf(campaign);
      const place = ship?.place ?? (ship ? campaign.location : undefined);
      return place?.world === worldId && place.city !== undefined && map.cities?.[place.city]?.cell === undefined ? place.city : undefined;
    })(),
    shipCell: (() => {
      // Ein Schiff ohne eigenen Ort steht dort, wo die Gruppe ist (2026-11-21, *Schiffe ohne Ort*).
      const ship = shipOf(campaign);
      const place = ship?.place ?? (ship ? campaign.location : undefined);
      return place?.world === worldId ? placeCell(hexes, place) : undefined;
    })(),
    shipName: shipOf(campaign)?.name,
    landing,
    touchdown,
    npcs,
    events: [...counts.entries()].map(([cell, { count, latest }]) => ({ cell, count, latest, label: cellName(cell) })).sort((a, b) => b.latest - a.latest),
    rerollBlocker: mapLocked(campaign, worldId) ? 'Gruppe, NSC, Logeinträge, Missionen oder Feldnamen stehen auf dieser Karte; neu würfeln geht nicht mehr.' : undefined,
    route: routeOf(partyHere ? (plan ?? campaign.trip) : undefined),
    vehicles: leftOnGlobe(campaign, id, true),
    crates: leftOnGlobe(campaign, id, false),
    left: leftGroups(campaign, (p) => pickUpPlace(campaign, p)?.world === id),
    missionCells: missionCells(campaign, id),
    psiBranch: found.branch,
    trace,
    traceSegments: trace ? travelTrace(campaign, id) : [],
  };
}

function routeOf(trip: Trip | undefined): GlobeView['route'] {
  return (trip?.legs ?? []).map((leg) => ({ cells: leg.cells, flight: flies(vehicleOf(leg.by)) }));
}

/** Felder dieser Welt, an denen zurückgelassen ist (2026-12-10): Fahrzeuge (`vehicles`) bzw. andere Gegenstände (`crates`), je wie viele Stück. */
function leftOnGlobe(campaign: Campaign, world: string, vehicles: boolean): GlobeView['vehicles'] {
  const counts = new Map<number, number>();
  for (const p of campaign.stash) {
    if (p.leftAt?.world !== world || (vehicleOfItem(p.of) !== undefined) !== vehicles) continue;
    const cell = placeCell(campaign.hexes, p.leftAt);
    if (cell !== undefined) counts.set(cell, (counts.get(cell) ?? 0) + p.count);
  }
  return [...counts].map(([cell, count]) => ({ cell, count }));
}

/** Wo genau auf der Welt ein Ort ist: die Stadt bzw. Geländeart und Lage des Felds; die ganze Welt: nichts. */
export function placeWhere(campaign: Campaign, place: Place): string | undefined {
  const hex = worldById(campaign.hexes, place.world);
  const cell = placeCell(campaign.hexes, place);
  const city = place.city === undefined ? undefined : hex?.map?.cities?.[place.city]?.name;
  const grid = hex && gridSize(hex);
  const named = cell !== undefined && hex?.map ? cellNameOf(hex.map, cell) : undefined;
  return city ?? named ?? (cell !== undefined && hex?.map && grid !== undefined ? `${LANDFORM_NAMES[landformAt(hex.map, cell)]} · ${position(surfaceGrid(grid), cell)}` : undefined);
}

export interface StashLeftGroup {
  readonly key: string;
  /** Wo: der Ort bzw. „Schiffsname“, dazu die Welt, wenn es nicht die der Gruppe ist. */
  readonly label: string;
  /** `here`: am Ort der Gruppe; `ship`: im Schiff, bei dem sie ist; `away`: nicht erreichbar. */
  readonly reach: 'here' | 'ship' | 'away';
  /** Das Feld des Orts auf dem Globus seiner Welt, wenn es eins gibt. */
  readonly world: string | undefined;
  readonly cell: number | undefined;
  /** Die Stadt des Orts, wenn er eine ist (für eine Orbitalstadt ohne Feld, etwa den Highport). */
  readonly city: number | undefined;
  readonly items: readonly { readonly key: string; readonly label: string; readonly count: number; readonly blocker: string | undefined }[];
}

/** Was zurückgelassen ist, gruppiert nach Ort bzw. Schiff; zuerst am Ort der Gruppe, dann in ihren Schiffen, dann der Rest. */
export function leftGroups(campaign: Campaign, only?: (p: Possession) => boolean): readonly StashLeftGroup[] {
  const groups = new Map<string, { label: string; reach: StashLeftGroup['reach']; world: string | undefined; cell: number | undefined; city: number | undefined; items: StashLeftGroup['items'][number][] }>();
  for (const p of campaign.stash) {
    if (withGroup(p) || (only && !only(p))) continue;
    const blocker = pickUpBlocker(campaign, p);
    let key: string;
    let label: string;
    let world: string | undefined;
    let cell: number | undefined;
    let city: number | undefined;
    let reach: StashLeftGroup['reach'];
    if (p.leftIn !== undefined) {
      const ship = campaign.ships.find((s) => s.id === p.leftIn);
      key = `ship:${p.leftIn}`;
      label = ship?.name ?? p.leftIn;
      reach = ship !== undefined && atShip(campaign, ship) ? 'ship' : 'away';
      const at = pickUpPlace(campaign, p);
      world = at?.world;
      cell = at && placeCell(campaign.hexes, at);
      city = at?.city;
    } else {
      const at = p.leftAt!;
      cell = placeCell(campaign.hexes, at);
      city = at.city;
      world = at.world;
      key = `at:${at.world}|${cell ?? `c${at.city ?? ''}`}`;
      const where = placeWhere(campaign, at);
      const worldName = worldById(campaign.hexes, at.world)?.name ?? at.world;
      label = at.world === campaign.location?.world ? (where ?? worldName) : [where, worldName].filter((t) => t !== undefined).join(', ');
      reach = groupAt(campaign, at) ? 'here' : 'away';
    }
    const item = itemOf(p.of);
    const itemLabelText = p.from === undefined ? itemLabel(item) : `${itemLabel(item)} · ${animalName(animalRowOf(campaign.hexes, p.from))}`;
    const group = groups.get(key) ?? { label, reach, world, cell, city, items: [] };
    group.items.push({ key: possessionKey(p), label: itemLabelText, count: p.count, blocker });
    groups.set(key, group);
  }
  const order = { here: 0, ship: 1, away: 2 } as const;
  return [...groups.entries()].map(([key, g]) => ({ key, ...g })).sort((a, b) => order[a.reach] - order[b.reach]);
}

/** Wo ein Feld einer Welt liegt, in Worten (Psionik 2026-12-10b): „Ora · ≈ 340 km von der Gruppe“; ohne Karte leer. */
export function cellWhere(campaign: Campaign, worldId: string, cell: number): string {
  const found = worldById(campaign.hexes, worldId);
  const size = found && gridSize(found);
  if (!found?.map || size === undefined) return '';
  const map = found.map;
  const grid = surfaceGrid(size);
  const name = (map.cities ?? []).find((c) => c.cell === cell)?.name ?? cellNameOf(map, cell) ?? `${LANDFORM_NAMES[landformAt(map, cell)]} · ${position(grid, cell)}`;
  const party = campaign.location?.world === worldId ? placeCell(campaign.hexes, campaign.location) : undefined;
  if (party === undefined || party === cell) return party === cell ? `${name} · hier` : name;
  const km = distanceKm(grid, size, party, cell);
  return `${name} · ≈ ${(km < 100 ? Math.round(km / 10) * 10 : Math.round(km / 50) * 50).toLocaleString('de-DE')} km von der Gruppe`;
}
