import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Prebundle every application entry together: Babylon's lazy shaders must not
// trigger a new optimizer generation while an existing page is still loading.
export const optimizedDependencies = [
  '@babylonjs/core/Animations/animationGroup',
  '@babylonjs/core/Cameras/freeCamera',
  '@babylonjs/core/Engines/engine',
  '@babylonjs/core/Instrumentation/sceneInstrumentation',
  '@babylonjs/core/Lights/Shadows/shadowGenerator',
  '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent',
  '@babylonjs/core/Lights/directionalLight',
  '@babylonjs/core/Lights/hemisphericLight',
  '@babylonjs/core/Loading/sceneLoader',
  '@babylonjs/core/Materials/Textures/dynamicTexture',
  '@babylonjs/core/Materials/Textures/texture',
  '@babylonjs/core/Materials/material',
  '@babylonjs/core/Materials/shaderMaterial',
  '@babylonjs/core/Materials/standardMaterial',
  '@babylonjs/core/Maths/math.color',
  '@babylonjs/core/Maths/math.vector',
  '@babylonjs/core/Meshes/abstractMesh',
  '@babylonjs/core/Meshes/mesh',
  '@babylonjs/core/Meshes/mesh.vertexData',
  '@babylonjs/core/Meshes/meshBuilder',
  '@babylonjs/core/Meshes/thinInstanceMesh',
  '@babylonjs/core/Meshes/transformNode',
  '@babylonjs/core/Rendering/edgesRenderer',
  '@babylonjs/core/Rendering/outlineRenderer',
  '@babylonjs/core/scene',
  '@babylonjs/loaders/glTF',
  'earcut'
];

// Lazy optimized imports have no browserHash query in Vite7. A new URL prefix
// keeps their immutable browser cache separate when the graph/config changes.
// Keep the cache inside this checkout, including when node_modules is shared.
export const dependencyCacheKey = createHash('sha256')
  .update(readFileSync(new URL('./package-lock.json', import.meta.url)))
  .update(readFileSync(new URL('./vite.config.ts', import.meta.url)))
  .digest('hex').slice(0, 12);

export default defineConfig(({ mode }) => ({
  // A forced rebuild changes Vite's browserHash even for the same graph.
  // Give that explicit operation fresh lazy-module URLs too.
  cacheDir: `.local/${mode === 'test' ? 'vitest' : 'vite'}-${dependencyCacheKey}${mode !== 'test' && process.argv.includes('--force') ? '-force-' + Date.now().toString(36) : ''}`,
  optimizeDeps: { include: optimizedDependencies, noDiscovery: true },
  base: './',
  server:{proxy:{'/api/comments':'http://127.0.0.1:8787','/api/photos':'http://127.0.0.1:8787'}},
  preview:{proxy:{'/api/comments':'http://127.0.0.1:8787','/api/photos':'http://127.0.0.1:8787'}},
  build: {
    rollupOptions: {
      input: { game: 'index.html', research: 'research.html', photos:'photos.html' },
      output: { manualChunks: id => /node_modules\/@babylonjs\/(core|loaders)\//.test(id) ? 'babylon' : undefined }
    },
    chunkSizeWarningLimit: 2400
  }
}));
