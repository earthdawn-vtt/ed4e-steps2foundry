import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SecondStepFormatError } from "../../../module/errors.mjs";
import { parseSecondStepExport, splitSourceId } from "../../../module/parsers/parsing.mjs";

const fixturePath = fileURLToPath(
  new URL( "../../fixtures/character-with-almost-everything.json", import.meta.url ),
);
const rawExport = JSON.parse( readFileSync( fixturePath, "utf8" ) );
const TOKEN_REGEX = /^[a-z][a-zA-Z0-9]*$/;

describe( "parseSecondStepExport", () => {

  it( "throws a SecondStepFormatError when StepsVersion is missing", () => {
    expect( () => parseSecondStepExport( {} ) ).toThrow( SecondStepFormatError );
  } );

  it( "parses the full fixture without throwing", () => {
    expect( () => parseSecondStepExport( rawExport ) ).not.toThrow();
  } );

  describe( "basics", () => {
    it( "strips sentinel values from basics to null", () => {
      const { basics } = parseSecondStepExport( rawExport );
      expect( basics.height ).toBeNull();
      expect( basics.weight ).toBeNull();
    } );

    it( "leaves non-sentinel basics values untouched", () => {
      const { basics } = parseSecondStepExport( rawExport );
      expect( basics.name ).toBe( "TestName_the-one-with-everything" );
      expect( basics.player ).toBe( "TestPlayer" );
    } );
  } );

  describe( "attributes", () => {
    it( "parses attributes into full lower-camel attribute names with numeric build points", () => {
      const { attributes } = parseSecondStepExport( rawExport );
      for ( const key of [ "dex", "str", "tou", "per", "wil", "cha" ] ) {
        expect( attributes ).toHaveProperty( key );
        expect( typeof attributes[ key ].buildPoints ).toBe( "number" );
        expect( typeof attributes[ key ].increases ).toBe( "number" );
      }
      expect( attributes.per.buildPoints ).toBe( 12 );
      expect( attributes.str.buildPoints ).toBe( 0 );
    } );
  } );

  describe( "namegiver", () => {
    it( "splits the namegiver ID into id/source", () => {
      const { namegiver } = parseSecondStepExport( rawExport );
      expect( namegiver ).toEqual( {
        id:           "Windling",
        source:       "ED4",
        secondStepId: "ED4Windling",
      } );
    } );
  } );

  describe( "disciplines & paths", () => {
    it( "parses every discipline, preserving string- and number-typed numeric fields alike", () => {
      const { disciplines } = parseSecondStepExport( rawExport );
      expect( disciplines ).toHaveLength( rawExport.Disciplines.length );

      const wizard = disciplines.find( discipline => discipline.id.secondStepId === "ED4Wizard" );
      expect( wizard.circle ).toBe( 12 );
      expect( wizard.startedAt ).toBe( 15 ); // raw value is a number
      expect( wizard.optionalTalentsChosen ).toHaveLength( 12 );

      const elementalist = disciplines.find( discipline => discipline.id.secondStepId === "ED4Elementalist" );
      expect( elementalist.startedAt ).toBe( 2 ); // raw value is a string
    } );

    it( "parses path rank and granted talents", () => {
      const { paths } = parseSecondStepExport( rawExport );
      expect( paths ).toHaveLength( 1 );
      expect( paths[ 0 ].id ).toEqual( { id: "Windmaster", source: "ED4", secondStepId: "ED4Windmaster" } );
      expect( paths[ 0 ].rank ).toBe( 10 );
      expect( paths[ 0 ].grantedTalents ).toHaveLength( 10 );
      expect( paths[ 0 ].grantedTalents[ 0 ] ).toEqual( { id: "Distract", source: "ED4", secondStepId: "ED4Distract" } );
    } );
  } );

  describe( "talents", () => {
    let talents;

    const byUid = uid => talents.find( t => t.uid === uid );

    it( "parses the correct number of talents", () => {
      talents = parseSecondStepExport( rawExport ).talents;
      expect( talents ).toHaveLength( rawExport.Talents.length );
    } );

    it( "maps the 'Free' cost sentinel to -1 for free talents", () => {
      talents = parseSecondStepExport( rawExport ).talents;
      const freeMatrix = byUid( "011eb8dd-757e-46df-98e5-2219563198a2" );
      expect( freeMatrix.type ).toBe( "free" );
      expect( freeMatrix.lpCostTier ).toBe( -1 );
    } );

    it( "resolves a multi-discipline talent's source to its single CurrentSource", () => {
      talents = parseSecondStepExport( rawExport ).talents;
      const astralSight = byUid( "6b6561fd-3dbf-4121-8b0d-0ed46575185f" );
      expect( astralSight.source ).toEqual( { id: "Windling", source: "ED4", secondStepId: "ED4Windling" } );
    } );

    it( "preserves a legitimate pathRank/bonusRank of 0 or a nonzero value instead of coercing incorrectly", () => {
      talents = parseSecondStepExport( rawExport ).talents;

      const distract = byUid( "ad1bd5bd-00a0-46d2-9aac-28608a6fdb21" );
      expect( distract.type ).toBe( "pathGrantedTalent" );
      expect( distract.pathRank ).toBe( 1 );

      const animalBond = byUid( "9b88216d-39ea-4959-ba66-23184ae3b431" );
      expect( animalBond.type ).toBe( "effectRaisable" );
      expect( animalBond.bonusRank ).toBe( 2 );
    } );

    it( "leaves pathRank/bonusRank undefined when the raw field is entirely absent", () => {
      talents = parseSecondStepExport( rawExport ).talents;
      const pathTalent = byUid( "f1e97e12-e761-4bba-bdbc-dfae940c9b6d" );
      expect( pathTalent.type ).toBe( "pathTalent" );
      expect( pathTalent.pathRank ).toBeUndefined();
    } );

    it( "normalizes every talent type into a lower-camelCase token", () => {
      talents = parseSecondStepExport( rawExport ).talents;
      for ( const talent of talents ) {
        expect( talent.type ).toMatch( TOKEN_REGEX );
      }
    } );
  } );

  describe( "knacks", () => {
    it( "falls back to null for an unmappable attribute sentinel", () => {
      const { knacks } = parseSecondStepExport( rawExport );
      const unmapped = knacks.find( knack => knack.id.secondStepId === "ED4ArcaneMutteringsArcaneCurses" );
      expect( unmapped.attribute ).toBeNull();

      const mapped = knacks.find( knack => knack.id.secondStepId === "ED4ArcaneMutteringsJinx" );
      expect( mapped.attribute ).toBe( "cha" );
    } );

    it( "accepts an empty knack slot without an attribute", () => {
      const { knacks } = parseSecondStepExport( { ...rawExport, Knacks: [ { ID: "Empty", Index: "3" } ] } );
      expect( knacks[ 0 ].attribute ).toBeNull();
    } );
  } );

  describe( "skills", () => {
    
    it( "normalizes skill categories consistently", () => {
      const { skills } = parseSecondStepExport( rawExport );
      expect( skills ).toHaveLength( rawExport.Skills.length );
      for ( const skill of skills ) {
        expect( skill.category ).toMatch( TOKEN_REGEX );
      }
      expect( skills.find( skill => skill.name === "Accounting" ).category ).toBe( "knowledge" );
      expect( skills.find( skill => skill.name === "Embroidery" ).category ).toBe( "artisan" );
    } );

    it( "normalizes names of skills with the 'Not Selected' name", () => {
      const { skills } = parseSecondStepExport( rawExport );
      const craftAmor = skills.find( skill => skill.id.secondStepId === "ED4CraftArmor" );
      expect( craftAmor.name ).toBeNull();
    } );

    it( "gives skills without a specialization a null or undefined name", () => {
      const { skills } = parseSecondStepExport( rawExport );
      const generic = skills.filter( skill => skill.category === "general" );
      expect( generic.length ).toBeGreaterThan( 0 );
      expect( generic.every( skill => skill.name === null || skill.name === undefined ) ).toBe( true );
    } );

    it( "keeps the specialization of knowledge and artisan skills", () => {
      const { skills } = parseSecondStepExport( rawExport );
      const specialized = skills.filter( skill => [ "knowledge", "artisan" ].includes( skill.category ) );
      expect( specialized.length ).toBeGreaterThan( 0 );
      expect( specialized.every( skill => typeof skill.name === "string" && skill.name.length > 0 ) ).toBe( true );
    } );

  } );

  describe( "equipment", () => {
    let equipment;
    const byId = id => equipment.find( equipment => equipment.id.secondStepId === id );

    it( "normalizes equipment types, including multi-word and slash-separated tokens", () => {
      equipment = parseSecondStepExport( rawExport ).equipment;
      expect( equipment ).toHaveLength( rawExport.Equipment.length );
      for ( const item of equipment ) {
        expect( item.type ).toMatch( TOKEN_REGEX );
      }
      expect( byId( "iiiBladeOfCaraFahdAlexsi" ).type ).toBe( "threadItem" );
      expect( byId( "ED4BugRepellent" ).type ).toBe( "healingAidPotion" );
      expect( byId( "GarlenStone" ).type ).toBe( "bloodCharm" );
    } );

    it( "preserves a legitimate damageStep of 0 instead of coercing to undefined", () => {
      equipment = parseSecondStepExport( rawExport ).equipment;
      expect( byId( "Trispear" ).damageStep ).toBe( 0 );
      expect( byId( "Trispear" ).timesForged ).toBe( 2 );
    } );

    it( "treats an explicit null damageStep as undefined", () => {
      equipment = parseSecondStepExport( rawExport ).equipment;
      expect( byId( "WindlingNet" ).damageStep ).toBeUndefined();
    } );

    it( "parses forge counts and thread item rank/cost", () => {
      equipment = parseSecondStepExport( rawExport ).equipment;
      expect( byId( "EspagraCloak" ).timesForgedPhysical ).toBe( 2 );
      expect( byId( "EspagraCloak" ).timesForgedMystical ).toBe( 6 );

      const staff = byId( "ED4FastoonsVeryImpressiveStaff" );
      expect( staff.rank ).toBe( 6 );
      expect( staff.lpCost ).toBe( 5200 );
    } );
  } );

  describe( "questor", () => {
    it( "parses questor passion, devotions and devotion tiers", () => {
      const { questor } = parseSecondStepExport( rawExport );
      expect( questor.passionId ).toEqual( { id: "Mynbruje", source: "ED4", secondStepId: "ED4Mynbruje" } );
      expect( questor.devotions ).toHaveLength( 10 );
      expect( questor.devotions[ 0 ].tier ).toBe( "follower" );
      expect( questor.devotions[ 4 ].tier ).toBe( "adherent" );
      expect( questor.devotions[ 8 ].tier ).toBe( "exemplar" );
    } );

    it( "parses questor as null when the character has no Questor data", () => {
      const withoutQuestor = { ...rawExport, Questor: null };
      const parsed = parseSecondStepExport( withoutQuestor );
      expect( parsed.questor ).toBeNull();
    } );
  } );

  describe( "magic", () => {
    it( "does not throw on magic entries lacking an Applicable field, defaulting them to inactive", () => {
      const { magic } = parseSecondStepExport( rawExport );
      const bloodPromise = magic.find( magicThing => magicThing.id.secondStepId === "ED4BloodPromise" );
      expect( bloodPromise.active ).toBe( false );
    } );

    it( "resolves known thread targets to their EAE characteristic path, case-insensitively", () => {
      const { magic } = parseSecondStepExport( rawExport );
      const corePattern = magic.find( magicThing => magicThing.id.secondStepId === "ED4CorePatternItem" );
      expect( corePattern.threads[ 0 ].target ).toBe( "system.characteristics.defenses.mystical.value" );

      const groupPattern = magic.find( magicThing => magicThing.id.secondStepId === "ED4GroupTruePattern" );
      const durThread = groupPattern.threads.find( t => t.rank === 1 );
      expect( durThread.target ).toBe( "system.durabilityBonus" );
    } );

    it( "splits an unrecognized (e.g. UUID) thread target as an ID instead", () => {
      const { magic } = parseSecondStepExport( rawExport );
      const groupPattern = magic.find( magicThing => magicThing.id.secondStepId === "ED4GroupTruePattern" );
      const abilityThread = groupPattern.threads.find( thread => thread.rank === 5 && typeof thread.target === "object" );
      expect( abilityThread.target.source ).toBeNull();
    } );

    it( "treats an empty top-level Target as undefined", () => {
      const { magic } = parseSecondStepExport( rawExport );
      const corePattern = magic.find( magicThing => magicThing.id.secondStepId === "ED4CorePatternItem" );
      expect( corePattern.target ).toBeUndefined();
    } );
  } );

  describe( "legend points", () => {
    it( "parses the LP cost of skills, with 0 if it is missing", () => {
      const raw = structuredClone( rawExport );
      delete raw.Skills[ 0 ].Cost;

      const { skills } = parseSecondStepExport( raw );

      expect( skills[ 0 ].lpCost ).toBe( 0 );
      expect( skills.find( skill => skill.name === "Accounting" ).lpCost ).toBe( 4700 );
    } );

    it( "counts the entries of MiscSpent, with 0 if it is missing", () => {
      const raw = structuredClone( rawExport );
      raw.MiscSpent = [ {}, {} ];

      expect( parseSecondStepExport( raw ).miscSpentCount ).toBe( 2 );
      delete raw.MiscSpent;
      expect( parseSecondStepExport( raw ).miscSpentCount ).toBe( 0 );
    } );
  } );

  describe( "effects & homebrew", () => {
    it( "normalizes effect source and category", () => {
      const { effects } = parseSecondStepExport( rawExport );
      for ( const effect of effects ) {
        expect( effect.source ).toMatch( TOKEN_REGEX );
        expect( effect.category ).toMatch( TOKEN_REGEX );
      }
      expect( effects.some( effect => effect.category === "legendPointsAward" ) ).toBe( true );
    } );

    it( "parses Extra as a number, and as null if it is missing or not a number", () => {
      const raw = structuredClone( rawExport );
      raw.Effects = [ { ...raw.Effects[ 0 ], Extra: "5" }, { ...raw.Effects[ 0 ], Extra: null } ];
      delete raw.Effects[ 0 ].Extra;
      raw.Effects.push( { ...raw.Effects[ 1 ], Extra: "abc" }, { ...raw.Effects[ 1 ], Extra: 3 } );

      const { effects } = parseSecondStepExport( raw );

      expect( effects.map( effect => effect.extra ) ).toEqual( [ null, null, null, 3 ] );
    } );

    it( "does not throw on effect modifiers lacking IsRaisable, leaving it undefined", () => {
      const { homebrewEffects } = parseSecondStepExport( rawExport );
      const customEffect = homebrewEffects.find( effect => effect.id.secondStepId === "1495f853-87d4-42b5-a0de-932d20f2472a" );
      const combatModifier = customEffect.modifiers.find( modifier => modifier.category === "combat" );
      expect( combatModifier.raisable ).toBeUndefined();

      const xTalentModifier = customEffect.modifiers.find( modifier => modifier.category === "xtalent" );
      expect( xTalentModifier.raisable ).toBe( true );
    } );

    it( "falls back to the raw string for a non-numeric modifier value", () => {
      const { homebrewEffects } = parseSecondStepExport( rawExport );
      const customEffect = homebrewEffects.find( effect => effect.id.secondStepId === "1495f853-87d4-42b5-a0de-932d20f2472a" );
      const textModifier = customEffect.modifiers.find( modifier => modifier.category === "text" );
      expect( textModifier.modifier ).toBe( "text effect value 2200" );
    } );

    it( "maps modifier targets to change keys, and to null if ed4e has none", () => {
      const { homebrewEffects } = parseSecondStepExport( rawExport );
      const keysById = Object.fromEntries( homebrewEffects
        .flatMap( effect => effect.modifiers )
        .map( modifier => [ `${ modifier.category }:${ modifier.id }`, modifier.key ] ) );

      expect( keysById ).toEqual( {
        "lp:Empty":              null,
        "astep:StrStep":         "system.attributes.str.step",
        "combat:MlAtk":          "system.globalModifiers.allCloseAttacks.value",
        "text:Empty":            null,
        "xtalent:ED4AnimalBond": null,
        "talent:ED4AvoidBlow":   null,
        "health:RecStep":        "system.characteristics.recoveryTestsResource.step",
      } );
    } );

    it( "preserves a legitimate modifier value of 0 from an empty-string source", () => {
      const { homebrewEffects } = parseSecondStepExport( rawExport );
      const lpAward = homebrewEffects.find( effect => effect.id.secondStepId === "f5f0aa9f-468d-4922-890b-9ad45b443711" );
      expect( lpAward.modifiers[ 0 ].modifier ).toBe( 0 );
    } );
  } );

  describe( "splitSourceId", () => {
    it( "splits a SecondStep ID into id/source/secondStepId", () => {
      const result = splitSourceId( "ED4Windling" );
      expect( result ).toEqual( {
        id:           "Windling",
        source:       "ED4",
        secondStepId: "ED4Windling",
      } );
    } );

    it( "falls back to a null source when no known prefix matches", () => {
      const result = splitSourceId( "SomeUnknownPrefixThing" );
      expect( result.source ).toBeNull();
      expect( result.id ).toBe( "SomeUnknownPrefixThing" );
      expect( result.secondStepId ).toBe( "SomeUnknownPrefixThing" );
    } );
  } );

} );