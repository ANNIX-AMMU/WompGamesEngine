/** Axis-aligned collision for objects moving on the X/Z ground plane. */
export function overlaps(a, b) {
  return Math.abs(a.x - b.x) < a.halfWidth + b.halfWidth &&
    Math.abs(a.z - b.z) < a.halfDepth + b.halfDepth;
}

/** Move in small steps to prevent crossing thin obstacles in a single frame. */
export function moveBody(body, dx, dz, obstacles) {
  const maxStep = Math.min(body.halfWidth, body.halfDepth);
  if (!(maxStep > 0) || !Number.isFinite(dx) || !Number.isFinite(dz)) {
    throw new RangeError('Movement requires finite distances and positive body extents.');
  }
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / maxStep));
  for (let i = 0; i < steps; i++) {
    for (const [axis, delta] of [['x', dx], ['z', dz]]) {
      const old = body[axis];
      body[axis] += delta / steps;
      if (obstacles.some(obstacle => overlaps(body, obstacle))) body[axis] = old;
    }
  }
}
