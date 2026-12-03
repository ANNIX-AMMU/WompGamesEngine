import {Scene, createRenderer, boxModel} from './sdk.js';

(function (root) {
  'use strict';
  const grass = [.34,.52,.32], leaf = [.29,.55,.35], wood = [.54,.35,.22];
  const stone = [.55,.51,.55], ember = [1,.57,.18], ash = [.38,.31,.34];
  const box = (offset, scale, tint, yaw = 0) => ({offset, scale, tint, yaw});
  const ground = tint => box([0,-.29,0], [17,.5,16], tint);
  const road = tint => box([0,-.012,0], [2.1,.04,14], tint);
  const tree = (x,z) => [
    box([x,.64,z], [.26,1.28,.26], wood),
    box([x,1.58,z], [.94,1.05,.94], leaf,.35)
  ];
  const lantern = (x,y,z) => [
    box([x,y-.44,z], [.2,.88,.2], wood),
    box([x,y+.08,z], [.42,.34,.42], ember,.2)
  ];
  const grove = [[-2,1],[-3,-1],[3,-1],[-3,-3],[2,-4],[4,-4]].flatMap(([x,z]) => tree(x,z));
  const trail = [ground(grass), road([.67,.52,.37]), ...grove];
  const bridge = [ground([.22,.42,.51]), ...grove, ...Array.from({length: 12}, (_,i) =>
    box([0,.08,i*.48-3], [2.15,.24,.42], wood))];
  const ruinedKiln = [ground(ash), road([.51,.42,.39]),
    box([0,.28,-2.15], [4.45,.55,2.2], stone),
    box([-1.65,1.14,-2.1], [.75,2.3,1.17], stone),
    box([1.65,1.14,-2.1], [.75,2.3,1.17], stone),
    box([0,2.18,-2.03], [3.6,.56,1.12], stone),
    box([0,.61,-1.44], [.65,.36,.65], ember,.35),
    ...[[-3,-1],[2.7,-1.2],[-2.7,-3],[3.4,-3]].map(([x,z],i) =>
      box([x,.23,z],[.66,.46,.65],stone,i*.5))
  ];
  const hound = [
    box([.12,.68,.15],[1.25,.52,.55],[.38,.19,.16],-.35),
    box([.73,.91,.41],[.54,.51,.46],[.42,.2,.16],-.35),
    box([.89,.96,.65],[.23,.14,.12],ember),
    ...[[-.36,-.25],[-.18,.37],[.49,.04],[.65,.55]].map(([x,z]) =>
      box([x,.31,z],[.2,.62,.2],[.37,.18,.15]))
  ];
  const warden = [
    box([0,1.03,.35],[1.06,1.22,.72],stone,.2),
    box([0,1.82,.4],[.7,.54,.62],ash,.2),
    box([0,1.84,.72],[.46,.12,.08],ember,.2),
    ...[-1,1].flatMap(side => [
      box([side*.68,.87,.36],[.3,.99,.35],stone,.2),
      box([side*.34,.39,.35],[.3,.78,.34],ash,.2)
    ])
  ];
  const dusk = [.37,.30,.38], forest = [.27,.43,.42], kilnSky = [.33,.24,.29];
  const scenes = {
    'Lantern Post': [dusk, [...trail, ...lantern(-1.4,1.2,-.75)]],
    'Fork in the road': [forest, [...trail, ...lantern(.85,.9,-1.55)]],
    'Cinder hound': [forest, [...bridge, ...hound]],
    'Ruined kiln': [kilnSky, ruinedKiln],
    'Kiln warden': [kilnSky, [...ruinedKiln, ...warden]],
    'The ember fades': [[.23,.16,.23], ruinedKiln],
    'Beacon restored': [[.60,.42,.36], [...trail, ...lantern(-1.4,1.75,-.75), ...lantern(1.45,1.2,-2.65)]]
  };

  class EmberScenes {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = createRenderer(canvas);
      this.mesh = this.renderer.loadMesh(boxModel());
      this.texture = this.renderer.createTexture(2, 2, new Uint8Array([
        255,255,245,255, 192,194,184,255, 219,217,208,255, 240,235,228,255
      ]));
    }

    render(name) {
      const [sky, objects] = scenes[name] || scenes['Lantern Post'];
      const tight = name === 'Cinder hound' || name === 'Kiln warden';
      const scene = new Scene({
        eye: tight ? [3.7,2.5,4.5] : [4.9,3.55,6.5],
        target: [0,.65,-.45], sky, fog: [5,17], lightColor: [1,.88,.74]
      });
      for (const object of objects) scene.add(this.mesh, this.texture, object);
      scene.render(this.renderer);
      this.canvas.setAttribute('aria-label', '3D illustration of ' + name);
    }
  }

  root.EmberScenes = EmberScenes;
})(globalThis);

const illustration = document.querySelector('#ember-demo');
const locationPicker = document.querySelector('#ember-location');
try {
  const demo = new EmberScenes(illustration);
  const render = () => demo.render(locationPicker.value);
  locationPicker.addEventListener('change', render);
  render();
} catch (error) {
  document.querySelector('#ember-status').textContent = error.message;
}
