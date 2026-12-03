export const humanoidNames = Object.freeze([
  'Human female', 'Human male', 'Vampire female', 'Vampire male', 'Human female skeleton'
]);

function sphereModel() {
  const vertices = [], indices = [];
  const rings = 24, segments = 32;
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

// Cross sections run from the waist to the collar. Each ring follows the
// chest depth and shoulder width independently.
function torsoModel() {
  const sections = [
    [-.50,.34,.32],[-.43,.40,.40],[-.22,.37,.41],[0,.42,.47],
    [.18,.48,.50],[.32,.50,.46],[.39,.47,.41],[.45,.30,.34],[.50,.15,.23]
  ];
  const vertices = [], indices = [];
  const segments = 40;
  for (const [row, [y, width, depth]] of sections.entries()) {
    const prev = sections[Math.max(0, row - 1)];
    const next = sections[Math.min(sections.length - 1, row + 1)];
    for (let col = 0; col <= segments; col++) {
      const angle = 2 * Math.PI * col / segments;
      const c = Math.cos(angle), s = Math.sin(angle);
      const nx = c / width, nz = s / depth;
      const ny = -(nx*c*(next[1]-prev[1])+nz*s*(next[2]-prev[2]))/(next[0]-prev[0]);
      const length = Math.hypot(nx,ny,nz);
      vertices.push(width*c,y,depth*s,nx/length,ny/length,nz/length,col/segments,y+.5);
      if (row && col) {
        const d = row*(segments+1)+col, a = d-segments-2;
        indices.push(a,d-1,d,a,d,a+1);
      }
    }
  }
  return {vertices, indices};
}

function skeletonBones() {
  const vertices = [], indices = [];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = v => v.map(value => value / Math.hypot(...v));
  function bone(start, end, radius, endRadius = radius) {
    const axis = unit(end.map((value, i) => value - start[i]));
    const u = unit(cross(axis, Math.abs(axis[1]) > .9 ? [1,0,0] : [0,1,0]));
    const v = cross(axis, u);
    const first = vertices.length / 8;
    const sides = 8;
    for (const [center, width, height] of [[start,radius,0],[end,endRadius,1]]) {
      for (let i = 0; i < sides; i++) {
        const a = 2 * Math.PI * i / sides;
        const n = u.map((value,j) => value * Math.cos(a) + v[j] * Math.sin(a));
        vertices.push(...center.map((value,j) => value + n[j] * width), ...n, i/sides, height);
      }
    }
    for (let i = 0; i < sides; i++) {
      const a = first + i, b = first + (i+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
    for (let i = 1; i < sides - 1; i++) {
      indices.push(first, first+i+1, first+i, first+sides, first+sides+i, first+sides+i+1);
    }
  }
  for (let i = 0; i < 18; i++) {
    const y = 1.42 + i*.049;
    const z = -.14 + .035*Math.cos(i*.34);
    bone([0,y,z],[0,y+.038,z], i < 6 ? .065 : .052);
  }
  bone([0,1.91,.21],[0,2.31,.18],.032,.045);
  for (const side of [-1,1]) {
    const x = value => side*value;
    bone([x(.05),2.29,.15],[x(.34),2.31,-.08],.033);
    bone([x(.34),2.30,-.16],[x(.16),1.99,-.22],.055,.037);
    bone([x(.37),2.27,0],[x(.50),1.83,0],.048,.043);
    bone([x(.48),1.83,.037],[x(.53),1.43,.08],.027,.028);
    bone([x(.52),1.83,-.035],[x(.58),1.43,.015],.029,.021);
    for (let i=0;i<4;i++) {
      const d=(i-1.5)*.027;
      bone([x(.55)+d,1.43,.046],[x(.58)+d,1.27,.065],.012,.009);
    }
    bone([x(.53),1.42,.063],[x(.49),1.33,.095],.013,.009);
    bone([x(.20),1.44,-.01],[x(.40),1.32,-.03],.084,.072);
    bone([x(.40),1.32,-.03],[x(.23),1.17,.025],.072,.062);
    bone([x(.23),1.17,.025],[x(.03),1.26,.12],.053,.039);
    bone([x(.27),1.28,0],[x(.19),.73,.015],.065,.055);
    bone([x(.18),.73,.015],[x(.19),.17,.007],.049,.039);
    bone([x(.235),.69,-.035],[x(.24),.18,-.02],.023,.019);
    bone([x(.19),.17,.007],[x(.19),.085,.17],.042,.044);
    for (let toe=0;toe<5;toe++) {
      const spread=(toe-2)*.026;
      bone([x(.19)+spread,.085,.16],[x(.19)+spread,.071,.29-toe*.012],.014,.010);
    }

    for (let rib=0;rib<12;rib++) {
      const y = 2.25 - rib*.048;
      const width = .12 + .175*Math.sin(Math.PI*(rib+1)/14);
      const reach = rib >= 10 ? Math.PI*.64 : Math.PI*.94;
      const point = angle => [x(width*Math.sin(angle)), y-.07*Math.sin(angle/2), -.15+.19*(1-Math.cos(angle))];
      for (let step=0;step<10;step++) {
        bone(point(reach*step/10),point(reach*(step+1)/10),rib<10 ? .013 : .01);
      }
    }
  }
  return {vertices, indices};
}

export function createHumanoidKit(renderer) {
  const round = renderer.loadMesh(sphereModel());
  const torso = renderer.loadMesh(torsoModel());
  let bones;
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
    if (name === 'Human female skeleton') {
      const ivory = [.89,.83,.69], socket = [.16,.13,.11];
      if (!bones) bones = renderer.loadMesh(skeletonBones());
      part([0,0,0], [1,1,1], ivory, bones);
      part([0,2.65,-.02],[.43,.48,.40],ivory);
      part([0,2.47,.09],[.29,.22,.26],ivory);
      part([0,2.39,.086],[.26,.087,.23],ivory);
      part([0,2.44,.211],[.18,.032,.021],socket);
      part([0,2.49,.232],[.058,.082,.030],socket);
      for (const side of [-1,1]) {
        part([side*.095,2.592,.192],[.110,.084,.046],socket);
        part([side*.115,2.516,.172],[.125,.044,.082],ivory);
        part([side*.21,1.42,-.07],[.35,.26,.31],ivory);
        part([side*.19,.73,.058],[.108,.12,.091],ivory);
      }
      return () => pieces.forEach(piece => scene.remove(piece));
    }
    const shoulders = female ? .75 : .91;
    const hips = female ? .69 : .64;

    part([0, 1.48, 0], [hips, .42, .44], trousers);
    part([0, 1.86, 0], [shoulders, .83, .49], cloth, torso);
    part([0, 1.52, .01], [hips * .94, .10, .47], [.37,.25,.18]);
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
        part([side * .24, 2.12, -.19], [.16,.50,.13], [.57,.095,.19], round, side*.3);
      }
    }
    if (vampire) part([0, 1.32, -.28], [shoulders, 1.5,.09], [.38,.06,.145]);
    return () => pieces.forEach(piece => scene.remove(piece));
  }

  return {add};
}
