import { describe, expect, it } from 'vitest';

import { QaDataError } from '../../src/core/errors.js';
import { formatBytes, formatDuration, formatError, formatNumber } from '../../src/ui/format.js';

describe('formatNumber', () => {
  it('uses the US locale separator', () => {
    expect(formatNumber(1_234_567)).toBe('1,234,567');
  });
});

describe('formatDuration', () => {
  it('prints sub-second durations in ms', () => {
    expect(formatDuration(42)).toBe('42ms');
  });

  it('rounds fractional millisecond inputs', () => {
    expect(formatDuration(21.4)).toBe('21ms');
    expect(formatDuration(0.7)).toBe('1ms');
  });

  it('prints seconds with two decimals between 1s and a minute', () => {
    expect(formatDuration(1_234)).toBe('1.23s');
  });

  it('prints minutes and seconds beyond a minute', () => {
    expect(formatDuration(75_000)).toBe('1m 15s');
  });
});

describe('formatBytes', () => {
  it.each([
    [5, '5.00 B'],
    [512, '512.0 B'],
    [1024, '1.00 KB'],
    [1_500, '1.46 KB'],
    [1_572_864, '1.50 MB'],
    [1_610_612_736, '1.50 GB'],
    [11 * 1024, '11.0 KB'],
  ] as const)('renders %d as %s', (input, expected) => {
    expect(formatBytes(input)).toBe(expected);
  });
});

describe('formatError', () => {
  it('renders a QaDataError with its code in the tag', () => {
    const line = formatError(new QaDataError('FOO', 'bar', { details: { a: 1 } }));
    expect(line).toContain('FOO');
    expect(line).toContain('bar');
    expect(line).toContain('a');
  });

  it('renders a plain Error', () => {
    expect(formatError(new Error('plain'))).toContain('plain');
  });

  it('renders non-Error values', () => {
    expect(formatError('boom')).toContain('boom');
  });
});
