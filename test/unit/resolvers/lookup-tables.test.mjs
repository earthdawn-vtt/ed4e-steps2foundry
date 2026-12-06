import { describe, expect, it, vi } from "vitest";
import { getLookupTable } from "../../../module/resolvers/lookup-tables.mjs";
import { mockLookupTables } from "../../mocks/browser.mjs";

vi.mock( "../../../module/logging/logging.mjs" );

describe( "getLookupTable", () => {

  it( "fetches the table of an item type once, even if it is requested many times at the same time", async () => {
    globalThis.fetch.mockImplementation( async () => {
      await new Promise( resolve => setTimeout( resolve, 1 ) );
      return { ok: true, json: async () => ( { ED4X: { uuid: "uuid-x" } } ) };
    } );

    const tables = await Promise.all( Array.from( { length: 50 }, () => getLookupTable( "talent" ) ) );

    expect( globalThis.fetch ).toHaveBeenCalledTimes( 1 );
    expect( tables.every( table => table === tables[ 0 ] ) ).toBe( true );
  } );

  it( "does not fetch the table of another item type from the cache", async () => {
    mockLookupTables( { talent: { ED4A: { uuid: "a" } }, skill: { ED4B: { uuid: "b" } } } );

    const [ talents, skills ] = await Promise.all( [ getLookupTable( "talent" ), getLookupTable( "skill" ) ] );

    expect( talents ).toHaveProperty( "ED4A" );
    expect( skills ).toHaveProperty( "ED4B" );
    expect( globalThis.fetch ).toHaveBeenCalledTimes( 2 );
  } );

  it( "resolves to an empty table, cached, if the load fails", async () => {
    globalThis.fetch.mockRejectedValue( new Error( "offline" ) );

    const first = await getLookupTable( "talent" );
    const second = await getLookupTable( "talent" );

    expect( first ).toEqual( {} );
    expect( second ).toBe( first );
    expect( globalThis.fetch ).toHaveBeenCalledTimes( 1 );
  } );

} );
