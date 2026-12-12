import { z } from 'zod';
import { anyCharacterOf, EPOCH, keepFocus, npcRoles, validateCharacter, validName, type Stamp, type Campaign, type CampaignId, type Character, type Possession } from './campaign';
import { MAX_TERMS, replay, type Career, type CareerRoll } from './career';
import { DomainError } from './errors';
import { mapDirections, minMapPaths, pathKinds, scatters, type MapDirection, type PathKind } from './card-roll';
import { animalIds, checkDamageRoll, checkVolley, filterDiceOf, ATTACK_TARGET } from './combat';
import { FILTER_HELD_TARGET, FILTER_TARGET } from './hold';
import { checkEventDamage, checkSave } from './events';
import { checkButchering } from './loot';
import { encounterAnimalRow, ESCAPED_BAND, upgradeDistances, upgradeNpcs, type Encounter } from './encounter';
import { animalRowOf, animalTypeOf, checkAnimalTable, eventRowOf, terrainOf } from './animals';
import { animalTraits } from '../data';
import { checkJourney } from './travel';
import { checkSystemJourney } from './system-journey';
import { MAX_PASSED_DAYS, START_DAY } from './time';
import { checkAssaultDamage, psiAbilityOf, validatePsionics, type Psionics } from './psionics';
import { checkOf, encounterChecks } from './encounter-check';
import { checkInterprets, checkKinds, isRandomEvent, legacyWritings, physical, recoveryKinds, strikes, withQuestion, type AttackResult, type Butchering, type CardPick, type CheckRoll, type GoodsRoll, type PriceRoll, type Journey, type SystemJourney, type SpaceBattle, type SpaceAttack, type DamageControl, type OrdnanceLaunch, type MissileStrike, type ShipRepair, type DamageRoll, type LogEntry, type Note, type Recovery, type TripDay, type EncounterStart, type EncounterEnd, type Arrival, type PsiBranchSearch, type PsiTest, type PsiTraining, type PsiPractice, type PsiUse, type Writing } from './log';
import { checkRecovery } from './wounds';
import { missionStates, validateMissions, type Mission, type MissionPlace } from './mission';
import { armorClasses, psiRanges, psiTalentIds, computerModelOf, encounterTypeOf, entryOf, eventFocusOf, itemOf, oddsOf, patronOf, ranges, ref, shipDesignOf, slotOfEntry, softwareOf, weaponOf } from './reference';
import { checkTurrets } from './armament';
import { checkCrew, CrewRoleSchema, type CrewPost } from './crew';
import { SoftwareSlotSchema, slotsFit, withSlots, TARGET_PROGRAM, type SoftwareSlot } from './software';
import { battleOutcomes, checkDamage, hitZones, intents } from './space-combat';
import { characteristics } from './rules';
import { bookingKinds, shipCosts, shipIncomes, validateBookings, type Booking } from './shop';
import { cargoKinds, checkTrade, firstWorldOf, freightSizes, legacyHold, type Cargo, type Market } from './trade';
import type { Ship } from './ship';
import { legacyServiceShip, storedTurrets, withLoaded } from './ship';
import { checkTrip } from './trip';
import { battlePhases, checkFlight, legacyElapsed, type Departure, type SystemFlight } from './flight';
import { checkVoyage } from './voyage';
import { addToStash, settleStash } from './stash';
import type { City, SurfaceMap } from './surface-map';
import { checkPlace, type Place } from './place';
import { hexFromFlat, hexFromRolls, temperatureIds, travelZones, uwpKinds, validateHexes, withHighports, worldById, worldOf, type Hex, type LegacyWorldRoll, type World } from './sector';
import { checkSector, plainSector, type Density, type Sector } from './subsector';
import { checkStarSystems } from './star-system';

/**
 * Die Kampagnendatei: eine Kampagne als JSON, zum Sichern und Weitergeben. Sie enthält alles, was an
 * der Kampagne hängt, aber keine Entwürfe und keine Referenzdaten; Verweise bleiben Ids.
 */
export const campaignFileFormat = 'solo-rpg-engine/kampagne';
export const campaignFileVersion = 2;

const die = z.number().int().min(1).max(6);
/** Der Moraltest einer Partei: 2W6, ihr DM und die Runde, in der er fiel (S. 5). */
const morale = z.object({ dice: z.tuple([die, die]), dm: z.number().int(), round: z.number().int().min(1) });
const dice = z.tuple([die, die]);
const at = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'kein Zeitpunkt');
/**
 * Schriftliches (2026-12-03): getippter Text oder Schreibspur, nie beides und nie leer.
 * Punkte jeder Schreibspur liegen als Dreierefolge `x, y, druck` in einem Strich.
 */
const writing = z
  .object({
    text: z.string().trim().min(1).optional(),
    ink: z
      .object({
        width: z.number().int().min(1),
        height: z.number().int().min(1),
        strokes: z.array(z.array(z.number().min(0)).refine((p) => p.length >= 3 && p.length % 3 === 0 && p.every((v, i) => i % 3 !== 2 || v <= 1), 'Jeder Punkt hat Druck von 0 bis 1.')).min(1),
      })
      .optional(),
  })
  .refine((w) => (w.text === undefined) !== (w.ink === undefined), 'Schriftliches ist Text oder Schreibspur, nie beides und nie keins.');
/** Der Spieltag eines Eintrags; fehlt bei Einträgen von vor der Spielzeit. */
const day = z.number().int().min(0).optional();

/** Das Gruppengepäck aus der Datei: `parked` (bis 2026-12-10) heißt jetzt `leftAt`; Gleiches am selben Ort zählt zusammen. */
function stashFromFile(stash: readonly z.infer<typeof StashPossessionSchema>[]): readonly Possession[] {
  let out: readonly Possession[] = [];
  for (const { parked, leftAt, ...p } of stash) {
    const at = leftAt ?? parked;
    out = addToStash(out, stripped({ ...p, ...(at === undefined || p.leftIn !== undefined ? {} : { leftAt: placeFromFile(at) }) }) as Possession);
  }
  return out;
}

/** Ein Ort (2026-11-14j); Dateien von davor nennen nur die Welt als Text (0304). */
const PlaceSchema = z.union([z.string().min(1), z.object({ world: z.string().min(1), cell: z.number().int().optional(), city: z.number().int().optional() })]);

function placeFromFile(place: z.infer<typeof PlaceSchema>): Place {
  return typeof place === 'string' ? { world: place } : (stripped(place) as Place);
}

/** Wo ein Logeintrag geschah (2026-11-14j); fehlt bei Einträgen ohne Ort. */
const place = PlaceSchema.optional();
/** Ein Talentwurf in Training oder Erfahrung (2026-12-10b). */
const PsiTalentRollSchema = z.object({ talent: z.enum(psiTalentIds), dice, dm: z.number().int(), target: z.number().int() });

