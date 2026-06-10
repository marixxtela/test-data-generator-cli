# qa-data

[![CI](https://img.shields.io/github/actions/workflow/status/marixxtela/qa-data/ci.yml?label=CI)](https://github.com/marixxtela/qa-data/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/actions/workflow/status/marixxtela/qa-data/release.yml?label=release)](https://github.com/marixxtela/qa-data/actions/workflows/release.yml)
[![npm version](https://img.shields.io/npm/v/qa-data.svg)](https://www.npmjs.com/package/qa-data)
[![npm downloads](https://img.shields.io/npm/dm/qa-data.svg)](https://www.npmjs.com/package/qa-data)
[![license](https://img.shields.io/npm/l/qa-data.svg)](./LICENSE)
[![node](https://img.shields.io/node/v/qa-data.svg)](./package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vitest](https://img.shields.io/badge/tested%20with-vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

`qa-data` is a TypeScript tool that provides typed data factories, multi-database seeding, and deterministic snapshots for managing test data. It works both as a CLI (the `qa-data` binary) and as a programmatic library, so the same Zod-validated factory definitions can power your unit tests, your E2E suite, and your local sandbox. As a QA project it demonstrates reproducible, type-safe test fixtures and a layered, well-tested architecture (unit, integration, and end-to-end) with CI coverage across multiple Node versions and operating systems.

```bash
npx qa-data generate user --count 100 --output users.json
npx qa-data seed --env test
npx qa-data snapshot --name before-migration
```

## Why this exists

Most JavaScript projects scatter `faker.person.fullName()` across their tests and forget about it. That works until:

- A backend test produces a `User` shape that the E2E suite cannot consume.
- Seeding the database for the E2E run takes minutes and is hand-rolled.
- Someone needs the exact same fixture data on three machines, and "run the script again" returns a different set every time.
- You delete the test database, lose half an hour of careful manual setup, and have no way of getting it back.

`qa-data` covers those four cases with a single tool. Factories are typed through Zod and validated on every build. Seeding goes through a thin adapter so Postgres, MySQL, SQLite, and MongoDB share the same configuration file. Snapshots are deterministic JSON with sha256 checksums, so they survive review and replay.

## Features

- Typed factories defined with `defineFactory`, validated through a Zod schema on every build.
- Deterministic generation: each factory has its own Faker instance and sequence counter. `factory.seed(n)` makes a single factory reproducible without affecting others.
- Factory traits (for example the `user` factory ships `admin`, `inactive`, and `guest`) plus `buildList` and `with()` helpers.
- Built-in factories: `user`, `address`, `product`, `order`.
- Multi-database seeding via a thin adapter layer: `SqlAdapter` (Knex-backed) for Postgres, MySQL, and SQLite, and `MongoAdapter` for MongoDB.
- Batched inserts (configurable `batchSize`) with automatic JSON serialization of arrays, objects, and dates for SQLite binding.
- Deterministic JSON snapshots with sha256 checksums. Restore truncates first and refuses to load a tampered snapshot (`SnapshotError`).
- Production-environment guard: destructive commands (`seed`, `clean`, `restore`) refuse to run against env names matching `prod`, `production`, or `live` unless an override flag is passed.
- Dual usage: ships as a CLI (`qa-data` binary) and as a library with subpath exports (`qa-data`, `qa-data/factories`, `qa-data/adapters`) and ESM plus CJS builds with type declarations.
- Config loading via cosmiconfig with TypeScript config support (`qa-data.config.ts`, `defineConfig` helper).
- Worked examples (basic, with-postgres including a docker-compose file, multi-tenant) and docs (getting-started, factories, plugins, recipes, ADRs).

## Tech stack

| Area | Tools |
| --- | --- |
| Language and runtime | TypeScript 5, Node.js (>=18.17) |
| CLI | Commander, @inquirer/prompts, chalk, ora |
| Validation | Zod |
| Data generation | @faker-js/faker |
| Database access | Knex, with better-sqlite3 / pg / mysql2 / mongodb drivers as peer dependencies |
| Config | cosmiconfig, cosmiconfig-typescript-loader |
| Tests | Vitest, @vitest/coverage-v8 |
| Build | tsup |
| Quality | ESLint, Prettier |
| Release | Changesets, npm |

## Getting started

### Prerequisites

- Node.js >= 18.17.
- npm (the repo pins `packageManager` to `npm@10.0.0`).
- `zod` as a peer dependency for factory schema validation.
- A database driver as an optional peer dependency for seeding and snapshots: `pg` (Postgres), `mysql2` (MySQL), `better-sqlite3` (SQLite), or `mongodb` (MongoDB).
- Docker (optional) only for the `with-postgres` example, which ships a `docker-compose.yml`.

### Install

```bash
npm install --save-dev qa-data
```

The driver for your database is a peer dependency. Install whichever you need:

```bash
npm install --save-dev pg               # Postgres
npm install --save-dev mysql2           # MySQL
npm install --save-dev better-sqlite3   # SQLite
npm install --save-dev mongodb          # MongoDB
```

### Quick start

```bash
npx qa-data init                              # writes qa-data.config.ts
npx qa-data list                              # shows built-in factories
npx qa-data generate user --count 50 --seed 42
npx qa-data seed --env test
```

A minimal config:

```ts
// qa-data.config.ts
import { defineConfig } from 'qa-data';
import { userFactory, productFactory } from 'qa-data/factories';

export default defineConfig({
  database: {
    client: 'pg',
    connection: process.env.DATABASE_URL!,
  },
  factories: [userFactory, productFactory],
  seeds: [
    { factory: 'user', count: 100, table: 'users' },
    { factory: 'user', count: 5, table: 'users', trait: 'admin' },
    { factory: 'product', count: 1000, table: 'products' },
  ],
  snapshot: {
    dir: './snapshots',
    tables: ['users', 'products'],
  },
});
```

## Defining a factory

```ts
import { z } from 'zod';
import { defineFactory } from 'qa-data';

export const TicketSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  assignee: z.string().email().nullable(),
  createdAt: z.string().datetime(),
});

export const ticketFactory = defineFactory({
  name: 'ticket',
  schema: TicketSchema,
  build: (overrides, { faker, sequence }) => ({
    id: faker.string.uuid(),
    title: `Ticket #${sequence}`,
    priority: 'medium' as const,
    assignee: faker.internet.email(),
    createdAt: faker.date.recent({ days: 30 }).toISOString(),
    ...overrides,
  }),
  traits: {
    urgent: (t) => ({ ...t, priority: 'urgent' as const }),
    unassigned: (t) => ({ ...t, assignee: null }),
  },
});
```

Use it in a test:

```ts
import { ticketFactory } from '../factories/ticket.factory';

const urgent = ticketFactory.with('urgent').build({ title: 'CDN is down' });
const backlog = ticketFactory.buildList(20);
```

Each factory has its own Faker instance and its own sequence counter, so calling `factory.seed(42)` makes a single factory deterministic without affecting others. Output is parsed through the Zod schema on every build, which catches drift between the factory and the type the rest of the code relies on.

## CLI reference

```text
qa-data generate <factory>         build N records and print or write to a file
qa-data seed                       run the seed tasks declared in qa-data.config
qa-data clean                      truncate the tables/collections seed populates
qa-data snapshot --name <id>       serialize current state to a snapshot folder
qa-data restore --name <id>        replay a snapshot, truncating first
qa-data list                       show every factory and its traits
qa-data init                       scaffold qa-data.config.ts in cwd
qa-data init-factory <name>        scaffold a new factory file
```

Every command supports `--help`. Destructive commands (`seed`, `clean`, `restore`) refuse to run against environments whose name matches `prod`, `production`, or `live` unless `--i-know-what-i-am-doing` is passed.

## Programmatic API

```ts
import { FactoryRegistry, Seeder, Snapshotter, SqlAdapter } from 'qa-data';
import { userFactory, productFactory } from 'qa-data/factories';

const adapter = new SqlAdapter({
  client: 'better-sqlite3',
  connection: { filename: ':memory:' },
});
await adapter.connect();

const registry = FactoryRegistry.fromArray([userFactory, productFactory]);
await new Seeder(registry, adapter).run([{ factory: 'user', count: 50, table: 'users' }]);

const snapshotter = new Snapshotter(adapter, {
  dir: 'snapshots',
  tables: ['users'],
});
await snapshotter.save('baseline');
```

## Usage and running tests

All build and test orchestration is driven by npm scripts. There is no Makefile.

| Script | What it does |
| --- | --- |
| `npm run build` | Build the library and CLI bundles with tsup. |
| `npm run dev` | Run tsup in watch mode. |
| `npm run lint` | Run ESLint with `--max-warnings=0`. |
| `npm run lint:fix` | Run ESLint with autofix. |
| `npm run format` | Format the codebase with Prettier. |
| `npm run format:check` | Check formatting with Prettier (no writes). |
| `npm run typecheck` | Type-check with `tsc --noEmit`. |
| `npm test` | Run unit and integration tests once with Vitest. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run test:coverage` | Run tests with v8 coverage (text, lcov, html reporters, thresholds enforced). |
| `npm run test:e2e` | Run the e2e suite against the built CLI using `vitest.e2e.config.ts`. |
| `npm run cli` | Run the built CLI (`node ./dist/cli.js`). |
| `npm run version` | Bump versions via `changeset version`. |
| `npm run release` | Publish via `changeset publish`. |

### Test layers

- Unit tests (`tests/unit/*.test.ts`) cover config, env-guard, errors, factories, factory, format, logger, output, and registry.
- Integration tests (`tests/integration/*.test.ts`) cover `SqlAdapter` against SQLite seeding, snapshot save/load round-trip with checksum verification, snapshot tamper detection, and snapshot listing.
- End-to-end tests (`tests/e2e/cli.test.ts`) spawn the built `dist/cli.js` child process to check `--version`, `list --json`, deterministic `--seed` output, `--output` file writing, and unknown-factory error handling.
- Coverage runs through the Vitest v8 provider with enforced thresholds: statements 80, branches 75, functions 80, lines 80. The report is generated locally (text, lcov, html) and is not uploaded to any external service.

## Continuous integration

Two GitHub Actions workflows live in `.github/workflows`.

### `ci.yml`

Runs on push and pull request to `main`. Jobs:

| Job | What it gates |
| --- | --- |
| `static` | Lint, typecheck, and `format:check` on Node 20. |
| `test` | Unit and integration tests across Node 18, 20, and 22 on `ubuntu-latest` and `macos-latest`. |
| `e2e` | Builds the CLI then runs `test:e2e`. Depends on `static` and `test`. |
| `pack` | Builds then runs `npm pack --dry-run`. Depends on `test`. |

### `release.yml`

Runs on push to `main`. It runs lint, typecheck, build, and tests, then uses the Changesets action to version and publish to npm with npm provenance (via `id-token` and `NPM_TOKEN`).

## Project structure

```text
qa-data/
  src/
    cli.ts, program.ts        CLI entry and command composition
    commands/                 one file per CLI command
    core/                     config, errors, factory, registry, seeder, snapshotter
    adapters/                 BaseAdapter, sql, mongo, createAdapter (index)
    factories/                user, address, product, order
    ui/                       format, logger, progress
    utils/                    context, env-guard, output
  tests/
    unit/                     in-process unit tests
    integration/              SQLite seeding and snapshot round-trips
    e2e/                      spawns the built dist/cli.js
  docs/
    getting-started.md, factories.md, plugins.md
    adr/                      architecture decision records
    recipes/                  worked recipes
  examples/
    basic/                    minimal sample project
    with-postgres/            includes docker-compose.yml
    multi-tenant/             multi-tenant sample project
  .github/workflows/          ci.yml, release.yml
```

The top level also holds `package.json`, `tsconfig.json`, `tsup.config.ts`, the two Vitest configs (`vitest.config.ts`, `vitest.e2e.config.ts`), ESLint and Prettier configs, and the `LICENSE`, `README.md`, `MANUAL.md`, `CONTRIBUTING.md`, and `SECURITY.md` docs. The `dist/` build output and `coverage/` report are generated.

## Documentation

- [Getting started](./docs/getting-started.md)
- [Factories in depth](./docs/factories.md)
- [Plugins and custom adapters](./docs/plugins.md)
- [Recipes](./docs/recipes/)
- [Architecture decisions](./docs/adr/)

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). Bug reports and PRs are welcome.

## License

[MIT](./LICENSE)
