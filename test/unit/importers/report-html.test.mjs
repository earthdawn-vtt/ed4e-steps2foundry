import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildReportHtml } from "../../../module/importers/report.mjs";

const countText = ( key, count ) => `${ key } ${ JSON.stringify( { count } ) }`;

const item = ( kind, name, secondStepId ) => ( { kind, name, itemType: kind, secondStepId } );

function baseReport( overrides = {} ) {
  return {
    characterName: "Test Name",
    itemCount:     0,
    resolutions:   { uuid: 0, edid: 0, synthesized: 0 },
    unresolved:    [],
    skippedKnacks: [],
    deferred:      [],
    ...overrides,
  };
}

const listItemCount = html => ( html.match( /<li>/g ) ?? [] ).length;

describe( "buildReportHtml", () => {

  beforeEach( () => {
    // The global stub only returns the key. This one also shows the data, so the numbers can be checked.
    vi.stubGlobal( "_loc", ( key, data ) => ( data ? `${ key } ${ JSON.stringify( data ) }` : key ) );
  } );

  describe( "resolutions", () => {

    it( "always starts with the resolutions heading, even for an empty report", () => {
      const html = buildReportHtml( baseReport() );

      expect( typeof html ).toBe( "string" );
      expect( html ).toContain( "<h3>S2F.Report.heading.resolutions</h3>" );
    } );

    it.each( [
      [ "uuid", 3 ],
      [ "edid", 2 ],
      [ "synthesized", 1 ],
    ] )( "shows how many items were resolved by %s", ( way, count ) => {
      const html = buildReportHtml( baseReport( { resolutions: { uuid: 3, edid: 2, synthesized: 1 } } ) );

      expect( html ).toContain( countText( `S2F.Report.resolutions.${ way }`, count ) );
    } );

  } );

  describe( "unresolved items", () => {

    it( "leaves the section out if everything was resolved", () => {
      expect( buildReportHtml( baseReport() ) ).not.toContain( "S2F.Report.heading.unresolved" );
    } );

    it( "groups the unresolved items by kind, with the number of items in the heading", () => {
      const html = buildReportHtml( baseReport( {
        unresolved: [ item( "talent", "Fire Blast", "ED4FireBlast" ), item( "talent", "Air Dance", "ED4AirDance" ), item( "skill", "Accounting", "ED4Knowledge" ) ],
      } ) );

      expect( html ).toContain( "<h3>S2F.Report.heading.unresolved</h3>" );
      expect( html ).toContain( `<h4>${ countText( "S2F.Report.kind.talent", 2 ) }</h4>` );
      expect( html ).toContain( `<h4>${ countText( "S2F.Report.kind.skill", 1 ) }</h4>` );
    } );

    it( "lists every item with its name and its Second Step ID", () => {
      const html = buildReportHtml( baseReport( { unresolved: [ item( "talent", "Fire Blast", "ED4FireBlast" ) ] } ) );

      expect( html ).toContain( "Fire Blast" );
      expect( html ).toContain( "<code>ED4FireBlast</code>" );
    } );

    it( "shows the groups in a fixed order, not in the order the items came in", () => {
      const html = buildReportHtml( baseReport( {
        unresolved: [
          item( "equipment", "Dagger", "Dagger" ),
          item( "spell", "Crunch Climb", "ED4ECrunchClimb" ),
          item( "skill", "Accounting", "ED4Knowledge" ),
          item( "knack", "Jinx", "ED4ArcaneMutteringsJinx" ),
          item( "talent", "Fire Blast", "ED4FireBlast" ),
        ],
      } ) );

      const positions = [ "talent", "knack", "skill", "spell", "equipment" ]
        .map( kind => html.indexOf( `S2F.Report.kind.${ kind }` ) );
      expect( positions.every( position => position >= 0 ) ).toBe( true );
      expect( positions ).toEqual( [ ...positions ].sort( ( a, b ) => a - b ) );
    } );

    it( "keeps the order of the items within a group", () => {
      const html = buildReportHtml( baseReport( {
        unresolved: [ item( "talent", "Zeta", "ED4Zeta" ), item( "talent", "Alpha", "ED4Alpha" ) ],
      } ) );

      expect( html.indexOf( "Zeta" ) ).toBeLessThan( html.indexOf( "Alpha" ) );
    } );

    it( "still lists a kind that is not known, after the known ones", () => {
      const html = buildReportHtml( baseReport( {
        unresolved: [ item( "somethingNew", "Strange", "ED4Strange" ), item( "talent", "Fire Blast", "ED4FireBlast" ) ],
      } ) );

      expect( html ).toContain( "S2F.Report.kind.somethingNew" );
      expect( html.indexOf( "S2F.Report.kind.talent" ) ).toBeLessThan( html.indexOf( "S2F.Report.kind.somethingNew" ) );
    } );

    it( "escapes names and IDs, which come from the file", () => {
      const html = buildReportHtml( baseReport( {
        unresolved: [ item( "talent", "<img src=x onerror=alert(1)>", "ED4<script>" ) ],
      } ) );

      expect( html ).not.toContain( "<img" );
      expect( html ).not.toContain( "<script>" );
      expect( html ).toContain( "&lt;img" );
      expect( html ).toContain( "&lt;script&gt;" );
    } );

  } );

  describe( "skipped knacks", () => {

    const knack = ( name, secondStepId ) => ( { name, secondStepId } );

    it( "leaves the section out if no knack was skipped", () => {
      expect( buildReportHtml( baseReport() ) ).not.toContain( "S2F.Report.heading.skippedKnacks" );
    } );

    it( "shows a heading with the number of knacks", () => {
      const html = buildReportHtml( baseReport( {
        skippedKnacks: [ knack( "Jinx", "ED4ArcaneMutteringsJinx" ), knack( "Epic", "ED4EmotionSongEpic" ) ],
      } ) );

      expect( html ).toContain( `<h3>${ countText( "S2F.Report.heading.skippedKnacks", 2 ) }</h3>` );
    } );

    it( "lists every knack by name, with its Second Step ID", () => {
      const html = buildReportHtml( baseReport( {
        skippedKnacks: [ knack( "Learn Improved Spells", "ED4PatterncraftLearnImprovedSpells" ) ],
      } ) );

      expect( html ).toContain( "Learn Improved Spells" );
      expect( html ).toContain( "<code>ED4PatterncraftLearnImprovedSpells</code>" );
    } );

    it( "keeps the order of the knacks", () => {
      const html = buildReportHtml( baseReport( {
        skippedKnacks: [ knack( "Zeta", "ED4Zeta" ), knack( "Alpha", "ED4Alpha" ) ],
      } ) );

      expect( html.indexOf( "Zeta" ) ).toBeLessThan( html.indexOf( "Alpha" ) );
    } );

    it( "has one list entry for every knack", () => {
      const html = buildReportHtml( baseReport( {
        skippedKnacks: [ knack( "Jinx", "ED4ArcaneMutteringsJinx" ), knack( "Epic", "ED4EmotionSongEpic" ) ],
      } ) );

      expect( listItemCount( html ) ).toBe( 3 + 2 );
    } );

    it( "escapes names and IDs, which come from the file", () => {
      const html = buildReportHtml( baseReport( {
        skippedKnacks: [ knack( "<img src=x onerror=alert(1)>", "ED4<script>" ) ],
      } ) );

      expect( html ).not.toContain( "<img" );
      expect( html ).not.toContain( "<script>" );
      expect( html ).toContain( "&lt;img" );
      expect( html ).toContain( "&lt;script&gt;" );
    } );

    it( "comes after the unresolved items and before the deferred sections", () => {
      const html = buildReportHtml( baseReport( {
        unresolved:    [ item( "talent", "Fire Blast", "ED4FireBlast" ) ],
        skippedKnacks: [ knack( "Jinx", "ED4ArcaneMutteringsJinx" ) ],
        deferred:      [ { section: "magic", count: 2 } ],
      } ) );

      const positions = [ "unresolved", "skippedKnacks", "deferred" ]
        .map( heading => html.indexOf( `S2F.Report.heading.${ heading }` ) );
      expect( positions.every( position => position >= 0 ) ).toBe( true );
      expect( positions ).toEqual( [ ...positions ].sort( ( a, b ) => a - b ) );
    } );

  } );

  describe( "threads, skipped magic and warnings", () => {

    const thread = { pattern: "<b>Core</b>", rank: 2, target: "Mystic Defense" };

    it( "leaves all three sections out if there is nothing to list", () => {
      const html = buildReportHtml( baseReport() );

      expect( html ).not.toContain( "S2F.Report.heading.threads" );
      expect( html ).not.toContain( "S2F.Report.heading.skippedMagic" );
      expect( html ).not.toContain( "S2F.Report.heading.warnings" );
      expect( html ).not.toContain( "S2F.Report.abilityEffectsNote" );
    } );

    it( "lists the threads with the note, escaped, and the ability note only if needed", () => {
      const withThreads = buildReportHtml( baseReport( { threads: 1, wovenLater: [ thread ] } ) );
      const withAbility = buildReportHtml( baseReport( {
        threads: 1, wovenLater: [ thread ], abilityEffects: true,
      } ) );

      expect( withThreads ).toContain( `<h3>${ countText( "S2F.Report.heading.threads", 1 ) }</h3>` );
      expect( withThreads ).toContain( "S2F.Report.threadsNote" );
      expect( withThreads ).toContain( "&lt;b&gt;Core&lt;/b&gt;" );
      expect( withThreads ).not.toContain( "<b>" );
      expect( withThreads ).not.toContain( "S2F.Report.abilityEffectsNote" );
      expect( withAbility ).toContain( "S2F.Report.abilityEffectsNote" );
    } );

    it( "lists skipped magic and warnings, escaped, after the knack section", () => {
      const html = buildReportHtml( baseReport( {
        skippedKnacks: [ { name: "Jinx", secondStepId: "ED4Jinx" } ],
        skippedMagic:  [ { name: "<i>Blood</i>", secondStepId: "ED4<script>" } ],
        warnings:      [ "<u>careful</u>" ],
      } ) );

      expect( html ).not.toContain( "<i>" );
      expect( html ).not.toContain( "<u>" );
      expect( html ).not.toContain( "<script>" );
      const positions = [ "skippedKnacks", "skippedMagic", "warnings" ]
        .map( heading => html.indexOf( `S2F.Report.heading.${ heading }` ) );
      expect( positions.every( position => position >= 0 ) ).toBe( true );
      expect( positions ).toEqual( [ ...positions ].sort( ( a, b ) => a - b ) );
    } );

  } );

  describe( "effects", () => {

    it( "leaves both sections out if there is nothing to list", () => {
      const html = buildReportHtml( baseReport( { effects: [], skippedEffects: [] } ) );

      expect( html ).not.toContain( "S2F.Report.heading.effects" );
      expect( html ).not.toContain( "S2F.Report.heading.skippedEffects" );
    } );

    it( "lists the imported effects, with the talent if one is on a talent, and the skipped ones, escaped", () => {
      const html = buildReportHtml( baseReport( {
        effects:        [ { name: "<b>Spell</b>" }, { name: "Custom", talent: "Avoid Blow" } ],
        skippedEffects: [ { name: "<i>Wood Skin</i>", secondStepId: "ED4WoodSkin" } ],
      } ) );

      expect( html ).toContain( `<h3>${ countText( "S2F.Report.heading.effects", 2 ) }</h3>` );
      expect( html ).toContain( "<li>&lt;b&gt;Spell&lt;/b&gt;</li>" );
      expect( html ).toContain( "S2F.Report.effectOnTalent" );
      expect( html ).toContain( `<h3>${ countText( "S2F.Report.heading.skippedEffects", 1 ) }</h3>` );
      expect( html ).not.toContain( "<b>" );
      expect( html ).not.toContain( "<i>" );
    } );

    it( "comes after the skipped magic and before the warnings", () => {
      const html = buildReportHtml( baseReport( {
        skippedMagic:   [ { name: "Blood", secondStepId: "ED4Blood" } ],
        effects:        [ { name: "Spell" } ],
        skippedEffects: [ { name: "Wood Skin", secondStepId: "ED4WoodSkin" } ],
        warnings:       [ "careful" ],
      } ) );

      const positions = [ "skippedMagic", "effects", "skippedEffects", "warnings" ]
        .map( heading => html.indexOf( `S2F.Report.heading.${ heading }` ) );
      expect( positions.every( position => position >= 0 ) ).toBe( true );
      expect( positions ).toEqual( [ ...positions ].sort( ( a, b ) => a - b ) );
    } );

  } );

  describe( "legend points", () => {

    it( "leaves the section out if nothing was earned or spent", () => {
      const html = buildReportHtml( baseReport( { lp: { earned: 0, spent: 0 } } ) );

      expect( html ).not.toContain( "S2F.Report.heading.lp" );
    } );

    it( "lists earned and spent legend points with the note, after the effects and before the warnings", () => {
      const html = buildReportHtml( baseReport( {
        effects:  [ { name: "Spell" } ],
        lp:       { earned: 1000, spent: 800 },
        warnings: [ "careful" ],
      } ) );

      expect( html ).toContain( `<li>${ countText( "S2F.Report.lp.earned", 1000 ) }</li>` );
      expect( html ).toContain( `<li>${ countText( "S2F.Report.lp.spent", 800 ) }</li>` );
      expect( html ).toContain( "<p>S2F.Report.lp.note</p>" );
      const positions = [ "heading.effects", "heading.lp", "heading.warnings" ]
        .map( key => html.indexOf( `S2F.Report.${ key }` ) );
      expect( positions ).toEqual( [ ...positions ].sort( ( a, b ) => a - b ) );
    } );

  } );

  describe( "deferred sections", () => {

    it( "leaves the section out if everything was imported", () => {
      expect( buildReportHtml( baseReport() ) ).not.toContain( "S2F.Report.heading.deferred" );
    } );

    it( "lists the sections that were not imported, with their counts, in the order of the report", () => {
      const html = buildReportHtml( baseReport( {
        deferred: [ { section: "threadItems", count: 3 }, { section: "legendPoints", count: 1200 } ],
      } ) );

      expect( html ).toContain( "<h3>S2F.Report.heading.deferred</h3>" );
      expect( html ).toContain( countText( "S2F.Report.deferred.threadItems", 3 ) );
      expect( html ).toContain( countText( "S2F.Report.deferred.legendPoints", 1200 ) );
      expect( html.indexOf( "threadItems" ) ).toBeLessThan( html.indexOf( "legendPoints" ) );
    } );

  } );

  it( "has one list entry for every way, every unresolved item and every deferred section", () => {
    const html = buildReportHtml( baseReport( {
      unresolved: [ item( "talent", "Fire Blast", "ED4FireBlast" ), item( "skill", "Accounting", "ED4Knowledge" ) ],
      deferred:   [ { section: "knacks", count: 2 } ],
    } ) );

    expect( listItemCount( html ) ).toBe( 3 + 2 + 1 );
  } );

} );
