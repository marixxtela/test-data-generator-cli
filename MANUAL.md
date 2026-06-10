# Projeto 07 — Test Data Management CLI

> Ferramenta CLI publicada no **npm** pra geração, semeadura e limpeza de dados de teste. Factory pattern, Faker, plugins customizáveis, integração com Postgres/MySQL/Mongo.

Esse é o projeto **mais curto e o mais alto ROI**: vira **pacote npm público**. Aparece no perfil dela. Tem downloads. Tem versões. Tem CHANGELOG. Isso por si só já levanta o portfólio.

---

## 1. Por que esse projeto

- **Publicação no npm** = visibilidade orgânica (badge de downloads)
- **CLI** = mostra que ela cria **ferramentas**, não só consome
- **Open source maintainer** = sinal forte
- **Reaproveitável** nos outros projetos do portfólio (referenciar nele os outros)

## 2. O que a CLI faz

```bash
# Gera 100 usuários fake e salva em JSON
$ qa-data generate user --count 100 --output users.json

# Seeda banco com dados
$ qa-data seed --config qa-data.config.ts --env staging

# Limpa dados de teste (preserva schema)
$ qa-data clean --confirm

# Snapshot do estado atual
$ qa-data snapshot --name before-migration

# Restaura snapshot
$ qa-data restore --name before-migration

# Lista factories disponíveis
$ qa-data list

# Cria factory custom interativamente
$ qa-data init-factory order
```

## 3. Stack

| Ferramenta | Função |
|-----------|--------|
| **TypeScript + tsup** | Build dual ESM/CJS |
| **Commander.js** | CLI parser |
| **@inquirer/prompts** | UI interativa |
| **@faker-js/faker** | Geração de dados realistas |
| **Zod** | Validação de config |
| **chalk** + **ora** | UX bonita |
| **knex** ou **drizzle** | Multi-banco (Postgres, MySQL, SQLite) |
| **vitest** | Testes |
| **changesets** | Versionamento + changelog |
| **semantic-release** | Publish automático no npm |

## 4. Estrutura

```
qa-data-cli/
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── release.yml             # publica no npm
├── .changeset/                     # versionamento
├── docs/
│   ├── getting-started.md
│   ├── factories.md
│   ├── plugins.md
│   ├── recipes/                    # exemplos práticos
│   │   ├── seed-e2e.md
│   │   ├── multi-tenant.md
│   │   └── snapshot-strategy.md
│   └── adr/
│       ├── 001-knex-vs-drizzle.md
│       └── 002-cli-framework-choice.md
├── src/
│   ├── cli.ts                      # Entry point
│   ├── commands/
│   │   ├── generate.ts
│   │   ├── seed.ts
│   │   ├── clean.ts
│   │   ├── snapshot.ts
│   │   ├── restore.ts
│   │   ├── list.ts
│   │   └── init-factory.ts
│   ├── core/
│   │   ├── factory.ts              # Tipo Factory<T>
│   │   ├── registry.ts             # Registro de factories
│   │   ├── seeder.ts
│   │   ├── snapshotter.ts
│   │   └── config.ts               # Carregamento de qa-data.config.ts
│   ├── adapters/
│   │   ├── postgres.ts
│   │   ├── mysql.ts
│   │   ├── sqlite.ts
│   │   ├── mongodb.ts
│   │   └── BaseAdapter.ts
│   ├── factories/                  # built-in factories
│   │   ├── user.factory.ts
│   │   ├── address.factory.ts
│   │   ├── product.factory.ts
│   │   └── order.factory.ts
│   ├── ui/
│   │   ├── logger.ts
│   │   └── progress.ts
│   └── utils/
├── examples/
│   ├── basic/
│   ├── with-postgres/
│   └── multi-tenant/
├── tests/
│   ├── unit/
│   ├── integration/                # roda contra Postgres em Docker
│   └── e2e/                        # CLI completa
├── tsup.config.ts
├── vitest.config.ts
├── tsconfig.json
├── package.json
├── CHANGELOG.md
├── README.md
└── LICENSE
```

## 5. `package.json` essencial

```json
{
  "name": "qa-data",
  "version": "0.1.0",
  "description": "CLI poderosa pra geração e gerenciamento de dados de teste",
  "type": "module",
  "bin": { "qa-data": "./dist/cli.js" },
  "exports": {
    ".": { "import": "./dist/index.js", "require": "./dist/index.cjs", "types": "./dist/index.d.ts" }
  },
  "files": ["dist", "README.md", "LICENSE"],
  "keywords": ["qa", "testing", "fixtures", "faker", "factory", "seed", "cli", "test-data"],
  "license": "MIT",
  "repository": { "type": "git", "url": "..." },
  "engines": { "node": ">=18" },
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "test": "vitest run",
    "lint": "eslint .",
    "release": "changeset publish"
  },
  "dependencies": {
    "@faker-js/faker": "^9.0.0",
    "@inquirer/prompts": "^7.0.0",
    "chalk": "^5.3.0",
    "commander": "^12.0.0",
    "knex": "^3.1.0",
    "ora": "^8.0.0",
    "zod": "^3.23.0"
  }
}
```

