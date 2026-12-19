# Changelog

All notable changes to this module are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [1.0.0] -2026-12-06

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
- LP history: the legend points earned, and one spending per talent and skill with the LP spent on it.

### Known limits

- The LP history has no spendings for attribute increases, spells, knacks and other spendings (`MiscSpent`),
  because the export has no costs for them. The current legend points can therefore be higher than in SecondStep.
- Not planned: weaving threads to pattern items or to a group's true pattern (no pattern items or group actors are
  created; threads are woven by hand).
- Not planned: per-rank effect tables for threads; a thread's effect adds its rank to its target.
