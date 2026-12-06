/**
 * @import * from "../_types.mjs";
 * @import * from "./export-types.mjs";
 */

/**
 * A tier of a questor devotion.
 * @typedef {"follower"|"adherent"|"exemplar"} QuestorDevotionTier
 */

/**
 * The EAE actor change key a Second Step thread target maps to, or `null` for an empty thread.
 * @typedef {string|null} MappedSecondStepThreadTarget
 */

import { lowerCaseFirstLetter } from "../utils/string.mjs";
import { normalizeEnumToken, normalizeSentinel } from "./normalizers.mjs";
import { SecondStepFormatError } from "../errors.mjs";

// region Second Step vocabulary

/**
 * The unofficial sources of the Second Step character sheets.
 * @type {readonly string[]}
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
 * A prefix for Second Step entity IDs. All official content IDs start with either "ED4" or have no suffix, since
 * they are considered 'core'.
 * @type {readonly string[]}
 */
const SECOND_STEP_ID_PREFIX = Object.freeze( [
  "ED4",
  ...SECOND_STEP_EXPORT_SOURCES_UNOFFICIAL,
] );

/**
 * Maps Second Step thread targets to EAE actor change keys.
 * @satisfies {Readonly<Record<string, string | null>>}
 */
const SECOND_STEP_THREAD_TO_EAE_TARGET = Object.freeze( {
  "empty": null,
  "phdef": "system.characteristics.defenses.physical.value",
  "mydef": "system.characteristics.defenses.mystical.value",
  "sodef": "system.characteristics.defenses.social.value",
  "wndth": "system.characteristics.health.woundThreshold",
  "myarm": "system.characteristics.armor.mystical.value",
  "dur":   "system.durabilityBonus",
} );

/**
 * Maps the targets of Second Step effect modifiers to EAE actor change keys, by modifier category. Targets that are
 * not listed (like `UaAtk`, `SplEff` or `Empty`) have no matching change key in ed4e.
 * @satisfies {Readonly<Record<string, Readonly<Record<string, string>>>>}
 */
const SECOND_STEP_MODIFIER_TO_EAE_TARGET = Object.freeze( {
  astep:  Object.freeze( {
    "dexstep": "system.attributes.dex.step",
    "strstep": "system.attributes.str.step",
    "toustep": "system.attributes.tou.step",
    "perstep": "system.attributes.per.step",
    "wilstep": "system.attributes.wil.step",
    "chastep": "system.attributes.cha.step",
  } ),
  combat: Object.freeze( {
    "mlatk":  "system.globalModifiers.allCloseAttacks.value",
    "mldam":  "system.globalModifiers.allCloseDamage.value",
    "rngatk": "system.globalModifiers.allRangedAttacks.value",
    "rngdam": "system.globalModifiers.allRangedDamage.value",
    "cast":   "system.globalModifiers.allSpellcasting.value",
  } ),
  health: Object.freeze( {
    "uncon":   "system.characteristics.health.unconscious",
    "death":   "system.characteristics.health.death",
    "wndth":   "system.characteristics.health.woundThreshold",
    "dur":     "system.durabilityBonus",
    "rectest": "system.characteristics.recoveryTestsResource.max",
    "recstep": "system.characteristics.recoveryTestsResource.step",
  } ),
} );

/**
 * The phase of the changes for each EAE change key. Copied from `module/config/effects.mjs` of the ed4e system. Keys
 * that are not listed here (like `system.level`) use `"initial"`.
 * @type {Readonly<Record<string, "initial"|"derived"|"final">>}
 */
export const EAE_CHANGE_PHASE = Object.freeze( {
  "system.characteristics.defenses.physical.value":     "final",
  "system.characteristics.defenses.mystical.value":     "final",
  "system.characteristics.defenses.social.value":       "final",
  "system.characteristics.armor.mystical.value":        "final",
  "system.characteristics.health.woundThreshold":       "final",
  "system.characteristics.health.death":                "final",
  "system.characteristics.health.unconscious":          "derived",
  "system.characteristics.recoveryTestsResource.max":   "final",
  "system.characteristics.recoveryTestsResource.step":  "final",
  "system.attributes.dex.step":                         "derived",
  "system.attributes.str.step":                         "derived",
  "system.attributes.tou.step":                         "derived",
  "system.attributes.per.step":                         "derived",
  "system.attributes.wil.step":                         "derived",
  "system.attributes.cha.step":                         "derived",
  "system.globalModifiers.allCloseAttacks.value":       "final",
  "system.globalModifiers.allCloseDamage.value":        "final",
  "system.globalModifiers.allRangedAttacks.value":      "final",
  "system.globalModifiers.allRangedDamage.value":       "final",
  "system.globalModifiers.allSpellcasting.value":       "final",
  "system.durabilityBonus":                             "initial",
  "system.level":                                       "initial",
} );

