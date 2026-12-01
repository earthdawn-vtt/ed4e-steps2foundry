/**
 * @import * from "../_types.mjs";
 */

export const MODULE_ID = "ed4e-steps2foundry";

/**
 * @typedef { string } PlaceholderSentinel
 * A sentinel value representing a non-existent property value.
 */
export const PLACEHOLDER_SENTINELS = Object.freeze( [
  "",
  "-",
  "&nbsp;",
  "Empty",
  "NotSelected",
] );

/**
 * @typedef { string } AttributeAbbreviation
 * An abbreviation for an attribute.
 */
export const ATTRIBUTE_ABBREVIATION = Object.freeze( [
  "dex",
  "str",
  "tou",
  "per",
  "wil",
  "cha",
] );

/**
 * @typedef { string } QuestorDevotionTier
 * A tier of a questor devotion.
 */
export const QUESTOR_DEVOTION_TIER = Object.freeze( [
  "follower",
  "adherent",
  "exemplar",
] );

// region ed4e System

export const ED4E_SYSTEM_TYPES = Object.freeze( {
  Actor: Object.freeze( {
    character: "character",
    pc:        "character",
  } ),
  Item: Object.freeze( {
    armor:         "armor",
    discipline:    "discipline",
    equipment:     "equipment",
    knackAbility:  "knackAbility",
    knackKarma:    "knackKarma",
    knackManeuver: "knackManeuver",
    path:          "path",
    shield:        "shield",
    skill:         "skill",
    spell:         "spell",
    spellKnack:    "spellKnack",
    talent:        "talent",
    weapon:        "weapon",
  } ),
} );

export const ED4E_SKILL_TYPES = Object.freeze( {
  artisan:   "artisan",
  general:   "general",
  knowledge: "knowledge",
} );

export const ED4E_SPELLCASTING_TYPES = Object.freeze( {
  elementalism: "elementalism",
  illusionism:  "illusionism",
  nethermancy:  "nethermancy",
  shamanism:    "shamanism",
  wizardry:     "wizardry",
} );

// endregion

// region Second Step

// region Second Step Sources

/**
 * The official sources of the Second Step character sheets.
 * @type {string[]}
 */
const SECOND_STEP_EXPORT_SOURCES_OFFICIAL = Object.freeze( [
  "ElvenNations",
  "Travar",
  "Questors",
  "MysticPaths",
  "Iopos",
  "LegendsOfBarsaive",
  "Vasgothia",
  "GrandBazaar",
  "MagicDeeperSecrets",
] );

/**
 * The unofficial sources of the Second Step character sheets.
 * @type {string[]}
 */
const SECOND_STEP_EXPORT_SOURCES_UNOFFICIAL = Object.freeze( [
  "DaughteroftheForest",
  "Infected",
  "MistsofBetrayal",
  "ED2",
  "Sebastian",
  "LarsGottlieb",
  "InsaniacsItemImports",
  "ChristopherWoldridge",
  "BTL",
  "SkunkD",
  "JoelFowler",
  "CoryGilman",
  "StephenAtkins",
  "Ranson",
  "MatthewHoltz",
  "TheKerrins",
  "Westmarches",
  "Manu",
  "dariko74",
  "Zirnike",
  "Fable",
] );

/**
 * The available sources of the Second Step character sheets.
 * @type {Readonly<{all: string[], official: string[], unofficial: string[]}>}
 */
export const SECOND_STEP_EXPORT_SOURCES = Object.freeze( {
  all: [
    ...SECOND_STEP_EXPORT_SOURCES_OFFICIAL,
    ...SECOND_STEP_EXPORT_SOURCES_UNOFFICIAL,
  ],
  official:   SECOND_STEP_EXPORT_SOURCES_OFFICIAL,
  unofficial: SECOND_STEP_EXPORT_SOURCES_UNOFFICIAL,
} );

/**
 * @typedef { string } SecondStepExportSourceTag
 * An option tag describing the available sources for entities in the character sheet.
 */
export const SECOND_STEP_EXPORT_SOURCE_TAG = Object.freeze( [
  "All",
  "Unofficial",
  "Official",
  ...SECOND_STEP_EXPORT_SOURCES.all,
] );

/**
 * @typedef { string } SecondStepIdPrefix
 * A prefix for Second Step entity IDs. All official content IDs start with eiter "ED4" or have no suffix, since
 * they are considered 'core'.
 */
export const SECOND_STEP_ID_PREFIX = Object.freeze( [
  "ED4",
  ...SECOND_STEP_EXPORT_SOURCES_UNOFFICIAL,
] );

// endregion

// region Second Step Types

/**
 * The types of equipments in a Second Step Export, normalized to parsed types.
 * @type {Readonly<Record<string, NormalizedEquipmentType>>}
 */
