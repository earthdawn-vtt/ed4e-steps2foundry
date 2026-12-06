import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCharacter } from "../../../module/importers/create-character.mjs";
import { SecondStepImportError } from "../../../module/errors.mjs";

// The logging is not what is tested here. It is silenced, so a rollback does not print to the test output.
vi.mock( "../../../module/logging/logging.mjs" );

let actor;
let journal;

/** The documents Foundry would return for the given item data, with the IDs that were assigned in it. */
const documentsFor = data => data.map( item => ( { id: item._id, name: item.name } ) );

/** The same documents, but with other IDs than the ones that were assigned. */
const withOtherIds = documents => documents.map( ( document, index ) => ( { ...document, id: `otherId${ index }` } ) );

function fakeActor() {
  return {
    id:                      "actor1",
    // Returns one document per item, with the ID that was given in the data, like Foundry does with `keepId`.
    createEmbeddedDocuments: vi.fn( async ( type, data ) => documentsFor( data ) ),
    updateEmbeddedDocuments: vi.fn( async () => [] ),
    update:                  vi.fn( async () => undefined ),
    delete:                  vi.fn( async () => undefined ),
  };
}

function resolved( secondStepId, itemType ) {
  // The name is the Second Step ID, so the item can be found again by it in the data that was sent to Foundry.
  return {
    data:       { name: secondStepId, type: itemType, system: {} },
    resolution: "uuid",
    secondStepId,
    itemType,
  };
}

const simpleEntry = ( kind, secondStepId ) => ( { kind, resolved: resolved( secondStepId, kind ) } );

const link = ( path, kinds, secondStepId, options = {} ) => ( { path, target: { kinds, secondStepId }, ...options } );

function sourceLink( sourceSecondStepId, atLevel ) {
  const extra = atLevel === undefined ? {} : { extra: { "system.source.atLevel": atLevel } };
  return link( "system.source.class", [ "discipline", "path" ], sourceSecondStepId, extra );
}

const matrixLink = spellSecondStepId => link( "system.matrix.spells", [ "spell" ], spellSecondStepId, { asArray: true } );

/** An entry with the given links. `links` is left out if there are none, like the real entries. */
function entryWithLinks( kind, secondStepId, links ) {
  return { ...simpleEntry( kind, secondStepId ), ...( links.length > 0 ? { links } : {} ) };
}

function talentEntry( secondStepId, { sourceSecondStepId, atLevel, spellSecondStepId } = {} ) {
  const links = [];
  if ( sourceSecondStepId !== undefined ) links.push( sourceLink( sourceSecondStepId, atLevel ) );
  if ( spellSecondStepId ) links.push( matrixLink( spellSecondStepId ) );
  return entryWithLinks( "talent", secondStepId, links );
}

function questorEntry( secondStepId, devotionSecondStepId ) {
  return entryWithLinks( "questor", secondStepId, [
    link( "system.questorDevotionId", [ "questorDevotion" ], devotionSecondStepId ),
  ] );
}

function pathEntry( secondStepId, disciplineSecondStepId, pathTalentSecondStepId ) {
  const links = [];
  if ( disciplineSecondStepId !== undefined ) {
    links.push( link( "system.sourceDisciplineId", [ "discipline" ], disciplineSecondStepId ) );
  }
  if ( pathTalentSecondStepId !== undefined ) {
    links.push( link( "system.pathTalentId", [ "talent" ], pathTalentSecondStepId ) );
  }
  return entryWithLinks( "path", secondStepId, links );
}

function baseCharacter( overrides = {} ) {
  return {
    actorData:   { name: "Test Name", type: "character", system: {} },
    journalData: null,
    entries:     [ simpleEntry( "namegiver", "ED4Windling" ) ],
    deferred:    {},
    ...overrides,
  };
}

