import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server:{proxy:{'/api/comments':'http://127.0.0.1:8787','/api/photos':'http://127.0.0.1:8787'}},
  preview:{proxy:{'/api/comments':'http://127.0.0.1:8787','/api/photos':'http://127.0.0.1:8787'}},
  build: {
    rollupOptions: {
      input: { game: 'index.html', research: 'research.html', photos:'photos.html' },
      output: { manualChunks: { babylon: ['@babylonjs/core', '@babylonjs/loaders'] } }
    },
    chunkSizeWarningLimit: 2400
  }
});