// endregion


// region Helper Functions

/**
 * Converts the given value to a number. If the conversion fails or the value is null,
 * it returns the provided fallback value.
 *
 * @param {any} value - The value to be converted to a number.
 * @param {any} [fallback=-1] - The fallback value to return if conversion is not possible.
 */
function toNumber( value, fallback = -1 ) {
  if ( value === null ) return fallback;
  const parsedNumber = Number( value );
  return Number.isNaN( parsedNumber ) ? fallback : parsedNumber;
}

/**
 * Converts the given value to a number unless it is `null` or `undefined`, in which case `undefined` is returned.
 * Unlike a plain truthiness check, this correctly preserves a legitimate `0` value.
 * @returns {number|undefined} The converted number, or `undefined` if the value is absent.
 */
function optionalNumber( value ) {
  return value == null ? undefined : toNumber( value );
}

/**
 * Tries to parse the given value according to the allowed options in {@link BooleanValue}. If the parsing fails,
 * an error is thrown.
 * @param {any} value
 * @returns {boolean} The parsed boolean value.
 * @throws {Error} If the value is not a valid boolean string.
 */
function parseBoolean( value ) {
  if ( typeof value === "boolean" ) return value;

  if ( typeof value === "string" ) {
    switch ( value.trim().toLowerCase() ) {
      case "true":
      case "yes":
        return true;
      case "false":
      case "no":
        return false;
    }
  }

  throw new Error( "Invalid boolean value" );
}

/**
 * Parses the given value as a boolean unless it is `null` or `undefined`, in which case `undefined` is returned.
 * Unlike calling `parseBoolean` directly, this does not throw when an optional boolean-like field is absent.
 * @returns {boolean|undefined} The parsed boolean, or `undefined` if the value is absent.
 */
function optionalBoolean( value ) {
  return value == null ? undefined : parseBoolean( value );
}

/**
 * Splits a comma-separated string into an array of trimmed values, with an optional mapping function applied to each value.
 * @param {string} theString - The input string containing comma-separated values.
 * @param {string} [separator=","] - The separator used to split the string.
 * @param {Function} [mapFunction] - An optional function to transform each trimmed value in the resulting array.
 * @returns {Array} An array of trimmed and optionally transformed values from the input string.
 */
function splitStringList( theString, separator = ",", mapFunction = undefined ) {
  if ( !theString ) return [];
  return theString.split(
    separator,
  ).map(
    value => mapFunction ? mapFunction( value.trim() ) : value.trim()
  );
}

/**
 * Maps a given attribute name to its corresponding abbreviation.
 *
 * @param {string} attribute - The attribute name to map. Must be a non-empty string.
 * @returns {string|undefined} The abbreviation of the attribute if it exists, or undefined if no mapping is found.
 * @throws {Error} If the input is not a non-empty string.
 */
function mapAttributeToAbbreviation( attribute ) {
  if ( ( typeof attribute ) !== "string" || !attribute.length )
    throw new Error( "attribute must be a non-empty string" );

  return {
    "dexterity":  "dex",
    "strength":   "str",
    "toughness":  "tou",
    "perception": "per",
    "willpower":  "wil",
    "charisma":   "cha",
  }[ attribute.toLowerCase() ];
}

/**
 * Split a SecondStep ID into its source tag and the remaining canonical key.
 * Every ID is prefixed with whichever book/source cataloged it, either the official content with "ED4E" or
 * a community source from `Options.Books`, e.g. "Panda" or "Manu".
 * @param {string} id The SecondStep ID to split.
 * @param {string[]} [sourceTokens] Candidate prefixes. Defaults to all available.
 * @returns {ParsedIdSource}
 */