/** A character with a discipline, a path linked to it, and the talent of that path. */
function pathCharacter( overrides = {} ) {
  return baseCharacter( {
    entries: [
      simpleEntry( "discipline", "ED4Wizard" ),
      pathEntry( "ED4Windmaster", "ED4Wizard", "ED4WindTalent" ),
      talentEntry( "ED4WindTalent", { sourceSecondStepId: "ED4Windmaster", atLevel: 1 } ),
    ],
    ...overrides,
  } );
}

async function rejectionOf( promise ) {
  try {
    await promise;
  } catch ( error ) {
    return error;
  }
  throw new Error( "Expected the promise to reject, but it resolved." );
}

const sentItemData = () => actor.createEmbeddedDocuments.mock.calls[ 0 ][ 1 ];
const sentUpdates = () => actor.updateEmbeddedDocuments.mock.calls[ 0 ][ 1 ];

const sentItemDataOfCall = index => actor.createEmbeddedDocuments.mock.calls[ index ][ 1 ];

const allSentItemData = () => actor.createEmbeddedDocuments.mock.calls.flatMap( ( [ , data ] ) => data );

/** The ID that was assigned to the item with the given Second Step ID (which is also its name in these tests). */
const idOf = secondStepId => allSentItemData()
  .find( data => data.name === secondStepId )._id;

const entryOf = ( kind, secondStepId, itemType = kind ) => ( { kind, resolved: resolved( secondStepId, itemType ) } );

function equipmentMatrixEntry( secondStepId, spellSecondStepId ) {
  return entryWithLinks( "equipment", secondStepId, spellSecondStepId ? [ matrixLink( spellSecondStepId ) ] : [] );
}

const withoutId = data => {
  const copy = { ...data };
  delete copy._id;
  return copy;
};

