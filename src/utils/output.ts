import { writeFile } from 'node:fs/promises';
import { extname } from 'node:path';

export type OutputFormat = 'json' | 'ndjson' | 'csv';

export function detectFormat(file: string | undefined, override?: OutputFormat): OutputFormat {
  if (override) return override;
  if (!file) return 'json';
  const ext = extname(file).slice(1).toLowerCase();
  if (ext === 'json') return 'json';
  if (ext === 'ndjson' || ext === 'jsonl') return 'ndjson';
  if (ext === 'csv') return 'csv';
  return 'json';
}

export function serialise(
  rows: ReadonlyArray<Record<string, unknown>>,
  format: OutputFormat,
): string {
  switch (format) {
    case 'json':
      return JSON.stringify(rows, null, 2);
    case 'ndjson':
      return rows.length === 0 ? '' : `${rows.map((r) => JSON.stringify(r)).join('\n')}\n`;
    case 'csv':
      return toCsv(rows);
    default: {
      const exhaustive: never = format;
      throw new Error(`Unknown output format: ${String(exhaustive)}`);
    }
  }
}

export async function writeRows(
  rows: ReadonlyArray<Record<string, unknown>>,
  file: string,
  format: OutputFormat,
): Promise<void> {
  await writeFile(file, serialise(rows, format), 'utf8');
}

function toCsv(rows: ReadonlyArray<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = uniqueKeys(rows);
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => formatCell(row[h])).join(','));
  }
  return lines.join('\n');
}

function uniqueKeys(rows: ReadonlyArray<Record<string, unknown>>): string[] {
  const seen = new Set<string>();
  for (const row of rows) for (const key of Object.keys(row)) seen.add(key);
  return [...seen];
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'string') return escape(value);
  return escape(JSON.stringify(value));
}

function escape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
