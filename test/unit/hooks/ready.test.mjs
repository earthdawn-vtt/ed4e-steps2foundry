import { beforeEach, describe, expect, it, vi } from "vitest";
import { ED4E_SYSTEM_TYPES } from "../../../module/config.mjs";
import { checkSystemCompatibility } from "../../../module/hooks/ready.mjs";

const ALL_TYPES = Object.values( ED4E_SYSTEM_TYPES.Item );

function stubSystem( { itemTypes = ALL_TYPES, hasSetting = true } = {} ) {
  globalThis.game.documentTypes = { Item: itemTypes };
  globalThis.game.settings.settings = { has: vi.fn( () => hasSetting ) };
  globalThis.game.modules = {
    get: () => ( { relationships: { systems: [ { id: "ed4e", compatibility: { verified: "1.2.3" } } ] } } ),
  };
}

describe( "checkSystemCompatibility", () => {

  let warn;

  beforeEach( () => {
    warn = vi.spyOn( console, "warn" ).mockImplementation( () => {} );
  } );

  it( "does not warn if the system has every item type and the matrix setting", () => {
    stubSystem();

    checkSystemCompatibility();

    expect( warn ).not.toHaveBeenCalled();
  } );

  it( "warns once, naming the module, the missing type and the version it was written for", () => {
    stubSystem( { itemTypes: ALL_TYPES.filter( type => type !== "spellKnack" ) } );

    checkSystemCompatibility();

    expect( warn ).toHaveBeenCalledTimes( 1 );
    const message = warn.mock.calls[ 0 ][ 0 ];
    expect( message ).toContain( "ed4e-steps2foundry" );
    expect( message ).toContain( "spellKnack" );
    expect( message ).toContain( "written for ed4e 1.2.3" );
  } );

  it( "checks the thread item type, and does not treat ActiveEffect as an item type", () => {
    expect( ALL_TYPES ).toContain( "thread" );
    expect( ALL_TYPES ).not.toContain( "eae" );
    stubSystem( { itemTypes: ALL_TYPES.filter( type => type !== "thread" ) } );

    checkSystemCompatibility();

    expect( warn ).toHaveBeenCalledTimes( 1 );
    expect( warn.mock.calls[ 0 ][ 0 ] ).toContain( "thread" );
  } );

  it( "warns if the matrix setting is not registered", () => {
    stubSystem( { hasSetting: false } );

    checkSystemCompatibility();

    expect( warn ).toHaveBeenCalledTimes( 1 );
    expect( warn.mock.calls[ 0 ][ 0 ] ).toContain( "edidSpellMatrix" );
  } );

  it( "never throws, even if the system is not there at all", () => {
    globalThis.game.system = undefined;
    globalThis.game.settings = undefined;

    expect( () => checkSystemCompatibility() ).not.toThrow();
  } );

} );
