import './graphics.js';

export const HD = Object.freeze({width: 1280, height: 720});
export const {Renderer, boxModel} = globalThis.WompGraphics;

export class Scene {
  constructor({
    eye = [4, 3, 6], target = [0, 0, 0], sky = [.12, .16, .24],
    light = [-.4, .8, .6], lightColor = [1, 1, 1], ambient = .44,
    fog = [12, 32], fov = Math.PI / 3, near = .1, far = 60
  } = {}) {
    this.view = {eye, target, sky, light, lightColor, ambient, fog, fov, near, far};
    this.objects = new Set();
  }

  add(mesh, texture, {
    offset = [0, 0, 0], scale = [1, 1, 1], tint = [1, 1, 1], yaw = 0, shininess = 24
  } = {}) {
    const object = {mesh, texture, offset, scale, tint, yaw, shininess};
    this.objects.add(object);
    return object;
  }

  remove(object) {
    return this.objects.delete(object);
  }

  render(renderer) {
    renderer.begin(this.view);
    for (const object of this.objects) renderer.draw(object.mesh, object.texture, object);
  }
}

export function createRenderer(canvas, {width = HD.width, height = HD.height} = {}) {
  const renderer = new Renderer(canvas);
  try {
    renderer.resize(width, height);
    return renderer;
  } catch (error) {
    renderer.dispose();
    throw error;
  }
}

export const graphicsPresets = Object.freeze({
  Low: Object.freeze({scale: .5, ambient: .58, vignette: 0}),
  Medium: Object.freeze({scale: .75, ambient: .50, vignette: 0}),
  High: Object.freeze({scale: 1, ambient: .44, vignette: 0}),
  Ultra: Object.freeze({scale: 1.5, ambient: .39, vignette: 0}),
  Cinematic: Object.freeze({scale: 2, ambient: .31, vignette: .35})
});

export function applyGraphicsPreset(renderer, scene, name, base = HD) {
  const preset = Object.hasOwn(graphicsPresets, name) && graphicsPresets[name];
  if (!preset) throw new RangeError('Unknown graphics preset.');
  renderer.resize(Math.round(base.width * preset.scale), Math.round(base.height * preset.scale));
  scene.view.ambient = preset.ambient;
  scene.view.vignette = preset.vignette;
}