const LogEntrySchema = z.discriminatedUnion('kind', [
  // Orakelantworten von vor 2026-11-14d; beim Lesen werden sie zu Kartenauswahlen (upgradeOracle).
  z.object({ kind: z.literal('oracle'), at, day, place, question: writing.optional(), roll: z.number().int().min(1).max(100), chance: z.number().int().min(0).max(100), odds: z.string() }),
  z.object({ kind: z.literal('dice'), at, day, place, dice }),
  z.object({
    kind: z.literal('card'),
    at,
    day,
    place,
    question: writing.optional(),
    bell: z.number().int().min(1).max(10).optional(),
    scatter: z.enum(scatters).optional(),
    map: z.object(Object.fromEntries(mapDirections.map((d) => [d, z.enum(pathKinds)])) as Record<MapDirection, z.ZodEnum<{ [K in PathKind]: K }>>).optional(),
    oracle: z.number().int().min(1).max(100).optional(),
    odds: z.string().optional(),
    chance: z.number().int().min(0).max(100).optional(),
    eventFocus: z.number().int().min(1).max(100).optional(),
    thread: z.string().min(1).optional(),
    items: z.array(z.object({ picked: z.array(z.string()).min(1).max(2) })),
  }),
  z.object({
    kind: z.literal('task'),
    at,
    day,
    place,
    for: z.string(),
    uses: z.string().optional(),
    counts: z.array(z.enum(characteristics)),
    odds: z.string(),
    dice,
    dm: z.number().int(),
    target: z.number().int(),
  }),
  z.object({
    kind: z.literal('attack'),
    at,
    day,
    place,
    /** Fehlt in Dateien von vor 2026-11-08c, wenn ein NSC angriff (`by`); `victim` war dort ein SC als Ziel. */
    for: z.string().optional(),
    by: z.string().optional(),
    against: z.string().optional(),
    victim: z.string().optional(),
    with: z.string(),
    uses: z.string().optional(),
    armor: z.enum(armorClasses),
    range: z.enum(ranges),
    dice,
    dm: z.number().int(),
    target: z.number().int(),
    volley: z.number().int().optional(),
    strike: z.enum(strikes).optional(),
  }),
  z.object({ kind: z.literal('save'), at, day, place, for: z.string().min(1), of: z.number().int(), dice, target: z.number().int() }),
  z.object({ kind: z.literal('damage'), at, day, place, of: z.number().int().optional(), after: z.number().int().optional(), dice: z.array(die).max(40), fixed: z.number().int().min(1).optional(), to: z.array(z.enum(physical)).max(40).optional(), points: z.array(z.number().int().min(1)).max(40).optional(), alarmDice: z.tuple([die, die]).optional(), assault: z.number().int().optional() }),
  z.object({
    kind: z.literal('recovery'),
    at,
    day,
    place,
    how: z.enum(recoveryKinds),
    /** Fehlt in Dateien von vor 2026-11-08c, wenn ein NSC geheilt wurde (`npc`). */
    for: z.string().optional(),
    npc: z.string().optional(),
    by: z.string().optional(),
    dice: z.array(die).length(5).optional(),
  }),
  z.object({ kind: z.literal('rumor'), at, day, place, dice }),
  z.object({ kind: z.literal('butchering'), at, day, place, /** Wer die Beute bekam; in Dateien von vor dem Gruppengepäck, wird nicht übernommen. */ for: z.string().min(1).optional(), of: z.string().min(1), meatDie: die.optional(), meatSkill: z.number().int().min(0), furSkill: z.number().int().min(0) }),
  z.object({ kind: z.literal('event'), at, day, place, in: z.string().min(1), terrain: z.string().min(1), tableDice: dice }),
  z.object({ kind: z.literal('patron'), at, day, place, list: z.union([z.literal(1), z.literal(2)]), dice, dms: z.tuple([z.number().int(), z.number().int()]) }),
  z.object({ kind: z.literal('note'), at, day, place, head: writing, body: writing.optional(), interprets: z.number().int().optional(), editedAt: at.optional() }),
  z.object({ kind: z.literal('time'), at, day, place, days: z.number().int().min(1).max(MAX_PASSED_DAYS), week: z.boolean() }),
  // Psionik (2026-12-10b): Suchen, Prüfung, Training, Erfahrung, Einsatz.
  z.object({ kind: z.literal('psiSearch'), at, day, place, for: z.string().min(1), on: z.string().min(1), branchDice: dice.optional(), branch: z.boolean(), dice, dm: z.number().int(), target: z.number().int() }),
  z.object({ kind: z.literal('psiTest'), at, day, place, for: z.string().min(1), freeDice: dice.optional(), dice: dice.optional(), dm: z.number().int().max(0), fee: z.number().int().min(0).optional() }),
  z.object({ kind: z.literal('psiTraining'), at, day, place, for: z.string().min(1), scholarship: z.boolean(), fee: z.number().int().min(0).optional(), rolls: z.array(PsiTalentRollSchema).max(psiTalentIds.length) }),
  z.object({ kind: z.literal('psiPractice'), at, day, place, for: z.string().min(1), rolls: z.array(PsiTalentRollSchema).min(1).max(psiTalentIds.length) }),
  z.object({
    kind: z.literal('psiUse'),
    at,
    day,
    place,
    for: z.string().min(1).optional(),
    ability: z.string().min(1).optional(),
    range: z.enum(psiRanges).optional(),
    points: z.number().int().min(1).optional(),
    throw: z.boolean().optional(),
    cost: z.number().int().min(0),
    dice: dice.optional(),
    dm: z.number().int().optional(),
    target: z.number().int().optional(),
    against: z.string().min(1).optional(),
    minds: z.number().int().min(0).optional(),
  }),
  z.object({ kind: z.literal('monthEnd'), at, day, place, costsFrom: z.number().int().min(0), costsTo: z.number().int().min(0) }),
  z.object({ kind: z.literal('tripDay'), at, day, place, hours: z.number().positive(), rent: z.number().int().min(0), fare: z.number().int().min(0).optional(), arrived: z.boolean() }),
  z.object({ kind: z.literal('check'), at, day, place, check: z.enum(checkKinds), dice: z.array(die).min(1).max(2), target: z.number().int().min(0).max(20), reactionDice: dice.optional(), reactionDm: z.number().int().optional() }),
  z.object({
    kind: z.literal('journey'),
    at,
    day,
    place,
    from: z.string().min(1),
    to: z.string().min(1),
    days: z.number().int(),
    passengers: z.array(z.object({ for: z.string().min(1), passage: z.string().min(1) })),
    berths: z.array(z.object({ for: z.string().min(1).optional(), revive: dice, dm: z.number().int(), guess: z.number().int() })).max(60),
    npcDie: die.optional(),
    lot: z.number().int().optional(),
    ship: z.string().min(1).optional(),
    jump: dice.optional(),
    jumpDm: z.number().int().optional(),
    departureRoll: dice.optional(),
    arrivalRoll: dice.optional(),
    high: z.number().int().min(0).optional(),
    middle: z.number().int().min(0).optional(),
    low: z.number().int().min(0).optional(),
    mail: z.boolean().optional(),
  }),
  z.object({ kind: z.literal('goodsRoll'), at, day, place, world: z.string().min(1), by: z.string().min(1), dice, dm: z.number().int(), quantityDice: z.array(die).max(12) }),
  z.object({ kind: z.literal('priceRoll'), at, day, place, world: z.string().min(1), sale: z.boolean(), dice, tradeDm: z.number().int(), skillDm: z.number().int(), brokerDm: z.number().int().min(0).max(4), offer: z.number().int().min(0).optional(), lot: z.string().min(1).optional(), helper: z.string().min(1).optional(), good: z.number().int() }),
  z.object({ kind: z.literal('skimming'), at, day, place, giant: z.string().min(1), ship: z.string().min(1), tons: z.number().positive() }),
  z.object({ kind: z.literal('spaceBattle'), at, day, place, foe: z.string().min(1), design: z.string().min(1), intent: z.enum(intents), encounter: dice.optional(), reaction: dice.optional(), attack: dice.optional(), occasion: z.enum(['departure', 'arrival']).optional(), jumpTo: z.string().min(1).optional(), travelTo: z.string().min(1).optional() }),
  z.object({ kind: z.literal('spaceAttack'), at, day, place, round: z.number().int().min(1), attacker: z.string().min(1), target: z.string().min(1), turret: z.number().int().min(0), weapon: z.string().min(1), dice, dm: z.number().int(), bands: z.number().int().min(1).optional(), computerHits: z.number().int().min(0).optional(), noComputer: z.boolean().optional(), predict: z.number().int().optional(), gunnery: z.number().int().optional(), evade: z.number().int().optional(), returnFire: z.boolean().optional(), sand: z.number().int().min(1).optional(), antiMissile: z.boolean().optional(), hits: z.array(z.enum(hitZones)).max(4) }),
  z.object({ kind: z.literal('ordnanceLaunch'), at, day, place, round: z.number().int().min(1), unit: z.string().min(1), turret: z.number().int().min(0), ordnance: z.enum(['missile', 'sand']), count: z.number().int().min(1).max(3), target: z.string().min(1).optional() }),
  z.object({ kind: z.literal('missileStrike'), at, day, place, round: z.number().int().min(1), attacker: z.string().min(1), target: z.string().min(1), distance: z.number().min(0), speed: z.number().min(0), ecm: dice.optional(), sand: z.array(dice).optional(), dice: z.number().int().min(1).max(6).optional(), launchedRound: z.number().int().min(1).optional(), hits: z.array(z.enum(hitZones)) }),
  z.object({ kind: z.literal('shipRepair'), at, day, place, ship: z.string().min(1), by: z.string().min(1), dice, dm: z.number().int(), zone: z.enum(hitZones), yard: z.boolean() }),
  z.object({ kind: z.literal('damageControl'), at, day, place, round: z.number().int().min(1), unit: z.string().min(1), dice, dm: z.number().int(), zone: z.enum(hitZones), by: z.string().min(1).optional() }),
  z.object({ kind: z.literal('spaceBattleEnd'), at, day, place, foe: z.string().min(1), outcome: z.enum(battleOutcomes) }),
  // Beginn und Ende einer Begegnung, Ankunft einer Reise (2026-11-29, 2026-11-29b).
  z.object({ kind: z.literal('encounterStart'), at, day, place, encounter: z.string().min(1) }),
  z.object({ kind: z.literal('encounterEnd'), at, day, place, encounter: z.string().min(1), winner: z.enum(['pcs', 'npcs']).optional(), dead: z.array(z.string().min(1)), down: z.array(z.string().min(1)) }),
  z.object({ kind: z.literal('arrival'), at, day, place, of: z.number().int().min(0) }),
  z.object({ kind: z.literal('systemJourney'), at, day, place, from: z.string().min(1), to: z.string().min(1), hours: z.number().int(), travellers: z.array(z.string().min(1)), ship: z.string().min(1).optional(), departureRoll: dice.optional(), arrivalRoll: dice.optional() }),
]);

const CareerRollSchema = z.object({
  kind: z.enum(['characteristic', 'enlistment', 'draft', 'survival', 'commission', 'promotion', 'skill', 'aging', 'crisis', 'reenlist', 'cash', 'benefit']),
  dice: z.array(die).min(1).max(2),
  dm: z.number().int(),
  target: z.number().int().optional(),
  wants: z.boolean().optional(),
  of: z.enum(characteristics).optional(),
  for: z.string().optional(),
  on: z.string().optional(),
  gained: z.string().optional(),
  chosen: z.string().optional(),
  against: z.string().optional(),
  shipChoice: z.enum(['keep', 'switch']).optional(),
});
// Das Dienstalter eines NSC-Laufs (2026-11-24f) wandert mit: es gehört zum Lebenslauf.
const CareerSchema = z.object({ rolls: z.array(CareerRollSchema), homeworld: z.string().optional(), worlds: z.array(z.string()).optional(), termsGoal: z.number().int().min(1).max(MAX_TERMS).optional() });

const MapSchema = z
  .object({
    landforms: z.string(),
    towns: z.array(z.tuple([z.number().int(), z.number().int()])).optional(),
    volcanoes: z.array(z.tuple([z.number().int(), z.enum(['major', 'field'])])).optional(),
    rivers: z.array(z.array(z.number().int())).optional(),
    roads: z.array(z.array(z.number().int())).optional(),
    cities: z
      .array(
        z.object({
          cell: z.number().int().optional(),
          name: z.string().optional(),
          population: z.number().int(),
          multiplier: z.number().int(),
          rank: z.enum(['primary', 'secondary']),
          port: z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']).optional(),
        }),
      )
      .optional(),
    highport: z.number().int().optional(),
    names: z.array(z.tuple([z.number().int(), z.string()])).optional(),
    notes: z.array(z.tuple([z.number().int(), z.string()])).optional(),
  });

const position = { column: z.number().int(), row: z.number().int(), name: z.string().optional() };
/** Was eine Welt an Werten hält (vor 2026-11-20b hingen sie am Hexfeld). */
const worldFields = {
    uwp: z.object(Object.fromEntries(uwpKinds.map((k) => [k, z.number().int().optional()])) as Record<(typeof uwpKinds)[number], z.ZodOptional<z.ZodNumber>>),
    temperature: z.enum(temperatureIds).optional(),
    note: z.string().optional(),
    populationMultiplier: z.number().int().optional(),
    map: MapSchema.optional(),
    surface: z
      .object({
        water: z.number().int(),
        plates: z.number().int(),
        majorContinents: z.number().int(),
        minorContinents: z.number().int(),
        majorIslands: z.number().int(),
        archipelagos: z.number().int(),
        majorOceans: z.number().int(),
        minorOceans: z.number().int(),
        smallSeas: z.number().int(),
        scatteredLakes: z.number().int(),
        life: z.boolean(),
      })
      .optional(),
    animals: z
      .array(
        z.object({
          terrain: z.string().min(1),
          rows: z.array(
            z.object({
              roll: z.number().int().min(2).max(12),
              event: z.string().optional(),
              type: z.string().optional(),
              quantity: z.number().int().min(1).max(5).optional(),
              trait: z.enum(animalTraits).optional(),
              traitSizeDm: z.number().int().optional(),
              weight: z.number().int().min(1).optional(),
              hits: z.tuple([z.number().int().min(0), z.number().int().min(0)]).optional(),
              armor: z.enum(armorClasses).optional(),
              armorDm: z.number().int().optional(),
              attacks: z.array(z.object({ with: z.string().min(1), dm: z.number().int(), damage: z.number().int().min(1) })).min(1).max(2).optional(),
              attack: z.number().int().min(0).optional(),
              flee: z.number().int().min(0).optional(),
              speed: z.number().int().min(0).optional(),
              market: z.number().int().min(3).max(18).optional(),
              edible: z.boolean().optional(),
            }),
          ),
        }),
      )
      .optional(),
};
/** Eine Welt eines Systems (2026-11-20b). */
const WorldSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['world', 'small', 'belt', 'giant', 'ring']),
  name: z.string().optional(),
  ...worldFields,
  orbit: z.number().optional(),
  angle: z.number().optional(),
  captured: z.boolean().optional(),
  diameter: z.number().optional(),
  large: z.boolean().optional(),
  radius: z.number().optional(),
  moonOf: z.string().optional(),
  spaceport: z.enum(['F', 'G', 'H', 'Y']).optional(),
  facilities: z.array(z.enum(['farming', 'mining', 'colony', 'research', 'military'])).optional(),
  bases: z.array(z.enum(['naval', 'scout'])).optional(),
  /** Die Zweigstelle des Psionic Institute (2026-12-10b): ob es eine gibt und auf welchem Feld sie liegt. */
  institute: z.boolean().optional(),
  branch: z.number().int().min(0).optional(),
});
/** Ein Stern (2026-11-18d). */
const StarSchema = z.object({
  type: z.enum(['O', 'B', 'A', 'F', 'G', 'K', 'M']),
  decimal: z.number().int().optional(),
  size: z.enum(['Ia', 'Ib', 'II', 'III', 'IV', 'V', 'VI', 'D']),
  orbit: z.number().int().optional(),
  close: z.boolean(),
  farAu: z.number().optional(),
});
const HexSchema = z.union([
  /** Seit 2026-11-20b: das Hexfeld als System mit seinen Welten. */
  z.object({
    column: z.number().int(),
    row: z.number().int(),
    empty: z.boolean(),
    navalBase: z.boolean().optional(),
    scoutBase: z.boolean().optional(),
    gasGiant: z.boolean().optional(),
    travelZone: z.enum(travelZones).optional(),
    main: z.string().optional(),
    worlds: z.array(WorldSchema),
    system: z.object({ stars: z.array(StarSchema).min(1).max(3), maxOrbits: z.number().int(), emptyOrbits: z.array(z.number()) }).optional(),
  }),
  /** Vor 2026-11-20b: die Werte der Hauptwelt am Hexfeld. */
  z.object({
    ...position,
    empty: z.boolean(),
    navalBase: z.boolean().optional(),
    scoutBase: z.boolean().optional(),
    gasGiant: z.boolean().optional(),
    ...worldFields,
  }),
  /** Aus der Zeit, als ein Hexfeld seine Würfe hielt; wird nachgespielt und als Werte übernommen. */
  z.object({
    ...position,
    rolls: z.array(
      z.object({
        kind: z.enum(['occurrence', 'starport', 'navalBase', 'scoutBase', 'gasGiant', 'size', 'atmosphere', 'hydrographics', 'population', 'government', 'law', 'tech']),
        dice: z.array(die).min(1).max(2),
        dm: z.number().int(),
        target: z.number().int().optional(),
      }),
    ),
  }),
]);

