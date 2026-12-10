import type { Campaign, CharacterId } from './campaign';
import type { CareerRoll, ShipChoice } from './career';
import { DomainError } from './errors';
import type { Clock, Random } from './ports';
import { gainOf, shipDesignOf, shipWeaponOf, type Gain } from './reference';
import { bookShip, bookShipIncome, fundsOf } from './shop';
import { DAYS_PER_YEAR, MONTH_DAYS, nextMonthStart } from './time';
import type { Place } from './place';
import type { ShipDamage } from './space-combat';
import type { CrewPost } from './crew';
import { packageOf, type SoftwareSlot } from './software';
import { placePortOf, SHIPYARD_PORTS } from './armament';
import type { Cargo, Fare } from './trade';
import { releaseShips, stowageOf } from './left';

/** Ein Turret auf einem Hardpoint (Domänenmodell: `Turret`, 2026-11-21g): Turmart und Waffen, höchstens so viele wie Plätze. */
export interface Turret {
  readonly type: string;
  readonly weapons: readonly string[];
  /**
   * Das Magazin (2026-11-30): je Waffe in derselben Reihenfolge wie `weapons` die Raketen bzw.
   * Ladungen, die ein Missile Rack oder Sandcaster schussbereit hält (höchstens 3, SR 41); bei Lasern 0.
   * Fehlt es, ist jedes Magazin leer.
   */
  readonly loaded?: readonly number[];
}

/**
 * Was ein konkretes Schiff an Bord hat (Domänenmodell: `ShipSoftware`): ein Verweis auf das
 * Programm und die Ablage, in der es liegt (2026-11-22d). Nur was in der CPU liegt, läuft.
 */
export interface ShipSoftware {
  readonly program: string;
  readonly slot: SoftwareSlot;
}

/**
 * Ein Schiff der Kampagne (Domänenmodell: `Ship`). `price` ist der tatsächlich gezahlte Preis,
 * getrennt vom `basePrice` des Entwurfs. Mit Bankfinanzierung oder Merchant-Vorteil kommen Kreditsumme
 * (`initialLoan`, beim Abschluss fest), Restschuld (`loanBalance`) und Fälligkeit (`nextPaymentDay`)
 * dazu; ist die Restschuld bezahlt, entfallen beide bis auf die Kreditsumme als Erinnerung.
 * `berthedSince` ist der Tag, an dem es in den Hafen kam, in dem es liegt (2026-11-17b).
 */
export interface Ship {
  readonly id: string;
  /** Der Standardentwurf in den Referenzdaten. */
  readonly design: string;
  readonly name: string;
  /** Treibstoff im Tank, in Tonnen. */
  readonly fuel: number;
  /** Davon unraffiniert, aus einem Gasriesen geschöpft (2026-11-21f); höchstens `fuel`. */
  readonly unrefined: number;
  readonly price: number;
  readonly initialLoan?: number;
  readonly loanBalance?: number;
  /** Das Monatsende, an dem die nächste Rate fällig ist. */
  readonly nextPaymentDay?: number;
  /** Seit welchem Tag es im Hafen liegt; Grundlage der Liegegebühr. Fehlt in Ständen von vorher. */
  readonly berthedSince?: number;
  /** Der Spieltag, an dem es gebaut wurde (2026-11-28c); daraus das Alter und der Wiederverkaufswert. */
  readonly builtDay: number;
  /** Ein Dienstschiff des Scout Service (2026-11-28c): nur zurückgeben, nie verkaufen; gespeichert nur, wenn wahr. */
  readonly serviceShip?: boolean;
  /** Ausgeblendet statt gelöscht: Buchungen und Log zeigen weiter auf es. */
  readonly retired: boolean;
  readonly software: readonly ShipSoftware[];
  /** Die besetzten Posten der Crew (2026-11-22d); fehlt das Feld, ist jeder Posten frei. */
  readonly crew?: readonly CrewPost[];
  /** Die Turrets in der Reihenfolge der Hardpoints (2026-11-21g). */
  readonly turrets: readonly Turret[];
  /** Der Munitionsvorrat an Bord (2026-11-30): Raketen und Sandladungen zum Nachladen; fehlt heißt 0. */
  readonly missiles?: number;
  readonly sand?: number;
  /** Schaden aus dem Raumkampf, bis zur Reparatur (2026-11-21h); fehlt ohne Schaden. */
  readonly damage?: ShipDamage;
  /** Wo es steht (2026-11-21): Welt, Feld oder Stadt; fehlt, solange es bei der Gruppe ist (alte Stände, gerade gekauft) oder an Bord. */
  readonly place?: Place;
  /** Das Mutterschiff eines Small Craft (2026-11-21b), seine Id. */
  readonly mother?: string;
  /** Liegt im Hangar seines Mutterschiffs (2026-11-21b); gespeichert nur, wenn wahr. */
  readonly aboard?: boolean;
  /** Kreist um die Welt seines Orts, statt auf ihr zu stehen (2026-11-21b); gespeichert nur, wenn wahr. */
  readonly inOrbit?: boolean;
  /** Ein zugekauftes Beiboot liegt im Laderaum seines Mutterschiffs statt im Hangar (2026-11-21c); gespeichert nur, wenn wahr. */
  readonly inHold?: boolean;
  /** Die Ladungen im Laderaum (2026-11-27), auch die ausgeblendeten; fehlt ohne Ladung. */
  readonly hold?: readonly Cargo[];
  /** Die zahlenden Fahrgäste an Bord (2026-11-27c), auch die ausgeblendeten; fehlt ohne. */
  readonly fares?: readonly Fare[];
  /** Der Postvertrag (2026-11-27): 5 t Laderaum reserviert; gespeichert nur, wenn wahr. */
  readonly mailContract?: boolean;
}

