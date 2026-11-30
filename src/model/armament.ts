import type { Campaign } from './campaign';
import { DomainError } from './errors';
import type { Clock } from './ports';
import type { Place } from './place';
import { shipDesignOf, shipWeaponOf, turretTypeOf } from './reference';
import { worldById } from './sector';
import { activeShip, ammoTonsOf, freeCargoOf, isSmallCraft, loadedOf, magazineOf, withLoaded, type Ship, type Turret } from './ship';
import { bookShip, fundsOf } from './shop';
import { starportLetter } from './surface-map';
import { shipDepartureBlocker } from './landing';
import { withPostsOf } from './crew';
import { computerOf, discard, hasProgram, plugIn, stow, swapPrograms, type SoftwareSlot } from './software';
import { softwareOf } from './reference';
import type { ShipCost } from './shop';

// Bewaffnung in der Werft (Domänenmodell 2026-11-21g): Auf jedem Hardpoint des eigenen Schiffs kann ein
// Turret sitzen, bestückt mit so vielen Waffen, wie die Turmart Plätze hat (SE 10, SR 32). Eingebaut und
// ausgebaut wird nur an einem Raumhafen A oder B (SR 29: dort gibt es Werften), mit der Gruppe beim
// Schiff. Jeder Einbau kostet den Preis aus der Kasse; Ausbauen bringt nichts zurück (Owner).

/** Die Häfen mit Werft (SR 29). */
export const SHIPYARD_PORTS: readonly string[] = ['A', 'B'];

/** Der Hafen eines Ortes: der Hafen seiner Stadt; auf einer Welt ohne Globus der Raumhafen des UWP; ohne Ort kein Hafen. */
export function placePortOf(campaign: Campaign, place: Place | undefined): string | undefined {
  if (place === undefined) return undefined;
  const world = worldById(campaign.hexes, place.world);
  if (world?.map !== undefined) return place.city === undefined ? undefined : world.map.cities?.[place.city]?.port;
  const starport = world?.uwp.starport;
  return starport === undefined ? undefined : starportLetter(starport);
}

/** Der Hafen, an dem das Schiff steht: der Hafen seiner Stadt; auf einer Welt ohne Globus der Raumhafen des UWP. */
export function shipPortOf(campaign: Campaign, ship: Ship): string | undefined {
  return placePortOf(campaign, ship.place ?? campaign.location);
}

/** Warum das eigene Schiff jetzt nicht an die Werft kann (Umrüsten, Reparieren); `undefined`, wenn es geht. */
export function shipyardBlocker(campaign: Campaign): string | undefined {
  const ship = activeShip(campaign);
  if (campaign.flight !== undefined) return 'Während eines Systemflugs wird nicht umgerüstet.';
  const away = shipDepartureBlocker(campaign);
  if (away) return away;
  const port = shipPortOf(campaign, ship);
  if (port === undefined || !SHIPYARD_PORTS.includes(port)) return `Umrüsten geht nur an einer Werft: ${ship.name} muss in einer Stadt mit Raumhafen A oder B stehen.`;
  return undefined;
}

/**
 * Warum ein Entwurf hier eigentlich nicht zu kaufen ist (SR 29, *Wo gekauft wird*, 2026-11-28): gekauft
 * wird am Aufenthaltsort der Gruppe, und nur an einer Werft – an Raumhafen A jeder Standardentwurf und
 * jedes Small Craft, an B nichts mit Jump Drive (also nur Small Craft), sonst nirgends. Seit dem
 * 30. November 2026 (Owner) nur noch ein Hinweis: Der Kauf geht trotzdem, das Blatt zeigt den Grund als
 * Banner. `undefined`: der Kauf ist hier nach den Regeln erlaubt.
 */