const value = z.number();
const PossessionSchema = z.object({ of: z.string(), count: z.number(), rounds: z.number().optional(), from: z.object({ in: z.string().min(1), terrain: z.string().min(1), roll: z.number().int().min(2).max(12) }).optional() });
/** Im Gruppengepäck: dazu, wo es zurückgelassen ist (2026-12-10); `parked` ist der alte Name für abgestellte Fahrzeuge (2026-11-15). */
const StashPossessionSchema = PossessionSchema.extend({ leftAt: PlaceSchema.optional(), leftIn: z.string().min(1).optional(), parked: PlaceSchema.optional() });
/** Die Fahrt der Gruppe (2026-11-15). */
const TripSchema = z.object({
  hours: z.number().min(0),
  legs: z.array(z.object({ by: z.string().min(1), rented: z.boolean(), cells: z.array(z.number().int().min(0)).min(1), highport: z.enum(['start', 'end']).optional() })).min(1),
});
/** Ein Vektor in der Ebene (2026-11-18). */
const VecSchema = z.object({ x: z.number().finite(), y: z.number().finite() });
/** Schaden aus dem Raumkampf (2026-11-21h). */
const DamageSchema = z.object({ hits: z.array(z.enum(hitZones)), patched: z.array(z.number().int().min(0)).optional(), turretsOut: z.array(z.number().int().min(0)) });
/** Der laufende Systemflug (2026-11-18c). */
const FlightSchema = z.object({
  world: z.string().min(1),
  startedAt: at,
  round: z.number().int().min(1),
  elapsed: z.number().min(0).optional(),
  slow: z.boolean().optional(),
  /** Phase der Raumrunde im Raumkampf (2026-11-23); fehlt in Dateien von vorher: Schubphase. */
  phase: z.enum(battlePhases).optional(),
  /** Die Einheit der Gruppe, als Schiffs-Id (2026-11-21b); fehlt in Ständen von vorher: die erste Einheit. */
  party: z.string().min(1).optional(),
  /** Die Reise, die eine Begegnung beim Start unterbrach (2026-11-22b). */
  departure: z.object({ jumpTo: z.string().min(1).optional(), travelTo: z.string().min(1).optional() }).optional(),
  units: z
    .array(
      z.object({
        ship: z.string().min(1).optional(),
        design: z.string().min(1).optional(),
        name: z.string().min(1).optional(),
        intent: z.enum(intents).optional(),
        damage: DamageSchema.optional(),
        /** Die Hardpoints, die in dieser Raumrunde schon gefeuert haben (2026-11-23); `fired` ist die alte Angabe. */
        firedTurrets: z.array(z.number().int().min(0)).optional(),
        fired: z.boolean().optional(),
        /** Raketen und Sandwolken (2026-11-30). */
        kind: z.enum(['missile', 'sand']).optional(),
        target: z.string().min(1).optional(),
        own: z.boolean().optional(),
        launchedRound: z.number().int().min(1).optional(),
        burn: z.number().min(0).optional(),
        sandCrossed: z.number().int().min(0).optional(),
        interceptKm: z.number().min(0).optional(),
        interceptSpeed: z.number().min(0).optional(),
        launchedTurrets: z.array(z.number().int().min(0)).optional(),
        /** Die Turrets eines fremden Schiffs (2026-11-30b); `loaded` ist das Magazin von davor (wird verworfen). */
        turrets: z.array(z.object({ type: z.string().min(1), weapons: z.array(z.string().min(1)).max(3), loaded: z.array(z.number().int().min(0)).max(3).optional() })).optional(),
        /** Die gewürfelten Programme eines fremden Schiffs (2026-11-30e); fehlen in Dateien von vorher. */
        programs: z.array(z.string().min(1)).optional(),
        loaded: z.array(z.number().int().min(0)).optional(),
        /** Hat in dieser Raumrunde schon zurückgefeuert (2026-11-23). */
        returned: z.boolean().optional(),
        /** Der Andockflug: die Einheit steuert in der nächsten Bewegung ihr Mutterschiff an (2026-11-23c). */
        docking: z.boolean().optional(),
        dockAt: z.number().int().min(0).optional(),
        position: VecSchema,
        velocity: VecSchema,
        thrust: VecSchema.optional(),
        crashed: z.boolean(),
        track: z.array(z.object({ position: VecSchema, velocity: VecSchema })),
      }),
    )
    .min(1),
});
/** Ein Schiff der Kampagne (2026-11-16); Deckpläne sind Geräte-Daten und nie Teil der Datei. */
const ShipSchema = z.object({
  id: z.string().min(1),
  design: z.string().min(1),
  name: z.string().min(1),
  fuel: z.number().min(0),
  /** Davon unraffiniert (2026-11-21f); fehlt in Dateien von vorher. */
  unrefined: z.number().min(0).default(0),
  /** Die frei eingetragene Fracht von vor den Ladungen (2026-11-27); wird beim Lesen eine Ladung ohne Ziel. */
  cargo: z.number().min(0).optional(),
  price: z.number().int().min(0),
  initialLoan: z.number().int().min(0).optional(),
  loanBalance: z.number().int().min(0).optional(),
  nextPaymentDay: z.number().int().min(0).optional(),
  berthedSince: z.number().int().min(0).optional(),
  /** Baudatum und Dienstschiff (2026-11-28c); fehlen in Dateien von vorher. */
  builtDay: z.number().int().optional(),
  serviceShip: z.boolean().optional(),
  retired: z.boolean().default(false),
  software: z.array(z.object({ program: z.string().min(1), slot: SoftwareSlotSchema.optional() })).default([]),
  /** Die besetzten Posten (2026-11-22d); fehlt die Liste, ist jeder Posten des Schiffs frei. */
  crew: z.array(z.object({ post: CrewRoleSchema, turret: z.number().int().min(0).optional(), who: z.string().min(1).optional() })).optional(),
  /** Die Turrets (2026-11-21g); fehlen in Dateien von vorher: dann die des Entwurfs. */
  turrets: z.array(z.object({ type: z.string().min(1), weapons: z.array(z.string().min(1)).max(3), loaded: z.array(z.number().int().min(0)).max(3).optional() })).optional(),
  /** Der Munitionsvorrat (2026-11-30); fehlt heißt 0. */
  missiles: z.number().int().min(0).optional(),
  sand: z.number().int().min(0).optional(),
  damage: DamageSchema.optional(),
  place: PlaceSchema.optional(),
  mother: z.string().min(1).optional(),
  aboard: z.boolean().optional(),
  inOrbit: z.boolean().optional(),
  inHold: z.boolean().optional(),
  /** Ladungen, Fahrgäste und Postvertrag (2026-11-27, 2026-11-27c); fehlen in Dateien von vorher. */
  hold: z.array(z.object({ id: z.string().min(1), kind: z.enum(cargoKinds), tons: z.number().min(0), count: z.number().int().min(1).optional(), paid: z.number().int().min(0).optional(), fee: z.number().int().min(0).optional(), goods: z.number().int().optional(), from: z.string().min(1), to: z.string().min(1).optional(), retired: z.boolean() })).optional(),
  fares: z.array(z.object({ id: z.string().min(1), high: z.number().int().min(0), middle: z.number().int().min(0), low: z.number().int().min(0), from: z.string().min(1), to: z.string().min(1), retired: z.boolean() })).optional(),
  mailContract: z.boolean().optional(),
});
const CharacterSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  background: z.string(),
  equipment: z.string(),
  credits: z.number(),
  note: z.string(),
  dead: z.boolean().default(false),
  retired: z.boolean(),
  upp: z.object({ str: value, dex: value, end: value, int: value, edu: value, soc: value }),
  skills: z.array(z.object({ of: z.string(), level: z.number(), retired: z.boolean() })),
  possessions: z.array(PossessionSchema).default([]),
  career: CareerSchema.optional(),
  homeworld: z.string().optional(),
  /** Fehlen in Dateien von vor der Primär- und Sekundärwaffe; dann ist die Waffe in der Hand die Primärwaffe. */
  primary: z.string().optional(),
  secondary: z.string().optional(),
  wields: z.string().optional(),
  wears: z.string().optional(),
  /** Der getragene Psi-Schild (2026-12-10b). */
  shield: z.literal('artificial-psi-shield').optional(),
  /** Fehlt in Dateien von vor den NSC: ein SC. */
  npc: z.boolean().default(false),
  /** Fehlen in Dateien von vor 2026-11-14; ein NSC ohne Rolle ist Sonstige. */
  role: z.enum(npcRoles).optional(),
  place: PlaceSchema.optional(),
  patron: z.object({ list: z.number().int(), roll: z.number().int() }).optional(),
  animal: z.object({ in: z.string().min(1), terrain: z.string().min(1), roll: z.number().int().min(2).max(12) }).optional(),
  /** Die Psionik (2026-12-10b); fehlt bei Charakteren ohne Prüfung. */
  psionics: z
    .object({
      tested: z.number().int().min(0).optional(),
      rating: z.number().int(),
      trained: z.number().int().min(0).optional(),
      talents: z.array(z.object({ talent: z.enum(psiTalentIds), level: z.number().int() })),
      special: z.string().min(1).optional(),
    })
    .optional(),
});

