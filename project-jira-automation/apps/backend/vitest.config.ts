import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Database tests share and truncate the same tables, so files must not run in parallel.
    fileParallelism: false,
  },
});
