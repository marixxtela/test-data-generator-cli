# Factories in depth

A factory is a typed builder for one entity. Every factory has three parts:

1. **Schema.** A Zod schema that describes the output shape.
2. **Builder.** A function that maps `(overrides, ctx) -> T`.
3. **Traits (optional).** Named transformations that compose left to right.

Built-in factories live in `qa-data/factories`. Your own factories live in
your repo and are passed into `factories: [...]` in the config.

## The build context

The second argument to `build` is the `BuildContext`:

```ts
interface BuildContext {
  sequence: number; // monotonic counter, increments per build call
  faker: Faker; // per-factory Faker instance
}
```

The sequence counter is the easiest way to keep generated identifiers
unique within a run:

```ts
build: (overrides, { faker, sequence }) => ({
  number: `INV-${String(sequence).padStart(6, '0')}`,
  ...
})
```

Calling `factory.reset()` rewinds the counter back to zero. This is most
useful between tests that should not see each other's IDs.

## Determinism

Each factory owns its own Faker instance. Reseeding one does not affect
another:

```ts
userFactory.seed(42); // affects only userFactory
productFactory.seed(42); // affects only productFactory
```

Pair `seed()` with `reset()` if you also want stable sequence numbers.

The CLI exposes the same primitive through `--seed <n>`. The `generate`
command applies it directly; the `seed` command applies it to every
registered factory before any task runs.

## Traits

Traits are pure functions of `(T, ctx) -> T`. They compose:

```ts
const factory = userFactory.with('admin', 'inactive');
factory.build(); // role=admin, active=false
```

Each call to `.with(...)` returns a new factory. The parent is not mutated,
which means you can keep variants side by side:

```ts
const admins = userFactory.with('admin').buildList(5);
const regular = userFactory.buildList(20);
```

If a trait does not exist, `with` throws `TraitNotFoundError` synchronously,
including the list of valid trait names in `error.details`.

## Schema validation

Every `build()` call parses the output through the Zod schema. A mismatch
throws `SchemaValidationError` with the Zod issues attached. This catches
two classes of bug:

- The factory drifted from the type it claims to produce.
- An override (or a trait) introduced an invalid value.

If you ever need to bypass validation (you usually don't), keep the schema
permissive enough to allow the variant.

## Async builders

The factory API is synchronous on purpose: most real-world fixtures do not
need IO at build time. If you need to look up a value (for example, a real
row ID from the database), build the row first and resolve the reference at
insert time, or write a small wrapper that calls `factory.build()` from an
`async` function.

## Composition

Factories do not know about each other. References between rows are
typically resolved in one of three ways:

1. **At seed time, in config.** Order the seeds and pass overrides that pull
   from already-inserted rows (you read them back with `adapter.fetchAll`).
2. **In a custom seed.** Skip the config entry and write the cross-reference
   logic in a small script that imports the factories directly.
3. **At read time.** Treat the foreign key as a UUID string and join in your
   application. This is the cheapest and the most common.

For the multi-tenant case there is a dedicated recipe.

## Naming and exporting

The built-in convention is `<name>Factory` for the variable and `<name>.factory.ts`
for the file. Following it makes the `init-factory` scaffolder predictable.
