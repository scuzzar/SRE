import {
  cargoOf,
  cabinsOf,
  candidatesFor,
  computerModelOf,
  computerOf,
  crewOf,
  crewRoleNames,
  crewRoles,
  fitsIn,
  swapBlocker,
  hasProgram,
  holderOf,
  minimumSkill,
  missingPrograms,
  onboard,
  postsHeldBy,
  softwareSlots,
  slotUsed,
  postSkill,
  roleSkill,
  softwareBlocker,
  THRUST_PROGRAM,
  TARGET_PROGRAM,
  worksIn2b,
  type CrewRole,
  type SoftwareSlot,
  dateLabel,
  deckSlotNames,
  FUEL_PRICE,
  fundsOf,
  monthlyPaymentOf,
  ref,
  shipDesignOf,
  shipOf,
  vesselsOf,
  softwareOf,
  type Campaign,
  type DeckPlan,
  type SoftwareKind,
  flightStartBlocker,
  launchWorld,
  armamentBlocker,
  yardWarning,
  ammoBlocker,
  craftWeaponBlocker,
  weaponOfAmmo,
  loadedOf,
  shipyardBlocker,
  placePortOf,
  purchaseWarning,
  softwareWarning,
  retireShipBlocker,
  damagedAtYard,
  turretTypeOf,
  shipWeaponOf,
  turretTypes,
  shipWeapons,
  repairCostOf,
  maneuverAfter,
  jumpAfter,
  turretsDown,
  craftOf,
  craftPurchaseBlocker,
  freeCargoOf,
  holdTonsOf,
  isSmallCraft,
  type Ship,
  atShipyard,
  damagedHitsOf,
  engineeringOf,
  repairBlocker,
  FIELD_REPAIR_TARGET,
  YARD_REPAIR_TARGET,
  MATERIAL_HIT,
  MATERIAL_CRITICAL,
  FEE_HIT,
  FEE_CRITICAL,
  REPAIR_HIT,
  REPAIR_CRITICAL,
  worldById,
  replacedBy,
  loadedBlocker,
  sellableOf,
  shipAgeOf,
  shipSaleBlocker,
  shipSaleOf,
  stowageOf,
} from '../model';
import { hitZoneNames } from './time-view';

/** Ein Treffer auf der Detailseite Schaden (2026-11-27d). */
export interface RepairHit {
  readonly ship: string;
  readonly at: number;
  /** „Maneuver“, bei einem Beiboot an Bord mit seinem Namen davor. */
  readonly label: string;
  readonly critical: boolean;
  readonly patched: boolean;
  /** Was die Werft für diesen Treffer verlangt. */
  readonly yardPrice: number;
}

/** Wer einen Reparaturversuch machen kann, mit DM und Zielwert; `blockers` je Treffer in derselben Reihenfolge wie `hits`. */
export interface RepairPerson {
  readonly id: string;
  readonly name: string;
  readonly engineering: number;
  readonly need: number;
  readonly blocker: string | undefined;
  readonly blockers: readonly (string | undefined)[];
}

/** Die Detailseite Schaden (2026-11-27d): unterwegs flicken, in der Werft selbst reparieren oder auswählen und bezahlen. */
export interface RepairView {
  readonly hits: readonly RepairHit[];
  /** Das Schiff steht an einer Werft (A oder B) und die Gruppe ist bei ihm. */
  readonly atYard: boolean;
  /** Warum die Werft gerade nicht reparieren kann (seit 2026-11-30 nie; bleibt für die Oberfläche). */
  readonly yardBlocker: string | undefined;
  /** Warum die Werft hier eigentlich nicht repariert (SR 29): der Grund fürs Banner (2026-11-30). */
  readonly yardWarning: string | undefined;
  /** Zielwert des Reparaturversuchs: unterwegs 10, in der Werft 8. */
  readonly target: number;
  readonly people: readonly RepairPerson[];
  /** Material und Gebühr, wenn ein Engineer in der Werft selbst repariert. */
  readonly material: { readonly hit: number; readonly critical: number };
  readonly fee: { readonly hit: number; readonly critical: number };
}

/** Munition eines Schiffs in der Werft (2026-11-30): je Art schussbereit, im Vorrat, Preis und warum 1 bzw. 3 Stück nicht gehen. */
export interface AmmoRow {
  readonly kind: 'missile' | 'sand';
  readonly name: string;
  readonly ready: number;
  readonly stock: number;
  readonly price: number;
  readonly blockers: readonly [string | undefined, string | undefined];
}

/** Ein Beiboot an Bord in der Werft (2026-11-30): seine Bewaffnung, was es tragen darf, und seine Munition. */
export interface CraftYardRow {
  readonly id: string;
  readonly name: string;
  readonly designName: string;
  /** Die Small Craft Weaponry; die Launch hat anfangs keine, dann ein leeres Turret mit drei Plätzen. */
  readonly turrets: readonly TurretRow[];
  readonly offers: readonly ArmamentOffer[];
  readonly ammo: readonly AmmoRow[] | undefined;
}