/**
 * Ein Deckplan (Domänenmodell: `DeckPlan`): über Kampagnen hinweg gehalten, je Entwurf bis zu drei,
 * mit OneDrive abgeglichen (2026-11-17), aber nie in einer Kampagnendatei. `image` ist das Bild als
 * Data URL. Ein Plan ändert sich nie; ein neues Bild ist ein neuer Plan mit neuem `key`.
 */
export interface DeckPlan {
  /** Woran der Abgleich das Bild auf jedem Gerät wiedererkennt; zufällig, weltweit eindeutig. */
  readonly key: string;
  readonly design: string;
  readonly name: string;
  /** Das PNG als Data URL. */
  readonly image: string;
}

/** Die Plätze je Entwurf: „Deck A“ ist der erste freie. */
export const deckSlotNames = ['Deck A', 'Deck B', 'Deck C'] as const;
/** Cr je Tonne raffinierten Treibstoff (SR 30). */
export const FUEL_PRICE = 500;
/** Monatsraten, bis die Kreditsumme bezahlt ist (SR 29: 40 Jahre). */
export const LOAN_MONTHS = 480;
/** Anzahlung bei Bankfinanzierung, als Anteil des Preises (SR 29). */
const DOWN_PAYMENT = 0.2;

/** `/ship`: das nicht ausgeblendete Schiff ohne Mutterschiff, wie `focus` beim Charakter (2026-11-21b). */
export function shipOf(campaign: Campaign): Ship | undefined {
  return campaign.ships.find((s) => !s.retired && s.mother === undefined);
}

/** Ist der Entwurf des Schiffs ein Small Craft? */
export function isSmallCraft(ship: Ship): boolean {
  return shipDesignOf(ship.design).kind === 'smallCraft';
}

/** Die nicht ausgeblendeten Beiboote eines Schiffs, in der Reihenfolge der Kampagne. */
export function craftOf(campaign: Campaign, mother: string): readonly Ship[] {
  return campaign.ships.filter((s) => !s.retired && s.mother === mother);
}

/** Alle eigenen Schiffe und Small Craft, die nicht ausgeblendet sind: das aktive Schiff und seine Beiboote. */
export function vesselsOf(campaign: Campaign): readonly Ship[] {
  const ship = shipOf(campaign);
  return ship === undefined ? [] : [ship, ...craftOf(campaign, ship.id)];
}

/** Wo ein Schiff ist: an Bord dort, wo sein Mutterschiff ist; ohne eigenen Ort `undefined` (bei der Gruppe). */
export function whereIs(campaign: Campaign, ship: Ship): Ship | undefined {
  if (!ship.aboard || ship.mother === undefined) return ship;
  const mother = campaign.ships.find((s) => s.id === ship.mother);
  return mother === undefined ? undefined : whereIs(campaign, mother);
}

/** Ein Schiff mit neuen Werten, die übrigen bleiben. */
export function changeShip(campaign: Campaign, id: string, change: (ship: Ship) => Ship): Campaign {
  return { ...campaign, ships: campaign.ships.map((s) => (s.id === id ? change(s) : s)) };
}

export function shipById(campaign: Campaign, id: string): Ship {
  const ship = campaign.ships.find((s) => s.id === id);
  if (ship === undefined) throw new DomainError(`Das Schiff ${id} gibt es nicht.`);
  return ship;
}

/** Das aktive Schiff; ohne sagt die Regel, dass die Gruppe keins hat. */
export function activeShip(campaign: Campaign): Ship {
  const ship = shipOf(campaign);
  if (ship === undefined) throw new DomainError('Die Gruppe hat kein Schiff.');
  return ship;
}

function nextShipId(ships: readonly Ship[]): string {
  const numbers = ships.map((s) => Number(s.id.slice(1))).filter((n) => Number.isInteger(n) && n > 0);
  return `s${Math.max(0, ...numbers) + 1}`;
}

/**
 * Standard-Bordsoftware eines neuen Schiffs, mit Ablagen (Hausregel, 16. November 2026; Ablagen
 * seit 2026-11-22d): das Standardpaket des Entwurfs, ein Schiff mit Turret dazu *Target*.
 */
export function standardSoftware(design: string): readonly ShipSoftware[] {
  return packageOf(design, designTurrets(design));
}

/** `/monthlyPayment`: ein Vierhundertachtzigstel der Kreditsumme (SR 29); ein schuldenfreies Schiff hat keine. */
export function monthlyPaymentOf(ship: Ship): number | undefined {
  return ship.initialLoan === undefined ? undefined : Math.round(ship.initialLoan / LOAN_MONTHS);
}

/** Die erste Rate: am ersten Monatsende, das mindestens vier Wochen nach dem Erwerb liegt (2026-11-17b). */
export function firstPaymentDay(day: number): number {
  return nextMonthStart(day + MONTH_DAYS - 1);
}

/**
 * Gibt alle Posten eines Charakters frei (2026-11-22d): wird er gelöscht, verliert er sie wie beim
 * Sterben. Steht er noch auf einem Posten, wäre die Datei beim nächsten Lesen nicht zu gebrauchen.
 */
export function unseat(campaign: Campaign, id: CharacterId): Campaign {
  if (!campaign.ships.some((s) => s.crew?.some((p) => p.who === id))) return campaign;
  return { ...campaign, ships: campaign.ships.map((s) => (s.crew === undefined ? s : { ...s, crew: s.crew.filter((p) => p.who !== id) })) };
}

/** Aus einem Objekt die optionalen Felder entfernen, die null sind – gespeichert wird, was es gibt. */
export function without<T extends object>(value: T, ...keys: (keyof T)[]): T {
  return Object.fromEntries(Object.entries(value).filter(([key]) => !keys.some((k) => key === k))) as T;
}

