import { describe, expect, it, vi } from "vitest";
import { getMatrixEdid } from "../../../module/utils/system-settings.mjs";
import { mockSettingsGetValue } from "../../mocks/foundry.mjs";

describe( "getMatrixEdid", () => {

  it( "returns the EDID the system is configured with", () => {
    mockSettingsGetValue( "spell-matrix" );

    expect( getMatrixEdid() ).toBe( "spell-matrix" );
  } );

  it( "asks the setting of the system for the matrix EDID", () => {
    mockSettingsGetValue( "spell-matrix" );

    getMatrixEdid();

    expect( globalThis.game.settings.get ).toHaveBeenCalledWith( "ed4e", "edidSpellMatrix" );
  } );

  it.each( [
    [ "empty", "" ],
    [ "undefined", undefined ],
    [ "null", null ],
  ] )( "falls back to the default EDID if the setting is %s", ( label, value ) => {
    mockSettingsGetValue( value );

    expect( getMatrixEdid() ).toBe( "matrix" );
  } );

  it( "falls back to the default EDID and warns once per session if the setting cannot be read", () => {
    const warn = vi.spyOn( console, "warn" ).mockImplementation( () => {} );
    globalThis.game.settings.get.mockImplementation( () => {
      throw new Error( "not registered" );
    } );

    const edids = [ getMatrixEdid(), getMatrixEdid(), getMatrixEdid() ];

    expect( edids ).toEqual( [ "matrix", "matrix", "matrix" ] );
    expect( warn ).toHaveBeenCalledTimes( 1 );
  } );

} );
