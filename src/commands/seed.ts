import { Command } from 'commander';

import { ConfigError } from '../core/errors.js';
import { Seeder } from '../core/seeder.js';
import { formatDuration, formatNumber } from '../ui/format.js';
import { createLogger } from '../ui/logger.js';
import { createSpinner } from '../ui/progress.js';
import { buildContext } from '../utils/context.js';
import { assertSafeEnv } from '../utils/env-guard.js';

export function makeSeedCommand(): Command {
  return new Command('seed')
    .description('Run the seed tasks declared in qa-data.config to populate a database.')
    .option('-c, --config <file>', 'path to qa-data.config.{ts,js}')
    .option('-e, --env <env>', 'environment label (used by the production guard)')
    .option('--only <factory...>', 'run only seed tasks for these factory names')
    .option('--seed <seed>', 'reseed Faker for deterministic data')
    .option('--i-know-what-i-am-doing', 'bypass the production environment guard')
    .option('--quiet', 'suppress non-error output')
    .action(async (opts: SeedOptions) => {
      const logger = createLogger({ level: opts.quiet ? 'error' : 'info' });
      assertSafeEnv({ command: 'seed', env: opts.env, confirmed: opts.iKnowWhatIAmDoing });

      const ctx = await buildContext({
        path: opts.config,
        requireConfig: true,
        withAdapter: true,
      });
      const config = ctx.config!;
      const adapter = ctx.adapter!;

      if (!config.seeds || config.seeds.length === 0) {
        throw new ConfigError('No seed tasks are defined in the config.');
      }

      const tasks = opts.only
        ? config.seeds.filter((t) => opts.only!.includes(t.factory))
        : config.seeds;

      if (tasks.length === 0) {
        logger.warn(`No seed tasks match --only ${opts.only?.join(',')}.`);
        await adapter.disconnect();
        return;
      }

      if (opts.seed !== undefined) {
        const seedValue = Number(opts.seed);
        for (const factory of ctx.registry.values()) factory.seed(seedValue);
        logger.info(`Reseeded Faker with ${seedValue}`);
      }

      const spinner = createSpinner('Seeding', { silent: opts.quiet });
      const seeder = new Seeder(ctx.registry, adapter, {
        onTaskStart: (task, index, total) => {
          spinner.start(
            `[${index + 1}/${total}] ${task.factory} -> ${task.table ?? task.collection}`,
          );
        },
        onTaskComplete: (task, inserted) => {
          spinner.succeed(
            `${task.factory} -> ${task.table ?? task.collection} (${formatNumber(inserted)} rows)`,
          );
        },
      });

      const start = performance.now();
      try {
        const results = await seeder.run(tasks);
        const total = results.reduce((sum, r) => sum + r.inserted, 0);
        logger.success(
          `Seeded ${formatNumber(total)} record(s) across ${tasks.length} task(s) in ${formatDuration(performance.now() - start)}`,
        );
      } finally {
        await adapter.disconnect();
      }
    });
}

interface SeedOptions {
  config?: string;
  env?: string;
  only?: string[];
  seed?: string;
  iKnowWhatIAmDoing?: boolean;
  quiet?: boolean;
}
