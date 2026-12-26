import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import {cityVersion,groundVersion,houseVersion} from './scripts/ground/version.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Plugin } from 'vite';

// Prebundle every application entry together: Babylon's lazy shaders must not
// trigger a new optimizer generation while an existing page is still loading.
export const optimizedDependencies = [
  '@babylonjs/core/Animations/animationGroup',
  '@babylonjs/core/Buffers/buffer',
  '@babylonjs/core/Cameras/freeCamera',
  '@babylonjs/core/Cameras/camera','@babylonjs/core/Cameras/targetCamera',
  '@babylonjs/core/Culling/boundingInfo',
  '@babylonjs/core/Culling/ray.core',
  '@babylonjs/core/Engines/Extensions/engine.multiview',
  '@babylonjs/core/Engines/constants',
  '@babylonjs/core/Engines/engine',
  '@babylonjs/core/Engines/nullEngine',
  '@babylonjs/core/Engines/shaderStore',
  '@babylonjs/core/Instrumentation/sceneInstrumentation',
  '@babylonjs/core/Lights/Shadows/shadowGenerator',
  '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent',
  '@babylonjs/core/Lights/directionalLight',
  '@babylonjs/core/Lights/hemisphericLight',
  '@babylonjs/core/Loading/sceneLoader',
  '@babylonjs/core/Materials/Textures/baseTexture',
  '@babylonjs/core/Materials/Textures/dynamicTexture',
  '@babylonjs/core/Materials/Textures/internalTexture',
  '@babylonjs/core/Materials/Textures/rawTexture',
  '@babylonjs/core/Materials/Textures/texture',
  '@babylonjs/core/Materials/material',
  '@babylonjs/core/Materials/materialPluginBase',
  '@babylonjs/core/Materials/shaderMaterial',
  '@babylonjs/core/Materials/standardMaterial',
  '@babylonjs/core/Materials/uniformBuffer',
  '@babylonjs/core/Maths/math.color',
  '@babylonjs/core/Maths/math.vector',
  '@babylonjs/core/Meshes/Builders/boxBuilder',
  '@babylonjs/core/Meshes/Builders/cylinderBuilder',
  '@babylonjs/core/Meshes/Builders/linesBuilder',
  '@babylonjs/core/Meshes/Builders/polyhedronBuilder',
  '@babylonjs/core/Meshes/Builders/sphereBuilder',
  '@babylonjs/core/Meshes/abstractMesh',
  '@babylonjs/core/Meshes/geometry',
  '@babylonjs/core/Meshes/mesh',
  '@babylonjs/core/Meshes/mesh.vertexData',
  '@babylonjs/core/Meshes/meshBuilder',
  '@babylonjs/core/Meshes/thinInstanceMesh',
  '@babylonjs/core/Meshes/transformNode',
  '@babylonjs/core/Rendering/edgesRenderer',
  '@babylonjs/core/Rendering/outlineRenderer',
  '@babylonjs/core/Rendering/renderingGroup',
  '@babylonjs/core/Shaders/ShadersInclude/shadowsFragmentFunctions',
  '@babylonjs/core/XR/features/Layers/WebXRProjectionLayer',
  '@babylonjs/core/XR/webXRCamera',
  '@babylonjs/core/XR/webXRManagedOutputCanvas',
  '@babylonjs/core/XR/webXRSessionManager',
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


// Dev-only: the debug map editor (M) saves owner edits into the repository.
// data/overrides keeps the source copy; public/data serves it to the game.
function mapEditsPlugin(): Plugin {
  return {
    name: 'owner-map-edits',
    configureServer(server) {
      server.middlewares.use('/__map-edits', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
        let body = '';
        req.on('data', chunk => { body += chunk; if (body.length > 20e6) req.destroy(); });
        req.on('end', () => {
          try {
            const edits = JSON.parse(body);
            if (edits?.version !== 1 || !Array.isArray(edits.edits)) throw new Error('Invalid edits');
            const text = JSON.stringify(edits, null, 1) + '\n';
            for (const file of ['data/overrides/owner-map-edits.json', 'public/data/owner-map-edits.json']) writeFileSync(new URL('./' + file, import.meta.url), text);
            res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ ok: true, edits: edits.edits.length }));
          } catch (error) { res.statusCode = 400; res.end(String(error)); }
        });
      });
    }
  };
}

const version=groundVersion(),houses=houseVersion(),spawn=/"spawn":\s*(\[[^\]]+\])/.exec(readFileSync('public/data/world.json','utf8'))![1];
export default defineConfig(({ mode,command }) => ({
  // Where the walk begins: its surroundings are asked for before the map of the city is here.
  define:{'import.meta.env.VITE_SPAWN':JSON.stringify(spawn),
    'import.meta.env.VITE_GROUND_PREFIX':JSON.stringify(command==='build'?'ground/'+version+'/':
    existsSync('.local/ground/'+version+'/2025/plan.bin')?'.local/ground/'+version+'/':''),
    'import.meta.env.VITE_HOUSES_PREFIX':JSON.stringify(command==='build'?'houses/'+houses+'/':
    existsSync('.local/houses/'+houses+'/2025/plan.bin')?'.local/houses/'+houses+'/':''),
    'import.meta.env.VITE_CITY_PREFIX':JSON.stringify(command==='build'?'data/city/'+cityVersion()+'/':'')},
  // A forced rebuild changes Vite's browserHash even for the same graph.
  // Give that explicit operation fresh lazy-module URLs too.
  cacheDir: `.local/${mode === 'test' ? 'vitest' : 'vite'}-${dependencyCacheKey}${mode !== 'test' && process.argv.includes('--force') ? '-force-' + Date.now().toString(36) : ''}`,
  optimizeDeps: { include: optimizedDependencies, noDiscovery: true },
  base: './',
  plugins: [mapEditsPlugin()],
  server:{proxy:{'/api/comments':'http://127.0.0.1:8787','/api/photos':'http://127.0.0.1:8787','/api/map-suggestions':'http://127.0.0.1:8787','/api/model-suggestions':'http://127.0.0.1:8787'}},
  preview:{proxy:{'/api/comments':'http://127.0.0.1:8787','/api/photos':'http://127.0.0.1:8787','/api/map-suggestions':'http://127.0.0.1:8787','/api/model-suggestions':'http://127.0.0.1:8787'}},
  // Lays out again the places changed in the map editor; fetched only then.
  worker:{format:'es'},
  build: {
    rollupOptions: {
      input: { game: 'index.html', vr: 'vr/index.html', research: 'research.html', photos:'photos.html', streetLighting:'reports/street-lighting.html' },
      output: { manualChunks: id => /node_modules\/@babylonjs\/core\/(XR\/|.*multiview)/i.test(id) ? 'headset' : /node_modules\/@babylonjs\/(core|loaders)\//.test(id) ? 'babylon' : undefined }
    },
    chunkSizeWarningLimit: 2400
  }
}));
