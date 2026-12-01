import { describe, expect, it } from "vitest";
import { adaptKnacks, splitKnackId } from "../../../module/adapters/knacks.mjs";
import { MODULE_ID } from "../../../module/constants/constants.mjs";
import { adaptedTalent, idSource, parsedKnack } from "../../helpers/factories.mjs";
import { mockResolvableItems } from "../../mocks/resolver.mjs";

const knackOf = ( secondStepId, overrides = {} ) => parsedKnack( { id: idSource( secondStepId ), ...overrides } );

const THREAD_WEAVING_TALENTS = [
  "ED4ThreadWeavingElementalism",
  "ED4ThreadWeavingIllusionism",
  "ED4ThreadWeavingNethermancy",
  "ED4ThreadWeavingShamanism",
  "ED4ThreadWeavingWizardry",
];

const TALENTS = [ "ED4ArcaneMutterings", "ED4Patterncraft", "ED4Spellcasting", ...THREAD_WEAVING_TALENTS ];

describe( "splitKnackId", () => {

  describe( "the talent the ID starts with", () => {

    it.each( [
      [ "ED4ArcaneMutteringsJinx", "ED4ArcaneMutterings", "Jinx" ],
      [ "ED4ArcaneMutteringsArcaneCurses", "ED4ArcaneMutterings", "ArcaneCurses" ],
      [ "ED4PatterncraftLearnImprovedSpells", "ED4Patterncraft", "LearnImprovedSpells" ],
      [ "ED4PatterncraftED4AlterLife[Fauna]", "ED4Patterncraft", "ED4AlterLife[Fauna]" ],
      [
        "ED4PatterncraftExtendedBedazzlingDisplayofLogicalAnalysis",
        "ED4Patterncraft",
        "ExtendedBedazzlingDisplayofLogicalAnalysis",
      ],
    ] )( "splits %s into the talent %s and the rest %s", ( secondStepId, talentSecondStepId, rest ) => {
      expect( splitKnackId( knackOf( secondStepId ), TALENTS ) ).toEqual( { talentSecondStepId, rest } );
    } );

    it( "uses the longest talent that matches", () => {
      const talents = [ "ED4Artisan", "ED4ArtisanLore" ];

      expect( splitKnackId( knackOf( "ED4ArtisanLoreSomething" ), talents ) )
        .toEqual( { talentSecondStepId: "ED4ArtisanLore", rest: "Something" } );
    } );

    it( "works for core content without a source tag", () => {
      const knack = parsedKnack( { id: idSource( "ArcaneMutteringsJinx", "" ) } );

      expect( splitKnackId( knack, [ "ArcaneMutterings" ] ) )
        .toEqual( { talentSecondStepId: "ArcaneMutterings", rest: "Jinx" } );
    } );

    it( "does not split in the middle of a word", () => {
      expect( splitKnackId( knackOf( "ED4ArtisanFoo" ), [ "ED4Art" ] ) ).toBeNull();
    } );

    it( "does not match if nothing is left after the talent", () => {
      expect( splitKnackId( knackOf( "ED4Patterncraft" ), TALENTS ) ).toBeNull();
    } );

    it( "returns null if none of the talents matches", () => {
      expect( splitKnackId( knackOf( "ED4SomethingElseFoo" ), TALENTS ) ).toBeNull();
    } );

    it( "returns null if the character has no talents", () => {
      expect( splitKnackId( knackOf( "ED4ArcaneMutteringsJinx" ), [] ) ).toBeNull();
    } );

  } );

  describe( "the thread weaving talent of a casting discipline", () => {

    it.each( [
      [ "Elementalism", "ED4ThreadWeavingElementalism" ],
      [ "Illusionism", "ED4ThreadWeavingIllusionism" ],
      [ "Nethermancy", "ED4ThreadWeavingNethermancy" ],
      [ "Shamanism", "ED4ThreadWeavingShamanism" ],
      [ "Wizardry", "ED4ThreadWeavingWizardry" ],
    ] )( "assigns a knack named after %s to %s", ( discipline, talentSecondStepId ) => {
      const knack = knackOf( `ED4${ discipline }HarvestTrueElement` );

      expect( splitKnackId( knack, TALENTS ) ).toEqual( { talentSecondStepId, rest: "HarvestTrueElement" } );
    } );

    it( "uses the source tag of the knack for the thread weaving talent", () => {
      const knack = parsedKnack( { id: idSource( "ElementalismFoo", "" ) } );

      expect( splitKnackId( knack, [ "ThreadWeavingElementalism" ] ) )
        .toEqual( { talentSecondStepId: "ThreadWeavingElementalism", rest: "Foo" } );
    } );

    it( "only uses the thread weaving talent if the character has it", () => {
      const talents = TALENTS.filter( talent => talent !== "ED4ThreadWeavingIllusionism" );

      expect( splitKnackId( knackOf( "ED4IllusionismFoo" ), talents ) ).toBeNull();
    } );

    it( "does not take a discipline name that is only the start of a longer word", () => {
      expect( splitKnackId( knackOf( "ED4ElementalismicFoo" ), TALENTS ) ).toBeNull();
    } );

    it( "prefers a talent the ID starts with over the thread weaving talent", () => {
      const talents = [ "ED4Elementalism", "ED4ThreadWeavingElementalism" ];

      expect( splitKnackId( knackOf( "ED4ElementalismFoo" ), talents ) )
        .toEqual( { talentSecondStepId: "ED4Elementalism", rest: "Foo" } );
    } );

  } );

  it( "does not change its input", () => {
    const knack = knackOf( "ED4ArcaneMutteringsJinx" );
    const talents = [ ...TALENTS ];
    const snapshot = structuredClone( { knack, talents } );

    splitKnackId( knack, talents );

    expect( { knack, talents } ).toEqual( snapshot );
  } );

} );

