/**
 * All errors thrown from public surfaces extend QaDataError so callers can
 * branch on `instanceof QaDataError` without catching unrelated platform
 * errors. The CLI uses the `exitCode` to choose its process exit code.
 */
export class QaDataError extends Error {
  readonly code: string;
  readonly exitCode: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: string,
    message: string,
    options: { exitCode?: number; details?: Record<string, unknown>; cause?: unknown } = {},
  ) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = this.constructor.name;
    this.code = code;
    this.exitCode = options.exitCode ?? 1;
    this.details = options.details;
  }
}

export class ConfigError extends QaDataError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('CONFIG_ERROR', message, { exitCode: 78, details });
  }
}

export class FactoryNotFoundError extends QaDataError {
  constructor(name: string, available: string[]) {
    super('FACTORY_NOT_FOUND', `Factory "${name}" is not registered.`, {
      exitCode: 65,
      details: { name, available },
    });
  }
}

export class TraitNotFoundError extends QaDataError {
  constructor(factory: string, trait: string, available: string[]) {
    super('TRAIT_NOT_FOUND', `Trait "${trait}" is not defined on factory "${factory}".`, {
      exitCode: 65,
      details: { factory, trait, available },
    });
  }
}

export class AdapterError extends QaDataError {
  constructor(
    message: string,
    options: { cause?: unknown; details?: Record<string, unknown> } = {},
  ) {
    super('ADAPTER_ERROR', message, { exitCode: 70, ...options });
  }
}

export class SchemaValidationError extends QaDataError {
  constructor(factory: string, issues: unknown) {
    super(
      'SCHEMA_VALIDATION',
      `Factory "${factory}" produced output that does not match its schema.`,
      { exitCode: 65, details: { factory, issues } },
    );
  }
}

export class SnapshotError extends QaDataError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('SNAPSHOT_ERROR', message, { exitCode: 73, details });
  }
}

export class GuardError extends QaDataError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('GUARD', message, { exitCode: 77, details });
  }
}
