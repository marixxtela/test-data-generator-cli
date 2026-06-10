import { describe, expect, it } from 'vitest';

import { detectFormat, serialise } from '../../src/utils/output.js';

describe('detectFormat', () => {
  it('falls back to json when no file is given', () => {
    expect(detectFormat(undefined)).toBe('json');
  });

  it('detects csv', () => {
    expect(detectFormat('out.csv')).toBe('csv');
  });

  it('detects ndjson and jsonl', () => {
    expect(detectFormat('out.ndjson')).toBe('ndjson');
    expect(detectFormat('out.jsonl')).toBe('ndjson');
  });

  it('respects an explicit override', () => {
    expect(detectFormat('out.csv', 'json')).toBe('json');
  });
});

describe('serialise', () => {
  const rows = [
    { id: 1, name: 'Alice', tags: ['admin', 'qa'] },
    { id: 2, name: 'Bob, the builder', tags: [] },
  ];

  it('emits valid JSON', () => {
    const parsed = JSON.parse(serialise(rows, 'json')) as Array<{ id: number }>;
    expect(parsed[0]!.id).toBe(1);
  });

  it('emits one JSON object per line for ndjson and terminates with a newline', () => {
    const out = serialise(rows, 'ndjson');
    expect(out.endsWith('\n')).toBe(true);
    const lines = out.trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0]!)).toEqual(rows[0]);
  });

  it('ndjson of an empty array is an empty string (not just a newline)', () => {
    expect(serialise([], 'ndjson')).toBe('');
  });

  it('csv quotes values that contain commas', () => {
    const csv = serialise(rows, 'csv');
    expect(csv).toContain('"Bob, the builder"');
  });

  it('csv stringifies nested values', () => {
    const csv = serialise(rows, 'csv');
    expect(csv).toContain('"[""admin"",""qa""]"');
  });
});
