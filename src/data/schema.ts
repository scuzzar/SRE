import { z } from 'zod';
import { TemperatureIdSchema, WorldTablesSchema } from './worlds';
import { StarTablesSchema } from './stars';
import { TradeTablesSchema } from './trade';
import { PsionicsTablesSchema } from './psionics';

/** Eine Stufe: die eine Auswahl für Orakel (Chance auf Ja) und Proben (Zielwert). */
export const OddsSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** Der Name als Schwierigkeit einer Probe (Leicht, Mittel, Schwer); `name` sagt es fürs Orakel (2026-11-27). */
  difficulty: z.string().min(1),
  chance: z.number().int().min(0).max(100),
  target: z.number().int(),
});

/** Ein Ereignisfokus nach Mythic GME 2e: worum es bei einem Zufallsereignis geht, für einen Bereich des W100. */
export const EventFocusSchema = z.object({
  from: z.number().int().min(1).max(100),
  to: z.number().int().min(1).max(100),
  name: z.string().min(1),
  text: z.string().min(1),
  /** Ein Fadenfokus: Er gehört zu einem Handlungsfaden, die Karte lost dann eine offene Mission aus (2026-11-18). */
  thread: z.boolean().default(false),
});

export const HouseRulesSchema = z.object({
  unskilledDm: z.number().int(),
  bonusFrom: z.number().int(),
  malusUpTo: z.number().int(),
  /** Fahrstunden je Reisetag einer Fahrt (siehe modell/logistik.md, *Fahrt*). */
  tripHoursPerDay: z.number().positive(),
  /** Miete je Tag in Prozent des Kaufpreises (siehe modell/logistik.md, *Fahrzeuge*). */
  rentPercent: z.number().positive(),
  /** Aufschlag auf die Miete in Prozent, wenn man nicht in einer Stadt mietet (siehe modell/logistik.md, *Fahrzeuge*). */
  rentOutsideCityPercent: z.number().nonnegative(),
});

export const SkillSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** Drei Zeichen für die knappe Anzeige, z. B. Pil. */
  short: z.string().length(3),
});

export const EntrySchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  /** Ausgetauscht: wird nicht mehr gezogen, bleibt aber für alte Logeinträge in den Daten. */
  retired: z.boolean().default(false),
});

/** Eine Spalte eines Feldes: eine Liste von Einträgen. */
export const ColumnSchema = z.object({
  entries: z.array(EntrySchema).min(1),
});

/** Ein Feld hat eine oder zwei Spalten; mit zwei Spalten zieht es ein Paar. */
export const SlotSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  columns: z.array(ColumnSchema).min(1).max(2),
});

export const SectionKindSchema = z.enum(['card', 'theme']);

export const SectionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: SectionKindSchema,
  slots: z.array(SlotSchema).min(1),
});

export const CharacteristicSchema = z.enum(['STR', 'DEX', 'END', 'INT', 'EDU', 'SOC']);

export const itemKinds = ['weapon', 'ammunition', 'armor', 'equipment', 'vehicle', 'ship', 'passage', 'membership', 'game'] as const;
export const ItemKindSchema = z.enum(itemKinds);

/** Die Rüstungsklassen, in der Reihenfolge der Spalten der Weapons and Range Matrix (S. 6). */
export const armorClasses = ['nothing', 'jack', 'mesh', 'cloth', 'reflec', 'ablat', 'combat'] as const;
export const ArmorClassSchema = z.enum(armorClasses);

/** Die Reichweiten, von nah nach fern (S. 7). */
export const ranges = ['close', 'short', 'medium', 'long', 'veryLong'] as const;
export const RangeSchema = z.enum(ranges);

/** Ein Gegenstand aus den Charts, mit TL, Gewicht in kg und Preis in Cr, soweit die Charts sie angeben. */
export const ItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: ItemKindSchema,
  tl: z.number().int().min(0).optional(),
  weight: z.number().min(0).optional(),
  price: z.number().int().min(0).optional(),
  /** Kann man nur einmal haben. */
  once: z.boolean().default(false),
  /** Bei Waffen: ihre Kampfwerte; die Fertigkeit, mit der man sie führt, folgt daraus. */
  weapon: z.string().min(1).optional(),
  /** Bei Rüstungen und Anzügen: wie sie in der Matrix zählen. */
  armor: ArmorClassSchema.optional(),
  /** Anmerkung zu den Daten, z. B. ein Druckfehler im Chart. */
  note: z.string().optional(),
});

/** Die Geländearten der Oberflächenkarte (siehe domain-model.md, Begriffe: *Geländeart*). */
export const landformIds = ['water', 'waterIce', 'landIce', 'tundra', 'mountain', 'rugged', 'desert', 'jungle', 'swamp', 'open', 'settled'] as const;
export const LandformSchema = z.enum(landformIds);
/** Die Wege: Straße, Fluss, Siedlung (siehe modell/logistik.md, *Weg*). */
export const wayIds = ['road', 'river', 'town'] as const;
export const WaySchema = z.enum(wayIds);
export const PortSchema = z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);

/** Eine Zeile der Tabelle eines Fahrzeugs: auf einer Geländeart oder entlang einem Weg, nie beides. */
export const VehicleSpeedSchema = z
  .object({ on: LandformSchema.optional(), along: WaySchema.optional(), kmh: z.number().positive() })
  .refine((s) => (s.on === undefined) !== (s.along === undefined), 'Eine Zeile nennt eine Geländeart oder einen Weg');

/** Ein Fahrzeug (Domänenmodell: Vehicle); `item` ist der Gegenstand dazu, zu Fuß hat keinen. */
export const VehicleSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  item: z.string().min(1).optional(),
  /** Fluggeschwindigkeit in km/h; nur Fluggeräte. */
  flight: z.number().positive().optional(),
  /** Ab welcher Atmosphäre der Welt das Fahrzeug geht. */
  atmosphere: z.number().int().min(0).optional(),
  /** Ab welchem TL es das Fahrzeug gibt, wenn es keinen Gegenstand hat (Linienverkehr). */
  tl: z.number().int().min(0).optional(),
  /** Linienverkehr: Fahrpreis in Cr je Person und Fahrstunde; man kauft und mietet es nicht. */
  fare: z.number().positive().optional(),
  /** Zuladung in kg (SR 55–57, „Plätze“); ein eigenes, nicht abgestelltes Fahrzeug erhöht die Traglast (2026-12-08). */
  cargo: z.number().positive().optional(),
  /** Tonnage an Bord eines Schiffs (SE 11, sonst Hausregel); belegt Laderaum (2026-12-10). */
  tons: z.number().positive().optional(),
  speeds: z.array(VehicleSpeedSchema),
  landsOn: z.array(LandformSchema).default([]),
  landsAt: z.array(PortSchema).default([]),
  /** Erreicht den Orbit: fliegt zum Highport und zurück (2026-11-28b). */
  orbit: z.boolean().optional(),
  /** Fliegt wie dieser Small-Craft-Entwurf, mit dessen Schub (das Shuttle, 2026-11-28b). */
  craft: z.string().min(1).optional(),
});

