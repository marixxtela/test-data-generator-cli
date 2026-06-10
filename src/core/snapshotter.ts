import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import type { DatabaseAdapter } from '../adapters/BaseAdapter.js';

import type { SnapshotConfig } from './config.js';
import { SnapshotError } from './errors.js';

const SNAPSHOT_VERSION = 1 as const;

export interface SnapshotManifest {
  version: typeof SNAPSHOT_VERSION;
  name: string;
  createdAt: string;
  client: string;
  targets: Array<{
    name: string;
    rowCount: number;
    checksum: string;
    file: string;
  }>;
}

export interface SnapshotOptions {
  /** Path to the snapshot directory. Defaults to the config value or ./snapshots. */
  dir?: string;
  /** Override the list of targets to snapshot. */
  targets?: string[];
  /** Column to sort by when serialising. Defaults to the config value or "id". */
  orderBy?: string;
}

export class Snapshotter {
  constructor(
    private readonly adapter: DatabaseAdapter,
    private readonly config: SnapshotConfig | undefined,
  ) {}

  async save(name: string, options: SnapshotOptions = {}): Promise<SnapshotManifest> {
    const dir = resolve(options.dir ?? this.config?.dir ?? 'snapshots', sanitise(name));
    await mkdir(dir, { recursive: true });

    const targets = this.resolveTargets(options.targets);
    if (targets.length === 0) {
      throw new SnapshotError(
        'No targets to snapshot. Pass --table/--collection or list them in config.snapshot.',
      );
    }

    const orderBy = options.orderBy ?? this.config?.orderBy ?? 'id';
    const manifest: SnapshotManifest = {
      version: SNAPSHOT_VERSION,
      name,
      createdAt: new Date().toISOString(),
      client: this.adapter.client,
      targets: [],
    };

    for (const target of targets) {
      const rows = await this.adapter.fetchAll(target, {
        orderBy: await this.safeOrderBy(target, orderBy),
      });
      const json = JSON.stringify(rows, null, 2);
      const file = `${sanitise(target)}.json`;
      await writeFile(join(dir, file), json, 'utf8');
      manifest.targets.push({
        name: target,
        rowCount: rows.length,
        checksum: createHash('sha256').update(json).digest('hex'),
        file,
      });
    }

    await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    return manifest;
  }

  async load(name: string, options: SnapshotOptions = {}): Promise<SnapshotManifest> {
    const dir = resolve(options.dir ?? this.config?.dir ?? 'snapshots', sanitise(name));
    const manifestPath = join(dir, 'manifest.json');

    let manifest: SnapshotManifest;
    try {
      const raw = await readFile(manifestPath, 'utf8');
      manifest = JSON.parse(raw) as SnapshotManifest;
    } catch (cause) {
      throw new SnapshotError(`Snapshot "${name}" not found at ${manifestPath}`, { cause });
    }

    if (manifest.version !== SNAPSHOT_VERSION) {
      throw new SnapshotError(
        `Snapshot "${name}" was written with version ${manifest.version}, expected ${SNAPSHOT_VERSION}.`,
      );
    }

    for (const target of manifest.targets) {
      const raw = await readFile(join(dir, target.file), 'utf8');
      const checksum = createHash('sha256').update(raw).digest('hex');
      if (checksum !== target.checksum) {
        throw new SnapshotError(
          `Checksum mismatch on ${target.name}. The snapshot has been edited or is corrupted.`,
          { expected: target.checksum, actual: checksum },
        );
      }
      const rows = JSON.parse(raw) as Record<string, unknown>[];
      await this.adapter.truncate(target.name).catch(() => {});
      await this.adapter.insertMany(target.name, rows);
    }
    return manifest;
  }

  async list(dir?: string): Promise<string[]> {
    const root = resolve(dir ?? this.config?.dir ?? 'snapshots');
    try {
      const entries = await readdir(root, { withFileTypes: true });
      return entries
        .filter((e) => e.isDirectory())
        .map((e) => e.name)
        .sort();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw new SnapshotError(`Failed to list snapshots in ${root}`, { cause: error });
    }
  }

  private resolveTargets(override: string[] | undefined): string[] {
    if (override && override.length > 0) return override;
    if (this.adapter.kind === 'sql') return this.config?.tables ?? [];
    return this.config?.collections ?? [];
  }

  private async safeOrderBy(target: string, candidate: string): Promise<string | undefined> {
    try {
      await this.adapter.fetchAll(target, { orderBy: candidate, limit: 1 });
      return candidate;
    } catch {
      return undefined;
    }
  }
}

function sanitise(input: string): string {
  const safe = input.replace(/[^a-zA-Z0-9._-]/g, '_');
  if (safe === '' || safe.startsWith('.')) {
    throw new SnapshotError(`Invalid snapshot identifier: "${input}"`);
  }
  return safe;
}
