import { describe, expect, it } from "vitest";
import { MODULE_ID } from "../../../module/config.mjs";
import { buildImportReport } from "../../../module/importers/report.mjs";

function entry( {
  kind = "skill",
  name = "Test Item",
  secondStepId = "ED4TestItem",
  itemType = "skill",
  resolution = "uuid",
  unresolved = false,
} = {} ) {
  return {
    kind,
    resolved: {
      data: {
        name,
        type: itemType,
        ...( unresolved ? { flags: { [ MODULE_ID ]: { unresolved: true } } } : {} ),
      },
      resolution,
      secondStepId,
      itemType,
    },
  };
}

function baseCharacter( overrides = {} ) {
  return {
    actorData:     { name: "Test Name" },
    journalData:   null,
    entries:       [],
    deferred:      {},
    skippedKnacks: [],
    ...overrides,
  };
}

describe( "buildImportReport", () => {

  it( "names the character", () => {
    expect( buildImportReport( baseCharacter() ).characterName ).toBe( "Test Name" );
  } );

  it( "counts the items to be created", () => {
    const report = buildImportReport( baseCharacter( { entries: [ entry(), entry(), entry() ] } ) );

    expect( report.itemCount ).toBe( 3 );
  } );

  describe( "resolutions", () => {

    it( "counts the items by the way they were resolved", () => {
      const report = buildImportReport( baseCharacter( {
        entries: [
          entry( { resolution: "uuid" } ),
          entry( { resolution: "uuid" } ),
          entry( { resolution: "edid" } ),
          entry( { resolution: "synthesized", unresolved: true } ),
        ],
      } ) );

      expect( report.resolutions ).toEqual( { uuid: 2, edid: 1, synthesized: 1 } );
    } );

    it( "reports zero for every way if there are no items", () => {
      expect( buildImportReport( baseCharacter() ).resolutions ).toEqual( { uuid: 0, edid: 0, synthesized: 0 } );
    } );

  } );

  describe( "unresolved items", () => {

    it( "lists the flagged items with what the GM needs to find them", () => {
      const report = buildImportReport( baseCharacter( {
        entries: [
          entry( { kind: "talent", name: "Fireblood", secondStepId: "ED4Fireblood", itemType: "talent", resolution: "synthesized", unresolved: true } ),
        ],
      } ) );

      expect( report.unresolved ).toEqual( [
        { kind: "talent", name: "Fireblood", itemType: "talent", secondStepId: "ED4Fireblood" },
      ] );
    } );

    it( "keeps the order of the entries", () => {
      const report = buildImportReport( baseCharacter( {
        entries: [
          entry( { secondStepId: "ED4First", resolution: "synthesized", unresolved: true } ),
          entry( { secondStepId: "ED4Resolved" } ),
          entry( { secondStepId: "ED4Second", resolution: "synthesized", unresolved: true } ),
        ],
      } ) );

      expect( report.unresolved.map( item => item.secondStepId ) ).toEqual( [ "ED4First", "ED4Second" ] );
    } );

    it( "does not list items that were synthesized on purpose, like coins", () => {
      const report = buildImportReport( baseCharacter( {
        entries: [
          entry( { kind: "equipment", itemType: "equipment", resolution: "synthesized", unresolved: false } ),
        ],
      } ) );

      expect( report.unresolved ).toEqual( [] );
      expect( report.resolutions.synthesized ).toBe( 1 );
    } );

    it( "is empty if everything was resolved", () => {
      const report = buildImportReport( baseCharacter( { entries: [ entry(), entry( { resolution: "edid" } ) ] } ) );

      expect( report.unresolved ).toEqual( [] );
    } );

  } );

  describe( "skipped knacks", () => {

    const knack = ( name, secondStepId ) => ( { name, secondStepId } );

    it( "lists the knacks that were not imported, in the given order", () => {
      const skippedKnacks = [
        knack( "Learn Improved Spells", "ED4PatterncraftLearnImprovedSpells" ),
        knack( "Jinx", "ED4ArcaneMutteringsJinx" ),
      ];

      const report = buildImportReport( baseCharacter( { skippedKnacks } ) );

      expect( report.skippedKnacks ).toEqual( skippedKnacks );
    } );

    it( "has no skipped knacks if none were skipped", () => {
      expect( buildImportReport( baseCharacter() ).skippedKnacks ).toEqual( [] );
    } );

    it( "does not count skipped knacks as a deferred section", () => {
      const report = buildImportReport( baseCharacter( {
        skippedKnacks: [ knack( "Jinx", "ED4ArcaneMutteringsJinx" ) ],
        deferred:      { magic: 2 },
      } ) );

      expect( report.deferred ).toEqual( [ { section: "magic", count: 2 } ] );
    } );

    it( "copies the knacks, so changing the report cannot change the character", () => {
      const character = baseCharacter( { skippedKnacks: [ knack( "Jinx", "ED4ArcaneMutteringsJinx" ) ] } );

      const report = buildImportReport( character );

      expect( report.skippedKnacks ).not.toBe( character.skippedKnacks );
      expect( report.skippedKnacks[ 0 ] ).not.toBe( character.skippedKnacks[ 0 ] );
    } );

  } );

  describe( "threads", () => {

    const thread = ( overrides = {} ) => ( {
      patternName: "Core Pattern Item", rank: 2, targetLabel: "Mystic Defense", effect: null, ...overrides,
    } );

    it( "counts the threads and lists pattern, rank and target of each", () => {
      const report = buildImportReport( baseCharacter( { threads: [ thread(), thread( { rank: 5 } ) ] } ) );

      expect( report.threads ).toBe( 2 );
      expect( report.wovenLater ).toEqual( [
        { pattern: "Core Pattern Item", rank: 2, target: "Mystic Defense" },
        { pattern: "Core Pattern Item", rank: 5, target: "Mystic Defense" },
      ] );
    } );

    it( "does not count threads as resolved items", () => {
      const report = buildImportReport( baseCharacter( {
        entries: [ { kind: "thread", resolved: { data: { name: "T" }, secondStepId: "ED4X", itemType: "thread" } } ],
      } ) );

      expect( report.resolutions ).toEqual( { uuid: 0, edid: 0, synthesized: 0 } );
    } );

    it( "flags ability effects only if a thread has one", () => {
      const ability = thread( { effect: { key: "system.level", transferTarget: "ability" } } );

      expect( buildImportReport( baseCharacter( { threads: [ thread() ] } ) ).abilityEffects ).toBe( false );
      expect( buildImportReport( baseCharacter( { threads: [ ability ] } ) ).abilityEffects ).toBe( true );
    } );

    it( "passes on the skipped magic and the warnings", () => {
      const skippedMagic = [ { name: "Blood Promise", secondStepId: "ED4BloodPromise" } ];

      const report = buildImportReport( baseCharacter( { skippedMagic, warnings: [ "careful" ] } ) );

      expect( report.skippedMagic ).toEqual( skippedMagic );
      expect( report.warnings ).toEqual( [ "careful" ] );
    } );

  } );

  describe( "effects", () => {

    it( "lists the actor effects, then the talent effects with the name of their talent", () => {
      const report = buildImportReport( baseCharacter( {
        effects:       [ { name: "Spell effect" } ],
        talentEffects: [ { talent: { resolved: { data: { name: "Avoid Blow" } } }, effect: { name: "Custom" } } ],
      } ) );

      expect( report.effects ).toEqual( [ { name: "Spell effect" }, { name: "Custom", talent: "Avoid Blow" } ] );
    } );

    it( "passes on the skipped effects, and is empty without effects", () => {
      const skippedEffects = [ { name: "Wood Skin", secondStepId: "ED4WoodSkin" } ];

      expect( buildImportReport( baseCharacter( { skippedEffects } ) ).skippedEffects ).toEqual( skippedEffects );
      expect( buildImportReport( baseCharacter() ) ).toMatchObject( { effects: [], skippedEffects: [] } );
    } );

  } );

  describe( "legend points", () => {

    it( "adds up the earnings and the spendings of the entries", () => {
      const report = buildImportReport( baseCharacter( {
        entries:    [
          { ...entry( { kind: "talent" } ), lpSpending: { amount: 500, before: 0, after: 2 } },
          { ...entry( { kind: "skill" } ), lpSpending: { amount: 300, before: 1, after: 2 } },
          entry(),
        ],
        lpEarnings: [ { amount: 1000, description: "earned" } ],
      } ) );

      expect( report.lp ).toEqual( { earned: 1000, spent: 800 } );
    } );

    it( "is 0 for both without LP data", () => {
      expect( buildImportReport( baseCharacter() ).lp ).toEqual( { earned: 0, spent: 0 } );
    } );

  } );

  describe( "deferred sections", () => {

    it( "lists the sections that were not imported, with their counts, in the given order", () => {
      const report = buildImportReport( baseCharacter( {
        deferred: { threadItems: 3, matrixGrants: 0, magic: 2, legendPoints: 1200 },
      } ) );

      expect( report.deferred ).toEqual( [
        { section: "threadItems", count: 3 },
        { section: "magic", count: 2 },
        { section: "legendPoints", count: 1200 },
      ] );
    } );

    it( "is empty if there is nothing that was not imported", () => {
      const report = buildImportReport( baseCharacter( { deferred: { threadItems: 0, magic: 0 } } ) );

      expect( report.deferred ).toEqual( [] );
    } );

  } );

  it( "does not change the data it was given", () => {
    const character = baseCharacter( {
      entries:  [ entry( { resolution: "synthesized", unresolved: true } ) ],
      deferred: { threadItems: 1 },
    } );
    const snapshot = structuredClone( character );

    buildImportReport( character );

    expect( character ).toEqual( snapshot );
  } );

} );