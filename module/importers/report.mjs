/**
 * @import { AdaptedCharacter, ImportReport } from "../_types.mjs";
 */

/**
 * @typedef ImportReportItem
 * @property {ItemEntryKind} kind - The kind of the unresolved entry.
 * @property {string} name - The name of the (synthesized) item.
 * @property {string} itemType - The expected Foundry item type.
 * @property {string} secondStepId - The SecondStep ID that could not be resolved.
 */

import { MODULE_ID } from "../config.mjs";
import { escapeHtml } from "../utils/string.mjs";

/**
 * The canonical order of the item entry kinds in the report.
 * @type {readonly ItemEntryKind[]}
 */
const ITEM_ENTRY_KIND_ORDER = Object.freeze( [
  "namegiver",
  "discipline",
  "path",
  "questor",
  "questorDevotion",
  "talent",
  "knack",
  "skill",
  "spell",
  "equipment",
] );

// region Model

/** Adds up the given numbers. */
const sumOf = numbers => numbers.reduce( ( total, number ) => total + number, 0 );

/**
 * Builds a report summarizing an adapted character: how items were resolved, which need review, and which parts
 * of the export were not imported.
 *
 * Unresolved items are detected by the `unresolved` flag, not by `resolution === "synthesized"`, so deliberately
 * built items like coins are not listed.
 * @param {AdaptedCharacter} adaptedCharacter - The adapted character.
 * @returns {ImportReport} The import report.
 */
export function buildImportReport( adaptedCharacter ) {
  const { actorData, entries, deferred, skippedKnacks } = adaptedCharacter;
  const threads = adaptedCharacter.threads ?? [];

  const resolutions = { uuid: 0, edid: 0, synthesized: 0 };
  const unresolved = [];

  for ( const { kind, resolved } of entries ) {
    if ( kind !== "thread" ) resolutions[ resolved.resolution ]++;

    if ( resolved.data.flags?.[ MODULE_ID ]?.unresolved === true ) {
      unresolved.push( {
        kind,
        name:         resolved.data.name,
        itemType:     resolved.itemType,
        secondStepId: resolved.secondStepId,
      } );
    }
  }

  return {
    characterName: actorData.name,
    itemCount:     entries.length,
    resolutions,
    unresolved,
    skippedKnacks: skippedKnacks.map( knack => ( { ...knack } ) ),
    threads:        threads.length,
    wovenLater:     threads.map( thread => ( {
      pattern: thread.patternName,
      rank:    thread.rank,
      target:  thread.targetLabel,
    } ) ),
    skippedMagic:   ( adaptedCharacter.skippedMagic ?? [] ).map( magic => ( { ...magic } ) ),
    abilityEffects: threads.some( thread => thread.effect?.transferTarget === "ability" ),
    effects:        [
      ...( adaptedCharacter.effects ?? [] ).map( effect => ( { name: effect.name } ) ),
      ...( adaptedCharacter.talentEffects ?? [] ).map( ( { talent, effect } ) => ( {
        name:   effect.name,
        talent: talent.resolved.data.name,
      } ) ),
    ],
    skippedEffects: ( adaptedCharacter.skippedEffects ?? [] ).map( effect => ( { ...effect } ) ),
    lp:             {
      earned: sumOf( ( adaptedCharacter.lpEarnings ?? [] ).map( earning => earning.amount ) ),
      spent:  sumOf( entries.map( entry => entry.lpSpending?.amount ?? 0 ) ),
    },
    warnings:       [ ...( adaptedCharacter.warnings ?? [] ) ],
    deferred:       Object.entries( deferred )
      .filter( ( [ , count ] ) => count > 0 )
      .map( ( [ section, count ] ) => ( { section, count } ) ),
  };
}

// endregion

// region Rendering

/**
 * Groups the unresolved items by kind, in the canonical order of the kinds. Unknown kinds come last.
 * @param {ImportReportItem[]} unresolved - The unresolved items.
 * @returns {[string, ImportReportItem[]][]} The groups.
 */
function groupByKind( unresolved ) {
  const groups = new Map();
  for ( const item of unresolved ) {
    if ( !groups.has( item.kind ) ) groups.set( item.kind, [] );
    groups.get( item.kind ).push( item );
  }

  const rank = kind => {
    const index = ITEM_ENTRY_KIND_ORDER.indexOf( kind );
    return index === -1 ? ITEM_ENTRY_KIND_ORDER.length : index;
  };
  // Array.prototype.sort is stable, so unknown kinds keep the order they came in.
  return [ ...groups.entries() ].sort( ( [ a ], [ b ] ) => rank( a ) - rank( b ) );
}

/**
 * Adds a section that lists entries by name and Second Step ID, if there are any.
 * @param {string[]} parts - The HTML parts to add to.
 * @param {string} headingKey - The lang key of the heading, with the data `{ count }`.
 * @param {{ name: string, secondStepId: string }[]} entries - The entries to list.
 */
function pushIdList( parts, headingKey, entries ) {
  if ( entries.length === 0 ) return;
  parts.push( `<h3>${ _loc( headingKey, { count: entries.length } ) }</h3>` );
  parts.push( "<ul>" );
  for ( const { name, secondStepId } of entries ) {
    parts.push( `<li>${ escapeHtml( name ) } <code>${ escapeHtml( secondStepId ) }</code></li>` );
  }
  parts.push( "</ul>" );
}

