export class Keyboard {
  constructor(target) {
    this.keys = new Set();
    target.addEventListener('keydown', event => this.keys.add(event.code));
    target.addEventListener('keyup', event => this.keys.delete(event.code));
    target.addEventListener('blur', () => this.keys.clear());
  }

  movement() {
    const x = Math.sign(this.axis('ArrowLeft', 'ArrowRight') + this.axis('KeyA', 'KeyD'));
    const z = Math.sign(this.axis('ArrowUp', 'ArrowDown') + this.axis('KeyW', 'KeyS'));
    const length = Math.hypot(x, z) || 1;
    return {x: x / length, z: z / length};
  }

  axis(negative, positive) {
    return Number(this.keys.has(positive)) - Number(this.keys.has(negative));
  }
}

export class Engine {
  constructor(scene) {
    this.scene = scene;
    this.input = new Keyboard(window);
    this.frame = null;
  }

  start() {
    if (this.frame !== null) return;
    const step = 1 / 60;
    let previous;
    let pending = 0;
    const tick = now => {
      this.frame = requestAnimationFrame(tick);
      pending += Math.min((now - (previous ?? now)) / 1000, 0.1);
      previous = now;
      while (pending >= step) {
        this.scene.update(step, this.input);
        pending -= step;
      }
      this.scene.render();
    };
    this.frame = requestAnimationFrame(tick);
  }

  stop() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }
}

export class CanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    if (!this.context) throw new Error('Canvas 2D is unavailable.');
  }

  clear(color) {
    this.rectangle(0, 0, this.canvas.width, this.canvas.height, color);
  }

  rectangle(x, y, width, height, color) {
    this.context.fillStyle = color;
    this.context.fillRect(x, y, width, height);
  }
}
