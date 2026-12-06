/**
 * Shared configuration. Everything here is used by more than one part of the module. Vocabulary that has only
 * one user lives next to that user.
 */

export const MODULE_ID = "ed4e-steps2foundry";

/** The Actor and Item types of the ed4e system that this module writes. */
export const ED4E_SYSTEM_TYPES = Object.freeze( {
  Actor: Object.freeze( {
    character: "character",
    pc:        "character",
  } ),
  Item: Object.freeze( {
    armor:         "armor",
    discipline:    "discipline",
    equipment:     "equipment",
    knackAbility:  "knackAbility",
    knackKarma:    "knackKarma",
    knackManeuver: "knackManeuver",
    path:          "path",
    shield:        "shield",
    skill:         "skill",
    spell:         "spell",
    spellKnack:    "spellKnack",
    talent:        "talent",
    thread:        "thread",
    weapon:        "weapon",
  } ),
  ActiveEffect: Object.freeze( {
    eae: "eae",
  } ),
} );

/** Images for items that had to be synthesized because no matching item exists. */
export const DEFAULT_IMAGES = {
  Synthesized: {
    coin:       "icons/commodities/currency/coins-assorted-mix-silver.webp",
    discipline: "icons/tools/hand/hammer-construction-claw.webp",
    equipment:  "icons/containers/bags/sack-canvas-grey.webp",
    knack:      "icons/magic/symbols/star-yellow-orange.webp",
    path:       "icons/environment/wilderness/terrain-river-road-gray.webp",
    skill:      "icons/skills/trades/smithing-anvil-brown.webp",
    spell:      "icons/magic/symbols/runes-triangle-orange.webp",
    talent:     "icons/magic/nature/dreamcatcher-green.webp",
    thread:     "icons/skills/trades/textiles-knitting-yarn-red.webp",
  },
};
