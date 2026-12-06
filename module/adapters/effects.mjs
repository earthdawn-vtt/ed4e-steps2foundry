/**
 * @import * from "../_types.mjs";
 * @import * from "./talents.mjs";
 */

/**
 * @typedef AdaptedEffect
 * @property {string} name - The effect's name.
 * @property {string} description - HTML for the effect's `description`.
 * @property {boolean} disabled - Whether the effect is created disabled.
 * @property {EffectChange[]} changes - The changes of the effect.
 */

/**
 * @typedef EffectChange
 * @property {string} key - The change key.
 * @property {number} value - The value to add.
 * @property {"initial"|"derived"|"final"} phase - The phase in which the change is applied.
 */

/**
 * @typedef TalentEffect
 * @property {AdaptedTalent} talent - The talent that gets the effect.
 * @property {AdaptedEffect} effect - The effect, which changes the talent itself.
 */

import { ED4E_SYSTEM_TYPES } from "../config.mjs";
import { EAE_CHANGE_PHASE } from "../parsers/parsing.mjs";
import { escapeHtml, splitCamelCase } from "../utils/string.mjs";

// region Translation tables SecondStep -> ed4e

/** The modifier category whose target is the SecondStep ID of a talent. */
const TALENT_MODIFIER_CATEGORY = "talent";

/** The modifier category whose value is text for the description. */
const TEXT_MODIFIER_CATEGORY = "text";

/** The effect category that awards legend points. It belongs to the LP history, not to the effects. */
const LEGEND_POINTS_AWARD_CATEGORY = "legendPointsAward";

/** The duration of effects that are imported disabled. */
const SHORT_DURATION = "short";

/** The key of the change that raises the level of a talent. */
const TALENT_LEVEL_KEY = "system.level";

// endregion

/**
 * Gets the phase of a change key.
 * @param {string} key - The change key.
 * @returns {"initial"|"derived"|"final"} The phase.
 */
export function getChangePhase( key ) {
  return EAE_CHANGE_PHASE[ key ] ?? "initial";
}

/**
 * Builds the data of an ActiveEffect that applies to its own parent: the actor it is on, or the item it is on.
 * @param {AdaptedEffect} effect
 * @returns {object} The data for `ActiveEffect` creation.
 */
export function toEffectData( effect ) {
  return {
    name:        effect.name,
    type:        ED4E_SYSTEM_TYPES.ActiveEffect.eae,
    description: effect.description,
    disabled:    effect.disabled,
    transfer:    false,
    system:      {
      transferring: { transfer: false },
      changes:      effect.changes.map( change => ( { ...change, type: "add" } ) ),
    },
  };
}

/**
 * Adds each talent effect to the data of its talent, in place, so the effect is created together with the talent.
 * @param {TalentEffect[]} talentEffects
 */
export function addTalentEffects( talentEffects ) {
  for ( const { talent, effect } of talentEffects ) {
    const data = talent.resolved.data;
    data.effects = [ ...( data.effects ?? [] ), toEffectData( effect ) ];
  }
}

/**
 * Keeps one effect entry per Second Step ID: the first active one, or the first one if none is active.
 * @param {ParsedEffect[]} effects
 * @returns {{ unique: ParsedEffect[], duplicates: ParsedEffect[] }}
 */
function deduplicate( effects ) {
  const chosen = new Map();
  for ( const effect of effects ) {
    const id = effect.id.secondStepId;
    if ( !chosen.has( id ) || ( effect.active && !chosen.get( id ).active ) ) chosen.set( id, effect );
  }
  const unique = [ ...chosen.values() ];
  return { unique, duplicates: effects.filter( effect => !unique.includes( effect ) ) };
}

/**
 * Builds the description of an effect: the homebrew description, the text modifiers, and where the effect comes from.
 * @returns {string} HTML.
 */
function buildDescription( effect, homebrew ) {
  const texts = homebrew.modifiers
    .filter( modifier => modifier.category === TEXT_MODIFIER_CATEGORY )
    .map( modifier => String( modifier.modifier ) );
  const paragraphs = [ homebrew.description, ...texts ].filter( text => typeof text === "string" && text !== "" );
  paragraphs.push( _loc( "S2F.Effect.details", {
    source:   _loc( `S2F.Effect.source.${ effect.source }` ),
    duration: _loc( `S2F.Effect.duration.${ homebrew.duration }` ),
  } ) );
  return paragraphs.map( text => `<p>${ escapeHtml( text ) }</p>` ).join( "" );
}

