# Release contents

A release package must contain only what Foundry needs at runtime:

- `module.json`
- `steps2foundry.mjs`
- `module/`
- `lang/`
- `lookup-tables/` (without its `README.md`)
- `README.md`
- `CHANGELOG.md` and the license file (`LICENSE`, `LICENSE.md` or `LICENSE.txt`), if present

It must not contain `test/`, `dev/`, `docs/`, `node_modules/`, `package*.json`, `eslint.config.mjs`,
`vitest.config.mjs`, `.github/`, `.husky/` or `.idea/`. `dev/lookup-review.json` alone is 5 MB.

The workflow (`.github/workflows/main.yml`) checks that the required paths exist (including the `esmodules` and
`languages` paths from `module.json`), builds `module.zip` and fails if the archive lacks a runtime file or contains a
development file.

# Release steps

1. Check `CHANGELOG.md`: rename the `Unreleased` section to the version and date, and add a new empty `Unreleased`
   section.
2. Check `module.json`: `compatibility.verified` (Foundry) is the version tested; the system `minimum` and `verified`
   are right. **Open item:** raise the system `minimum` to the system release that contains the cached EDID lookup, once
   that release exists.
3. Create a GitHub release with a tag `v<major>.<minor>.<patch>` (the workflow extracts the version from it). The
   workflow runs lint and tests, fills the manifest tokens, builds and checks `module.zip`, and attaches `module.json`
   and `module.zip`.
4. After the workflow: install from `https://github.com/<repo>/releases/latest/download/module.json` in a test world,
   and check that the module loads and the import macro appears.
5. Foundry package admin site: update the package listing, if it is listed there.
