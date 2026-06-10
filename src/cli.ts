#!/usr/bin/env node
import { QaDataError } from './core/errors.js';
import { createProgram } from './program.js';
import { formatError } from './ui/format.js';

function run(argv: string[]): Promise<void> {
  return createProgram()
    .parseAsync(argv)
    .then(() => undefined);
}

run(process.argv).catch((error: unknown) => {
  process.stderr.write(`${formatError(error)}\n`);
  process.exitCode = error instanceof QaDataError ? error.exitCode : 1;
});
