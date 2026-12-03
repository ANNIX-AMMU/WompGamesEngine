import { Scene, createRenderer, applyGraphicsPreset, graphicsPresets } from './sdk.js';
import { createHumanoidKit, humanoidNames } from './humanoids.js';

const canvas = document.querySelector('#humanoid-canvas');
const picker = document.querySelector('#humanoid-picker');
const orbit = document.querySelector('#humanoid-orbit');
const quality = document.querySelector('#humanoid-quality');
for (const name of Object.keys(graphicsPresets)) quality.add(new Option(name));
quality.value = 'High';
for (const name of humanoidNames) picker.add(new Option(name));

try {
  const renderer = createRenderer(canvas, {width: 640, height: 440});
  const models = createHumanoidKit(renderer);
  const scene = new Scene({ target: [0, 1.48, 0], sky: [.13,.12,.20] });
  let remove;
  function render() {
    const radians = Number(orbit.value) * Math.PI / 180;
    scene.view.eye = [Math.sin(radians)*4.2, 2, Math.cos(radians)*4.2];
    scene.render(renderer);
  }
  function select() {
    if (remove) remove();
    remove = models.add(scene, picker.value);
    render();
  }
  picker.addEventListener('change', select);
  orbit.addEventListener('input', render);
  quality.addEventListener('change', () => {
    const status = document.querySelector('#humanoid-status');
    try {
      applyGraphicsPreset(renderer, scene, quality.value, {width: 640, height: 440});
      render();
      status.textContent = canvas.width + ' × ' + canvas.height;
    } catch (error) {
      status.textContent = error.message;
    }
  });
  select();
} catch (error) {
  document.querySelector('#humanoid-status').textContent = error.message;
}
