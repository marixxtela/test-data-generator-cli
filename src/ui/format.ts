import chalk from 'chalk';

import { QaDataError } from '../core/errors.js';

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

export function formatDuration(ms: number): string {
  if (ms < 1_000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1_000).toFixed(2)}s`;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.round((ms % 60_000) / 1_000);
  return `${minutes}m ${seconds}s`;
}

export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(value < 10 ? 2 : 1)} ${units[i]}`;
}

/** Render a known QaDataError without leaking stack traces. Returns the line to print. */
export function formatError(error: unknown): string {
  if (error instanceof QaDataError) {
    const tag = chalk.red.bold(`[${error.code}]`);
    let lines = `${tag} ${error.message}`;
    if (error.details) {
      const formatted = Object.entries(error.details)
        .map(([key, value]) => `  ${chalk.dim(key)}: ${stringify(value)}`)
        .join('\n');
      lines += `\n${formatted}`;
    }
    return lines;
  }
  if (error instanceof Error) {
    return `${chalk.red.bold('[ERROR]')} ${error.message}`;
  }
  return `${chalk.red.bold('[ERROR]')} ${String(error)}`;
}

function stringify(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
