import { describe, expect, it } from "vitest";
import { adaptEffects, getChangePhase, toEffectData } from "../../../module/adapters/effects.mjs";
import {
  adaptedTalent, idSource, parsedEffect, parsedEffectModifier, parsedHomebrewEffect,
} from "../../helpers/factories.mjs";

const MELEE_ATTACKS = "system.globalModifiers.allCloseAttacks.value";
const STRENGTH_STEP = "system.attributes.str.step";

const adapt = ( effects, homebrewEffects, talents = [] ) => adaptEffects( effects, homebrewEffects, talents );

/** A homebrew definition with the given modifiers, and an active entry that points to it. */
const withModifiers = ( modifiers, effectOverrides = {} ) => [
  [ parsedEffect( effectOverrides ) ],
  [ parsedHomebrewEffect( { modifiers } ) ],
];

describe( "adaptEffects", () => {

  it( "turns a homebrew effect into an enabled actor effect with its changes and phases", () => {
    const { actorEffects, talentEffects, skipped, warnings } = adapt( ...withModifiers( [
      parsedEffectModifier(),
      parsedEffectModifier( { category: "astep", id: "StrStep", key: STRENGTH_STEP, modifier: -2 } ),
    ] ) );

    expect( skipped ).toEqual( [] );
    expect( warnings ).toEqual( [] );
    expect( talentEffects ).toEqual( [] );
    expect( actorEffects ).toHaveLength( 1 );
    expect( actorEffects[ 0 ] ).toMatchObject( {
      name:     "Custom effect",
      disabled: false,
      changes:  [
        { key: MELEE_ATTACKS, value: 5, phase: "final" },
        { key: STRENGTH_STEP, value: -2, phase: "derived" },
      ],
    } );
    expect( actorEffects[ 0 ].description ).toBe( "<p>description</p><p>S2F.Effect.details</p>" );
  } );

  it.each( [
    [ "multiplies a multipliable modifier with Extra", true, 5, -10 ],
    [ "multiplies with an Extra of 0", true, 0, -0 ],
    [ "does not multiply a modifier that is not multipliable", false, 5, -2 ],
  ] )( "%s", ( _title, multipliable, extra, expected ) => {
    const { actorEffects } = adapt( ...withModifiers(
      [ parsedEffectModifier( { key: STRENGTH_STEP, modifier: -2, multipliable } ) ],
      { extra },
    ) );

    expect( actorEffects[ 0 ].changes[ 0 ].value ).toBe( expected );
  } );

  it( "skips a multipliable modifier with a warning if Extra is missing, and keeps the others", () => {
    const { actorEffects, warnings } = adapt( ...withModifiers(
      [ parsedEffectModifier( { multipliable: true } ), parsedEffectModifier( { modifier: 3 } ) ],
      { extra: null },
    ) );

    expect( warnings ).toEqual( [ "S2F.Effect.warning.missingExtra" ] );
    expect( actorEffects[ 0 ].changes ).toEqual( [ { key: MELEE_ATTACKS, value: 3, phase: "final" } ] );
  } );

  it.each( [
    [ "an inactive effect", { active: false }, "long" ],
    [ "a short effect", {}, "short" ],
  ] )( "creates %s disabled", ( _title, effectOverrides, duration ) => {
    const { actorEffects } = adapt(
      [ parsedEffect( effectOverrides ) ],
      [ parsedHomebrewEffect( { duration } ) ],
    );

    expect( actorEffects[ 0 ].disabled ).toBe( true );
  } );

  it( "appends text modifiers to the description without a change or warning", () => {
    const { actorEffects, warnings } = adapt( ...withModifiers( [
      parsedEffectModifier( { category: "text", id: "Empty", key: null, modifier: "some text" } ),
    ] ) );

    expect( warnings ).toEqual( [] );
    expect( actorEffects[ 0 ].changes ).toEqual( [] );
    expect( actorEffects[ 0 ].description ).toBe( "<p>description</p><p>some text</p><p>S2F.Effect.details</p>" );
  } );

  it( "warns about modifiers without a change key or numeric value, and keeps the other changes", () => {
    const { actorEffects, warnings } = adapt( ...withModifiers( [
      parsedEffectModifier( { id: "UaAtk", key: null } ),
      parsedEffectModifier( { category: "xtalent", id: "ED4AnimalBond", key: null, modifier: 2 } ),
      parsedEffectModifier( { modifier: "not a number" } ),
      parsedEffectModifier(),
    ] ) );

    expect( warnings ).toEqual( Array( 3 ).fill( "S2F.Effect.warning.modifierNotImported" ) );
    expect( actorEffects[ 0 ].changes ).toEqual( [ { key: MELEE_ATTACKS, value: 5, phase: "final" } ] );
  } );

  it( "keeps an effect without changes, so it can be seen", () => {
    const { actorEffects } = adapt( ...withModifiers( [ parsedEffectModifier( { id: "SplEff", key: null } ) ] ) );

    expect( actorEffects ).toHaveLength( 1 );
    expect( actorEffects[ 0 ].changes ).toEqual( [] );
  } );

  it( "skips a built-in effect without a definition and reports it by name", () => {
    const { actorEffects, skipped } = adapt( [ parsedEffect( { id: idSource( "ED4WoodSkin" ) } ) ], [] );

    expect( actorEffects ).toEqual( [] );
    expect( skipped ).toEqual( [ { name: "Wood Skin", secondStepId: "ED4WoodSkin" } ] );
  } );

  it( "does not import an effect that awards legend points", () => {
    const result = adapt( [ parsedEffect() ], [ parsedHomebrewEffect( { category: "legendPointsAward" } ) ] );

    expect( result ).toEqual( { actorEffects: [], talentEffects: [], skipped: [], warnings: [] } );
  } );

  describe( "Talent modifiers", () => {

    const avoidBlow = parsedEffectModifier( {
      category: "talent", id: "ED4AvoidBlow", key: null, modifier: -1,
    } );

    it( "become an effect on the talent, and the actor effect is dropped if it has no changes", () => {
      const talent = adaptedTalent( "ED4AvoidBlow" );

      const { actorEffects, talentEffects, warnings } = adapt( ...withModifiers( [ avoidBlow ] ), [ talent ] );

      expect( warnings ).toEqual( [] );
      expect( actorEffects ).toEqual( [] );
      expect( talentEffects ).toHaveLength( 1 );
      expect( talentEffects[ 0 ].talent ).toBe( talent );
      expect( talentEffects[ 0 ].effect ).toMatchObject( {
        name:     "Custom effect",
        disabled: false,
        changes:  [ { key: "system.level", value: -1, phase: "initial" } ],
      } );
    } );

    it( "keep the actor effect if it has changes of its own", () => {
      const talent = adaptedTalent( "ED4AvoidBlow" );

      const { actorEffects, talentEffects } = adapt(
        ...withModifiers( [ avoidBlow, parsedEffectModifier() ] ),
        [ talent ],
      );

      expect( actorEffects ).toHaveLength( 1 );
      expect( talentEffects ).toHaveLength( 1 );
    } );

    it( "give a warning if the character does not have the talent", () => {
      const { talentEffects, warnings } = adapt( ...withModifiers( [ avoidBlow ] ), [ adaptedTalent( "ED4Other" ) ] );

      expect( talentEffects ).toEqual( [] );
      expect( warnings ).toEqual( [ "S2F.Effect.warning.unknownTalent" ] );
    } );

  } );

  it( "imports an effect that is listed twice once, enabled if one entry is active, and warns", () => {
    const { actorEffects, warnings } = adapt(
      [ parsedEffect( { active: false } ), parsedEffect( { active: true } ) ],
      [ parsedHomebrewEffect() ],
    );

    expect( actorEffects ).toHaveLength( 1 );
    expect( actorEffects[ 0 ].disabled ).toBe( false );
    expect( warnings ).toEqual( [ "S2F.Effect.warning.duplicate" ] );
  } );

  it( "escapes HTML in the description", () => {
    const { actorEffects } = adapt( [ parsedEffect() ], [ parsedHomebrewEffect( { description: "<b>bold</b>" } ) ] );

    expect( actorEffects[ 0 ].description ).toContain( "<p>&lt;b&gt;bold&lt;/b&gt;</p>" );
  } );

} );

describe( "toEffectData", () => {

  it( "builds an eae effect that applies to its own parent", () => {
    const data = toEffectData( {
      name:        "Effect",
      description: "<p>text</p>",
      disabled:    true,
      changes:     [ { key: MELEE_ATTACKS, value: 5, phase: "final" } ],
    } );

    expect( data ).toEqual( {
      name:        "Effect",
      type:        "eae",
      description: "<p>text</p>",
      disabled:    true,
      transfer:    false,
      system:      {
        transferring: { transfer: false },
        changes:      [ { key: MELEE_ATTACKS, type: "add", value: 5, phase: "final" } ],
      },
    } );
  } );

} );

describe( "getChangePhase", () => {

  it( "uses the system's phase, and initial for system.level and unknown keys", () => {
    expect( getChangePhase( "system.characteristics.defenses.mystical.value" ) ).toBe( "final" );
    expect( getChangePhase( STRENGTH_STEP ) ).toBe( "derived" );
    expect( getChangePhase( "system.level" ) ).toBe( "initial" );
    expect( getChangePhase( "system.something.else" ) ).toBe( "initial" );
  } );

} );