/** Die Munitionszeilen eines Schiffs; keine, wenn es weder Racks noch Sandcaster noch Vorrat hat. */
function ammoRows(campaign: Campaign, ship: Ship): readonly AmmoRow[] | undefined {
  const rows = (['missile', 'sand'] as const).flatMap((kind): AmmoRow[] => {
    const weapon = weaponOfAmmo(kind);
    const ready = ship.turrets.reduce((n, t) => n + loadedOf(t).reduce((m, x, k) => m + (t.weapons[k] === weapon ? x : 0), 0), 0);
    const stock = kind === 'missile' ? (ship.missiles ?? 0) : (ship.sand ?? 0);
    if (!ship.turrets.some((t) => t.weapons.includes(weapon)) && stock === 0) return [];
    return [{ kind, name: kind === 'missile' ? 'Raketen' : 'Sandladungen', ready, stock, price: shipWeaponOf(weapon).ammoPrice ?? 0, blockers: [ammoBlocker(campaign, kind, 1, ship.id), ammoBlocker(campaign, kind, 3, ship.id)] }];
  });
  return rows.length === 0 ? undefined : rows;
}

/** Die Turrets eines Schiffs für die Werft; ein Small Craft ohne Bewaffnung zeigt seine leere Small Craft Weaponry. */
function turretRows(ship: Ship): readonly TurretRow[] {
  const turrets = isSmallCraft(ship) && ship.turrets.length === 0 ? [{ type: 'weaponry', weapons: [] as string[] }] : ship.turrets;
  return turrets.map((t) => {
    const kind = turretTypeOf(t.type);
    return { typeId: kind.id, typeName: kind.name, slots: kind.slots, weapons: t.weapons.map((w) => ({ id: w, name: shipWeaponOf(w).name })) };
  });
}

/** Die Schiffswaffen der Werft für dieses Schiff: mit Preis und, bei Small Craft, warum es eine nicht tragen darf. */
function weaponOffers(campaign: Campaign, ship: Ship | undefined): readonly ArmamentOffer[] {
  const funds = fundsOf(campaign);
  return shipWeapons().map((w) => {
    const blocker = ship === undefined ? undefined : craftWeaponBlocker(ship, w.id);
    return { id: w.id, name: w.name, price: w.price, affordable: funds >= w.price, ...(blocker === undefined ? {} : { blocker }) };
  });
}

/** Ein Turret auf einem Hardpoint des eigenen Schiffs (2026-11-21g). */
export interface TurretRow {
  readonly typeId: string;
  readonly typeName: string;
  readonly slots: number;
  readonly weapons: readonly { readonly id: string; readonly name: string }[];
}

/** Eine Turmart oder Schiffswaffe der Werft mit Preis (SE 10). */
export interface ArmamentOffer {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  /** Nur Turmarten: Plätze für Waffen. */
  readonly slots?: number;
  readonly affordable: boolean;
  /** Warum das Schiff diese Waffe nicht tragen darf (Small Craft, SR 34–35, 2026-11-30). */
  readonly blocker?: string;
}

/** Die Ablagen des Rechners in der Reihenfolge der Oberfläche, mit ihrem Namen (SR 38). */
export const softwareSlotRows: readonly { readonly slot: SoftwareSlot; readonly label: string }[] = [
  { slot: 'cpu', label: 'CPU · läuft' },
  { slot: 'storage', label: 'Speicher · bereit' },
  { slot: 'archive', label: 'Archiv' },
];
export type { SoftwareSlot };

/** Die Softwarearten, wie der Bereich Schiff sie schreibt (SR 38). */
const softwareKinds: Record<SoftwareKind, string> = { offensive: 'Offensiv', defensive: 'Defensiv', routine: 'Routine' };

/** Ein Posten im Unterreiter Crew (2026-11-22d): Stelle, Name, Besetzung und was die Fertigkeit wert ist. */
export interface CrewPostRow {
  /** Die Stelle in `Ship.crew`; die Detailseite am Posten arbeitet mit ihr. */
  readonly at: number;
  readonly role: CrewRole;
  /** Der Name des Posten, beim Gunner mit Nummer: „Gunner 2“. */
  readonly label: string;
  readonly who: string | undefined;
  readonly whoId: string | undefined;
  /** `/skill`: was die Fertigkeit des Besetzten auf diesem Posten wert ist. */
  readonly skill: number;
  /** Die Mindeststufe aus SR 33 als Hinweis; fehlt, wenn es keine gibt. */
  readonly minimum: number | undefined;
  /** Wie viele Posten der Besetzte hat; ab zwei zählt seine Fertigkeit überall um 1 weniger. */
  readonly posts: number;
}

/** Ein Charakter, der einen Posten bekommen kann, mit seiner Fertigkeit je Postenart. */
export interface CrewPersonRow {
  readonly id: string;
  readonly name: string;
  /** Die Posten, die er schon hat – zwei sind das Maximum. */
  readonly posts: number;
  /** Die Fertigkeit je Postenart, schon mit dem Abschlag für zwei Posten und der Small-Craft-Regel. */
  readonly skill: Record<CrewRole, number>;
}