/** Das Namensmuster der Beiboote eines neuen Schiffs: „Beiboot 1“, „Beiboot 2“ … (2026-11-21b). */
export const CRAFT_NAME = 'Beiboot';

/** Tonnen im Laderaum eines Schiffs, die zugekaufte Beiboote belegen: je Beiboot sein Rumpf (2026-11-21c). */
export function holdTonsOf(campaign: Campaign, ship: Ship): number {
  return craftOf(campaign, ship.id)
    .filter((c) => c.inHold)
    .reduce((sum, c) => sum + shipDesignOf(c.design).hull, 0);
}

/** Tonnen Laderaum, die der Postvertrag reserviert (SR 30). */
export const MAIL_TONS = 5;

/** `/cargo`: die Tonnen aller nicht ausgeblendeten Ladungen, dazu 5 t bei einem Postvertrag (2026-11-27). */
export function cargoOf(ship: Ship): number {
  return (ship.hold ?? []).filter((c) => !c.retired).reduce((sum, c) => sum + c.tons, 0) + (ship.mailContract ? MAIL_TONS : 0) + ammoTonsOf(ship);
}

/**
 * Der freie Laderaum: Laderaum des Entwurfs minus Ladungen minus die Rümpfe der Beiboote im Laderaum
 * minus Gepäck und Zurückgelassenes über 0,5 t (`/stowage`, 2026-12-10). Kann unter 0 fallen (nur Warnung).
 */
export function freeCargoOf(campaign: Campaign, ship: Ship): number {
  return Math.round((shipDesignOf(ship.design).cargo - cargoOf(ship) - holdTonsOf(campaign, ship) - stowageOf(campaign, ship)) * 100) / 100;
}

/** Der Name des nächsten Beiboots eines Schiffs: „Beiboot n“ mit der nächsten freien Nummer. */
function nextCraftName(ships: readonly Ship[], mother: string): string {
  const taken = new Set(ships.filter((s) => !s.retired && s.mother === mother).map((s) => s.name));
  let n = 1;
  while (taken.has(`${CRAFT_NAME} ${n}`)) n++;
  return `${CRAFT_NAME} ${n}`;
}

/** Warum ein Small Craft dieses Entwurfs nicht hinzukommen kann (zu groß für den Laderaum des aktiven Schiffs); `undefined`, wenn es kann. */
export function craftPurchaseBlocker(campaign: Campaign, design: string): string | undefined {
  const plan = shipDesignOf(design);
  const active = shipOf(campaign);
  if (plan.kind !== 'smallCraft' || active === undefined || isSmallCraft(active)) return undefined;
  const free = freeCargoOf(campaign, active);
  return plan.hull > free ? `${plan.name} braucht ${plan.hull} t im Laderaum; frei sind ${free.toLocaleString('de-DE')} t.` : undefined;
}

/**
 * Ein Schiff kommt hinzu, das bisher aktive wird samt seinen Beibooten ausgeblendet. `initialLoan` ist
 * die Kreditsumme beim Abschluss – ohne bleibt es schuldenfrei; mit Kredit ist die erste Rate an einem
 * Monatsende frühestens vier Wochen später fällig. Das neue Schiff liegt von heute an im Hafen. Für
 * jedes Beiboot seines Entwurfs kommt ein eigenes Schiff an Bord dazu, mit vollem Tank, Preis 0 (im
 * Grundpreis enthalten) und ohne Kredit (2026-11-21b).
 *
 * Ein Small Craft (2026-11-21c) wird mit Schiff dessen Beiboot im Laderaum, an Bord; ohne Schiff
 * gehört es der Gruppe eigenständig und ist ihr aktives Schiff. Ein eigenständiges Small Craft wird
 * beim nächsten Schiff dessen Beiboot im Laderaum, wenn sein Rumpf hineinpasst, sonst ausgeblendet.
 * ⚑ Kommt zu einem eigenständigen Small Craft ein weiteres Small Craft, ersetzt es das alte wie ein
 * Schiff (ein Small Craft trägt keine Beiboote).
 */
/** Die Turrets ab Werft (2026-11-21g); ein Small Craft kommt mit seiner Bewaffnung, meist Lasern (2026-11-22). */
export function designTurrets(design: string): Turret[] {
  // Ab Werft sind die Magazine voll (⚑ 2026-11-30, der Patrol Cruiser mit seinen Racks).
  return shipDesignOf(design).turrets.map((t) => withFullMagazines({ type: t.type, weapons: [...t.weapons] }));
}

/** Das Magazin je Waffe eines Turrets (2026-11-30): gespeichert oder leer. */
export function loadedOf(turret: Turret): readonly number[] {
  return turret.weapons.map((_, i) => turret.loaded?.[i] ?? 0);
}

/** Wie viele Raketen bzw. Ladungen eine Waffe schussbereit hält (SR 41: 3); Laser 0. */
export function magazineOf(weapon: string): number {
  return shipWeaponOf(weapon).magazine ?? 0;
}

/** Ein Turret mit vollen Magazinen. */
export function withFullMagazines(turret: Turret): Turret {
  const loaded = turret.weapons.map((w) => magazineOf(w));
  return loaded.some((n) => n > 0) ? { ...turret, loaded } : { type: turret.type, weapons: turret.weapons };
}

/** Ein Turret mit diesem Magazin; ohne Munition fällt die Angabe weg. */
export function withLoaded(turret: Turret, loaded: readonly number[]): Turret {
  const { loaded: _l, ...rest } = turret;
  void _l;
  return loaded.some((n) => n > 0) ? { ...rest, loaded: turret.weapons.map((_, i) => loaded[i] ?? 0) } : rest;
}

