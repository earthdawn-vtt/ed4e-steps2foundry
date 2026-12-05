import { describe, expect, it } from "vitest";
import { mockLookupTable } from "../../mocks/browser.mjs";
import { mockUuidDocument } from "../../mocks/foundry.mjs";
import { adaptTalents } from "../../../module/adapters/talents.mjs";
import { idSource } from "../../helpers/factories.mjs";

function baseTalent( overrides = {} ) {
  return {
    id:            idSource( "ED4TestTalent" ),
    rank:          5,
    type:          "discipline",
    source:        idSource( "ED4Wizard" ),
    disciplineIds: [ idSource( "ED4Wizard" ) ],
    circles:       [ 3 ],
    ...overrides,
  };
}

function sourceLink( secondStepId, atLevel ) {
  return {
    path:   "system.source.class",
    target: { kinds: [ "discipline", "path" ], secondStepId },
    ...( atLevel === undefined ? {} : { extra: { "system.source.atLevel": atLevel } } ),
  };
}

const SPELL_LINK = {
  path:    "system.matrix.spells",
  target:  { kinds: [ "spell" ], secondStepId: "ED4WCatchSpell" },
  asArray: true,
};

function mockTalentResolvable( secondStepId = "ED4TestTalent" ) {
  mockLookupTable( { [ secondStepId ]: { uuid: "Compendium.pack.talent.Item.123" } } );
  mockUuidDocument( { type: "talent", toObject: () => ( { name: "Talent", type: "talent", system: {} } ) } );
}