/** Ein NSC aus Dateien von vor 2026-11-08c; heute ist ein NSC der Begegnung ein Charakter. */
const LegacyNpcSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  leader: z.boolean(),
  skill: z.number().int().min(0),
  upp: z.object({ str: value, dex: value, end: value, int: value, edu: value, soc: value }),
  wields: z.string(),
  wears: z.string().optional(),
  became: z.string().optional(),
});

const EncounterSchema = z
  .object({
    id: z.string().min(1),
    at,
    of: z.number().int().optional(),
    animal: z.number().int().min(2).max(12).optional(),
    tableDice: z.tuple([die, die]).optional(),
    attackDice: z.tuple([die, die]).optional(),
    fleeDice: z.tuple([die, die]).optional(),
    lureDice: z.tuple([die, die]).optional(),
    in: z.string().optional(),
    reaction: z.number().int().min(2).max(12).optional(),
    reactionDice: z.tuple([die, die]).optional(),
    /** Fehlen bei Begegnungen von vor dem Würfel der Anzahl bzw. dem festgehaltenen DM. */
    reactionDm: z.number().int().optional(),
    quantityDie: z.union([z.literal(3), z.literal(4), z.literal(6)]).optional(),
    ended: z.boolean(),
    npcs: z.array(z.union([CharacterSchema, LegacyNpcSchema])),
    leader: z.string().optional(),
    /** Fehlen bei Begegnungen von vor der Kampfsimulation. */
    rangeDice: z.tuple([die, die]).optional(),
    bandDie: z.number().int().min(1).max(10).optional(),
    /** Das Startband; fehlt bei Begegnungen von vor 2026-11-08d, dann gilt `band` (davor das erste Band der Reichweite `range`). */
    startBand: z.number().int().min(0).max(ESCAPED_BAND - 1).optional(),
    startClose: z.boolean().optional(),
    band: z.number().int().min(0).max(ESCAPED_BAND).optional(),
    close: z.boolean().optional(),
    range: z.enum(ranges).optional(),
    distances: z
      .array(
        z.object({
          of: z.string().min(1),
          band: z.number().int().min(0).max(ESCAPED_BAND),
          close: z.boolean(),
          moved: z.number().int().min(0).max(2).optional(),
          runs: z.number().int().min(0).optional(),
          trapDice: z.tuple([die, die]).optional(),
          held: z.boolean().optional(),
          struggles: z.number().int().min(0).optional(),
        }),
      )
      .optional(),
    evading: z.array(z.string()).optional(),
    terrain: z.string().optional(),
    pcSurprise: z.object({ die, dm: z.number().int() }).optional(),
    npcSurprise: z.object({ die, dm: z.number().int() }).optional(),
    pcMorale: morale.optional(),
    npcMorale: morale.optional(),
    npcFleeing: z.boolean().optional(),
    leaderDown: z.number().int().min(1).optional(),
    round: z.number().int().min(1).default(1),
    acted: z.array(z.string()).default([]),
    pcMoved: z.number().int().min(0).max(2).optional(),
    npcMoved: z.number().int().min(0).max(6).optional(),
    pcRuns: z.number().int().min(0).optional(),
    npcRuns: z.number().int().min(0).optional(),
    alarm: z.number().int().min(1).optional(),
    joined: z.array(z.string()).min(1).optional(),
  })
  .refine((e) => (e.of === undefined) !== (e.animal === undefined) || (e.of === undefined && e.animal === undefined && e.joined !== undefined), 'Eine Begegnung hat eine Art, eine Tierzeile oder dazugenommene NSC.')
  .refine((e) => e.animal === undefined || e.joined === undefined, 'Zu Tieren nimmt man keine NSC dazu.')
  .refine((e) => e.animal !== undefined || e.reaction !== undefined, 'Eine Begegnung mit Personen hat eine Reaktion.')
  .refine((e) => !e.startClose || e.startBand === 0, 'In Berührung beginnt eine Begegnung nur auf Band 0.')
  .refine((e) => (e.distances ?? []).every((d) => !d.close || d.band === 0), 'In Berührung ist ein SC nur auf Band 0.');

const CampaignFileSchema = z.object({
  format: z.literal(campaignFileFormat),
  version: z.literal(campaignFileVersion),
  campaign: z.object({
    name: z.string(),
    /** Schlüssel und Änderungszeit, für den Abgleich; fehlen in Dateien von vorher. Ein Import vergibt sie neu. */
    key: z.string().trim().min(1).optional(),
    changedAt: at.optional(),
    /** Die gewählte Stufe von vor 2026-11-27; wird übergangen. */
    odds: z.string().optional(),
    characters: z.array(CharacterSchema),
    log: z.array(LogEntrySchema),
    generation: z.object({ career: CareerSchema }).optional(),
    /** Fehlt in Dateien von vor dem Sektor. */
    hexes: z.array(HexSchema).default([]),
    /** Fehlt in Dateien von vor dem 12. Dezember 2026: ohne Namen, alle Subsektoren normal. */
    sector: z
      .object({
        name: z.string().optional(),
        subsectors: z.array(z.object({ column: z.number().int(), row: z.number().int(), name: z.string().optional(), density: z.enum(['sparse', 'standard', 'dense']) })),
      })
      .optional(),
    /** Der Charakter oben; fehlt in Dateien von vor dieser Regel, dann wird es der erste Lebende. */
    focus: z.string().optional(),
    /** Fehlen in Dateien von vor dem Shop bzw. den Begegnungen. */
    location: PlaceSchema.optional(),
    encounters: z.array(EncounterSchema).default([]),
    /** Fehlt in Dateien von vor dem Würfel der Anzahl: W6. */
    quantityDie: z.union([z.literal(3), z.literal(4), z.literal(6)]).optional(),
    /** Das Gelände für alle Begegnungsarten; fehlt in Dateien von vorher. */
    terrain: z.string().optional(),
    /** Der heutige Tag im Spiel; fehlt in Dateien von vor der Spielzeit: 001-1105. */
    day: z.number().int().min(0).default(START_DAY),
    /** Das Gruppengepäck; fehlt in Dateien von vorher, dann ordnet settleStash den Besitz der SC ein. */
    stash: z.array(StashPossessionSchema).default([]),
    /** Fehlt in Dateien von vor den Fahrten und ohne Fahrt. */
    trip: TripSchema.optional(),
    /** Fehlt in Dateien von vor dem Systemflug und ohne Systemflug (2026-11-18c). */
    flight: FlightSchema.optional(),
    voyage: z.object({ entry: z.number().int().min(0), days: z.number().int().min(0) }).optional(),
    bookings: z
      .array(
        z.object({
          at,
          kind: z.enum(bookingKinds),
          amount: z.number(),
          text: z.string().trim().min(1).optional(),
          for: z.string().optional(),
          bought: z.string().optional(),
          sold: z.string().optional(),
          count: z.number().int().min(1).optional(),
          in: z.string().optional(),
          won: z.number().int().optional(),
          rentFor: z.number().int().optional(),
          ticketFor: z.number().int().optional(),
          forShip: z.string().min(1).optional(),
          shipCost: z.enum(shipCosts).optional(),
          shipIncome: z.enum(shipIncomes).optional(),
          forCargo: z.string().min(1).optional(),
          forFare: z.string().min(1).optional(),
        }),
      )
      .default([]),
    /** Die Märkte dieser Woche (2026-11-27); fehlen in Dateien von vorher. */
    markets: z
      .array(
        z.object({
          world: z.string().min(1),
          week: z.number().int().min(0),
          goods: z.array(z.number().int().min(0)),
          purchases: z.array(z.number().int().min(0)),
          sales: z.array(z.number().int().min(0)),
          bought: z.array(z.object({ lot: z.string().min(1), goods: z.number().int().min(0) })),
          freight: z.array(z.object({ to: z.string().min(1), dice: z.array(z.array(die).nullable()).length(3), dm: z.number().int(), lots: z.array(z.object({ size: z.enum(freightSizes), die, taken: z.boolean() })) })),
          passengers: z.array(z.object({ to: z.string().min(1), highDice: z.array(die), middleDice: z.array(die), lowDice: z.array(die), dm: z.number().int(), high: z.number().int().min(0), middle: z.number().int().min(0), low: z.number().int().min(0) })),
          messages: z.array(z.object({ to: z.string().min(1), dice, die, taken: z.boolean() })),
        }),
      )
      .optional(),
    /** Alle Schiffe, auch die ausgeblendeten; fehlt in Dateien von vor den Schiffen: keins. */
    ships: z.array(ShipSchema).default([]),
    /** Die Missionen, auch die ausgeblendeten; fehlt in Dateien von vor den Missionen (2026-11-18): keine. */
    missions: z
      .array(
        z.object({
          id: z.string().min(1),
          title: z.string(),
          text: z.string(),
          state: z.enum(missionStates),
          retired: z.boolean(),
          client: z.string().min(1).optional(),
          places: z.array(z.object({ place: PlaceSchema, label: z.string().trim().min(1).optional() })),
          /** Fehlt in Dateien von vor den Beteiligten (2026-11-18b): keine. */
          people: z.array(z.object({ character: z.string().min(1), label: z.string().trim().min(1).optional() })).default([]),
        }),
      )
      .default([]),
  }),
});

/** Die Kampagne als Inhalt einer Kampagnendatei. */
export function toCampaignFile(campaign: Campaign): string {
  const { key, changedAt, name, characters, log, generation, hexes, sector, focus, location, bookings, ships, stash, encounters, quantityDie, terrain, day, trip, missions, flight, voyage, markets } = campaign;
  return JSON.stringify({ format: campaignFileFormat, version: campaignFileVersion, campaign: { key, changedAt, name, characters, log, generation, hexes, sector, focus, location, bookings, ships, stash, encounters, quantityDie, terrain, day, trip, missions, flight, voyage, markets } }, null, 2);
}

/** Ein Dateiname aus dem Namen der Kampagne und dem Tag, z. B. „Spinward-Run-2026-10-25.json“. */
export function campaignFileName(campaign: Campaign, now: string): string {
  const base = campaign.name.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'Kampagne';
  return `${base}-${now.slice(0, 10)}.json`;
}

/**
 * Liest eine Kampagnendatei und prüft sie gegen die Regeln des Modells, auch jeden Verweis. Ist
 * etwas falsch, gibt es einen DomainError und keine Kampagne. Die Kampagne bekommt die Id `id` und
 * als neue Kampagne Schlüssel und Änderungszeit aus `stamp`, nicht die der Datei.
 */
/** Der Sektor aus der Datei, die Subsektoren in der Reihenfolge A bis P; Namen ohne Rand. */
function sectorFromFile(file: { name?: string | undefined; subsectors: { column: number; row: number; name?: string | undefined; density: Density }[] }): Sector {
  const named = (name: string | undefined) => (name?.trim() ? { name: name.trim() } : {});
  const subsectors = [...file.subsectors].sort((a, b) => a.row - b.row || a.column - b.column).map((s) => ({ column: s.column, row: s.row, ...named(s.name), density: s.density }));
  return { ...named(file.name), subsectors };
}

