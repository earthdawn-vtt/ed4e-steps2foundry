/**
 * @import { ItemEntry } from "../_types.mjs";
 */

/**
 * @typedef LinkUpdate
 * @property {string} itemId - The ID of the item to update.
 * @property {Record<string, unknown>} updateData - Flat update data, e.g. `{ "system.source.class": "abc" }`.
 */

import { warn } from "../logging/logging.mjs";

/**
 * Builds the lookup from kind and Second Step ID to the real ID of the item. The first item wins.
 * @param {{ id: string, entry: ItemEntry }[]} embedded - Every created item with its entry.
 * @returns {Map<string, string>} The IDs, keyed by `kind` and Second Step ID.
 */
function buildIdLookup( embedded ) {
  const lookup = new Map();
  for ( const { id, entry } of embedded ) {
    const key = JSON.stringify( [ entry.kind, entry.resolved.secondStepId ] );
    if ( !lookup.has( key ) ) lookup.set( key, id );
  }
  return lookup;
}

/**
 * Turns the link descriptions of the created items into updates, now that every item has its real ID.
 * @param {{ id: string, entry: ItemEntry }[]} embedded - Every created item with its entry, in the order of the entries.
 * @returns {LinkUpdate[]} At most one update per item, in the order of the entries.
 */
export function resolveLinks( embedded ) {
  const lookup = buildIdLookup( embedded );
  const updates = [];

  for ( const { id, entry } of embedded ) {
    const updateData = {};
    let linked = false;

    for ( const link of entry.links ?? [] ) {
      const { kinds, secondStepId } = link.target;
      const targetId = kinds
        .map( kind => lookup.get( JSON.stringify( [ kind, secondStepId ] ) ) )
        .find( found => found !== undefined );

      if ( targetId === undefined ) {
        warn(
          `Could not link item "${ id }" at "${ link.path }" to "${ secondStepId }" (${ kinds.join( ", " ) }): no matching created item found.`,
        );
        continue;
      }

      updateData[ link.path ] = link.asArray ? [ targetId ] : targetId;
      Object.assign( updateData, link.extra );
      linked = true;
    }

    if ( linked ) updates.push( { itemId: id, updateData } );
  }

  return updates;
}
