/**
 * Generate a parsed source ID for a SecondStep ID.
 * @param {string} secondStepId
 * @param {string} sourcePrefix
 * @returns {ParsedIdSource}
 */
export function idSource( secondStepId, sourcePrefix = "ED4" ) {
  return { id: secondStepId.replace( sourcePrefix, "" ), source: sourcePrefix, secondStepId };
}

/**
 * Creates a stand-in for an item document, as `fromUuid()` or the EDID search return it. `toObject()` returns a fresh
 * deep copy on every call, like the real one.
 * @param {string} type - The item type.
 * @param {object} [data] - More data of the item, like `name` and `system`.
 * @returns {{ type: string, toObject: () => object }} The document.
 */
export function itemDocument( type, data = {} ) {
  const source = { name: "Test Item", system: {}, ...data, type };
  return { type, toObject: () => structuredClone( source ) };
}

/**
 * Creates a resolved item, as the resolver returns it.
 * @param {string} secondStepId - The Second Step ID.
 * @param {string} itemType - The item type.
 * @param {object} [overrides] - Properties of the resolved item to replace, like `data` or `resolution`.
 * @returns {ResolvedItem} The resolved item. Its name is the Second Step ID.
 */
export function resolvedItem( secondStepId, itemType, overrides = {} ) {
  return {
    data:       { name: secondStepId, type: itemType, system: {} },
    resolution: "uuid",
    secondStepId,
    itemType,
    ...overrides,
  };
}

/**
 * Creates an adapted equipment item.
 * @param {string} secondStepId - The Second Step ID.
 * @param {string} [itemType] - The item type.
 * @param {object} [system] - The `system` data of the item.
 * @returns {AdaptedEquipment} The adapted equipment.
 */
export function adaptedEquipment( secondStepId, itemType = "equipment", system = {} ) {
  return {
    resolved: resolvedItem( secondStepId, itemType, { data: { name: secondStepId, type: itemType, system } } ),
  };
}

/**
 * Creates an adapted talent.
 * @param {string} secondStepId - The Second Step ID of the talent.
 * @param {object} [system] - The `system` data of the talent, for example `{ edid: "arcane-mutterings" }`.
 * @param {string} [uid] - The UID of the parsed talent.
 * @returns {AdaptedTalent} The adapted talent.
 */
export function adaptedTalent( secondStepId, system = {}, uid = undefined ) {
  return {
    resolved: resolvedItem( secondStepId, "talent", { data: { name: secondStepId, type: "talent", system } } ),
    uid,
  };
}

/**
 * Creates an adapted skill.
 * @param {string} secondStepId - The Second Step ID of the skill.
 * @param {object} [system] - The `system` data of the skill.
 * @param {string} [uid] - The UID of the parsed skill.
 * @returns {AdaptedSkill} The adapted skill.
 */
export function adaptedSkill( secondStepId, system = {}, uid = undefined ) {
  return {
    resolved: resolvedItem( secondStepId, "skill", { data: { name: secondStepId, type: "skill", system } } ),
    uid,
  };
}

/**
 * Creates a parsed thread.
 * @param {object} [overrides] - Properties to replace.
 * @returns {ParsedThread} The thread.
 */
export function parsedThread( overrides = {} ) {
  return { rank: 2, target: "system.characteristics.defenses.mystical.value", ...overrides };
}

/**
 * Creates a parsed magic entry.
 * @param {object} [overrides] - Properties to replace.
 * @returns {ParsedMagic} The magic entry.
 */
export function parsedMagic( overrides = {} ) {
  return {
    id:      idSource( "ED4CorePatternItem" ),
    threads: [ parsedThread() ],
    target:  undefined,
    active:  true,
    ...overrides,
  };
}

/**
 * Creates an adapted thread.
 * @param {object} [overrides] - Properties to replace.
 * @returns {AdaptedThread} The thread.
 */
export function adaptedThread( overrides = {} ) {
  return {
    name:        "Thread",
    patternName: "Core Pattern Item",
    magicId:     "ED4CorePatternItem",
    threadType:  "patternItem",
    rank:        2,
    description: "<p>Thread</p>",
    active:      true,
    effect:      { key: "system.characteristics.defenses.mystical.value", transferTarget: "owner" },
    targetLabel: "Mystic Defense",
    ...overrides,
  };
}

/**
 * Creates a parsed knack.
 * @param {object} [overrides] - Properties to replace.
 * @returns {ParsedKnack} The knack.
 */
export function parsedKnack( overrides = {} ) {
  return { id: idSource( "ED4TestKnack" ), attribute: "per", ...overrides };
}

/**
 * Creates a matrix grant.
 * @param {object} [overrides] - Properties to replace.
 * @returns {MatrixGrant} The grant.
 */
export function matrixGrant( overrides = {} ) {
  return {
    equipmentSecondStepId: "ED4TestStaff",
    spellSecondStepId:     "ED4WCatchSpell",
    level:                 6,
    matrixId:              "StandardMatrix",
    ...overrides,
  };
}
/**
 * Creates a parsed effect modifier.
 * @param {object} [overrides] - Properties to replace.
 * @returns {ParsedEffectModifier} The modifier.
 */
export function parsedEffectModifier( overrides = {} ) {
  return {
    category:     "combat",
    id:           "MlAtk",
    key:          "system.globalModifiers.allCloseAttacks.value",
    modifier:     5,
    multipliable: false,
    raisable:     undefined,
    ...overrides,
  };
}

/**
 * Creates a parsed homebrew effect definition.
 * @param {object} [overrides] - Properties to replace.
 * @returns {ParsedHomebrewEffect} The definition.
 */
export function parsedHomebrewEffect( overrides = {} ) {
  return {
    id:          idSource( "effect-uuid", "" ),
    name:        "Custom effect",
    description: "description",
    duration:    "long",
    category:    "custom",
    modifiers:   [ parsedEffectModifier() ],
    ...overrides,
  };
}

/**
 * Creates a parsed entry of the `Effects` section.
 * @param {object} [overrides] - Properties to replace.
 * @returns {ParsedEffect} The effect entry.
 */
export function parsedEffect( overrides = {} ) {
  return {
    id:       idSource( "effect-uuid", "" ),
    active:   true,
    lp:       0,
    extra:    0,
    source:   "self",
    category: "custom",
    ...overrides,
  };
}
