import { afterEach, describe, expect, it, vi } from "vitest";
import { adaptThreads, getChangePhase } from "../../../module/adapters/threads.mjs";
import {
  adaptedSkill, adaptedTalent, idSource, parsedMagic, parsedThread,
} from "../../helpers/factories.mjs";

const MYSTIC_DEFENSE = "system.characteristics.defenses.mystical.value";
const SPELLCASTING_UID = "ab9fd1dc-e81e-4f92-849d-18872aa78d74";

const adapt = ( magic, talents = [], skills = [] ) => adaptThreads( magic, talents, skills, "Tester" );

describe( "adaptThreads", () => {

  afterEach( () => {
    vi.mocked( _loc ).mockImplementation( key => key );
  } );

  it( "turns a core pattern with a stat thread into a patternItem thread with an owner effect", () => {
    const { threads, skipped, warnings } = adapt( [ parsedMagic() ] );

    expect( skipped ).toEqual( [] );
    expect( warnings ).toEqual( [] );
    expect( threads ).toHaveLength( 1 );
    expect( threads[ 0 ] ).toMatchObject( {
      name:        "ED.Item.Thread.defaultName",
      patternName: "Core Pattern Item",
      threadType:  "patternItem",
      rank:        2,
      active:      true,
      effect:      { key: MYSTIC_DEFENSE, transferTarget: "owner" },
    } );
    expect( _loc ).toHaveBeenCalledWith(
      "ED.Item.Thread.defaultName",
      { fromActor: "Tester", threadTarget: "Core Pattern Item" },
    );
  } );

  it.each( [ "ED4GroupTruePattern", "SKGroupTruePattern" ] )( "makes %s a groupPattern", ( id ) => {
    const source = id.slice( 0, id.indexOf( "Group" ) );
    const { threads } = adapt( [ parsedMagic( { id: idSource( id, source ) } ) ] );

    expect( threads[ 0 ].threadType ).toBe( "groupPattern" );
  } );

  it( "creates an ability effect for a UID target found among the talents", () => {
    const talent = adaptedTalent( "ED4Spellcasting", { edid: "spellcasting" }, SPELLCASTING_UID );
    const magic = parsedMagic( {
      threads: [ parsedThread( { rank: 5, target: idSource( SPELLCASTING_UID, "" ) } ) ],
    } );

    const { threads, warnings } = adapt( [ magic ], [ talent ] );

    expect( warnings ).toEqual( [] );
    expect( threads[ 0 ].effect ).toEqual( {
      key: "system.level", transferTarget: "ability", abilityEdid: "spellcasting",
    } );
    expect( threads[ 0 ].targetLabel ).toBe( "ED4Spellcasting" );
  } );

  it( "creates an ability effect for a UID target found among the skills", () => {
    const skill = adaptedSkill( "ED4Swimming", { edid: "swimming" }, "skill-uid" );
    const magic = parsedMagic( { threads: [ parsedThread( { target: idSource( "skill-uid", "" ) } ) ] } );

    const { threads } = adapt( [ magic ], [], [ skill ] );

    expect( threads[ 0 ].effect ).toEqual( {
      key: "system.level", transferTarget: "ability", abilityEdid: "swimming",
    } );
  } );

  it( "creates the thread without an effect, and warns, if the UID is not a talent or skill", () => {
    const magic = parsedMagic( { threads: [ parsedThread( { target: idSource( "unknown-uid", "" ) } ) ] } );

    const { threads, warnings } = adapt( [ magic ], [ adaptedTalent( "ED4Other", { edid: "x" }, "other" ) ] );

    expect( threads ).toHaveLength( 1 );
    expect( threads[ 0 ].effect ).toBeNull();
    expect( warnings ).toEqual( [ "S2F.Thread.warning.unknownTarget" ] );
  } );

  it( "creates the thread without an effect, and warns, if the target ability has no EDID", () => {
    const talent = adaptedTalent( "ED4Spellcasting", {}, SPELLCASTING_UID );
    const magic = parsedMagic( { threads: [ parsedThread( { target: idSource( SPELLCASTING_UID, "" ) } ) ] } );

    const { threads, warnings } = adapt( [ magic ], [ talent ] );

    expect( threads ).toHaveLength( 1 );
    expect( threads[ 0 ].effect ).toBeNull();
    expect( threads[ 0 ].targetLabel ).toBe( "ED4Spellcasting" );
    expect( warnings ).toEqual( [ "S2F.Thread.warning.targetWithoutEdid" ] );
    expect( _loc ).toHaveBeenCalledWith( "S2F.Thread.warning.targetWithoutEdid", { name: "ED4Spellcasting" } );
  } );

  it.each( [ null, undefined ] )( "creates no effect and an empty label for target %s", ( target ) => {
    const { threads, warnings } = adapt( [ parsedMagic( { threads: [ parsedThread( { target } ) ] } ) ] );

    expect( threads[ 0 ].effect ).toBeNull();
    expect( threads[ 0 ].targetLabel ).toBe( "" );
    expect( warnings ).toEqual( [] );
  } );

  it( "skips a thread with a rank below 1 with a warning, and keeps the other threads", () => {
    const magic = parsedMagic( { threads: [ parsedThread( { rank: -1 } ), parsedThread( { rank: 3 } ) ] } );

    const { threads, warnings } = adapt( [ magic ] );

    expect( threads.map( thread => thread.rank ) ).toEqual( [ 3 ] );
    expect( warnings ).toHaveLength( 1 );
  } );

  it( "keeps the thread but marks it inactive if the magic is not applicable", () => {
    const { threads } = adapt( [ parsedMagic( { active: false } ) ] );

    expect( threads[ 0 ].active ).toBe( false );
  } );

  it( "skips a magic entry without threads and reports it by name", () => {
    const magic = parsedMagic( { id: idSource( "ED4BloodPromise" ), threads: [] } );

    const { threads, skipped } = adapt( [ magic ] );

    expect( threads ).toEqual( [] );
    expect( skipped ).toEqual( [ { name: "Blood Promise", secondStepId: "ED4BloodPromise" } ] );
  } );

  it( "escapes HTML in the description", () => {
    vi.mocked( _loc ).mockImplementation( ( key, data ) => key === "S2F.Thread.description"
      ? `${ data.pattern } ${ data.rank } ${ data.target }`
      : key );
    const talent = adaptedTalent( "ED4Spellcasting", { edid: "spellcasting" }, "uid" );
    talent.resolved.data.name = "<b>Evil</b>";
    const magic = parsedMagic( { threads: [ parsedThread( { target: idSource( "uid", "" ) } ) ] } );

    const { threads } = adapt( [ magic ], [ talent ] );

    expect( threads[ 0 ].description ).toContain( "&lt;b&gt;Evil&lt;/b&gt;" );
    expect( threads[ 0 ].description ).not.toContain( "<b>" );
  } );

} );

describe( "getChangePhase", () => {

  it( "uses final for defenses and initial for system.level and unknown keys", () => {
    expect( getChangePhase( MYSTIC_DEFENSE ) ).toBe( "final" );
    expect( getChangePhase( "system.level" ) ).toBe( "initial" );
    expect( getChangePhase( "system.something.else" ) ).toBe( "initial" );
  } );

} );
