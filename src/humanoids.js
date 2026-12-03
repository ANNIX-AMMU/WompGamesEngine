import { boxModel } from './sdk.js';

export const humanoidNames = Object.freeze([
  'Human female', 'Human male', 'Vampire female', 'Vampire male'
]);

function sphereModel() {
  const vertices = [], indices = [];
  const rings = 12, segments = 16;
  for (let ring = 0; ring <= rings; ring++) {
    const polar = Math.PI * ring / rings;
    for (let segment = 0; segment <= segments; segment++) {
      const angle = 2 * Math.PI * segment / segments;
      const normal = [Math.sin(polar) * Math.cos(angle), Math.cos(polar),
                      Math.sin(polar) * Math.sin(angle)];
      vertices.push(...normal.map(value => value * .5), ...normal,
        segment / segments, 1 - ring / rings);
      if (segment === segments || ring === rings) continue;
      const a = ring * (segments + 1) + segment;
      const b = a + segments + 1;
      if (ring > 0) indices.push(a, a + 1, b);
      if (ring < rings - 1) indices.push(a + 1, b + 1, b);
    }
  }
  return {vertices, indices};
}

export function createHumanoidKit(renderer) {
  const round = renderer.loadMesh(sphereModel());
  const square = renderer.loadMesh(boxModel());
  const texture = renderer.createTexture(1, 1, new Uint8Array([255, 255, 255, 255]));

  function add(scene, name, origin = [0, 0, 0]) {
    if (!humanoidNames.includes(name)) throw new RangeError('Unknown humanoid model.');
    const vampire = name.startsWith('Vampire');
    const female = name.endsWith('female');
    const skin = vampire ? [.78, .78, .88] : female ? [.78, .53, .40] : [.68, .44, .31];
    const hair = vampire ? [.12, .07, .14] : female ? [.33, .16, .09] : [.20, .13, .09];
    const cloth = vampire ? [.28, .08, .20] : female ? [.23, .55, .43] : [.26, .45, .66];
    const trousers = vampire ? [.13, .11, .19] : [.23, .25, .34];
    const boot = [.15, .12, .16];
    const pieces = [];
    const part = (offset, scale, tint, mesh = round, yaw = 0) => {
      pieces.push(scene.add(mesh, texture, {
        offset: offset.map((value, i) => value + origin[i]), scale, tint, yaw
      }));
    };
    const shoulders = female ? .75 : .91;
    const hips = female ? .69 : .64;

    part([0, 1.48, 0], [hips, .42, .44], trousers);
    part([0, 1.86, 0], [shoulders, .83, .49], cloth);
    part([0, 1.52, .01], [hips * .94, .10, .47], [.37,.25,.18], square);
    part([0, 2.29, 0], [.23, .32, .25], skin);
    part([0, 2.60, 0], [.51, .65, .47], skin);
    part([0, 2.46, .09], [.37, .28, .34], skin);
    part([0, 2.85, -.045], [.53, .25, .49], hair);
    part([0, female ? 2.56 : 2.70, -.18],
      [.52, female ? .72 : .38, .22], hair);
    part([0, 2.56, .24], [.09, .12, .11], skin);
    part([0, 2.43, .236], [.17, .038, .035], vampire ? [.44,.1,.18] : [.49,.24,.21]);

    for (const side of [-1, 1]) {
      const leg = side * hips * .28;
      const arm = side * shoulders * .59;
      part([leg, 1.05, 0], [.31, .75, .34], trousers);
      part([leg, .53, 0], [.25, .62, .28], trousers);
      part([leg, .15, .09], [.27, .29, .51], boot);
      part([arm, 1.92, 0], [.28, .51, .32], cloth);
      part([arm * 1.14, 1.55, .01], [.20, .42, .21], skin);
      part([arm * 1.16, 1.28, .03], [.18, .23, .20], skin);
      part([side * .236, 2.60, -.01], [.11, .18, .13], skin);
      part([side * .10, 2.62, .212], [.117, .052, .052], [.95,.92,.87]);
      part([side * .095, 2.62, .237], [.044, .044, .026],
        vampire ? [.69,.055,.10] : [.14,.13,.17]);
      if (vampire) {
        part([side * .055, 2.409, .26], [.025,.067,.024], [1,.97,.88]);
        part([side * .24, 2.12, -.19], [.16,.50,.13], [.57,.095,.19], square, side*.3);
      }
    }
    if (vampire) part([0, 1.32, -.28], [shoulders, 1.5,.09], [.38,.06,.145], square);
    return () => pieces.forEach(piece => scene.remove(piece));
  }

  return {add};
}
