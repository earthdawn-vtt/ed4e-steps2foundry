# Release contents

A release package must contain only what Foundry needs at runtime:

- `module.json`
- `steps2foundry.mjs`
- `module/`
- `lang/`
- `lookup-tables/`
- `README.md`, `LICENSE.md`, `CHANGELOG.md`

It must not contain `test/`, `dev/`, `docs/`, `node_modules/`, `package*.json`, `eslint.config.mjs`,
`vitest.config.mjs`, `.github/`, `.husky/` or `.idea/`. `dev/lookup-review.json` alone is 5 MB.
