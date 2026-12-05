/**
 * @import * from "../_types.mjs";
 * @import * from "../resolvers/item-resolver.mjs";
 * @import * from "./talents.mjs";
 */

/**
 * @typedef AdaptedPath
 * @property {ResolvedItem} resolved - The resolved path, with `system.level`set.
 * @property {ItemLink[]} links - The link to the discipline of the path, and to its path talent if there is one.
 */

import { splitCamelCase } from "../utils/string.mjs";
import { resolveItem } from "../resolvers/item-resolver.mjs";
import { DEFAULT_IMAGES, ED4E_SYSTEM_TYPES } from "../config.mjs";

/**
 * Builds a minimal path item data object to use as the last-resort fallback if the path cannot be resolved
 * via the lookup tables or edid.
 * @param {ParsedPath} path - The parsed path to synthesize a fallback for.
 * @returns {object} The synthesized path item data.
 */
function synthesizePath( path ) {
  return {
    name:   splitCamelCase( path.id.id ),
    type:   ED4E_SYSTEM_TYPES.Item.path,
    img:    DEFAULT_IMAGES.Synthesized.path,
    system: {
      level: path.rank,
    },
  };
}

/**
 * Builds the links of a path: to its discipline, and to the talent that represents the path itself.
 * @param {ParsedPath} path - The parsed path.
 * @param {AdaptedTalent[]} adaptedTalents - The adapted talents of the character.
 * @returns {ItemLink[]} The links.
 */
function buildPathLinks( path, adaptedTalents ) {
  const links = [ {
    path:   "system.sourceDisciplineId",
    target: { kinds: [ "discipline" ], secondStepId: path.linked.secondStepId },
  } ];

  const pathTalent = adaptedTalents.find(
    talent => talent.isPathTalent && talent.sourceSecondStepId === path.id.secondStepId
  );
  if ( pathTalent ) {
    links.push( {
      path:   "system.pathTalentId",
      target: { kinds: [ "talent" ], secondStepId: pathTalent.resolved.secondStepId },
    } );
  }
  return links;
}

/**
 * Resolves every path from the parsed export into path item data.
 * Computes `system.level`.
 * @param {ParsedPath[]} paths - The parsed paths from {@link parseSecondStepExport}.
 * @param {AdaptedTalent[]} [adaptedTalents] - The adapted talents of the same character, used to find the talent of
 * each path. Defaults to none.
 * @returns {Promise<{ paths: AdaptedPath[] }>} The resolved path items.
 */
export async function adaptPaths( paths, adaptedTalents = [] ) {
  const adaptedPaths = await Promise.all( paths.map( async ( path ) => {
    const resolved = await resolveItem(
      path.id,
      ED4E_SYSTEM_TYPES.Item.path,
      () => synthesizePath( path ),
    );

    resolved.data.system.level = path.rank;

    return {
      resolved,
      links: buildPathLinks( path, adaptedTalents ),
    };
  } ) );

  return { paths: adaptedPaths };
}