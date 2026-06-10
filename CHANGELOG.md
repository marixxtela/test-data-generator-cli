# Changelog

All notable changes to this project are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-05-26

### Added

- Typed factory API with traits, sequences and Zod-validated output.
- Built-in factories: `user`, `address`, `product`, `order`.
- CLI commands: `generate`, `seed`, `clean`, `snapshot`, `restore`, `list`,
  `init`, `init-factory`.
- Knex-backed adapter covering Postgres, MySQL and SQLite.
- MongoDB adapter with bulk insert and collection truncation.
- Snapshot/restore to JSON with deterministic ordering.
- Config loader supporting `qa-data.config.{ts,js,mjs,cjs,json}` via
  cosmiconfig and a TypeScript loader.
- Deterministic generation via `--seed` and per-run seed reporting.
- npm publish workflow with provenance through Changesets.

[Unreleased]: https://github.com/marixxtela/qa-data/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/marixxtela/qa-data/releases/tag/v0.1.0