export function splitSourceId( id, sourceTokens ) {
  if ( !sourceTokens )
    sourceTokens = [ ...SECOND_STEP_ID_PREFIX ];
  // sort by token lengths so a token that happens to be a prefix on another doesn't win by accident
  const sortedSourceTokens = sourceTokens.toSorted(
    ( a, b ) => b.length - a.length
  );
  const match = sortedSourceTokens.find(
    token => id.startsWith( token )
  );

  return match
    ? { id: id.slice( match.length ), source: match, secondStepId: id, }
    : { id, source: null, secondStepId: id, };
}

// endregion

// region Parsing Data

/** Camel-case every field in the `Basic` data of a SecondStep export and make sure "empty-ish" fields are `null`. */
function parseBasic( basic ) {
  const parsedBasic = {};
  for ( const [ key, value ] of Object.entries( basic ) ) {
    parsedBasic[ lowerCaseFirstLetter( key ) ] = normalizeSentinel( value );
  }
  return parsedBasic;
}

/**
 * Accepts only valid HTTP and HTTPS URLs.
 * @param {string} url The URL to normalize.
 * @returns {string|null} The normalized URL, or `null` if the URL is invalid.
 */
function parsePortraitUrl( url ) {
  try {
    const parsed = new URL( url );
    if ( parsed.protocol === "http:" || parsed.protocol === "https:" ) {
      return url;
    }
    return null;
  } catch ( e ) {
    return null;
  }
}

/**
 * Camel-case every field in the `Attributes` data of a SecondStep export and convert the `Buildpoints` and `Increases` values to numbers.
 * @param {SecondStepExportAttributes} attributes The `Attributes` data of the SecondStep export.
 * @returns {ParsedAttributes} The normalized attributes data.
 */
function parseAttributes( attributes ) {
  const parsedAttributes = {};
  for ( const [ key, value ] of Object.entries( attributes ) ) {
    parsedAttributes[ lowerCaseFirstLetter( key ) ] = {
      buildPoints: toNumber( value.Buildpoints ),
      increases:   toNumber( value.Increases ),
    };
  }
  return parsedAttributes;
}

/**
 * Parse a single discipline from a SecondStep export.
 * @param {SecondStepExportDiscipline} discipline
 * @returns {ParsedDiscipline}
 */
function parseDiscipline( discipline ) {
  return {
    id:                    splitSourceId( discipline.ID ),
    circle:                toNumber( discipline.Circle ),
    order:                 toNumber( discipline.Order ),
    startedAt:             toNumber( discipline.StartedAt ),
    optionalTalentsChosen: discipline.OptionalTalentsChosen.map( talent => parseOptionalTalent( talent ) ),
  };
}

/** Parse an optional talent from the discipline data. */
function parseOptionalTalent( talent ) {
  return {
    id:     splitSourceId( talent.ID ),
    circle: toNumber( talent.Circle ),
  };
}

/** Parses provided talent rank data. */
function parseTalentRank( rank ) {
  return {
    rank:   toNumber( rank.Rank ),
    lpCost: toNumber( rank.Cost ),
  };
}

/**
 * Parse a single entry of a talent's `Sources` array, which flags non-standard origins (e.g., namegiver-granted,
 * or discipline-free-granted matrices) alongside the normal `DisciplineId`/`Circle` breakdown.
 */
function parseTalentSource( source ) {
  return {
    type: normalizeEnumToken( source.Type ),
    id:   splitSourceId( source.ID ),
  };
}

/**
 * Parses provided talent data.
 * @param {SecondStepExportTalent} talent One of the `Talent` data of the SecondStep export.
 * @returns {ParsedTalent} The parsed talent data.
 */
function parseTalent( talent ) {
  return {
    id:            splitSourceId( talent.ID ),
    order:         toNumber( talent.Order ),
    rank:          toNumber( talent.Rank ),
    freeRanks:     toNumber( talent.Freerank ),
    source:        talent.CurrentSource ? splitSourceId( talent.CurrentSource ) : null,
    sources:       ( talent.Sources ?? [] ).map( source => parseTalentSource( source ) ),
    disciplineIds: splitStringList( talent.DisciplineId, ",", splitSourceId ),
    circles:       splitStringList( talent.Circle, ",", toNumber ),
    type:          normalizeEnumToken( talent.Type ),
    lpCostTier:    toNumber( talent.CurrentCost ),
    ranks:         talent.Ranks.map( rank => parseTalentRank( rank ) ),
    uid:           talent.UID ?? null,
    lpCost:        toNumber( talent.Cost ),
    spell:         talent.Spell ? splitSourceId( talent.Spell ) : undefined,
    path:          talent.PathID ? splitSourceId( talent.PathID ) : undefined,
    pathRank:      optionalNumber( talent.PathRank ),
    bonusRank:     optionalNumber( talent.BonusRank ),
  };
}