/** Die Art eines Entwurfs (2026-11-21b): Schiff ab 100 t oder Small Craft unter 100 t ohne Sprungantrieb (SR 33). */
export const shipKinds = ['starship', 'smallCraft'] as const;

/**
 * Ein Standardentwurf aus SR 35–37 (SE 10/12) oder ein Small Craft aus SR 33–35 (2026-11-21b): Rumpf
 * und Antriebe in Tonnen bzw. Stufen, Kabinen, Niedrigbetten, Hardpoints und Laderaum als Zahlen,
 * Crewbedarf als Text, `basePrice` in Cr. `id` ist bei Schiffen der Buchstabencode aus den
 * Schiffsbegegnungen (S, A, R, …), bei Small Craft ein sprechendes Kürzel (`launch`, `boat`, …).
 */
/** Die Buchstaben der Antriebe (SE 10): A bis Z ohne I und O. */
export const DRIVE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DRIVE_LETTER = /^[A-HJ-NP-Z]$/;

export const ShipDesignSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  kind: z.enum(shipKinds).default('starship'),
  name: z.string().min(1),
  /** Das Rechnermodell ab Werk; Small Craft brauchen keins (SE 13). */
  computer: z.string().min(1).optional(),
  hull: z.number().int().min(1),
  jump: z.number().int().min(0).max(6),
  /** Beschleunigung des Maneuver Drive in G. */
  maneuver: z.number().int().min(1),
  /** Treibstofftank in Tonnen; bei Small Craft auch Bruchteile (Ship's Boat 1,8 t). */
  fuel: z.number().positive(),
  staterooms: z.number().int().min(0),
  lowBerths: z.number().int().min(0),
  hardpoints: z.number().int().min(0),
  /** Laderaum in Tonnen; bei Small Craft die Exzess-Tonnage, auch mit Bruchteilen. */
  cargo: z.number().min(0),
  crew: z.string().min(1),
  /** Barpreis in Cr. */
  basePrice: z.number().int().min(0),
  /** Bauzeit in Monaten; für Small Craft nennen die SR keine. */
  months: z.number().int().min(1).optional(),
  /** Die Small Craft, die der Entwurf an Bord trägt (Ids, je Stück ein Eintrag). */
  craft: z.array(z.string().min(1)).default([]),
  /** Atmosphärische Streulinienform (SR 32): kann an Gasriesen schöpfen (2026-11-21f). */
  streamlined: z.boolean().default(false),
  /** Die Turrets ab Werft, in der Reihenfolge der Hardpoints (SR 35–37, 2026-11-21g). */
  turrets: z.array(z.object({ type: z.string().min(1), weapons: z.array(z.string().min(1)).max(3) })).default([]),
  /** Nur Small Craft: wie viele Laser der Typ höchstens tragen darf (SR 34–35, 2026-11-22). */
  lasers: z.number().int().min(0).max(3).optional(),
  /** Die Antriebsbuchstaben aus SR 35–37 (SE 10, 2026-11-22d); Small Craft und Entwürfe außerhalb der SR haben keine. */
  maneuverDrive: z.string().regex(DRIVE_LETTER).optional(),
  jumpDrive: z.string().regex(DRIVE_LETTER).optional(),
  powerPlant: z.string().regex(DRIVE_LETTER).optional(),
});

/** Die Leistung eines Antriebsbuchstabens in einem Rumpf (SE 10, Drive Potential, 2026-11-22d): G, Sprungzahl oder Energiewerkszahl; fehlt die Zeile, arbeitet der Antrieb in diesem Rumpf nicht. */
export const DrivePotentialSchema = z.object({
  hull: z.number().int().min(1),
  letter: z.string().regex(DRIVE_LETTER),
  rating: z.number().int().min(1).max(6),
});

/** Eine Turmart aus SE 10 (2026-11-21g): Single, Double oder Triple Turret mit 1–3 Plätzen für Waffen; Preis in Cr. */
export const TurretTypeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  slots: z.number().int().min(1).max(3),
  price: z.number().int().min(0),
  /** Die Bewaffnung eines Small Craft (SR 34, 2026-11-22): nur auf Small Craft, die übrigen nur auf Schiffen. */
  smallCraft: z.boolean().default(false),
});

/**
 * Die Starship Encounter Table (SE 13, 2026-11-21h): je Raumhafenklasse die Ergebnisse für 2W6 von 2
 * bis 15 (mit DMs); ein Eintrag ist der Code eines Standardentwurfs, „P“ dahinter heißt Pirat, „*“ ein
 * Small Craft dazu; `null` heißt keine Begegnung.
 */
export const StarshipEncountersSchema = z.record(z.enum(['A', 'B', 'C', 'D', 'E', 'X']), z.array(z.string().regex(/^[A-Z]P?\*?$/).nullable()).length(14));

/**
 * Eine Schiffswaffe aus SE 10 (2026-11-21g); Preis in Cr. Missile Rack und Sandcaster haben ein Magazin
 * (`magazine`, SR 41: 3) und einen Preis je Rakete bzw. Ladung (`ammoPrice`, SR 33; 2026-11-30).
 */
export const ShipWeaponSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  price: z.number().int().min(0),
  magazine: z.number().int().min(1).optional(),
  ammoPrice: z.number().int().min(0).optional(),
});

/**
 * Ein Rechnermodell aus SE 10; die Modellzahl ist zugleich die höchste unterstützte Sprungzahl.
 * Die „bis"-Modelle erreichen die nächste Sprungstufe, zählen beim Softwarepaket aber als das
 * Modell darunter. Preis in Cr, `cpu` und `storage` in Space.
 */
export const ComputerModelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  jump: z.number().int().min(1).max(7),
  price: z.number().int().min(0),
  tons: z.number().int().min(1),
  cpu: z.number().int().min(0),
  storage: z.number().int().min(0),
  tl: z.number().int().min(0).max(15),
});

/** Offensiv (nur mit Bewaffnung sinnvoll), defensiv oder Routine (Betrieb ohne Waffen) – SE 13. */
export const softwareKinds = ['offensive', 'defensive', 'routine'] as const;
export const SoftwareKindSchema = z.enum(softwareKinds);

/** Ein Softwareprogramm aus der Software List (SE 13); `space` braucht es in CPU und Storage. */
export const SoftwareSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: SoftwareKindSchema,
  space: z.number().int().min(1),
  price: z.number().int().min(0),
  effect: z.string().min(1),
  /** Anforderungen an Personen, die das Programm selbst schreiben (SR 39), knapp wie im Chart. */
  writeSkills: z.string().min(1).optional(),
});

/** Schlag (Hände), Hieb (Klingen) oder Schuss (Schusswaffen); bei Schlag und Hieb zählt STR, beim Schuss DEX. */
export const AttackKindSchema = z.enum(['blow', 'swing', 'shot']);

