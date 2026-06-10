# Getting started

This walkthrough takes you from a fresh project to a deterministic seed run
in under five minutes. Postgres is used as the example because it is the
most common target. The same steps work for MySQL, SQLite and MongoDB with a
different `client` value.

## Prerequisites

- Node 18.17 or newer.
- A reachable database. For a one-shot trial, `better-sqlite3` works with a
  local file and needs no server.

## 1. Install

```bash
npm install --save-dev qa-data pg
```

`pg` is a peer dependency. If you use MySQL replace it with `mysql2`; for
SQLite use `better-sqlite3`; for MongoDB use `mongodb`.

## 2. Create a config

```bash
npx qa-data init
```

The command writes `qa-data.config.ts` next to your `package.json`. Edit the
`connection` field to point at your database. The file is plain TypeScript so
you have full IDE support, including type-checked overrides on the factory
calls.

```ts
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
});
```

## 3. Prepare the schema

`qa-data` does not own migrations. Use your existing tool (Prisma, Knex,
Sequelize, Drizzle, plain SQL) to create the tables. The seeder inserts
rows; it does not create columns or relationships.

A minimal Postgres schema for the config above:

```sql
CREATE TABLE users (
  id          uuid PRIMARY KEY,
  email       text UNIQUE NOT NULL,
  name        text NOT NULL,
  role        text NOT NULL,
  age         integer NOT NULL,
  active      boolean NOT NULL,
  "createdAt" timestamptz NOT NULL
);

CREATE TABLE products (
  id           uuid PRIMARY KEY,
  sku          text NOT NULL,
  name         text NOT NULL,
  description  text NOT NULL,
  "priceCents" integer NOT NULL,
  currency     text NOT NULL,
  stock        integer NOT NULL,
  category     text NOT NULL,
  active       boolean NOT NULL
);
```

## 4. Run the seed

```bash
npx qa-data seed --env test
```

You should see one progress line per task and a summary at the end. If the
command fails with `FACTORY_NOT_FOUND`, run `npx qa-data list` to confirm
the factory is registered.

To produce the same data on every run, pass a seed:

```bash
npx qa-data seed --env test --seed 42
```

## 5. Snapshot and restore

Once the database is in a useful state, save it:

```bash
npx qa-data snapshot --name baseline
```

The snapshot is written as JSON under `./snapshots/baseline` along with a
`manifest.json` containing sha256 checksums. To restore later:

```bash
npx qa-data restore --name baseline
```

Restore truncates the listed tables first, so the result is a clean
re-creation of the snapshot rather than a merge.

## 6. Wire into your test runner

A common pattern with Vitest or Jest:

```ts
import { FactoryRegistry, Seeder, createAdapter, loadConfig } from 'qa-data';

let teardown = async () => {};

beforeAll(async () => {
  const config = await loadConfig();
  const adapter = createAdapter(config.database!);
  await adapter.connect();
  const registry = FactoryRegistry.fromArray(config.factories);
  await new Seeder(registry, adapter).run(config.seeds);
  teardown = () => adapter.disconnect();
});

afterAll(() => teardown());
```

Production tip: never wire the seeder against a production environment
label. The default guard refuses; do not work around it.