/** Raketen und Ladungen im Vorrat zusammen (2026-11-30). */
export function ammoStockOf(ship: Ship): number {
  return (ship.missiles ?? 0) + (ship.sand ?? 0);
}

/** Wie viele Raketen bzw. Ladungen eine Tonne fasst: 50 kg je Stück (SR 33), ⚑ 20 je Tonne (2026-11-30). */
export const AMMO_PER_TON = 20;

/** Tonnen Laderaum, die der Munitionsvorrat belegt: je angefangene 20 Stück 1 t (⚑ 2026-11-30). */
export function ammoTonsOf(ship: Ship): number {
  return Math.ceil(ammoStockOf(ship) / AMMO_PER_TON);
}

/**
 * Die Turrets eines gespeicherten Schiffs: die gespeicherten, soweit es welche hat (2026-11-21g).
 * Spielstände von davor haben keine; vor 2026-11-22 war kein Small Craft bewaffnet, eines ohne
 * Turrets bekommt die seines Entwurfs – beide bekommen die des Entwurfs.
 */
export function storedTurrets(design: string, stored: readonly { readonly type: string; readonly weapons: readonly string[]; readonly loaded?: readonly number[] | undefined }[] | undefined): Turret[] {
  if (stored !== undefined && !(stored.length === 0 && shipDesignOf(design).kind === 'smallCraft')) return stored.map((t) => (t.loaded === undefined ? { type: t.type, weapons: [...t.weapons] } : withLoaded({ type: t.type, weapons: [...t.weapons] }, t.loaded)));
  return designTurrets(design);
}

export function addShip(campaign: Campaign, design: string, initialLoan: number | undefined, serviceShip = false): { campaign: Campaign; ship: Ship } {
  const plan = shipDesignOf(design);
  const builtDay = campaign.day;
  const active = shipOf(campaign);
  const small = plan.kind === 'smallCraft';
  const loan = initialLoan === undefined ? {} : { initialLoan, loanBalance: initialLoan, nextPaymentDay: firstPaymentDay(campaign.day) };
  if (small && active !== undefined && !isSmallCraft(active)) {
    const blocker = craftPurchaseBlocker(campaign, design);
    if (blocker) throw new DomainError(blocker);
    const boat: Ship = { id: nextShipId(campaign.ships), design: plan.id, name: nextCraftName(campaign.ships, active.id), fuel: plan.fuel, unrefined: 0, price: plan.basePrice, ...loan, builtDay, retired: false, software: [], turrets: designTurrets(plan.id), mother: active.id, aboard: true, inHold: true };
    return { campaign: { ...campaign, ships: [...campaign.ships, boat] }, ship: boat };
  }
  const ship: Ship = {
    id: nextShipId(campaign.ships),
    design: plan.id,
    name: plan.name,
    fuel: plan.fuel,
    unrefined: 0,
    price: plan.basePrice,
    ...loan,
    berthedSince: campaign.day,
    builtDay,
    ...(serviceShip ? { serviceShip: true } : {}),
    retired: false,
    software: standardSoftware(plan.id),
    // Ab Werft mit den Turrets des Entwurfs; sie stecken im Grundpreis (2026-11-21g), bei Small Craft mit Lasern (2026-11-22).
    turrets: designTurrets(plan.id),
  };
  // Ein eigenständiges Small Craft wird Beiboot im Laderaum des neuen Schiffs, wenn es hineinpasst.
  const keep = !small && active !== undefined && isSmallCraft(active) && shipDesignOf(active.design).hull <= plan.cargo ? active : undefined;
  const ships: Ship[] = [
    ...campaign.ships.map((s): Ship => {
      if (s.id === keep?.id) return s.place === undefined ? { ...s, mother: ship.id, aboard: true, inHold: true } : { ...s, mother: ship.id, inHold: true };
      return s.retired ? s : { ...s, retired: true };
    }),
    ship,
  ];
  plan.craft.forEach((craft) => {
    const boat = shipDesignOf(craft);
    ships.push({ id: nextShipId(ships), design: boat.id, name: nextCraftName(ships, ship.id), fuel: boat.fuel, unrefined: 0, price: 0, builtDay, retired: false, software: [], turrets: designTurrets(boat.id), mother: ship.id, aboard: true });
  });
  // Was im ersetzten Schiff liegt, kommt ins Gepäck der Gruppe (2026-12-10, wie beim Verkauf).
  const replaced = new Set(campaign.ships.filter((s) => !s.retired && s.id !== keep?.id).map((s) => s.id));
  return { campaign: releaseShips({ ...campaign, ships }, replaced), ship };
}

/**
 * Das Schiff, das ein Kauf dieses Entwurfs ersetzt (2026-11-28c): das aktive Schiff, außer das Gekaufte
 * wird dessen Beiboot oder ein eigenständiges Small Craft passt als Beiboot in den Laderaum des neuen.
 */
export function replacedBy(campaign: Campaign, design: string): Ship | undefined {
  const active = shipOf(campaign);
  if (active === undefined) return undefined;
  const plan = shipDesignOf(design);
  if (plan.kind === 'smallCraft') return isSmallCraft(active) ? active : undefined;
  return isSmallCraft(active) && shipDesignOf(active.design).hull <= plan.cargo ? undefined : active;
}

/** Bar der volle Preis, bei der Bank 20 % Anzahlung (SR 29). */
export function downPaymentOf(design: string, method: 'cash' | 'bank'): number {
  const plan = shipDesignOf(design);
  return method === 'bank' ? Math.round(plan.basePrice * DOWN_PAYMENT) : plan.basePrice;
}