describe( "adaptTalents", () => {

  it( "sets level and talent category according to the current source discipline", async () => {
    mockTalentResolvable();
    const { talents } = await adaptTalents( [ baseTalent() ] );

    const adaptedTalent = talents[ 0 ];
    expect( adaptedTalent.resolved.data.system.level ).toBe( 5 );
    expect( adaptedTalent.resolved.data.system.talentCategory ).toBe( "discipline" );
    expect( adaptedTalent.sourceSecondStepId ).toBe( "ED4Wizard" );
    expect( adaptedTalent.atLevel ).toBe( 3 );
    expect( adaptedTalent.links ).toEqual( [ sourceLink( "ED4Wizard", 3 ) ] );
  } );

  it( "leaves atLevel undefined when the source is not among the talent's listed disciplines (e.g. a namegiver)", async () => {
    mockTalentResolvable();
    const talent = baseTalent( {
      type:          "pathTalent",
      source:        undefined,
      disciplineIds: [],
      circles:       [],
      path:          idSource( "ED4Windmaster" ),
    } );
    const { talents } = await adaptTalents( [ talent ] );

    const adaptedTalent = talents[ 0 ];
    expect( adaptedTalent.sourceSecondStepId ).toBe( "ED4Windmaster" );
    expect( adaptedTalent.atLevel ).toBeUndefined();
    expect( adaptedTalent.isPathTalent ).toBe( true );
    expect( adaptedTalent.links ).toEqual( [ sourceLink( "ED4Windmaster" ) ] );
    expect( adaptedTalent.resolved.data.system.talentCategory ).toBe( "other" );
  } );

  it( "leaves atLevel and source undefined if the talent's source is a namegiver", async () => {
    mockTalentResolvable();
    const talent = baseTalent( {
      source:           idSource( "ED4Wizard" ),
      sources: [ { type: "race", id: idSource( "ED4Wizard" ) } , ],
    } );
    const { talents } = await adaptTalents( [ talent ] );

    const adaptedTalent = talents[ 0 ];
    expect( adaptedTalent.sourceSecondStepId ).toBeUndefined();
    expect( adaptedTalent.atLevel ).toBeUndefined();
    expect( adaptedTalent.links ).toEqual( [] );
    expect( adaptedTalent.isPathTalent ).toBeFalsy();
    expect( adaptedTalent.resolved.data.system.talentCategory ).toBe( "other" );
  } );

  it( "sources a pathGrantedTalent from its path, with atLevel set to the path rank", async () => {
    mockTalentResolvable();
    const talent = baseTalent( {
      type:          "pathGrantedTalent",
      source:        undefined,
      disciplineIds: [],
      circles:       [],
      path:          idSource( "ED4Windmaster" ),
      pathRank:      4,
    } );
    const { talents } = await adaptTalents( [ talent ] );

    const adaptedTalent = talents[ 0 ];
    expect( adaptedTalent.sourceSecondStepId ).toBe( "ED4Windmaster" );
    expect( adaptedTalent.atLevel ).toBe( 4 );
    expect( adaptedTalent.links ).toEqual( [ sourceLink( "ED4Windmaster", 4 ) ] );
    expect( adaptedTalent.isPathTalent ).toBe( false );
    expect( adaptedTalent.resolved.data.system.talentCategory ).toBe( "other" );
  } );

  it( "leaves an effectRaisable talent without any source linkage", async () => {
    mockTalentResolvable();
    const talent = baseTalent( {
      type:          "effectRaisable",
      source:        idSource( "1495f853-87d4-42b5-a0de-932d20f4272a" ),
      disciplineIds: [],
      circles:       [],
    } );
    const { talents } = await adaptTalents( [ talent ] );

    const adaptedTalent = talents[ 0 ];
    expect( adaptedTalent.sourceSecondStepId ).toBeUndefined();
    expect( adaptedTalent.atLevel ).toBeUndefined();
    expect( adaptedTalent.links ).toEqual( [] );
    expect( adaptedTalent.resolved.data.system.talentCategory ).toBe( "other" );
  } );

  it( "excludes item-type talents and returns them as matrixGrants instead", async () => {
    const itemTalent = baseTalent( {
      type:          "item",
      source:        idSource( "ED4FastoonsVeryImpressiveStaff" ),
      disciplineIds: [],
      circles:       [],
      spell:         idSource( "ED4ECloudSummon" ),
      rank:          6,
    } );
    const { talents, matrixGrants } = await adaptTalents( [ itemTalent ] );

    expect( talents ).toHaveLength( 0 );
    expect( matrixGrants ).toEqual( [ {
      matrixId:              "TestTalent",
      equipmentSecondStepId: "ED4FastoonsVeryImpressiveStaff",
      spellSecondStepId:     "ED4ECloudSummon",
      level:                  6,
    } ] );
  } );

  describe( "matrices", () => {

    it( "links the talent to the attuned spell", async () => {
      mockTalentResolvable( "ED4StandardMatrix" );
      const { talents } = await adaptTalents( [
        baseTalent( {
          id:            idSource( "ED4StandardMatrix" ),
          source:        undefined,
          disciplineIds: [],
          circles:       [],
          spell:         idSource( "ED4WCatchSpell" ),
        } ),
      ] );

      expect( talents[ 0 ].links ).toEqual( [ SPELL_LINK ] );
    } );

    it( "has no link to a spell for a talent that has none", async () => {
      mockTalentResolvable();
      const { talents } = await adaptTalents( [ baseTalent( { spell: null } ) ] );

      expect( talents[ 0 ].links ).toEqual( [ sourceLink( "ED4Wizard", 3 ) ] );
    } );

    it( "has the link to the source first and the link to the spell second if it has both", async () => {
      mockTalentResolvable( "ED4StandardMatrix" );
      const { talents } = await adaptTalents( [
        baseTalent( { id: idSource( "ED4StandardMatrix" ), spell: idSource( "ED4WCatchSpell" ) } ),
      ] );

      expect( talents[ 0 ].links ).toEqual( [ sourceLink( "ED4Wizard", 3 ), SPELL_LINK ] );
    } );

    it( "tells which matrix a grant is for", async () => {
      const { matrixGrants } = await adaptTalents( [
        baseTalent( {
          id:     idSource( "ED4StandardMatrix" ),
          type:   "item",
          source: idSource( "ED4FastoonsStaff" ),
          spell:  idSource( "ED4ECloudSummon" ),
          rank:   6,
        } ),
      ] );

      expect( matrixGrants ).toEqual( [ {
        equipmentSecondStepId: "ED4FastoonsStaff",
        spellSecondStepId:     "ED4ECloudSummon",
        level:                 6,
        matrixId:              "StandardMatrix",
      } ] );
    } );

  } );

} );