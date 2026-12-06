/**
 * @import * from "../_types.mjs";
 * @import * from "../adapters/attributes.mjs";
 */

import { escapeHtml } from "../utils/string.mjs";
import { ED4E_SYSTEM_TYPES } from "../config.mjs";

/**
 * The fields that can be filled out in the Second Step sheet at the top, describing the character.
 * Except "Description".
 * @type {Readonly<Record<string,string>>}
 */
const NORMALIZED_SECOND_STEP_BASICS_DESCRIPTOR_FIELDS = Object.freeze( {
  gender:  "gender",
  age:     "age",
  height:  "height",
  weight:  "weight",
  hair:    "hair",
  eyes:    "eyes",
  skin:    "skin",
  player:  "player",
  passion: "passion",
  traits:  "traits",
} );

/**
 * Build the description HTML: the original description followed by a table of the basic character data.
 * @param {ParsedBasics} basics The parsed {@link ParsedExportData#basics}.
 * @returns {string} The HTML for the characters `description` field.
 */
export function buildDescriptionHtml( basics ) {
  const rows = Object.values( NORMALIZED_SECOND_STEP_BASICS_DESCRIPTOR_FIELDS )
    .filter( field => basics[field] !== null && basics[field] !== undefined )
    .map( field => {
      const label = escapeHtml( _loc( `S2F.Description.${ field }` ) );
      return `<tr><th>${ label }</th><td>${ escapeHtml( basics[field] ) }</td></tr>`;
    } );
  const description = basics.description ?? "";
  if ( rows.length === 0 ) return description;
  return `${ description }<table><tbody>${ rows.join( "" ) }</tbody></table>`;
}

/**
 * Builds the payload for `Actor.create`.
 * @param {ParsedExportData} parsedExport
 * @param {AdaptedAttributes} adaptedAttributes
 * @returns {object} The actor creation data.
 */
export function buildActorData( parsedExport, adaptedAttributes ) {
  const data = {
    name:   parsedExport.basics.name ?? _loc( "S2F.Character.unnamed" ),
    type:   ED4E_SYSTEM_TYPES.Actor.character,
    system: {
      attributes:      adaptedAttributes.attributes,
      karma:           { freeAttributePoints: adaptedAttributes.karma.freeAttributePoints },
      characteristics: {
        health: {
          damage: { standard: parsedExport.damage },
          wounds: parsedExport.wounds,
        },
      },
      description:     { value: buildDescriptionHtml( parsedExport.basics ) },
    },
  };
  if ( parsedExport.portraitUrl !== null ) data.img = parsedExport.portraitUrl;
  return data;
}

/**
 * Build the data for a JournalEntry containing the player's log.
 * @param {ParsedBasics} basics The parsed {@link ParsedExportData#basics}.
 * @returns {object|null} The JournalEntry data, or `null` if the log text is empty.
 */
export function buildLogJournalData( basics ) {
  const logText = basics.logText;
  if ( !logText ) return null;
  return {
    name:  _loc(
      "S2F.Journal.logJournalName",
      { characterName: basics.name ?? _loc( "S2F.Character.unnamed" ) },
    ),
    pages: [ {
      name: _loc( "S2F.Journal.logPageName" ),
      type: "text",
      text: { content: logText, format: 1 },
    } ],
  };
}