/** Adds the section of the threads that still have to be woven, if there are any. */
function pushThreads( parts, report ) {
  if ( !( report.wovenLater?.length > 0 ) ) return;
  parts.push( `<h3>${ _loc( "S2F.Report.heading.threads", { count: report.threads } ) }</h3>` );
  parts.push( `<p>${ _loc( "S2F.Report.threadsNote" ) }</p>` );
  parts.push( "<ul>" );
  for ( const { pattern, rank, target } of report.wovenLater ) {
    parts.push( `<li>${ escapeHtml( _loc( "S2F.Report.threadLine", { pattern, rank, target } ) ) }</li>` );
  }
  parts.push( "</ul>" );
  if ( report.abilityEffects ) parts.push( `<p>${ _loc( "S2F.Report.abilityEffectsNote" ) }</p>` );
}

/** Adds the section of the imported effects, if there are any. */
function pushEffects( parts, effects ) {
  if ( effects.length === 0 ) return;
  parts.push( `<h3>${ _loc( "S2F.Report.heading.effects", { count: effects.length } ) }</h3>` );
  parts.push( "<ul>" );
  for ( const { name, talent } of effects ) {
    const line = talent ? _loc( "S2F.Report.effectOnTalent", { effect: name, talent } ) : name;
    parts.push( `<li>${ escapeHtml( line ) }</li>` );
  }
  parts.push( "</ul>" );
}

/** Adds the section of the LP history, if any legend points were earned or spent. */
function pushLp( parts, lp ) {
  if ( !lp || !( lp.earned > 0 || lp.spent > 0 ) ) return;
  parts.push( `<h3>${ _loc( "S2F.Report.heading.lp" ) }</h3>` );
  parts.push( "<ul>" );
  parts.push( `<li>${ _loc( "S2F.Report.lp.earned", { count: lp.earned } ) }</li>` );
  parts.push( `<li>${ _loc( "S2F.Report.lp.spent", { count: lp.spent } ) }</li>` );
  parts.push( "</ul>" );
  parts.push( `<p>${ _loc( "S2F.Report.lp.note" ) }</p>` );
}

/**
 * Builds the HTML of the report of one imported file, for a text page of a journal.
 *
 * Lang keys, all with the data `{ count }` unless noted:
 * - `S2F.Report.heading.resolutions`, `.unresolved`, `.deferred` (no data), `.warnings` (no data), `.skippedKnacks`,
 *   `.threads`, `.skippedMagic`, `.effects`, `.skippedEffects`, `.lp` (no data)
 * - `S2F.Report.lp.earned`, `.spent`, `.note` (no data)
 * - `S2F.Report.resolutions.uuid`, `.edid`, `.synthesized`
 * - `S2F.Report.kind.<kind>`
 * - `S2F.Report.deferred.<section>`
 * @param {ImportReport} report - The report of the import.
 * @returns {string} The HTML. Everything that comes from the file is escaped.
 */
export function buildReportHtml( report ) {
  const parts = [];

  parts.push( `<h3>${ _loc( "S2F.Report.heading.resolutions" ) }</h3>` );
  parts.push( "<ul>" );
  for ( const way of [ "uuid", "edid", "synthesized" ] ) {
    const count = report.resolutions[ way ];
    parts.push( `<li>${ _loc( `S2F.Report.resolutions.${ way }`, { count } ) }</li>` );
  }
  parts.push( "</ul>" );

  if ( report.unresolved.length > 0 ) {
    parts.push( `<h3>${ _loc( "S2F.Report.heading.unresolved" ) }</h3>` );
    for ( const [ kind, items ] of groupByKind( report.unresolved ) ) {
      const title = _loc( `S2F.Report.kind.${ kind }`, { count: items.length } );
      parts.push( `<h4>${ title }</h4>` );
      parts.push( "<ul>" );
      for ( const { name, secondStepId } of items ) {
        parts.push( `<li>${ escapeHtml( name ) } <code>${ escapeHtml( secondStepId ) }</code></li>` );
      }
      parts.push( "</ul>" );
    }
  }

  pushIdList( parts, "S2F.Report.heading.skippedKnacks", report.skippedKnacks );

  pushThreads( parts, report );
  pushIdList( parts, "S2F.Report.heading.skippedMagic", report.skippedMagic ?? [] );
  pushEffects( parts, report.effects ?? [] );
  pushIdList( parts, "S2F.Report.heading.skippedEffects", report.skippedEffects ?? [] );
  pushLp( parts, report.lp );

  if ( report.warnings?.length > 0 ) {
    parts.push( `<h3>${ _loc( "S2F.Report.heading.warnings" ) }</h3>` );
    parts.push( "<ul>" );
    for ( const warning of report.warnings ) parts.push( `<li>${ escapeHtml( warning ) }</li>` );
    parts.push( "</ul>" );
  }

  if ( report.deferred.length > 0 ) {
    parts.push( `<h3>${ _loc( "S2F.Report.heading.deferred" ) }</h3>` );
    parts.push( "<ul>" );
    for ( const { section, count } of report.deferred ) {
      parts.push( `<li>${ _loc( `S2F.Report.deferred.${ section }`, { count } ) }</li>` );
    }
    parts.push( "</ul>" );
  }

  return parts.join( "\n" );
}

// endregion