/** Ein DM gegen eine Rüstungsklasse bzw. auf eine Reichweite; ohne `dm` geht auf diese Reichweite kein Angriff. */
export const ArmorDmSchema = z.object({
  armor: ArmorClassSchema,
  dm: z.number().int(),
});
export const RangeDmSchema = z.object({
  range: RangeSchema,
  dm: z.number().int().optional(),
});

/** In der Datei stehen die DMs knapp als Liste in der Reihenfolge der Matrix; `null` heißt „no“. */
function inMatrixOrder<K extends string>(keys: readonly K[], key: string) {
  return (value: unknown) =>
    Array.isArray(value) && value.every((v) => v === null || typeof v === 'number') ? value.map((dm: number | null, i) => (dm === null ? { [key]: keys[i] } : { [key]: keys[i], dm })) : value;
}

/** Die Kampfwerte einer Waffe (S. 4 und 6), die DMs in der Reihenfolge der Matrix. */
export const WeaponSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  attack: AttackKindSchema,
  uses: z.string().min(1),
  required: z.number().int(),
  requiredDm: z.number().int(),
  advantageous: z.number().int(),
  advantageousDm: z.number().int(),
  /** Schaden in W6. */
  wounds: z.number().int().min(1).max(5),
  /** Bei Schusswaffen: so viele Schuss fasst ein Magazin (`ammo`). */
  rounds: z.number().int().min(1).optional(),
  ammo: z.string().min(1).optional(),
  /** Ab dieser Gesetzesstufe ist die Waffe verboten (S. 14); fehlt bei den Händen. */
  law: z.number().int().min(1).max(15).optional(),
  /** Ab diesem SOC bekommt ein erzeugter NSC die Waffe (Hausregel 2026-11-14c); fehlt bei Händen, Tierwaffen und den Bogenwaffen aus Supplement 4 (2026-11-24c). */
  minSoc: z.number().int().min(0).max(15).optional(),
  /** Feuerstoß: so viele Schuss auf einmal (Book 1: 4); fehlt, schießt die Waffe keine Feuerstöße. */
  burst: z.number().int().min(2).optional(),
  /** So viele Nachbarn des Ziels trifft ein Schuss bzw. Feuerstoß höchstens mit (Shotgun 3, Feuerstoß 2). */
  neighbours: z.number().int().min(1).optional(),
  /** Die Waffe, deren Zeile der Matrix ein Einzelschuss nimmt (Automatic Rifle: Rifle). */
  single: z.string().min(1).optional(),
  /** Bei Schlägen und Hieben: der DM eines geschwächten Schlags (S. 4, *Weakened Blow or Swing*). */
  weakened: z.number().int().max(0).optional(),
  /** Braucht beide Hände (2026-11-26): Gewehre, Bögen, Armbrüste, Halberd, Pike. Wer sie als Primärwaffe hat, greift nur mit ihr an. */
  twoHanded: z.boolean().default(false),
  vsArmor: z.preprocess(
    inMatrixOrder(armorClasses, 'armor'),
    z.array(ArmorDmSchema).refine((dms) => dms.length === armorClasses.length && dms.every((d, i) => d.armor === armorClasses[i]), 'Die DMs gegen Rüstung stehen nicht in der Reihenfolge der Matrix'),
  ),
  atRange: z.preprocess(
    inMatrixOrder(ranges, 'range'),
    z.array(RangeDmSchema).refine((dms) => dms.length === ranges.length && dms.every((d, i) => d.range === ranges[i]), 'Die DMs je Reichweite stehen nicht in der Reihenfolge der Matrix'),
  ),
  note: z.string().optional(),
});

/** Eine Zeile der Random Encounter List (S. 21): Anzahl in W6, TL-Abweichung und L, G, A, V. */
export const EncounterTypeSchema = z.object({
  roll: z.number().int().min(11).max(66),
  name: z.string().min(1),
  quantity: z.number().int().min(1).max(6),
  tl: z.number().int(),
  leader: z.boolean(),
  guns: z.boolean(),
  armor: z.boolean(),
  vehicle: z.boolean(),
  /** Militärische Erfahrung (Army oder Marines) für die Überraschung (S. 5). */
  military: z.boolean(),
  /** Kredite je NSC: 1W6 × so viel Cr, der Anführer das Zehnfache (Hausregel). */
  credits: z.number().int().min(1),
});

/** Eine Zeile einer der beiden Patron-Listen (SE, Charts S. 20); `rumor`: kein Patron, sondern ein Gerücht. */
export const PatronSchema = z.object({
  list: z.union([z.literal(1), z.literal(2)]),
  roll: z.number().int().min(11).max(66),
  name: z.string().min(1),
  rumor: z.boolean(),
  /** Die Laufbahn, in der ein Patron-NSC die Charaktererschaffung durchläuft (Hausregel, docs/patron-nsc.md); Gerüchte haben keine. */
  career: z.string().min(1).optional(),
  /** Verbrecherisch: DM +2 auf den Wurf, das Gesetz zu ignorieren, wenn ein erzeugter NSC eine Waffe bekommt (Hausregel 2026-11-14c). */
  criminal: z.boolean().default(false),
});

/** Eine Art von Gerücht der Rumor List (SE, Charts S. 21) mit den Würfen 11–66 der Rumors Matrix, die auf sie führen. */
export const RumorSchema = z.object({
  letter: z.string().regex(/^[A-Z]$/),
  text: z.string().min(1),
  /** U bis Z: allgemeine Gerüchte; A bis T bestimmte. */
  general: z.boolean(),
  rolls: z.array(z.number().int().min(11).max(66)).min(1),
});

/** Die Spalte der Besonderheiten der Tiere (Animal Attributes, S. 18). */
export const traitColumns = ['beach', 'marsh', 'river', 'sea', 'swamp', 'other'] as const;
export const animalCategories = ['herbivore', 'omnivore', 'carnivore', 'scavenger'] as const;
export const animalTraits = ['amphibian', 'flyer', 'swimmer', 'triphibian'] as const;
export const animalSpecials = ['filter', 'trap', 'lure'] as const;

/** Ein Gelände: DM auf die Entfernung; mit Tieren dazu Type DM, Size DM und Spalte der Besonderheiten. */
export const TerrainSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    dm: z.number().int(),
    typeDm: z.number().int().optional(),
    sizeDm: z.number().int().optional(),
    traits: z.enum(traitColumns).optional(),
    /** Wie schwer im Gelände zu jagen ist: DM auf Fell- und Fleischwert (Hausregel). */
    huntDm: z.number().int().min(0).optional(),
  })
  .refine((t) => (t.typeDm === undefined) === (t.sizeDm === undefined) && (t.typeDm === undefined) === (t.traits === undefined) && (t.typeDm === undefined) === (t.huntDm === undefined), 'Ein Gelände mit Tieren hat Type DM, Size DM, Spalte der Besonderheiten und Jagd-DM');

const DiceExprSchema = z.object({ dice: z.number().int().min(0), dm: z.number().int() });

