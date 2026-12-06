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
 * @import { AdaptedThread } from "../adapters/threads.mjs";
 */

import { DEFAULT_IMAGES, ED4E_SYSTEM_TYPES, MODULE_ID } from "../config.mjs";
import { getChangePhase } from "../adapters/effects.mjs";

/**
 * Builds the entry of an adapted thread. Threads are not resolver results, so the `resolved` is built here.
 * @param {AdaptedThread} thread
 * @returns {ItemEntry}
 */
function toThreadEntry( thread ) {
  const { name, effect, rank, active } = thread;
  const effects = [];
  if ( effect ) {
    const transferring = { transfer: true, target: effect.transferTarget };
    if ( effect.transferTarget === "ability" ) transferring.abilityEdid = effect.abilityEdid;
    effects.push( {
      name,
      type:     ED4E_SYSTEM_TYPES.ActiveEffect.eae,
      disabled: !active,
      transfer: effect.transferTarget === "owner",
      system:   {
        transferring,
        changes: [ { key: effect.key, type: "add", value: rank, phase: getChangePhase( effect.key ) } ],
      },
    } );
  }

  return {
    kind:     "thread",
    resolved: {
      data: {
        name,
        type:   ED4E_SYSTEM_TYPES.Item.thread,
        img:    DEFAULT_IMAGES.thread ?? undefined,
        system: {
          level:       rank,
          threadType:  thread.threadType,
          description: { value: thread.description },
        },
        effects,
        flags: { [ MODULE_ID ]: { secondStep: { magicId: thread.magicId, target: thread.targetLabel } } },
      },
      itemType:     ED4E_SYSTEM_TYPES.Item.thread,
      resolution:   "synthesized",
      secondStepId: thread.magicId,
    },
  };
}

/** Builds the entry of an adapted item. `links` and `lpSpending` are copied if there are any. */
function toEntry( kind, adapted, links = adapted.links ) {
  const entry = { kind, resolved: adapted.resolved };
  if ( links?.length ) entry.links = links;
  if ( adapted.lpSpending ) entry.lpSpending = adapted.lpSpending;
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
 * @param {AdaptedThread[]} [input.threads] - The adapted threads.
 * @returns {ItemEntry[]} The item entries.
 */
export function buildItemEntries( input ) {
  const { namegiver, disciplines, paths, questor, talents, knacks, skills, spells, equipment } = input;
  const threads = input.threads ?? [];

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
  entries.push( ...threads.map( toThreadEntry ) );

  return entries;
}
