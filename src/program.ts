import { Command } from 'commander';

import { makeCleanCommand } from './commands/clean.js';
import { makeGenerateCommand } from './commands/generate.js';
import { makeInitCommand } from './commands/init.js';
import { makeInitFactoryCommand } from './commands/init-factory.js';
import { makeListCommand } from './commands/list.js';
import { makeRestoreCommand } from './commands/restore.js';
import { makeSeedCommand } from './commands/seed.js';
import { makeSnapshotCommand } from './commands/snapshot.js';

export const CLI_VERSION = '0.1.0';

export function createProgram(): Command {
  return new Command()
    .name('qa-data')
    .description('Typed factories, multi-database seeding and snapshots for test data.')
    .version(CLI_VERSION, '-v, --version', 'show version')
    .showHelpAfterError('(run with --help to see options)')
    .showSuggestionAfterError(true)
    .addCommand(makeGenerateCommand())
    .addCommand(makeSeedCommand())
    .addCommand(makeCleanCommand())
    .addCommand(makeSnapshotCommand())
    .addCommand(makeRestoreCommand())
    .addCommand(makeListCommand())
    .addCommand(makeInitCommand())
    .addCommand(makeInitFactoryCommand());
}
