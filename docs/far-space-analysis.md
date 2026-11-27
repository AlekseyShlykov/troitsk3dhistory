# Far Space reference analysis

Read-only reference: `/Users/AlekseiShlykov/Far Space`. No files in that project were edited.

Inspected:

- `package.json`: Babylon.js 8.26 / TypeScript / Vite, a suitable static browser stack.
- `src/game/PlayerController.ts`: exponential speed smoothing, ellipsoid movement collision, third-person view, cached solid collision bounds, ray/bounds camera obstruction, shortest-angle turns and detailed ladder/weapon behavior.
- `src/game/RiggedCharacterAsset.ts`: GLB asset containers, required clip aliases, skeleton validation, shared source caches, per-instance animation groups and weighted transitions.
- `assets/characters/README.md`: current soldier/jumper assets are project-owner supplied; an older rig uses CC0 Quaternius motion. This is insufficient to assume a general open license for the soldier's geometry/clothes.
- `scripts/blender/rig_soldier.py`: a useful pattern for offline CPU asset preparation and preserving original assets, but its geometry fitting and military model are outside this project's civilian scope.

Applied design patterns: frame-independent exponential smoothing, a validated skinned GLB, shared geometry/materials and geometric camera clearance. The implementation here is independent and smaller. It uses a new CC0 civilian asset, one shared temporal dataset and a static runtime.

Changed movement design: Far Space couples camera/character heading and uses A/D to rotate outside aiming. This project implements normalized camera-relative WASD, turns the model toward its actual movement direction and preserves an independently orbiting camera. Collider footprints are read from actual OSM geometry instead of project-specific level boxes.

The original scene's ladder, weapon, combat, interior and science-fiction systems were not carried into the walking simulator. Nature assets were not copied either; current environment assets and textures are procedural originals.
