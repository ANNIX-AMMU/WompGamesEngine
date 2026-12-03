(function (root) {
  'use strict';

  const vertex = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    uniform mat4 projectionView;
    uniform vec3 offset;
    uniform vec3 scale;
    uniform float yaw;
    varying vec3 worldNormal;
    varying vec2 texcoord;
    vec3 rotate(vec3 point) {
      float c = cos(yaw), s = sin(yaw);
      return vec3(c * point.x + s * point.z, point.y, -s * point.x + c * point.z);
    }
    void main() {
      gl_Position = projectionView * vec4(rotate(position * scale) + offset, 1.0);
      worldNormal = rotate(normal / scale);
      texcoord = uv;
    }`;
  const fragment = `
    precision mediump float;
    uniform sampler2D surface;
    uniform vec3 tint;
    uniform vec3 light;
    varying vec3 worldNormal;
    varying vec2 texcoord;
    void main() {
      float diffuse = max(dot(normalize(worldNormal), light), 0.0);
      gl_FragColor = vec4(texture2D(surface, texcoord).rgb * tint * (0.44 + 0.56 * diffuse), 1.0);
    }`;

  const normalize = v => {
    const length = Math.hypot(...v);
    if (!length) throw new RangeError('A camera or light direction cannot have zero length.');
    return v.map(x => x / length);
  };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);

  function cameraMatrix(eye, target, aspect) {
    const z = normalize(eye.map((value, i) => value - target[i]));
    const x = normalize(cross([0, 1, 0], z));
    const y = cross(z, x);
    const view = [
      x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
    ];
    const f = 1 / Math.tan(Math.PI / 7);
    const near = .1, far = 60;
    const projection = [f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0];
    return new Float32Array(view.map((_, i) => {
      const column = Math.floor(i / 4) * 4;
      const row = i % 4;
      return view.slice(column, column + 4).reduce((sum, value, k) => sum + projection[k*4+row]*value, 0);
    }));
  }

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  class Renderer {
    constructor(canvas) {
      const gl = canvas.getContext('webgl', {antialias: true, alpha: false});
      if (!gl) throw new Error('WebGL is unavailable.');
      this.gl = gl;
      this.program = gl.createProgram();
      const shaders = [compile(gl, gl.VERTEX_SHADER, vertex), compile(gl, gl.FRAGMENT_SHADER, fragment)];
      for (const shader of shaders) gl.attachShader(this.program, shader);
      gl.linkProgram(this.program);
      for (const shader of shaders) gl.deleteShader(shader);
      if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program));
      this.attributes = ['position', 'normal', 'uv'].map(name => gl.getAttribLocation(this.program, name));
      this.uniforms = Object.fromEntries(['projectionView','offset','scale','yaw','surface','tint','light']
        .map(name => [name, gl.getUniformLocation(this.program, name)]));
      gl.enable(gl.DEPTH_TEST);
    }

    loadMesh(model) {
      const {vertices, indices} = typeof model === 'string' ? JSON.parse(model) : model;
      if (!Array.isArray(vertices) || !vertices.length || vertices.length % 8 ||
          vertices.some(value => !Number.isFinite(value)) ||
          !Array.isArray(indices) || !indices.length || indices.length % 3 ||
          indices.some(i => !Number.isInteger(i) || i < 0 || i > 65535 || i >= vertices.length / 8)) {
        throw new TypeError('Expected indexed triangles with position, normal and UV per vertex.');
      }
      const gl = this.gl;
      const positions = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, positions);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
      const elements = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
      return {positions, elements, count: indices.length};
    }

    createTexture(width, height, rgba) {
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
          !(rgba instanceof Uint8Array) || rgba.length !== width * height * 4) {
        throw new TypeError('Expected RGBA texture data matching the supplied dimensions.');
      }
      const gl = this.gl;
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
      for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
      return texture;
    }

    begin({eye, target, sky, light = [-.4,.8,.6]}) {
      const {gl, uniforms: u} = this;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(...sky, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.program);
      gl.uniformMatrix4fv(u.projectionView, false, cameraMatrix(eye, target, gl.drawingBufferWidth / gl.drawingBufferHeight));
      gl.uniform3fv(u.light, normalize(light));
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u.surface, 0);
    }

    draw(mesh, texture, {offset, scale, tint, yaw = 0}) {
      const {gl, uniforms: u} = this;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.positions);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.elements);
      this.attributes.forEach((location, index) => {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, index === 2 ? 2 : 3, gl.FLOAT, false, 32, [0,12,24][index]);
      });
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform3fv(u.offset, offset);
      gl.uniform3fv(u.scale, scale);
      gl.uniform3fv(u.tint, tint);
      gl.uniform1f(u.yaw, yaw);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  function boxModel() {
    const vertices = [], indices = [];
    for (const normal of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
      const right = cross(Math.abs(normal[1]) ? [0,0,1] : [0,1,0], normal);
      const up = cross(normal, right);
      const first = vertices.length / 8;
      for (const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
        vertices.push(...normal.map((n,i) => n*.5 + (u-.5)*right[i] + (v-.5)*up[i]), ...normal, u, v);
      }
      indices.push(first, first+1, first+2, first, first+2, first+3);
    }
    return {vertices, indices};
  }

  root.WompGraphics = {Renderer, boxModel};
})(globalThis);
