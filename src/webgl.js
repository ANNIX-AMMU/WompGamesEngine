const vertexSource = `
attribute vec3 position;
uniform float angle;
uniform float aspect;
void main() {
  float c = cos(angle);
  float s = sin(angle);
  vec3 rotated = vec3(c * position.x + s * position.z, position.y,
                      -s * position.x + c * position.z);
  float y = 0.866 * rotated.y - 0.5 * rotated.z;
  float depth = 0.5 * rotated.y + 0.866 * rotated.z + 4.5;
  gl_Position = vec4(2.0 * rotated.x / aspect, 2.0 * y,
                    1.02 * depth - 0.2, depth);
}`;
const fragmentSource = `
precision mediump float;
uniform vec3 tint;
void main() { gl_FragColor = vec4(tint, 1.0); }`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

export class WebGLRenderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl');
    if (!gl) throw new Error('WebGL is unavailable.');
    this.gl = gl;
    this.program = gl.createProgram();
    const shaders = [compile(gl, gl.VERTEX_SHADER, vertexSource),
                     compile(gl, gl.FRAGMENT_SHADER, fragmentSource)];
    for (const shader of shaders) gl.attachShader(this.program, shader);
    gl.linkProgram(this.program);
    for (const shader of shaders) gl.deleteShader(shader);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(this.program));
    }

    this.position = gl.getAttribLocation(this.program, 'position');
    this.angle = gl.getUniformLocation(this.program, 'angle');
    this.aspect = gl.getUniformLocation(this.program, 'aspect');
    this.tint = gl.getUniformLocation(this.program, 'tint');
    gl.enable(gl.DEPTH_TEST);
  }

  createMesh(vertices, indices) {
    const gl = this.gl;
    const positions = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positions);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    const elements = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    return {positions, elements, count: indices.length};
  }

  clear() {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0.07, 0.09, 0.15, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  drawMesh(mesh, angle, faceColors) {
    const gl = this.gl;
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.positions);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.elements);
    gl.enableVertexAttribArray(this.position);
    gl.vertexAttribPointer(this.position, 3, gl.FLOAT, false, 0, 0);
    gl.uniform1f(this.angle, angle);
    gl.uniform1f(this.aspect, gl.drawingBufferWidth / gl.drawingBufferHeight);
    for (let start = 0; start < mesh.count; start += 3) {
      gl.uniform3fv(this.tint, faceColors[Math.floor(start / 3) % faceColors.length]);
      gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, start * 2);
    }
  }
}