/**
 * Kauf in der Werft: bar der volle Preis, bei der Bank 20 % Anzahlung und die doppelte Preissumme
 * als Kreditsumme (SR 29, zusammen 220 %). Gekauft wird überall; außerhalb einer Werft zeigt das Blatt
 * den Grund (`purchaseWarning`, Owner 30. November 2026). `craftPurchaseBlocker` prüft den Laderaum.
 * Ersetzt der Kauf das aktive Schiff, wird es zuerst verkauft (ein Dienstschiff zurückgegeben,
 * 2026-11-28c); Erlös und Ablöse gehen vor der Anzahlung durch die Kasse, die danach reichen muss.
 */
export function buyShip(campaign: Campaign, design: string, method: 'cash' | 'bank', clock: Clock): Campaign {
  // Wo gekauft wird, ist seit dem 30. November 2026 nur ein Hinweis (`purchaseWarning`, Owner).
  const craft = craftPurchaseBlocker(campaign, design);
  if (craft !== undefined) throw new DomainError(craft);
  const plan = shipDesignOf(design);
  const down = downPaymentOf(design, method);
  const old = replacedBy(campaign, design);
  const loaded = old === undefined ? undefined : loadedBlocker(campaign, old.id);
  if (loaded !== undefined) throw new DomainError(loaded);
  const sale = old === undefined ? undefined : shipSaleOf(campaign, old.id);
  // Reicht die Kasse nach dem Verkauf nicht, scheitert die Buchung der Anzahlung – und mit ihr alles.
  const sold = sale === undefined ? campaign : settleSale(campaign, sale, clock);
  const added = addShip(sold, design, method === 'bank' ? plan.basePrice * 2 : undefined);
  return bookShip(added.campaign, -down, added.ship.id, 'price', clock);
}

/** Der Wiederverkaufswert eines neuen Schiffs in Prozent des gezahlten Preises (Owner, 28. November 2026). */
const RESALE_PERCENT = 90;

/** `/age`: die vollen Jahre (365 Tage) vom Baudatum bis heute, nie unter 0 (2026-11-28c). */
export function shipAgeOf(campaign: Campaign, ship: Ship): number {
  return Math.max(0, Math.floor((campaign.day - ship.builtDay) / DAYS_PER_YEAR));
}

/** `/resaleValue`: der gezahlte Preis abzüglich 10 % und 1 % je volles Jahr Alter, abgerundet, nie unter 0. */
export function resaleValueOf(campaign: Campaign, ship: Ship): number {
  return Math.max(0, Math.floor((ship.price * (RESALE_PERCENT - shipAgeOf(campaign, ship))) / 100));
}

/** `/payoff`: 40 % der Restschuld, abgerundet – der finanzierte Anteil ohne künftige Zinsen; fehlt ohne Restschuld. */
export function payoffOf(ship: Ship): number | undefined {
  return ship.loanBalance === undefined || ship.loanBalance <= 0 ? undefined : Math.floor((ship.loanBalance * 2) / 5);
}

/** Ein Schiff oder Beiboot in einem Verkauf: was es bringt und was von seiner Restschuld abzulösen ist. */
export interface SaleLine {
  readonly ship: Ship;
  readonly value: number;
  readonly payoff: number;
}

/**
 * Was ein Verkauf bewegt (2026-11-28c): `ship` ist das verkaufte Schiff oder Beiboot, `vessels` alles,
 * was dabei ausgeblendet wird (das Schiff und seine Beiboote), `lines` was gebucht wird. Ein Dienstschiff
 * wird zurückgegeben (`returned`): es und die Beiboote seines Entwurfs ohne Buchung, einzeln gekaufte
 * Beiboote darauf werden verkauft. `net` ist, was in die Kasse geht (Erlös minus Ablöse).
 */
export interface ShipSale {
  readonly ship: Ship;
  readonly returned: boolean;
  readonly vessels: readonly Ship[];
  readonly lines: readonly SaleLine[];
  readonly value: number;
  readonly payoff: number;
  readonly net: number;
}

export function shipSaleOf(campaign: Campaign, id: string): ShipSale {
  const ship = shipById(campaign, id);
  const vessels = ship.mother === undefined ? [ship, ...craftOf(campaign, ship.id)] : [ship];
  const returned = ship.serviceShip === true;
  const sold = returned ? vessels.filter((v) => v.inHold) : vessels;
  const lines = sold.map((v): SaleLine => ({ ship: v, value: resaleValueOf(campaign, v), payoff: payoffOf(v) ?? 0 }));
  const value = lines.reduce((sum, l) => sum + l.value, 0);
  const payoff = lines.reduce((sum, l) => sum + l.payoff, 0);
  return { ship, returned, vessels, lines, value, payoff, net: value - payoff };
}

/**
 * Warum ein Schiff wegen seiner Ladung nicht verkauft werden kann (Owner, 28. November 2026: „erstmal
 * nein“): Ladung, Fahrgäste oder ein Postvertrag an Bord, auf ihm oder einem Beiboot, das mitgeht.
 */
export function loadedBlocker(campaign: Campaign, id: string): string | undefined {
  for (const v of shipSaleOf(campaign, id).vessels) {
    const what = (v.hold ?? []).some((c) => !c.retired) ? 'Ladung' : (v.fares ?? []).some((f) => !f.retired) ? 'Fahrgäste' : v.mailContract ? 'den Postvertrag' : undefined;
    if (what !== undefined) return `${v.name} hat noch ${what} an Bord. Verkauft wird ein Schiff erst leer.`;
  }
  return undefined;
}

/** Was sich in der Werft verkaufen lässt: das aktive Schiff, danach seine einzeln gekauften Beiboote. */
export function sellableOf(campaign: Campaign): readonly Ship[] {
  const ship = shipOf(campaign);
  return ship === undefined ? [] : [ship, ...craftOf(campaign, ship.id).filter((c) => c.inHold)];
}