export function purchaseWarning(campaign: Campaign, design: string): string | undefined {
  if (campaign.location === undefined) return 'Die Gruppe ist an keinem Ort. Erst einen Ort setzen; gekauft wird an Raumhafen A oder B.';
  const port = placePortOf(campaign, campaign.location);
  if (port === undefined || !SHIPYARD_PORTS.includes(port)) return 'Hier gibt es keine Werft. Umrüsten, Reparieren und Kaufen nur an Raumhafen A (Schiffe und Small Craft) oder B (nur Small Craft).';
  if (port !== 'A' && shipDesignOf(design).jump > 0) return 'Raumhafen B baut keine Schiffe mit Jump Drive. Standardentwürfe gibt es an Raumhafen A; Small Craft auch hier.';
  return undefined;
}

/**
 * Das Schiff, das die Werft umrüstet (2026-11-30): das aktive, oder ein Beiboot, das an Bord des
 * aktiven Schiffs liegt.
 */
export function armedVessel(campaign: Campaign, shipId?: string): Ship {
  const active = activeShip(campaign);
  if (shipId === undefined || shipId === active.id) return active;
  const craft = campaign.ships.find((s) => s.id === shipId && !s.retired && s.mother === active.id && s.aboard === true);
  if (craft === undefined) throw new DomainError('Dieses Beiboot liegt nicht an Bord.');
  return craft;
}

/**
 * Warum das eigene Schiff (oder sein Beiboot `shipId`) jetzt nicht umgerüstet werden kann; `undefined`,
 * wenn es geht. Seit dem 30. November 2026 (Owner) sperrt die Werft nicht mehr – wo keine ist, sagt es
 * `yardWarning` als Banner. Small Craft rüstet die Werft seit 2026-11-30 auch um.
 */
export function armamentBlocker(campaign: Campaign, shipId?: string): string | undefined {
  armedVessel(campaign, shipId);
  return undefined;
}

/**
 * Warum Umrüsten, Munition und Reparatur hier eigentlich nicht gehen (SR 29: nur an einer Werft an
 * Raumhafen A oder B, mit der Gruppe beim Schiff, nicht im Systemflug). Seit dem 30. November 2026
 * (Owner) nur ein Hinweis als Banner; gehandelt wird trotzdem.
 */
export function yardWarning(campaign: Campaign): string | undefined {
  return shipyardBlocker(campaign);
}

/**
 * Warum ein Small Craft diese Waffe nicht tragen darf (SR 34–35, 2026-11-30): Laser nur bis zur Zahl
 * seines Typs (die Launch keinen), der Rest Racks und Sandcaster; ein Fighter trägt nur eine Waffenart.
 */
export function craftWeaponBlocker(ship: Ship, weapon: string): string | undefined {
  const plan = shipDesignOf(ship.design);
  if (plan.kind !== 'smallCraft') return undefined;
  const carried = ship.turrets.flatMap((t) => t.weapons);
  const lasers = carried.filter((w) => w.endsWith('laser')).length;
  if (weapon.endsWith('laser') && lasers >= (plan.lasers ?? 0)) return (plan.lasers ?? 0) === 0 ? `${plan.name} trägt keine Laser.` : `${plan.name} trägt höchstens ${plan.lasers} Laser.`;
  if (plan.id === FIGHTER && carried.some((w) => w !== weapon)) return 'Ein Fighter trägt nur eine Waffenart.';
  return undefined;
}

/** Der Fighter: eine Waffenart (SR 35). */
const FIGHTER = 'fighter';

/**
 * Setzt die Turrets des Schiffs und baut dabei die Gunner-Posten um (2026-11-22d): `oldOf` sagt,
 * welcher alte Turret auf jeder neuen Stelle sitzt, damit sein Gunner ihm folgt.
 */
function withTurrets(campaign: Campaign, ship: Ship, turrets: readonly Turret[], oldOf?: (at: number) => number): Campaign {
  const crew = withPostsOf({ ...ship, turrets }, ship.crew, oldOf);
  const held = crew.some((p) => p.who !== undefined) ? { crew } : {};
  return { ...campaign, ships: campaign.ships.map((s) => (s.id === ship.id ? { ...s, turrets, ...held } : s)) };
}

function ready(campaign: Campaign, shipId?: string): Ship {
  const blocker = armamentBlocker(campaign, shipId);
  if (blocker) throw new DomainError(blocker);
  return armedVessel(campaign, shipId);
}