/** Die Tabellen der Tierbegegnungen (SE 18–19, SR 46–50). */
export const AnimalsSchema = z.object({
  /** Die Encounter Columns, 2W6: je Wurf 2 bis 12 die Kategorie oder das Ereignis. */
  columns: z.array(z.enum([...animalCategories, 'event'])).length(11),
  /** Die Tierarten mit ihrem Verhalten (Animal Characteristics, SE 19). A und F: „1D+3“ oder ein Wort. */
  types: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      category: z.enum(animalCategories),
      attack: z.string().regex(/^(1D[+-]\d|possible|surprise|more)$/),
      flee: z.string().regex(/^(1D[+-]\d|surprised)$/),
      speed: DiceExprSchema,
      /** Die Geschwindigkeit ist mindestens so hoch (Code-Zusatz zu `speed`). */
      speedMin: z.number().int().min(0),
      fleesFirst: z.boolean(),
      special: z.enum(animalSpecials).optional(),
    }),
  ),
  /** Die Animal Types, 2W6 + Type DM (0 bis 13) je Kategorie: Tierart und Anzahl in W6; ohne Anzahl ein Tier. */
  typeRows: z.array(z.object({ roll: z.number().int().min(0).max(13), category: z.enum(animalCategories), type: z.string().min(1), quantity: z.number().int().min(1).max(5).optional() })).length(56),
  /** Die Animal Attributes, 2W6 je Spalte: Besonderheit und Size DM. */
  traitRows: z.array(z.object({ roll: z.number().int().min(2).max(12), traits: z.enum(traitColumns), trait: z.enum(animalTraits).optional(), sizeDm: z.number().int().optional() })).length(66),
  /** Animal Sizes and Weaponry, 1 bis 20: ohne Gewicht „(+6)“. */
  sizeRows: z
    .array(z.object({ roll: z.number().int().min(1).max(20), weight: z.number().int().min(1).optional(), hits: z.tuple([DiceExprSchema, DiceExprSchema]), wounds: z.string().min(1), weapons: z.string().min(1), armor: z.string().min(1) }))
    .length(20),
  /** Die Ereignisse (SR 49–50); `lifeless`: für Welten ohne Leben. `save`: „8+“ oder ein Attribut (würfelt man höchstens). */
  events: z
    .array(z.object({ id: z.string().min(1), name: z.string().min(1), group: z.string().min(1), text: z.string().min(1), lifeless: z.boolean(), save: z.string().regex(/^(\d+\+|STR|DEX|END)$/).optional(), damage: z.number().int().min(1).optional() }))
    .refine((events) => events.every((e) => (e.save === undefined) === (e.damage === undefined)), 'Ein Ereignis mit Rettungswurf hat Schaden und umgekehrt'),
});

/** Die Begegnungen und die Reactions-Tabelle (S. 21). */
export const EncountersSchema = z.object({
  types: z.array(EncounterTypeSchema).min(1),
  reactions: z.array(z.object({ roll: z.number().int().min(2).max(12), text: z.string().min(1) })).length(11),
  /** Die Geländearten mit ihrem DM auf die Entfernung (S. 5) und, wo es Tiere gibt, den DMs auf Tierart und Größe (S. 18). */
  terrains: z.array(TerrainSchema).min(1),
  /** `Landform.terrain`: je Geländeart der Oberflächenkarte das Gelände, mit dem die App vorbelegt (Hausregel, 2026-11-15b). */
  landformTerrains: z.record(z.string(), z.string().min(1)),
  /** Die Encounter Ranges (S. 5): 1 bis 12 und ihre Entfernung. */
  ranges: z.array(z.object({ roll: z.number().int().min(1).max(12), range: RangeSchema })).length(12),
  /** Die Range Bands (Book 1, S. 32; Charts S. 7): je Reichweite das erste und letzte Band. */
  bands: z
    .array(z.object({ range: RangeSchema, from: z.number().int().min(0).max(20), to: z.number().int().min(0).max(20) }))
    .refine((bands) => bands.length === ranges.length && bands.every((b, i) => b.range === ranges[i] && b.from <= b.to), 'Die Range Bands stehen nicht je Reichweite in der Reihenfolge der Matrix'),
  /** Die beiden Patron-Listen der Patron Encounters Matrix: je 36 Zeilen, 11 bis 66. */
  patrons: z
    .array(PatronSchema)
    .refine((patrons) => [1, 2].every((list) => [1, 2, 3, 4, 5, 6].every((a) => [1, 2, 3, 4, 5, 6].every((b) => patrons.filter((p) => p.list === list && p.roll === a * 10 + b).length === 1))) && patrons.length === 72, 'Jede Patron-Liste hat genau eine Zeile je Wurf 11 bis 66'),
  animals: AnimalsSchema,
  /** Die Rumor List mit der Rumors Matrix: jeder Wurf 11 bis 66 führt auf genau ein Gerücht. */
  rumors: z
    .array(RumorSchema)
    .refine((rumors) => [1, 2, 3, 4, 5, 6].every((a) => [1, 2, 3, 4, 5, 6].every((b) => rumors.filter((r) => r.rolls.includes(a * 10 + b)).length === 1)), 'Jeder Wurf 11 bis 66 der Rumors Matrix führt auf genau ein Gerücht'),
});

/** Ein Sammelbegriff, aus dem man eine Fertigkeit wählt: Blade Combat, Gun Combat, Vehicle. */
export const CascadeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  options: z.array(z.string().min(1)).min(1),
});

/**
 * Ein Zugewinn: eine Zeile einer Tabelle oder was ein Rang bringt. Genau eins von Fertigkeit +1,
 * Wahl aus einer Kaskade, Attribut ± change, Gegenstand oder Geld; keins heißt: bringt nichts.
 */
export const GainSchema = z.object({
  id: z.string().min(1),
  skill: z.string().min(1).optional(),
  choose: z.string().min(1).optional(),
  /** Mit `choose`: bringt die Waffe, die die gewählte Fertigkeit nutzt, statt der Fertigkeit. */
  weapon: z.boolean().default(false),
  characteristic: CharacteristicSchema.optional(),
  change: z.number().int().optional(),
  item: z.string().min(1).optional(),
  credits: z.number().int().min(0).optional(),
  /** Der Schiffsentwurf des Ship-Vorteils (Scouts: Scout/Courier, Merchants: Free Trader). */
  ship: z.string().min(1).optional(),
  /** Mit `ship`: das Schiff ist schuldenfrei (Scouts; bei den Merchants nicht). */
  shipDebtFree: z.boolean().optional(),
});

export const TableSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** Nur mit mindestens diesem EDU. */
  minEdu: z.number().int().optional(),
  rows: z.array(GainSchema).min(6).max(7),
});

/**
 * Eine Bedingung eines Wurfs: `atLeast` gilt ab dem Wert, `atMost` bis zu ihm („Stand 7−“,
 * Supplement 4 S. 6); genau eine von beiden.
 */
export const ThrowDmSchema = z
  .object({ characteristic: CharacteristicSchema, atLeast: z.number().int().optional(), atMost: z.number().int().optional(), dm: z.number().int() })
  .refine((d) => (d.atLeast === undefined) !== (d.atMost === undefined), 'Eine Wurfbedingung hat entweder atLeast oder atMost');

