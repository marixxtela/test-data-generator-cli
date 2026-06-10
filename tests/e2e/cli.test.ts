import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

const CLI = resolve(__dirname, '../../dist/cli.js');

describe('qa-data CLI', () => {
  beforeAll(() => {
    if (!existsSync(CLI)) {
      throw new Error(`CLI bundle is missing at ${CLI}. Run "npm run build" before the e2e suite.`);
    }
  });

  it('prints its version', () => {
    const out = spawnSync('node', [CLI, '--version'], { encoding: 'utf8' });
    expect(out.status).toBe(0);
    expect(out.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('lists the built-in factories', () => {
    const out = spawnSync('node', [CLI, 'list', '--json'], { encoding: 'utf8' });
    expect(out.status).toBe(0);
    const parsed = JSON.parse(out.stdout) as Array<{ name: string }>;
    const names = parsed.map((p) => p.name);
    expect(names).toEqual(expect.arrayContaining(['user', 'address', 'product', 'order']));
  });

  it('produces deterministic output for the same seed', () => {
    const args = ['generate', 'user', '--count', '3', '--seed', '7', '--quiet'];
    const a = spawnSync('node', [CLI, ...args], { encoding: 'utf8' });
    const b = spawnSync('node', [CLI, ...args], { encoding: 'utf8' });
    expect(a.status).toBe(0);
    expect(a.stdout).toBe(b.stdout);
  });

  it('writes to a file when --output is passed', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'qa-data-e2e-'));
    try {
      const out = join(dir, 'users.json');
      const result = spawnSync(
        'node',
        [CLI, 'generate', 'user', '--count', '5', '--output', out, '--seed', '1', '--quiet'],
        { encoding: 'utf8' },
      );
      expect(result.status).toBe(0);
      const content = JSON.parse(await readFile(out, 'utf8')) as Array<{ email: string }>;
      expect(content).toHaveLength(5);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('reports a helpful error for unknown factories', () => {
    const out = spawnSync('node', [CLI, 'generate', 'unicorn', '--count', '1'], {
      encoding: 'utf8',
    });
    expect(out.status).not.toBe(0);
    expect(out.stderr).toContain('FACTORY_NOT_FOUND');
  });
});
