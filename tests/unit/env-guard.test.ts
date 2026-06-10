import { describe, expect, it } from 'vitest';

import { GuardError } from '../../src/core/errors.js';
import { assertSafeEnv } from '../../src/utils/env-guard.js';

describe('assertSafeEnv', () => {
  it('allows non-prod environments', () => {
    expect(() => assertSafeEnv({ command: 'seed', env: 'test' })).not.toThrow();
    expect(() => assertSafeEnv({ command: 'seed', env: 'staging' })).not.toThrow();
    expect(() => assertSafeEnv({ command: 'seed' })).not.toThrow();
  });

  it('blocks prod-like environments without confirmation', () => {
    expect(() => assertSafeEnv({ command: 'seed', env: 'production' })).toThrowError(GuardError);
    expect(() => assertSafeEnv({ command: 'seed', env: 'live-prod' })).toThrowError(GuardError);
  });

  it('lets confirmed callers through', () => {
    expect(() =>
      assertSafeEnv({ command: 'seed', env: 'production', confirmed: true }),
    ).not.toThrow();
  });
});