export function fromCampaignFile(text: string, id: CampaignId, stamp: Stamp = { key: `key-${id}`, changedAt: EPOCH }): Campaign {
  return readCampaignFile(text, id, () => stamp);
}

/**
 * Liest eine Kampagnendatei aus der Wolke: wie `fromCampaignFile`, aber die Kampagne behält Schlüssel
 * und Änderungszeit der Datei. Der Schlüssel muss der sein, unter dem die Datei liegt.
 */
export function fromCloudFile(text: string, id: CampaignId, key: string): Campaign {
  return readCampaignFile(text, id, (file) => {
    if (file.key !== key || file.changedAt === undefined) throw new DomainError('Die Datei gehört nicht zu dieser Kampagne (Schlüssel oder Änderungszeit fehlen).');
    return { key, changedAt: file.changedAt };
  });
}

/**
 * Dateien von vor Formatversion 2 (2026-12-03): Kopf und Frage standen als Text da; sie werden der
 * Text des Kopfes und der Frage – die erste Zeile der Kopf, der Rest der Körper (`legacyWritings`).
 * Alles andere bleibt, wie es ist.
 */
function migrateFile(json: unknown): unknown {
  if (typeof json !== 'object' || json === null) return json;
  const file = json as { version?: unknown; campaign?: { log?: unknown } };
  if (file.version !== 1 || !Array.isArray(file.campaign?.log)) return json;
  const log = (file.campaign.log as unknown[]).map((entry) => {
    if (typeof entry !== 'object' || entry === null) return entry;
    const e = entry as Record<string, unknown>;
    if (e.kind === 'note' && typeof e.text === 'string') {
      const { text, ...rest } = e;
      return { ...rest, ...legacyWritings(text) };
    }
    if ((e.kind === 'card' || e.kind === 'oracle') && typeof e.question === 'string') {
      const { question, ...rest } = e;
      return { ...rest, question: { text: question } };
    }
    return entry;
  });
  return { ...file, version: 2, campaign: { ...file.campaign, log } };
}

function readCampaignFile(text: string, id: CampaignId, stampOf: (file: { readonly key?: string | undefined; readonly changedAt?: string | undefined }) => Stamp): Campaign {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new DomainError('Die Datei ist keine Kampagnendatei (kein JSON).');
  }
  const parsed = CampaignFileSchema.safeParse(migrateFile(json));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new DomainError(`Die Datei ist keine gültige Kampagnendatei${issue ? ` (${issue.path.join('.') || issue.message})` : ''}.`);
  }
  try {
    const file = parsed.data.campaign;
    const characters: Character[] = file.characters.map(characterFromFile);
    const read: Campaign = {
      id,
      ...stampOf(file),
      name: validName(file.name),
      characters,
      log: file.log.map(logEntry),
      hexes: withHighports(file.hexes.map(hexOf)),
      sector: file.sector === undefined ? plainSector() : sectorFromFile(file.sector),
      ...(file.generation ? { generation: { career: careerOf(file.generation.career) } } : {}),
      ...(file.focus === undefined ? {} : { focus: file.focus }),
      ...(file.location === undefined ? {} : { location: placeFromFile(file.location) }),
      bookings: file.bookings.map((b) => stripped(b) as Booking),
      // Gespeichert werden `aboard` und `inOrbit` nur, wenn sie wahr sind (2026-11-21b).
      ships: file.ships.map((s) => {
        const { cargo, ...ship } = s;
        // Fracht von vor den Ladungen (2026-11-27): eine Ladung ohne Ziel, die nie Geld bringt.
        const hold = s.hold?.map((c) => stripped(c) as Cargo) ?? legacyHold(cargo, (s.place === undefined ? undefined : placeFromFile(s.place).world) ?? (file.location === undefined ? undefined : placeFromFile(file.location).world) ?? firstWorldOf(file.hexes.map(hexOf)));
        return stripped({ ...ship, hold: hold.length === 0 ? undefined : hold, fares: s.fares?.length ? s.fares.map((f) => ({ ...f })) : undefined, mailContract: s.mailContract === true ? true : undefined, missiles: s.missiles ? s.missiles : undefined, sand: s.sand ? s.sand : undefined, builtDay: s.builtDay ?? file.day, serviceShip: s.serviceShip === true || (s.builtDay === undefined && legacyServiceShip(s)) ? true : undefined, turrets: turretsFromFile(s), software: softwareFromFile(s), crew: crewFromFile(s, characters), aboard: s.aboard === true ? true : undefined, inOrbit: s.inOrbit === true ? true : undefined, inHold: s.inHold === true ? true : undefined, ...(s.place === undefined ? {} : { place: placeFromFile(s.place) }) }) as Ship;
      }),
      ...(file.markets === undefined || file.markets.length === 0 ? {} : { markets: file.markets.map((m) => ({ ...m, goods: [...m.goods], purchases: [...m.purchases], sales: [...m.sales], bought: m.bought.map((b) => ({ ...b })), freight: m.freight.map((f) => ({ to: f.to, dice: f.dice.map((d) => (d === null ? null : [...d])), dm: f.dm, lots: f.lots.map((l) => ({ ...l })) })), passengers: m.passengers.map((p) => ({ ...p, highDice: [...p.highDice], middleDice: [...p.middleDice], lowDice: [...p.lowDice] })), messages: m.messages.map((x) => ({ to: x.to, dice: [x.dice[0], x.dice[1]] as const, die: x.die, taken: x.taken })) })) as Market[] }),
      stash: stashFromFile(file.stash),
      ...(file.trip === undefined ? {} : { trip: { hours: file.trip.hours, legs: file.trip.legs.map((l) => ({ by: l.by, rented: l.rented, cells: [...l.cells], ...(l.highport === undefined ? {} : { highport: l.highport }) })) } }),
      ...(file.flight === undefined ? {} : { flight: flightFromFile(file.flight) }),
      ...(file.voyage === undefined ? {} : { voyage: { entry: file.voyage.entry, days: file.voyage.days } }),
      // NSC aus Dateien von vor 2026-11-08c bleiben, wie sie sind; upgradeNpcs macht Charaktere aus ihnen.
      encounters: file.encounters.map(
        (e) => ({ ...stripped(e), ...(e.distances ? { distances: e.distances.map((d) => stripped(d)) } : {}), npcs: e.npcs.map((n) => ('skill' in n ? stripped(n) : characterFromFile(n))) }) as unknown as Encounter,
      ),
      ...(file.quantityDie === undefined || file.quantityDie === 6 ? {} : { quantityDie: file.quantityDie }),
      ...(file.terrain === undefined ? {} : { terrain: file.terrain }),
      day: file.day,
      missions: file.missions.map((m) => stripped({ ...m, places: m.places.map((p) => stripped({ ...p, place: placeFromFile(p.place) }) as MissionPlace), people: m.people.map((p) => stripped(p)) }) as Mission),
    };
    // Begegnungen von vor 2026-11-08d haben ein Band für alle; upgradeDistances macht das Startband daraus.
    // Erst prüfen, dann ordnen: Dateien von vor dem Gruppengepäck halten allen Besitz am SC; was er
    // nicht ausgerüstet hat, kommt danach ins Gepäck. So weist die Prüfung auch eine Waffe in der
    // Hand zurück, die nicht im Besitz ist, statt dass das Ordnen sie stillschweigend wegnimmt.
    const upgraded = upgradeDistances(upgradeNpcs(read));
    validate(upgraded);
    const campaign = settleStash(upgraded);
    return keepFocus(campaign, campaign);
  } catch (error) {
    if (error instanceof DomainError) throw new DomainError(`Die Kampagne in der Datei verletzt eine Regel: ${error.message}`);
    throw error;
  }
}

/** Ein Charakter aus der Datei, ohne leere optionale Felder. */
function characterFromFile({ career, homeworld, primary, secondary, wields, wears, shield, animal, role, place, patron, psionics, ...c }: z.infer<typeof CharacterSchema>): Character {
  return {
    ...c,
    ...(role === undefined ? {} : { role }),
    ...(place === undefined ? {} : { place: placeFromFile(place) }),
    ...(patron === undefined ? {} : { patron: { list: patron.list, roll: patron.roll } }),
    ...(animal ? { animal: { ...animal } } : {}),
    skills: c.skills.map((s) => ({ ...s })),
    possessions: c.possessions.map((p) => stripped(p) as Possession),
    ...(career ? { career: careerOf(career) } : {}),
    ...(homeworld === undefined ? {} : { homeworld }),
    ...armsFromFile(primary, secondary, wields),
    ...(wears === undefined ? {} : { wears }),
    ...(shield === undefined ? {} : { shield }),
    ...(psionics === undefined ? {} : { psionics: { ...stripped(psionics), talents: psionics.talents.map((t) => ({ ...t })) } as Psionics }),
  };
}

/** Ein Lebenslauf ohne leere optionale Felder, wie er im Spielstand steht. */
function careerOf(career: z.infer<typeof CareerSchema>): Career {
  return {
    ...(career.homeworld === undefined ? {} : { homeworld: career.homeworld }),
    ...(career.worlds === undefined ? {} : { worlds: career.worlds }),
    ...(career.termsGoal === undefined ? {} : { termsGoal: career.termsGoal }),
    rolls: career.rolls.map((roll) => Object.fromEntries(Object.entries(roll).filter(([, v]) => v !== undefined)) as unknown as CareerRoll),
  };
}

/** Eine Oberflächenkarte ohne leere optionale Felder; Städte ohne Feld bleiben im Orbit. */
function mapOf(map: z.infer<typeof MapSchema>): SurfaceMap {
  return {
    landforms: map.landforms,
    ...(map.towns ? { towns: map.towns.map(([c, n]) => [c, n] as const) } : {}),
    ...(map.volcanoes ? { volcanoes: map.volcanoes.map(([c, k]) => [c, k] as const) } : {}),
    ...(map.rivers ? { rivers: map.rivers.map((r) => [...r]) } : {}),
    ...(map.roads ? { roads: map.roads.map((r) => [...r]) } : {}),
    // Karten von vor den Städtenamen (2026-11-14k): „Stadt 1“, „Stadt 2“ …
    ...(map.cities ? { cities: map.cities.map((c, i) => ({ ...(stripped(c) as City), name: c.name ?? `Stadt ${i + 1}` })) } : {}),
    ...(map.highport === undefined ? {} : { highport: map.highport }),
    ...(map.names ? { names: map.names.map(([c, n]) => [c, n] as const) } : {}),
    ...(map.notes ? { notes: map.notes.map(([c, n]) => [c, n] as const) } : {}),
  };
}