/** Ein Small Craft hat keine Turrets zum Tauschen, nur seine Bewaffnung (2026-11-30). */
function turretsOnly(ship: Ship): void {
  if (isSmallCraft(ship)) throw new DomainError(`${ship.name} ist ein Small Craft: nur Waffen ein- und ausbauen, keine Turrets.`);
}

function pay(campaign: Campaign, ship: Ship, price: number, text: string, clock: Clock, cost: ShipCost = 'armament'): Campaign {
  if (price > fundsOf(campaign)) throw new DomainError(`${text} kostet Cr ${price.toLocaleString('de-DE')}, in der Kasse ist Cr ${fundsOf(campaign).toLocaleString('de-DE')}.`);
  return bookShip(campaign, -price, ship.id, cost, clock, text);
}

/** Warum sich keine Software kaufen lässt: Das Schiff hat keinen Rechner (2026-11-22d). Geworfen wird überall (Owner). */
export function softwareBlocker(campaign: Campaign): string | undefined {
  const ship = activeShip(campaign);
  const rechner = computerOf(ship);
  if (rechner === undefined) return `${ship.name} hat keinen Rechner; ein Small Craft hat keine Programme.`;
  return undefined;
}

/**
 * Warum Software hier eigentlich nicht zu kaufen ist: Die Werft ist zu (SR 29). Seit dem 30. November
 * 2026 (Owner) nur ein Hinweis als Banner; gekauft wird trotzdem.
 */
export function softwareWarning(campaign: Campaign): string | undefined {
  return shipyardBlocker(campaign);
}

/**
 * Kauft ein Softwareprogramm für das eigene Schiff (Werft, 2026-11-22d): jedes Programm der
 * Software-Liste zum Listenpreis (SE 13), bar aus der Kasse, jedes höchstens einmal an Bord. Es
 * kommt in den Speicher, ist dort kein Platz, ins Archiv.
 */
export function buySoftware(campaign: Campaign, program: string, clock: Clock): Campaign {
  const blocker = softwareBlocker(campaign);
  if (blocker !== undefined) throw new DomainError(blocker);
  const ship = activeShip(campaign);
  const kind = softwareOf(program);
  if (hasProgram(ship, program)) throw new DomainError(`${kind.name} ist schon an Bord.`);
  const paid = pay(campaign, ship, kind.price, `${kind.name} · Software`, clock, 'software');
  return withSoftware(paid, ship, stow(ship, program));
}

/** Wirft ein Programm von Bord, überall und ohne Erstattung (Owner, 2026-11-22d). */
export function discardSoftware(campaign: Campaign, program: string): Campaign {
  const ship = activeShip(campaign);
  if (!hasProgram(ship, program)) throw new DomainError(`${softwareOf(program).name} ist nicht an Bord.`);
  return withSoftware(campaign, ship, discard(ship, program));
}

/** Steckt ein Programm in eine andere Ablage (2026-11-22d). */
export function plugSoftware(campaign: Campaign, program: string, slot: SoftwareSlot): Campaign {
  const ship = activeShip(campaign);
  // Umstecken ist immer frei, auch im Raumkampf (Owner, 30. November 2026: „Ich halte mich einfach dran.“).
  return withSoftware(campaign, ship, plugIn(ship, program, slot));
}

/** Tauscht die Ablagen zweier Programme des aktiven Schiffs (Owner, 30. November 2026), frei wie das Umstecken. */
export function swapSoftware(campaign: Campaign, a: string, b: string): Campaign {
  const ship = activeShip(campaign);
  return withSoftware(campaign, ship, swapPrograms(ship, a, b));
}

function withSoftware(campaign: Campaign, ship: Ship, next: Ship): Campaign {
  return { ...campaign, ships: campaign.ships.map((s) => (s.id === ship.id ? next : s)) };
}

