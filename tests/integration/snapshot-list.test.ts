import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SqlAdapter } from '../../src/adapters/sql.js';
import { SnapshotError } from '../../src/core/errors.js';
import { FactoryRegistry } from '../../src/core/registry.js';
import { Seeder } from '../../src/core/seeder.js';
import { Snapshotter } from '../../src/core/snapshotter.js';
import { userFactory } from '../../src/factories/index.js';

describe('Snapshotter list/load behaviour', () => {
  let dir: string;
  let adapter: SqlAdapter;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'qa-data-snap-'));
    adapter = new SqlAdapter({
      client: 'better-sqlite3',
      connection: { filename: join(dir, 'snap.sqlite') },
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

  it('list() returns an empty array when the dir does not exist', async () => {
    const snapshotter = new Snapshotter(adapter, { dir: join(dir, 'absent') });
    expect(await snapshotter.list()).toEqual([]);
  });

  it('list() returns saved snapshot names sorted', async () => {
    const snapshotter = new Snapshotter(adapter, {
      dir: join(dir, 'snapshots'),
      tables: ['users'],
    });
    const registry = FactoryRegistry.fromArray([userFactory]);
    await new Seeder(registry, adapter).run([{ factory: 'user', count: 2, table: 'users' }]);

    await snapshotter.save('beta');
    await snapshotter.save('alpha');

    expect(await snapshotter.list()).toEqual(['alpha', 'beta']);
  });

  it('load() throws SnapshotError when the snapshot is missing', async () => {
    const snapshotter = new Snapshotter(adapter, {
      dir: join(dir, 'snapshots'),
      tables: ['users'],
    });
    await expect(snapshotter.load('does-not-exist')).rejects.toThrowError(SnapshotError);
  });

  it('save() rejects invalid identifiers', async () => {
    const snapshotter = new Snapshotter(adapter, {
      dir: join(dir, 'snapshots'),
      tables: ['users'],
    });
    await expect(snapshotter.save('.hidden')).rejects.toThrowError(SnapshotError);
  });

  it('save() refuses when no targets resolve', async () => {
    const snapshotter = new Snapshotter(adapter, { dir: join(dir, 'snapshots') });
    await expect(snapshotter.save('nope')).rejects.toThrowError(SnapshotError);
  });
});
