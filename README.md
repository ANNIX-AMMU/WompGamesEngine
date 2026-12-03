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

## Native Vulkan renderer for Windows x64

The DLL records a colored, depth-tested 3D cube into a host application's Vulkan
render pass. The host owns the Vulkan device, render pass, command submission and
presentation. Use a subpass with one color attachment, a depth attachment, and
single-sample rendering.

1. Call `womp_create` with the host device, `vkGetDeviceProcAddr`, and the target render pass.
2. Inside that subpass, call `womp_draw_cube` with a Vulkan clip-space model-view-projection matrix.
3. Wait for submissions that use the renderer before calling `womp_destroy`.

To build, install Python 3.11+, Zig 0.14.1, glslangValidator 12, and Vulkan-Headers
1.3.296. Run this from the repository root:

```sh
python3 native/build.py --headers /path/to/Vulkan-Headers/include \
  --revision "$(git rev-parse HEAD)" --out dist/windows-x64
(cd dist/windows-x64 && sha256sum -c SHA256SUMS)
```

The output includes the DLL, MinGW import library, C header, and unsigned build
provenance with the source revision, input and output hashes, and tool versions.
The DLL has no Vulkan loader dependency at link time.

### Textured scene renderer

`src/graphics.js` exposes `WompGraphics.Renderer`. Load an indexed triangle
mesh with `loadMesh({vertices, indices})` or pass the same data as a JSON
string. Each vertex contains position XYZ, normal XYZ and UV. Indices are
unsigned 16-bit values. Use `createTexture` with RGBA pixels, call `begin`
with a camera eye and target plus sky and directional light colors, then
`draw` each mesh with its translation, scale, tint and yaw. The scene picker
demonstrates rendering the Ember Road environments. The native Vulkan DLL
continues to expose its cube renderer as a separate backend.

### Graphics SDK

The HD scene renders at 1280 × 720 (921,600 pixels). The canvas can scale
to fit the page while retaining that internal resolution. Import the SDK
from `src/sdk.js` in a browser JavaScript module:

```js
import { Scene, boxModel, createRenderer } from './src/sdk.js';

const renderer = createRenderer(document.querySelector('canvas'));
const scene = new Scene({ eye: [4, 3, 6], fog: [8, 24] });
const mesh = renderer.loadMesh(boxModel());
const texture = renderer.createTexture(1, 1, new Uint8Array([255, 255, 255, 255]));
const cube = scene.add(mesh, texture, { tint: [.3, .7, 1], shininess: 32 });
scene.render(renderer);

// Later, update the scene object and render again.
cube.yaw = Math.PI / 4;
scene.render(renderer);
```

Use `renderer.resize(width, height)` to change the render resolution.
The scene supports configurable field of view, clipping distances,
ambient lighting, directional light color, and distance fog. Remove objects
with `scene.remove`. Release resources when they are no longer used with
`releaseMesh`, `releaseTexture`, or `dispose` to release everything owned
by the renderer. Meshes and textures belong to the renderer that created them.

## Create and publish a game

Use the project tool with Python 3.9 or newer:

```sh
python3 tools/womp.py init my-game --title "My Womp Game"
python3 tools/womp.py check my-game
python3 tools/womp.py build my-game --out my-game-web
python3 -m http.server 8000 --directory my-game-web
```

Open `http://localhost:8000`. The starter project renders at 1280 × 720 and
includes a 3D scene, a fixed-step game loop, and arrow-key or WASD movement.
Edit `src/game.js` for game logic, `womp.json` for the title and render
resolution, and place game assets under `assets/`. Each project includes a
local copy of the runtime. Export to a new directory and deploy its contents
to a static web host.

This workflow exports browser games. The separately built Vulkan DLL exposes
a native rendering API for host applications.

The starter uses `Keyboard.movement()` for normalized WASD and arrow-key
input and `moveBody(body, dx, dz, obstacles)` for X/Z collision and wall
sliding. The orange obstacle is a working example. Bodies use center
coordinates and half-extents. The collision module is designed for
axis-aligned obstacles.

### Gameplay loop

The starter is a 30-second timed collection game. Its fixed-step update
moves the player, checks obstacles, and collects sparks. The
`CollectionRound` core handles time, unique pickups, victory, timeout,
and reset independently of WebGL. Replay restores the player and pickups.

### Humanoid models

The model viewer lets you switch between human female, human male, vampire
female, and vampire male presets and orbit the camera. The models are
stylized 3D meshes. Vampires have pale skin, red eyes, fangs, and a cloak.
New game projects include `src/womp/humanoids.js`.

Create a kit with `createHumanoidKit(renderer)`, then call
`kit.add(scene, "Vampire female", [0, 0, 0])`. The call returns a function
that removes the character from the scene. Models are static and share mesh
buffers within each kit.

The **Human female skeleton** preset is a static, anatomy-inspired game
model with a skull and jaw, vertebrae, rib cage, pelvis, and separate limb,
hand, and foot bones. Inspect it using the same model viewer and orbit
control, or add it to a scene by name with the humanoid kit.

The model viewer offers **Low**, **Medium**, **High**, **Ultra**, and
**Cinematic** graphics. The presets adjust framebuffer resolution and
ambient lighting. Cinematic adds a vignette. Use
`applyGraphicsPreset(renderer, scene, name, baseResolution)` from
`src/sdk.js` to apply one in a game.
