import { writeFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';

import { confirm, select } from '@inquirer/prompts';
import chalk from 'chalk';
import { Command } from 'commander';

const TEMPLATES = {
  postgres: `import { defineConfig } from 'qa-data';
import { userFactory, productFactory, orderFactory } from 'qa-data/factories';

export default defineConfig({
  database: {
    client: 'pg',
    connection: process.env.DATABASE_URL ?? 'postgres://qa:qa@localhost:5432/qa_test',
  },
  factories: [userFactory, productFactory, orderFactory],
  seeds: [
    { factory: 'user', count: 100, table: 'users' },
    { factory: 'user', count: 5, table: 'users', trait: 'admin' },
    { factory: 'product', count: 500, table: 'products' },
    { factory: 'order', count: 250, table: 'orders' },
  ],
  snapshot: {
    dir: './snapshots',
    tables: ['users', 'products', 'orders'],
  },
});
`,
  mysql: `import { defineConfig } from 'qa-data';
import { userFactory, productFactory } from 'qa-data/factories';

export default defineConfig({
  database: {
    client: 'mysql2',
    connection: process.env.DATABASE_URL ?? 'mysql://qa:qa@localhost:3306/qa_test',
  },
  factories: [userFactory, productFactory],
  seeds: [
    { factory: 'user', count: 100, table: 'users' },
    { factory: 'product', count: 500, table: 'products' },
  ],
});
`,
  sqlite: `import { defineConfig } from 'qa-data';
import { userFactory } from 'qa-data/factories';

export default defineConfig({
  database: {
    client: 'better-sqlite3',
    connection: { filename: './qa-data.sqlite' },
  },
  factories: [userFactory],
  seeds: [{ factory: 'user', count: 100, table: 'users' }],
});
`,
  mongodb: `import { defineConfig } from 'qa-data';
import { userFactory } from 'qa-data/factories';

export default defineConfig({
  database: {
    client: 'mongodb',
    connection: process.env.MONGO_URL ?? 'mongodb://localhost:27017',
    database: 'qa_test',
  },
  factories: [userFactory],
  seeds: [{ factory: 'user', count: 100, collection: 'users' }],
});
`,
} as const;

export function makeInitCommand(): Command {
  return new Command('init')
    .description('Create a qa-data.config.ts in the current directory.')
    .option('-d, --database <db>', 'target database (postgres, mysql, sqlite, mongodb)')
    .option('-f, --force', 'overwrite an existing config file', false)
    .action(async (opts: InitOptions) => {
      const file = resolve(process.cwd(), 'qa-data.config.ts');
      const exists = await access(file).then(
        () => true,
        () => false,
      );
      if (exists && !opts.force) {
        const proceed = await confirm({
          message: `${file} already exists. Overwrite?`,
          default: false,
        });
        if (!proceed) {
          process.stdout.write('Aborted.\n');
          return;
        }
      }

      const choice =
        opts.database ??
        (await select({
          message: 'Which database will you use?',
          choices: [
            { value: 'postgres', name: 'PostgreSQL' },
            { value: 'mysql', name: 'MySQL' },
            { value: 'sqlite', name: 'SQLite' },
            { value: 'mongodb', name: 'MongoDB' },
          ],
        }));

      const template = TEMPLATES[choice as keyof typeof TEMPLATES];
      if (!template) {
        process.stderr.write(
          `Unknown database "${choice}". Use postgres, mysql, sqlite or mongodb.\n`,
        );
        process.exitCode = 64;
        return;
      }

      await writeFile(file, template, 'utf8');
      process.stdout.write(`${chalk.green('Created')} qa-data.config.ts\n`);
      process.stdout.write(`Next: ${chalk.cyan('npx qa-data list')} to see available factories.\n`);
    });
}

interface InitOptions {
  database?: string;
  force?: boolean;
}
