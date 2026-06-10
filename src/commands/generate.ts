import { Command, Option } from 'commander';

import { buildContext } from '../utils/context.js';
import { detectFormat, serialise, writeRows, type OutputFormat } from '../utils/output.js';
import { createLogger } from '../ui/logger.js';
import { createSpinner } from '../ui/progress.js';
import { formatNumber } from '../ui/format.js';

export function makeGenerateCommand(): Command {
  return new Command('generate')
    .description('Build N records from a factory and print or write them to a file.')
    .argument('<factory>', 'factory name (run "qa-data list" to see what is registered)')
    .option('-c, --count <n>', 'number of records to build', '10')
    .option('-o, --output <file>', 'write to file instead of stdout (.json, .ndjson, .csv)')
    .option('-t, --trait <trait...>', 'apply one or more traits, in order')
    .option('--seed <seed>', 'reseed Faker for deterministic output')
    .addOption(
      new Option('--format <format>', 'output format')
        .choices(['json', 'ndjson', 'csv'])
        .default(undefined),
    )
    .option('--quiet', 'suppress non-error output')
    .action(async (factoryName: string, opts: GenerateOptions) => {
      const logger = createLogger({ level: opts.quiet ? 'error' : 'info' });
      const count = parseCount(opts.count);
      if (count === undefined) {
        logger.error(`--count must be a non-negative integer, received "${opts.count}"`);
        process.exitCode = 64;
        return;
      }

      const ctx = await buildContext({ requireConfig: false });
      const factory = ctx.registry.get(factoryName);
      if (opts.seed !== undefined) factory.seed(Number(opts.seed));

      const traits = opts.trait ?? [];
      const built = traits.length > 0 ? factory.with(...traits) : factory;

      const spinner = createSpinner(`Building ${formatNumber(count)} ${factoryName} record(s)`, {
        silent: opts.quiet || Boolean(opts.output) === false,
      });
      if (opts.output) spinner.start();

      const rows = built.buildList(count) as Record<string, unknown>[];
      const format: OutputFormat = detectFormat(opts.output, opts.format);

      if (opts.output) {
        await writeRows(rows, opts.output, format);
        spinner.succeed(`Wrote ${formatNumber(rows.length)} records to ${opts.output} (${format})`);
      } else {
        process.stdout.write(`${serialise(rows, format)}\n`);
      }
    });
}

interface GenerateOptions {
  count: string;
  output?: string;
  trait?: string[];
  seed?: string;
  format?: OutputFormat;
  quiet?: boolean;
}

function parseCount(input: string): number | undefined {
  const n = Number(input);
  if (!Number.isInteger(n) || n < 0) return undefined;
  return n;
}
