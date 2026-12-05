/**
 * @import * from "../_types.mjs";
 * @import * from "../resolvers/item-resolver.mjs";
 */

/**
 * @typedef AdaptedTalent
 * @property {ResolvedItem} resolved - The resolved talent item, with `system.level`/`system.talentCategory` applied.
 * @property {string|undefined} sourceSecondStepId - The SecondStep ID this talent is sourced from. To be resolved later
 * by an orchestrator after this item has been created. `undefined` for talents with no resolvable source, currently
 * only `effectRaisable` talents.
 * @property {number|undefined} atLevel - The circle/path-rank at which this talent was learned, for
 * `system.source.atLevel`. `undefined` if not applicable, like for talents granted by namegivers.
 * @property {boolean} isPathTalent - Whether this talent represents a Path itself (SecondStep type `pathTalent`). If
 * `true`, {@link adaptPaths} links the path to this talent.
 * @property {ItemLink[]} links - The links of this talent: to its source, and to the spell attuned to it if it is a
 * matrix.
 */

/**
 * A matrix granted by a thread item/equipment rather than a talent. Consumed together with thread items
 * in a second pass.
 * @typedef MatrixGrant
 * @property {string} matrixId - The ID of the matrix talent without edition prefix, e.g. `"StandardMatrix"`.
 * @property {string|undefined} equipmentSecondStepId - The SecondStep ID of the equipment item that grants the matrix.
 * @property {string|undefined} spellSecondStepId - The SecondStep ID of the spell attuned to the matrix, if any.
 * @property {number} level - The matrix's level.
 */

import { resolveItem } from "../resolvers/item-resolver.mjs";
import { DEFAULT_IMAGES, ED4E_SYSTEM_TYPES } from "../config.mjs";

// region Translation tables SecondStep -> ed4e

/**
 * Translates a normalized SecondStep talent type to ed4e's `talentCategory` enum:
 * - `pathTalent`/`pathGrantedTalent` → `"other"` (no dedicated group for path-related talents)
 * - `effectRaisable` → `"other"` (no dedicated group for talents from Active Effects)
 * @satisfies {Readonly<Record<string, string>>}
 */
const TALENT_CATEGORY_FROM_SECOND_STEP_TYPE = Object.freeze( {
  discipline:        "discipline",
  optional:          "optional",
  free:              "free",
  pathTalent:        "other",
  pathGrantedTalent: "other",
  effectRaisable:    "other",
} );

// endregion

/**
 * Builds a minimal talent item data object to use as the last-resort fallback if the talent cannot be resolved
 * via the lookup tables or edid.
 * @param {ParsedTalent} talent - The parsed talent to synthesize a fallback for.
 * @returns {object} The synthesized talent item data.
 */
function synthesizeTalent( talent ) {
  return {
    name:   talent.id.id,
    type:   ED4E_SYSTEM_TYPES.Item.talent,
    img:    DEFAULT_IMAGES.Synthesized.talent,
    system: {},
  };
}

/**
 * Extracts the circle at which a talent was learned in its currently assigned source discipline, by matching
 * the talent's parsed `disciplineIds`/`circles` against its single `source`. Returns `undefined` if `source` is
 * not found among the talent's listed disciplines (e.g., the talent is currently sourced from a namegiver).
 * @param {ParsedTalent} talent - The parsed talent to extract the circle from.
 * @returns {number|undefined} The matching circle, or `undefined` if no match is found.
 */
function extractDisciplineAtLevel( talent ) {
  if ( !talent.source ) return undefined;
  const index = talent.disciplineIds.findIndex(
    disciplineId => disciplineId.secondStepId === talent.source.secondStepId
  );
  return index === -1 ? undefined : talent.circles[index];
}

/**
 * Whether a talent's currently active source is a namegiver. SecondStep only populates `Sources` for talents whose
 * origin isn't a plain discipline-circle grant, so this returns `false` for the vast majority of talents without
 * needing to inspect it.
 * @param {ParsedTalent} talent - The parsed talent to check.
 * @returns {boolean} True if the talent's source is a namegiver.
 */
function isCurrentlySourcedFromNamegiver( talent ) {
  if ( !talent.source || !talent.sources ) return false;
  return talent.sources.some(
    source => source.type === "race" && source.id.secondStepId === talent.source.secondStepId
  );
}

