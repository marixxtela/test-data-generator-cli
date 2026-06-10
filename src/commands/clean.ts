import { confirm } from '@inquirer/prompts';
import { Command } from 'commander';

import { ConfigError } from '../core/errors.js';
import { formatNumber } from '../ui/format.js';
import { createLogger } from '../ui/logger.js';
import { createSpinner } from '../ui/progress.js';
import { buildContext } from '../utils/context.js';
import { assertSafeEnv } from '../utils/env-guard.js';

export function makeCleanCommand(): Command {
  return new Command('clean')
    .description('Truncate the tables/collections that seed populates. Schema is preserved.')
    .option('-c, --config <file>', 'path to qa-data.config.{ts,js}')
    .option('-e, --env <env>', 'environment label (used by the production guard)')
    .option('--target <target...>', 'override the table/collection list to clean')
    .option('--restart-identity', 'reset SQL auto-increment counters', false)
    .option('--cascade', 'cascade truncation to dependent tables (Postgres)', false)
    .option('--yes', 'skip the confirmation prompt', false)
    .option('--i-know-what-i-am-doing', 'bypass the production environment guard')
    .option('--quiet', 'suppress non-error output')
    .action(async (opts: CleanOptions) => {
      const logger = createLogger({ level: opts.quiet ? 'error' : 'info' });
      assertSafeEnv({ command: 'clean', env: opts.env, confirmed: opts.iKnowWhatIAmDoing });

      const ctx = await buildContext({ path: opts.config, requireConfig: true, withAdapter: true });
      const config = ctx.config!;
      const adapter = ctx.adapter!;

      const fromConfig = config.seeds
        ?.map((t) => (adapter.kind === 'sql' ? t.table : t.collection))
        .filter((v): v is string => Boolean(v));
      const fromSnapshot =
        adapter.kind === 'sql' ? config.snapshot?.tables : config.snapshot?.collections;

      const targets = opts.target ?? unique([...(fromConfig ?? []), ...(fromSnapshot ?? [])]);
      if (targets.length === 0) {
        throw new ConfigError(
          'No targets to clean. Declare them in config.seeds[].table or pass --target.',
        );
      }

      if (!opts.yes) {
        const proceed = await confirm({
          message: `This will truncate ${targets.length} target(s) on ${adapter.client}. Continue?`,
          default: false,
        });
        if (!proceed) {
          logger.warn('Aborted.');
          await adapter.disconnect();
          return;
        }
      }

      const spinner = createSpinner('Cleaning', { silent: opts.quiet });
      try {
        let cleaned = 0;
        for (const target of targets) {
          spinner.start(`Truncating ${target}`);
          await adapter.truncate(target, {
            restartIdentity: opts.restartIdentity,
            cascade: opts.cascade,
          });
          spinner.succeed(`Truncated ${target}`);
          cleaned += 1;
        }
        logger.success(`Cleaned ${formatNumber(cleaned)} target(s).`);
      } finally {
        await adapter.disconnect();
      }
    });
}

interface CleanOptions {
  config?: string;
  env?: string;
  target?: string[];
  restartIdentity?: boolean;
  cascade?: boolean;
  yes?: boolean;
  iKnowWhatIAmDoing?: boolean;
  quiet?: boolean;
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}