/** Baut auf dem nächsten freien Hardpoint ein Turret der Turmart `type` ein. */
export function installTurret(campaign: Campaign, type: string, clock: Clock): Campaign {
  const ship = ready(campaign);
  turretsOnly(ship);
  const kind = turretTypeOf(type);
  const hardpoints = shipDesignOf(ship.design).hardpoints;
  if (ship.turrets.length >= hardpoints) throw new DomainError(`${ship.name} hat keinen freien Hardpoint (${hardpoints}).`);
  const paid = pay(campaign, ship, kind.price, `${kind.name} auf Hardpoint ${ship.turrets.length + 1}`, clock);
  return withTurrets(paid, ship, [...ship.turrets, { type: kind.id, weapons: [] }]);
}

/** Ersetzt das Turret `index` durch eines der Turmart `type`; seine Waffen ziehen mit um, soweit Plätze da sind. */
export function replaceTurret(campaign: Campaign, index: number, type: string, clock: Clock): Campaign {
  const ship = ready(campaign);
  turretsOnly(ship);
  const turret = turretAt(ship, index);
  const kind = turretTypeOf(type);
  if (kind.id === turret.type) throw new DomainError(`Turret ${index + 1} ist schon ein ${kind.name}.`);
  const paid = pay(campaign, ship, kind.price, `${kind.name} statt ${turretTypeOf(turret.type).name} auf Hardpoint ${index + 1}`, clock);
  // Was aus einer Waffe fällt, die keinen Platz mehr hat, geht mit ihrer Munition in den Vorrat (⚑ 2026-11-30).
  const moved = { ...turret, type: kind.id, weapons: turret.weapons.slice(0, kind.slots) };
  const next = withLoaded(moved, loadedOf(turret).slice(0, kind.slots));
  return withStock(withTurrets(paid, ship, ship.turrets.map((t, i) => (i === index ? next : t))), ship.id, turret.weapons.slice(kind.slots), loadedOf(turret).slice(kind.slots));
}

/** Bestückt einen freien Platz des Turrets `index` mit der Schiffswaffe `weapon`. */
export function installWeapon(campaign: Campaign, index: number, weapon: string, clock: Clock, shipId?: string): Campaign {
  const found = ready(campaign, shipId);
  // Ein Small Craft ohne Bewaffnung (die Launch) bekommt seine Small Craft Weaponry beim ersten Einbau (2026-11-30).
  const ship = isSmallCraft(found) && found.turrets.length === 0 ? { ...found, turrets: [{ type: CRAFT_WEAPONRY, weapons: [] }] } : found;
  const turret = turretAt(ship, index);
  const kind = turretTypeOf(turret.type);
  const arm = shipWeaponOf(weapon);
  if (turret.weapons.length >= kind.slots) throw new DomainError(`Turret ${index + 1} (${kind.name}) hat keinen freien Platz.`);
  const craft = craftWeaponBlocker(ship, arm.id);
  if (craft) throw new DomainError(craft);
  const paid = pay(campaign, ship, arm.price, isSmallCraft(ship) ? `${arm.name} für ${ship.name}` : `${arm.name} in Turret ${index + 1}`, clock);
  // Ein neuer Rack oder Sandcaster ist leer (2026-11-30).
  return withTurrets(paid, ship, ship.turrets.map((t, i) => (i === index ? withLoaded({ ...t, weapons: [...t.weapons, arm.id] }, [...loadedOf(t), 0]) : t)));
}

/** Die Bewaffnung eines Small Craft (SE 10, 2026-11-22). */
const CRAFT_WEAPONRY = 'weaponry';

/** Baut die Waffe an Platz `slot` des Turrets `index` aus; Geld gibt es dafür nicht zurück (Owner). */
export function removeWeapon(campaign: Campaign, index: number, slot: number, shipId?: string): Campaign {
  const ship = ready(campaign, shipId);
  const turret = turretAt(ship, index);
  if (turret.weapons[slot] === undefined) throw new DomainError('Dort ist keine Waffe.');
  const loaded = loadedOf(turret);
  const next = withLoaded({ ...turret, weapons: turret.weapons.filter((_, k) => k !== slot) }, loaded.filter((_, k) => k !== slot));
  return withStock(withTurrets(campaign, ship, ship.turrets.map((t, i) => (i === index ? next : t))), ship.id, [turret.weapons[slot]], [loaded[slot] ?? 0]);
}