/**
 * Determines how a talent is linked to its source (`sourceSecondStepId`/`atLevel`) for a talent, based on its type.
 * @param {ParsedTalent} talent - The parsed talent to determine the link for.
 * @returns {{ sourceSecondStepId: string|undefined, atLevel: number|undefined }} The source link data.
 */
function getSourceLinkage( talent ) {
  switch ( talent.type ) {
    case "pathTalent":
      return { sourceSecondStepId: talent.path?.secondStepId, atLevel: undefined };
    case "pathGrantedTalent":
      return { sourceSecondStepId: talent.path?.secondStepId, atLevel: talent.pathRank };
    case "effectRaisable":
      // EAE-granted talents are not yet implemented in ed4e; no resolvable source item exists.
      return { sourceSecondStepId: undefined, atLevel: undefined };
    default:
      // Talents sourced from the namegiver have no circle-gated progression and no `system.source.class`
      // equivalent in ed4e — they're linked to the actor implicitly via `actor.namegiver`, not via a
      // sibling-document pointer on the talent. Leave them sourceless, just like effect-granted talents.
      if ( isCurrentlySourcedFromNamegiver( talent ) ) {
        return { sourceSecondStepId: undefined, atLevel: undefined };
      }
      return { sourceSecondStepId: talent.source?.secondStepId, atLevel: extractDisciplineAtLevel( talent ) };

  }
}

/**
 * Builds the links of a talent: one to its source with the circle it was learned at, one to its attuned spell.
 * @param {ParsedTalent} talent - The parsed talent.
 * @param {{ sourceSecondStepId: string|undefined, atLevel: number|undefined }} linkage - See {@link getSourceLinkage}.
 * @returns {ItemLink[]} The links, empty if the talent needs none.
 */
function buildTalentLinks( talent, { sourceSecondStepId, atLevel } ) {
  const links = [];
  if ( sourceSecondStepId !== undefined ) {
    const link = {
      path:   "system.source.class",
      target: { kinds: [ "discipline", "path" ], secondStepId: sourceSecondStepId },
    };
    if ( atLevel !== undefined ) link.extra = { "system.source.atLevel": atLevel };
    links.push( link );
  }
  if ( talent.spell?.secondStepId ) {
    links.push( {
      path:    "system.matrix.spells",
      target:  { kinds: [ "spell" ], secondStepId: talent.spell.secondStepId },
      asArray: true,
    } );
  }
  return links;
}

/**
 * Determines the talent category for a talent, based on its type.
 * @param {ParsedTalent} talent - The parsed talent to determine the category for.
 * @returns {string}
 */
function getTalentCategory( talent ) {
  const categoryOther = "other";
  if ( isCurrentlySourcedFromNamegiver( talent ) ) return categoryOther;
  return TALENT_CATEGORY_FROM_SECOND_STEP_TYPE[ talent.type ] ?? categoryOther;
}

/**
 * Resolves every "real" talent from the parsed export into talent item data, excluding `item`-type
 * entries (see {@link MatrixGrant}).
 * Computes `system.level`, `system.talentCategory`, and data the orchestrator needs to later patch `system.source`
 * and path data once all items are embedded in the actor.
 * @param {ParsedTalent[]} talents - The parsed talents from {@link parseSecondStepExport}.
 * @returns {Promise<{ talents: AdaptedTalent[], matrixGrants: MatrixGrant[] }>} The resolved talent items, and
 * any matrix grants to be handled by {@link applyMatrixGrants} instead.
 */
export async function adaptTalents( talents ) {
  const matrixGrants = talents
    .filter( talent => talent.type === "item" )
    .map( talent => ( {
      matrixId:              talent.id.id,
      equipmentSecondStepId: talent.source?.secondStepId,
      spellSecondStepId:     talent.spell?.secondStepId,
      level:                 talent.rank,
    } ) );

  const realTalents = talents.filter( talent => talent.type !== "item" );

  const adaptedTalents = await Promise.all( realTalents.map( async ( talent ) => {
    const resolved = await resolveItem(
      talent.id,
      ED4E_SYSTEM_TYPES.Item.talent,
      () => synthesizeTalent( talent ),
    );

    resolved.data.system.level = talent.rank;
    resolved.data.system.talentCategory = getTalentCategory( talent );

    const linkage = getSourceLinkage( talent );
    return {
      resolved,
      ...linkage,
      isPathTalent: talent.type === "pathTalent",
      links:        buildTalentLinks( talent, linkage ),
    };
  } ) );

  return { talents: adaptedTalents, matrixGrants };
}
