# WompGamesEngine

A dependency-free browser engine prototype with Canvas 2D and WebGL 3D rendering.

## Run the demos

From the repository root, run `python3 -m http.server 8000` and open
`http://localhost:8000`. Use A/D or the arrow keys to move the 2D square.
The 3D demo renders a rotating indexed cube with depth testing.

## Engine modules

- `src/engine.js` contains the fixed-step update loop, keyboard input, and Canvas 2D renderer.
- `src/webgl.js` uploads indexed meshes and renders colored triangles with a perspective projection.
- `src/demo.js` shows how to implement a scene with `update(dt, input)` and `render()`.

The prototype targets browsers. The 3D renderer currently uses a fixed camera
and a single-axis mesh rotation.
