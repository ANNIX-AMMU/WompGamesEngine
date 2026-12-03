/** Rendering-independent round state for a timed collection game. */
export class CollectionRound {
  constructor(targets, duration) {
    if (!Number.isInteger(targets) || targets < 1 || !Number.isFinite(duration) || duration <= 0) {
      throw new RangeError('A round needs at least one target and a positive duration.');
    }
    this.targets = targets;
    this.duration = duration;
    this.reset();
  }

  reset() {
    this.collected = new Set();
    this.remaining = this.duration;
    this.state = 'playing';
  }

  tick(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Invalid elapsed time.');
    if (this.state !== 'playing') return;
    this.remaining = Math.max(0, this.remaining - seconds);
    if (this.remaining === 0) this.state = 'lost';
  }

  collect(index) {
    if (this.state !== 'playing' || !Number.isInteger(index) ||
        index < 0 || index >= this.targets || this.collected.has(index)) return false;
    this.collected.add(index);
    if (this.collected.size === this.targets) this.state = 'won';
    return true;
  }
}
