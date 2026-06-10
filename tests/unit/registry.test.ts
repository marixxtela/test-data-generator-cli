import { describe, expect, it } from 'vitest';

import { FactoryNotFoundError } from '../../src/core/errors.js';
import { defineFactory } from '../../src/core/factory.js';
import { FactoryRegistry } from '../../src/core/registry.js';
import { z } from 'zod';

function ping() {
  return defineFactory({
    name: 'ping',
    schema: z.object({ ts: z.number() }),
    build: () => ({ ts: 1 }),
  });
}

describe('FactoryRegistry', () => {
  it('registers and retrieves factories', () => {
    const registry = new FactoryRegistry();
    registry.register(ping());
    expect(registry.has('ping')).toBe(true);
    expect(registry.get('ping').name).toBe('ping');
  });

  it('lists factory names sorted', () => {
    const registry = new FactoryRegistry();
    registry.register(ping());
    registry.register(
      defineFactory({
        name: 'alpha',
        schema: z.object({ x: z.number() }),
        build: () => ({ x: 0 }),
      }),
    );
    expect(registry.list()).toEqual(['alpha', 'ping']);
  });

  it('throws FactoryNotFoundError with the available names', () => {
    const registry = new FactoryRegistry();
    registry.register(ping());
    try {
      registry.get('nope');
      expect.fail('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(FactoryNotFoundError);
      expect((error as FactoryNotFoundError).details?.available).toEqual(['ping']);
    }
  });

  it('rejects duplicate registration', () => {
    const registry = new FactoryRegistry();
    registry.register(ping());
    expect(() => registry.register(ping())).toThrow(/already registered/);
  });

  it('rejects non-factory inputs', () => {
    const registry = new FactoryRegistry();
    expect(() => registry.register({ name: 'fake' } as never)).toThrow(TypeError);
  });
});