describe( "createCharacter", () => {

  beforeEach( () => {
    actor = fakeActor();
    journal = { id: "journal1" };
    vi.stubGlobal( "Actor", { create: vi.fn( async () => actor ) } );
    vi.stubGlobal( "JournalEntry", { create: vi.fn( async () => journal ) } );
  } );

  describe( "creating the character", () => {

    it( "creates the actor from the actor data", async () => {
      const character = baseCharacter();
      await createCharacter( character );

      expect( globalThis.Actor.create ).toHaveBeenCalledWith( character.actorData );
    } );

    it( "embeds all items in a single call, in the order of the entries, keeping the IDs it assigned", async () => {
      const character = baseCharacter( {
        entries: [ simpleEntry( "namegiver", "ED4Windling" ), simpleEntry( "skill", "ED4Accounting" ), simpleEntry( "spell", "ED4CrunchClimb" ) ],
      } );
      await createCharacter( character );

      expect( actor.createEmbeddedDocuments ).toHaveBeenCalledTimes( 1 );
      const [ type, data, options ] = actor.createEmbeddedDocuments.mock.calls[ 0 ];
      expect( type ).toBe( "Item" );
      expect( data.map( withoutId ) ).toEqual( character.entries.map( entry => entry.resolved.data ) );
      expect( options ).toEqual( { keepId: true } );
    } );

    it( "returns the actor, and no journal if the character has no log", async () => {
      const result = await createCharacter( baseCharacter( { journalData: null } ) );

      expect( result.actor ).toBe( actor );
      expect( result.journal ).toBeNull();
      expect( globalThis.JournalEntry.create ).not.toHaveBeenCalled();
    } );

    it( "creates the journal from the journal data and returns it", async () => {
      const journalData = { name: "Test Journal", pages: [] };
      const result = await createCharacter( baseCharacter( { journalData } ) );

      expect( globalThis.JournalEntry.create ).toHaveBeenCalledWith( journalData );
      expect( result.journal ).toBe( journal );
    } );

    it( "creates the journal last, after the items and their links", async () => {
      const character = baseCharacter( {
        journalData: { name: "Test Journal", pages: [] },
        entries:     [
          simpleEntry( "discipline", "ED4Wizard" ),
          talentEntry( "ED4AstralSight", { sourceSecondStepId: "ED4Wizard", atLevel: 1 } ),
        ],
      } );
      await createCharacter( character );

      const journalOrder = globalThis.JournalEntry.create.mock.invocationCallOrder[ 0 ];
      expect( actor.createEmbeddedDocuments.mock.invocationCallOrder[ 0 ] ).toBeLessThan( journalOrder );
      expect( actor.updateEmbeddedDocuments.mock.invocationCallOrder[ 0 ] ).toBeLessThan( journalOrder );
    } );

  } );

  describe( "item IDs", () => {

    it( "gives every item its own ID", async () => {
      await createCharacter( baseCharacter( {
        entries: [ simpleEntry( "namegiver", "ED4Windling" ), simpleEntry( "skill", "ED4Accounting" ), simpleEntry( "spell", "ED4CrunchClimb" ) ],
      } ) );

      const ids = sentItemData().map( data => data._id );
      expect( ids.every( id => typeof id === "string" && id.length > 0 ) ).toBe( true );
      expect( new Set( ids ).size ).toBe( ids.length );
    } );

    it( "does not reuse the ID that the data of a compendium item brings with it", async () => {
      const first = simpleEntry( "skill", "ED4Knowledge" );
      const second = simpleEntry( "skill", "ED4Knowledge" );
      first.resolved.data._id = "compendiumItem01";
      second.resolved.data._id = "compendiumItem01";

      await createCharacter( baseCharacter( { entries: [ first, second ] } ) );

      const ids = sentItemData().map( data => data._id );
      expect( ids ).not.toContain( "compendiumItem01" );
      expect( new Set( ids ).size ).toBe( 2 );
    } );

    it( "does not add the assigned IDs to the data of the entries", async () => {
      const character = baseCharacter();
      await createCharacter( character );

      expect( character.entries[ 0 ].resolved.data ).not.toHaveProperty( "_id" );
    } );

  } );

  describe( "linking", () => {

    it( "links a talent to the embedded discipline it is sourced from", async () => {
      await createCharacter( baseCharacter( {
        entries: [
          simpleEntry( "discipline", "ED4Wizard" ),
          talentEntry( "ED4AstralSight", { sourceSecondStepId: "ED4Wizard", atLevel: 2 } ),
        ],
      } ) );

      expect( actor.updateEmbeddedDocuments ).toHaveBeenCalledTimes( 1 );
      expect( actor.updateEmbeddedDocuments.mock.calls[ 0 ][ 0 ] ).toBe( "Item" );
      expect( sentUpdates() ).toEqual( [ {
        _id:                     idOf( "ED4AstralSight" ),
        "system.source.class":   idOf( "ED4Wizard" ),
        "system.source.atLevel": 2,
      } ] );
    } );

    it( "links a path to its discipline and to its path talent with a single update", async () => {
      await createCharacter( pathCharacter() );

      const updates = sentUpdates();
      expect( updates ).toHaveLength( 2 );
      expect( updates ).toEqual( expect.arrayContaining( [
        {
          _id:                     idOf( "ED4WindTalent" ),
          "system.source.class":   idOf( "ED4Windmaster" ),
          "system.source.atLevel": 1,
        },
        {
          _id:                         idOf( "ED4Windmaster" ),
          "system.pathTalentId":       idOf( "ED4WindTalent" ),
          "system.sourceDisciplineId": idOf( "ED4Wizard" ),
        },
      ] ) );
    } );

    it( "sends no more than one update per item", async () => {
      await createCharacter( pathCharacter() );

      const ids = sentUpdates().map( update => update._id );
      expect( new Set( ids ).size ).toBe( ids.length );
    } );

    it( "links the questor to its devotion", async () => {
      await createCharacter( baseCharacter( {
        entries: [ questorEntry( "ED4Mynbruje", "ED4MynbrujeDevotion" ), simpleEntry( "questorDevotion", "ED4MynbrujeDevotion" ) ],
      } ) );

      expect( sentUpdates() ).toEqual( [ {
        _id:                        idOf( "ED4Mynbruje" ),
        "system.questorDevotionId": idOf( "ED4MynbrujeDevotion" ),
      } ] );
    } );

    it( "does not link the questor if there is no devotion entry", async () => {
      await createCharacter( baseCharacter( { entries: [ questorEntry( "ED4Mynbruje", "ED4Mynbruje" ) ] } ) );

      expect( actor.updateEmbeddedDocuments ).not.toHaveBeenCalled();
    } );

    it( "sends no update at all if there is nothing to link", async () => {
      await createCharacter( baseCharacter( {
        entries: [ simpleEntry( "namegiver", "ED4Windling" ), simpleEntry( "skill", "ED4Accounting" ) ],
      } ) );

      expect( actor.updateEmbeddedDocuments ).not.toHaveBeenCalled();
    } );

    it( "does not depend on the order in which Foundry returns the created documents", async () => {
      // Foundry does not guarantee that a batch creation returns the documents in the order of the data.
      actor.createEmbeddedDocuments.mockImplementation( async ( type, data ) => documentsFor( data ).reverse() );

      await createCharacter( pathCharacter() );

      expect( sentUpdates() ).toEqual( expect.arrayContaining( [
        {
          _id:                     idOf( "ED4WindTalent" ),
          "system.source.class":   idOf( "ED4Windmaster" ),
          "system.source.atLevel": 1,
        },
        {
          _id:                         idOf( "ED4Windmaster" ),
          "system.pathTalentId":       idOf( "ED4WindTalent" ),
          "system.sourceDisciplineId": idOf( "ED4Wizard" ),
        },
      ] ) );
    } );

  } );

  describe( "creation phases", () => {

    it( "creates all items in one call if there is no spell knack", async () => {
      await createCharacter( baseCharacter( {
        entries: [ entryOf( "namegiver", "ED4Windling" ), entryOf( "knack", "ED4Jinx", "knackAbility" ) ],
      } ) );

      expect( actor.createEmbeddedDocuments ).toHaveBeenCalledTimes( 1 );
    } );

    it( "creates the spell knacks in a second call, after all other items", async () => {
      await createCharacter( baseCharacter( {
        entries: [
          entryOf( "spell", "ED4EFireball" ),
          entryOf( "knack", "ED4PatterncraftExtendedFireball", "spellKnack" ),
          entryOf( "skill", "ED4Accounting" ),
        ],
      } ) );

      expect( actor.createEmbeddedDocuments ).toHaveBeenCalledTimes( 2 );
      expect( sentItemDataOfCall( 0 ).map( data => data.name ) ).toEqual( [ "ED4EFireball", "ED4Accounting" ] );
      expect( sentItemDataOfCall( 1 ).map( data => data.name ) ).toEqual( [ "ED4PatterncraftExtendedFireball" ] );
      const [ first, second ] = actor.createEmbeddedDocuments.mock.invocationCallOrder;
      expect( first ).toBeLessThan( second );
    } );

    it( "decides by the type of the resolved item, not by the kind of the entry", async () => {
      await createCharacter( baseCharacter( {
        entries: [ entryOf( "equipment", "ED4Odd", "spellKnack" ), entryOf( "skill", "ED4Accounting" ) ],
      } ) );

      expect( sentItemDataOfCall( 1 ).map( data => data.name ) ).toEqual( [ "ED4Odd" ] );
    } );

    it( "keeps the assigned IDs in both calls", async () => {
      await createCharacter( baseCharacter( {
        entries: [ entryOf( "spell", "ED4EFireball" ), entryOf( "knack", "ED4Extended", "spellKnack" ) ],
      } ) );

      for ( const [ , , options ] of actor.createEmbeddedDocuments.mock.calls ) {
        expect( options ).toEqual( { keepId: true } );
      }
    } );

    it( "gives every item an ID that is unique across both calls", async () => {
      await createCharacter( baseCharacter( {
        entries: [
          entryOf( "spell", "ED4EFireball" ),
          entryOf( "skill", "ED4Accounting" ),
          entryOf( "knack", "ED4Extended", "spellKnack" ),
        ],
      } ) );

      const ids = allSentItemData().map( item => item._id );
      expect( ids ).toHaveLength( 3 );
      expect( new Set( ids ).size ).toBe( 3 );
    } );

    it( "does not make the second call if the first one fails", async () => {
      actor.createEmbeddedDocuments.mockRejectedValueOnce( new Error( "invalid item" ) );

      const failure = await rejectionOf( createCharacter( baseCharacter( {
        entries: [ entryOf( "spell", "ED4EFireball" ), entryOf( "knack", "ED4Extended", "spellKnack" ) ],
      } ) ) );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( actor.createEmbeddedDocuments ).toHaveBeenCalledTimes( 1 );
      expect( actor.delete ).toHaveBeenCalledTimes( 1 );
    } );

    it( "deletes the actor and names the spell knack if it is missing from the second result", async () => {
      actor.createEmbeddedDocuments
        .mockImplementationOnce( async ( type, data ) => documentsFor( data ) )
        .mockImplementationOnce( async () => [] );

      const failure = await rejectionOf( createCharacter( baseCharacter( {
        entries: [ entryOf( "spell", "ED4EFireball" ), entryOf( "knack", "ED4Extended", "spellKnack" ) ],
      } ) ) );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( failure.cause.message ).toContain( "ED4Extended" );
      expect( failure.cause.message ).not.toContain( "ED4EFireball" );
      expect( actor.delete ).toHaveBeenCalledTimes( 1 );
      expect( actor.updateEmbeddedDocuments ).not.toHaveBeenCalled();
    } );

    it( "does not create the journal if the second call fails", async () => {
      actor.createEmbeddedDocuments
        .mockImplementationOnce( async ( type, data ) => documentsFor( data ) )
        .mockRejectedValueOnce( new Error( "invalid item" ) );

      await rejectionOf( createCharacter( baseCharacter( {
        journalData: { name: "Test Journal", pages: [] },
        entries:     [ entryOf( "spell", "ED4EFireball" ), entryOf( "knack", "ED4Extended", "spellKnack" ) ],
      } ) ) );

      expect( globalThis.JournalEntry.create ).not.toHaveBeenCalled();
    } );

  } );

  describe( "threads", () => {

    const threadEntry = ( name, effects ) => ( {
      kind:     "thread",
      resolved: {
        data: {
          name,
          type:   "thread",
          system: { level: 2, threadType: "patternItem" },
          effects,
          flags:  { "ed4e-steps2foundry": { secondStep: { magicId: "ED4CorePatternItem", target: "Mystic Defense" } } },
        },
        resolution:   "synthesized",
        secondStepId: "ED4CorePatternItem",
        itemType:     "thread",
      },
    } );

    const effect = { name: "Thread", type: "eae", disabled: false, transfer: true, system: {} };

    it( "creates threads in the first phase with their effects and flags", async () => {
      await createCharacter( baseCharacter( {
        entries: [ entryOf( "spell", "ED4EFireball" ), threadEntry( "Thread A", [ effect ] ) ],
      } ) );

      expect( actor.createEmbeddedDocuments ).toHaveBeenCalledTimes( 1 );
      const thread = sentItemData().find( data => data.name === "Thread A" );
      expect( thread.effects ).toEqual( [ effect ] );
      expect( thread.flags[ "ed4e-steps2foundry" ].secondStep.magicId ).toBe( "ED4CorePatternItem" );
    } );

    it( "passes the integrity check with threads present, and creates no effects for a thread without one", async () => {
      await expect( createCharacter( baseCharacter( {
        entries: [ threadEntry( "Thread A", [] ), threadEntry( "Thread B", [ effect ] ) ],
      } ) ) ).resolves.toBeDefined();

      const thread = sentItemData().find( data => data.name === "Thread A" );
      expect( thread.effects ).toEqual( [] );
      expect( actor.delete ).not.toHaveBeenCalled();
    } );

  } );

  describe( "LP history", () => {

    const earning = { amount: 1000, description: "earned" };
    const withSpending = ( entry, lpSpending ) => ( { ...entry, lpSpending } );

    it( "writes the earnings and one spending per item that has one, pointing to the created item", async () => {
      await createCharacter( baseCharacter( {
        entries: [
          withSpending( entryOf( "talent", "ED4AstralSight" ), { amount: 500, before: 1, after: 3 } ),
          entryOf( "skill", "ED4Swimming" ),
        ],
        lpEarnings: [ earning ],
      } ) );

      expect( actor.update ).toHaveBeenCalledTimes( 1 );
      expect( actor.update ).toHaveBeenCalledWith( {
        "system.lp.earnings":  [ earning ],
        "system.lp.spendings": [ {
          amount:      500,
          entityType:  "talent",
          name:        "ED4AstralSight",
          description: "S2F.Lp.spendingDescription",
          value:       { before: 1, after: 3 },
          itemId:      idOf( "ED4AstralSight" ),
        } ],
      } );
    } );

    it( "writes the LP history after the links and before the journal", async () => {
      await createCharacter( baseCharacter( {
        entries:     [ talentEntry( "ED4AstralSight", { sourceSecondStepId: "ED4Wizard" } ), entryOf( "discipline", "ED4Wizard" ) ],
        lpEarnings:  [ earning ],
        journalData: { name: "Log" },
      } ) );

      const order = [ actor.updateEmbeddedDocuments, actor.update, globalThis.JournalEntry.create ]
        .map( mock => mock.mock.invocationCallOrder[ 0 ] );
      expect( order ).toEqual( [ ...order ].sort( ( a, b ) => a - b ) );
    } );

    it( "writes nothing if there are no earnings and no spendings", async () => {
      await createCharacter( baseCharacter( { entries: [ entryOf( "skill", "ED4Swimming" ) ], lpEarnings: [] } ) );

      expect( actor.update ).not.toHaveBeenCalled();
    } );

    it( "deletes the actor and does not create the journal if writing the LP history fails", async () => {
      actor.update.mockRejectedValueOnce( new Error( "update failed" ) );

      const error = await rejectionOf( createCharacter( baseCharacter( {
        entries: [ entryOf( "skill", "ED4Swimming" ) ], lpEarnings: [ earning ], journalData: { name: "Log" },
      } ) ) );

      expect( error ).toBeInstanceOf( SecondStepImportError );
      expect( actor.delete ).toHaveBeenCalledTimes( 1 );
      expect( globalThis.JournalEntry.create ).not.toHaveBeenCalled();
    } );

  } );

  describe( "matrix spells", () => {

    it( "attunes the spell to a matrix talent", async () => {
      await createCharacter( baseCharacter( {
        entries: [
          entryOf( "spell", "ED4WCatchSpell" ),
          talentEntry( "ED4StandardMatrix", { spellSecondStepId: "ED4WCatchSpell" } ),
        ],
      } ) );

      expect( sentUpdates() ).toEqual( [ {
        _id:                    idOf( "ED4StandardMatrix" ),
        "system.matrix.spells": [ idOf( "ED4WCatchSpell" ) ],
      } ] );
    } );

    it( "attunes the spell to matrix equipment", async () => {
      await createCharacter( baseCharacter( {
        entries: [
          entryOf( "spell", "ED4ECloudSummon" ),
          equipmentMatrixEntry( "ED4FastoonsStaff", "ED4ECloudSummon" ),
        ],
      } ) );

      expect( sentUpdates() ).toEqual( [ {
        _id:                    idOf( "ED4FastoonsStaff" ),
        "system.matrix.spells": [ idOf( "ED4ECloudSummon" ) ],
      } ] );
    } );

    it( "attunes the same spell to several matrices", async () => {
      await createCharacter( baseCharacter( {
        entries: [
          entryOf( "spell", "ED4WCatchSpell" ),
          talentEntry( "ED4StandardMatrix", { spellSecondStepId: "ED4WCatchSpell" } ),
          talentEntry( "ED4EnhancedMatrix", { spellSecondStepId: "ED4WCatchSpell" } ),
        ],
      } ) );

      expect( sentUpdates() ).toHaveLength( 2 );
      expect( sentUpdates().every( update => update[ "system.matrix.spells" ][ 0 ] === idOf( "ED4WCatchSpell" ) ) )
        .toBe( true );
    } );

    it( "sends a single update for a talent that is both sourced and attuned", async () => {
      await createCharacter( baseCharacter( {
        entries: [
          entryOf( "discipline", "ED4Wizard" ),
          entryOf( "spell", "ED4WCatchSpell" ),
          talentEntry( "ED4StandardMatrix", {
            sourceSecondStepId:      "ED4Wizard",
            atLevel:                 2,
            spellSecondStepId:  "ED4WCatchSpell",
          } ),
        ],
      } ) );

      expect( sentUpdates() ).toEqual( [ {
        _id:                     idOf( "ED4StandardMatrix" ),
        "system.source.class":   idOf( "ED4Wizard" ),
        "system.source.atLevel": 2,
        "system.matrix.spells":  [ idOf( "ED4WCatchSpell" ) ],
      } ] );
    } );

    it( "sends no update for a matrix without a spell", async () => {
      await createCharacter( baseCharacter( {
        entries: [ entryOf( "spell", "ED4WCatchSpell" ), talentEntry( "ED4StandardMatrix" ) ],
      } ) );

      expect( actor.updateEmbeddedDocuments ).not.toHaveBeenCalled();
    } );

    it( "leaves a matrix alone whose spell the character does not have, and does not fail", async () => {
      await createCharacter( baseCharacter( {
        entries: [ talentEntry( "ED4StandardMatrix", { spellSecondStepId: "ED4Missing" } ) ],
      } ) );

      expect( actor.updateEmbeddedDocuments ).not.toHaveBeenCalled();
      expect( actor.delete ).not.toHaveBeenCalled();
    } );

  } );

  describe( "permissions", () => {

    it( "refuses before creating anything if the user may not create actors", async () => {
      globalThis.game.user.can.mockImplementation( permission => permission !== "ACTOR_CREATE" );

      const failure = await rejectionOf( createCharacter( baseCharacter() ) );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( globalThis.Actor.create ).not.toHaveBeenCalled();
    } );

    it( "refuses before creating anything if there is a log but the user may not create journals", async () => {
      globalThis.game.user.can.mockImplementation( permission => permission !== "JOURNAL_CREATE" );

      const failure = await rejectionOf(
        createCharacter( baseCharacter( { journalData: { name: "Test Journal", pages: [] } } ) ),
      );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( globalThis.Actor.create ).not.toHaveBeenCalled();
      expect( actor.delete ).not.toHaveBeenCalled();
    } );

    it( "does not need the permission to create journals if there is no log", async () => {
      globalThis.game.user.can.mockImplementation( permission => permission !== "JOURNAL_CREATE" );

      const result = await createCharacter( baseCharacter( { journalData: null } ) );

      expect( result.actor ).toBe( actor );
    } );

  } );

  describe( "rollback", () => {

    it( "does not delete anything if the actor cannot be created", async () => {
      const error = new Error( "no actor" );
      globalThis.Actor.create.mockRejectedValue( error );

      const failure = await rejectionOf( createCharacter( baseCharacter( { journalData: { name: "J", pages: [] } } ) ) );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( failure.cause ).toBe( error );
      expect( actor.delete ).not.toHaveBeenCalled();
      expect( actor.createEmbeddedDocuments ).not.toHaveBeenCalled();
      expect( globalThis.JournalEntry.create ).not.toHaveBeenCalled();
    } );

    it( "deletes the actor and throws if the items cannot be created", async () => {
      const error = new Error( "invalid item" );
      actor.createEmbeddedDocuments.mockRejectedValue( error );

      const failure = await rejectionOf( createCharacter( baseCharacter() ) );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( failure.cause ).toBe( error );
      expect( actor.delete ).toHaveBeenCalledTimes( 1 );
    } );

    it( "deletes the actor and names the item if a document is missing from the result", async () => {
      actor.createEmbeddedDocuments.mockImplementation( async ( type, data ) => documentsFor( data ).slice( 0, -1 ) );
      const character = baseCharacter( {
        entries: [ simpleEntry( "namegiver", "ED4Windling" ), simpleEntry( "skill", "ED4Accounting" ) ],
      } );

      const failure = await rejectionOf( createCharacter( character ) );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( failure.cause.message ).toContain( "ED4Accounting" );
      expect( failure.cause.message ).not.toContain( "ED4Windling" );
      expect( actor.delete ).toHaveBeenCalledTimes( 1 );
    } );

    it( "does not link anything if a document is missing from the result", async () => {
      actor.createEmbeddedDocuments.mockImplementation( async ( type, data ) => documentsFor( data ).slice( 1 ) );

      await rejectionOf( createCharacter( pathCharacter() ) );

      expect( actor.updateEmbeddedDocuments ).not.toHaveBeenCalled();
    } );

    it( "deletes the actor if Foundry does not keep the IDs that were assigned", async () => {
      actor.createEmbeddedDocuments.mockImplementation( async ( type, data ) => withOtherIds( documentsFor( data ) ) );

      const failure = await rejectionOf( createCharacter( pathCharacter() ) );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( actor.delete ).toHaveBeenCalledTimes( 1 );
      expect( actor.updateEmbeddedDocuments ).not.toHaveBeenCalled();
    } );

    it( "deletes the actor if linking the items fails", async () => {
      const error = new Error( "update failed" );
      actor.updateEmbeddedDocuments.mockRejectedValue( error );

      const failure = await rejectionOf( createCharacter( baseCharacter( {
        entries: [
          simpleEntry( "discipline", "ED4Wizard" ),
          talentEntry( "ED4AstralSight", { sourceSecondStepId: "ED4Wizard", atLevel: 1 } ),
        ],
      } ) ) );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( failure.cause ).toBe( error );
      expect( actor.delete ).toHaveBeenCalledTimes( 1 );
    } );

    it( "deletes the actor if the journal cannot be created", async () => {
      const error = new Error( "journal vetoed" );
      globalThis.JournalEntry.create.mockRejectedValue( error );

      const failure = await rejectionOf(
        createCharacter( baseCharacter( { journalData: { name: "Test Journal", pages: [] } } ) ),
      );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( failure.cause ).toBe( error );
      expect( actor.delete ).toHaveBeenCalledTimes( 1 );
    } );

    it( "does not try to create the journal if the items failed", async () => {
      actor.createEmbeddedDocuments.mockRejectedValue( new Error( "invalid item" ) );

      await rejectionOf( createCharacter( baseCharacter( { journalData: { name: "Test Journal", pages: [] } } ) ) );

      expect( globalThis.JournalEntry.create ).not.toHaveBeenCalled();
    } );

    it( "still throws the original error if deleting the actor fails as well", async () => {
      const error = new Error( "invalid item" );
      actor.createEmbeddedDocuments.mockRejectedValue( error );
      actor.delete.mockRejectedValue( new Error( "cannot delete" ) );

      const failure = await rejectionOf( createCharacter( baseCharacter() ) );

      expect( failure ).toBeInstanceOf( SecondStepImportError );
      expect( failure.cause ).toBe( error );
    } );

    it( "does not roll back if everything worked", async () => {
      await createCharacter( baseCharacter( { journalData: { name: "Test Journal", pages: [] } } ) );

      expect( actor.delete ).not.toHaveBeenCalled();
    } );

  } );

} );