import { Command } from 'commander';

import { Snapshotter } from '../core/snapshotter.js';
import { formatNumber } from '../ui/format.js';
import { createLogger } from '../ui/logger.js';
import { createSpinner } from '../ui/progress.js';
import { buildContext } from '../utils/context.js';

export function makeSnapshotCommand(): Command {
  return new Command('snapshot')
    .description('Serialise the current state of selected tables/collections to a directory.')
    .requiredOption('-n, --name <name>', 'snapshot identifier (used as a folder name)')
    .option('-c, --config <file>', 'path to qa-data.config.{ts,js}')
    .option('-d, --dir <dir>', 'snapshot root directory (overrides config.snapshot.dir)')
    .option('--target <target...>', 'override the list of tables/collections')
    .option('--order-by <column>', 'column used to sort rows (defaults to "id")')
    .option('--quiet', 'suppress non-error output')
    .action(async (opts: SnapshotOptions) => {
      const logger = createLogger({ level: opts.quiet ? 'error' : 'info' });
      const ctx = await buildContext({ path: opts.config, requireConfig: true, withAdapter: true });
      const spinner = createSpinner(`Saving snapshot "${opts.name}"`, { silent: opts.quiet });
      spinner.start();
      try {
        const snapshotter = new Snapshotter(ctx.adapter!, ctx.config?.snapshot);
        const manifest = await snapshotter.save(opts.name, {
          dir: opts.dir,
          targets: opts.target,
          orderBy: opts.orderBy,
        });
        const total = manifest.targets.reduce((sum, t) => sum + t.rowCount, 0);
        spinner.succeed(
          `Snapshot "${opts.name}" captured ${formatNumber(total)} row(s) across ${manifest.targets.length} target(s).`,
        );
        for (const target of manifest.targets) {
          logger.info(`  ${target.name}: ${formatNumber(target.rowCount)} row(s)`);
        }
      } finally {
        await ctx.adapter!.disconnect();
      }
    });
}

interface SnapshotOptions {
  name: string;
  config?: string;
  dir?: string;
  target?: string[];
  orderBy?: string;
  quiet?: boolean;
}