/** Baut das Turret `index` samt seinen Waffen aus; die übrigen rücken auf (Owner: ohne Erlös). */
export function removeTurret(campaign: Campaign, index: number): Campaign {
  const ship = ready(campaign);
  turretsOnly(ship);
  const turret = turretAt(ship, index);
  return withStock(withTurrets(campaign, ship, ship.turrets.filter((_, i) => i !== index), (at) => (at < index ? at : at + 1)), ship.id, turret.weapons, loadedOf(turret));
}

/** Die Munition ausgebauter Waffen geht in den Vorrat des Schiffs (⚑ 2026-11-30): Raketen aus Racks, Ladungen aus Sandcastern. */
function withStock(campaign: Campaign, shipId: string, weapons: readonly string[], loaded: readonly number[]): Campaign {
  const missiles = weapons.reduce((n, w, i) => n + (w === MISSILE_RACK ? (loaded[i] ?? 0) : 0), 0);
  const sand = weapons.reduce((n, w, i) => n + (w === SANDCASTER ? (loaded[i] ?? 0) : 0), 0);
  if (missiles + sand === 0) return campaign;
  return { ...campaign, ships: campaign.ships.map((s) => (s.id === shipId ? { ...s, missiles: (s.missiles ?? 0) + missiles, sand: (s.sand ?? 0) + sand } : s)) };
}

/** Die Waffen mit Munition (2026-11-30). */
export const MISSILE_RACK = 'missile-rack';
export const SANDCASTER = 'sandcaster';

/** Was die Werft an Munition verkauft (2026-11-30): Raketen oder Sandladungen. */
export type AmmoKind = 'missile' | 'sand';

/** Die Waffe, die diese Munition verschießt. */
export const weaponOfAmmo = (kind: AmmoKind): string => (kind === 'missile' ? MISSILE_RACK : SANDCASTER);

/**
 * Warum sich jetzt keine Munition kaufen lässt (2026-11-30): die Werft ist zu (wie beim Umrüsten, auch
 * für Small Craft nicht), oder der Laderaum reicht nicht für den Vorrat.
 */
export function ammoBlocker(campaign: Campaign, kind: AmmoKind, count: number, shipId?: string): string | undefined {
  // Ohne Werft nur ein Banner (`yardWarning`, Owner 30. November 2026).
  if (!Number.isInteger(count) || count < 1) return 'Wenigstens eine Rakete oder Ladung.';
  const ship = armedVessel(campaign, shipId);
  const fill = fillMagazines(ship, kind, count);
  const after = { ...ship, missiles: (ship.missiles ?? 0) + (kind === 'missile' ? fill.rest : 0), sand: (ship.sand ?? 0) + (kind === 'sand' ? fill.rest : 0) };
  const extra = ammoTonsOf(after) - ammoTonsOf(ship);
  const free = freeCargoOf(campaign, ship);
  if (extra > free) return `Der Vorrat braucht ${extra} t mehr Laderaum (20 Stück je Tonne); frei sind ${free.toLocaleString('de-DE')} t.`;
  const price = count * (shipWeaponOf(weaponOfAmmo(kind)).ammoPrice ?? 0);
  if (price > fundsOf(campaign)) return `Das kostet Cr ${price.toLocaleString('de-DE')}, in der Kasse ist Cr ${fundsOf(campaign).toLocaleString('de-DE')}.`;
  return undefined;
}

/** Füllt die leeren Plätze der Magazine dieser Munition auf; was nicht hineinpasst, ist `rest`. */
function fillMagazines(ship: Ship, kind: AmmoKind, count: number): { readonly turrets: readonly Turret[]; readonly rest: number } {
  let left = count;
  const weapon = weaponOfAmmo(kind);
  const turrets = ship.turrets.map((t) => {
    const loaded = loadedOf(t).map((n, i) => {
      if (t.weapons[i] !== weapon || left === 0) return n;
      const add = Math.min(left, magazineOf(weapon) - n);
      left -= add;
      return n + add;
    });
    return withLoaded(t, loaded);
  });
  return { turrets, rest: left };
}

