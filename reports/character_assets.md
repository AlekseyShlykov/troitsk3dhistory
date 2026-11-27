# Character assets

Integrated CC0 Quaternius civilian, 10500 triangles, 31 bones, authored Idle, Run, Walk skeletal clips. Runtime scale is normalized to 1.75 m. Clothing is muted sweatshirt/trousers; source remains unchanged.

The Blender pipeline welds imported flat-normal seams before subdivision, preserves weights and exports only locomotion clips. A browser-found seam defect was fixed and visually retested. Meshes are not constructed from visible primitive limbs.

Animation loops use continuous weighted blending, gait synchronization and speed scaling. Smooth acceleration/deceleration covers start and stop; character root rotation covers turns. Dedicated authored start/stop/turn clips and higher realism remain future work. This limitation is not represented as a completed animation library.

Far Space's controller, rig loader and camera were inspected read-only. No soldier or science-fiction assets were copied. See docs/far-space-analysis.md.
