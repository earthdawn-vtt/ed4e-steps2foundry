import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adaptCharacter } from "../../module/importers/adapt-character.mjs";
import { createCharacter } from "../../module/importers/create-character.mjs";
import { buildImportReport } from "../../module/importers/report.mjs";
import { parseSecondStepExport } from "../../module/parsers/parsing.mjs";

vi.mock( "../../module/logging/logging.mjs" );

const FIXTURE = fileURLToPath( new URL( "../fixtures/character-with-almost-everything.json", import.meta.url ) );

const SYSTEM_ITEM_TYPES = [
  "armor", "devotion", "discipline", "equipment", "knackAbility", "knackKarma", "knackManeuver", "namegiver",
  "path", "questor", "shield", "skill", "spell", "spellKnack", "talent", "thread", "weapon",
];

let actor;

/** Foundry returns the created documents in no particular order, so the fake returns them reversed. */
function fakeActor() {
  return {
    id:                      "actor1",
    createEmbeddedDocuments: vi.fn( async ( type, data ) => data.map( item => ( { id: item._id } ) ).reverse() ),
    updateEmbeddedDocuments: vi.fn( async () => [] ),
    update:                  vi.fn( async () => undefined ),
    delete:                  vi.fn( async () => undefined ),
  };
}

const sentItems = () => actor.createEmbeddedDocuments.mock.calls.flatMap( ( [ , data ] ) => data );
const sentUpdates = () => actor.updateEmbeddedDocuments.mock.calls.flatMap( ( [ , updates ] ) => updates );

/** Maps every assigned ID to a stable, readable label like `talent:Astral Sight#1`. */
function buildLabels( items ) {
  const seen = {};
  return new Map( items.map( item => {
    const base = `${ item.type }:${ item.name }`;
    seen[ base ] = ( seen[ base ] ?? 0 ) + 1;
    return [ item._id, `${ base }#${ seen[ base ] }` ];
  } ) );
}

/** Replaces every created ID inside an update value (a string or an array of strings) with its label. */
const labelValue = ( value, labels ) => Array.isArray( value )
  ? value.map( entry => labels.get( entry ) ?? entry )
  : labels.get( value ) ?? value;

function describeUpdate( update, labels ) {
  const { _id: id, ...changes } = update;
  const set = Object.fromEntries(
    Object.entries( changes ).map( ( [ key, value ] ) => [ key, labelValue( value, labels ) ] ),
  );
  return { item: labels.get( id ), set };
}

