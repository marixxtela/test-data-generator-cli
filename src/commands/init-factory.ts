import { writeFile, access, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { checkbox, confirm, input } from '@inquirer/prompts';
import chalk from 'chalk';
import { Command } from 'commander';

const FIELD_TYPES = {
  uuid: { zod: 'z.string().uuid()', faker: 'faker.string.uuid()' },
  email: { zod: 'z.string().email()', faker: 'faker.internet.email().toLowerCase()' },
  name: { zod: 'z.string().min(1)', faker: 'faker.person.fullName()' },
  string: { zod: 'z.string().min(1)', faker: 'faker.lorem.words(3)' },
  integer: { zod: 'z.number().int()', faker: 'faker.number.int({ min: 0, max: 1000 })' },
  boolean: { zod: 'z.boolean()', faker: 'faker.datatype.boolean()' },
  date: { zod: 'z.string().datetime()', faker: 'faker.date.past().toISOString()' },
  money: {
    zod: 'z.number().int().nonnegative()',
    faker: 'faker.number.int({ min: 0, max: 100000 })',
  },
} as const;

export function makeInitFactoryCommand(): Command {
  return new Command('init-factory')
    .description('Scaffold a new factory file via an interactive prompt.')
    .argument('<name>', 'factory name (lowercase, will produce <name>.factory.ts)')
    .option('-o, --output <dir>', 'output directory', './src/factories')
    .option('-f, --force', 'overwrite an existing file', false)
    .action(async (rawName: string, opts: InitFactoryOptions) => {
      const name = rawName.trim().toLowerCase();
      if (!/^[a-z][a-z0-9-]*$/.test(name)) {
        process.stderr.write(
          `Invalid factory name "${rawName}". Use lowercase letters, digits and hyphens.\n`,
        );
        process.exitCode = 64;
        return;
      }

      const file = resolve(opts.output ?? './src/factories', `${name}.factory.ts`);
      const exists = await access(file).then(
        () => true,
        () => false,
      );
      if (exists && !opts.force) {
        const proceed = await confirm({
          message: `${file} exists. Overwrite?`,
          default: false,
        });
        if (!proceed) {
          process.stdout.write('Aborted.\n');
          return;
        }
      }

      const fields = await checkbox({
        message: 'Pick the fields this factory will produce:',
        choices: Object.keys(FIELD_TYPES).map((key) => ({
          name: key,
          value: key as keyof typeof FIELD_TYPES,
          checked: key === 'uuid',
        })),
        required: true,
      });

      const traitNamesRaw = await input({
        message: 'Trait names (comma separated, leave blank for none):',
        default: '',
      });
      const traitNames = traitNamesRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const code = render(name, fields, traitNames);

      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, code, 'utf8');

      process.stdout.write(`${chalk.green('Created')} ${file}\n`);
      process.stdout.write(
        `Register it in qa-data.config.ts: ${chalk.cyan(`factories: [..., ${name}Factory]`)}\n`,
      );
    });
}

interface InitFactoryOptions {
  output?: string;
  force?: boolean;
}

function render(name: string, fields: Array<keyof typeof FIELD_TYPES>, traits: string[]): string {
  const Pascal = name.charAt(0).toUpperCase() + name.slice(1);
  const schemaLines = fields.map((f) => `  ${f}: ${FIELD_TYPES[f].zod},`).join('\n');
  const buildLines = fields.map((f) => `    ${f}: ${FIELD_TYPES[f].faker},`).join('\n');
  const traitBlock =
    traits.length === 0
      ? ''
      : `  traits: {\n${traits.map((t) => `    ${t}: (entity) => entity,`).join('\n')}\n  },\n`;

  return `import { z } from 'zod';

import { defineFactory } from 'qa-data';

export const ${Pascal}Schema = z.object({
${schemaLines}
});

export type ${Pascal} = z.infer<typeof ${Pascal}Schema>;

export const ${name}Factory = defineFactory({
  name: '${name}',
  schema: ${Pascal}Schema,
  build: (overrides, { faker }) => ({
${buildLines}
    ...overrides,
  }),
${traitBlock}});
`;
}