## 6. Factory API (DX importa)

```typescript
// src/core/factory.ts
import { z } from 'zod';

export interface FactoryDefinition<T> {
  name: string;
  schema: z.ZodType<T>;
  build: (overrides?: Partial<T>, ctx?: BuildContext) => T;
  traits?: Record<string, (input: T) => T>;
}

export interface BuildContext {
  sequence: number;
  faker: typeof import('@faker-js/faker').faker;
}

export function defineFactory<T>(def: FactoryDefinition<T>) {
  let sequence = 0;
  return {
    name: def.name,
    schema: def.schema,
    build: (overrides?: Partial<T>): T => {
      const result = def.build(overrides, { sequence: ++sequence, faker });
      return def.schema.parse(result);
    },
    buildList: (count: number, overrides?: Partial<T>): T[] =>
      Array.from({ length: count }, () => def.build(overrides, { sequence: ++sequence, faker })),
    with: (trait: string) => {
      const tr = def.traits?.[trait];
      if (!tr) throw new Error(`Trait "${trait}" inexistente em ${def.name}`);
      return {
        build: (overrides?: Partial<T>) => def.schema.parse(tr(def.build(overrides, { sequence: ++sequence, faker }))),
      };
    },
  };
}
```

## 7. Factory exemplo

```typescript
// src/factories/user.factory.ts
import { z } from 'zod';
import { defineFactory } from '../core/factory';

const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string(),
  role: z.enum(['admin', 'user', 'guest']),
  age: z.number().int().min(13).max(120),
  active: z.boolean(),
  createdAt: z.string().datetime(),
});

export const userFactory = defineFactory({
  name: 'user',
  schema: UserSchema,
  build: (overrides, { faker }) => ({
    id: faker.string.uuid(),
    email: faker.internet.email(),
    name: faker.person.fullName(),
    role: 'user' as const,
    age: faker.number.int({ min: 18, max: 80 }),
    active: true,
    createdAt: new Date().toISOString(),
    ...overrides,
  }),
  traits: {
    admin:    (u) => ({ ...u, role: 'admin' }),
    inactive: (u) => ({ ...u, active: false }),
    minor:    (u) => ({ ...u, age: 13 }),
  },
});
```

```typescript
// Uso programático:
import { userFactory } from 'qa-data/factories';
const admin = userFactory.with('admin').build({ email: 'mari@example.com' });
const users = userFactory.buildList(50);
```

## 8. Comando `generate`

```typescript
// src/commands/generate.ts
import { Command } from 'commander';
import { writeFileSync } from 'node:fs';
import chalk from 'chalk';
import ora from 'ora';
import { registry } from '../core/registry';

export const generate = new Command('generate')
  .description('Gera N instâncias de uma factory e exporta')
  .argument('<factory>', 'nome da factory')
  .option('-c, --count <n>', 'quantidade', '10')
  .option('-o, --output <file>', 'arquivo de saída (.json ou .csv)')
  .option('-t, --trait <trait>', 'aplicar trait (admin, inactive, ...)')
  .option('--seed <seed>', 'seed pra reprodutibilidade')
  .action(async (factoryName, opts) => {
    const factory = registry.get(factoryName);
    if (!factory) {
      console.error(chalk.red(`Factory "${factoryName}" não existe`));
      console.error(chalk.dim(`Disponíveis: ${registry.list().join(', ')}`));
      process.exit(1);
    }

    const spinner = ora(`Gerando ${opts.count} ${factoryName}(s)...`).start();
    const data = opts.trait
      ? Array.from({ length: +opts.count }, () => factory.with(opts.trait).build())
      : factory.buildList(+opts.count);

    if (opts.output) {
      writeFileSync(opts.output, JSON.stringify(data, null, 2));
      spinner.succeed(`Salvou ${data.length} registros em ${chalk.cyan(opts.output)}`);
    } else {
      spinner.succeed(`Gerou ${data.length} registros`);
      console.log(JSON.stringify(data, null, 2));
    }
  });
```

## 9. Config file (estilo moderno)