/** Warum dieses Schiff oder Beiboot jetzt nicht verkauft werden kann; `undefined`, wenn es geht (2026-11-28c). */
export function shipSaleBlocker(campaign: Campaign, id: string): string | undefined {
  const ship = campaign.ships.find((s) => s.id === id);
  const active = shipOf(campaign);
  if (ship === undefined || ship.retired || active === undefined) return 'Die Gruppe hat dieses Schiff nicht.';
  if (ship.mother !== undefined && ship.mother === active.id && !ship.inHold) return `${ship.name} gehört zum Entwurf von ${active.name} und geht nur mit ihm.`;
  if (ship.id !== active.id && (ship.mother !== active.id || !ship.inHold)) return 'Verkauft werden nur das eigene Schiff und seine einzeln gekauften Beiboote.';
  if (campaign.flight !== undefined) return 'Während eines Systemflugs wird nichts verkauft.';
  const verb = ship.serviceShip ? 'zurückgegeben' : 'verkauft';
  if (campaign.location === undefined) return `Die Gruppe ist an keinem Ort. Erst einen Ort setzen; ${verb} wird an Raumhafen A oder B.`;
  const port = placePortOf(campaign, campaign.location);
  if (port === undefined || !SHIPYARD_PORTS.includes(port)) return `Hier gibt es keine Werft. ${ship.serviceShip ? 'Zurückgegeben' : 'Verkauft'} wird an Raumhafen A (Schiffe und Small Craft) oder B (nur Small Craft).`;
  if (port !== 'A' && shipDesignOf(ship.design).jump > 0) return `Raumhafen B nimmt keine Schiffe mit Jump Drive. ${ship.name} wird an Raumhafen A ${verb}.`;
  const loaded = loadedBlocker(campaign, id);
  if (loaded !== undefined) return loaded;
  const sale = shipSaleOf(campaign, id);
  if (sale.net < 0 && fundsOf(campaign) < -sale.net) return `Die Ablöse ist um Cr${(-sale.net).toLocaleString('de-DE')} höher als der Erlös; so viel hat die Kasse nicht.`;
  return undefined;
}

/**
 * Verkauft das aktive Schiff samt seinen Beibooten oder ein einzeln gekauftes Beiboot (2026-11-28c):
 * Erlös und Ablöse werden gebucht, die Restschuld ist danach getilgt, und alles Verkaufte wird
 * ausgeblendet (*Ausblenden statt Löschen*). Ein Dienstschiff wird zurückgegeben.
 */
export function sellShip(campaign: Campaign, id: string, clock: Clock): Campaign {
  const blocker = shipSaleBlocker(campaign, id);
  if (blocker) throw new DomainError(blocker);
  return settleSale(campaign, shipSaleOf(campaign, id), clock);
}

function settleSale(campaign: Campaign, sale: ShipSale, clock: Clock): Campaign {
  let after = campaign;
  for (const line of sale.lines) {
    if (line.value > 0) after = bookShipIncome(after, line.value, line.ship.id, 'sale', clock, `Verkauf ${line.ship.name}`);
    if (line.payoff > 0) after = bookShip(after, -line.payoff, line.ship.id, 'payoff', clock, `Ablöse der Restschuld ${line.ship.name}`);
  }
  const gone = new Set(sale.vessels.map((v) => v.id));
  const paid = new Set(sale.lines.map((l) => l.ship.id));
  // Was im verkauften Schiff liegt, kommt ins Gepäck der Gruppe (2026-12-10).
  return releaseShips({ ...after, ships: after.ships.map((s) => (!gone.has(s.id) ? s : { ...(paid.has(s.id) ? without(s, 'loanBalance', 'nextPaymentDay') : s), retired: true })) }, gone);
}

/** Der freie Tankraum in Tonnen. */
export function freeTankOf(ship: Ship): number {
  return shipDesignOf(ship.design).fuel - ship.fuel;
}

/**
 * Treibstoff je Sprung, in Tonnen (`ShipDesign./jumpFuel`, Hausregel 16. November 2026):
 * Tankinhalt durch Sprungzahl, gerundet – die SR-30-Formel braucht Energiewerks-Ratings,
 * die die Referenzdaten nicht haben. Ein voller Tank reicht damit genau für so viele
 * Sprünge, wie der Entwurf Sprung kann.
 */
export function jumpFuelOf(design: string): number {
  const plan = shipDesignOf(design);
  // Small Craft springen nicht (2026-11-21b).
  return plan.jump === 0 ? 0 : Math.round(plan.fuel / plan.jump);
}

/** Volltanken bzw. auffüllen: Cr 500 je Tonne raffinierten Treibstoff (SR 30), höchstens bis der Tank voll ist. */
export function buyFuel(campaign: Campaign, tons: number, clock: Clock): Campaign {
  const ship = activeShip(campaign);
  if (!Number.isInteger(tons) || tons < 1) throw new DomainError('Getankt wird in ganzen Tonnen ab 1 t.');
  const free = freeTankOf(ship);
  if (tons > free) throw new DomainError(`Der Tank fasst noch ${free} t.`);
  const booked = bookShip(campaign, -tons * FUEL_PRICE, ship.id, 'fuel', clock);
  return { ...booked, ships: booked.ships.map((s) => (s.id === ship.id ? { ...s, fuel: s.fuel + tons } : s)) };
}

/** Was auf dem Schiffsbogen steht: Name und Treibstoff in Tonnen; die Fracht sind seit 2026-11-27 Ladungen. */
export interface ShipInput {
  readonly name: string;
  readonly fuel: number;
}

