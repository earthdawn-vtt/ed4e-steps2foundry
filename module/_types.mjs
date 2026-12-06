/**
 * @import * from "./parsers/export-types.mjs";
 * @import * from "./parsers/parsing.mjs";
 * @import * from "./importers/report.mjs";
 */

// region General Types

/**
 * Text content that represents HTML text.
 * @typedef {string} HtmlContent
 */

/**
 * A unique identifier for an entity (like a talent or skill) in the second step character sheet.
 * Follows UUID v4.
 * @typedef {string} UUID
 */

/**
 * A field value that represents a number but might be stored as a string.
 * @typedef {string|number} NumberValue
 */

/**
 * A two-letter code for a language following ISO 639.
 * @typedef {string} LanguageCode
 */

/**
 * The 3-letter abbreviation of an attribute.
 * @typedef {"dex"|"str"|"tou"|"per"|"wil"|"cha"} AttributeAbbreviation
 */

// endregion

// region SecondStep

// region Export Types

/**
 * @typedef SecondStepExportQuestor
 * @property {string} Doctrine - The ID of the passion of this questor.
 * @property {SecondStepExportDevotion[]} Ranks - The devotions for each rank.
 * @property {NumberValue} Rank - The level of the questor.
 * @property {NumberValue} devotionPoints - The number of current devotion points.
 * @property {NumberValue} questorDevotionStep - The step of the "Questor" devotion.
 */

/**
 * @typedef SecondStepExport
 * @property {SecondStepExportBasics} Basic - Basic information about the character.
 * @property {string} Race - Id of the namegiver of the character.
 * @property {number} attributePoints - Number of attribute points to spend on character creation.
 * @property {SecondStepExportAttributes} Attributes - Attribute data.
 * @property {number|null} LegendPoints - Amount of total Legend Points this character has.
 * @property {[]} MiscSpent - n/a.
 * @property {SecondStepExportDiscipline[]} Disciplines - Discipline data.
 * @property {SecondStepExportPath[]} Paths - Path data.
 * @property {SecondStepExportTalent[]} Talents - Talent data.
 * @property {SecondStepExportKnack[]} Knacks - Knack data.
 * @property {SecondStepExportSkill[]} Skills - Skill data.
 * @property {SecondStepExportSpell[]} Spells - Spell data.
 * @property {SecondStepExportEquipment[]} Equipment - Equipment data.
 * @property {SecondStepExportOptions} Options - Second Step Settings for this character.
 * @property {NumberValue} Damage - How much damage this character currently has.
 * @property {NumberValue} Wounds - How many wounds this character currently has.
 * @property {string} PortraitURL - URL to the selected portrait image.
 * @property {SecondStepExportQuestor} Questor - The questor data for this character.
 * @property {NumberValue} StepsVersion - The version of the Second Step app.
 * @property {SecondStepExportMagic[]} Magic - All magic effects currently active.
 * @property {object} UIOptions - Additional options for the Second Step UI. Irrelevant for us here.
 * @property {SecondStepExportEffectUIData[]} Effects - All effects that are currently active, as shown in the UI.
 * @property {LanguageCode} Language - The language of the character.
 * @property {NumberValue} Theme - The theme of the Second Step UI.
 * @property {SecondStepExportHomebrew} Homebrew - The homebrew data for this character.
 */

// endregion

// endregion

// region Steps2Foundry

// region Parsed Types

/**
 * The normalized form of {@link SecondStepExportEquipmentType}.
 * @typedef {
 * "accomodation"
 * |"adventuring"
 * |"armor"
 * |"bloodCharm"
 * |"bloodInk"
 * |"clothing"
 * |"healingAidPotion"
 * |"healingAid"
 * |"magic"
 * |"meleeWeapon"
 * |"missileWeapon"
 * |"missile"
 * |"mount"
 * |"provender"
 * |"runeTattoo"
 * |"shield"
 * |"threadItem"
 * |"thrown"
 * |"tradeServices"
 * |"transport"
 * |"valuable"
 * } NormalizedEquipmentType
 */

