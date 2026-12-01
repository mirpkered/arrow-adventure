import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
  base: env.VITE_BASE_PATH || '/arrow-adventure/',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    maxWorkers: 4,
    testTimeout: 60000,
  },
  };
});
