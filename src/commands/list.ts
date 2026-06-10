import chalk from 'chalk';
import { Command } from 'commander';

import { buildContext } from '../utils/context.js';

export function makeListCommand(): Command {
  return new Command('list')
    .description('Show every registered factory with its traits.')
    .option('-c, --config <file>', 'path to qa-data.config.{ts,js}')
    .option('--json', 'print machine-readable output', false)
    .action(async (opts: ListOptions) => {
      const ctx = await buildContext({ path: opts.config, requireConfig: false });
      const factories = ctx.registry.list().map((name) => {
        const f = ctx.registry.get(name);
        return { name: f.name, traits: [...f.traitNames] };
      });

      if (opts.json) {
        process.stdout.write(`${JSON.stringify(factories, null, 2)}\n`);
        return;
      }

      if (factories.length === 0) {
        process.stdout.write('No factories registered.\n');
        return;
      }

      process.stdout.write(`${chalk.bold(`Factories (${factories.length})`)}\n`);
      for (const f of factories) {
        const traits =
          f.traits.length > 0
            ? chalk.dim(`  traits: ${f.traits.join(', ')}`)
            : chalk.dim('  no traits');
        process.stdout.write(`  ${chalk.cyan(f.name)}\n${traits}\n`);
      }
    });
}

interface ListOptions {
  config?: string;
  json?: boolean;
}
