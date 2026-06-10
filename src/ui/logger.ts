import chalk from 'chalk';

export type LogLevel = 'silent' | 'error' | 'warn' | 'info' | 'debug';

const LEVELS: Record<LogLevel, number> = {
  silent: 0,
  error: 1,
  warn: 2,
  info: 3,
  debug: 4,
};

export interface Logger {
  level: LogLevel;
  error(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
  success(message: string, meta?: Record<string, unknown>): void;
}

export interface LoggerOptions {
  level?: LogLevel;
  json?: boolean;
  /** Write target. Defaults to stderr for error/warn, stdout for info/debug. */
  stdout?: NodeJS.WritableStream;
  stderr?: NodeJS.WritableStream;
}

export function createLogger(options: LoggerOptions = {}): Logger {
  let level: LogLevel = options.level ?? (process.env.QA_DATA_LOG_LEVEL as LogLevel) ?? 'info';
  const stdout = options.stdout ?? process.stdout;
  const stderr = options.stderr ?? process.stderr;
  const json = options.json ?? process.env.QA_DATA_JSON === '1';

  function shouldLog(target: LogLevel): boolean {
    return LEVELS[level] >= LEVELS[target];
  }

  function write(stream: NodeJS.WritableStream, line: string): void {
    stream.write(`${line}\n`);
  }

  function emit(
    target: LogLevel,
    label: string,
    paint: (s: string) => string,
    message: string,
    meta: Record<string, unknown> | undefined,
  ): void {
    if (!shouldLog(target)) return;
    const stream = target === 'error' || target === 'warn' ? stderr : stdout;
    if (json) {
      write(
        stream,
        JSON.stringify({ level: target, message, ...meta, ts: new Date().toISOString() }),
      );
      return;
    }
    const tag = paint(`[${label}]`);
    const tail = meta && Object.keys(meta).length > 0 ? ` ${chalk.dim(JSON.stringify(meta))}` : '';
    write(stream, `${tag} ${message}${tail}`);
  }

  return {
    get level() {
      return level;
    },
    set level(value) {
      level = value;
    },
    error: (m, meta) => emit('error', 'error', chalk.red.bold, m, meta),
    warn: (m, meta) => emit('warn', 'warn', chalk.yellow.bold, m, meta),
    info: (m, meta) => emit('info', 'info', chalk.cyan, m, meta),
    debug: (m, meta) => emit('debug', 'debug', chalk.dim, m, meta),
    success: (m, meta) => emit('info', 'ok', chalk.green.bold, m, meta),
  };
}
