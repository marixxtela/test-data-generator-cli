import { describe, expect, it } from 'vitest';

import {
  AdapterError,
  ConfigError,
  FactoryNotFoundError,
  GuardError,
  QaDataError,
  SchemaValidationError,
  SnapshotError,
  TraitNotFoundError,
} from '../../src/core/errors.js';

describe('QaDataError', () => {
  it('captures a code, exit code, message and optional details', () => {
    const err = new QaDataError('SOMETHING', 'broke', { exitCode: 7, details: { x: 1 } });
    expect(err.code).toBe('SOMETHING');
    expect(err.exitCode).toBe(7);
    expect(err.message).toBe('broke');
    expect(err.details).toEqual({ x: 1 });
    expect(err.name).toBe('QaDataError');
  });

  it('defaults exitCode to 1 when not provided', () => {
    expect(new QaDataError('X', 'y').exitCode).toBe(1);
  });

  it('attaches a cause when provided', () => {
    const cause = new Error('root');
    const err = new QaDataError('X', 'y', { cause });
    expect((err as Error & { cause?: unknown }).cause).toBe(cause);
  });

  it('ConfigError uses EX_CONFIG', () => {
    expect(new ConfigError('bad').exitCode).toBe(78);
  });

  it('FactoryNotFoundError lists available names', () => {
    const err = new FactoryNotFoundError('ghost', ['user', 'product']);
    expect(err.details).toEqual({ name: 'ghost', available: ['user', 'product'] });
  });

  it('TraitNotFoundError mentions both factory and trait', () => {
    const err = new TraitNotFoundError('user', 'nope', ['admin']);
    expect(err.message).toContain('"nope"');
    expect(err.message).toContain('"user"');
  });

  it('AdapterError uses EX_SOFTWARE', () => {
    expect(new AdapterError('bad').exitCode).toBe(70);
  });

  it('SchemaValidationError carries the issues object', () => {
    const issues = [{ path: ['email'], message: 'invalid' }];
    expect(new SchemaValidationError('user', issues).details).toEqual({
      factory: 'user',
      issues,
    });
  });

  it('SnapshotError and GuardError carry distinct codes', () => {
    expect(new SnapshotError('x').code).toBe('SNAPSHOT_ERROR');
    expect(new GuardError('x').code).toBe('GUARD');
  });
});