/**
 * A normalized value for a {@link SecondStepExportBasics} string property, stripped of sentinels.
 * @typedef ParsedIdSource
 * @property {string} id - The canonical ID of the entity.
 * @property {SecondStepExportSourceTag} source - The source tag of the entity.
 * @property {string} secondStepId - The original ID of the entity, as exported from the Second Step app.
 */

/**
 * @typedef ParsedBasics
 * @property {NormalizedStringValue} name - Name of the character.
 * @property {NormalizedStringValue} player - Player of the character.
 * @property {NormalizedStringValue} gender - Gender of the character.
 * @property {NormalizedStringValue} age - Age of the character.
 * @property {NormalizedStringValue} height - Height of the character.
 * @property {NormalizedStringValue} weight - Weight of the character.
 * @property {NormalizedStringValue} hair - Hair of the character.
 * @property {NormalizedStringValue} skin - Skin of the character.
 * @property {NormalizedStringValue} eyes - Eyes of the character.
 * @property {NormalizedStringValue} passion - Passion of the character.
 * @property {NormalizedStringValue} traits - Traits of the character.
 * @property {NormalizedHtmlContent} description - Description of the character as HTML text.
 * @property {NormalizedHtmlContent} logText - Player's log as HTML text.
 */

/**
 * @typedef ParsedAttributes
 * @property {number} buildPoints - Number of attribute points spend on this attribute during character creation.
 * @property {number} increases - Number of additional increases for this attribute.
 */

/**
 * @typedef ParsedOptionalTalent
 * @property {ParsedIdSource} id - ID of the talent.
 * @property {number} circle - The circle of the corresponding discipline at which this talent was learned.
 */

/**
 * @typedef ParsedDiscipline
 * @property {ParsedIdSource} id - ID of the discipline.
 * @property {number} circle - The current circle of the discipline.
 * @property {number} order - The place in the order in which multiple disciplines were learned.
 * @property {number} startedAt - The circle of the primary discipline (#Order = 0) this discipline was learned at.
 * @property {ParsedOptionalTalent[]} optionalTalentsChosen - Optional talents that were learned in this discipline.
 */

/**
 * @typedef ParsedTalentRank
 * @property {number} rank - The rank level this is about.
 * @property {number} lpCost - The number of legend points it cost to raise the talent to the given `rank`.
 */

/**
 * @typedef ParsedTalentSource
 * @property {NormalizedTalentSourceType} type - The type of the source of the talent, if not a discipline or optional talent.
 * @property {ParsedIdSource} id - The ID of the source of the talent.
 */

/**
 * @typedef ParsedTalent
 * @property {ParsedIdSource} id - ID of the talent.
 * @property {number} order - The order in which the talent was learned.
 * @property {number} rank - The rank of the talent.
 * @property {number} freeRanks - The number of ranks that were assigned for free at character creation.
 * @property {ParsedIdSource} source - The ID of the entity that provides the talent, e.g., disciplines, namegiver, item, or effect.
 * @property {ParsedTalentSource[]} sources - The IDs of the sources of the talent.
 * @property {ParsedIdSource[]} disciplineIds - The IDs of every discipline in which this talent can be learned in.
 * Empty for talents not tied to any discipline (like path-/item-/effect-granted talents).
 * @property {number[]} circles - The circles of each discipline in {@link disciplineIds}, at the same index.
 * @property {NormalizedTalentType} type - The type of the talent.
 * @property {NumberValue} lpCostTier - The tier on which the legend point cost for raising this talent is based on.
 * Mapping Novice, Journeyman, Warden, Master to 0 through 3. Free talents are mapped to -1.
 * @property {ParsedTalentRank[]} ranks - The ranks of this talent.
 * @property {UUID|null} uid - The unique ID of this talent.
 * @property {number} lpCost - The total legend point cost for the talent on its current rank.
 * @property {ParsedIdSource} [spell] - The ID of the spell that is attuned to this talent if it is a matrix.
 * @property {ParsedIdSource} [path] - The ID of the path this talent belongs to.
 * @property {number} [pathRank] - The rank of the path at which this talent was learned.
 * @property {number} [bonusRank] - How many ranks this talent gets as a bonus on its rank.
 */