/** Parses provided knack data. */
function parseKnack( knack ) {
  return {
    id:        splitSourceId( knack.ID ),
    attribute: mapAttributeToAbbreviation( knack.Attribute ) ?? null,
  };
}

/**
 * Parses provided skill data.
 * @param {SecondStepExportSkill} skill The skill data to be parsed.
 * @returns {ParsedSkill} The parsed skill data.
 */
function parseSkill( skill ) {
  return {
    id:        splitSourceId( skill.ID ),
    rank:      toNumber( skill.Rank ),
    freeRanks: toNumber( skill.Freerank ),
    lpCost:    toNumber( skill.Cost, 0 ),
    category:  normalizeEnumToken( skill.Category ),
    uid:       skill.UID,
    attribute: mapAttributeToAbbreviation( skill.Attribute ) ?? null,
    name:      normalizeSentinel( skill.Name ),
  };
}

/** Parses provided devotion data. */
function parseDevotion( devotion ) {
  return {
    id:   splitSourceId( devotion.devotionID ),
    rank: toNumber( devotion.devotionRank ),
    tier: normalizeEnumToken( devotion.Cost ),
  };
}

/**
 * Parses provided questor data.
 * @param {SecondStepExportQuestor} questor
 * @returns {ParsedQuestor}
 */
function parseQuestor( questor ) {
  return {
    passionId:           splitSourceId( questor.Doctrine ),
    devotions:           ( questor.Ranks ?? [] ).map( devotion => parseDevotion( devotion ) ),
    rank:                toNumber( questor.Rank ),
    devotionPoints:      toNumber( questor.devotionPoints ),
    questorDevotionStep: toNumber( questor.questorDevotionStep ),
  };
}

/** Parses provided spell data. */
function parseSpell( spell ) {
  return {
    id:    splitSourceId( spell.ID ),
    index: toNumber( spell.Index ),
  };
}

/**
 * Parses provided equipment data.
 * @param {SecondStepExportEquipment} equipment The equipment data to be parsed.
 * @returns {ParsedEquipment} The parsed equipment data.
 */
function parseEquipment( equipment ) {
  return {
    id:                  splitSourceId( equipment.ID ),
    amount:              toNumber( equipment.Count ),
    inUse:               parseBoolean( equipment.InUse ),
    type:                normalizeEnumToken( equipment.Type ),
    damageStep:          optionalNumber( equipment.DamageStep ),
    timesForgedPhysical: optionalNumber( equipment.PhForge ),
    timesForgedMystical: optionalNumber( equipment.MyForge ),
    timesForged:         optionalNumber( equipment.Forged ),
    rank:                optionalNumber( equipment.Rank ),
    lpCost:              optionalNumber( equipment.Cost ),
  };
}

/** Parse provided path data. */
function parsePath( path ) {
  return {
    id:             splitSourceId( path.ID ),
    rank:           toNumber( path.Rank ),
    linked:         splitSourceId( path.Linked ),
    grantedTalents: ( path.GrantedTalents ?? [] ).map( talentId => splitSourceId( talentId ) ),
  };
}

/** Parse provided thread target data. */
function parseThreadTarget( target ) {
  if ( !target ) return undefined;

  const normalizedTarget = target.trim().toLowerCase();
  return Object.hasOwn( SECOND_STEP_THREAD_TO_EAE_TARGET, normalizedTarget )
    ? SECOND_STEP_THREAD_TO_EAE_TARGET[ normalizedTarget ]
    : splitSourceId( target );
}

/** Parse provided thread data. */
function parseThread( thread ) {
  return {
    rank:   toNumber( thread.Rank ),
    target: parseThreadTarget( thread.Target ),
  };
}

/** Parse provided magic data. */
function parseMagic( magic ) {
  return {
    id:      splitSourceId( magic.ID ),
    threads: magic.Threads?.map( thread => parseThread( thread ) ) ?? [],
    target:  parseThreadTarget( magic.Target ),
    active:  parseBoolean( magic.Applicable ?? false ),
  };
}

/**
 * Parse provided effect data.
 * @param {SecondStepExportEffectUIData} effect
 * @returns {ParsedEffect}
 */
