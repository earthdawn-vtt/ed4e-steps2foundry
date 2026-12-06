import { describe, expect, it, vi } from "vitest";
import { resolveLinks } from "../../../module/adapters/linking.mjs";
import { resolvedItem } from "../../helpers/factories.mjs";

const embedded = ( id, kind, secondStepId, links ) => ( {
  id,
  entry: { kind, resolved: resolvedItem( secondStepId, kind ), ...( links ? { links } : {} ) },
} );

const link = ( path, kinds, secondStepId, options = {} ) => ( { path, target: { kinds, secondStepId }, ...options } );

describe( "resolveLinks", () => {

  it( "writes the ID of the target into the update key of the owner", () => {
    const updates = resolveLinks( [
      embedded( "disc1", "discipline", "ED4Wizard" ),
      embedded( "path1", "path", "ED4Windmaster", [ link( "system.sourceDisciplineId", [ "discipline" ], "ED4Wizard" ) ] ),
    ] );

    expect( updates ).toEqual( [ { itemId: "path1", updateData: { "system.sourceDisciplineId": "disc1" } } ] );
  } );

  it( "writes an array for a set-valued field", () => {
    const updates = resolveLinks( [
      embedded( "spell1", "spell", "ED4WCatchSpell" ),
      embedded( "talent1", "talent", "ED4StandardMatrix", [
        link( "system.matrix.spells", [ "spell" ], "ED4WCatchSpell", { asArray: true } ),
      ] ),
    ] );

    expect( updates ).toEqual( [ { itemId: "talent1", updateData: { "system.matrix.spells": [ "spell1" ] } } ] );
  } );

  it( "writes the extra data together with the link", () => {
    const updates = resolveLinks( [
      embedded( "disc1", "discipline", "ED4Wizard" ),
      embedded( "talent1", "talent", "ED4AstralSight", [
        link( "system.source.class", [ "discipline", "path" ], "ED4Wizard", { extra: { "system.source.atLevel": 2 } } ),
      ] ),
    ] );

    expect( updates[ 0 ].updateData ).toEqual( { "system.source.class": "disc1", "system.source.atLevel": 2 } );
  } );

  it( "tries the kinds of the target in the given order", () => {
    const updates = resolveLinks( [
      embedded( "path1", "path", "ED4Same" ),
      embedded( "disc1", "discipline", "ED4Same" ),
      embedded( "talent1", "talent", "ED4Talent", [ link( "system.source.class", [ "discipline", "path" ], "ED4Same" ) ] ),
    ] );

    expect( updates[ 0 ].updateData[ "system.source.class" ] ).toBe( "disc1" );
  } );

  it( "falls back to a later kind if the first has no match", () => {
    const updates = resolveLinks( [
      embedded( "path1", "path", "ED4Windmaster" ),
      embedded( "talent1", "talent", "ED4Talent", [ link( "system.source.class", [ "discipline", "path" ], "ED4Windmaster" ) ] ),
    ] );

    expect( updates[ 0 ].updateData[ "system.source.class" ] ).toBe( "path1" );
  } );

  it( "tells items apart by kind if they share a Second Step ID", () => {
    const updates = resolveLinks( [
      embedded( "questor1", "questor", "ED4Mynbruje", [ link( "system.questorDevotionId", [ "questorDevotion" ], "ED4Mynbruje" ) ] ),
      embedded( "devotion1", "questorDevotion", "ED4Mynbruje" ),
    ] );

    expect( updates ).toEqual( [ { itemId: "questor1", updateData: { "system.questorDevotionId": "devotion1" } } ] );
  } );

  it( "uses the first item if several have the same kind and Second Step ID", () => {
    const updates = resolveLinks( [
      embedded( "spell1", "spell", "ED4WCatchSpell" ),
      embedded( "spell2", "spell", "ED4WCatchSpell" ),
      embedded( "talent1", "talent", "ED4StandardMatrix", [ link( "system.matrix.spells", [ "spell" ], "ED4WCatchSpell", { asArray: true } ) ] ),
    ] );

    expect( updates[ 0 ].updateData[ "system.matrix.spells" ] ).toEqual( [ "spell1" ] );
  } );

  it( "puts several links of one owner into one update", () => {
    const updates = resolveLinks( [
      embedded( "disc1", "discipline", "ED4Wizard" ),
      embedded( "talent1", "talent", "ED4Talent" ),
      embedded( "path1", "path", "ED4Windmaster", [
        link( "system.sourceDisciplineId", [ "discipline" ], "ED4Wizard" ),
        link( "system.pathTalentId", [ "talent" ], "ED4Talent" ),
      ] ),
    ] );

    expect( updates ).toEqual( [ {
      itemId:     "path1",
      updateData: { "system.sourceDisciplineId": "disc1", "system.pathTalentId": "talent1" },
    } ] );
  } );

  it( "lets the later link win if two links write the same key", () => {
    const updates = resolveLinks( [
      embedded( "a", "spell", "ED4A" ),
      embedded( "b", "spell", "ED4B" ),
      embedded( "talent1", "talent", "ED4Talent", [
        link( "system.matrix.spells", [ "spell" ], "ED4A" ),
        link( "system.matrix.spells", [ "spell" ], "ED4B" ),
      ] ),
    ] );

    expect( updates[ 0 ].updateData[ "system.matrix.spells" ] ).toBe( "b" );
  } );

  it( "skips a link whose target does not exist, together with its extra data, and warns", () => {
    const warn = vi.spyOn( console, "warn" ).mockImplementation( () => {} );

    const updates = resolveLinks( [
      embedded( "talent1", "talent", "ED4Talent", [
        link( "system.source.class", [ "discipline" ], "ED4Missing", { extra: { "system.source.atLevel": 3 } } ),
      ] ),
    ] );

    expect( updates ).toEqual( [] );
    expect( warn ).toHaveBeenCalledTimes( 1 );
    expect( warn.mock.calls[ 0 ][ 0 ] ).toContain( "talent1" );
    expect( warn.mock.calls[ 0 ][ 0 ] ).toContain( "ED4Missing" );
    expect( warn.mock.calls[ 0 ][ 0 ] ).toContain( "system.source.class" );
  } );

  it( "keeps the links that work if another link of the same owner is broken", () => {
    vi.spyOn( console, "warn" ).mockImplementation( () => {} );

    const updates = resolveLinks( [
      embedded( "disc1", "discipline", "ED4Wizard" ),
      embedded( "path1", "path", "ED4Windmaster", [
        link( "system.sourceDisciplineId", [ "discipline" ], "ED4Wizard" ),
        link( "system.pathTalentId", [ "talent" ], "ED4Missing" ),
      ] ),
    ] );

    expect( updates ).toEqual( [ { itemId: "path1", updateData: { "system.sourceDisciplineId": "disc1" } } ] );
  } );

  it( "creates no update for items without links", () => {
    expect( resolveLinks( [ embedded( "a", "skill", "ED4Accounting" ), embedded( "b", "spell", "ED4X", [] ) ] ) ).toEqual( [] );
  } );

  it( "returns updates in the order of the entries", () => {
    const updates = resolveLinks( [
      embedded( "disc1", "discipline", "ED4Wizard" ),
      embedded( "talent2", "talent", "ED4Two", [ link( "system.source.class", [ "discipline" ], "ED4Wizard" ) ] ),
      embedded( "talent1", "talent", "ED4One", [ link( "system.source.class", [ "discipline" ], "ED4Wizard" ) ] ),
    ] );

    expect( updates.map( update => update.itemId ) ).toEqual( [ "talent2", "talent1" ] );
  } );

  it( "returns nothing if there are no items", () => {
    expect( resolveLinks( [] ) ).toEqual( [] );
  } );

  it( "does not change the items it was given", () => {
    const input = [
      embedded( "disc1", "discipline", "ED4Wizard" ),
      embedded( "talent1", "talent", "ED4Talent", [ link( "system.source.class", [ "discipline" ], "ED4Wizard", { extra: { a: 1 } } ) ] ),
    ];
    const snapshot = structuredClone( input );

    resolveLinks( input );

    expect( input ).toEqual( snapshot );
  } );

} );
