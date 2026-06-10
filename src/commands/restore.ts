import { confirm } from '@inquirer/prompts';
import { Command } from 'commander';

import { Snapshotter } from '../core/snapshotter.js';
import { createLogger } from '../ui/logger.js';
import { createSpinner } from '../ui/progress.js';
import { buildContext } from '../utils/context.js';
import { assertSafeEnv } from '../utils/env-guard.js';

export function makeRestoreCommand(): Command {
  return new Command('restore')
    .description('Restore a snapshot previously written by the snapshot command.')
    .requiredOption('-n, --name <name>', 'snapshot identifier to restore')
    .option('-c, --config <file>', 'path to qa-data.config.{ts,js}')
    .option('-d, --dir <dir>', 'snapshot root directory (overrides config.snapshot.dir)')
    .option('-e, --env <env>', 'environment label (used by the production guard)')
    .option('--yes', 'skip the confirmation prompt', false)
    .option('--i-know-what-i-am-doing', 'bypass the production environment guard')
    .option('--quiet', 'suppress non-error output')
    .action(async (opts: RestoreOptions) => {
      const logger = createLogger({ level: opts.quiet ? 'error' : 'info' });
      assertSafeEnv({ command: 'restore', env: opts.env, confirmed: opts.iKnowWhatIAmDoing });

      const ctx = await buildContext({ path: opts.config, requireConfig: true, withAdapter: true });
      const adapter = ctx.adapter!;

      if (!opts.yes) {
        const proceed = await confirm({
          message: `Restore "${opts.name}" into ${adapter.client}? Affected targets will be truncated first.`,
          default: false,
        });
        if (!proceed) {
          logger.warn('Aborted.');
          await adapter.disconnect();
          return;
        }
      }

      const spinner = createSpinner(`Restoring snapshot "${opts.name}"`, { silent: opts.quiet });
      spinner.start();
      try {
        const snapshotter = new Snapshotter(adapter, ctx.config?.snapshot);
        const manifest = await snapshotter.load(opts.name, { dir: opts.dir });
        spinner.succeed(
          `Restored ${manifest.targets.length} target(s) from snapshot "${opts.name}" taken at ${manifest.createdAt}.`,
        );
      } finally {
        await adapter.disconnect();
      }
    });
}

interface RestoreOptions {
  name: string;
  config?: string;
  dir?: string;
  env?: string;
  yes?: boolean;
  iKnowWhatIAmDoing?: boolean;
  quiet?: boolean;
}
