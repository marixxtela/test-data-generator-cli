import { AdapterError } from '../core/errors.js';

import { BaseAdapter, type FetchOptions, type InsertOptions } from './BaseAdapter.js';

export interface MongoAdapterOptions {
  connection: string;
  database: string;
}

interface MongoClientLike {
  connect(): Promise<void>;
  close(): Promise<void>;
  db(name: string): MongoDbLike;
}

interface MongoDbLike {
  command(cmd: Record<string, unknown>): Promise<unknown>;
  listCollections(
    filter?: Record<string, unknown>,
    options?: Record<string, unknown>,
  ): { toArray(): Promise<Array<{ name: string }>> };
  collection(name: string): MongoCollectionLike;
}

interface MongoCollectionLike {
  insertMany(
    rows: ReadonlyArray<Record<string, unknown>>,
    options?: Record<string, unknown>,
  ): Promise<{ insertedCount: number }>;
  deleteMany(filter: Record<string, unknown>): Promise<unknown>;
  find(
    filter: Record<string, unknown>,
    options?: Record<string, unknown>,
  ): { toArray(): Promise<Record<string, unknown>[]> };
}

/**
 * Mongo backend. The `mongodb` driver is loaded lazily so users that never
 * touch Mongo do not pay the cost of having it installed.
 */
export class MongoAdapter extends BaseAdapter {
  readonly kind = 'mongo' as const;
  readonly client = 'mongodb' as const;
  private mongo: MongoClientLike | undefined;
  private db: MongoDbLike | undefined;
  private readonly options: MongoAdapterOptions;

  constructor(options: MongoAdapterOptions) {
    super();
    this.options = options;
  }

  async connect(): Promise<void> {
    if (this.mongo) return;
    let MongoClient: new (uri: string) => MongoClientLike;
    try {
      ({ MongoClient } = (await import('mongodb')) as unknown as {
        MongoClient: new (uri: string) => MongoClientLike;
      });
    } catch (cause) {
      throw new AdapterError(
        'The "mongodb" peer dependency is required for MongoAdapter. Install it with: npm i mongodb',
        { cause },
      );
    }
    try {
      this.mongo = new MongoClient(this.options.connection);
      await this.mongo.connect();
      this.db = this.mongo.db(this.options.database);
    } catch (cause) {
      this.mongo = undefined;
      this.db = undefined;
      throw new AdapterError('Failed to connect to MongoDB', { cause });
    }
  }

  async disconnect(): Promise<void> {
    if (!this.mongo) return;
    await this.mongo.close();
    this.mongo = undefined;
    this.db = undefined;
  }

  async ping(): Promise<void> {
    await this.requireDb().command({ ping: 1 });
  }

  async insertMany(
    target: string,
    rows: ReadonlyArray<Record<string, unknown>>,
    options: InsertOptions = {},
  ): Promise<number> {
    if (rows.length === 0) return 0;
    const size = options.batchSize ?? 1_000;
    const col = this.requireDb().collection(target);
    let inserted = 0;
    for (const batch of this.chunk(rows, size)) {
      const result = await col.insertMany(batch, { ordered: !options.ignoreConflicts });
      inserted += result.insertedCount;
    }
    return inserted;
  }

  async truncate(target: string): Promise<void> {
    await this.requireDb().collection(target).deleteMany({});
  }

  async fetchAll(target: string, options: FetchOptions = {}): Promise<Record<string, unknown>[]> {
    const cursor = this.requireDb()
      .collection(target)
      .find(
        {},
        options.orderBy
          ? { sort: { [options.orderBy]: 1 }, limit: options.limit }
          : { limit: options.limit },
      );
    return cursor.toArray();
  }

  async listTargets(): Promise<string[]> {
    const names = await this.requireDb().listCollections({}, { nameOnly: true }).toArray();
    return names.map((c) => c.name).sort();
  }

  private requireDb(): MongoDbLike {
    if (!this.db) throw new AdapterError('Adapter is not connected. Call connect() first.');
    return this.db;
  }
}