export function validShipInput(design: string, input: ShipInput): ShipInput {
  const name = input.name.trim();
  if (name === '') throw new DomainError('Ein Schiff braucht einen Namen.');
  const plan = shipDesignOf(design);
  // Small Craft haben Tanks und Exzess-Tonnage mit Bruchteilen (Ship's Boat 1,8 t), Schiffe ganze Tonnen.
  const small = plan.kind === 'smallCraft';
  if (!Number.isFinite(input.fuel) || input.fuel < 0 || (!small && !Number.isInteger(input.fuel))) throw new DomainError(small ? 'Der Treibstoff ist eine Zahl ab 0.' : 'Der Treibstoff ist eine Zahl ganzer Tonnen ab 0.');
  if (input.fuel > plan.fuel) throw new DomainError(`Der Tank fasst ${plan.fuel} t.`);
  return { name, fuel: input.fuel };
}

/** Bearbeiten des Schiffsbogens: Name, Treibstoff und Fracht von Hand korrigieren. */
export function updateShip(campaign: Campaign, id: string, input: ShipInput): Campaign {
  const ship = shipById(campaign, id);
  const valid = validShipInput(ship.design, input);
  // Unraffinierter Treibstoff ist ein Teil des Tankinhalts (2026-11-21f).
  return { ...campaign, ships: campaign.ships.map((s) => (s.id === id ? { ...s, ...valid, unrefined: Math.min(s.unrefined, valid.fuel) } : s)) };
}

/** Umbenennen über das Stift-Symbol am Namen. */
export function renameShip(campaign: Campaign, id: string, name: string): Campaign {
  const ship = shipById(campaign, id);
  return updateShip(campaign, id, { name, fuel: ship.fuel });
}

/** Warum das aktive Schiff jetzt nicht ausgeblendet werden kann; `undefined`, wenn es geht. */
export function retireShipBlocker(campaign: Campaign): string | undefined {
  if (shipOf(campaign) === undefined) return 'Die Gruppe hat kein Schiff.';
  if (campaign.flight !== undefined) return 'Während eines Systemflugs wird kein Schiff ausgeblendet.';
  return undefined;
}

/**
 * Blendet das aktive Schiff von Hand aus (Owner, 22. November 2026: die Spielleitung, etwa um danach
 * ein eigenständiges Small Craft zu kaufen). Nichts wird gelöscht: Das Schiff und seine Beiboote
 * bekommen `retired`, Buchungen und Log zeigen sie weiter; Raten zahlt ein ausgeblendetes Schiff nicht.
 */
export function retireShip(campaign: Campaign): Campaign {
  const blocker = retireShipBlocker(campaign);
  if (blocker) throw new DomainError(blocker);
  const ship = activeShip(campaign);
  const gone = new Set(campaign.ships.filter((s) => s.id === ship.id || s.mother === ship.id).map((s) => s.id));
  // Was darin liegt, kommt ins Gepäck der Gruppe (2026-12-10).
  return releaseShips({ ...campaign, ships: campaign.ships.map((s) => (gone.has(s.id) ? { ...s, retired: true } : s)) }, gone);
}

/** Der noch nicht entschiedene Ship-Vorteil: Entwurf und ob er schuldenfrei wäre. */
export interface PendingShipGain {
  readonly design: string;
  readonly debtFree: boolean;
}

/** Was ein Vorteile-Wurf an Schiff vorgibt, wenn er eins gibt: Zeile mit `ship`, sonst keine. */
function shipGainRow(roll: CareerRoll): Gain | undefined {
  return roll.kind === 'benefit' && roll.gained !== undefined ? gainOf(roll.gained) : undefined;
}

/**
 * Der Ship-Vorteil der laufenden Erschaffung, dessen Wirkung noch offen ist: der letzte
 * Vorteile-Wurf mit Schiff, für den `shipChoice` fehlt und bei dem die Gruppe schon ein Schiff
 * eines anderen Entwurfs hat. Ohne aktives Schiff oder bei demselben Entwurf wirkt der Vorteil
 * sofort (siehe `applyShipGain`) und ist nie offen.
 */
export function pendingShipGain(campaign: Campaign): PendingShipGain | undefined {
  const rolls = campaign.generation?.career.rolls ?? [];
  for (const roll of [...rolls].reverse()) {
    const gain = shipGainRow(roll);
    if (gain?.ship === undefined) continue;
    if (roll.shipChoice !== undefined) return undefined;
    const active = shipOf(campaign);
    if (active === undefined || active.design === gain.ship) return undefined;
    return { design: gain.ship, debtFree: gain.shipDebtFree === true };
  }
  return undefined;
}

/** Der Entwurf des Scout Service: aus dem schuldenfreien Ship-Vorteil wird er Dienstschiff (2026-11-28c). */
export const SCOUT_DESIGN = 'S';

/**
 * Ein Schiff aus einem Stand von vor 2026-11-28c, das als Dienstschiff gilt: ein Scout/Courier ohne
 * Kredit und ohne Mutterschiff kam aus dem schuldenfreien Ship-Vorteil der Erschaffung. Alle Schiffe
 * von vorher gelten als am Tag des Ladens gebaut (eine Buchung trägt keinen Spieltag).
 */
export function legacyServiceShip(ship: { readonly design: string; readonly initialLoan?: number | undefined; readonly mother?: string | undefined }): boolean {
  return ship.design === SCOUT_DESIGN && ship.initialLoan === undefined && ship.mother === undefined;
}

/** Jahre, für die ein weiterer Ship-Vorteil steht (Regeltext zum Free Trader, 2026-11-28c). */
const GAIN_YEARS = 10;