/**
 * Kauft Munition in der Werft (2026-11-30): Raketen zu Cr5.000, Sandladungen zu Cr400 (SR 33), bar
 * (Buchung `ship` mit `shipCost` ammunition). Gekauftes füllt zuerst die leeren Plätze der Magazine,
 * der Rest geht in den Vorrat, der je angefangene 20 Stück 1 t Laderaum belegt (⚑).
 */
export function buyAmmunition(campaign: Campaign, kind: AmmoKind, count: number, clock: Clock, shipId?: string): Campaign {
  const blocker = ammoBlocker(campaign, kind, count, shipId);
  if (blocker) throw new DomainError(blocker);
  const ship = armedVessel(campaign, shipId);
  const price = count * (shipWeaponOf(weaponOfAmmo(kind)).ammoPrice ?? 0);
  const paid = pay(campaign, ship, price, `${count} ${kind === 'missile' ? (count === 1 ? 'Rakete' : 'Raketen') : count === 1 ? 'Sandladung' : 'Sandladungen'} · Munition`, clock, 'ammunition');
  const fill = fillMagazines(ship, kind, count);
  return {
    ...paid,
    ships: paid.ships.map((s) => (s.id === ship.id ? { ...s, turrets: fill.turrets, ...(kind === 'missile' ? { missiles: (s.missiles ?? 0) + fill.rest } : { sand: (s.sand ?? 0) + fill.rest }) } : s)),
  };
}

function turretAt(ship: Ship, index: number): Turret {
  const turret = ship.turrets[index];
  if (turret === undefined) throw new DomainError(`Turret ${index + 1} gibt es nicht.`);
  return turret;
}

/**
 * Prüft die Bewaffnung eines geladenen Schiffs: höchstens ein Turret je Hardpoint, Waffen nur auf freien
 * Plätzen; ein Small Craft hat höchstens eine Bewaffnung mit so vielen Lasern, wie es tragen darf (2026-11-22).
 */
export function checkTurrets(ship: Ship): void {
  const plan = shipDesignOf(ship.design);
  const small = plan.kind === 'smallCraft';
  if (ship.turrets.length > (small ? 1 : plan.hardpoints)) throw new DomainError(small ? `${ship.name} hat mehr als eine Bewaffnung.` : `${ship.name} hat mehr Turrets als Hardpoints.`);
  for (const turret of ship.turrets) {
    const kind = turretTypeOf(turret.type);
    if (kind.smallCraft !== small) throw new DomainError(`${ship.name}: Ein ${kind.name} passt nicht auf ${small ? 'ein Small Craft' : 'ein Schiff'}.`);
    if (turret.weapons.length > kind.slots) throw new DomainError(`${ship.name}: Ein ${kind.name} hat mehr Waffen als Plätze.`);
    for (const w of turret.weapons) shipWeaponOf(w);
    // Das Magazin (2026-11-30): je Waffe höchstens so viel, wie sie schussbereit hält (Laser nichts).
    if (turret.loaded !== undefined && (turret.loaded.length !== turret.weapons.length || turret.loaded.some((n, i) => n > magazineOf(turret.weapons[i]!)))) throw new DomainError(`${ship.name}: Ein Magazin hält mehr, als die Waffe fasst.`);
  }
  if (small && ship.turrets.flatMap((t) => t.weapons).filter((w) => w.endsWith('laser')).length > (plan.lasers ?? 0)) throw new DomainError(`${ship.name} hat mehr Laser, als ein ${plan.name} tragen darf.`);
  if (plan.id === FIGHTER && new Set(ship.turrets.flatMap((t) => t.weapons)).size > 1) throw new DomainError(`${ship.name}: Ein Fighter trägt nur eine Waffenart.`);
}
