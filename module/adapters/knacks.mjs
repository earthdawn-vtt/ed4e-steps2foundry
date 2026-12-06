/**
 * @import * from "../_types.mjs";
 * @import * from "../resolvers/item-resolver.mjs";
 * @import * from "./talents.mjs";
 */

/**
 * @typedef AdaptedKnack
 * @property {ResolvedItem} resolved - The resolved knack. Its `itemType` is the actual type of the item.
 */

/**
 * @typedef KnackSplit
 * @property {string} talentSecondStepId - The Second Step ID of the talent the knack belongs to.
 * @property {string} rest - What is left of the ID of the knack after the ID of the talent, not humanized.
 */

import { DEFAULT_IMAGES, ED4E_SYSTEM_TYPES } from "../config.mjs";
import { splitCamelCase } from "../utils/string.mjs";
import { resolveItem } from "../resolvers/item-resolver.mjs";

// region Translation tables SecondStep -> ed4e

/** The part of a thread weaving talent ID that comes before the name of the casting discipline. */
const THREAD_WEAVING_TALENT_ID = "ThreadWeaving";

/** The casting disciplines that have their own thread weaving talent and that knacks are named after. */
const THREAD_WEAVING_DISCIPLINES = Object.freeze(
  [ "Elementalism", "Illusionism", "Nethermancy", "Shamanism", "Wizardry" ],
);

// endregion

/** A source tag embedded in the ID of a knack means that the ID of a spell is part of it. */
const EMBEDDED_SOURCE_TAG = /ED4/;

/** The start of a new word in an ID: an uppercase letter or a digit. */
const WORD_START = /^[A-Z0-9]/;

/**
 * The item types a knack can resolve to.
 * @type {readonly string[]}
 */
const KNACK_ITEM_TYPES = Object.freeze( [
  ED4E_SYSTEM_TYPES.Item.knackAbility,
  ED4E_SYSTEM_TYPES.Item.knackKarma,
  ED4E_SYSTEM_TYPES.Item.knackManeuver,
  ED4E_SYSTEM_TYPES.Item.spellKnack,
] );

/**
 * Finds the talent a knack belongs to. Only talents the character really has are considered, so an ID that merely
 * looks similar is never split.
 * @param {ParsedKnack} knack - The knack to split.
 * @param {string[]} talentSecondStepIds - The Second Step IDs of the talents of the character.
 * @returns {KnackSplit|null} The split, or `null` if no talent matches. That is a normal case.
 */
export function splitKnackId( knack, talentSecondStepIds ) {
  const fullId = knack.id.secondStepId;

  let best = null;
  for ( const talentId of talentSecondStepIds ) {
    if ( fullId.length <= talentId.length || !fullId.startsWith( talentId ) ) continue;
    const rest = fullId.slice( talentId.length );
    if ( !WORD_START.test( rest ) ) continue;
    if ( best === null || talentId.length > best.talentSecondStepId.length ) {
      best = { talentSecondStepId: talentId, rest };
    }
  }
  if ( best ) return best;

  for ( const discipline of THREAD_WEAVING_DISCIPLINES ) {
    if ( !knack.id.id.startsWith( discipline ) ) continue;
    const rest = knack.id.id.slice( discipline.length );
    if ( !WORD_START.test( rest ) ) continue;
    const talentSecondStepId = `${ knack.id.source }${ THREAD_WEAVING_TALENT_ID }${ discipline }`;
    if ( talentSecondStepIds.includes( talentSecondStepId ) ) return { talentSecondStepId, rest };
  }

  return null;
}

/**
 * Builds a map from the Second Step ID of a talent to its EDID. The first talent with an EDID wins.
 * @param {AdaptedTalent[]} adaptedTalents - The adapted talents.
 * @returns {Map<string, string>} The EDIDs by talent ID.
 */
function buildTalentEdidMap( adaptedTalents ) {
  const edIds = new Map();
  for ( const { resolved } of adaptedTalents ) {
    const edid = resolved.data?.system?.edid;
    if ( typeof edid === "string" && edid !== "" && !edIds.has( resolved.secondStepId ) ) {
      edIds.set( resolved.secondStepId, edid );
    }
  }
  return edIds;
}

/**
 * Builds a minimal knack ability item data object to use as the last-resort fallback if the knack cannot be resolved
 * via the lookup tables or edid.
 * @param {string} name - The humanized name of the knack.
 * @param {ParsedKnack} knack - The parsed knack to synthesize a fallback for.
 * @param {string|undefined} sourceItem - The EDID of the talent the knack belongs to, if known.
 * @returns {object} The synthesized knack item data.
 */
function synthesizeKnack( name, knack, sourceItem ) {
  const system = { attribute: knack.attribute };
  if ( sourceItem ) system.sourceItem = sourceItem;
  return {
    name,
    type: ED4E_SYSTEM_TYPES.Item.knackAbility,
    img:  DEFAULT_IMAGES.Synthesized.knack,
    system,
  };
}

/**
 * Resolves every knack from the parsed export into knack item data. A knack that has no compendium match is only
 * synthesized if it is clearly a knack ability: it has an attribute and no spell ID in its name. Any other knack that
 * is not found is skipped.
 * @param {ParsedKnack[]} knacks - The parsed knacks from {@link parseSecondStepExport}.
 * @param {AdaptedTalent[]} [adaptedTalents] - The adapted talents of the same character, used to find the talent of a
 * knack and its EDID. Defaults to none.
 * @returns {Promise<{ knacks: AdaptedKnack[], skipped: SkippedKnack[] }>} The knacks to embed, and the knacks that
 * were skipped, both in input order.
 */
export async function adaptKnacks( knacks, adaptedTalents = [] ) {
  const talentIds = adaptedTalents.map( talent => talent.resolved.secondStepId );
  const edIds = buildTalentEdidMap( adaptedTalents );

  const details = knacks.map( knack => {
    const split = splitKnackId( knack, talentIds );
    const rest = split?.rest ?? knack.id.id;
    return {
      rest,
      name:       splitCamelCase( rest.replaceAll( "ED4", "" ) ),
      sourceItem: split ? edIds.get( split.talentSecondStepId ) : undefined,
    };
  } );

  const resolvedKnacks = await Promise.all( knacks.map( ( knack, index ) => resolveItem(
    knack.id,
    KNACK_ITEM_TYPES,
    () => synthesizeKnack( details[ index ].name, knack, details[ index ].sourceItem ),
  ) ) );

  const adaptedKnacks = [];
  const skipped = [];
  knacks.forEach( ( knack, index ) => {
    const resolved = resolvedKnacks[ index ];
    const { rest, name } = details[ index ];
    const recognizable = knack.attribute !== null && !EMBEDDED_SOURCE_TAG.test( rest );
    if ( resolved.resolution === "synthesized" && !recognizable ) {
      skipped.push( { name, secondStepId: knack.id.secondStepId } );
      return;
    }
    adaptedKnacks.push( { resolved } );
  } );

  return { knacks: adaptedKnacks, skipped };
}
