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
    varying vec3 worldPosition;
    varying vec2 texcoord;
    vec3 rotate(vec3 point) {
      float c = cos(yaw), s = sin(yaw);
      return vec3(c * point.x + s * point.z, point.y, -s * point.x + c * point.z);
    }
    void main() {
      worldPosition = rotate(position * scale) + offset;
      gl_Position = projectionView * vec4(worldPosition, 1.0);
      worldNormal = rotate(normal / scale);
      texcoord = uv;
    }`;
  const fragment = `
    precision mediump float;
    uniform sampler2D surface;
    uniform vec3 tint;
    uniform vec3 light;
    uniform vec3 eye;
    uniform vec3 lightColor;
    uniform vec3 skyColor;
    uniform float ambient;
    uniform vec2 fogRange;
    uniform float shininess;
    uniform float vignette;
    uniform vec2 viewportSize;
    varying vec3 worldNormal;
    varying vec3 worldPosition;
    varying vec2 texcoord;
    void main() {
      vec3 n = normalize(worldNormal);
      vec3 toEye = eye - worldPosition;
      float diffuse = max(dot(n, light), 0.0);
      vec3 reflection = reflect(-light, n);
      float specular = diffuse > 0.0
        ? pow(max(dot(normalize(toEye), reflection), 0.0), shininess) * 0.22
        : 0.0;
      vec3 base = texture2D(surface, texcoord).rgb * tint;
      vec3 lit = base * (vec3(ambient) + lightColor * (1.0 - ambient) * diffuse)
                 + lightColor * specular;
      float fog = smoothstep(fogRange.x, fogRange.y, length(toEye));
      vec2 screen = gl_FragCoord.xy / viewportSize * 2.0 - 1.0;
      float edge = smoothstep(0.35, 1.4, length(screen));
      gl_FragColor = vec4(mix(lit, skyColor, fog) * (1.0 - vignette * edge), 1.0);
    }`;

  const normalize = v => {
    const length = Math.hypot(...v);
    if (!length) throw new RangeError('A camera or light direction cannot have zero length.');
    return v.map(x => x / length);
  };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);

  function cameraMatrix(eye, target, aspect, fov, near, far) {
    const z = normalize(eye.map((value, i) => value - target[i]));
    const x = normalize(cross([0, 1, 0], z));
    const y = cross(z, x);
    const view = [
      x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1
    ];
    const f = 1 / Math.tan(fov / 2);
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
      this.meshes = new Set();
      this.textures = new Set();
      this.program = gl.createProgram();
      const shaders = [compile(gl, gl.VERTEX_SHADER, vertex), compile(gl, gl.FRAGMENT_SHADER, fragment)];
      for (const shader of shaders) gl.attachShader(this.program, shader);
      gl.linkProgram(this.program);
      for (const shader of shaders) gl.deleteShader(shader);
      if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program));
      this.attributes = ['position', 'normal', 'uv'].map(name => gl.getAttribLocation(this.program, name));
      this.uniforms = Object.fromEntries(['projectionView','offset','scale','yaw','surface','tint','light','eye','skyColor','lightColor','ambient','fogRange','shininess','vignette','viewportSize']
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
      const mesh = {positions, elements, count: indices.length};
      this.meshes.add(mesh);
      return mesh;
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
      this.textures.add(texture);
      return texture;
    }

    resize(width, height) {
      const gl = this.gl;
      const [maxWidth, maxHeight] = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
      const maxBuffer = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
      if (![width, height].every(Number.isInteger) || width < 1 || height < 1 ||
          width > Math.min(maxWidth, maxBuffer) || height > Math.min(maxHeight, maxBuffer)) {
        throw new RangeError('Unsupported render resolution.');
      }
      gl.canvas.width = width;
      gl.canvas.height = height;
    }

    releaseMesh(mesh) {
      if (!this.meshes.delete(mesh)) return;
      this.gl.deleteBuffer(mesh.positions);
      this.gl.deleteBuffer(mesh.elements);
    }

    releaseTexture(texture) {
      if (this.textures.delete(texture)) this.gl.deleteTexture(texture);
    }

    dispose() {
      for (const mesh of this.meshes) this.releaseMesh(mesh);
      for (const texture of this.textures) this.releaseTexture(texture);
      this.gl.deleteProgram(this.program);
    }

    begin({
      eye, target, sky, light = [-.4,.8,.6], lightColor = [1,1,1],
      ambient = .44, fog = [60,120], vignette = 0, fov = 2 * Math.PI / 7, near = .1, far = 60
    }) {
      if (!(fov > 0 && fov < Math.PI && near > 0 && far > near && fog[1] > fog[0])) {
        throw new RangeError('Invalid camera or fog range.');
      }
      const {gl, uniforms: u} = this;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(...sky, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.program);
      gl.uniformMatrix4fv(u.projectionView, false, cameraMatrix(eye, target, gl.drawingBufferWidth / gl.drawingBufferHeight, fov, near, far));
      gl.uniform3fv(u.eye, eye);
      gl.uniform3fv(u.skyColor, sky);
      gl.uniform3fv(u.lightColor, lightColor);
      gl.uniform1f(u.ambient, ambient);
      gl.uniform2fv(u.fogRange, fog);
      gl.uniform1f(u.vignette, vignette);
      gl.uniform2f(u.viewportSize, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform3fv(u.light, normalize(light));
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u.surface, 0);
    }

    draw(mesh, texture, {offset, scale, tint, yaw = 0, shininess = 24}) {
      if (!this.meshes.has(mesh) || !this.textures.has(texture)) {
        throw new TypeError('Mesh and texture must belong to this renderer.');
      }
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
      gl.uniform1f(u.shininess, Math.max(1, shininess));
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
