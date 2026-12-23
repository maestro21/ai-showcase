# Soleil Royal · standalone 3D museum exhibit

This standalone web viewer contains a frozen export of the owner's in-development custom Soleil Royal scene. The model was exported directly from the running local preview on 2026-12-24 (updated balcony arch alignment), not from a historical scan, and is shared as a demonstration of the owner's game art. Exterior visible geometry retained; hidden sails/wake, interiors, gameplay and other project data are not included. Animated shaders and water from the original application are intentionally omitted. Viewer lighting is a new static presentation setup, so its rendering can differ from the original game view. No game repository or third-party archival scan is bundled. Ship model and textures: owner's project assets, published only for viewing in the approved exhibit; no reuse license is granted here.

## Usage
Serve the directory over static HTTP (for example `python -m http.server 8932` from the directory). The viewer uses local files only. Orbit with one finger, pinch for zoom, select stern/bow/side/top, or choose deck mode and step arrows for a camera-level excursion. Deck mode does not simulate physics, collision or a player avatar. The embedded model is 43.28 MB, so first loading is best on Wi-Fi. A WebGL-capable browser is required.

## Files & credits
- `index.html`: independent HTML/Three.js visitor viewer, no game code.
- `soleil-royal.glb`: 269 exported mesh/line nodes, with image data embedded. Lossless geometry compression via EXT_meshopt_compression; original material texture resolution capped at 2048 pixels. The 978 compressed buffer views were round-trip verified byte-for-byte before use. `GLTFLoader` + local decoder are required for opening the GLB.
- `vendor/`: Three.js by its contributors (MIT; see LICENSE) and Meshoptimizer by Arseny Kapoulkine (MIT; see MESHOPT-LICENSE.md). No runtime CDN or paid API.

QA: desktop Chrome emulating 390×844 mobile dimensions successfully loaded the compressed model and exercised side, stern and deck views. This is not a benchmark on a physical low-end handset. No raw game source, build system, private reference documents or credentials are present.