/** Die Crew eines Schiffs oder Beiboots: seine Posten und alle, die in Frage kommen. */
export interface VesselCrewRow {
  readonly shipId: string;
  readonly name: string;
  readonly smallCraft: boolean;
  readonly posts: readonly CrewPostRow[];
  readonly people: readonly CrewPersonRow[];
}

/** Ein Programm an Bord im Unterreiter Computer (2026-11-22d). */
export interface ProgramRow {
  readonly id: string;
  readonly name: string;
  readonly slot: SoftwareSlot;
  readonly space: number;
  readonly kind: string;
  readonly effect: string;
  readonly price: number;
  /** Wirkt es in Stufe 2b? Was es nicht tut, steht ausgegraut da; in der CPU läuft nur, was dort liegt. */
  readonly works: boolean;
  /** Pflichtprogramm: ohne es kein Schub bzw. kein Turretfeuer. */
  readonly mandatory: boolean;
  /** Warum es gerade nicht in die Ablage kann; `undefined`: es passt und die Zeit ist frei. */
  readonly blocked: Readonly<Record<SoftwareSlot, string | undefined>>;
  /** Warum es nicht mit einem anderen Programm (Schlüssel: dessen id) tauschen kann; `undefined`: es geht (2026-11-30). */
  readonly swaps: Readonly<Record<string, string | undefined>>;
}

/** Der Rechner eines Schiffs mit seinen Ablagen; ein Small Craft hat keinen. */
export interface VesselSoftwareRow {
  readonly shipId: string;
  readonly name: string;
  readonly computer: string;
  readonly cpu: number;
  readonly cpuMax: number;
  readonly storage: number;
  readonly storageMax: number;
  readonly programs: readonly ProgramRow[];
  /** Was von den Pflichtprogrammen in der CPU fehlt. */
  readonly missing: readonly string[];
}

/** Ein Programm, das die Werft verkauft (SE 13). */
export interface SoftwareOfferRow {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly space: number;
  readonly price: number;
  readonly effect: string;
  /** Warum es gerade nicht zu kaufen ist: „an Bord“, „Kasse zu klein“, der Grund der Werft; `undefined`: es geht. */
  readonly blocker: string | undefined;
}
/** Anzahlung bei Bankfinanzierung, als Anteil des Preises (SR 29). */
const DOWN_PAYMENT = 0.2;

/** Ein Standardentwurf in der Werft, mit dem, was er die Kasse kostet. */
export interface ShipYardRow {
  readonly designId: string;
  /** Ein Small Craft (2026-11-21c): steht in der Werft in eigener Liste. */
  readonly smallCraft: boolean;
  /** Was aus einem gekauften Small Craft wird: „Beiboot von Kestrel, im Laderaum“ oder „eigenständig“; bei Schiffen leer. */
  readonly becomes: string;
  /** Warum der Kauf nicht geht, obwohl die Kasse reicht (zu groß für den Laderaum). */
  readonly blocker: string | undefined;
  /** Warum der Kauf hier eigentlich nicht erlaubt ist (SR 29); gekauft wird trotzdem (Owner, 30. November 2026). */
  readonly warning: string | undefined;
  readonly code: string;
  readonly name: string;
  readonly hull: number;
  readonly jump: number;
  readonly maneuver: number;
  readonly crew: string;
  readonly months: number;
  /** Die Beiboote des Entwurfs, knapp: „Ship's Boat“, „2 × Modular Cutter“; leer ohne. */
  readonly craft: string;
  readonly price: number;
  /** Anzahlung bei Bankfinanzierung: 20 % des Preises (SR 29). */
  readonly down: number;
  /** Was die Kasse wenigstens bar oder als Anzahlung hergibt; sonst ist die Zeile grau. */
  readonly affordable: boolean;
  /** Den Entwurf fährt die Gruppe gerade. */
  readonly owned: boolean;
  /** Ersetzt der Kauf das eigene Schiff, was dessen Verkauf in die Kasse bringt (2026-11-28c); sonst fehlt es. */
  readonly trade: number | undefined;
  /** Das Schiff, das der Kauf ersetzt; sonst fehlt es. */
  readonly replaces: string | undefined;
}

/** Ein Posten der Rechnung eines Verkaufs: ein Schiff oder Beiboot mit Erlös und Ablöse. */
export interface SaleLineRow {
  readonly name: string;
  readonly value: number;
  readonly payoff: number;
}

/** Eine Zeile im Reiter Verkauf der Werft (2026-11-28c): das eigene Schiff oder ein einzeln gekauftes Beiboot. */
export interface SaleRow {
  readonly id: string;
  readonly name: string;
  /** Entwurf und Alter, knapp: „Free Trader · 10 Jahre“. */
  readonly design: string;
  /** Ein Dienstschiff wird zurückgegeben statt verkauft. */
  readonly returned: boolean;
  /** Die Beiboote des Entwurfs, die mitgehen: „Beiboot 1“; leer ohne. */
  readonly along: string;
  readonly value: number;
  readonly payoff: number;
  /** Was in die Kasse geht (Erlös minus Ablöse); negativ, wenn die Ablöse größer ist. */
  readonly net: number;
  readonly lines: readonly SaleLineRow[];
  /** Warum es gerade nicht geht; `undefined`: es geht. */
  readonly blocker: string | undefined;
}

