import type { DatabaseAdapter } from '../adapters/BaseAdapter.js';

import type { SeedTask } from './config.js';
import { ConfigError } from './errors.js';
import type { FactoryRegistry } from './registry.js';

export interface SeederHooks {
  onTaskStart?(task: SeedTask, index: number, total: number): void;
  onTaskComplete?(task: SeedTask, inserted: number): void;
  onProgress?(task: SeedTask, written: number): void;
}

export interface SeedResult {
  task: SeedTask;
  inserted: number;
  durationMs: number;
}

export class Seeder {
  constructor(
    private readonly registry: FactoryRegistry,
    private readonly adapter: DatabaseAdapter,
    private readonly hooks: SeederHooks = {},
  ) {}

  async run(tasks: ReadonlyArray<SeedTask>): Promise<SeedResult[]> {
    const results: SeedResult[] = [];
    for (let i = 0; i < tasks.length; i += 1) {
      const task = tasks[i]!;
      this.hooks.onTaskStart?.(task, i, tasks.length);
      const start = performance.now();
      const inserted = await this.runOne(task);
      const durationMs = Math.round(performance.now() - start);
      this.hooks.onTaskComplete?.(task, inserted);
      results.push({ task, inserted, durationMs });
    }
    return results;
  }

  private async runOne(task: SeedTask): Promise<number> {
    const target = resolveTarget(task, this.adapter.kind);
    const traits = normaliseTraits(task.trait);

    let factory = this.registry.get(task.factory);
    if (traits.length > 0) factory = factory.with(...traits);

    const rows = factory.buildList(
      task.count,
      task.overrides as Record<string, unknown> | undefined,
    );
    return this.adapter.insertMany(target, rows as Record<string, unknown>[], {
      batchSize: task.batchSize,
    });
  }
}

function resolveTarget(task: SeedTask, kind: 'sql' | 'mongo'): string {
  if (kind === 'sql') {
    if (!task.table) {
      throw new ConfigError(
        `seed task for "${task.factory}" is missing "table" (required for SQL adapters)`,
      );
    }
    return task.table;
  }
  if (!task.collection) {
    throw new ConfigError(
      `seed task for "${task.factory}" is missing "collection" (required for the MongoDB adapter)`,
    );
  }
  return task.collection;
}

function normaliseTraits(input: SeedTask['trait']): string[] {
  if (input === undefined) return [];
  return Array.isArray(input) ? input : [input];
}
