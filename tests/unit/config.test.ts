import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { defineConfig, loadConfig } from '../../src/core/config.js';
import { ConfigError } from '../../src/core/errors.js';
import { userFactory } from '../../src/factories/index.js';

describe('defineConfig', () => {
  it('returns the value as-is so callers keep inference', () => {
    const cfg = defineConfig({ factories: [userFactory], seeds: [] });
    expect(cfg).toEqual({ factories: [userFactory], seeds: [] });
  });
});

describe('loadConfig', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'qa-data-cfg-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('loads a JSON config file from an explicit path', async () => {
    const file = join(dir, 'qa-data.config.json');
    await writeFile(
      file,
      JSON.stringify({ factories: [], seeds: [{ factory: 'x', count: 1, table: 't' }] }),
      'utf8',
    );

    const config = await loadConfig({ path: file });
    expect(config.seeds[0]?.factory).toBe('x');
  });

  it('throws ConfigError when no file is found', async () => {
    await expect(loadConfig({ searchFrom: dir })).rejects.toThrowError(ConfigError);
  });

  it('throws ConfigError for invalid shape', async () => {
    const file = join(dir, 'qa-data.config.json');
    await writeFile(file, JSON.stringify({ seeds: [{ factory: 'x', count: -1 }] }), 'utf8');
    await expect(loadConfig({ path: file })).rejects.toThrowError(ConfigError);
  });
});