/** Der Ort der Werft: sein Name und sein Raumhafen (SR 29: dort wird gekauft). */
export interface YardPlace {
  readonly name: string;
  readonly port: string | undefined;
}

/** Ein Beiboot im Bereich Schiff. */
export interface CraftRow {
  readonly name: string;
  /** Entwurf und Beschleunigung, knapp: „Ship's Boat · 6G“. */
  readonly design: string;
  /** Wo es ist: „an Bord“, „in der Umlaufbahn von …“, „auf …“. */
  readonly where: string;
}

/** Was der Bereich Schiff zeigt: Stände des aktiven Schiffs, Deckpläne und die Werft. */
export interface ShipView {
  readonly funds: number;
  /** Cr je Tonne raffinierten Treibstoff (SR 30). */
  readonly fuelPrice: number;
  /** Das aktive Schiff; fehlt, wenn die Gruppe keins hat. */
  readonly ship:
    | {
        readonly name: string;
        readonly designId: string;
        readonly designCode: string;
        readonly designName: string;
        /** Treibstoff im Tank und Tankgröße, in Tonnen. */
        readonly fuel: number;
        readonly fuelMax: number;
        /** Davon unraffiniert, aus einem Gasriesen geschöpft (2026-11-21f). */
        readonly unrefined: number;
        /** Fracht im Laderaum (mit Gepäck und Zurückgelassenem, 2026-12-10) und Laderaumgröße ohne die Beiboote im Laderaum, in Tonnen (2026-11-21c). */
        readonly cargo: number;
        readonly cargoMax: number;
        /** Belegte Kabinen: immer die Gruppe zuerst; Passagiere kommen mit dem Handel. */
        readonly cabins: number;
        readonly cabinsMax: number;
        readonly lowBerthsUsed: number;
        readonly lowBerthsMax: number;
        /** Sprungzahl und Beschleunigung, knapp: „Jump-1 · 1G“. */
        readonly thruster: string;
        readonly jump: number;
        readonly hardpoints: number;
        readonly computerName: string;
        readonly crew: string;
        readonly basePrice: number;
        /** Die Beiboote (2026-11-21b): Name, Entwurf mit G und wo es ist. */
        readonly craft: readonly CraftRow[];
        /** Der tatsächlich gezahlte Preis. */
        readonly price: number;
        /** Kreditsumme beim Abschluss; fehlt bei einem schuldenfreien Schiff. */
        readonly initialLoan: number | undefined;
        /** Restschuld; fehlt, wenn bezahlt – die Kreditsumme bleibt als Erinnerung stehen. */
        readonly loanBalance: number | undefined;
        readonly monthlyPayment: number | undefined;
        /** Der Tag, an dem die nächste Rate fällig ist, als kalendarisches Datum; fehlt ohne Kredit. */
        readonly nextPayment: string | undefined;
        /** Die Posten der Crew und wer sie besetzen kann, je eigenes Schiff und Beiboot (2026-11-22d). */
        readonly crews: readonly VesselCrewRow[];
        /** Die Rechner mit CPU, Speicher und Archiv, je eigenes Schiff und Beiboot (2026-11-22d). */
        readonly computers: readonly VesselSoftwareRow[];
        /** Die Turrets in der Reihenfolge der Hardpoints; warum gerade nicht umgerüstet werden kann (`undefined`: es geht). */
        readonly turrets: readonly TurretRow[];
        readonly armamentBlocker: string | undefined;
        /** Umrüsten, Munition, Reparatur eigentlich nur an einer Werft (SR 29): der Grund fürs Banner; gehandelt wird trotzdem (2026-11-30). */
        readonly yardWarning: string | undefined;
        /**
         * Munition (2026-11-30): je Art schussbereit in den Magazinen, im Vorrat, Preis je Stück und
         * warum sich 1 bzw. 3 Stück gerade nicht kaufen lassen; fehlt, wenn das Schiff weder Racks noch
         * Sandcaster noch Vorrat hat.
         */
        readonly ammo: readonly AmmoRow[] | undefined;
        /** Die Beiboote an Bord mit ihrer Bewaffnung (2026-11-30). */
        readonly yardCraft: readonly CraftYardRow[];
        /** Warum das Schiff gerade nicht ausgeblendet werden kann (`undefined`: es geht). */
        readonly retireBlocker: string | undefined;
        /** Warum die Werft gerade nicht reparieren kann (`undefined`: es geht). */
        readonly repairBlocker: string | undefined;
        /** Die Bewaffnung eines Small Craft in einer Zeile, z. B. „2 × Beam Laser“; fehlt bei Schiffen (2026-11-22). */
        readonly craftWeapons: string | undefined;
        /** Schaden aus dem Raumkampf als Trefferzonen, ausgefallene Turrets (Hardpoint ab 1), Kosten der Reparatur (2026-11-21h); Beiboote an Bord mit ihrem Namen davor (2026-11-22). */
        readonly damage: readonly string[];
        readonly turretsOut: readonly number[];
        readonly repairCost: number;
        /** Die Detailseite Schaden (2026-11-27d): Treffer, Wege der Reparatur und wer es versuchen kann. */
        readonly repair: RepairView;
        /** Höchstschub und Sprung nach dem Schaden. */
        readonly maneuverNow: number;
        readonly maneuver: number;
        readonly jumpNow: number;
      }
    | undefined;
  /** Was die Werft an Turmarten und Schiffswaffen anbietet (2026-11-21g). */
  readonly turretTypes: readonly ArmamentOffer[];
  readonly shipWeapons: readonly ArmamentOffer[];
  /** Was die Werft an Software verkauft (SE 13), in der Reihenfolge der Liste (2026-11-22d). */
  readonly softwareOffer: readonly SoftwareOfferRow[];
  /** Warum sich gerade keine Software kaufen lässt (`undefined`: es geht). */
  readonly softwareBlocker: string | undefined;
  /** Software kauft man eigentlich nur an einer Werft (SR 29): der Grund fürs Banner; gekauft wird trotzdem (Owner, 30. November 2026). */
  readonly softwareWarning: string | undefined;
  /** Die Deckpläne des aktiven Entwurfs, in der Reihenfolge Deck A, B, C. */
  readonly deckPlans: readonly { readonly name: string; readonly image: string }[];
  /** Wie viele der drei Deckplan-Plätze des aktiven Entwurfs noch frei sind. */
  readonly freeDeckSlots: number;
  /** Die Standardentwürfe und Small Craft der Werft, mit dem, was sie die Kasse kosten. */
  readonly yard: readonly ShipYardRow[];
  /** Der Ort der Werft: Name des Aufenthaltsorts mit seinem Raumhafen; fehlt, wenn die Gruppe an keinem Ort ist. */
  readonly yardPlace: YardPlace | undefined;
  /** Warum der Reiter Schiffe nichts anbietet – der Grund des Sperrhinweises, wenn alle seine Zeilen gesperrt sind. */
  readonly shipsBlocker: string | undefined;
  /** Warum der Reiter Small Craft nichts anbietet – derselbe Grund für seine Zeilen. */
  readonly craftBlocker: string | undefined;
  /** Warum hier eigentlich nicht gekauft wird (SR 29), wenn es für alle Zeilen des Reiters gilt: das Banner (2026-11-30). */
  readonly shipsWarning: string | undefined;
  readonly craftWarning: string | undefined;
  /** Der Reiter Verkauf (2026-11-28c): was sich verkaufen lässt, und der Grund des Sperrhinweises, wenn alles gesperrt ist. */
  readonly sale: readonly SaleRow[];
  readonly saleBlocker: string | undefined;
  /** Der freie Laderaum des aktiven Schiffs in Tonnen; fehlt, wenn die Gruppe kein Schiff hat. */
  readonly freeCargo: number | undefined;
  readonly error: string | undefined;
  /** Der Systemflug aus dem Bereich Schiff: warum „Starten“ nicht geht (`undefined`: es geht) und ob gerade einer läuft. */
  readonly launchBlocker: string | undefined;
  readonly flying: boolean;
  /** Die Welt, an der „Starten“ den Systemflug beginnt (die des Schiffs); dort steht „Starten“ auch an der Weltkarte (2026-12-07d). */
  readonly launchFrom: string | undefined;
}

