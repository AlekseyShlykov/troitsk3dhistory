import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: { game: 'index.html', research: 'research.html' },
      output: { manualChunks: { babylon: ['@babylonjs/core', '@babylonjs/loaders'] } }
    },
    chunkSizeWarningLimit: 2400
  }
});