/**
 * Adapts one effect of the character with its homebrew definition. The changes to the actor become one effect on the
 * actor; each `Talent` modifier becomes an effect on that talent.
 * @param {ParsedEffect} effect
 * @param {ParsedHomebrewEffect} homebrew
 * @param {AdaptedTalent[]} adaptedTalents
 * @returns {{ actorEffect: AdaptedEffect|null, talentEffects: TalentEffect[], warnings: string[] }}
 */
function adaptEffect( effect, homebrew, adaptedTalents ) {
  const name = homebrew.name ?? _loc( "S2F.Effect.unnamed" );
  const description = buildDescription( effect, homebrew );
  const disabled = !effect.active || homebrew.duration === SHORT_DURATION;

  const actorChanges = [];
  const talentEffects = [];
  const warnings = [];

  for ( const modifier of homebrew.modifiers ) {
    if ( modifier.category === TEXT_MODIFIER_CATEGORY ) continue;

    const notImported = _loc( "S2F.Effect.warning.modifierNotImported", { modifier: modifier.id, effect: name } );
    if ( typeof modifier.modifier !== "number" ) {
      warnings.push( notImported );
      continue;
    }
    if ( modifier.multipliable && effect.extra === null ) {
      warnings.push( _loc( "S2F.Effect.warning.missingExtra", { modifier: modifier.id, effect: name } ) );
      continue;
    }
    const value = modifier.multipliable ? modifier.modifier * effect.extra : modifier.modifier;

    if ( modifier.category === TALENT_MODIFIER_CATEGORY ) {
      const talent = adaptedTalents.find( adapted => adapted.resolved.secondStepId === modifier.id );
      if ( talent ) {
        const changes = [ { key: TALENT_LEVEL_KEY, value, phase: getChangePhase( TALENT_LEVEL_KEY ) } ];
        talentEffects.push( { talent, effect: { name, description, disabled, changes } } );
      }
      else warnings.push( _loc( "S2F.Effect.warning.unknownTalent", { talent: modifier.id, effect: name } ) );
      continue;
    }

    if ( modifier.key === null ) {
      warnings.push( notImported );
      continue;
    }
    actorChanges.push( { key: modifier.key, value, phase: getChangePhase( modifier.key ) } );
  }

  // Without changes, the actor effect is only kept to show the effect, unless a talent effect already shows it.
  const keepActorEffect = actorChanges.length > 0 || talentEffects.length === 0;
  const actorEffect = keepActorEffect ? { name, description, disabled, changes: actorChanges } : null;
  return { actorEffect, talentEffects, warnings };
}

/**
 * Turns the effects of the export into ActiveEffects. An entry of `Effects` is imported if it points to a homebrew
 * definition; built-in SecondStep effects have no definition in the export and are skipped. Effects that award legend
 * points belong to the LP history and are not imported.
 * @param {ParsedEffect[]} effects - The `Effects` section: which effects the character has.
 * @param {ParsedHomebrewEffect[]} homebrewEffects - The definitions of the homebrew effects.
 * @param {AdaptedTalent[]} adaptedTalents - To find the talent of a `Talent` modifier by its Second Step ID.
 * @returns {{ actorEffects: AdaptedEffect[], talentEffects: TalentEffect[], skipped: SkippedEffect[],
 *   warnings: string[] }}
 */
export function adaptEffects( effects, homebrewEffects, adaptedTalents ) {
  const actorEffects = [];
  const talentEffects = [];
  const skipped = [];
  const warnings = [];

  const definitions = new Map( homebrewEffects.map( homebrew => [ homebrew.id.secondStepId, homebrew ] ) );
  const { unique, duplicates } = deduplicate( effects );

  for ( const effect of unique ) {
    const homebrew = definitions.get( effect.id.secondStepId );
    if ( !homebrew ) {
      skipped.push( { name: splitCamelCase( effect.id.id ), secondStepId: effect.id.secondStepId } );
      continue;
    }
    if ( homebrew.category === LEGEND_POINTS_AWARD_CATEGORY ) continue;

    const adapted = adaptEffect( effect, homebrew, adaptedTalents );
    if ( adapted.actorEffect ) actorEffects.push( adapted.actorEffect );
    talentEffects.push( ...adapted.talentEffects );
    warnings.push( ...adapted.warnings );
  }

  for ( const duplicate of duplicates ) {
    const homebrew = definitions.get( duplicate.id.secondStepId );
    if ( homebrew && homebrew.category !== LEGEND_POINTS_AWARD_CATEGORY ) {
      warnings.push( _loc( "S2F.Effect.warning.duplicate", { effect: homebrew.name ?? _loc( "S2F.Effect.unnamed" ) } ) );
    }
  }

  return { actorEffects, talentEffects, skipped, warnings };
}
