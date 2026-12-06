/**
 * @import * from "../_types.mjs";
 */

/**
 * The legend points spent on one item, without the ID of the item, which is only known when the item is created.
 * @typedef LpSpending
 * @property {number} amount - The legend points spent.
 * @property {number} before - The level before the bought ranks: the free ranks.
 * @property {number} after - The level after the bought ranks: the level of the item.
 */

/**
 * Builds the spending of an item that was raised with legend points. Free ranks cost nothing.
 * @param {number} lpCost - The legend points spent on the item, from the export.
 * @param {number} freeRanks - The free ranks of the item.
 * @param {number} level - The level of the item.
 * @returns {LpSpending|null} The spending, or `null` if nothing was spent.
 */
export function buildLpSpending( lpCost, freeRanks, level ) {
  if ( !( lpCost > 0 ) ) return null;
  const before = Math.min( Math.max( freeRanks, 0 ), level );
  return { amount: lpCost, before, after: level };
}

/**
 * Builds the earnings of the LP history: one earning of all legend points the character earned. `MiscSpent` is not
 * imported, so it only gives a warning if it is not empty.
 * @param {number} legendPoints - The total legend points earned, from the export.
 * @param {number} miscSpentCount - The number of entries in `MiscSpent`.
 * @returns {{ earnings: object[], warnings: string[] }} The earnings, as data for `system.lp.earnings`.
 */
export function adaptLpTracking( legendPoints, miscSpentCount ) {
  const earnings = [];
  const warnings = [];
  if ( legendPoints > 0 ) earnings.push( { amount: legendPoints, description: _loc( "S2F.Lp.earningDescription" ) } );
  else if ( legendPoints !== 0 ) warnings.push( _loc( "S2F.Lp.warning.invalidLegendPoints" ) );
  if ( miscSpentCount > 0 ) warnings.push( _loc( "S2F.Lp.warning.miscSpent", { count: miscSpentCount } ) );
  return { earnings, warnings };
}

/**
 * Builds the spendings of the LP history from the created items that carry a spending.
 * @param {{ id: string, entry: ItemEntry }[]} embedded - The created items with their entries.
 * @returns {object[]} The spendings, as data for `system.lp.spendings`.
 */
export function buildLpSpendings( embedded ) {
  return embedded
    .filter( ( { entry } ) => entry.lpSpending )
    .map( ( { id, entry } ) => {
      const { amount, before, after } = entry.lpSpending;
      const { name, type } = entry.resolved.data;
      return {
        amount,
        entityType:  type,
        name,
        description: _loc( "S2F.Lp.spendingDescription", { name, before, after } ),
        value:       { before, after },
        itemId:      id,
      };
    } );
}