describe( "import pipeline with the real fixture", () => {

  let adapted;
  let labels;

  beforeEach( async () => {
    actor = fakeActor();
    vi.stubGlobal( "Actor", { create: vi.fn( async () => actor ) } );
    vi.stubGlobal( "JournalEntry", { create: vi.fn( async () => ( { id: "journal1" } ) ) } );

    const parsed = parseSecondStepExport( JSON.parse( readFileSync( FIXTURE, "utf8" ) ) );
    adapted = await adaptCharacter( parsed );
    await createCharacter( adapted );
    labels = buildLabels( sentItems() );
  } );

  describe( "invariants", () => {

    it( "gives every item a name and a type that exists in the system", () => {
      for ( const item of sentItems() ) {
        expect( item.name, "an item without a name" ).toBeTruthy();
        expect( SYSTEM_ITEM_TYPES, `unknown item type "${ item.type }" of "${ item.name }"` ).toContain( item.type );
      }
    } );

    it( "gives every item its own ID", () => {
      const ids = sentItems().map( item => item._id );

      expect( new Set( ids ).size ).toBe( ids.length );
    } );

    it( "sends at most one update per item", () => {
      const ids = sentUpdates().map( update => update._id );

      expect( new Set( ids ).size ).toBe( ids.length );
    } );

    it( "only updates items that were created, and only links to items that were created", () => {
      const created = new Set( sentItems().map( item => item._id ) );
      for ( const { _id: id, ...changes } of sentUpdates() ) {
        expect( created.has( id ), `update for an unknown item ${ id }` ).toBe( true );
        // The only strings in an update are the IDs of linked items. Everything else is a number, like `atLevel`.
        for ( const value of Object.values( changes ).flat() ) {
          if ( typeof value === "string" ) expect( created.has( value ), `link to an unknown item ${ value }` ).toBe( true );
        }
      }
    } );

    it( "creates one item per entry", () => {
      expect( sentItems() ).toHaveLength( adapted.entries.length );
    } );

    it( "creates threads without a pattern, with at most one effect and a valid ability target", () => {
      const items = sentItems();
      const edids = new Set( items.map( item => item.system?.edid ).filter( Boolean ) );
      const threads = items.filter( item => item.type === "thread" );

      expect( threads ).toHaveLength( 7 );
      for ( const thread of threads ) {
        expect( thread.system.wovenToUuid ?? "" ).toBe( "" );
        expect( thread.system.level ).toBeGreaterThanOrEqual( 1 );
        expect( thread.effects.length ).toBeLessThanOrEqual( 1 );
        for ( const effect of thread.effects ) {
          const { target, abilityEdid } = effect.system.transferring;
          if ( target === "ability" ) expect( edids.has( abilityEdid ) ).toBe( true );
        }
      }
    } );

    it( "writes the LP history once, with every spending pointing to a created talent or skill", () => {
      const types = new Map( sentItems().map( item => [ item._id, item.type ] ) );

      expect( actor.update ).toHaveBeenCalledTimes( 1 );
      const [ lp ] = actor.update.mock.calls[ 0 ];
      for ( const spending of lp[ "system.lp.spendings" ] ) {
        expect( [ "talent", "skill" ] ).toContain( types.get( spending.itemId ) );
        expect( spending.value.before ).toBeLessThanOrEqual( spending.value.after );
      }
    } );

    it( "creates the journal of the character, and does not roll back", () => {
      expect( globalThis.JournalEntry.create ).toHaveBeenCalledTimes( 1 );
      expect( actor.delete ).not.toHaveBeenCalled();
    } );

  } );

  describe( "snapshot (the oracle for the refactoring)", () => {

    it( "creates the same items", () => {
      const counts = {};
      for ( const item of sentItems() ) counts[ item.type ] = ( counts[ item.type ] ?? 0 ) + 1;

      expect( {
        counts,
        items: [ ...labels.values() ].sort(),
      } ).toMatchSnapshot();
    } );

    it( "creates the same threads with their effects", () => {
      const threads = sentItems()
        .filter( item => item.type === "thread" )
        .map( ( { name, system, effects, flags } ) => ( { name, system, effects, flags } ) );

      expect( threads ).toMatchSnapshot();
    } );

    it( "creates the same effects, on the actor and on talents", () => {
      const [ actorData ] = globalThis.Actor.create.mock.calls[ 0 ];
      const talentEffects = sentItems()
        .filter( item => item.type === "talent" && item.effects?.length > 0 )
        .map( ( { name, effects } ) => ( { talent: name, effects } ) );

      expect( { actor: actorData.effects, talents: talentEffects } ).toMatchSnapshot();
    } );

    it( "writes the same LP history", () => {
      const [ lp ] = actor.update.mock.calls[ 0 ];
      const spendings = lp[ "system.lp.spendings" ];
      const sum = values => values.reduce( ( total, value ) => total + value, 0 );

      expect( {
        earnings:  lp[ "system.lp.earnings" ],
        earned:    sum( lp[ "system.lp.earnings" ].map( earning => earning.amount ) ),
        spent:     sum( spendings.map( spending => spending.amount ) ),
        spendings: spendings
          .map( ( { itemId, ...spending } ) => ( { item: labels.get( itemId ), ...spending } ) )
          .sort( ( a, b ) => a.item.localeCompare( b.item ) ),
      } ).toMatchSnapshot();
    } );

    it( "links the same items", () => {
      const updates = sentUpdates()
        .map( update => describeUpdate( update, labels ) )
        .sort( ( a, b ) => a.item.localeCompare( b.item ) );

      expect( updates ).toMatchSnapshot();
    } );

    it( "reports the same", () => {
      expect( buildImportReport( adapted ) ).toMatchSnapshot();
    } );

  } );

} );