```typescript
// qa-data.config.ts (no projeto do usuário)
import { defineConfig } from 'qa-data';
import { userFactory, productFactory } from './factories';

export default defineConfig({
  database: {
    client: 'pg',
    connection: process.env.DATABASE_URL!,
  },
  factories: [userFactory, productFactory],
  seeds: [
    { factory: 'user', count: 100, table: 'users' },
    { factory: 'user', count: 5, table: 'users', trait: 'admin' },
    { factory: 'product', count: 1000, table: 'products' },
  ],
  snapshot: {
    dir: './snapshots',
    tables: ['users', 'products', 'orders'],
  },
});
```

## 10. Release automático no npm

```yaml
# .github/workflows/release.yml
name: Release
on:
  push:
    branches: [main]

permissions:
  contents: write
  pull-requests: write
  id-token: write   # npm provenance

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          registry-url: https://registry.npmjs.org
          cache: npm
      - run: npm ci
      - run: npm run build && npm test
      - uses: changesets/action@v1
        with:
          publish: npm run release
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          NPM_TOKEN: ${{ secrets.NPM_TOKEN }}
          NPM_CONFIG_PROVENANCE: true
```

## 11. README — esse é o que vai gerar downloads

```markdown
# qa-data

[![npm](https://img.shields.io/npm/v/qa-data)](https://www.npmjs.com/package/qa-data)
[![downloads](https://img.shields.io/npm/dm/qa-data)](https://www.npmjs.com/package/qa-data)
[![CI](https://img.shields.io/github/actions/workflow/status/USER/qa-data/ci.yml)]()
[![License](https://img.shields.io/npm/l/qa-data)]()

> CLI poderosa pra geração e gerenciamento de dados de teste. Factories tipadas, plugins, multi-banco, snapshots.

## ✨ Por que existe?

A maioria dos projetos JS resolve test data com `faker.person.fullName()` solto em meio aos testes. Isso vira bagunça quando:

- Precisa de **dados consistentes** entre testes E2E e backend.
- Precisa de **seed** rápido pra E2E.
- Precisa de **snapshot/restore** entre runs.
- Tem múltiplas **factories** com **traits**.

`qa-data` resolve isso.

## 🚀 Quick start

\`\`\`bash
npm i -D qa-data
npx qa-data init
npx qa-data generate user --count 50 --output users.json
npx qa-data seed --env test
\`\`\`

## 📚 Docs
- [Getting started](docs/getting-started.md)
- [Factories](docs/factories.md)
- [Recipes](docs/recipes/)
```

## 12. Roadmap

### Semana 1
- [ ] Setup TS + tsup + Commander
- [ ] `defineFactory` + `userFactory` + `productFactory`
- [ ] Comando `generate`
- [ ] Testes unitários

### Semana 2
- [ ] Comando `seed` com adapter Postgres
- [ ] Comando `clean`
- [ ] Config file (`qa-data.config.ts`)
- [ ] Adapter base + um adapter concreto

### Semana 3
- [ ] Snapshot/restore
- [ ] Comando `init-factory` interativo
- [ ] Docs principais
- [ ] Testes integração contra Postgres dockerizado

### Semana 4
- [ ] Setup changesets + npm token
- [ ] **Publicar v0.1.0** 🚀
- [ ] README polido
- [ ] Anunciar no LinkedIn / Twitter dev
- [ ] Usar `qa-data` nos outros projetos do portfólio (auto-referência)

## 13. Pontos pra entrevista

1. **"Publiquei no npm com provenance"** — entende supply chain security.
2. **"Factory pattern com traits e schemas Zod"** — design + tipagem.
3. **"Adapter pattern pra suportar múltiplos bancos"** — princípios SOLID aplicados.
4. **"Versioning com changesets, semantic versioning"** — open source maturity.
5. **"Uso esse pacote nos meus outros projetos QA"** — coesão entre seus projetos.

## 14. Pegadinhas

- ❌ Esquecer o `bin` no `package.json` (CLI não funciona).
- ❌ Não testar `npm pack` antes do publish.
- ❌ Publicar com `dist/` faltando — usar `prepublishOnly` ou `prepack`.
- ❌ Não suportar ESM E CJS (`tsup` faz isso fácil).
- ❌ Esquecer o `engines` field.

## 15. Dica de marketing (low-effort, high-impact)

Depois de publicar:
- Tweetar/postar no LinkedIn: "Lancei a v0.1 do qa-data, uma CLI pra…"
- Postar no [r/QualityAssurance](https://reddit.com/r/QualityAssurance) — comunidade ativa.
- Postar no [Dev.to](https://dev.to/) com um post curto "Por que criei o qa-data".
- Listar em [Awesome QA](https://github.com/atinfo/awesome-test-automation) (PR).

Cada um desses traz **alguns downloads** e **stars**. E badges de download/stars no perfil >>>>> repo zero stars.

---

🎉 **Fim do portfólio.** Voltar pro [README raiz](../README.md) e olhar a checklist final.
