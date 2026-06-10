import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { defineFactory } from '../../src/core/factory.js';
import { SchemaValidationError, TraitNotFoundError } from '../../src/core/errors.js';

const PostSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  views: z.number().int().nonnegative(),
  published: z.boolean(),
});

function postFactory() {
  return defineFactory({
    name: 'post',
    schema: PostSchema,
    build: (overrides, { faker, sequence }) => ({
      id: faker.string.uuid(),
      title: `Post #${sequence}`,
      views: 0,
      published: false,
      ...overrides,
    }),
    traits: {
      published: (p) => ({ ...p, published: true }),
      viral: (p) => ({ ...p, views: 1_000_000 }),
      empty: (p) => ({ ...p, title: '' }),
    },
  });
}

describe('defineFactory', () => {
  it('builds objects that match the schema', () => {
    const post = postFactory().build();
    expect(post.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(post.views).toBe(0);
    expect(post.published).toBe(false);
  });

  it('honours overrides', () => {
    const post = postFactory().build({ views: 42 });
    expect(post.views).toBe(42);
  });

  it('buildList produces N records with monotonic sequence', () => {
    const list = postFactory().buildList(5);
    expect(list).toHaveLength(5);
    expect(new Set(list.map((p) => p.title)).size).toBe(5);
  });

  it('buildList rejects non-integer counts', () => {
    expect(() => postFactory().buildList(-1)).toThrow(RangeError);
    expect(() => postFactory().buildList(1.5)).toThrow(RangeError);
  });

  it('applies traits in order', () => {
    const factory = postFactory().with('published', 'viral');
    const post = factory.build();
    expect(post.published).toBe(true);
    expect(post.views).toBe(1_000_000);
  });

  it('does not mutate the parent factory when applying traits', () => {
    const base = postFactory();
    const withPublished = base.with('published');
    expect(base.build().published).toBe(false);
    expect(withPublished.build().published).toBe(true);
  });

  it('throws TraitNotFoundError for unknown traits', () => {
    expect(() => postFactory().with('nope' as never)).toThrowError(TraitNotFoundError);
  });

  it('validates output through the schema', () => {
    const factory = postFactory().with('empty');
    expect(() => factory.build()).toThrowError(SchemaValidationError);
  });

  it('produces deterministic output for the same seed', () => {
    const a = postFactory();
    const b = postFactory();
    a.seed(42);
    b.seed(42);
    const first = a.buildList(3);
    const second = b.buildList(3);
    expect(first.map((p) => p.id)).toEqual(second.map((p) => p.id));
  });

  it('reset() restarts the sequence', () => {
    const factory = postFactory();
    factory.buildList(3);
    factory.reset();
    expect(factory.build().title).toBe('Post #1');
  });
});
