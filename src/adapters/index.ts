import type { DatabaseConfig } from '../core/config.js';
import { AdapterError } from '../core/errors.js';

import type { DatabaseAdapter } from './BaseAdapter.js';
import { MongoAdapter } from './mongo.js';
import { SqlAdapter } from './sql.js';

export { BaseAdapter } from './BaseAdapter.js';
export type {
  DatabaseAdapter,
  FetchOptions,
  InsertOptions,
  TruncateOptions,
} from './BaseAdapter.js';
export { SqlAdapter } from './sql.js';
export { MongoAdapter } from './mongo.js';

/**
 * Resolve the right adapter for a given database config. Throws AdapterError
 * for unknown clients so a typo in the config is caught at startup.
 */
export function createAdapter(config: DatabaseConfig): DatabaseAdapter {
  switch (config.client) {
    case 'pg':
    case 'mysql2':
      return new SqlAdapter({
        client: config.client,
        connection: config.connection,
        pool: config.pool,
      });
    case 'better-sqlite3':
      return new SqlAdapter({
        client: 'better-sqlite3',
        connection: config.connection,
        useNullAsDefault: config.useNullAsDefault,
      });
    case 'mongodb':
      return new MongoAdapter({ connection: config.connection, database: config.database });
    default: {
      const exhaustive: never = config;
      throw new AdapterError(`Unknown database client: ${JSON.stringify(exhaustive)}`);
    }
  }
}