/** Der Postenname, beim Gunner mit der Stelle des Turrets (SR 33). */
function postLabel(ship: Ship, at: number): string {
  const post = crewOf(ship)[at]!;
  return post.post === 'gunner' ? `${crewRoleNames.gunner} ${(post.turret ?? 0) + 1}` : crewRoleNames[post.post];
}

/** Die Crew eines Schiffs: jeder Posten mit Besetzung und Fertigkeit, dazu jeder Charakter, der in Frage kommt. */
function crewRow(campaign: Campaign, ship: Ship): VesselCrewRow {
  const posts = crewOf(ship).map((p, at): CrewPostRow => {
    const person = holderOf(campaign, ship, at);
    return {
      at,
      role: p.post,
      label: postLabel(ship, at),
      who: person?.name,
      whoId: person?.id,
      skill: postSkill(campaign, ship, at),
      minimum: minimumSkill[p.post],
      posts: person === undefined ? 0 : postsHeldBy(campaign, person.id).length,
    };
  });
  const people = candidatesFor(campaign).map((person): CrewPersonRow => {
    const held = postsHeldBy(campaign, person.id).length;
    const penalty = held >= 2 ? 1 : 0;
    const skill = Object.fromEntries(crewRoles.map((role) => [role, Math.max(0, roleSkill(person, role, ship) - penalty)])) as Record<CrewRole, number>;
    return { id: person.id, name: person.name, posts: held, skill };
  });
  return { shipId: ship.id, name: ship.name, smallCraft: isSmallCraft(ship), posts, people };
}

