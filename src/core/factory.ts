import { Faker, en, base } from '@faker-js/faker';
import type { z } from 'zod';

import { SchemaValidationError, TraitNotFoundError } from './errors.js';

export interface BuildContext {
  /** Monotonic counter that increments on every build call. Useful for deterministic emails, slugs, etc. */
  readonly sequence: number;
  /** Per-factory Faker instance. Seeding it through `factory.seed(n)` produces deterministic output. */
  readonly faker: Faker;
}

export type Trait<T> = (input: T, ctx: BuildContext) => T;

export interface FactoryDefinition<
  T,
  TraitMap extends Record<string, Trait<T>> = Record<string, Trait<T>>,
> {
  /** Unique name. Used by the registry, CLI args and config-driven seeds. */
  readonly name: string;
  /** Output schema. Every built object is parsed through it; mismatches throw SchemaValidationError. */
  readonly schema: z.ZodType<T>;
  /** Base builder. Receives partial overrides and a deterministic build context. */
  readonly build: (overrides: Partial<T> | undefined, ctx: BuildContext) => T;
  /** Optional traits. Applied in the order passed to `factory.with(...)`. */
  readonly traits?: TraitMap;
}

export interface Factory<T, TraitMap extends Record<string, Trait<T>> = Record<string, Trait<T>>> {
  readonly name: string;
  readonly schema: z.ZodType<T>;
  /** List of trait names registered on this factory. */
  readonly traitNames: ReadonlyArray<keyof TraitMap & string>;

  build(overrides?: Partial<T>): T;
  buildList(count: number, overrides?: Partial<T>): T[];

  /**
   * Returns a child factory with the given traits applied in order. Calling
   * `.with(...)` does not mutate the parent factory. Multiple traits compose
   * left to right.
   */
  with(...traits: Array<keyof TraitMap & string>): Factory<T, TraitMap>;

  /** Reset the internal sequence counter back to zero. */
  reset(): void;

  /**
   * Reseeds the per-factory Faker instance. Two builds at the same sequence
   * with the same seed produce the same output (modulo overrides).
   */
  seed(seed: number): void;
}

interface InternalFactoryState<T, TraitMap extends Record<string, Trait<T>>> {
  def: FactoryDefinition<T, TraitMap>;
  faker: Faker;
  sequence: { value: number };
  appliedTraits: ReadonlyArray<keyof TraitMap & string>;
}

function createFakerInstance(): Faker {
  return new Faker({ locale: [en, base] });
}

function buildOne<T, TraitMap extends Record<string, Trait<T>>>(
  state: InternalFactoryState<T, TraitMap>,
  overrides: Partial<T> | undefined,
): T {
  state.sequence.value += 1;
  const ctx: BuildContext = { sequence: state.sequence.value, faker: state.faker };

  let value = state.def.build(overrides, ctx);

  for (const traitName of state.appliedTraits) {
    const trait = state.def.traits?.[traitName];
    if (!trait) {
      throw new TraitNotFoundError(state.def.name, traitName, Object.keys(state.def.traits ?? {}));
    }
    value = trait(value, ctx);
  }

  const parsed = state.def.schema.safeParse(value);
  if (!parsed.success) {
    throw new SchemaValidationError(state.def.name, parsed.error.issues);
  }
  return parsed.data;
}

function wrap<T, TraitMap extends Record<string, Trait<T>>>(
  state: InternalFactoryState<T, TraitMap>,
): Factory<T, TraitMap> {
  return {
    name: state.def.name,
    schema: state.def.schema,
    traitNames: Object.keys(state.def.traits ?? {}) as Array<keyof TraitMap & string>,

    build(overrides) {
      return buildOne(state, overrides);
    },

    buildList(count, overrides) {
      if (!Number.isInteger(count) || count < 0) {
        throw new RangeError(`buildList expects a non-negative integer, received ${String(count)}`);
      }
      const out: T[] = new Array(count);
      for (let i = 0; i < count; i += 1) out[i] = buildOne(state, overrides);
      return out;
    },

    with(...traits) {
      for (const t of traits) {
        if (!state.def.traits || !(t in state.def.traits)) {
          throw new TraitNotFoundError(state.def.name, t, Object.keys(state.def.traits ?? {}));
        }
      }
      return wrap({
        ...state,
        appliedTraits: [...state.appliedTraits, ...traits],
      });
    },

    reset() {
      state.sequence.value = 0;
    },

    seed(seedValue) {
      state.faker.seed(seedValue);
    },
  };
}

/**
 * Define a typed factory. Every factory is independent: sequence counter and
 * Faker instance are scoped to the factory so seeding one does not affect
 * another.
 */
export function defineFactory<
  T,
  TraitMap extends Record<string, Trait<T>> = Record<string, Trait<T>>,
>(def: FactoryDefinition<T, TraitMap>): Factory<T, TraitMap> {
  const state: InternalFactoryState<T, TraitMap> = {
    def,
    faker: createFakerInstance(),
    sequence: { value: 0 },
    appliedTraits: [],
  };
  return wrap(state);
}

/** Type-guard friendly check used by the registry and config loader. */
export function isFactory(value: unknown): value is Factory<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof (value as { build?: unknown }).build === 'function' &&
    typeof (value as { buildList?: unknown }).buildList === 'function'
  );
}
