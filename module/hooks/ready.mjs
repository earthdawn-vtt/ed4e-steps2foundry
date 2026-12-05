import { ED4E_SYSTEM_TYPES, MODULE_ID } from "../config.mjs";
import { ensureImportMacro } from "../importers/import-macro.mjs";
import * as logging from "../logging/logging.mjs";

/** The system setting that holds the matrix edid. */
const MATRIX_EDID_SETTING = "ed4e.edidSpellMatrix";

/**
 * Checks once that the system has everything the module writes: every item type, and the matrix edid setting. If
 * something is missing, it warns once. It never throws and never blocks an import.
 */
export function checkSystemCompatibility() {
  try {
    const systemTypes = game.system?.documentTypes?.Item ?? [];
    const missing = Object.values( ED4E_SYSTEM_TYPES.Item ).filter( type => !systemTypes.includes( type ) );
    if ( !game.settings?.settings?.has( MATRIX_EDID_SETTING ) ) missing.push( `setting ${ MATRIX_EDID_SETTING }` );
    if ( missing.length === 0 ) return;

    const systems = game.modules?.get( MODULE_ID )?.relationships?.systems;
    const version = systems?.find?.( system => system.id === "ed4e" )?.compatibility?.verified ?? "unknown";
    logging.warn(
      `Module "${ MODULE_ID }": the system lacks ${ missing.join( ", " ) }. `
      + `The module was written for ed4e ${ version }, imports may be incomplete.`,
    );
  } catch ( error ) {
    logging.warn( `Module "${ MODULE_ID }": could not check the system.`, error );
  }
}

/**
 * Registers the one-time `ready` hook, which exposes the module's public API and makes sure the import macro exists.
 *
 * Once Foundry is ready, the API is available at `game.modules.get( "ed4e-steps2foundry" ).api` and contains:
 * - `importSecondStepCharacter( rawJson )`: Imports a SecondStep character export. Takes the JSON-parsed export
 * and returns a promise resolving to `{ actor, journal, report }`. `actor` is the created actor, `journal` is the
 * log journal entry (or `null` if none was created), and `report` is the import report.
 * See {@link importSecondStepCharacter} for details.
 * - `runImport()`: Asks the user for one or more files, imports them one after the other and writes an import log
 * journal. See {@link runImport} for details.
 *
 * @example
 * const api = game.modules.get( "ed4e-steps2foundry" ).api;
 * const { actor, journal, report } = await api.importSecondStepCharacter( JSON.parse( jsonText ) );
 */
export function ready() {
  Hooks.once( "ready", async () => {
    checkSystemCompatibility();
    await ensureImportMacro();
    logging.log( `Module "${ MODULE_ID }" ready` );
  } );
}
