/**
 * @import { ItemEntry, ItemEntryKind, ItemLink } from "../_types.mjs";
 * @import { ResolvedItem } from "../resolvers/item-resolver.mjs";
 * @import { AdaptedDiscipline } from "../adapters/disciplines.mjs";
 * @import { AdaptedPath } from "../adapters/paths.mjs";
 * @import { AdaptedQuestorResult } from "../adapters/questor.mjs";
 * @import { AdaptedTalent } from "../adapters/talents.mjs";
 * @import { AdaptedKnack } from "../adapters/knacks.mjs";
 * @import { AdaptedSkill } from "../adapters/skills.mjs";
 * @import { AdaptedSpell } from "../adapters/spells.mjs";
 * @import { AdaptedEquipment } from "../adapters/equipment.mjs";
 */

/**
 * Builds the entry of an adapted item. `links` is copied if there are any.
 * @param {ItemEntryKind} kind - The kind of the entry.
 * @param {{ resolved: ResolvedItem, links?: ItemLink[] }} adapted - The adapted item.
 * @param {ItemLink[]} [links] - The links to use instead of the ones of `adapted`.
 * @returns {ItemEntry} The entry.
 */
function toEntry( kind, adapted, links = adapted.links ) {
  const entry = { kind, resolved: adapted.resolved };
  if ( links?.length ) entry.links = links;
  return entry;
}

/**
 * Builds the ordered list of all items to embed in the actor. The order is fixed: namegiver, disciplines, paths,
 * questor, questor devotion, talents, knacks, skills, spells, equipment.
 * @param {object} input
 * @param {ResolvedItem} input.namegiver - The resolved namegiver item.
 * @param {AdaptedDiscipline[]} input.disciplines - The adapted disciplines.
 * @param {AdaptedPath[]} input.paths - The adapted paths.
 * @param {AdaptedQuestorResult|null} input.questor - The adapted questor, or `null` if there is none.
 * @param {AdaptedTalent[]} input.talents - The adapted talents.
 * @param {AdaptedKnack[]} input.knacks - The adapted knacks.
 * @param {AdaptedSkill[]} input.skills - The adapted skills.
 * @param {AdaptedSpell[]} input.spells - The adapted spells.
 * @param {AdaptedEquipment[]} input.equipment - The adapted equipment.
 * @returns {ItemEntry[]} The item entries.
 */
export function buildItemEntries( input ) {
  const { namegiver, disciplines, paths, questor, talents, knacks, skills, spells, equipment } = input;

  const entries = [ toEntry( "namegiver", { resolved: namegiver } ) ];
  const addAll = ( kind, adaptedItems ) => entries.push( ...adaptedItems.map( adapted => toEntry( kind, adapted ) ) );

  addAll( "discipline", disciplines );
  addAll( "path", paths );

  if ( questor ) {
    entries.push( toEntry( "questor", questor.questor ) );
    entries.push( toEntry( "questorDevotion", questor.devotion, [] ) );
  }

  addAll( "talent", talents );
  addAll( "knack", knacks );
  addAll( "skill", skills );
  addAll( "spell", spells );
  addAll( "equipment", equipment );

  return entries;
}
