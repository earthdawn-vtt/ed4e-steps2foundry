# Changelog

All notable changes to this module are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.0.0] - Unreleased

### Added

- Import of characters exported from SecondStep into the Earthdawn (`ed4e`) system: attributes, disciplines, talents
  (with source and circle), knacks, skills, spells, equipment and coins, paths (path talents and disciplines), questor
  and devotion, and matrix items.
- Three-tier item resolution: lookup table by SecondStep ID, then lookup by EDID, then a flagged synthesized item when
  nothing is found.
- Import report and a log journal that list resolved, synthesized and skipped entries and warnings.
- Multi-file import: select several export files and import them in one go.
- Import macro, created automatically.
- English and German localization.
- Thread items (SecondStep magic) with their effects. They are not woven to a pattern yet, and effects on talents and
  skills are created but not applied until the system supports it.
- Homebrew effects as Active Effects on the character and on talents. Built-in SecondStep effects are listed in the
  import log.

### Known limits

- LP history is not imported yet.