/** Ein Hexfeld ohne leere optionale Felder, wie es im Spielstand steht. */
function hexOf(hex: z.infer<typeof HexSchema>): Hex {
  if ('rolls' in hex) {
    const rolls = hex.rolls.map((r) => stripped(r) as LegacyWorldRoll);
    return hexFromRolls(hex.name === undefined ? { column: hex.column, row: hex.row, rolls } : { column: hex.column, row: hex.row, name: hex.name, rolls });
  }
  if ('worlds' in hex) {
    const { worlds, system, ...rest } = hex;
    return {
      ...stripped(rest),
      worlds: worlds.map((w) => worldValuesOf(w) as World),
      ...(system ? { system: { stars: system.stars.map((st) => stripped(st)), maxOrbits: system.maxOrbits, emptyOrbits: [...system.emptyOrbits] } } : {}),
    } as Hex;
  }
  // Vor 2026-11-20b: Die Werte am Hexfeld werden die Hauptwelt.
  const { column, row, empty, navalBase, scoutBase, gasGiant, ...world } = hex;
  return hexFromFlat({ column, row, empty, ...(navalBase === undefined ? {} : { navalBase }), ...(scoutBase === undefined ? {} : { scoutBase }), ...(gasGiant === undefined ? {} : { gasGiant }), ...(worldValuesOf(world) as Omit<World, 'id' | 'kind'>) });
}

/** Die Werte einer Welt ohne leere optionale Felder. */
function worldValuesOf<T extends { readonly uwp: object; readonly map?: z.infer<typeof MapSchema> | undefined; readonly animals?: readonly { readonly terrain: string; readonly rows: readonly object[] }[] | undefined }>(world: T): object {
  const { animals, map, ...rest } = world;
  return {
    ...stripped(rest),
    uwp: stripped(world.uwp),
    ...(map ? { map: mapOf(map) } : {}),
    ...(animals ? { animals: animals.map((t) => ({ terrain: t.terrain, rows: t.rows.map((r) => stripped({ ...r, ...('attacks' in r && Array.isArray(r.attacks) ? { attacks: r.attacks.map((x: object) => ({ ...x })) } : {}) })) })) } : {}),
  };
}

/**
 * Small Craft (2026-11-21b): Ein Beiboot hat ein Mutterschiff, das es gibt und das kein Small Craft
 * ist; nur Small Craft haben eins, eigenständige Small Craft keins (2026-11-21c). Im Laderaum liegt
 * nur ein Beiboot. An Bord hat es keinen eigenen Ort und ist nicht in der Umlaufbahn;
 * in der Umlaufbahn hat ein Schiff einen Ort ohne Feld und Stadt. Ist das Mutterschiff ausgeblendet,
 * sind es seine Beiboote auch.
 */
function checkCraft(campaign: Campaign): void {
  for (const ship of campaign.ships) {
    const small = shipDesignOf(ship.design).kind === 'smallCraft';
    if (ship.mother !== undefined) {
      const mother = campaign.ships.find((s) => s.id === ship.mother);
      if (!small) throw new DomainError(`${ship.name} ist kein Small Craft und hat kein Mutterschiff.`);
      if (mother === undefined || mother.mother !== undefined || shipDesignOf(mother.design).kind === 'smallCraft') throw new DomainError(`Das Mutterschiff von ${ship.name} gibt es nicht.`);
      if (mother.retired && !ship.retired) throw new DomainError(`${ship.name} gehört zu einem ausgeblendeten Schiff.`);
    } else if (ship.inHold === true) throw new DomainError(`${ship.name} liegt im Laderaum, hat aber kein Mutterschiff.`);
    if (ship.aboard === true && (ship.mother === undefined || ship.place !== undefined || ship.inOrbit === true)) throw new DomainError(`${ship.name} ist an Bord und hat doch einen eigenen Ort.`);
    if (ship.inOrbit === true && (ship.place === undefined || ship.place.cell !== undefined || ship.place.city !== undefined)) throw new DomainError(`${ship.name} ist in der Umlaufbahn, aber nicht über einer Welt.`);
  }
}

/** Ein Objekt ohne Felder, die `undefined` sind. */
/** Der Systemflug aus der Datei, ohne fremde Felder. */
function flightFromFile(flight: z.infer<typeof FlightSchema>): SystemFlight {
  const vec = (v: { readonly x: number; readonly y: number }) => ({ x: v.x, y: v.y });
  return {
    world: flight.world,
    startedAt: flight.startedAt,
    round: flight.round,
    // Gespeichert seit 2026-12-07e; ältere Dateien rechnen sie wie früher aus der Raumrunde.
    elapsed: flight.elapsed ?? legacyElapsed(flight.round, flight.phase),
    ...(flight.slow ? { slow: true } : {}),
    ...(flight.phase === undefined ? {} : { phase: flight.phase }),
    party: flight.party ?? flight.units[0]!.ship!,
    ...(flight.departure === undefined ? {} : { departure: stripped(flight.departure) as Departure }),
    units: flight.units.map((u) => ({
      ...(u.ship === undefined ? {} : { ship: u.ship }),
      ...(u.design === undefined ? {} : { design: u.design }),
      ...(u.name === undefined ? {} : { name: u.name }),
      ...(u.intent === undefined ? {} : { intent: u.intent }),
      ...(u.damage === undefined ? {} : { damage: { hits: [...u.damage.hits], ...(u.damage.patched?.length ? { patched: [...u.damage.patched] } : {}), turretsOut: [...u.damage.turretsOut] } }),
      // Die Hardpoints, die in dieser Raumrunde schon gefeuert haben (2026-11-23). Dateien von vorher
      // kannten nur `fired`; beim Laden darf jede Einheit wieder feuern.
      ...(u.firedTurrets === undefined ? {} : { firedTurrets: [...u.firedTurrets] }),
      ...(u.kind === undefined ? {} : { kind: u.kind }),
      ...(u.target === undefined ? {} : { target: u.target }),
      ...(u.own === true ? { own: true } : {}),
      ...(u.launchedRound === undefined ? {} : { launchedRound: u.launchedRound }),
      ...(u.burn === undefined ? {} : { burn: u.burn }),
      ...(u.sandCrossed ? { sandCrossed: u.sandCrossed } : {}),
      ...(u.interceptKm === undefined ? {} : { interceptKm: u.interceptKm }),
      ...(u.interceptSpeed === undefined ? {} : { interceptSpeed: u.interceptSpeed }),
      ...(u.launchedTurrets === undefined ? {} : { launchedTurrets: [...u.launchedTurrets] }),
      ...(u.turrets === undefined ? {} : { turrets: u.turrets.map((t) => (t.loaded === undefined ? { type: t.type, weapons: [...t.weapons] } : withLoaded({ type: t.type, weapons: [...t.weapons] }, t.loaded))) }),
      ...(u.programs === undefined ? {} : { programs: [...u.programs] }),
      ...(u.returned === undefined ? {} : { returned: u.returned }),
      ...(u.docking === undefined ? {} : { docking: u.docking }),
      ...(u.dockAt === undefined ? {} : { dockAt: u.dockAt }),
      position: vec(u.position),
      velocity: vec(u.velocity),
      ...(u.thrust === undefined ? {} : { thrust: vec(u.thrust) }),
      crashed: u.crashed,
      track: u.track.map((t) => ({ position: vec(t.position), velocity: vec(t.velocity) })),
    })),
  };
}

/** Die Turrets eines Schiffs aus der Datei; Dateien von vor 2026-11-21g haben keine: Das Schiff kam mit denen seines Entwurfs. */
function turretsFromFile(ship: z.infer<typeof ShipSchema>): Ship['turrets'] {
  return storedTurrets(ship.design, ship.turrets);
}

/**
 * Die Crew aus der Datei: ein Charakter, der gelöscht wurde, verliert seine Posten auch nachträglich
 * (23. November 2026) – sonst stünde in der Datei eine Id ohne Charakter und das Lesen wäre verloren.
 */
function crewFromFile(ship: z.infer<typeof ShipSchema>, characters: readonly Character[]): readonly CrewPost[] | undefined {
  if (ship.crew === undefined) return undefined;
  return ship.crew
    .filter((p) => p.who === undefined || characters.some((c) => c.id === p.who))
    .map((p) => ({ post: p.post, ...(p.turret === undefined ? {} : { turret: p.turret }), ...(p.who === undefined ? {} : { who: p.who }) }));
}

/**
 * Die Bordsoftware aus der Datei, mit Ablagen (2026-11-22d). Eine Datei von jetzt behält genau,
 * was in ihr steht; neu hinlegen lässt sie nur in drei Fällen:
 *
 * 1. eine Datei von vor der Änderung nennt keine Ablage,
 * 2. ihr Schiff hat einen Turret und kein *Target* – das es braucht (SR 38, SE 13) und das es sich
 *    nie selbst gekauft haben kann, also vom Einbau kommt (Owner, 23. November 2026),
 * 3. die Ablagen passen nicht zum Rechner – von Hand geändert oder für einen anderen Entwurf.
 *
 * Dann verteilt sie der Bestand: erst, was in die CPU passt (zuerst Maneuver, dann Target), dann
 * der Speicher, der Rest ins Archiv.
 */
function softwareFromFile(ship: z.infer<typeof ShipSchema>): Ship['software'] {
  const plan = shipDesignOf(ship.design);
  const computer = plan.computer === undefined ? undefined : computerModelOf(plan.computer);
  const turrets = storedTurrets(ship.design, ship.turrets);
  const programme = ship.software.map((s) => s.program);
  const brauchtTarget = computer !== undefined && turrets.length > 0 && !programme.includes(TARGET_PROGRAM);
  const stored = ship.software.map((s) => ({ program: s.program, slot: s.slot as SoftwareSlot }));
  if (!brauchtTarget && ship.software.every((s) => s.slot !== undefined) && slotsFit(computer, stored)) return stored;
  return withSlots(computer, brauchtTarget ? [...programme, TARGET_PROGRAM] : programme);
}

function stripped<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

type FileEntry = z.infer<typeof LogEntrySchema>;
type WithoutDay<T> = T extends unknown ? Omit<T, 'day' | 'place'> : never;

/** Ohne leere optionale Felder, wie sie im Spielstand stehen; den Spieltag nur, wenn es einen gibt. */
function logEntry(input: FileEntry): LogEntry {
  const { day, place, ...entry } = input;
  const read = fileEntryOf(entry as WithoutDay<FileEntry>);
  return { ...read, ...(day === undefined ? {} : { day }), ...(place === undefined ? {} : { place: placeFromFile(place) }) };
}

/** Schriftliches aus der Datei, ohne leere optionale Felder. */
function writingFromFile(w: { readonly text?: string | undefined; readonly ink?: { readonly width: number; readonly height: number; readonly strokes: readonly (readonly number[])[] } | undefined }): Writing {
  if (w.text !== undefined) return { text: w.text };
  const ink = w.ink!;
  return { ink: { width: ink.width, height: ink.height, strokes: ink.strokes.map((s) => [...s]) } };
}