/**
 * @typedef ParsedKnack
 * @property {ParsedIdSource} id - ID of the knack.
 * @property {AttributeAbbreviation|null} attribute - The attribute the knack is based on, or `null` if the
 * SecondStep export used a sentinel (e.g. `"&nbsp;"`) that does not map to a known attribute.
 */

/**
 * @typedef ParsedSkill
 * @property {ParsedIdSource} id - ID of the skill.
 * @property {number} rank - The rank of the skill.
 * @property {number} freeRanks - The number of ranks that were assigned for free at character creation.
 * @property {number} lpCost - The legend points spent on the skill; 0 if missing.
 * @property {NormalizedSkillCategory} category - The category of the skill.
 * @property {UUID} uid - The unique ID of this skill.
 * @property {string|null} attribute - The attribute the skill is based on, if any. As the 3-letter lowercase abbreviation.
 * @property {string|null} name - The name of the skill. Used for Knowledge and Artisan Skills, which need further definition.
 */

/**
 * @typedef ParsedSpell
 * @property {ParsedIdSource} id - ID of the spell.
 * @property {number} index - Sort index in order of when the spell was selected/learned.
 */

/**
 * @typedef ParsedEquipment
 * @property {ParsedIdSource} id - ID of the equipment.
 * @property {number} amount - How much or many of this the character has.
 * @property {boolean} inUse - Whether this equipment is currently in use.
 * @property {NormalizedEquipmentType} type - The type of the equipment.
 * @property {number} [damageStep] - The damage step for weapons, if applicable.
 * @property {number} [timesForgedPhysical] - The number of times this shield or armor was forged for its physical value, if applicable.
 * @property {number} [timesForgedMystical] - The number of times this shield or armor was forged for its mystical value, if applicable.
 * @property {number} [timesForged] - The number of times this weapon was forged, if applicable.
 * @property {number} [rank] - The rank of the equipment, if applicable. For example, the rank of the thread to a thread item.
 * @property {number} [lpCost] - The number of legend points spent on this equipment, if applicable.
 */

/**
 * @typedef ParsedPath
 * @property {ParsedIdSource} id - ID of the path.
 * @property {number} rank - The rank of the path.
 * @property {ParsedIdSource} linked - The ID of the discipline this path is linked to.
 * @property {ParsedIdSource[]} grantedTalents - The IDs of the talents that are granted by this path.
 */

/**
 * @typedef ParsedDevotion
 * @property {ParsedIdSource} id - The ID of the devotion.
 * @property {number} rank - The rank of the devotion.
 * @property {QuestorDevotionTier} tier - The tier of the devotion.
 */

/**
 * @typedef ParsedQuestor
 * @property {ParsedIdSource} passionId - ID of the questor.@property {string} Doctrine - The ID of the passion of this questor.
 * @property {ParsedDevotion[]} devotions - The devotions for each rank.
 * @property {number} rank - The level of the questor.
 * @property {number} devotionPoints - The number of current devotion points.
 * @property {number} questorDevotionStep - The step of the "Questor" devotion.
 */

/**
 * @typedef ParsedThread
 * @property {number} rank - The rank of the thread.
 * @property {MappedSecondStepThreadTarget} target - What the thread targets.
 */

/**
 * All kinds of things with magical effects, like threads to patterns, blood promises, and so on.
 * @typedef ParsedMagic
 * @property {ParsedIdSource} id - The ID of the magic.
 * @property {ParsedThread[]} [threads] - The active threads that are attached to this magic.
 * @property {MappedSecondStepThreadTarget|ParsedIdSource|null}  [target] - What the magic targets.
 * @property {boolean} active - Whether this magic is currently active and its effects applied.
 */

/**
 * @typedef ParsedEffect
 * @property {ParsedIdSource} id - The ID or UUID of the entity that causes the effect.
 * @property {boolean} active - Whether the effect is currently active.
 * @property {number} [lp] - How much LP this effect costs or gives.
 * @property {number|null} extra - The numeric modifier of this effect, like the number to add to the rank of a talent.
 * `null` if it is missing or not a number.
 * @property {NormalizedEffectSource} source - Whether this effect comes from the character itself or from an external source.
 * @property {NormalizedEffectCategory} category - The category of the effect.
 */

