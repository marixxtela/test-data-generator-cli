import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts', 'src/**/*.test.ts'],
    exclude: ['tests/e2e/**', 'node_modules', 'dist'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      // Coverage is measured against the library surface that runs in-process.
      // The CLI command files are exercised by the e2e suite, which spawns
      // dist/cli.js in a child process and is therefore invisible to v8.
      include: [
        'src/core/**/*.ts',
        'src/factories/**/*.ts',
        'src/utils/env-guard.ts',
        'src/utils/output.ts',
        'src/adapters/BaseAdapter.ts',
        'src/adapters/sql.ts',
        'src/ui/format.ts',
        'src/ui/logger.ts',
      ],
      exclude: ['src/**/*.test.ts', 'src/**/index.ts'],
      thresholds: {
        statements: 80,
        branches: 75,
        functions: 80,
        lines: 80,
      },
    },
    pool: 'forks',
    poolOptions: {
      forks: { singleFork: false },
    },
    reporters: process.env.CI ? ['default', 'github-actions'] : ['default'],
  },
});
