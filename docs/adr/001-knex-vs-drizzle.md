# ADR 001: SQL access layer

Status: accepted (2026-05-15)

## Context

The CLI talks to Postgres, MySQL and SQLite. We need an abstraction that
covers three jobs:

1. `INSERT` rows in batches, ideally inside a transaction.
2. `TRUNCATE` a table, possibly resetting identities.
3. List tables and read raw rows for snapshots.

Three libraries are realistic candidates: Knex, Drizzle, and the raw
driver-level clients (`pg`, `mysql2`, `better-sqlite3`).

## Options considered

### Knex

- Battle-tested, around for a decade, widely understood.
- One API across all three engines.
- Schema introspection helpers we use for `listTargets()`.
- Larger install footprint than the raw drivers.
- Migration features we do not need; pay for them anyway.

### Drizzle

- Smaller, more modern, type-first.
- Requires schema definitions to query, which goes against the "snapshot
  any table" use case.
- Multi-engine support is improving but still narrower than Knex's.

### Raw drivers

- Smallest dependency footprint.
- We would re-implement chunking, transactions and quoting per engine.
- That is the cost we are trying to avoid.

## Decision

Use Knex behind a thin `SqlAdapter` class. Knex is hidden from the seeder
and the snapshotter so we keep the option to swap it later without
rewriting either.

## Consequences

- One peer dependency per driver. Users opt in to what they need.
- The CLI bundle gains the Knex query builder, which we accept.
- The interface exposed by `BaseAdapter` is small enough that a future
  Drizzle-based adapter is a few files away.
