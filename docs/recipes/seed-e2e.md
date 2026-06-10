# Recipe: seeding for an E2E suite

The goal is to put the system into a known state before Playwright or
Cypress takes over. The trick is making the seed cheap enough to run in
`globalSetup` and stable enough that screenshot diffs stop being noisy.

## Stable IDs

Real fixtures look the same on every run only when the random seed is
fixed. The CLI takes one:

```bash
QA_DATA_SEED=42 npx qa-data seed --env test --seed $QA_DATA_SEED
```

The programmatic equivalent is:

```ts
for (const factory of registry.values()) factory.seed(42);
```

After `seed(42)` two builds at the same sequence position produce the same
output. Reset the sequence with `factory.reset()` between suites if you
need IDs to start over.

## Fast teardown

Running migrations between every test is slow. Two patterns scale better:

1. **Snapshot-restore.** Seed once, snapshot, then restore from the
   snapshot in `beforeEach`. Restore is faster than re-seeding because
   data already lives on disk.
2. **Truncate-only.** Clean before each test, then re-seed only the rows
   that test needs. Works well when most tests only touch one or two
   tables.

```ts
import { Snapshotter, createAdapter, loadConfig } from 'qa-data';

let snapshotter: Snapshotter;

beforeAll(async () => {
  const config = await loadConfig();
  const adapter = createAdapter(config.database!);
  await adapter.connect();
  snapshotter = new Snapshotter(adapter, config.snapshot);
});

beforeEach(async () => {
  await snapshotter.load('e2e-baseline');
});
```

## Sharing the same factories with backend tests

Re-export the factories from the production code under a test-only path:

```ts
// src/testing/factories.ts
export { userFactory, productFactory } from 'qa-data/factories';
export { invoiceFactory } from './factories/invoice.factory';
```

Now the E2E suite and the backend unit tests draw from the same source.
When a column changes, the schema check fails in both places at once.

## Stop using the seed in the test body

It is tempting to call `factory.build()` deep in a test. Don't. Tests that
each generate their own variants are the reason your seed file got huge in
the first place. Build the standard variants in `seeds[]` and only override
fields the test cares about.
