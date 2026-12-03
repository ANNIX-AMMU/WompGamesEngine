import {CanvasRenderer, Engine} from './engine.js';
import {WebGLRenderer} from './webgl.js';

const flat = new CanvasRenderer(document.querySelector('#flat'));
let solid;
let cube;
let x = 174;
let angle = 0;

try {
  solid = new WebGLRenderer(document.querySelector('#solid'));
  cube = solid.createMesh(
    [-1,-1,-1, 1,-1,-1, 1,1,-1, -1,1,-1, -1,-1,1, 1,-1,1, 1,1,1, -1,1,1],
    [0,1,2, 0,2,3, 4,5,6, 4,6,7, 0,4,7, 0,7,3, 1,5,6, 1,6,2, 0,1,5, 0,5,4, 3,2,6, 3,6,7]
  );
} catch (error) {
  const status = document.querySelector('#status');
  status.textContent = error.message;
  status.hidden = false;
}

const faceColors = [[.62,.47,.96], [.27,.77,.93], [.42,.82,.57], [1,.58,.43], [.85,.61,.93], [.95,.77,.42]].flatMap(color => [color, color]);
const engine = new Engine({
  update(dt, keys) {
    const direction = Math.sign(keys.axis('KeyA', 'KeyD') + keys.axis('ArrowLeft', 'ArrowRight'));
    x = Math.max(0, Math.min(348, x + direction * 190 * dt));
    angle += dt;
  },
  render() {
    flat.clear('#121827');
    for (let column = 0; column < 400; column += 25) flat.rectangle(column, 0, 1, 260, '#242e49');
    for (let row = 0; row < 260; row += 25) flat.rectangle(0, row, 400, 1, '#242e49');
    flat.rectangle(x, 104, 52, 52, '#b4f3b5');
    if (cube) {
      solid.clear();
      solid.drawMesh(cube, angle, faceColors);
    }
  }
});
const pause = document.querySelector('#pause');
pause.addEventListener('click', () => {
  const running = engine.frame !== null;
  if (running) engine.stop();
  else engine.start();
  pause.textContent = running ? 'Resume demos' : 'Pause demos';
});
window.addEventListener('keydown', event => {
  if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') event.preventDefault();
});
engine.start();