/** Der Rechner eines Schiffs mit CPU, Speicher und Archiv (SE 10, SE 13). */
function computerRow(ship: Ship): VesselSoftwareRow {
  const computer = computerOf(ship);
  return {
    shipId: ship.id,
    name: ship.name,
    computer: computer === undefined ? 'kein Rechner' : computer.name,
    cpu: slotUsed(ship, 'cpu'),
    cpuMax: computer?.cpu ?? 0,
    storage: slotUsed(ship, 'storage'),
    storageMax: computer?.storage ?? 0,
    programs: onboard(ship).map((s): ProgramRow => {
      const program = softwareOf(s.program);
      const blocked = Object.fromEntries(
        softwareSlots.map((slot) => [
          slot,
          slot === s.slot ? undefined : fitsIn(ship, program.id, slot) ? undefined : 'zu wenig Platz',
        ]),
      ) as Record<SoftwareSlot, string | undefined>;
      const swaps = Object.fromEntries(onboard(ship).filter((o) => o.program !== s.program).map((o) => [o.program, swapBlocker(ship, s.program, o.program)]));
      return { id: program.id, name: program.name, slot: s.slot, space: program.space, kind: softwareKinds[program.kind], effect: program.effect, price: program.price, works: worksIn2b(program.id), mandatory: s.program === THRUST_PROGRAM || s.program === TARGET_PROGRAM, blocked, swaps };
    }),
    missing: missingPrograms(ship),
  };
}

/** Der Ort der Werft: Name der Stadt bzw. Welt des Aufenthaltsorts, mit dem Buchstaben seines Raumhafens (SR 29: dort wird gekauft). */
function yardPlaceOf(campaign: Campaign): YardPlace | undefined {
  const at = campaign.location;
  if (at === undefined) return undefined;
  const world = worldById(campaign.hexes, at.world);
  return { name: (at.city === undefined ? undefined : world?.map?.cities?.[at.city]?.name) ?? world?.name ?? at.world, port: placePortOf(campaign, at) };
}

