export interface InsertOptions {
  /** Insert in batches of this size. Defaults to 500. */
  batchSize?: number;
  /** Continue on per-row errors when supported. SQL adapters surface this through ON CONFLICT/IGNORE. */
  ignoreConflicts?: boolean;
}

export interface TruncateOptions {
  /** Reset auto-increment columns / sequences on supported engines. */
  restartIdentity?: boolean;
  /** Cascade truncation to dependent tables. SQL only. */
  cascade?: boolean;
}

export interface FetchOptions {
  orderBy?: string;
  limit?: number;
}

/**
 * Minimum contract every backend exposes. SQL-specific adapters extend this
 * with statement helpers; the seeder and snapshotter only use this surface so
 * adding a new backend is one file plus a registry entry.
 */
export interface DatabaseAdapter {
  readonly kind: 'sql' | 'mongo';
  /** Human-readable client identifier (e.g. "pg", "mysql2", "better-sqlite3", "mongodb"). */
  readonly client: string;

  connect(): Promise<void>;
  disconnect(): Promise<void>;

  insertMany(
    target: string,
    rows: ReadonlyArray<Record<string, unknown>>,
    options?: InsertOptions,
  ): Promise<number>;

  truncate(target: string, options?: TruncateOptions): Promise<void>;

  fetchAll(target: string, options?: FetchOptions): Promise<Record<string, unknown>[]>;

  listTargets(): Promise<string[]>;

  ping(): Promise<void>;
}

export abstract class BaseAdapter implements DatabaseAdapter {
  abstract readonly kind: 'sql' | 'mongo';
  abstract readonly client: string;

  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract insertMany(
    target: string,
    rows: ReadonlyArray<Record<string, unknown>>,
    options?: InsertOptions,
  ): Promise<number>;
  abstract truncate(target: string, options?: TruncateOptions): Promise<void>;
  abstract fetchAll(target: string, options?: FetchOptions): Promise<Record<string, unknown>[]>;
  abstract listTargets(): Promise<string[]>;
  abstract ping(): Promise<void>;

  protected chunk<T>(rows: ReadonlyArray<T>, size: number): T[][] {
    if (size <= 0) throw new RangeError('chunk size must be positive');
    const out: T[][] = [];
    for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
    return out;
  }
}
