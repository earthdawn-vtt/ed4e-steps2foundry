/**
 * @import { AdaptedCharacter, ParsedExportData } from "../_types.mjs";
 */

import { adaptAttributes } from "../adapters/attributes.mjs";
import { adaptDisciplines } from "../adapters/disciplines.mjs";
import { adaptPaths } from "../adapters/paths.mjs";
import { adaptQuestor } from "../adapters/questor.mjs";
import { adaptTalents } from "../adapters/talents.mjs";
import { adaptKnacks } from "../adapters/knacks.mjs";
import { adaptSkills } from "../adapters/skills.mjs";
import { adaptSpells } from "../adapters/spells.mjs";
import { adaptEquipment } from "../adapters/equipment.mjs";
import { adaptThreads } from "../adapters/threads.mjs";
import { adaptEffects, addTalentEffects, toEffectData } from "../adapters/effects.mjs";
import { adaptLpTracking } from "../adapters/lp-tracking.mjs";
import { applyMatrixGrants } from "../adapters/matrix-grants.mjs";
import { getMatrixEdid } from "../utils/system-settings.mjs";
import { buildActorData, buildLogJournalData } from "./character-data.mjs";
import { buildItemEntries } from "./item-entries.mjs";

/**
 * Runs all adapters on the parsed export and assembles everything needed to create the character.
 * @param {ParsedExportData} parsed - The parsed SecondStep export.
 * @returns {Promise<AdaptedCharacter>} The adapted character.
 */
export async function adaptCharacter( parsed ) {
  const talentsPromise = adaptTalents( parsed.talents );
  const [
    attributesResult,
    disciplineResult,
    pathResult,
    questorResult,
    talentResult,
    knackResult,
    skillResult,
    spellResult,
    equipmentResult,
  ] = await Promise.all( [
    adaptAttributes( parsed.namegiver, parsed.attributes, parsed.meta.attributePoints ),
    adaptDisciplines( parsed.disciplines ),
    talentsPromise.then( ( { talents } ) => adaptPaths( parsed.paths, talents ) ),
    parsed.questor ? adaptQuestor( parsed.questor ) : null,
    talentsPromise,
    talentsPromise.then( ( { talents } ) => adaptKnacks( parsed.knacks, talents ) ),
    adaptSkills( parsed.skills ),
    adaptSpells( parsed.spells ),
    adaptEquipment( parsed.equipment ),
  ] );

  const { unmatched } = applyMatrixGrants(
    equipmentResult.equipment,
    talentResult.matrixGrants,
    talentResult.matrixGrants.length > 0 ? getMatrixEdid() : "matrix",
  );

  const threadResult = adaptThreads(
    parsed.magic,
    talentResult.talents,
    skillResult.skills,
    parsed.basics?.name ?? "",
  );

  const effectResult = adaptEffects( parsed.effects, parsed.homebrewEffects, talentResult.talents );
  addTalentEffects( effectResult.talentEffects );

  const lpResult = adaptLpTracking( parsed.legendPoints, parsed.miscSpentCount );

  return {
    actorData:   {
      ...buildActorData( parsed, attributesResult ),
      effects: effectResult.actorEffects.map( toEffectData ),
    },
    journalData: buildLogJournalData( parsed.basics ),
    entries:     buildItemEntries( {
      namegiver:   attributesResult.namegiver,
      disciplines: disciplineResult.disciplines,
      paths:       pathResult.paths,
      questor:     questorResult,
      talents:     talentResult.talents,
      knacks:      knackResult.knacks,
      skills:      skillResult.skills,
      spells:      spellResult.spells,
      equipment:   equipmentResult.equipment,
      threads:     threadResult.threads,
    } ),
    skippedKnacks:  knackResult.skipped,
    threads:        threadResult.threads,
    skippedMagic:   threadResult.skipped,
    effects:        effectResult.actorEffects,
    talentEffects:  effectResult.talentEffects,
    skippedEffects: effectResult.skipped,
    lpEarnings:     lpResult.earnings,
    warnings:       [ ...threadResult.warnings, ...effectResult.warnings, ...lpResult.warnings ],
    deferred:       {
      matrixGrants: unmatched.length,
    },
  };
}