/** Der Bereich Schiff, aus dem Spielstand und den Geräte-Deckplänen des aktiven Entwurfs. */
export function buildShipView(campaign: Campaign, deckPlans: readonly DeckPlan[], error: string | undefined): ShipView {
  const funds = fundsOf(campaign);
  const ship = shipOf(campaign);
  const plan = ship === undefined ? undefined : shipDesignOf(ship.design);
  // Die Werft (SR 29, *Wo gekauft wird*, 2026-11-28): gekauft wird nur an einer Werft, gemessen am
  // Aufenthaltsort der Gruppe; der Raumhafen entscheidet, ob ein Sprungfahrt-Entwurf oder nur ein
  // Small Craft zu haben ist. Sperrt derselbe Grund alle Zeilen eines Reiters, ist er dessen Sperrhinweis.
  const yard: readonly ShipYardRow[] = ref.ships.map((design) => {
    const down = Math.round(design.basePrice * DOWN_PAYMENT);
    const small = design.kind === 'smallCraft';
    const mother = ship !== undefined && !isSmallCraft(ship) ? ship : undefined;
    // Ersetzt der Kauf das eigene Schiff, wird es zuerst verkauft; sein Erlös zählt zur Kasse (2026-11-28c).
    const old = replacedBy(campaign, design.id);
    const blocker = craftPurchaseBlocker(campaign, design.id) ?? (old === undefined ? undefined : loadedBlocker(campaign, old.id));
    // Wo gekauft wird, sagt nur noch ein Banner (Owner, 30. November 2026).
    const warning = purchaseWarning(campaign, design.id);
    const trade = old === undefined ? undefined : shipSaleOf(campaign, old.id).net;
    return {
      designId: design.id,
      smallCraft: small,
      becomes: !small ? '' : mother ? `Beiboot von ${mother.name}, im Laderaum (${design.hull} t)` : ship ? `ersetzt ${ship.name}` : 'eigenständig, ohne Mutterschiff',
      trade,
      replaces: old?.name,
      blocker,
      warning,
      code: design.code,
      name: design.name,
      hull: design.hull,
      jump: design.jump,
      maneuver: design.maneuver,
      crew: design.crew,
      months: design.months ?? 0,
      craft: craftLabel(design.craft),
      price: design.basePrice,
      down,
      affordable: funds + (trade ?? 0) >= down && blocker === undefined,
      owned: ship !== undefined && ship.design === design.id,
    };
  });
  // Sperrt derselbe Grund alle Zeilen eines Reiters, ist er dessen Sperrhinweis; ebenso das Banner der Warnung.
  const tabBlocker = (small: boolean): string | undefined => {
    const rows = yard.filter((row) => row.smallCraft === small);
    const reason = rows[0]?.blocker;
    return reason === undefined || rows.some((row) => row.blocker !== reason) ? undefined : reason;
  };
  const tabWarning = (small: boolean): string | undefined => {
    const rows = yard.filter((row) => row.smallCraft === small);
    const reason = rows[0]?.warning;
    return reason === undefined || rows.some((row) => row.warning !== reason) ? undefined : reason;
  };
  const sale = sellableOf(campaign).map((s): SaleRow => {
    const of = shipSaleOf(campaign, s.id);
    const age = shipAgeOf(campaign, s);
    return {
      id: s.id,
      name: s.name,
      design: `${shipDesignOf(s.design).name} · ${age === 0 ? 'neu' : age === 1 ? '1 Jahr' : `${age} Jahre`}`,
      returned: of.returned,
      along: of.vessels.filter((v) => v.id !== s.id && !v.inHold).map((v) => v.name).join(', '),
      value: of.value,
      payoff: of.payoff,
      net: of.net,
      // Die Beiboote des Entwurfs stehen unter „gehen mit“, nicht als Posten mit Cr 0.
      lines: of.lines.filter((l) => l.ship.id === s.id || l.ship.inHold || l.value > 0 || l.payoff > 0).map((l) => ({ name: l.ship.name, value: l.value, payoff: l.payoff })),
      blocker: shipSaleBlocker(campaign, s.id),
    };
  });
  // Ein Grund für alle Zeilen ist der Sperrhinweis des Reiters; ohne Schiff gibt es nichts zu verkaufen.
  const saleBlocker = sale.length === 0 ? 'Die Gruppe hat kein Schiff.' : sale.every((r) => r.blocker !== undefined && r.blocker === sale[0]!.blocker) ? sale[0]!.blocker : undefined;
  return {
    funds,
    fuelPrice: FUEL_PRICE,
    ship:
      ship === undefined || plan === undefined
        ? undefined
        : {
            name: ship.name,
            designId: plan.id,
            designCode: plan.code,
            designName: plan.name,
            fuel: ship.fuel,
            fuelMax: plan.fuel,
            unrefined: ship.unrefined,
            // Mit Gepäck und Zurückgelassenem über 0,5 t (2026-12-10); kann den Laderaum überziehen (nur Warnung).
            cargo: Math.round((cargoOf(ship) + stowageOf(campaign, ship)) * 100) / 100,
            cargoMax: plan.cargo - holdTonsOf(campaign, ship),
            cabins: cabinsOf(campaign, ship).usedStaterooms,
            cabinsMax: plan.staterooms,
            lowBerthsUsed: cabinsOf(campaign, ship).usedLowBerths,
            lowBerthsMax: plan.lowBerths,
            thruster: plan.jump === 0 ? `Small Craft · ${plan.maneuver}G` : `Jump-${plan.jump} · ${plan.maneuver}G`,
            jump: plan.jump,
            hardpoints: plan.hardpoints,
            computerName: plan.computer === undefined ? 'keiner' : computerModelOf(plan.computer).name,
            crew: plan.crew,
            basePrice: plan.basePrice,
            craft: craftOf(campaign, ship.id).map((c) => craftRow(campaign, c)),
            price: ship.price,
            initialLoan: ship.initialLoan,
            loanBalance: ship.loanBalance,
            monthlyPayment: monthlyPaymentOf(ship),
            nextPayment: ship.nextPaymentDay === undefined ? undefined : dateLabel(ship.nextPaymentDay),
            crews: vesselsOf(campaign).map((v) => crewRow(campaign, v)),
            computers: vesselsOf(campaign).map((v) => computerRow(v)),
            turrets: turretRows(ship),
            armamentBlocker: armamentBlocker(campaign),
            yardWarning: yardWarning(campaign),
            ammo: ammoRows(campaign, ship),
            // Beiboote an Bord rüstet die Werft mit um (2026-11-30).
            yardCraft: isSmallCraft(ship)
              ? []
              : craftOf(campaign, ship.id)
                  .filter((c) => c.aboard === true)
                  .map((c) => ({ id: c.id, name: c.name, designName: shipDesignOf(c.design).name, turrets: turretRows(c), offers: weaponOffers(campaign, c), ammo: ammoRows(campaign, c) })),
            retireBlocker: retireShipBlocker(campaign),
            repairBlocker: undefined,
            craftWeapons: isSmallCraft(ship) ? weaponsLine(ship) : undefined,
            damage: damagedAtYard(campaign, ship).flatMap((s) => (s.damage?.hits ?? []).map((h, at) => `${s.id === ship.id ? '' : `${s.name}: `}${hitZoneNames[h]}${s.damage?.patched?.includes(at) ? ' (geflickt)' : ''}`)),
            turretsOut: turretsDown(ship.damage).map((i) => i + 1),
            repairCost: repairCostOf(campaign, ship),
            repair: repairView(campaign, ship),
            maneuverNow: maneuverAfter(ship.design, ship.damage),
            maneuver: plan.maneuver,
            jumpNow: jumpAfter(ship.design, ship.damage),
          },
    softwareOffer: ref.software.map((p) => {
      const aboard = ship === undefined ? false : hasProgram(ship, p.id);
      return { id: p.id, name: p.name, kind: softwareKinds[p.kind], space: p.space, price: p.price, effect: p.effect, blocker: ship === undefined ? 'kein Schiff' : aboard ? 'an Bord' : softwareBlocker(campaign) ?? (p.price > funds ? 'Kasse zu klein' : undefined) };
    }),
    softwareBlocker: ship === undefined ? 'kein Schiff' : softwareBlocker(campaign),
    softwareWarning: ship === undefined ? undefined : softwareWarning(campaign),
    turretTypes: turretTypes().filter((t) => !t.smallCraft).map((t) => ({ id: t.id, name: t.name, price: t.price, slots: t.slots, affordable: funds >= t.price })),
    shipWeapons: weaponOffers(campaign, ship),
    deckPlans: [...deckPlans].sort((a, b) => a.name.localeCompare(b.name)),
    freeDeckSlots: Math.max(0, deckSlotNames.length - deckPlans.length),
    // Die Entwürfe in der Reihenfolge der SR-Tabelle; bezahlbar heißt: bar oder als Anzahlung, und nur an einer Werft.
    yard,
    yardPlace: yardPlaceOf(campaign),
    shipsBlocker: tabBlocker(false),
    craftBlocker: tabBlocker(true),
    shipsWarning: tabWarning(false),
    craftWarning: tabWarning(true),
    sale,
    saleBlocker,
    freeCargo: ship === undefined ? undefined : freeCargoOf(campaign, ship),
    error,
    launchBlocker: (() => {
      const world = launchWorld(campaign);
      if (world === undefined) return ship === undefined ? 'Die Gruppe hat kein Schiff.' : 'Die Gruppe ist auf keiner Welt.';
      return flightStartBlocker(campaign, world);
    })(),
    flying: campaign.flight !== undefined,
    launchFrom: launchWorld(campaign),
  };
}