/**
 * @typedef ParsedEffectModifier
 * @property {NormalizedEffectModifierCategory} category - The category of the modifier.
 * @property {SecondStepExportCombatEffectTarget|SecondStepExportHealthEffectTarget|SecondStepExportAttributeStepEffectTarget|string} id - The target of the
 * modifier depending on the category. Can be an ability ID.
 * @property {string|null} key - The EAE actor change key of the target, or `null` if ed4e has none (like for an
 * ability ID, `Text`, `LP` or `UaAtk`).
 * @property {number|string} modifier - The modifier value.
 * @property {boolean} [multipliable] - Whether the modifier can be multiplied.
 * @property {boolean} [raisable] - Whether the extra talent's rank can be raised with LP.'
 */

/**
 * @typedef ParsedHomebrewEffect
 * @property {ParsedIdSource} id - The ID of the effect.
 * @property {NormalizedStringValue} name - The generic name of the effect.
 * @property {NormalizedStringValue} description - The custom description of the effect.
 * @property {NormalizedEffectDuration} duration - The duration of the effect.
 * @property {NormalizedEffectCategory} category - The category of the effect.
 * @property {ParsedEffectModifier[]} modifiers - The modifiers of the effect.
 */

/**
 * @typedef ParsedMetaData
 * @property {number} stepsVersion - The version of the Second Step app.
 * @property {string} edition - The edition used for the Step/Dice table.
 * @property {LanguageCode} language - The language used in the app.
 * @property {number} attributePoints - The number of attribute points available to spend on character creation.
 * @property {SecondStepExportOptions} options - The Second Step Settings for this character.
 */

/**
 * @typedef ParsedExportData
 * @property {ParsedMetaData} meta - Metadata about the character and the Second Step app.
 * @property {ParsedBasics} basics - Basic information about the character.
 * @property {string|null} portraitUrl - URL to the selected portrait image.
 * @property {ParsedIdSource} namegiver - The namegiver of the character.
 * @property {ParsedAttributes} attributes - Attribute data.
 * @property {ParsedDiscipline[]} disciplines - Discipline data.
 * @property {ParsedPath[]} paths - Path data.
 * @property {ParsedQuestor|null} questor - Questor data, or `null` if this character is not a questor.
 * @property {ParsedTalent[]} talents - Talent data.
 * @property {ParsedKnack[]} knacks - Knack data.
 * @property {ParsedSkill[]} skills - Skill data.
 * @property {ParsedSpell[]} spells - Spell data.
 * @property {ParsedEquipment[]} equipment - Equipment data.
 * @property {ParsedMagic[]} magic - All magic effects currently active.
 * @property {ParsedEffect[]} effects - All effects that are currently active, as shown in the UI.
 * @property {ParsedHomebrewEffect[]} homebrewEffects - The homebrew data for this character.
 * @property {number} damage - How much damage this character currently has.
 * @property {number} wounds - How many wounds this character currently has.
 * @property {number} legendPoints - Amount of total Legend Points this character has.
 * @property {number} miscSpentCount - The number of entries in `MiscSpent`, which is not imported.
 */

// endregion

// region Import

/**
 * @typedef {
 *   "namegiver"
 *   | "discipline"
 *   | "path"
 *   | "questor"
 *   | "questorDevotion"
 *   | "talent"
 *   | "knack"
 *   | "skill"
 *   | "spell"
 *   | "equipment"
 *   | "thread"
 * } ItemEntryKind
 */

/**
 * @typedef ItemLinkTarget
 * @property {string[]} kinds - The entry kinds the target may have, in order of preference.
 * @property {string} secondStepId - The Second Step ID of the target.
 */

