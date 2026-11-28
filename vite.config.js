import { defineConfig } from 'vitest/config';

export default defineConfig({
  // relative asset paths: the same build works on https://<user>.github.io/<repo>/ and locally
  base: './',
  build: {
    outDir: 'dist',
    // three.js is one big chunk; it is the 3D engine, not something to split further
    chunkSizeWarningLimit: 800
  },
  test: {
    include: ['tests/unit/**/*.test.js'],
    testTimeout: 120000
  }
});