function fileEntryOf(entry: WithoutDay<FileEntry>): LogEntry {
  switch (entry.kind) {
    case 'oracle': {
      const { question, roll, ...rest } = entry;
      return withQuestion({ ...rest, kind: 'card', oracle: roll, items: [] } satisfies CardPick, question === undefined ? undefined : writingFromFile(question));
    }
    case 'card': {
      const { question, ...rest } = entry;
      return withQuestion(stripped(rest) as Omit<CardPick, 'question'>, question === undefined ? undefined : writingFromFile(question));
    }
    case 'task': {
      const { uses, ...rest } = entry;
      return uses === undefined ? rest : { ...rest, uses };
    }
    case 'attack':
      return stripped(entry) as AttackResult;
    case 'damage':
      return stripped(entry) as DamageRoll;
    case 'recovery':
      return stripped(entry) as Recovery;
    case 'dice':
    case 'patron':
    case 'rumor':
    case 'event':
    case 'save':
    case 'time':
    case 'monthEnd':
    case 'skimming':
    case 'spaceBattleEnd':
      return entry;
    case 'spaceBattle':
      return stripped(entry) as SpaceBattle;
    case 'spaceAttack':
      return stripped({ ...entry, hits: [...entry.hits] }) as SpaceAttack;
    case 'damageControl':
      return stripped(entry) as DamageControl;
    case 'ordnanceLaunch':
      return stripped(entry) as OrdnanceLaunch;
    case 'missileStrike':
      return stripped({ ...entry, hits: [...entry.hits], ...(entry.sand === undefined ? {} : { sand: entry.sand.map((d) => [d[0], d[1]] as const) }) }) as MissileStrike;
    case 'shipRepair':
      return stripped(entry) as ShipRepair;
    case 'tripDay':
      return stripped(entry) as TripDay;
    case 'check':
      return stripped(entry) as CheckRoll;
    case 'systemJourney':
      return stripped({ ...entry, travellers: [...entry.travellers] }) as SystemJourney;
    case 'journey':
      return stripped({ ...entry, passengers: entry.passengers.map((p) => ({ ...p })), berths: entry.berths.map((b) => stripped(b)) }) as Journey;
    case 'goodsRoll':
      return stripped({ ...entry, quantityDice: [...entry.quantityDice] }) as GoodsRoll;
    case 'priceRoll':
      return stripped(entry) as PriceRoll;
    case 'butchering':
      // Wer die Beute bekam, steht in Dateien von vor dem Gruppengepäck; die Beute liegt heute im Gepäck.
      return stripped(Object.fromEntries(Object.entries(entry).filter(([key]) => key !== 'for'))) as unknown as Butchering;
    case 'encounterStart':
    case 'arrival':
      return stripped(entry) as EncounterStart | Arrival;
    case 'psiSearch':
    case 'psiTest':
    case 'psiUse':
      return stripped(entry) as PsiBranchSearch | PsiTest | PsiUse;
    case 'psiTraining':
    case 'psiPractice':
      return stripped({ ...entry, rolls: entry.rolls.map((r) => ({ ...r })) }) as PsiTraining | PsiPractice;
    case 'encounterEnd':
      return stripped({ ...entry, dead: [...entry.dead], down: [...entry.down] }) as EncounterEnd;
    case 'note': {
      const { head, body, ...rest } = entry;
      return stripped({ ...rest, head: writingFromFile(head), ...(body === undefined ? {} : { body: writingFromFile(body) }) }) as Note;
    }
  }
}

/** Primär-, Sekundärwaffe und Waffe in der Hand aus der Datei; ältere Dateien kennen nur die Waffe in der Hand: Sie wird die Primärwaffe. */
function armsFromFile(primary: string | undefined, secondary: string | undefined, wields: string | undefined): Pick<Character, 'primary' | 'secondary' | 'wields'> {
  const first = primary ?? (secondary === undefined ? wields : undefined);
  return { ...(first === undefined ? {} : { primary: first }), ...(secondary === undefined ? {} : { secondary }), ...(wields === undefined ? {} : { wields }) };
}

/** Ein Charakter, SC oder NSC einer Begegnung: Werte, Waffen und Rüstung aus seinem Besitz, Lebenslauf abgeschlossen. */
function validateRecord(character: Character): void {
  const { place, ...rest } = character;
  validateCharacter({ ...rest, skills: character.skills, ...(place === undefined ? {} : { place: place.world }) });
  validatePsionics(character);
  // Ein Tier hat keinen Besitz; seine Waffen sind die Tierangriffe seiner Zeile.
  if (character.animal !== undefined) return;
  for (const weapon of [character.primary, character.secondary, character.wields]) {
    if (weapon !== undefined && !character.possessions.some((p) => weaponOfItem(p.of) === weapon)) throw new DomainError(`${character.name} führt eine Waffe, die nicht im Besitz ist.`);
  }
  if (character.secondary !== undefined && character.secondary === character.primary) throw new DomainError(`${character.name} hat dieselbe Waffe als Primär- und Sekundärwaffe.`);
  if (character.wields !== undefined && character.wields !== character.primary && character.wields !== character.secondary) {
    throw new DomainError(`${character.name} hat eine Waffe in der Hand, die weder Primär- noch Sekundärwaffe ist.`);
  }
  if (character.wears !== undefined && !character.possessions.some((p) => p.of === character.wears)) {
    throw new DomainError(`${character.name} trägt eine Rüstung, die nicht im Besitz ist.`);
  }
  if (character.shield !== undefined && !character.possessions.some((p) => p.of === character.shield)) {
    throw new DomainError(`${character.name} trägt einen Psi-Schild, der nicht im Besitz ist.`);
  }
  // Ein Lebenslauf wird von vorn nachgespielt; am Charakter ist er abgeschlossen.
  if (character.career && replay(character.career).step !== 'name') throw new DomainError(`Der Lebenslauf von ${character.name} ist nicht abgeschlossen.`);
}

