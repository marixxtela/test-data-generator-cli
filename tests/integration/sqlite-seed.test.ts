import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SqlAdapter } from '../../src/adapters/sql.js';
import { FactoryRegistry } from '../../src/core/registry.js';
import { Seeder } from '../../src/core/seeder.js';
import { Snapshotter } from '../../src/core/snapshotter.js';
import { userFactory } from '../../src/factories/index.js';

async function setupAdapter(file: string): Promise<SqlAdapter> {
  const adapter = new SqlAdapter({
    client: 'better-sqlite3',
    connection: { filename: file },
    useNullAsDefault: true,
  });
  await adapter.connect();
  await adapter.db.schema.createTable('users', (t) => {
    t.string('id').primary();
    t.string('email').unique();
    t.string('name');
    t.string('role');
    t.integer('age');
    t.boolean('active');
    t.string('createdAt');
  });
  return adapter;
}

describe('SqlAdapter against SQLite', () => {
  let dir: string;
  let dbFile: string;
  let adapter: SqlAdapter;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'qa-data-'));
    dbFile = join(dir, 'seed.sqlite');
    adapter = await setupAdapter(dbFile);
  });

  afterEach(async () => {
    await adapter.disconnect();
    await rm(dir, { recursive: true, force: true });
  });

  it('seeder inserts rows that round-trip through fetchAll', async () => {
    const registry = FactoryRegistry.fromArray([userFactory]);
    const seeder = new Seeder(registry, adapter);
    const [result] = await seeder.run([{ factory: 'user', count: 25, table: 'users' }]);
    expect(result?.inserted).toBe(25);

    const rows = await adapter.fetchAll('users', { orderBy: 'createdAt' });
    expect(rows).toHaveLength(25);
  });

  it('snapshot save/load round-trips and verifies checksum', async () => {
    const registry = FactoryRegistry.fromArray([userFactory]);
    await new Seeder(registry, adapter).run([{ factory: 'user', count: 10, table: 'users' }]);

    const snapshotter = new Snapshotter(adapter, {
      dir: join(dir, 'snapshots'),
      tables: ['users'],
    });
    const manifest = await snapshotter.save('baseline');
    expect(manifest.targets[0]?.rowCount).toBe(10);

    await adapter.truncate('users');
    expect(await adapter.fetchAll('users')).toHaveLength(0);

    await snapshotter.load('baseline');
    expect(await adapter.fetchAll('users')).toHaveLength(10);
  });

  it('truncate removes every row but preserves the schema', async () => {
    const registry = FactoryRegistry.fromArray([userFactory]);
    await new Seeder(registry, adapter).run([{ factory: 'user', count: 5, table: 'users' }]);
    await adapter.truncate('users');
    const tables = await adapter.listTargets();
    expect(tables).toContain('users');
    expect(await adapter.fetchAll('users')).toHaveLength(0);
  });

  it('insertMany honours batch size', async () => {
    const registry = FactoryRegistry.fromArray([userFactory]);
    const [result] = await new Seeder(registry, adapter).run([
      { factory: 'user', count: 1_001, table: 'users', batchSize: 100 },
    ]);
    expect(result?.inserted).toBe(1_001);
    expect(await adapter.fetchAll('users')).toHaveLength(1_001);
  });

  it('serialises arrays and objects to JSON so SQLite can bind them', async () => {
    await adapter.db.schema.createTable('audit', (t) => {
      t.string('id').primary();
      t.string('payload');
      t.string('tags');
      t.string('emitted_at');
    });
    const inserted = await adapter.insertMany('audit', [
      {
        id: 'a1',
        payload: { event: 'login', meta: { ip: '127.0.0.1' } },
        tags: ['auth', 'success'],
        emitted_at: new Date('2026-05-26T00:00:00Z'),
      },
    ]);
    expect(inserted).toBe(1);
    const [row] = await adapter.fetchAll('audit');
    expect(row?.payload).toBe('{"event":"login","meta":{"ip":"127.0.0.1"}}');
    expect(row?.tags).toBe('["auth","success"]');
    expect(row?.emitted_at).toBe('2026-05-26T00:00:00.000Z');
  });
});
