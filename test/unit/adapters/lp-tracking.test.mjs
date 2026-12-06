import { describe, expect, it } from "vitest";
import { adaptLpTracking, buildLpSpending, buildLpSpendings } from "../../../module/adapters/lp-tracking.mjs";

describe( "buildLpSpending", () => {

  it( "spends the LP cost on the ranks above the free ranks", () => {
    expect( buildLpSpending( 4700, 2, 6 ) ).toEqual( { amount: 4700, before: 2, after: 6 } );
  } );

  it.each( [ 0, -1, Number.NaN ] )( "returns null if nothing was spent (%s)", ( lpCost ) => {
    expect( buildLpSpending( lpCost, 0, 3 ) ).toBeNull();
  } );

  it.each( [
    [ "negative free ranks", -1, 0 ],
    [ "more free ranks than the level", 5, 3 ],
  ] )( "keeps before between 0 and the level for %s", ( _title, freeRanks, before ) => {
    expect( buildLpSpending( 100, freeRanks, 3 ).before ).toBe( before );
  } );

} );

describe( "adaptLpTracking", () => {

  it( "makes one earning of all legend points", () => {
    expect( adaptLpTracking( 6969696, 0 ) ).toEqual( {
      earnings: [ { amount: 6969696, description: "S2F.Lp.earningDescription" } ],
      warnings: [],
    } );
  } );

  it( "makes no earning and no warning for 0 legend points", () => {
    expect( adaptLpTracking( 0, 0 ) ).toEqual( { earnings: [], warnings: [] } );
  } );

  it( "warns and makes no earning if the legend points are invalid", () => {
    expect( adaptLpTracking( -1, 0 ) ).toEqual( { earnings: [], warnings: [ "S2F.Lp.warning.invalidLegendPoints" ] } );
  } );

  it( "warns if MiscSpent is not empty", () => {
    expect( adaptLpTracking( 100, 2 ).warnings ).toEqual( [ "S2F.Lp.warning.miscSpent" ] );
  } );

} );

describe( "buildLpSpendings", () => {

  const entry = ( name, type, lpSpending ) => ( {
    kind:     type,
    resolved: { data: { name, type } },
    ...( lpSpending ? { lpSpending } : {} ),
  } );

  it( "builds one spending per created item with a spending, with the ID it was created with", () => {
    const spendings = buildLpSpendings( [
      { id: "talentId", entry: entry( "Astral Sight", "talent", { amount: 500, before: 0, after: 2 } ) },
      { id: "spellId", entry: entry( "Fireball", "spell" ) },
    ] );

    expect( spendings ).toEqual( [ {
      amount:      500,
      entityType:  "talent",
      name:        "Astral Sight",
      description: "S2F.Lp.spendingDescription",
      value:       { before: 0, after: 2 },
      itemId:      "talentId",
    } ] );
  } );

} );
