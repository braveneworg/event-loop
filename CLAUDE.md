# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project State

This is a practice project (JavaScript event loop) written in TypeScript and tested with Vitest. Source files and their tests live in `src/` (tests alongside source as `*.test.ts`). The package is ESM (`"type": "module"`).

## Environment

- **Node**: v24.18.0 (pinned in `.nvmrc` — run `nvm use` before working)
- **Package manager**: pnpm 11.20.0 (pinned via the `packageManager` field; use `pnpm`, not npm or yarn)

## Commands

- `pnpm test` — run the Vitest suite once
- `pnpm test:watch` — run Vitest in watch mode
- `pnpm test:coverage` — run tests with V8 coverage (reports to `/coverage`, not committed)
- `pnpm typecheck` — `tsc --noEmit` over `src/` and `vitest.config.ts`

## TypeScript Setup

`tsconfig.json` is strict and emit-free — Vitest transforms tests, and Node 24 runs `.ts` files directly via type stripping. To keep that working:

- `erasableSyntaxOnly` is on: no enums, namespaces, or parameter properties — use erasable syntax only
- `allowImportingTsExtensions` is on: import local files with their `.ts` extension
- `verbatimModuleSyntax` is on: use `import type` for type-only imports

## Other Conventions

- `/docs/architectural-diagrams/` is generated output (via `docs/architectural-diagrams/build-pdf.js`), kept local and never committed
- `.claude/` is ignored except `.claude/settings.json`
