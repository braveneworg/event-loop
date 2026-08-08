# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project State

This is a freshly initialized practice project (JavaScript event loop) with no source code, tests, or build tooling yet. `package.json` has no dependencies and no working scripts — the `test` script is the npm placeholder that exits with an error.

## Environment

- **Node**: v24.18.0 (pinned in `.nvmrc` — run `nvm use` before working)
- **Package manager**: pnpm 11.20.0 (pinned via the `packageManager` field; use `pnpm`, not npm or yarn)

## Conventions Signaled by .gitignore

The `.gitignore` anticipates tooling that is not set up yet; when adding it, follow these expectations:

- **Vitest** is the intended test runner (`/coverage`, `/.vitest-reports`, `test-results.xml` are ignored)
- Temporary `tsconfig.*.json` files generated during testing are ignored — TypeScript is expected
- `/docs/architectural-diagrams/` is generated output (via `docs/architectural-diagrams/build-pdf.js`), kept local and never committed
- `.claude/` is ignored except `.claude/settings.json`
