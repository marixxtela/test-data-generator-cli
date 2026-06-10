import { GuardError } from '../core/errors.js';

const PROD_PATTERNS = [/prod/i, /production/i, /live/i];

export interface EnvGuardOptions {
  command: string;
  env?: string;
  /** Skip the confirmation flag check (callers can require it via separate prompt). */
  confirmed?: boolean;
}

/**
 * Block destructive commands from running against production-like
 * environments unless the caller explicitly opted in. The list of patterns is
 * deliberately conservative: anything containing "prod" is rejected without
 * confirmation.
 */
export function assertSafeEnv({ command, env, confirmed }: EnvGuardOptions): void {
  if (!env) return;
  const looksProd = PROD_PATTERNS.some((re) => re.test(env));
  if (!looksProd) return;
  if (confirmed) return;
  throw new GuardError(
    `Refusing to run "${command}" against env="${env}". This looks like a production environment.`,
    {
      hint: 'Pass --i-know-what-i-am-doing to override (only do this if you really know).',
    },
  );
}
