import chalk from 'chalk';
import ora, { type Ora } from 'ora';

export interface Spinner {
  start(text?: string): Spinner;
  update(text: string): Spinner;
  succeed(text?: string): Spinner;
  fail(text?: string): Spinner;
  warn(text?: string): Spinner;
  info(text?: string): Spinner;
  stop(): Spinner;
}

interface SpinnerOptions {
  /** Disable interactive output. Useful in CI and when piping to a file. */
  silent?: boolean;
  /** Force colour even when the stream is not a TTY. */
  forceColor?: boolean;
}

export function createSpinner(initial: string, options: SpinnerOptions = {}): Spinner {
  if (options.silent || !process.stderr.isTTY) {
    return new QuietSpinner(initial);
  }
  return new OraSpinner(initial);
}

class OraSpinner implements Spinner {
  private spinner: Ora;

  constructor(text: string) {
    this.spinner = ora({ text, color: 'cyan' });
  }

  start(text?: string): this {
    this.spinner.start(text);
    return this;
  }

  update(text: string): this {
    this.spinner.text = text;
    return this;
  }

  succeed(text?: string): this {
    this.spinner.succeed(text);
    return this;
  }

  fail(text?: string): this {
    this.spinner.fail(text);
    return this;
  }

  warn(text?: string): this {
    this.spinner.warn(text);
    return this;
  }

  info(text?: string): this {
    this.spinner.info(text);
    return this;
  }

  stop(): this {
    this.spinner.stop();
    return this;
  }
}

class QuietSpinner implements Spinner {
  private last: string;

  constructor(text: string) {
    this.last = text;
  }

  start(text?: string): this {
    if (text) this.last = text;
    process.stderr.write(`${chalk.dim('>')} ${this.last}\n`);
    return this;
  }

  update(text: string): this {
    this.last = text;
    return this;
  }

  succeed(text?: string): this {
    process.stderr.write(`${chalk.green('ok')} ${text ?? this.last}\n`);
    return this;
  }

  fail(text?: string): this {
    process.stderr.write(`${chalk.red('fail')} ${text ?? this.last}\n`);
    return this;
  }

  warn(text?: string): this {
    process.stderr.write(`${chalk.yellow('warn')} ${text ?? this.last}\n`);
    return this;
  }

  info(text?: string): this {
    process.stderr.write(`${chalk.cyan('info')} ${text ?? this.last}\n`);
    return this;
  }

  stop(): this {
    return this;
  }
}
