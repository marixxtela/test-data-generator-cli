import { defineConfig } from 'tsup';
import { chmod } from 'node:fs/promises';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    cli: 'src/cli.ts',
    'factories/index': 'src/factories/index.ts',
    'adapters/index': 'src/adapters/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  shims: true,
  target: 'node18',
  outDir: 'dist',
  outExtension({ format }) {
    return { js: format === 'esm' ? '.js' : '.cjs' };
  },
  async onSuccess() {
    await Promise.all([
      chmod('dist/cli.js', 0o755).catch(() => {}),
      chmod('dist/cli.cjs', 0o755).catch(() => {}),
    ]);
  },
});