/**
 * Ein neues Schiff aus dem Ship-Vorteil (2026-11-28c): schuldenfrei (der Scout als Dienstschiff) oder
 * mit gemachter Anzahlung und der Kreditsumme wie beim Bankkauf, 200 % des Preises, 480 Raten.
 */
function addGainedShip(campaign: Campaign, design: string, debtFree: boolean): Campaign {
  return addShip(campaign, design, debtFree ? undefined : shipDesignOf(design).basePrice * 2, debtFree && design === SCOUT_DESIGN).campaign;
}

/**
 * Ein weiterer Ship-Vorteil für dasselbe Schiff steht für zehn Jahre Besitz (2026-11-28c): das
 * Baudatum rückt 10 Jahre zurück, 120 Raten fallen weg (ein Viertel der Kreditsumme, nie unter 0).
 */
function ageByGain(ship: Ship): Ship {
  const older = { ...ship, builtDay: ship.builtDay - GAIN_YEARS * DAYS_PER_YEAR };
  if (ship.loanBalance === undefined || ship.initialLoan === undefined) return older;
  const balance = ship.loanBalance - Math.round(ship.initialLoan / 4);
  return balance <= 0 ? without(older, 'loanBalance', 'nextPaymentDay') : { ...older, loanBalance: balance };
}

/**
 * Der Ship-Vorteil, soweit er sofort wirkt: ohne Schiff der Gruppe legt er es an – beim Scout
 * schuldenfrei als Dienstschiff, beim Merchant neu mit 200 % des Preises als Kredit (2026-11-28c).
 * Derselbe Entwurf macht das Schiff 10 Jahre älter und streicht 120 Raten. Für einen
 * anderen Entwurf tut er nichts – die Wahl trifft `chooseShipGain` (offen bleibt sie über
 * `pendingShipGain`), bei `random` entscheidet sie der Zufall.
 */
export function gainShip(campaign: Campaign, design: string, debtFree: boolean, random?: Random): Campaign {
  const active = shipOf(campaign);
  if (active === undefined) return addGainedShip(campaign, design, debtFree);
  if (active.design === design) return changeShip(campaign, active.id, ageByGain);
  if (random === undefined) return campaign;
  return chooseShipGain(campaign, random.int(0, 1) === 0 ? 'keep' : 'switch');
}

/**
 * Lässt die Ship-Vorteile der laufenden Erschaffung wirken, soweit sie sofort wirken: ohne Schiff
 * legt er es an, derselbe Entwurf zahlt die Restschuld ab. Für einen andern Entwurf bleibt die Wahl
 * offen – die trifft `chooseShipGain` (im Schritt-für-Schritt-Ablauf) oder der Zufall (`runGeneration`).
 */
export function resolveShipGains(campaign: Campaign): Campaign {
  let after = campaign;
  for (const roll of campaign.generation?.career.rolls ?? []) {
    const gain = shipGainRow(roll);
    if (gain?.ship === undefined || roll.shipChoice !== undefined) continue;
    const active = shipOf(after);
    if (active !== undefined && active.design !== gain.ship) continue;
    after = gainShip(after, gain.ship, gain.shipDebtFree === true);
  }
  return after;
}

/**
 * Die Wahl zum noch offenen Ship-Vorteil: **behalten** lässt den Vorteil wirkungslos im
 * Lebenslauf stehen, **wechseln** blendet das alte Schiff samt Restschuld aus und legt das neue an.
 * In beiden Fällen steht die Wahl am Wurf.
 */
export function chooseShipGain(campaign: Campaign, choice: ShipChoice): Campaign {
  const pending = pendingShipGain(campaign);
  if (pending === undefined || campaign.generation === undefined) throw new DomainError('Es ist kein Schiff zu wählen.');
  const rolls = [...campaign.generation.career.rolls].reverse();
  const at = rolls.findIndex((roll) => shipGainRow(roll)?.ship !== undefined && roll.shipChoice === undefined);
  if (at < 0) throw new DomainError('Es ist kein Schiff zu wählen.');
  const index = campaign.generation.career.rolls.length - 1 - at;
  const rollsWithChoice = campaign.generation.career.rolls.map((roll, i) => (i === index ? { ...roll, shipChoice: choice } : roll));
  const career = { ...campaign.generation.career, rolls: rollsWithChoice };
  const chosen: Campaign = { ...campaign, generation: { ...campaign.generation, career } };
  return choice === 'switch' ? addGainedShip(chosen, pending.design, pending.debtFree) : chosen;
}

/**
 * Der freie Deckplan-Platz eines Entwurfs für ein neues Bild: „Deck A“, sonst „Deck B“, sonst „Deck C“.
 * Liegen schon drei Pläne da (über den Abgleich auch auf Deck D …), geht keiner mehr dazu.
 */
export function freeDeckSlot(plans: readonly DeckPlan[]): string {
  const slot = plans.length < deckSlotNames.length ? deckSlotNames.find((name) => !plans.some((p) => p.name === name)) : undefined;
  if (slot === undefined) throw new DomainError(`Mehr als ${deckSlotNames.length} Deckpläne je Entwurf gehen nicht.`);
  return slot;
}

/**
 * Der nächste Platz, den keiner der genannten belegt: Deck A, B, C und danach, nur über den Abgleich
 * („beide behalten“), Deck D, Deck E … bis Deck Z.
 */
export function nextDeckSlot(taken: readonly string[]): string {
  for (let i = 0; i < 26; i++) {
    const name = `Deck ${String.fromCharCode(65 + i)}`;
    if (!taken.includes(name)) return name;
  }
  throw new DomainError('Alle Deckplan-Plätze dieses Entwurfs sind belegt.');
}

/** Ein Deckplan-Platz: „Deck A“ bis „Deck Z“. */
export const deckSlotPattern = /^Deck [A-Z]$/;