/** Die Beiboote eines Entwurfs, knapp: gleiche zusammengefasst („2 × Modular Cutter“). */
function craftLabel(craft: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const c of craft) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts].map(([id, n]) => `${n > 1 ? `${n} × ` : ''}${shipDesignOf(id).name}`).join(', ');
}

/** Ein Beiboot mit Entwurf und Ort. */
function craftRow(campaign: Campaign, craft: Ship): CraftRow {
  const plan = shipDesignOf(craft.design);
  const worldName = (id: string) => campaign.hexes.flatMap((h) => h.worlds).find((w) => w.id === id)?.name ?? id;
  const where = craft.aboard
    ? craft.inHold
      ? 'im Laderaum'
      : 'an Bord'
    : craft.place === undefined
      ? 'bei der Gruppe'
      : craft.inOrbit
        ? `in der Umlaufbahn von ${worldName(craft.place.world)}`
        : `auf ${worldName(craft.place.world)}`;
  return { name: craft.name, design: `${plan.name} · ${plan.maneuver}G · ${weaponsLine(craft)}`, where };
}

/** Die Waffen eines Small Craft in einer Zeile (2026-11-22): „2 × Beam Laser“, „unbewaffnet“, mit „ausgefallen“ nach einem Treffer. */
function weaponsLine(craft: Ship): string {
  const weapons = craft.turrets.flatMap((t) => t.weapons);
  if (weapons.length === 0) return 'unbewaffnet';
  const counts = new Map<string, number>();
  for (const w of weapons) counts.set(w, (counts.get(w) ?? 0) + 1);
  const line = [...counts].map(([w, n]) => `${n > 1 ? `${n} × ` : ''}${shipWeaponOf(w).name}`).join(', ');
  return (craft.damage?.turretsOut.length ?? 0) > 0 ? `${line} (ausgefallen)` : line;
}

/** Die Detailseite Schaden (2026-11-27d): die Treffer und jeder lebende Charakter mit seinem Stand. */
function repairView(campaign: Campaign, ship: Ship): RepairView {
  const hits = damagedHitsOf(campaign, ship).map((h): RepairHit => {
    const name = h.ship === ship.id ? '' : `${campaign.ships.find((s) => s.id === h.ship)?.name ?? 'Beiboot'}: `;
    return { ship: h.ship, at: h.at, label: `${name}${hitZoneNames[h.zone]}`, critical: h.critical, patched: h.patched, yardPrice: h.critical ? REPAIR_CRITICAL : REPAIR_HIT };
  });
  const yard = atShipyard(campaign);
  const target = yard ? YARD_REPAIR_TARGET : FIELD_REPAIR_TARGET;
  return {
    hits,
    atYard: yard,
    // Die Werft repariert überall; wo keine ist, steht der Grund als Banner (Owner, 30. November 2026).
    yardBlocker: undefined,
    yardWarning: shipyardBlocker(campaign)?.replace('umgerüstet', 'repariert').replace('Umrüsten', 'Reparieren'),
    target,
    people: candidatesFor(campaign).map((c) => {
      const engineering = engineeringOf(c);
      return { id: c.id, name: c.name, engineering, need: target - engineering, blocker: repairBlocker(campaign, c.id), blockers: hits.map((h) => repairBlocker(campaign, c.id, h)) };
    }),
    material: { hit: MATERIAL_HIT, critical: MATERIAL_CRITICAL },
    fee: { hit: FEE_HIT, critical: FEE_CRITICAL },
  };
}