function validate(campaign: Campaign): void {
  // Jeder Charakter gehört genau einer Kampagne oder einer Begegnung; die Ids sind über beide eindeutig.
  const ids = new Set<string>();
  for (const character of [...campaign.characters, ...campaign.encounters.flatMap((e) => e.npcs)]) {
    if (ids.has(character.id)) throw new DomainError(`Die Id ${character.id} kommt doppelt vor.`);
    ids.add(character.id);
    validateRecord(character);
  }
  if (campaign.generation) replay(campaign.generation.career);
  if (campaign.focus !== undefined) {
    const focus = campaign.characters.find((c) => c.id === campaign.focus);
    if (!focus) throw new DomainError(`Der Charakter oben (${campaign.focus}) ist keiner der Kampagne.`);
    if (focus.dead || focus.retired) throw new DomainError(`Der Charakter oben (${focus.name}) lebt nicht oder ist ausgeblendet.`);
  }
  validateHexes(campaign.hexes);
  checkSector(campaign.sector);
  checkStarSystems(campaign.hexes);
  if (campaign.location !== undefined) checkPlace(campaign.hexes, campaign.location);
  for (const ship of campaign.ships) if (ship.place !== undefined) checkPlace(campaign.hexes, ship.place);
  validateMissions(campaign);
  validateBookings(campaign);
  // Jedes Schiff hat eine eigene Id, einen Entwurf der Werft und Programme der Software-Liste; aktiv ist höchstens eins.
  const shipIds = new Set<string>();
  for (const ship of campaign.ships) {
    if (shipIds.has(ship.id)) throw new DomainError(`Die Schiffs-Id ${ship.id} kommt doppelt vor.`);
    shipIds.add(ship.id);
    shipDesignOf(ship.design);
    for (const board of ship.software) softwareOf(board.program);
    checkTurrets(ship);
    checkCrew(campaign.ships, campaign.characters, ship);
    if (ship.damage !== undefined) checkDamage(ship.damage, ship.turrets.length);
    if (ship.unrefined > ship.fuel) throw new DomainError(`${ship.name} hat mehr unraffinierten Treibstoff als Treibstoff im Tank.`);
  }
  if (campaign.ships.filter((s) => !s.retired && s.mother === undefined).length > 1) throw new DomainError('Es gibt mehr als ein aktives Schiff.');
  checkCraft(campaign);
  // Zurückgelassen wird an einem Ort mit Feld oder Stadt oder in einem eigenen Schiff, nie beides (2026-12-10).
  for (const p of campaign.stash) {
    if (p.leftAt !== undefined && p.leftIn !== undefined) throw new DomainError(`${itemOf(p.of).name} liegt zugleich an einem Ort und in einem Schiff.`);
    if (p.leftAt !== undefined) checkPlace(campaign.hexes, p.leftAt);
    if (p.leftIn !== undefined && !campaign.ships.some((s) => s.id === p.leftIn)) throw new DomainError(`${itemOf(p.of).name} liegt in einem Schiff, das es nicht gibt.`);
  }
  if (campaign.trip !== undefined) checkTrip(campaign, campaign.trip);
  if (campaign.flight !== undefined) checkFlight(campaign, campaign.flight);
  if (campaign.voyage !== undefined) checkVoyage(campaign, campaign.voyage);
  checkTrade(campaign);
  validateEncounters(campaign);
  if (campaign.terrain !== undefined) terrainOf(campaign.terrain);
  for (const hex of campaign.hexes) for (const world of hex.worlds) for (const table of world.animals ?? []) checkAnimalTable(table);
  // Das Gepäck hält Besitz nach denselben Regeln wie ein Charakter.
  validateCharacter({ name: 'Gepäck', background: '', equipment: '', credits: 0, note: '', upp: { str: 0, dex: 0, end: 0, int: 0, edu: 0, soc: 0 }, skills: [], possessions: campaign.stash });
  // Jagdbeute verweist auf eine Zeile der Tiertabelle mit Marktwert.
  for (const character of [...campaign.characters, ...campaign.encounters.flatMap((e) => e.npcs)]) {
    for (const p of character.possessions) if (p.from !== undefined && animalRowOf(campaign.hexes, p.from).market === undefined) throw new DomainError(`Die Jagdbeute von ${character.name} stammt von einer Tierart ohne Marktwert.`);
  }
  for (const p of campaign.stash) if (p.from !== undefined && animalRowOf(campaign.hexes, p.from).market === undefined) throw new DomainError('Jagdbeute im Gepäck stammt von einer Tierart ohne Marktwert.');
  // Heimatwelten und Welten der Terms verweisen auf fertige Welten des Sektors.
  const careers = [...campaign.characters.flatMap((c) => (c.career ? [c.career] : [])), ...(campaign.generation ? [campaign.generation.career] : [])];
  for (const id of [...campaign.characters.flatMap((c) => (c.homeworld === undefined ? [] : [c.homeworld])), ...careers.flatMap((c) => [...(c.homeworld === undefined ? [] : [c.homeworld]), ...(c.worlds ?? [])])]) {
    worldOf(campaign.hexes, id);
  }
  // Rolle und Ort hat nur ein dauerhafter NSC; der Ort ist eine fertige Welt, der Patron eine Patron-Zeile.
  for (const character of campaign.characters) {
    if (!character.npc && (character.role !== undefined || character.place !== undefined)) throw new DomainError(`${character.name} ist kein NSC und hat doch Rolle oder Ort.`);
    if (character.place !== undefined) checkPlace(campaign.hexes, character.place);
    if (character.patron !== undefined && patronOf(character.patron.list, character.patron.roll).rumor) throw new DomainError(`${character.name} verweist auf ein Gerücht statt auf einen Patron.`);
  }
  // Die Zweigstelle liegt auf einem Feld der Karte einer Welt, die eine hat (2026-12-10b).
  for (const world of campaign.hexes.flatMap((h) => (h.empty ? [] : h.worlds))) {
    if (world.branch === undefined) continue;
    if (world.institute !== true) throw new DomainError(`Die Welt ${world.name ?? world.id} hat ein Feld der Zweigstelle, aber keine Zweigstelle.`);
    if (world.map === undefined || world.branch >= world.map.landforms.length) throw new DomainError(`Das Feld der Zweigstelle gibt es auf ${world.name ?? world.id} nicht.`);
  }
  for (const [index, entry] of campaign.log.entries()) {
    if (entry.place !== undefined) checkPlace(campaign.hexes, entry.place);
    switch (entry.kind) {
      case 'note':
        if (entry.interprets !== undefined) checkInterprets(campaign.log, entry.interprets, index);
        break;
      case 'psiSearch':
        anyCharacterOf(campaign, entry.for);
        if (!worldById(campaign.hexes, entry.on)) throw new DomainError(`Ein Suchen verweist auf die Welt ${entry.on}, die es nicht gibt.`);
        break;
      case 'psiTest':
      case 'psiTraining':
        anyCharacterOf(campaign, entry.for);
        if (entry.fee !== undefined && campaign.bookings[entry.fee]?.kind !== 'psionics') throw new DomainError('Prüfung oder Training verweist auf eine Buchung, die keine der Psionik ist.');
        if (entry.kind === 'psiTest' && (entry.freeDice === undefined) === (entry.fee === undefined)) throw new DomainError('Eine Prüfung ist frei oder bezahlt.');
        if (entry.kind === 'psiTraining' && new Set(entry.rolls.map((r) => r.talent)).size !== entry.rolls.length) throw new DomainError('Ein Training würfelt jedes Talent höchstens einmal.');
        break;
      case 'psiPractice':
        anyCharacterOf(campaign, entry.for);
        break;
      case 'psiUse':
        if (entry.for !== undefined) anyCharacterOf(campaign, entry.for);
        if (entry.against !== undefined) anyCharacterOf(campaign, entry.against);
        if (entry.ability !== undefined) psiAbilityOf(entry.ability);
        break;
      case 'dice':
      case 'patron':
      case 'rumor':
      case 'time':
      case 'tripDay':
        break;
      case 'encounterStart':
      case 'encounterEnd':
        if (!campaign.encounters.some((e) => e.id === entry.encounter)) throw new DomainError('Ein Eintrag zur Begegnung verweist auf eine Begegnung, die es nicht gibt.');
        if (entry.kind === 'encounterEnd') for (const id of [...entry.dead, ...entry.down]) anyCharacterOf(campaign, id);
        break;
      case 'arrival': {
        const of = campaign.log[entry.of];
        if (entry.of >= index || (of?.kind !== 'journey' && of?.kind !== 'systemJourney')) throw new DomainError('Eine Ankunft verweist auf keine Reise davor.');
        break;
      }
      case 'monthEnd':
        if (entry.costsFrom > entry.costsTo || entry.costsTo > campaign.bookings.length) throw new DomainError('Eine Monatsabrechnung verweist auf Buchungen, die es nicht gibt.');
        break;
      case 'check':
        if (entry.dice.length !== encounterChecks[entry.check].dice) throw new DomainError('Ein Test hat zu viele oder zu wenige Würfel.');
        if ((entry.reactionDice !== undefined) !== (entry.check === 'legal' && !checkOf(entry).passed)) throw new DomainError('Nur eine Polizei-Begegnung hat eine Reaktion.');
        break;
      case 'journey':
        checkJourney(campaign, entry);
        break;
      case 'systemJourney':
        checkSystemJourney(campaign, entry);
        break;
      case 'event':
        if (eventRowOf(campaign.hexes, entry).event === undefined) throw new DomainError('Ein Ereignis-Eintrag verweist auf eine Zeile mit Tier.');
        break;
      case 'attack': {
        const weapon = weaponOf(entry.with);
        if (entry.for === undefined) throw new DomainError('Ein Angriff hat einen Angreifer.');
        const character = anyCharacterOf(campaign, entry.for);
        if (entry.against !== undefined) anyCharacterOf(campaign, entry.against);
        if (entry.uses !== undefined && (entry.uses !== weapon.uses || !character.skills.some((s) => s.of === entry.uses))) {
          throw new DomainError(`Ein Angriff von ${character.name} verweist auf eine Fertigkeit, die nicht zur Waffe passt oder die der Charakter nicht hat.`);
        }
        const filter = character.animal !== undefined && animalTypeOf(animalRowOf(campaign.hexes, character.animal).type!).special === 'filter';
        if (entry.target !== ATTACK_TARGET && !(filter && (entry.target === FILTER_TARGET || entry.target === FILTER_HELD_TARGET))) throw new DomainError(`Ein Angriff hat den Zielwert ${ATTACK_TARGET}.`);
        checkVolley(campaign.log, entry, index);
        break;
      }
      case 'damage':
        if ([entry.of, entry.after, entry.assault].filter((x) => x !== undefined).length !== 1) throw new DomainError('Ein Schadenswurf folgt einem Treffer, einem Rettungswurf oder einem Assault.');
        if (entry.assault !== undefined) checkAssaultDamage(campaign, entry, index);
        else if (entry.of === undefined) checkEventDamage(campaign, entry, index);
        else checkDamageRoll(campaign.log, entry, index, animalIds(campaign), filterDiceOf(campaign, entry.of));
        break;
      case 'save':
        checkSave(campaign, entry, index);
        break;
      case 'shipRepair':
        // Ein Reparaturversuch (2026-11-27d) verweist auf sein Schiff und den Charakter.
        if (!campaign.ships.some((s) => s.id === entry.ship)) throw new DomainError('Ein Reparaturversuch verweist auf ein Schiff, das es nicht gibt.');
        anyCharacterOf(campaign, entry.by);
        break;
      case 'butchering':
        checkButchering(campaign, entry, index);
        break;
      case 'recovery':
        if (entry.for === undefined) throw new DomainError('Eine Heilung gilt einem Charakter.');
        checkRecovery(campaign, entry);
        break;
      case 'card':
        if (entry.items.length === 0 && entry.bell === undefined && entry.scatter === undefined && entry.map === undefined && entry.oracle === undefined) {
          throw new DomainError('Eine Kartenauswahl ohne Feld, Wurffeld und Antwort gibt es nicht.');
        }
        if ([entry.oracle, entry.odds, entry.chance].filter((v) => v === undefined).length % 3 !== 0) throw new DomainError('Eine Antwort des Orakels braucht Wurf, Stufe und Chance.');
        if (entry.odds !== undefined) oddsOf(entry.odds);
        if (entry.eventFocus !== undefined && (entry.oracle === undefined || !isRandomEvent(entry.oracle))) throw new DomainError('Einen Ereignisfokus gibt es nur bei einem Zufallsereignis mit Antwort.');
        if (entry.thread !== undefined) {
          if (entry.eventFocus === undefined || !eventFocusOf(entry.eventFocus).thread) throw new DomainError('Einen Handlungsfaden gibt es nur bei einem Fadenfokus.');
          if (!campaign.missions.some((m) => m.id === entry.thread)) throw new DomainError(`Der Handlungsfaden ${entry.thread} ist keine Mission der Kampagne.`);
        }
        if (entry.map && mapDirections.filter((d) => entry.map![d] !== 'none').length < minMapPaths) throw new DomainError('Ein Kartensymbol hat mindestens zwei Wege.');
        for (const item of entry.items) {
          const slot = slotOfEntry(item.picked[0]!);
          for (const picked of item.picked) {
            entryOf(picked);
            if (slotOfEntry(picked) !== slot) throw new DomainError('Ein übernommenes Feld mischt Einträge aus verschiedenen Feldern.');
          }
          if (item.picked.length > slot.columns.length) throw new DomainError(`Das Feld ${slot.label} hat nur eine Spalte.`);
        }
        break;
      case 'task': {
        oddsOf(entry.odds);
        const character = campaign.characters.find((c) => c.id === entry.for);
        if (!character) throw new DomainError(`Eine Probe verweist auf den Charakter ${entry.for}, den es nicht gibt.`);
        if (entry.uses !== undefined && !character.skills.some((s) => s.of === entry.uses)) {
          throw new DomainError(`Eine Probe von ${character.name} verweist auf eine Fertigkeit, die der Charakter nicht hat.`);
        }
        if (new Set(entry.counts).size !== entry.counts.length) throw new DomainError('Eine Probe zählt ein Attribut doppelt.');
        break;
      }
    }
  }
}

function weaponOfItem(item: string): string | undefined {
  return itemOf(item).weapon;
}

/** Die Begegnungen: höchstens eine läuft, jede Art gibt es, der Anführer ist einer ihrer NSC, Verweise gibt es. */
function validateEncounters(campaign: Campaign): void {
  if (campaign.encounters.filter((e) => !e.ended).length > 1) throw new DomainError('Es läuft mehr als eine Begegnung.');
  for (const encounter of campaign.encounters) {
    if (encounter.of !== undefined && !encounterTypeOf(encounter.of)) throw new DomainError(`Eine Begegnung ${encounter.of} gibt es nicht.`);
    if (encounter.animal !== undefined) {
      const row = encounterAnimalRow(campaign, encounter);
      if (row.event !== undefined) throw new DomainError('Eine Tierbegegnung verweist auf ein Ereignis.');
      for (const npc of encounter.npcs) if (npc.animal === undefined) throw new DomainError(`${npc.name} ist kein Tier, steht aber in einer Tierbegegnung.`);
    }
    for (const npc of encounter.npcs) if (npc.animal !== undefined) animalRowOf(campaign.hexes, npc.animal);
    if (encounter.terrain !== undefined && !ref.encounters.terrains.some((t) => t.id === encounter.terrain)) throw new DomainError(`Das Gelände ${encounter.terrain} gibt es nicht.`);
    if (encounter.in !== undefined && !worldById(campaign.hexes, encounter.in)) throw new DomainError(`Eine Begegnung verweist auf das Feld ${encounter.in}, das es nicht gibt.`);
    const joined = encounter.joined ?? [];
    if (new Set(joined).size !== joined.length) throw new DomainError('Ein NSC ist zweimal in derselben Begegnung dazugenommen.');
    for (const id of joined) {
      if (!campaign.characters.some((c) => c.id === id && c.npc)) throw new DomainError(`Eine Begegnung nimmt ${id} dazu, der kein dauerhafter NSC ist.`);
    }
    if (encounter.leader !== undefined && !encounter.npcs.some((n) => n.id === encounter.leader) && !joined.includes(encounter.leader)) throw new DomainError(`Der Anführer ${encounter.leader} ist keiner der NSC seiner Begegnung.`);
    const distances = encounter.distances ?? [];
    for (const d of distances) if (!campaign.characters.some((c) => c.id === d.of)) throw new DomainError(`Eine Entfernung verweist auf ${d.of}, der kein SC ist.`);
    if (new Set(distances.map((d) => d.of)).size !== distances.length) throw new DomainError('Ein SC hat in einer Begegnung zwei Entfernungen.');
    for (const id of encounter.evading ?? []) {
      if (!campaign.characters.some((c) => c.id === id) && !encounter.npcs.some((n) => n.id === id)) throw new DomainError(`Ausweichen verweist auf ${id}, den es nicht gibt.`);
    }
  }
}
