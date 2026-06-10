import { createAdapter } from '../adapters/index.js';
import type { DatabaseAdapter } from '../adapters/BaseAdapter.js';
import { loadConfig, type Config, type LoadConfigOptions } from '../core/config.js';
import type { Factory } from '../core/factory.js';
import { FactoryRegistry } from '../core/registry.js';
import { builtInFactories } from '../factories/index.js';

export interface CommandContext {
  config: Config | undefined;
  registry: FactoryRegistry;
  adapter?: DatabaseAdapter;
}

export interface BuildContextOptions extends LoadConfigOptions {
  /** Set to `false` to skip loading the user config (e.g. for `generate` without --output). */
  requireConfig?: boolean;
  /** Set to `true` to instantiate the database adapter from the config. */
  withAdapter?: boolean;
}

/**
 * Boot a single command's runtime: load config (if any), assemble the
 * registry from built-ins plus user-defined factories, and lazily open the
 * database connection. Callers are responsible for `await ctx.adapter?.disconnect()`.
 */
export async function buildContext(options: BuildContextOptions = {}): Promise<CommandContext> {
  let config: Config | undefined;
  try {
    config = await loadConfig(options);
  } catch (error) {
    if (options.requireConfig) throw error;
  }

  const factories: Factory<unknown>[] = [...builtInFactories];
  for (const userFactory of config?.factories ?? []) {
    if (!factories.some((f) => f.name === userFactory.name)) {
      factories.push(userFactory);
    }
  }
  const registry = FactoryRegistry.fromArray(factories);

  let adapter: DatabaseAdapter | undefined;
  if (options.withAdapter) {
    if (!config?.database) {
      throw new Error('Database configuration is required for this command.');
    }
    adapter = createAdapter(config.database);
    await adapter.connect();
  }

  return { config, registry, adapter };
}
