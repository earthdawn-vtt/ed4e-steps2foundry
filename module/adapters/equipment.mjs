/**
 * @import * from "../_types.mjs";
 * @import * from "../resolvers/item-resolver.mjs";
 */


/**
 * @typedef AdaptedEquipment
 * @property {ResolvedItem} resolved - The resolved item, with the item type appropriate data set.
 * @property {string} [matrixSpellSecondStepId] - The SecondStep ID of the spell attuned to this item, if it is a
 * matrix. Set by {@link applyMatrixGrants}.
 */

import { resolveItem } from "../resolvers/item-resolver.mjs";
import { DEFAULT_IMAGES, ED4E_SYSTEM_TYPES } from "../config.mjs";

// region Translation tables SecondStep -> ed4e

/**
 * The types of equipments in a Second Step Export, normalized to parsed types.
 * @type {Readonly<Record<string, NormalizedEquipmentType>>}
 */
export const NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES = Object.freeze( {
  accommodation:    "accomodation",
  adventuring:      "adventuring",
  armor:            "armor",
  bloodCharm:       "bloodCharm",
  bloodInk:         "bloodInk",
  clothing:         "clothing",
  healingAidPotion: "healingAidPotion",
  healingAid:       "healingAid",
  magic:            "magic",
  meleeWeapon:      "meleeWeapon",
  missileWeapon:    "missileWeapon",
  missile:          "missile",
  mount:            "mount",
  provender:        "provender",
  runeTattoo:       "runeTattoo",
  shield:           "shield",
  threadItem:       "threadItem",
  thrown:           "thrown",
  tradeServices:    "tradeServices",
  transport:        "transport",
  valuable:         "valuable",
} );

/**
 * The IDs of coinage in Second Step.
 * @type {Readonly<{copper: string, gold: string, silver: string}>}
 */
const SECOND_STEP_COINAGE_IDS = Object.freeze( {
  copper: "copper",
  gold:   "gold",
  silver: "silver",
} );

/**
 * Translates a normalized SecondStep equipment type to an item system type in ed4e.
 * @satisfies {Readonly<Record<string, string>>}
 */
const EQUIPMENT_TYPE_FROM_SECOND_STEP_TYPE = Object.freeze( {
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.accommodation ]:    ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.adventuring ]:      ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.armor ]:            ED4E_SYSTEM_TYPES.Item.armor,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.bloodCharm ]:       ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.bloodInk ]:         ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.clothing ]:         ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.healingAidPotion ]: ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.healingAid ]:       ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.magic ]:            ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.meleeWeapon ]:      ED4E_SYSTEM_TYPES.Item.weapon,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.missileWeapon ]:    ED4E_SYSTEM_TYPES.Item.weapon,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.missile ]:          ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.mount ]:            ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.provender ]:        ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.runeTattoo ]:       ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.shield ]:           ED4E_SYSTEM_TYPES.Item.shield,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.threadItem ]:       ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.thrown ]:           ED4E_SYSTEM_TYPES.Item.weapon,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.tradeServices ]:    ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.transport ]:        ED4E_SYSTEM_TYPES.Item.equipment,
  [ NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.valuable ]:         ED4E_SYSTEM_TYPES.Item.equipment,
} );

/**
 * The ed4e item status for equipped items.
 * @type {string}
 */
const ED4E_ITEM_STATUS_EQUIPPED = "equipped";

/**
 * Translates an item type of an `inUse` SecondStep item to the ed4e `itemStatus`.
 * Weapons are left out since they use their own mapping because of their `wieldingType`.
 * @satisfies {Readonly<Record<string, string>>}
 */
const IN_USE_ITEM_STATUS_BY_ITEM_TYPE = Object.freeze( {
  [ ED4E_SYSTEM_TYPES.Item.armor ]:     ED4E_ITEM_STATUS_EQUIPPED,
  [ ED4E_SYSTEM_TYPES.Item.equipment ]: ED4E_ITEM_STATUS_EQUIPPED,
  [ ED4E_SYSTEM_TYPES.Item.shield ]:    ED4E_ITEM_STATUS_EQUIPPED,
} );

// endregion

/**
 * The item types a thread item can resolve to.
 * @type {readonly string[]}
 */
const THREAD_ITEM_TYPES = Object.freeze( [
  ED4E_SYSTEM_TYPES.Item.weapon,
  ED4E_SYSTEM_TYPES.Item.armor,
  ED4E_SYSTEM_TYPES.Item.shield,
  ED4E_SYSTEM_TYPES.Item.equipment,
] );

/**
 * Builds a minimal equipment item data object to use as the last-resort fallback if the equipment cannot be resolved
 * via the lookup tables or edid.
 * @param {ParsedEquipment} equipment - The parsed equipment to synthesize a fallback for.
 * @param {string} systemType - The ed4e system type of the equipment to synthesize.
 * @returns {object} The synthesized equipment item data.
 */
