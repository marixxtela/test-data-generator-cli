# Plugins and custom adapters

`qa-data` does not have a heavy plugin system. The two extension points that
matter live on the public API:

1. **Factories.** Pass anything created with `defineFactory()` into
   `factories: [...]`. There is no registration step beyond that.
2. **Adapters.** Implement `DatabaseAdapter` and hand the instance to the
   `Seeder` and `Snapshotter` directly.

The CLI only knows how to build adapters for the four clients it ships
with. Custom adapters are supported only through the programmatic API.

## Custom adapter

A working adapter has to satisfy the small interface:

```ts
import { BaseAdapter } from 'qa-data/adapters';

export class HttpFixtureAdapter extends BaseAdapter {
  readonly kind = 'sql' as const;
  readonly client = 'http-fixture' as const;

  async connect() {
    /* warm a session, validate credentials, etc */
  }
  async disconnect() {
    /* close the session */
  }
  async ping() {
    /* throw if not reachable */
  }

  async insertMany(target, rows) {
    await fetch(`https://example.test/${target}`, {
      method: 'POST',
      body: JSON.stringify(rows),
    });
    return rows.length;
  }

  async truncate(target) {
    await fetch(`https://example.test/${target}`, { method: 'DELETE' });
  }

  async fetchAll(target) {
    const res = await fetch(`https://example.test/${target}`);
    return res.json() as Promise<Record<string, unknown>[]>;
  }

  async listTargets() {
    return ['ticket', 'project'];
  }
}
```

`BaseAdapter` provides `chunk()` so batching is a one-line call. Treat
`insertMany` as the only hot path: most production workloads spend their
time there.

## Composing factories with helpers

When a factory needs a piece of shared logic, prefer a top-level helper
over a base factory. Composition reads better and keeps types narrow:

```ts
import { faker } from '@faker-js/faker';

const cpf = () => Array.from({ length: 11 }, () => faker.number.int({ min: 0, max: 9 })).join('');

export const brazilianUserFactory = defineFactory({
  name: 'br_user',
  schema: BrazilianUserSchema,
  build: () => ({ id: faker.string.uuid(), cpf: cpf() }),
});
```

If you have several factories that share the same set of fields, extract a
function that returns a partial:

```ts
function timestamps(faker: Faker) {
  return {
    createdAt: faker.date.past({ years: 1 }).toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
```

Inheritance from a base factory is intentionally not provided. It looks
elegant in slides and breaks down the moment two parents want to override
the same field.
