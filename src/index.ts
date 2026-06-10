export {
  defineFactory,
  isFactory,
  type BuildContext,
  type Factory,
  type FactoryDefinition,
  type Trait,
} from './core/factory.js';

export { FactoryRegistry } from './core/registry.js';

export {
  defineConfig,
  loadConfig,
  ConfigSchema,
  type Config,
  type DatabaseConfig,
  type SeedTask,
  type SnapshotConfig,
} from './core/config.js';

export {
  AdapterError,
  ConfigError,
  FactoryNotFoundError,
  GuardError,
  QaDataError,
  SchemaValidationError,
  SnapshotError,
  TraitNotFoundError,
} from './core/errors.js';

export { Seeder, type SeederHooks, type SeedResult } from './core/seeder.js';
export { Snapshotter, type SnapshotManifest, type SnapshotOptions } from './core/snapshotter.js';

export { createAdapter, SqlAdapter, MongoAdapter, BaseAdapter } from './adapters/index.js';
export type {
  DatabaseAdapter,
  FetchOptions,
  InsertOptions,
  TruncateOptions,
} from './adapters/BaseAdapter.js';

export { createProgram, CLI_VERSION } from './program.js';