function parseEffect( effect ) {
  return {
    id:       splitSourceId( effect.ID ),
    active:   parseBoolean( effect.Active ),
    lp:       optionalNumber( effect.LP ),
    extra:    toNumber( effect.Extra, null ),
    source:   normalizeEnumToken( effect.Source ),
    category: normalizeEnumToken( effect.Category ),
  };
}

/**
 * Maps the target of an effect modifier to an EAE actor change key.
 * @param {string} category - The normalized modifier category.
 * @param {string} target - The raw target, like `"StrStep"`.
 * @returns {string|null} The change key, or `null` if ed4e has none for this target.
 */
function parseModifierTarget( category, target ) {
  if ( !Object.hasOwn( SECOND_STEP_MODIFIER_TO_EAE_TARGET, category ) || typeof target !== "string" ) return null;
  const targets = SECOND_STEP_MODIFIER_TO_EAE_TARGET[ category ];
  const normalizedTarget = target.trim().toLowerCase();
  return Object.hasOwn( targets, normalizedTarget ) ? targets[ normalizedTarget ] : null;
}

/**
 * Parse provided effect modifier data.
 * @param {SecondStepExportEffectModifier} modifier
 * @returns {ParsedEffectModifier}
 */
function parseEffectModifier( modifier ) {
  const category = normalizeEnumToken( modifier.Category );
  return {
    category,
    id:           modifier.ID,
    key:          parseModifierTarget( category, modifier.ID ),
    modifier:     toNumber( modifier.Modifier, null ) ?? modifier.Modifier,
    multipliable: optionalBoolean( modifier.IsMultipliable ),
    raisable:     optionalBoolean( modifier.IsRaisable ),
  };
}

/**
 * Parse provided homebrew effect data.
 * @param {SecondStepExportEffect} effect
 * @return {ParsedHomebrewEffect}
 */
function parseHomebrewEffect( effect ) {
  return {
    id:          splitSourceId( effect.ID ),
    name:        normalizeSentinel( effect.Name ),
    description: normalizeSentinel( effect.Description ),
    duration:    normalizeEnumToken( effect.Duration ),
    category:    normalizeEnumToken( effect.Category ),
    modifiers:   ( effect.Modifiers ?? [] ).map( modifier => parseEffectModifier( modifier ) ),
  };
}

// endregion

// region Second Step Parser

/**
 *
 * @param {SecondStepExport} raw
 * @returns {ParsedExportData}
 */
export function parseSecondStepExport( raw ) {
  if ( !Object.hasOwn( raw, "StepsVersion" ) )
    throw new SecondStepFormatError( "Invalid SecondStep export" );

  const edition = raw.Options?.Edition ?? "";

  return {
    meta: {
      stepsVersion:    raw.StepsVersion,
      edition,
      language:        raw.Language,
      attributePoints: toNumber( raw.attributePoints ),
      options:         raw.Options,
    },
    basics:          parseBasic( raw.Basic ),
    portraitUrl:     parsePortraitUrl( raw.PortraitURL ),
    namegiver:       splitSourceId( raw.Race ),
    attributes:      parseAttributes( raw.Attributes ),
    disciplines:     ( raw.Disciplines ?? [] ).map( discipline => parseDiscipline( discipline ) ),
    paths:           ( raw.Paths ?? [] ).map( path => parsePath( path ) ),
    questor:         raw.Questor ? parseQuestor( raw.Questor ) : null,
    talents:         raw.Talents.map( talent => parseTalent( talent ) ),
    knacks:          raw.Knacks.map( knack => parseKnack( knack ) ),
    skills:          raw.Skills.map( skill => parseSkill( skill ) ),
    spells:          raw.Spells.map( spell => parseSpell( spell ) ),
    equipment:       raw.Equipment.map( equipment => parseEquipment( equipment ) ),
    magic:           ( raw.Magic ?? [] ).map( magic => parseMagic( magic ) ),
    effects:         ( raw.Effects ?? [] ).map( effect => parseEffect( effect ) ),
    homebrewEffects: ( raw.Homebrew?.Effects ?? [] ).map( effect => parseHomebrewEffect( effect ) ),
    damage:          toNumber( raw.Damage ),
    wounds:          toNumber( raw.Wounds ),
    legendPoints:    toNumber( raw.LegendPoints ),
    miscSpentCount:  ( raw.MiscSpent ?? [] ).length,
  };
}

// endregion