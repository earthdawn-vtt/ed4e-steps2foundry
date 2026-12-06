/**
 * @import * from "../_types.mjs";
 * @import * from "./talents.mjs";
 * @import * from "./skills.mjs";
 */

/**
 * @typedef AdaptedThread
 * @property {string} name - The thread's item name.
 * @property {string} patternName - The humanized Magic ID.
 * @property {string} magicId - The full Second Step ID of the Magic entry.
 * @property {"patternItem"|"groupPattern"} threadType
 * @property {number} rank
 * @property {string} description - HTML for `system.description.value`.
 * @property {boolean} active - Whether the effect is enabled.
 * @property {ThreadEffect|null} effect - The effect to create on the thread, or `null`.
 * @property {string} targetLabel - For the report: the stat's name, the ability's name, or `""`.
 */

/**
 * @typedef ThreadEffect
 * @property {string} key - The change key.
 * @property {"owner"|"ability"} transferTarget
 * @property {string} [abilityEdid] - Only for `"ability"`.
 */

import { EAE_CHANGE_PHASE } from "../parsers/parsing.mjs";
import { escapeHtml, splitCamelCase } from "../utils/string.mjs";

// region Translation tables SecondStep -> ed4e

/** The lang key suffix of the label of every stat change key. */
const STAT_LABEL_KEYS = Object.freeze( {
  "system.characteristics.defenses.physical.value": "physicalDefense",
  "system.characteristics.defenses.mystical.value": "mysticalDefense",
  "system.characteristics.defenses.social.value":   "socialDefense",
  "system.characteristics.health.woundThreshold":   "woundThreshold",
  "system.characteristics.armor.mystical.value":    "mysticalArmor",
  "system.durabilityBonus":                         "durability",
} );

/** The Magic ID, without source, of the group true pattern. */
const GROUP_TRUE_PATTERN_ID = "GroupTruePattern";

/** The key of the change that raises the level of an ability. */
const ABILITY_LEVEL_KEY = "system.level";

// endregion

/**
 * Gets the phase of a change key.
 * @param {string} key - The change key.
 * @returns {"initial"|"final"} The phase.
 */
export function getChangePhase( key ) {
  return EAE_CHANGE_PHASE[ key ] ?? "initial";
}

/**
 * Finds the item with the given UID among the adapted talents and skills.
 * @returns {ResolvedItem|undefined}
 */
function findAbility( uid, adaptedTalents, adaptedSkills ) {
  const found = [ ...adaptedTalents, ...adaptedSkills ]
    .find( adapted => adapted.uid !== undefined && adapted.uid !== null && adapted.uid === uid );
  return found?.resolved;
}

/**
 * Builds the effect and label of a thread's target.
 * @returns {{ effect: ThreadEffect|null, targetLabel: string, warning?: string }}
 */
function adaptTarget( target, adaptedTalents, adaptedSkills ) {
  if ( target === null || target === undefined ) return { effect: null, targetLabel: "" };

  if ( typeof target === "string" ) {
    const labelKey = STAT_LABEL_KEYS[ target ];
    return {
      effect:      { key: target, transferTarget: "owner" },
      targetLabel: labelKey ? _loc( `S2F.Thread.stat.${ labelKey }` ) : target,
    };
  }

  const uid = target.secondStepId;
  const ability = findAbility( uid, adaptedTalents, adaptedSkills );
  if ( !ability ) {
    return { effect: null, targetLabel: "", warning: _loc( "S2F.Thread.warning.unknownTarget", { uid } ) };
  }

  // An ability that was synthesized instead of found in a compendium has no EDID to point the effect to.
  const name = ability.data.name;
  const edid = ability.data.system?.edid;
  if ( typeof edid !== "string" || edid === "" ) {
    return { effect: null, targetLabel: name, warning: _loc( "S2F.Thread.warning.targetWithoutEdid", { name } ) };
  }
  return {
    effect:      { key: ABILITY_LEVEL_KEY, transferTarget: "ability", abilityEdid: edid },
    targetLabel: name,
  };
}

/**
 * Turns the `Magic` entries into threads. Entries without threads are skipped, not lost.
 * @param {ParsedMagic[]} magic
 * @param {AdaptedTalent[]} adaptedTalents - To find the EDID of a talent by its UID.
 * @param {AdaptedSkill[]} adaptedSkills - To find the EDID of a skill by its UID.
 * @param {string} actorName
 * @returns {{ threads: AdaptedThread[], skipped: SkippedMagic[], warnings: string[] }}
 */
export function adaptThreads( magic, adaptedTalents, adaptedSkills, actorName ) {
  const threads = [];
  const skipped = [];
  const warnings = [];

  for ( const entry of magic ) {
    const patternName = splitCamelCase( entry.id.id );
    if ( entry.threads.length === 0 ) {
      skipped.push( { name: patternName, secondStepId: entry.id.secondStepId } );
      continue;
    }

    const threadType = entry.id.id === GROUP_TRUE_PATTERN_ID ? "groupPattern" : "patternItem";
    for ( const thread of entry.threads ) {
      if ( !( thread.rank >= 1 ) ) {
        warnings.push( _loc( "S2F.Thread.warning.invalidRank", { pattern: patternName } ) );
        continue;
      }

      const { effect, targetLabel, warning } = adaptTarget( thread.target, adaptedTalents, adaptedSkills );
      if ( warning ) warnings.push( warning );

      threads.push( {
        name:        _loc( "ED.Item.Thread.defaultName", { fromActor: actorName, threadTarget: patternName } ),
        patternName,
        magicId:     entry.id.secondStepId,
        threadType,
        rank:        thread.rank,
        description: `<p>${ escapeHtml( _loc( "S2F.Thread.description", {
          pattern: patternName,
          rank:    thread.rank,
          target:  targetLabel,
        } ) ) }</p>`,
        active: entry.active !== false,
        effect,
        targetLabel,
      } );
    }
  }

  return { threads, skipped, warnings };
}
