import { cosmiconfig } from 'cosmiconfig';
import { TypeScriptLoader } from 'cosmiconfig-typescript-loader';
import { z } from 'zod';

import { ConfigError } from './errors.js';
import { isFactory, type Factory } from './factory.js';

const SeedTaskSchema = z.object({
  factory: z.string().min(1),
  count: z.number().int().positive(),
  table: z.string().min(1).optional(),
  collection: z.string().min(1).optional(),
  trait: z.union([z.string(), z.array(z.string())]).optional(),
  overrides: z.record(z.unknown()).optional(),
  /** Insert in batches of this size. Defaults to 500. */
  batchSize: z.number().int().positive().optional(),
});

const DatabaseSchema = z.discriminatedUnion('client', [
  z.object({
    client: z.literal('pg'),
    connection: z.union([z.string(), z.record(z.unknown())]),
    pool: z
      .object({ min: z.number().int().nonnegative(), max: z.number().int().positive() })
      .optional(),
  }),
  z.object({
    client: z.literal('mysql2'),
    connection: z.union([z.string(), z.record(z.unknown())]),
    pool: z
      .object({ min: z.number().int().nonnegative(), max: z.number().int().positive() })
      .optional(),
  }),
  z.object({
    client: z.literal('better-sqlite3'),
    connection: z.object({ filename: z.string() }),
    useNullAsDefault: z.boolean().optional(),
  }),
  z.object({
    client: z.literal('mongodb'),
    connection: z.string(),
    database: z.string().min(1),
  }),
]);

const SnapshotSchema = z.object({
  dir: z.string().min(1),
  tables: z.array(z.string().min(1)).optional(),
  collections: z.array(z.string().min(1)).optional(),
  /** Order rows by this column when writing snapshots. Defaults to "id" when present. */
  orderBy: z.string().optional(),
});

const FactoryArraySchema = z.array(z.unknown()).refine((arr) => arr.every(isFactory), {
  message: 'factories[] must contain values created with defineFactory()',
});

/** Schema users see in their editor through the `defineConfig()` overload below. */
export const ConfigSchema = z.object({
  database: DatabaseSchema.optional(),
  factories: FactoryArraySchema.default([]),
  seeds: z.array(SeedTaskSchema).default([]),
  snapshot: SnapshotSchema.optional(),
  /** Default value for `--seed`. Useful when committing reproducible fixtures to the repo. */
  defaultSeed: z.number().int().optional(),
  /** Hook invoked before any destructive operation in non-test environments. */
  guard: z
    .function()
    .args(z.object({ command: z.string(), env: z.string().optional() }))
    .returns(z.union([z.boolean(), z.promise(z.boolean())]))
    .optional(),
});

export type Config = z.infer<typeof ConfigSchema> & { factories: Factory<unknown>[] };
export type SeedTask = z.infer<typeof SeedTaskSchema>;
export type DatabaseConfig = z.infer<typeof DatabaseSchema>;
export type SnapshotConfig = z.infer<typeof SnapshotSchema>;

const MODULE = 'qa-data';

/**
 * Identity helper that gives users type inference on the config object. The
 * returned value is exactly what was passed in: validation happens later, on
 * load, so importing this from a config file has no runtime cost.
 */
export function defineConfig(
  config: Config | (() => Config) | (() => Promise<Config>),
): typeof config {
  return config;
}

export interface LoadConfigOptions {
  /** Absolute or relative path. When omitted, cosmiconfig searches upwards from cwd. */
  path?: string;
  /** Directory to start the search from. Defaults to process.cwd(). */
  searchFrom?: string;
}

export async function loadConfig(options: LoadConfigOptions = {}): Promise<Config> {
  const explorer = cosmiconfig(MODULE, {
    searchPlaces: [
      `${MODULE}.config.ts`,
      `${MODULE}.config.mts`,
      `${MODULE}.config.cts`,
      `${MODULE}.config.js`,
      `${MODULE}.config.mjs`,
      `${MODULE}.config.cjs`,
      `${MODULE}.config.json`,
      `.${MODULE}rc`,
      `.${MODULE}rc.json`,
    ],
    loaders: {
      '.ts': TypeScriptLoader(),
      '.mts': TypeScriptLoader(),
      '.cts': TypeScriptLoader(),
    },
  });

  const result = options.path
    ? await explorer.load(options.path)
    : await explorer.search(options.searchFrom ?? process.cwd());

  if (!result || result.isEmpty) {
    throw new ConfigError(
      `No qa-data config found. Create a qa-data.config.ts next to your package.json.`,
    );
  }

  let raw = result.config as unknown;
  if (typeof raw === 'function') raw = (raw as () => unknown)();
  if (raw instanceof Promise) raw = await raw;
  if (raw && typeof raw === 'object' && 'default' in raw && Object.keys(raw).length === 1) {
    raw = (raw as { default: unknown }).default;
  }

  const parsed = ConfigSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ConfigError(`Invalid config at ${result.filepath}`, { issues: parsed.error.issues });
  }

  return parsed.data as Config;
}
