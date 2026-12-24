import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  // The real-library tests read 388 books; give slow laptops room.
  test: { include: ['test/**/*.test.ts'], testTimeout: 60000 },
} as any);
