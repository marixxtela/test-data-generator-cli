import knexFactory, { type Knex } from 'knex';

import { AdapterError } from '../core/errors.js';

import {
  BaseAdapter,
  type FetchOptions,
  type InsertOptions,
  type TruncateOptions,
} from './BaseAdapter.js';

export type SqlClient = 'pg' | 'mysql2' | 'better-sqlite3';

export interface SqlAdapterOptions {
  client: SqlClient;
  connection: Knex.Config['connection'];
  pool?: { min: number; max: number };
  useNullAsDefault?: boolean;
}

/**
 * SQL backend powered by Knex. The seeder and snapshotter never touch the
 * Knex instance directly: keeping the surface narrow makes it possible to
 * swap to a different SQL builder later without re-writing them.
 */
export class SqlAdapter extends BaseAdapter {
  readonly kind = 'sql' as const;
  readonly client: SqlClient;
  private knex: Knex | undefined;
  private readonly options: SqlAdapterOptions;

  constructor(options: SqlAdapterOptions) {
    super();
    this.client = options.client;
    this.options = options;
  }

  /** Exposed for transactional helpers in the seeder. */
  get db(): Knex {
    if (!this.knex) throw new AdapterError('Adapter is not connected. Call connect() first.');
    return this.knex;
  }

  async connect(): Promise<void> {
    if (this.knex) return;
    try {
      this.knex = knexFactory({
        client: this.options.client,
        connection: this.options.connection,
        pool: this.options.pool,
        useNullAsDefault: this.options.useNullAsDefault ?? this.options.client === 'better-sqlite3',
      });
      await this.knex.raw('SELECT 1');
    } catch (cause) {
      this.knex = undefined;
      throw new AdapterError(`Failed to connect to ${this.client}`, { cause });
    }
  }

  async disconnect(): Promise<void> {
    if (!this.knex) return;
    await this.knex.destroy();
    this.knex = undefined;
  }

  async ping(): Promise<void> {
    await this.db.raw('SELECT 1');
  }

  async insertMany(
    target: string,
    rows: ReadonlyArray<Record<string, unknown>>,
    options: InsertOptions = {},
  ): Promise<number> {
    if (rows.length === 0) return 0;
    const size = options.batchSize ?? 500;
    const prepared = this.prepareRows(rows);

    return this.db.transaction(async (tx) => {
      let inserted = 0;
      for (const batch of this.chunk(prepared, size)) {
        const query = tx(target).insert(batch);
        if (options.ignoreConflicts) {
          if (this.client === 'pg') {
            query.onConflict().ignore();
          } else if (this.client === 'mysql2') {
            (query as unknown as { onConflict: () => { ignore: () => Knex.QueryBuilder } })
              .onConflict()
              .ignore();
          } else if (this.client === 'better-sqlite3') {
            query.onConflict().ignore();
          }
        }
        await query;
        inserted += batch.length;
      }
      return inserted;
    });
  }

  async truncate(target: string, options: TruncateOptions = {}): Promise<void> {
    switch (this.client) {
      case 'pg': {
        const restart = options.restartIdentity ? 'RESTART IDENTITY' : '';
        const cascade = options.cascade ? 'CASCADE' : '';
        await this.db.raw(`TRUNCATE TABLE ?? ${restart} ${cascade}`.trim(), [target]);
        return;
      }
      case 'mysql2': {
        await this.db.raw('SET FOREIGN_KEY_CHECKS = 0');
        try {
          await this.db(target).truncate();
        } finally {
          await this.db.raw('SET FOREIGN_KEY_CHECKS = 1');
        }
        return;
      }
      case 'better-sqlite3': {
        await this.db(target).del();
        if (options.restartIdentity) {
          await this.db('sqlite_sequence')
            .where({ name: target })
            .del()
            .catch(() => {});
        }
        return;
      }
      default:
        throw new AdapterError(`Truncate is not implemented for client "${this.client as string}"`);
    }
  }

  async fetchAll(target: string, options: FetchOptions = {}): Promise<Record<string, unknown>[]> {
    const q = this.db(target).select('*');
    if (options.orderBy) q.orderBy(options.orderBy);
    if (options.limit && options.limit > 0) q.limit(options.limit);
    return (await q) as Record<string, unknown>[];
  }

  /**
   * SQLite and mysql2 cannot bind plain objects or arrays as parameters; they
   * have to be serialised to JSON strings. Postgres' pg driver maps objects
   * onto `jsonb` natively, so we leave its rows untouched. Dates are
   * normalised to ISO strings on every backend so the snapshot format stays
   * portable regardless of how the driver decided to round-trip them.
   */
  private prepareRows(rows: ReadonlyArray<Record<string, unknown>>): Record<string, unknown>[] {
    const serialiseStructured = this.client !== 'pg';
    return rows.map((row) => {
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(row)) {
        out[key] = this.coerceCell(row[key], serialiseStructured);
      }
      return out;
    });
  }

  private coerceCell(value: unknown, serialiseStructured: boolean): unknown {
    if (value === undefined) return null;
    if (value === null) return null;
    if (value instanceof Date) return value.toISOString();
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      typeof value === 'bigint' ||
      Buffer.isBuffer(value)
    ) {
      return value;
    }
    if (serialiseStructured && (Array.isArray(value) || typeof value === 'object')) {
      return JSON.stringify(value);
    }
    return value;
  }

  async listTargets(): Promise<string[]> {
    switch (this.client) {
      case 'pg': {
        const result = await this.db.raw<{ rows: Array<{ tablename: string }> }>(
          `SELECT tablename FROM pg_catalog.pg_tables
           WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
           ORDER BY tablename`,
        );
        return result.rows.map((r) => r.tablename);
      }
      case 'mysql2': {
        const rows = (await this.db.raw('SHOW TABLES'))[0] as Array<Record<string, string>>;
        return rows.flatMap((row) => Object.values(row));
      }
      case 'better-sqlite3': {
        const rows = (await this.db.raw(
          "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
        )) as Array<{ name: string }>;
        return rows.map((r) => r.name);
      }
      default:
        throw new AdapterError(
          `listTargets is not implemented for client "${this.client as string}"`,
        );
    }
  }
}
