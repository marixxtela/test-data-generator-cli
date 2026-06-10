import { rm } from 'node:fs/promises';

import Database from 'better-sqlite3';

const file = './tenants.sqlite';

await rm(file, { force: true });

const db = new Database(file);

db.exec(`
  CREATE TABLE users (
    id          TEXT PRIMARY KEY,
    tenant_id   TEXT NOT NULL,
    email       TEXT NOT NULL,
    name        TEXT NOT NULL,
    role        TEXT NOT NULL,
    age         INTEGER NOT NULL,
    active      INTEGER NOT NULL,
    createdAt   TEXT NOT NULL
  );
  CREATE INDEX users_tenant_idx ON users (tenant_id);

  CREATE TABLE products (
    id           TEXT PRIMARY KEY,
    tenant_id    TEXT NOT NULL,
    sku          TEXT NOT NULL,
    name         TEXT NOT NULL,
    description  TEXT NOT NULL,
    priceCents   INTEGER NOT NULL,
    currency     TEXT NOT NULL,
    stock        INTEGER NOT NULL,
    category     TEXT NOT NULL,
    active       INTEGER NOT NULL
  );
  CREATE INDEX products_tenant_idx ON products (tenant_id);
`);

db.close();

process.stdout.write(`Schema created at ${file}\n`);