/**
 * Ein 2W6-Wurf einer Laufbahn mit Zielwert und DMs; `dmPerTerm` zählt den **laufenden** Term
 * (der Belterer in Supplement 4 S. 6: erster Term +1, zweiter +2, siebente +7).
 */
export const ThrowSchema = z.object({
  target: z.number().int(),
  /** Der DM je laufendem Term, z. B. +1 im ersten, +2 im zweiten, +7 im siebenten Term. */
  dmPerTerm: z.number().int().min(1).optional(),
  dms: z.array(ThrowDmSchema).max(2),
});

/** Der Einstieg ohne Wurf: nur, wer das Attribut mindestens `atLeast` hat (der Adlige: Stand 10+). */
export const QualificationSchema = z.object({ characteristic: CharacteristicSchema, atLeast: z.number().int() });

/** Der höchste Stand eines Charakters (B1 S. 9: Werte der Spielfigur übersteigen nie 15). */
export const MAX_CHARACTERISTIC = 15;

export const RankSchema = z.object({
  level: z.number().int().min(1).max(6),
  title: z.string().min(1),
  /** Der Stand, ab dem dieser Rang gilt (2026-11-24d): nur der Adel nennt ihn, B (11) … F (15). */
  standing: z.number().int().min(1).max(MAX_CHARACTERISTIC).optional(),
  grants: GainSchema.optional(),
});

/** Eine Laufbahn mit ihren Würfen, Rängen und Tabellen (Charts S. 2–3). */
export const ServiceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** Die Zahl auf 1W6, mit der man bei der Einberufung hierher kommt; ohne sie wird weiterbeworben. */
  draft: z.number().int().min(1).max(6).optional(),
  reenlist: z.number().int(),
  /** Alter zu Beginn der Laufbahn; ohne 18 (Belterer und Barbar: 14, Supplement 4 S. 2). */
  startAge: z.number().int().min(10).max(18).optional(),
  /** false: ein Ruhestand gibt es nicht, gedient bis zum siebenten Term (Barbar, S. 9). */
  retirement: z.boolean().default(true),
  /** false: vor dem Ruhestand lässt nur die gelungene Weiterverpflichtung weg (Bürokrat, S. 8). */
  freeExit: z.boolean().default(true),
  /** false: keine natürliche Waffenkunde an Schusswaffen, DM −5 ohne Fertigkeit (S. 11). */
  naturalGunSkill: z.boolean().default(true),
  /** Der Einstieg ohne Wurf; eine Laufbahn mit ihr braucht trotzdem eine Musterung (der Adlige kommt später). */
  needs: QualificationSchema.optional(),
  skillsPerTerm: z.number().int().min(1).optional(),
  enlistment: ThrowSchema,
  survival: ThrowSchema,
  commission: ThrowSchema.optional(),
  /** Der Name des Rangwurfs in den Worten der Laufbahn; ohne ihn „Offizierspatent“ (Bürokrat: „Gehobener Dienst“, S. 8). */
  commissionTitle: z.string().min(1).optional(),
  promotion: ThrowSchema.optional(),
  ranks: z.array(RankSchema).max(6),
  onEnlistment: GainSchema.optional(),
  skills: z.array(TableSchema).length(4),
  benefits: TableSchema,
  cash: TableSchema,
});

/** Eine Zeile der Aging Table: ab diesem Term kann das Attribut `loss` verlieren, Rettung ab `target`. */
export const AgingSchema = z.object({
  id: z.string().min(1),
  fromTerm: z.number().int().min(1),
  characteristic: CharacteristicSchema,
  loss: z.number().int().min(1),
  target: z.number().int(),
});

const level = z.number().int().min(0);
const characteristicValue = z.number().int().min(0).max(MAX_CHARACTERISTIC);

export const UppSchema = z.object({
  str: characteristicValue,
  dex: characteristicValue,
  end: characteristicValue,
  int: characteristicValue,
  edu: characteristicValue,
  soc: characteristicValue,
});

/** Ein Beispielcharakter, mit dem eine neue Kampagne beginnt. */
export const ExampleCharacterSchema = z.object({
  name: z.string().min(1),
  background: z.string(),
  upp: UppSchema,
  skills: z.array(z.object({ of: z.string().min(1), level })),
  /** Was er aus der Liste der Gegenstände besitzt. */
  possessions: z.array(z.object({ of: z.string().min(1), count: z.number().int().min(1) })).default([]),
  /** Die Primärwaffe: die Waffe eines Gegenstands aus seinem Besitz. */
  primary: z.string().min(1).optional(),
  /** Die getragene Rüstung: ein Gegenstand mit Rüstungsklasse aus seinem Besitz. */
  wears: z.string().min(1).optional(),
  equipment: z.string(),
  credits: z.number().int(),
  note: z.string(),
});

function uniqueIds(ids: readonly string[], what: string, ctx: z.RefinementCtx): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) ctx.addIssue({ code: 'custom', message: `${what} ${id} kommt doppelt vor` });
    seen.add(id);
  }
}

/**
 * Die feste Startwelt der Demo-Kampagne, ein fertiges Hexfeld. Hier nur die Form; ob die Werte nach
 * den Regeln der Weltenerschaffung zusammenpassen, prüft das Model.
 */
export const DemoWorldSchema = z.object({
  column: z.number().int(),
  row: z.number().int(),
  empty: z.literal(false),
  name: z.string().min(1),
  navalBase: z.boolean(),
  scoutBase: z.boolean(),
  gasGiant: z.boolean(),
  uwp: z.object({
    starport: z.number().int(),
    size: z.number().int(),
    atmosphere: z.number().int(),
    hydrographics: z.number().int(),
    population: z.number().int(),
    government: z.number().int(),
    law: z.number().int(),
    tech: z.number().int(),
  }),
  temperature: TemperatureIdSchema,
  surface: z.object({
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
  }),
  note: z.string().min(1),
});