export const NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES = Object.freeze( {
  accommodation:    "accomodation",
  adventuring:      "adventuring",
  armor:            "armor",
  bloodCharm:       "bloodCharm",
  bloodInk:         "bloodInk",
  clothing:         "clothing",
  healingAidPotion: "healingAidPotion",
  healingAid:       "healingAid",
  magic:            "magic",
  meleeWeapon:      "meleeWeapon",
  missileWeapon:    "missileWeapon",
  missile:          "missile",
  mount:            "mount",
  provender:        "provender",
  runeTattoo:       "runeTattoo",
  shield:           "shield",
  threadItem:       "threadItem",
  thrown:           "thrown",
  tradeServices:    "tradeServices",
  transport:        "transport",
  valuable:         "valuable",
} );

/**
 * The types of skills in a Second Step Export, normalized to parsed types.
 * @type {Readonly<Record<string, NormalizedSkillCategory>>}
 */
export const NORMALIZED_SECOND_STEP_SKILL_CATEGORIES = Object.freeze( {
  artisan:      "artisan",
  general:      "general",
  knowledge:    "knowledge",
} );

/**
 * The fields that can be filled out in the Second Step sheet at the top, describing the character.
 * Except "Description".
 * @type {Readonly<Record<string,string>>}
 */
export const NORMALIZED_SECOND_STEP_BASICS_DESCRIPTOR_FIELDS = Object.freeze( {
  gender:  "gender",
  age:     "age",
  height:  "height",
  weight:  "weight",
  hair:    "hair",
  eyes:    "eyes",
  skin:    "skin",
  player:  "player",
  passion: "passion",
  traits:  "traits",
} );

// endregion

// region Second Step IDs

/**
 * The IDs of coinage in Second Step.
 * @type {Readonly<{copper: string, gold: string, silver: string}>}
 */
export const SECOND_STEP_COINAGE_IDS = Object.freeze( {
  copper: "copper",
  gold:   "gold",
  silver: "silver",
} );

/** The part of a thread weaving talent ID that comes before the name of the casting discipline. */
export const THREAD_WEAVING_TALENT_ID = "ThreadWeaving";

/** The casting disciplines that have their own thread weaving talent and that knacks are named after. */
export const THREAD_WEAVING_DISCIPLINES = Object.freeze(
  [ "Elementalism", "Illusionism", "Nethermancy", "Shamanism", "Wizardry" ],
);

// endregion

// endregion

/**
 * The canonical order of the item entry kinds, for example in reports.
 * @type {readonly ItemEntryKind[]}
 */
export const ITEM_ENTRY_KIND_ORDER = Object.freeze( [
  "namegiver",
  "discipline",
  "path",
  "questor",
  "questorDevotion",
  "talent",
  "knack",
  "skill",
  "spell",
  "equipment",
] );

// region Mappings

/**
 * Mapping of Second Step thread targets to EAE actor change keys.
 * @satisfies {Readonly<Record<string, string | null>>}
 */
export const SECOND_STEP_THREAD_TO_EAE_TARGET = Object.freeze( {
  "empty": null,
  "phdef": "system.characteristics.defenses.physical.value",
  "mydef": "system.characteristics.defenses.mystical.value",
  "sodef": "system.characteristics.defenses.social.value",
  "wndth": "system.characteristics.health.woundThreshold",
  "myarm": "system.characteristics.armor.mystical.value",
  "dur":   "system.durabilityBonus",
} );

/**
 * Maps a SecondStep matrix ID (without edition prefix) to the matrix type in ed4e. Matrix IDs without an entry
 * leave the matrix type to the system default. Keys of `CONFIG.ED4E.matrixTypes` are `standard`, `enhanced`,
 * `armored` and `shared`.
 * @satisfies {Readonly<Record<string, string>>}
 */
export const MATRIX_TYPE_FROM_SECOND_STEP_MATRIX_ID = Object.freeze( {
  StandardMatrix: "standard",
  EnhancedMatrix: "enhanced",
  ArmoredMatrix:  "armored",
  SharedMatrix:   "shared",
} );

/**
 * Maps a SecondStep attribute buildpoint/increase cost to the resulting attribute modifier.
 * Mirrors ed4e's `legend.mjs` `attributePointsCost` array (cost-by-modifier), inverted to
 * modifier-by-cost since that is the direction SecondStep's `Buildpoints`/`Increases` fields go.
 * @satisfies {Readonly<Record<string, number>>}
 */
export const ATTRIBUTE_MODIFIER_FROM_COST = Object.freeze( {
  "-2": -2,
  "-1": -1,
  "0":  0,
  "1":  1,
  "2":  2,
  "3":  3,
  "5":  4,
  "7":  5,
  "9":  6,
  "12": 7,
  "15": 8,
} );

/**
 * All values in {@link SECOND_STEP_THREAD_TO_EAE_TARGET}.
 * @typedef { typeof SECOND_STEP_THREAD_TO_EAE_TARGET[keyof typeof SECOND_STEP_THREAD_TO_EAE_TARGET] } MappedSecondStepThreadTarget
 */