describe( "adaptKnacks", () => {

  describe( "resolved knacks", () => {

    it( "keeps the item as the compendium has it", async () => {
      mockResolvableItems( [ {
        secondStepId: "ED4ArcaneMutteringsJinx",
        itemType:     "knackAbility",
        name:         "Jinx",
        system:       { attribute: "cha", sourceItem: "from-compendium" },
      } ] );

      const { knacks, skipped } = await adaptKnacks(
        [ knackOf( "ED4ArcaneMutteringsJinx", { attribute: "per" } ) ],
        [ adaptedTalent( "ED4ArcaneMutterings", { edid: "other-edid" } ) ],
      );

      const { resolved } = knacks[ 0 ];
      expect( skipped ).toEqual( [] );
      expect( resolved.resolution ).toBe( "uuid" );
      expect( resolved.data.name ).toBe( "Jinx" );
      expect( resolved.data.system.attribute ).toBe( "cha" );
      expect( resolved.data.system.sourceItem ).toBe( "from-compendium" );
    } );

    it.each( [
      [ "knackAbility" ],
      [ "knackKarma" ],
      [ "knackManeuver" ],
      [ "spellKnack" ],
    ] )( "resolves a knack that is a %s in the compendium", async ( itemType ) => {
      mockResolvableItems( [ { secondStepId: "ED4TestKnack", itemType } ] );

      const { knacks } = await adaptKnacks( [ parsedKnack() ] );

      expect( knacks[ 0 ].resolved.itemType ).toBe( itemType );
      expect( knacks[ 0 ].resolved.resolution ).toBe( "uuid" );
    } );

    it( "resolves a knack through its EDID", async () => {
      mockResolvableItems( [ { secondStepId: "ED4TestKnack", itemType: "spellKnack", via: "edid" } ] );

      const { knacks } = await adaptKnacks( [ parsedKnack() ] );

      expect( knacks[ 0 ].resolved.resolution ).toBe( "edid" );
      expect( knacks[ 0 ].resolved.itemType ).toBe( "spellKnack" );
    } );

    it( "keeps a resolved knack that has no attribute", async () => {
      mockResolvableItems( [ { secondStepId: "ED4TestKnack", itemType: "knackKarma" } ] );

      const { knacks, skipped } = await adaptKnacks( [ parsedKnack( { attribute: null } ) ] );

      expect( knacks ).toHaveLength( 1 );
      expect( skipped ).toEqual( [] );
    } );

    it( "keeps a resolved knack that has a spell in its ID", async () => {
      mockResolvableItems( [
        { secondStepId: "ED4PatterncraftED4AlterLife[Fauna]", itemType: "spellKnack", name: "Alter Life [Fauna]" },
      ] );

      const { knacks, skipped } = await adaptKnacks(
        [ knackOf( "ED4PatterncraftED4AlterLife[Fauna]", { attribute: "per" } ) ],
      );

      expect( skipped ).toEqual( [] );
      expect( knacks[ 0 ].resolved.itemType ).toBe( "spellKnack" );
    } );

  } );

  describe( "synthesized knacks", () => {

    it( "creates a knack ability named after the part behind the talent, and flags it for review", async () => {
      const { knacks, skipped } = await adaptKnacks(
        [ knackOf( "ED4ArcaneMutteringsJinx", { attribute: "cha" } ) ],
        [ adaptedTalent( "ED4ArcaneMutterings" ) ],
      );

      const { resolved } = knacks[ 0 ];
      expect( skipped ).toEqual( [] );
      expect( resolved.resolution ).toBe( "synthesized" );
      expect( resolved.itemType ).toBe( "knackAbility" );
      expect( resolved.data.type ).toBe( "knackAbility" );
      expect( resolved.data.name ).toBe( "Jinx" );
      expect( resolved.data.system.attribute ).toBe( "cha" );
      expect( resolved.data.flags[ MODULE_ID ].unresolved ).toBe( true );
    } );

    it( "humanizes the name", async () => {
      const { knacks } = await adaptKnacks(
        [ knackOf( "ED4ElementalismHarvestTrueElement", { attribute: "per" } ) ],
        [ adaptedTalent( "ED4ThreadWeavingElementalism" ) ],
      );

      expect( knacks[ 0 ].resolved.data.name ).toBe( "Harvest True Element" );
    } );

    it( "names the knack after the whole ID if it does not belong to a talent of the character", async () => {
      const { knacks } = await adaptKnacks( [ knackOf( "ED4ArcaneMutteringsJinx", { attribute: "cha" } ) ], [] );

      expect( knacks[ 0 ].resolved.data.name ).toBe( "Arcane Mutterings Jinx" );
    } );

    it( "works without talents", async () => {
      const { knacks } = await adaptKnacks( [ knackOf( "ED4ArcaneMutteringsJinx", { attribute: "cha" } ) ] );

      expect( knacks ).toHaveLength( 1 );
    } );

  } );

  describe( "the source item of a synthesized knack", () => {

    it( "is the EDID of the talent the knack belongs to", async () => {
      const { knacks } = await adaptKnacks(
        [ knackOf( "ED4ArcaneMutteringsJinx", { attribute: "cha" } ) ],
        [ adaptedTalent( "ED4ArcaneMutterings", { edid: "arcane-mutterings" } ) ],
      );

      expect( knacks[ 0 ].resolved.data.system.sourceItem ).toBe( "arcane-mutterings" );
    } );

    it( "is the EDID of the thread weaving talent for a knack named after a casting discipline", async () => {
      const { knacks } = await adaptKnacks(
        [ knackOf( "ED4NethermancyDetectSpirit", { attribute: "per" } ) ],
        [ adaptedTalent( "ED4ThreadWeavingNethermancy", { edid: "thread-weaving-nethermancy" } ) ],
      );

      expect( knacks[ 0 ].resolved.data.system.sourceItem ).toBe( "thread-weaving-nethermancy" );
    } );

    it.each( [
      [ "no EDID", {} ],
      [ "an empty EDID", { edid: "" } ],
    ] )( "is left out if the talent has %s", async ( label, system ) => {
      const { knacks } = await adaptKnacks(
        [ knackOf( "ED4ArcaneMutteringsJinx", { attribute: "cha" } ) ],
        [ adaptedTalent( "ED4ArcaneMutterings", system ) ],
      );

      expect( knacks[ 0 ].resolved.data.system ).not.toHaveProperty( "sourceItem" );
    } );

    it( "is left out if the character has no talent the knack belongs to", async () => {
      const { knacks } = await adaptKnacks(
        [ knackOf( "ED4ArcaneMutteringsJinx", { attribute: "cha" } ) ],
        [ adaptedTalent( "ED4Patterncraft", { edid: "patterncraft" } ) ],
      );

      expect( knacks[ 0 ].resolved.data.system ).not.toHaveProperty( "sourceItem" );
    } );

    it( "comes from the first talent with that ID that has an EDID", async () => {
      const { knacks } = await adaptKnacks(
        [ knackOf( "ED4ArcaneMutteringsJinx", { attribute: "cha" } ) ],
        [
          adaptedTalent( "ED4ArcaneMutterings" ),
          adaptedTalent( "ED4ArcaneMutterings", { edid: "first-edid" } ),
          adaptedTalent( "ED4ArcaneMutterings", { edid: "second-edid" } ),
        ],
      );

      expect( knacks[ 0 ].resolved.data.system.sourceItem ).toBe( "first-edid" );
    } );

  } );

  describe( "skipped knacks", () => {

    it( "skips a knack without an attribute that cannot be resolved, and describes it by name", async () => {
      const { knacks, skipped } = await adaptKnacks(
        [ knackOf( "ED4PatterncraftLearnImprovedSpells", { attribute: null } ) ],
        [ adaptedTalent( "ED4Patterncraft" ) ],
      );

      expect( knacks ).toEqual( [] );
      expect( skipped ).toEqual( [
        { name: "Learn Improved Spells", secondStepId: "ED4PatterncraftLearnImprovedSpells" },
      ] );
    } );

    it( "describes a skipped knack by the whole ID if it does not belong to a talent of the character", async () => {
      const { skipped } = await adaptKnacks( [ knackOf( "ED4SomethingOdd", { attribute: null } ) ] );

      expect( skipped ).toEqual( [ { name: "Something Odd", secondStepId: "ED4SomethingOdd" } ] );
    } );

    it( "skips a knack that has an attribute but a spell embedded in its ID, without the tag in its name", async () => {
      const { knacks, skipped } = await adaptKnacks(
        [ knackOf( "ED4PatterncraftED4AlterLife[Fauna]", { attribute: "per" } ) ],
        [ adaptedTalent( "ED4Patterncraft" ) ],
      );

      expect( knacks ).toEqual( [] );
      expect( skipped ).toHaveLength( 1 );
      expect( skipped[ 0 ].secondStepId ).toBe( "ED4PatterncraftED4AlterLife[Fauna]" );
      expect( skipped[ 0 ].name ).toContain( "Alter Life" );
      expect( skipped[ 0 ].name ).not.toMatch( /ED\s?4/ );
    } );

    it( "skips a knack with a spell embedded in its ID even if the character has no matching talent", async () => {
      const { knacks, skipped } = await adaptKnacks(
        [ knackOf( "ED4PatterncraftED4AlterLife[Flora]", { attribute: "per" } ) ],
      );

      expect( knacks ).toEqual( [] );
      expect( skipped ).toHaveLength( 1 );
    } );

    it( "skips only the knacks that cannot be recognized, and keeps the order of everything", async () => {
      mockResolvableItems( [ { secondStepId: "ED4Resolved", itemType: "knackKarma" } ] );

      const { knacks, skipped } = await adaptKnacks( [
        knackOf( "ED4Rollable", { attribute: "cha" } ),
        knackOf( "ED4Unknown", { attribute: null } ),
        knackOf( "ED4Resolved", { attribute: null } ),
        knackOf( "ED4AlsoUnknown", { attribute: null } ),
      ] );

      expect( knacks.map( adapted => adapted.resolved.secondStepId ) ).toEqual( [ "ED4Rollable", "ED4Resolved" ] );
      expect( skipped.map( knack => knack.secondStepId ) ).toEqual( [ "ED4Unknown", "ED4AlsoUnknown" ] );
    } );

  } );

  describe( "bookkeeping", () => {

    it( "keeps knacks that share an ID as separate items", async () => {
      mockResolvableItems( [ { secondStepId: "ED4PatterncraftLearnImprovedSpells", itemType: "knackAbility" } ] );
      const knack = () => knackOf( "ED4PatterncraftLearnImprovedSpells" );

      const { knacks } = await adaptKnacks( [ knack(), knack() ] );

      expect( knacks ).toHaveLength( 2 );
      expect( knacks[ 0 ].resolved.data ).not.toBe( knacks[ 1 ].resolved.data );
    } );

    it( "keeps the order of the knacks", async () => {
      const { knacks } = await adaptKnacks( [
        knackOf( "ED4First" ),
        knackOf( "ED4Second" ),
        knackOf( "ED4Third" ),
      ] );

      expect( knacks.map( adapted => adapted.resolved.secondStepId ) )
        .toEqual( [ "ED4First", "ED4Second", "ED4Third" ] );
    } );

    it( "returns empty lists if there are no knacks", async () => {
      expect( await adaptKnacks( [] ) ).toEqual( { knacks: [], skipped: [] } );
    } );

    it( "does not change the knacks or the talents it was given", async () => {
      const knacks = [
        knackOf( "ED4ArcaneMutteringsJinx", { attribute: "cha" } ),
        knackOf( "ED4Other", { attribute: null } ),
      ];
      const talents = [ adaptedTalent( "ED4ArcaneMutterings", { edid: "arcane-mutterings" } ) ];
      const snapshot = structuredClone( { knacks, talents } );

      await adaptKnacks( knacks, talents );

      expect( { knacks, talents } ).toEqual( snapshot );
    } );

  } );

} );
