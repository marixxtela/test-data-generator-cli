# Recipe: multi-tenant fixtures

Multi-tenant means one of three things in practice. Pick the closest match
before you decide how to seed.

| Pattern             | Isolation                | Seeding cost                        |
| ------------------- | ------------------------ | ----------------------------------- |
| Shared schema       | tenant_id column on rows | cheap, one config covers everything |
| Schema per tenant   | one Postgres schema each | medium, one seed run per schema     |
| Database per tenant | one connection each      | high, one config per tenant         |

The recipe below covers the first case because it is the most common and
the most error-prone in tests.

## Override the tenant on each task

Most tables only need one extra column. Use `overrides` so the same factory
seeds multiple tenants:

```ts
import { defineConfig } from 'qa-data';
import { userFactory, projectFactory } from 'qa-data/factories';

const TENANT_A = 'acme';
const TENANT_B = 'globex';

export default defineConfig({
  database: { client: 'pg', connection: process.env.DATABASE_URL! },
  factories: [userFactory, projectFactory],
  seeds: [
    { factory: 'user', count: 20, table: 'users', overrides: { tenantId: TENANT_A } },
    { factory: 'project', count: 5, table: 'projects', overrides: { tenantId: TENANT_A } },
    { factory: 'user', count: 20, table: 'users', overrides: { tenantId: TENANT_B } },
    { factory: 'project', count: 5, table: 'projects', overrides: { tenantId: TENANT_B } },
  ],
});
```

Two things are happening:

1. `overrides` is merged into every row, so the same factory works for both
   tenants without forking.
2. The order matters. Run the user tasks before the project tasks so the
   foreign keys exist when the projects land.

## Cross-tenant assertions

Tests that prove tenant isolation should be able to read both tenants from
fixtures. The simplest way is to build the comparison set in code rather
than relying on the seeded rows:

```ts
const acmeAdmins = userFactory.with('admin').buildList(3, { tenantId: 'acme' });
const globexAdmins = userFactory.with('admin').buildList(3, { tenantId: 'globex' });
```

Insert them directly with `adapter.insertMany('users', [...rows])` and write
the assertion afterwards.

## A note on UUIDs

If your tenant column is itself a UUID, generate the tenant IDs once at
seed time and stash them somewhere the tests can read:

```ts
const tenants = userFactory.buildList(2).map((u) => ({ id: u.id, name: u.name }));
await writeFile('test-fixtures.json', JSON.stringify(tenants, null, 2));
```

The fixture file becomes a checked-in contract between the seed and the
tests, which is far easier to debug than guessing the order rows were
inserted in.
