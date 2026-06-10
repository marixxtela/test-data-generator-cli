import { PassThrough } from 'node:stream';

import { describe, expect, it } from 'vitest';

import { createLogger } from '../../src/ui/logger.js';

function collect(stream: PassThrough): () => string {
  const chunks: string[] = [];
  stream.on('data', (chunk: Buffer | string) => chunks.push(chunk.toString()));
  return () => chunks.join('');
}

describe('createLogger', () => {
  it('writes info/debug to stdout and warn/error to stderr', () => {
    const stdout = new PassThrough();
    const stderr = new PassThrough();
    const readOut = collect(stdout);
    const readErr = collect(stderr);

    const logger = createLogger({ level: 'debug', stdout, stderr });
    logger.info('hello');
    logger.debug('debug me');
    logger.warn('careful');
    logger.error('boom');

    expect(readOut()).toContain('hello');
    expect(readOut()).toContain('debug me');
    expect(readErr()).toContain('careful');
    expect(readErr()).toContain('boom');
  });

  it('respects the level threshold', () => {
    const stdout = new PassThrough();
    const stderr = new PassThrough();
    const readOut = collect(stdout);

    const logger = createLogger({ level: 'warn', stdout, stderr });
    logger.info('should be dropped');
    logger.debug('should be dropped');

    expect(readOut()).toBe('');
  });

  it('emits JSON lines when json mode is on', () => {
    const stdout = new PassThrough();
    const stderr = new PassThrough();
    const readOut = collect(stdout);
    const logger = createLogger({ level: 'info', stdout, stderr, json: true });

    logger.info('hi', { run: 1 });
    const line = readOut().trim();
    const parsed = JSON.parse(line) as Record<string, unknown>;
    expect(parsed.message).toBe('hi');
    expect(parsed.run).toBe(1);
    expect(parsed.level).toBe('info');
  });

  it('success() routes to info level', () => {
    const stdout = new PassThrough();
    const stderr = new PassThrough();
    const readOut = collect(stdout);
    const logger = createLogger({ level: 'info', stdout, stderr });

    logger.success('done');
    expect(readOut()).toContain('done');
  });

  it('level setter takes effect dynamically', () => {
    const stdout = new PassThrough();
    const stderr = new PassThrough();
    const readOut = collect(stdout);
    const logger = createLogger({ level: 'error', stdout, stderr });

    logger.info('dropped');
    expect(readOut()).toBe('');

    logger.level = 'info';
    logger.info('kept');
    expect(readOut()).toContain('kept');
  });
});