/**
 * Maps a normalized SecondStep talent type to ed4e's `talentCategory` enum:
 * - `pathTalent`/`pathGrantedTalent` → `"other"` (no dedicated group for path-related talents)
 * - `effectRaisable` → `"other"` (no dedicated group for talents from Active Effects)
 * @satisfies {Readonly<Record<string, string>>}
 */
export const TALENT_CATEGORY_FROM_SECOND_STEP_TYPE = Object.freeze( {
  discipline:        "discipline",
  optional:          "optional",
  free:              "free",
  pathTalent:        "other",
  pathGrantedTalent: "other",
  effectRaisable:    "other",
} );

/**
 * Maps a normalized SecondStep equipment type to an item system type in ed4e.
 * @satisfies {Readonly<Record<string, ED4E_SYSTEM_TYPES>>}
 */
export const EQUIPMENT_TYPE_FROM_SECOND_STEP_TYPE = Object.freeze( {
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.accommodation ]:    ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.adventuring ]:      ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.armor ]:            ED4E_SYSTEM_TYPES.Item.armor,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.bloodCharm ]:       ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.bloodInk ]:         ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.clothing ]:         ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.healingAidPotion ]: ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.healingAid ]:       ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.magic ]:            ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.meleeWeapon ]:      ED4E_SYSTEM_TYPES.Item.weapon,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.missileWeapon ]:    ED4E_SYSTEM_TYPES.Item.weapon,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.missile ]:          ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.mount ]:            ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.provender ]:        ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.runeTattoo ]:       ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.shield ]:           ED4E_SYSTEM_TYPES.Item.shield,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.threadItem ]:       ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.thrown ]:           ED4E_SYSTEM_TYPES.Item.weapon,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.tradeServices ]:    ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.transport ]:        ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.valuable ]:         ED4E_SYSTEM_TYPES.Item.equipment,
} );

/**
 * The ed4e item status for equipped items.
 * @type {string}
 */
const ED4E_ITEM_STATUS_EQUIPPED = "equipped";

/**
 * Maps a SecondStep item that is `inUse` to the `ed4e` `itemStatus`.
 * Weapons are left out since they use their own mapping because of their `wieldingType`.
 * @satisfies {Readonly<Record<ED4E_SYSTEM_TYPES, ED4E_ITEM_STATUS_EQUIPPED>>}
 */
export const IN_USE_ITEM_STATUS_BY_ITEM_TYPE = Object.freeze( {
  [ ED4E_SYSTEM_TYPES.Item.armor ]:     ED4E_ITEM_STATUS_EQUIPPED,
  [ ED4E_SYSTEM_TYPES.Item.equipment ]: ED4E_ITEM_STATUS_EQUIPPED,
  [ ED4E_SYSTEM_TYPES.Item.shield ]:    ED4E_ITEM_STATUS_EQUIPPED,
} );

/**
 * Maps a normalized SecondStep skill category to the skill type in ed4e.
 * @satisfies {Readonly<Record<string, string>>}
 */
export const SKILL_TYPE_FROM_SECOND_STEP_CATEGORY = Object.freeze( {
  [ NORMALIZED_SECOND_STEP_SKILL_CATEGORIES.artisan ]:   ED4E_SKILL_TYPES.artisan,
  [ NORMALIZED_SECOND_STEP_SKILL_CATEGORIES.general ]:   ED4E_SKILL_TYPES.general,
  [ NORMALIZED_SECOND_STEP_SKILL_CATEGORIES.knowledge ]: ED4E_SKILL_TYPES.knowledge,
} );

/**
 * Maps a single letter to the spellcasting type in ed4e. Only the core types are supported:
 * - (e)lementalism
 * - (i)llusionism
 * - (n)ethermancy
 * - (s)hamanism
 * - (w)izardry
 * @type {Readonly<{e: string, i: string, n: string, s: string, w: string}>}
 */
export const SPELLCASTING_TYPE_FROM_SPELL_LETTER = Object.freeze( {
  e: ED4E_SPELLCASTING_TYPES.elementalism,
  i: ED4E_SPELLCASTING_TYPES.illusionism,
  n: ED4E_SPELLCASTING_TYPES.nethermancy,
  s: ED4E_SPELLCASTING_TYPES.shamanism,
  w: ED4E_SPELLCASTING_TYPES.wizardry,
} );

// endregion

// region Document Creation

// region Default Images

export const DEFAULT_IMAGES = {
  Synthesized: {
    coin:       "icons/commodities/currency/coins-assorted-mix-silver.webp",
    discipline: "icons/tools/hand/hammer-construction-claw.webp",
    equipment:  "icons/containers/bags/sack-canvas-grey.webp",
    knack:      "icons/magic/symbols/star-yellow-orange.webp",
    path:       "icons/environment/wilderness/terrain-river-road-gray.webp",
    skill:      "icons/skills/trades/smithing-anvil-brown.webp",
    spell:      "icons/magic/symbols/runes-triangle-orange.webp",
    talent:     "icons/magic/nature/dreamcatcher-green.webp",
  },
};

// endregion

// endregion
