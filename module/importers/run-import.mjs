/**
 * @import * from "../_types.mjs"
 */

/**
 * @typedef {object} ImportErrorDescription
 * @property {string} message - The localized message for the user.
 * @property {string|null} cause - The message of what caused the error, if there is anything to tell.
 */

/**
 * @typedef {object} ImportFileResult
 * @property {string} fileName - The name of the imported file.
 * @property {"success"|"failed"} status - Whether the file was imported.
 * @property {ImportReport} [report] - The report of the import. Only if `status` is `success`.
 * @property {ImportErrorDescription} [error] - What went wrong. Only if `status` is `failed`.
 */

/**
 * @typedef {object} ImportAttempt
 * @property {number} startedAt - When the attempt started, in milliseconds since the epoch.
 * @property {string} userName - The name of the user who imported.
 * @property {ImportFileResult[]} results - One result per selected file, in the order of the files.
 */

import { SecondStepFormatError, SecondStepImportError } from "../errors.mjs";
import { error as logError, warn as logWarn } from "../logging/logging.mjs";
import { importSecondStepCharacter } from "./import-character.mjs";
import { appendAttempt, getOrCreateImportJournal } from "./import-log.mjs";

/** Keeps a second import from starting while one is running. */
let importRunning = false;

// region Prompt

/**
 * Asks the user for the files to import.
 * @returns {Promise<File[]|null|undefined>} The selected files, `undefined` if the user canceled, or `null` if they
 * selected nothing.
 */
async function promptForSecondStepFiles() {
  const files = await foundry.applications.api.DialogV2.prompt( {
    window:      { title: _loc( "S2F.Import.dialogTitle" ) },
    content:     `<div class="form-group"><label>${ _loc( "S2F.Import.chooseFiles" ) }</label>`
      + "<input type=\"file\" name=\"files\" accept=\".json,application/json\" multiple></div>",
    ok:          {
      label:    _loc( "S2F.Import.import" ),
      callback: ( event, button ) => Array.from( button.form.elements.files.files ),
    },
    rejectClose: false,
  } );

  if ( files === null ) return null;

  return Array.isArray( files ) && files.length > 0 ? files : undefined;
}

// endregion

// region Reading a file

/**
 * Reads a file and parses it as JSON. Whether the JSON is a valid Second Step export is not checked here,
 * that is the job of the parser.
 * @param {File} file - The file the user selected.
 * @returns {Promise<object>} The parsed JSON object.
 * @throws {SecondStepFormatError} If the file is not valid JSON, or if its JSON is not an object.
 */
export async function readSecondStepFile( file ) {
  const text = await file.text();

  let parsed;
  try {
    parsed = JSON.parse( text );
  } catch ( cause ) {
    if ( cause instanceof SyntaxError ) {
      throw new SecondStepFormatError( `The file "${ file.name }" is not valid JSON.`, { cause } );
    }
    throw cause;
  }

  if ( parsed === null || typeof parsed !== "object" || Array.isArray( parsed ) ) {
    throw new SecondStepFormatError( `The file "${ file.name }" does not contain a JSON object.` );
  }

  return parsed;
}

// endregion

// region Describing errors

/**
 * The message for the user for anything that can go wrong while importing a file.
 * @param {unknown} error - Whatever was thrown.
 * @returns {string} The localized message.
 */
export function getImportErrorMessage( error ) {
  if ( error instanceof SecondStepFormatError ) return _loc( "S2F.Error.invalidFile" );
  if ( error instanceof SecondStepImportError ) return error.message;
  return _loc( "S2F.Error.unexpected" );
}

/**
 * Describes an error for the import log.
 * @param {unknown} error - Whatever was thrown.
 * @returns {ImportErrorDescription} The message for the user, and what caused the error.
 */
export function describeImportError( error ) {
  const message = getImportErrorMessage( error );
  const isKnown = error instanceof SecondStepFormatError || error instanceof SecondStepImportError;

  const cause = error instanceof Error ? error.cause : undefined;
  if ( cause !== undefined && cause !== null ) {
    return { message, cause: cause instanceof Error ? cause.message : String( cause ) };
  }

  if ( !isKnown && error instanceof Error ) return { message, cause: error.message };

  return { message, cause: null };
}

// endregion

// region Running the import

/**
 * Imports the files one after the other. Every file is imported on its own, so one broken file does not stop the
 * others.
 * @param {File[]} files - The files the user selected.
 * @returns {Promise<{ results: ImportFileResult[], imported: { actor: Actor, journal: JournalEntry|null }[] }>}
 * One result per file, and the documents of the files that were imported.
 */
async function importFiles( files ) {
  const results = [];
  const imported = [];

  for ( const file of files ) {
    try {
      const raw = await readSecondStepFile( file );
      const { actor, journal, report } = await importSecondStepCharacter( raw );
      results.push( { fileName: file.name, status: "success", report } );
      imported.push( { actor, journal } );
    } catch ( thrown ) {
      logError( `Importing "${ file.name }" failed.`, thrown );
      ui.notifications.error( `${ file.name }: ${ getImportErrorMessage( thrown ) }` );
      results.push( { fileName: file.name, status: "failed", error: describeImportError( thrown ) } );
    }
  }

  return { results, imported };
}

/**
 * Writes the import log. Best effort: a failure only produces a warning.
 * @param {ImportAttempt} attempt - The attempt to log.
 * @returns {Promise<{ journal: JournalEntry, pageId: string }|null>} The log journal and the page of the attempt.
 */
async function writeImportLog( attempt ) {
  try {
    const journal = await getOrCreateImportJournal( game.user );
    const pageId = await appendAttempt( journal, attempt );
    return { journal, pageId };
  } catch ( cause ) {
    logWarn( "Could not write the import log.", cause );
    ui.notifications.warn( _loc( "S2F.Import.logFailed" ) );
    return null;
  }
}

/**
 * Opens what the import created. The sheets of the character and its journal are only opened if exactly one file
 * was selected, and the log is always opened at the page of this attempt.
 * @param {{ actor: Actor, journal: JournalEntry|null }[]} imported - The documents of the imported files.
 * @param {{ journal: JournalEntry, pageId: string }|null} log - The log journal and the page of the attempt.
 * @param {number} fileCount - How many files were selected.
 */
function openResults( imported, log, fileCount ) {
  if ( fileCount === 1 && imported.length === 1 ) {
    const [ { actor, journal } ] = imported;
    actor.sheet?.render( { force: true } );
    journal?.sheet?.render( { force: true } );
  }
  log?.journal.sheet?.render( { force: true, pageId: log.pageId } );
}

/**
 * Lets the user select Second Step files and imports them one after the other.
 * Every file is imported on its own, so one broken file does not stop the others.
 * @returns {Promise<void>}
 */
export async function runImport() {
  if ( importRunning ) {
    ui.notifications.warn( _loc( "S2F.Import.alreadyRunning" ) );
    return;
  }
  importRunning = true;

  try {
    const files = await promptForSecondStepFiles();
    if ( files === null ) return;
    if ( !files?.length ) {
      ui.notifications.warn( _loc( "S2F.Import.noFile" ) );
      return;
    }

    const startedAt = Date.now();
    const { results, imported } = await importFiles( files );
    const log = await writeImportLog( { startedAt, userName: game.user.name, results } );
    openResults( imported, log, files.length );

    if ( imported.length > 0 ) {
      ui.notifications.info( _loc( "S2F.Import.imported", { count: imported.length, total: files.length } ) );
    }
  } finally {
    importRunning = false;
  }
}

// endregion
