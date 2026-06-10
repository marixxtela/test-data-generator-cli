import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SqlAdapter } from '../../src/adapters/sql.js';
import { SnapshotError } from '../../src/core/errors.js';
import { FactoryRegistry } from '../../src/core/registry.js';
import { Seeder } from '../../src/core/seeder.js';
import { Snapshotter } from '../../src/core/snapshotter.js';
import { userFactory } from '../../src/factories/index.js';

describe('Snapshotter checksum guard', () => {
  let dir: string;
  let adapter: SqlAdapter;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'qa-data-'));
    adapter = new SqlAdapter({
      client: 'better-sqlite3',
      connection: { filename: join(dir, 'tamper.sqlite') },
      useNullAsDefault: true,
    });
    await adapter.connect();
    await adapter.db.schema.createTable('users', (t) => {
      t.string('id').primary();
      t.string('email');
      t.string('name');
      t.string('role');
      t.integer('age');
      t.boolean('active');
      t.string('createdAt');
    });
  });

  afterEach(async () => {
    await adapter.disconnect();
    await rm(dir, { recursive: true, force: true });
  });

  it('refuses to load a snapshot whose data file has been edited', async () => {
    const registry = FactoryRegistry.fromArray([userFactory]);
    await new Seeder(registry, adapter).run([{ factory: 'user', count: 3, table: 'users' }]);

    const snapshotter = new Snapshotter(adapter, {
      dir: join(dir, 'snapshots'),
      tables: ['users'],
    });
    await snapshotter.save('tamper');

    const file = join(dir, 'snapshots', 'tamper', 'users.json');
    const original = await readFile(file, 'utf8');
    const parsed = JSON.parse(original) as Array<Record<string, unknown>>;
    parsed[0]!.name = 'modified';
    await writeFile(file, JSON.stringify(parsed, null, 2), 'utf8');

    await expect(snapshotter.load('tamper')).rejects.toThrowError(SnapshotError);
  });
});