function synthesizeEquipment( equipment, systemType ) {
  return {
    name:   equipment.id.id,
    type:   systemType,
    img:    DEFAULT_IMAGES.Synthesized.equipment,
    system: {
      amount:     equipment.amount ?? 1,
    },
  };
}

/**
 * Whether the parsed Second Step equipment counts as a coin.
 * @param {ParsedEquipment} equipment
 * @returns {boolean}
 */
function isCoin( equipment ) {
  return equipment.type === NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.valuable
    && Object.values( SECOND_STEP_COINAGE_IDS ).includes( equipment.id.id.toLowerCase() );
}

/**
 * Create an equipment representing the given coinage.
 * @param {ParsedEquipment} equipment
 * @returns {ResolvedItem}
 */
function buildCoin( equipment ) {
  const denomination = SECOND_STEP_COINAGE_IDS[ equipment.id?.id.toLowerCase() ];
  const data = {
    img:    DEFAULT_IMAGES.Synthesized.coin,
    name:   _loc( `S2F.Synthesized.Name.Coin.${ denomination }` ),
    system: {
      amount: equipment.amount,
      price:  {
        value: 1,
        denomination,
      },
    },
    type: ED4E_SYSTEM_TYPES.Item.equipment,
  };

  return {
    data,
    resolution:   "synthesized",
    secondStepId: equipment.id.secondStepId,
    itemType:     ED4E_SYSTEM_TYPES.Item.equipment,
  };
}

/**
 * Determine the item status for ed4e from the Second Step use status.
 * @param {string} itemType The system type of the item.
 * @param {boolean} inUse Whether the item is currently used, according to the parsed Second Step export.
 * @param {string} [wieldingType] The ed4e wielding type of the resolved item, if it is a weapon.
 * @returns {string} The appropriate item status for the type of equipment and use status.
 */
function getItemStatus( itemType, inUse, wieldingType ) {
  if ( !inUse ) return "carried";
  if ( itemType === ED4E_SYSTEM_TYPES.Item.weapon ) return wieldingType || "mainHand";
  return IN_USE_ITEM_STATUS_BY_ITEM_TYPE[ itemType ];
}

/**
 * Sets the forge bonuses in the resolved data based on the parsed data. Modifies `resolvedData` directly.
 * @param {object} resolvedData The {@link ResolvedItem#data} from the resolved equipment.
 * @param {string} itemType The system type of the equipment.
 * @param {ParsedEquipment} parsedEquipment The original parsed equipment.
 */
function applyForging( resolvedData, itemType, parsedEquipment ) {
  switch ( itemType ) {
    case ED4E_SYSTEM_TYPES.Item.armor: {
      const { system } = resolvedData;
      if ( parsedEquipment.timesForgedPhysical ) {
        const physical = system.physical ??= {};
        physical.forgeBonus = parsedEquipment.timesForgedPhysical;
      }
      if ( parsedEquipment.timesForgedMystical ) {
        const mystical= system.mystical ??= {};
        mystical.forgeBonus = parsedEquipment.timesForgedMystical;
      }
      break;
    }
    case ED4E_SYSTEM_TYPES.Item.weapon: {
      resolvedData.system.forgeBonus = parsedEquipment.timesForged ?? resolvedData.system.forgeBonus;
      break;
    }
  }
}

/**
 * Resolve every equipment from the parsed export into the different item types. Thread items resolve against every
 * type of physical item, as a thread item can be a weapon, armor, shield, or other equipment.
 * @param {ParsedEquipment[]} equipments - The parsed equipment from {@link parseSecondStepExport}.
 * @returns {Promise<{ equipment: AdaptedEquipment[] }>} The resolved equipment items.
 */
export async function adaptEquipment( equipments ) {
  const adaptedEquipments = await Promise.all( equipments.map( async ( equipment ) => {
    if ( isCoin( equipment ) ) return { resolved: buildCoin( equipment ) };

    const isThreadItem = equipment.type === NORMALIZED_SECOND_STEP_EQUIPMENT_TYPES.threadItem;
    const systemType = EQUIPMENT_TYPE_FROM_SECOND_STEP_TYPE[ equipment.type ]
      ?? ED4E_SYSTEM_TYPES.Item.equipment;
    const itemTypes = isThreadItem ? THREAD_ITEM_TYPES : systemType;
    const resolved = await resolveItem(
      equipment.id,
      itemTypes,
      () => synthesizeEquipment( equipment, systemType ),
    );

    resolved.data.system.amount = equipment.amount;
    resolved.data.system.itemStatus = getItemStatus(
      resolved.itemType,
      equipment.inUse,
      resolved.data.system?.wieldingType,
    );
    applyForging( resolved.data, resolved.itemType, equipment );

    return { resolved };
  } ), );

  return { equipment: adaptedEquipments };
}