/**
 * An item (the owner) gets an update key set to the real ID of another item (the target).
 * @typedef ItemLink
 * @property {string} path - The update key on the owner, e.g. `"system.matrix.spells"`.
 * @property {ItemLinkTarget} target - The item whose real ID is written to `path`.
 * @property {boolean} [asArray] - Write `[ id ]` instead of `id`, for set-valued fields.
 * @property {Record<string, unknown>} [extra] - More update data that belongs to this link, written with it, e.g.
 * `{ "system.source.atLevel": 2 }`. Only written if the link itself could be made.
 */

/**
 * @typedef ItemEntry
 * @property {ItemEntryKind} kind - What kind of SecondStep entity this entry was made from.
 * @property {import("./resolvers/item-resolver.mjs").ResolvedItem} resolved - The resolved item.
 * @property {ItemLink[]} [links] - The links to other items, by Second Step ID. Left out if there are none.
 * @property {import("./adapters/lp-tracking.mjs").LpSpending} [lpSpending] - The legend points spent on the item.
 * Left out if there are none.
 */

/**
 * Parts of the SecondStep export that are parsed but not imported yet.
 * @typedef {"matrixGrants"} DeferredSection
 */

/**
 * @typedef SkippedKnack
 * @property {string} name - The humanized name of the knack, for the report.
 * @property {string} secondStepId - The full Second Step ID of the knack.
 */

/**
 * @typedef SkippedMagic
 * @property {string} name - The humanized Magic ID, for the report.
 * @property {string} secondStepId - The full Second Step ID of the magic entry.
 */

/**
 * @typedef SkippedEffect
 * @property {string} name - The humanized ID of a built-in Second Step effect, for the report.
 * @property {string} secondStepId - The full Second Step ID of the effect.
 */

/**
 * @typedef AdaptedCharacter
 * @property {object} actorData - The payload for `Actor.create`.
 * @property {object|null} journalData - The payload for `JournalEntry.create`, or `null` if there is no log.
 * @property {ItemEntry[]} entries - All items to embed in the actor, in creation order.
 * @property {SkippedKnack[]} skippedKnacks - The knacks that were not imported.
 * @property {import("./adapters/threads.mjs").AdaptedThread[]} threads - The threads that were created.
 * @property {SkippedMagic[]} skippedMagic - The magic entries without threads, which were not imported.
 * @property {import("./adapters/effects.mjs").AdaptedEffect[]} effects - The effects created on the actor.
 * @property {import("./adapters/effects.mjs").TalentEffect[]} talentEffects - The effects created on talents.
 * @property {SkippedEffect[]} skippedEffects - The built-in effects, which were not imported.
 * @property {object[]} lpEarnings - The data for `system.lp.earnings`, written after the items are created.
 * @property {string[]} warnings - Things the user should check, from the thread, effect and LP adapters.
 * @property {Record<DeferredSection, number>} deferred - How much of each deferred section was found. For
 * `legendPoints`, the number is the amount of legend points.
 */

/**
 * @typedef ImportReport
 * @property {string} characterName - The name of the imported character.
 * @property {number} itemCount - The number of items embedded in the actor.
 * @property {{ uuid: number, edid: number, synthesized: number }} resolutions - How many items were resolved by
 * each method.
 * @property {ImportReportItem[]} unresolved - Items that could not be resolved and need review.
 * @property {SkippedKnack[]} skippedKnacks - The knacks that were not imported.
 * @property {number} threads - The number of threads that were created.
 * @property {{ pattern: string, rank: number, target: string }[]} wovenLater - The created threads, which still
 * have to be woven to a pattern by hand.
 * @property {SkippedMagic[]} skippedMagic - The magic entries that were not imported.
 * @property {boolean} abilityEffects - Whether any thread has an effect on a talent or skill.
 * @property {{ name: string, talent?: string }[]} effects - The created effects; `talent` is the name of the talent
 * an effect is on, if it is not on the actor.
 * @property {SkippedEffect[]} skippedEffects - The built-in effects that were not imported.
 * @property {{ earned: number, spent: number }} lp - The legend points in the LP history: earned, and spent on talents
 * and skills.
 * @property {string[]} warnings - Things the user should check.
 * @property {{ section: DeferredSection, count: number }[]} deferred - Sections that were not imported, with
 * a count above 0.
 */

// endregion

// endregion