export const ReferenceDataSchema = z
  .object({
    odds: z.array(OddsSchema).min(1),
    /** Der Ereignisfokus, lückenlos von 1 bis 100. */
    eventFocus: z
      .array(EventFocusSchema)
      .min(1)
      .refine((rows) => rows[0]!.from === 1 && rows.at(-1)!.to === 100 && rows.every((r, i) => r.from <= r.to && (i === 0 || r.from === rows[i - 1]!.to + 1)), 'Der Ereignisfokus deckt 1–100 nicht lückenlos ab'),
    houseRules: HouseRulesSchema,
    skills: z.array(SkillSchema).min(1),
    sections: z.array(SectionSchema).min(1),
    examples: z.array(ExampleCharacterSchema),
    /** Die Startwelt der Demo-Kampagne. */
    demoWorld: DemoWorldSchema,
    items: z.array(ItemSchema).min(1),
    weapons: z.array(WeaponSchema).min(1),
    vehicles: z.array(VehicleSchema).min(1),
    /** Die Standardentwürfe der Werft (SR 35–37). */
    ships: z.array(ShipDesignSchema).min(1),
    /** Die Turmarten und Schiffswaffen (SE 10, 2026-11-21g). */
    turretTypes: z.array(TurretTypeSchema).min(1),
    starshipEncounters: StarshipEncountersSchema,
    /** Drive Potential (SE 10, 2026-11-22d). */
    drivePotential: z.array(DrivePotentialSchema).min(1),
    shipWeapons: z.array(ShipWeaponSchema).min(1),
    /** Die Rechnermodelle (SE 10). */
    computers: z.array(ComputerModelSchema).min(1),
    /** Die Software List (SE 13). */
    software: z.array(SoftwareSchema).min(1),
    encounters: EncountersSchema,
    services: z.array(ServiceSchema).min(1),
    cascades: z.array(CascadeSchema),
    aging: z.array(AgingSchema),
    /** Die Tabellen der Weltenerschaffung. */
    worlds: WorldTablesSchema,
    /** Die Tabellen der Systemerschaffung (Book 6). */
    stars: StarTablesSchema,
    /** Die Tabellen des Handels (SE 9, SE 22; 2026-11-27). */
    trade: TradeTablesSchema,
    /** Talente und Tätigkeiten der Psionik (SE 24; 2026-12-10b). */
    psionics: PsionicsTablesSchema,
  })
  .superRefine((data, ctx) => {
    const slots = data.sections.flatMap((s) => s.slots);
    uniqueIds(data.odds.map((o) => o.id), 'Stufe', ctx);
    uniqueIds(data.skills.map((s) => s.id), 'Fertigkeit', ctx);
    uniqueIds(data.skills.map((s) => s.short), 'Kürzel', ctx);
    uniqueIds(data.sections.map((s) => s.id), 'Bereich', ctx);
    uniqueIds(slots.map((s) => s.id), 'Feld', ctx);
    uniqueIds(slots.flatMap((s) => s.columns.flatMap((c) => c.entries.map((e) => e.id))), 'Eintrag', ctx);
    if (slots.every((slot) => slot.columns.some((c) => c.entries.every((e) => e.retired)))) {
      ctx.addIssue({ code: 'custom', message: 'Kein Feld ist sichtbar: Jedes hat eine Spalte nur mit ausgeblendeten Einträgen' });
    }
    uniqueIds(data.vehicles.map((v) => v.id), 'Fahrzeug', ctx);
    for (const landform of landformIds) {
      const terrain = data.encounters.landformTerrains[landform];
      if (terrain === undefined || !data.encounters.terrains.some((t) => t.id === terrain)) ctx.addIssue({ code: 'custom', message: `Die Geländeart ${landform} hat kein Gelände der Begegnungen` });
    }
    if (Object.keys(data.encounters.landformTerrains).some((k) => !(landformIds as readonly string[]).includes(k))) ctx.addIssue({ code: 'custom', message: 'Eine Zuordnung nennt eine Geländeart, die es nicht gibt' });
    uniqueIds(data.vehicles.flatMap((v) => (v.item === undefined ? [] : [v.item])), 'Gegenstand eines Fahrzeugs', ctx);
    for (const v of data.vehicles) {
      if (v.item !== undefined && data.items.find((i) => i.id === v.item)?.kind !== 'vehicle') ctx.addIssue({ code: 'custom', message: `Das Fahrzeug ${v.id}: ${v.item} ist kein Fahrzeug unter den Gegenständen` });
      if ((v.flight === undefined && v.craft === undefined) !== (v.landsOn.length === 0 && v.landsAt.length === 0)) ctx.addIssue({ code: 'custom', message: `Das Fahrzeug ${v.id}: genau Fluggeräte haben Landepunkte` });
      if (v.craft !== undefined && (v.orbit !== true || data.ships.find((s) => s.id === v.craft)?.kind !== 'smallCraft')) ctx.addIssue({ code: 'custom', message: `Das Fahrzeug ${v.id}: fliegt wie ein Small Craft, das es nicht gibt, oder nicht in den Orbit` });
    }
    if (data.vehicles.filter((v) => v.item === undefined && v.fare === undefined).length !== 1) ctx.addIssue({ code: 'custom', message: 'Genau ein Fahrzeug ohne Gegenstand und Fahrpreis: zu Fuß' });
    for (const v of data.vehicles) {
      if (v.fare !== undefined && (v.item !== undefined || v.tl === undefined)) ctx.addIssue({ code: 'custom', message: `Das Fahrzeug ${v.id}: Linienverkehr hat keinen Gegenstand, aber einen TL` });
      if (v.fare === undefined && v.tl !== undefined) ctx.addIssue({ code: 'custom', message: `Das Fahrzeug ${v.id}: nur Linienverkehr hat einen eigenen TL` });
    }
    const skillIds = new Set(data.skills.map((s) => s.id));
    checkCareerData(data, skillIds, ctx);
    uniqueIds(data.ships.map((s) => s.id), 'Schiffsentwurf', ctx);
    uniqueIds(data.ships.map((s) => s.code), 'Schiffscode', ctx);
    uniqueIds(data.computers.map((c) => c.id), 'Rechnermodell', ctx);
    uniqueIds(data.software.map((s) => s.id), 'Programm', ctx);
    for (const design of data.ships) {
      if (design.computer !== undefined && !data.computers.some((c) => c.id === design.computer)) ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id}: Rechnermodell ${design.computer} gibt es nicht` });
      const small = design.kind === 'smallCraft';
      if (small ? design.hull >= 100 || design.jump !== 0 : design.hull < 100 || design.jump < 1 || design.computer === undefined || design.months === undefined) ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id} passt nicht zu seiner Art (Small Craft unter 100 t ohne Sprung; Schiffe mit Sprung, Rechner und Bauzeit)` });
      if (!small && (!Number.isInteger(design.fuel) || !Number.isInteger(design.cargo))) ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id}: Tank und Laderaum eines Schiffs sind ganze Tonnen` });
      for (const c of design.craft) {
        if (small) ctx.addIssue({ code: 'custom', message: `Das Small Craft ${design.id} trägt keine Beiboote` });
        if (data.ships.find((d) => d.id === c)?.kind !== 'smallCraft') ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id}: Beiboot ${c} ist kein Small Craft` });
      }
      if (design.turrets.length > (small ? 1 : design.hardpoints)) ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id} hat mehr Turrets als Hardpoints (Small Craft: eine Bewaffnung)` });
      if (small !== (design.lasers !== undefined)) ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id}: genau Small Craft haben eine Zahl erlaubter Laser` });
      const lasers = design.turrets.flatMap((t) => t.weapons).filter((w) => w.endsWith('laser')).length;
      if (small && lasers > (design.lasers ?? 0)) ctx.addIssue({ code: 'custom', message: `Das Small Craft ${design.id} hat mehr Laser, als es tragen darf` });
      for (const turret of design.turrets) {
        const type = data.turretTypes.find((t) => t.id === turret.type);
        if (!type) ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id}: Turmart ${turret.type} gibt es nicht` });
        else if (type.smallCraft !== small) ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id}: ${type.name} passt nicht zu seiner Art` });
        else if (turret.weapons.length > type.slots) ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id}: zu viele Waffen im ${type.name}` });
        for (const w of turret.weapons) if (!data.shipWeapons.some((x) => x.id === w)) ctx.addIssue({ code: 'custom', message: `Der Schiffsentwurf ${design.id}: Schiffswaffe ${w} gibt es nicht` });
      }
    }
    for (const patron of data.encounters.patrons) {
      const label = `${patron.name} (Patron-Liste ${patron.list}, ${patron.roll})`;
      if (patron.rumor !== (patron.career === undefined)) ctx.addIssue({ code: 'custom', message: `${label}: Ein Patron hat eine Laufbahn, ein Gerücht keine` });
      if (patron.career !== undefined && !data.services.some((s) => s.id === patron.career)) ctx.addIssue({ code: 'custom', message: `Unbekannte Laufbahn ${patron.career} bei ${label}` });
      const same = data.encounters.patrons.find((p) => p.name === patron.name);
      if (same && same.career !== patron.career) ctx.addIssue({ code: 'custom', message: `${label} hat eine andere Laufbahn als derselbe Beruf an anderer Stelle` });
    }
    for (const example of data.examples) {
      uniqueIds(example.skills.map((s) => s.of), `Fertigkeit bei ${example.name}:`, ctx);
      for (const s of example.skills) {
        if (!skillIds.has(s.of)) ctx.addIssue({ code: 'custom', message: `Unbekannte Fertigkeit ${s.of} bei ${example.name}` });
      }
      uniqueIds(example.possessions.map((p) => p.of), `Gegenstand bei ${example.name}:`, ctx);
      for (const p of example.possessions) {
        if (!data.items.some((i) => i.id === p.of)) ctx.addIssue({ code: 'custom', message: `Unbekannter Gegenstand ${p.of} bei ${example.name}` });
      }
      if (example.primary !== undefined && !example.possessions.some((p) => data.items.find((i) => i.id === p.of)?.weapon === example.primary)) {
        ctx.addIssue({ code: 'custom', message: `Die Primärwaffe ${example.primary} von ${example.name} ist nicht in seinem Besitz` });
      }
      if (example.wears !== undefined && (!example.possessions.some((p) => p.of === example.wears) || data.items.find((i) => i.id === example.wears)?.armor === undefined)) {
        ctx.addIssue({ code: 'custom', message: `Die Rüstung ${example.wears} von ${example.name} ist keine Rüstung in seinem Besitz` });
      }
    }
  });

interface CareerData {
  readonly items: readonly z.infer<typeof ItemSchema>[];
  readonly weapons: readonly z.infer<typeof WeaponSchema>[];
  readonly services: readonly z.infer<typeof ServiceSchema>[];
  readonly cascades: readonly z.infer<typeof CascadeSchema>[];
  readonly aging: readonly z.infer<typeof AgingSchema>[];
  readonly ships: readonly z.infer<typeof ShipDesignSchema>[];
}

/** Verweise der Gegenstände und Laufbahnen; jede Zeile bringt höchstens eins. */
function checkCareerData(data: CareerData, skillIds: ReadonlySet<string>, ctx: z.RefinementCtx): void {
  const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
  const services = data.services;
  const tables = services.flatMap((s) => [...s.skills, s.benefits, s.cash]);
  const gains = [
    ...tables.flatMap((t) => t.rows),
    ...services.flatMap((s) => [...(s.onEnlistment ? [s.onEnlistment] : []), ...s.ranks.flatMap((r) => (r.grants ? [r.grants] : []))]),
  ];
  uniqueIds(data.items.map((i) => i.id), 'Gegenstand', ctx);
  uniqueIds(services.map((s) => s.id), 'Laufbahn', ctx);
  uniqueIds(services.flatMap((s) => (s.draft === undefined ? [] : [String(s.draft)])), 'Einberufungszahl', ctx);
  uniqueIds(tables.map((t) => t.id), 'Tabelle', ctx);
  uniqueIds(gains.map((g) => g.id), 'Zugewinn', ctx);
  uniqueIds(data.cascades.map((c) => c.id), 'Kaskade', ctx);
  uniqueIds(data.aging.map((a) => a.id), 'Altern', ctx);
  const items = new Map(data.items.map((i) => [i.id, i]));
  const cascades = new Map(data.cascades.map((c) => [c.id, c]));
  uniqueIds(
    data.weapons.map((w) => w.id),
    'Waffe',
    ctx,
  );
  const weapons = new Map(data.weapons.map((w) => [w.id, w]));
  for (const weapon of data.weapons) {
    if (!skillIds.has(weapon.uses)) issue(`Unbekannte Fertigkeit ${weapon.uses} bei der Waffe ${weapon.id}`);
    if (weapon.required >= weapon.advantageous) issue(`Die Waffe ${weapon.id}: das nötige Attribut liegt nicht unter dem vorteilhaften`);
    if ((weapon.rounds === undefined) !== (weapon.ammo === undefined)) issue(`Die Waffe ${weapon.id}: Magazin und Schuss nur zusammen`);
    // Ein Magazin hat nur, was Schuss ist; die Bogenwaffen aus Supplement 4 (B4 S. 16) sind
    // Schusswaffen ohne Magazin (2026-11-24c).
    if (weapon.rounds !== undefined && weapon.attack !== 'shot') issue(`Die Waffe ${weapon.id}: ein Magazin hat nur, was Schuss ist`);
    if (weapon.ammo !== undefined && data.items.find((i) => i.id === weapon.ammo)?.kind !== 'ammunition') issue(`Die Waffe ${weapon.id}: ihr Magazin ${weapon.ammo} ist keine Munition`);
    if (weapon.burst !== undefined && (weapon.rounds === undefined || weapon.burst > weapon.rounds)) issue(`Die Waffe ${weapon.id}: ein Feuerstoß braucht ein Magazin, das ihn fasst`);
    if (weapon.single !== undefined) {
      const single = weapons.get(weapon.single);
      if (weapon.burst === undefined) issue(`Die Waffe ${weapon.id}: einen Einzelschuss mit anderer Zeile gibt es nur neben dem Feuerstoß`);
      if (!single || single.attack !== 'shot' || single.single !== undefined || single.burst !== undefined) issue(`Die Waffe ${weapon.id}: Einzelschuss mit ${weapon.single}, das ist keine einfache Schusswaffe`);
    }
  }
  for (const item of data.items) {
    if ((item.kind === 'weapon') !== (item.weapon !== undefined)) issue(`Der Gegenstand ${item.id}: genau die Waffen haben Kampfwerte`);
    if (item.weapon !== undefined && !weapons.has(item.weapon)) issue(`Unbekannte Waffe ${item.weapon} bei ${item.id}`);
  }
  uniqueIds(
    data.items.flatMap((i) => (i.weapon === undefined ? [] : [i.weapon])),
    'Waffe eines Gegenstands:',
    ctx,
  );
  if (!weapons.has('hands')) issue('Die Hände fehlen unter den Waffen');
  for (const item of data.items) if (item.kind === 'armor' && item.armor === undefined) issue(`Die Rüstung ${item.id} hat keine Rüstungsklasse`);
  if (data.items.some((i) => i.weapon === 'hands')) issue('Die Hände gehören zu keinem Gegenstand');
  for (const cascade of data.cascades) {
    for (const option of cascade.options) if (!skillIds.has(option)) issue(`Unbekannte Fertigkeit ${option} in ${cascade.id}`);
  }
  for (const gain of gains) {
    const effects = [gain.skill, gain.choose, gain.characteristic, gain.item, gain.credits, gain.ship].filter((e) => e !== undefined).length;
    if (effects > 1) issue(`Der Zugewinn ${gain.id} bringt mehr als eins`);
    if ((gain.characteristic === undefined) !== (gain.change === undefined)) issue(`Der Zugewinn ${gain.id} braucht Attribut und Änderung zusammen`);
    if (gain.skill !== undefined && !skillIds.has(gain.skill)) issue(`Unbekannte Fertigkeit ${gain.skill} in ${gain.id}`);
    if (gain.item !== undefined && !items.has(gain.item)) issue(`Unbekannter Gegenstand ${gain.item} in ${gain.id}`);
    if (gain.ship !== undefined && !data.ships.some((s) => s.id === gain.ship)) issue(`Unbekannter Schiffsentwurf ${gain.ship} in ${gain.id}`);
    if (gain.shipDebtFree !== undefined && gain.ship === undefined) issue(`Der Zugewinn ${gain.id} ist schuldenfrei ohne Schiff`);
    if (gain.weapon && gain.choose === undefined) issue(`Der Zugewinn ${gain.id} ist eine Waffe ohne Kaskade`);
    if (gain.choose === undefined) continue;
    const cascade = cascades.get(gain.choose);
    if (!cascade) {
      issue(`Unbekannte Kaskade ${gain.choose} in ${gain.id}`);
      continue;
    }
    if (!gain.weapon) continue;
    for (const option of cascade.options) {
      const found = data.items.filter((i) => i.weapon !== undefined && weapons.get(i.weapon)?.uses === option);
      if (found.length !== 1) issue(`Für ${option} aus ${cascade.id} gibt es nicht genau eine Waffe`);
    }
  }
  for (const service of services) {
    for (const table of service.skills) if (table.rows.length !== 6) issue(`${table.id} hat nicht 6 Zeilen`);
    for (const table of [service.benefits, service.cash]) if (table.rows.length !== 7) issue(`${table.id} hat nicht 7 Zeilen`);
    // Eine leere Zeile gibt es auch auf der Geldtabelle: die Tabellen in Supplement 4 haben „—“.
    // Die Rangstufen einer Laufbahn steigen, müssen aber nicht durchlaufen (der Barbar kennt nur 2 und 5, 2026-11-24c).
    if (service.ranks.some((r) => r.level < 1 || r.level > 6)) issue(`Die Ränge von ${service.id} stehen nicht auf Stufe 1 bis 6`);
    if (service.ranks.some((r, i) => i > 0 && r.level <= service.ranks[i - 1]!.level)) issue(`Die Ränge von ${service.id} steigen nicht`);
    // Standesränge (2026-11-24d) nennt eine Laufbahn für alle ihre Ränge oder für keinen; sie steigen mit den Stufen.
    const standings = service.ranks.filter((r) => r.standing !== undefined);
    if (standings.length > 0 && standings.length !== service.ranks.length) issue(`${service.id}: Standesränge nur für alle Ränge oder für keinen`);
    if (standings.some((r, i) => i > 0 && r.standing! <= standings[i - 1]!.standing!)) issue(`Die Standesränge von ${service.id} steigen nicht`);
    if ((service.commission === undefined) !== (service.ranks.length === 0)) issue(`${service.id}: Patent nur mit Rängen`);
    if ((service.commission === undefined) !== (service.promotion === undefined)) issue(`${service.id}: Patent und Beförderung nur zusammen`);
  }
}

export type Odds = z.infer<typeof OddsSchema>;
export type EventFocus = z.infer<typeof EventFocusSchema>;
export type HouseRules = z.infer<typeof HouseRulesSchema>;
export type Skill = z.infer<typeof SkillSchema>;
export type Entry = z.infer<typeof EntrySchema>;
export type Column = z.infer<typeof ColumnSchema>;
export type Slot = z.infer<typeof SlotSchema>;
export type SectionKind = z.infer<typeof SectionKindSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type ExampleCharacter = z.infer<typeof ExampleCharacterSchema>;
export type Characteristic = z.infer<typeof CharacteristicSchema>;
export type ItemKind = z.infer<typeof ItemKindSchema>;
export type Item = z.infer<typeof ItemSchema>;
export type Vehicle = z.infer<typeof VehicleSchema>;
export type VehicleSpeed = z.infer<typeof VehicleSpeedSchema>;
export type ShipDesign = z.infer<typeof ShipDesignSchema>;
export type DrivePotential = z.infer<typeof DrivePotentialSchema>;
export type ComputerModel = z.infer<typeof ComputerModelSchema>;
export type TurretType = z.infer<typeof TurretTypeSchema>;
export type ShipWeapon = z.infer<typeof ShipWeaponSchema>;
export type Software = z.infer<typeof SoftwareSchema>;
export type SoftwareKind = z.infer<typeof SoftwareKindSchema>;
export type Way = z.infer<typeof WaySchema>;
export type ArmorClass = z.infer<typeof ArmorClassSchema>;
export type Range = z.infer<typeof RangeSchema>;
export type AttackKind = z.infer<typeof AttackKindSchema>;
export type Weapon = z.infer<typeof WeaponSchema>;
export type EncounterType = z.infer<typeof EncounterTypeSchema>;
export type Patron = z.infer<typeof PatronSchema>;
export type Rumor = z.infer<typeof RumorSchema>;
export type Terrain = z.infer<typeof TerrainSchema>;
export type Animals = z.infer<typeof AnimalsSchema>;
export type AnimalType = Animals['types'][number];
export type AnimalEvent = Animals['events'][number];
export type AnimalCategory = (typeof animalCategories)[number];
export type AnimalTrait = (typeof animalTraits)[number];
export type AnimalSpecial = (typeof animalSpecials)[number];
export type TraitColumn = (typeof traitColumns)[number];
export type ArmorDm = z.infer<typeof ArmorDmSchema>;
export type RangeDm = z.infer<typeof RangeDmSchema>;
export type Cascade = z.infer<typeof CascadeSchema>;
export type Gain = z.infer<typeof GainSchema>;
export type Table = z.infer<typeof TableSchema>;
export type Throw = z.infer<typeof ThrowSchema>;
export type Rank = z.infer<typeof RankSchema>;
export type Service = z.infer<typeof ServiceSchema>;
export type Aging = z.infer<typeof AgingSchema>;
export type ReferenceData = z.infer<typeof ReferenceDataSchema>;
