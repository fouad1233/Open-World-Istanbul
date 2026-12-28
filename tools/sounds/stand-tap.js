/** Runs on the audio thread: hands every block that leaves the desk to the page, and tells how far the clock lags behind real time. */
class Tap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.l = new Float32Array(4096);
    this.r = new Float32Array(4096);
    this.n = 0;
    this.from = 0;
  }
  process([input]) {
    if (!this.n) this.from = currentFrame;
    const l = input[0];
    if (l) this.l.set(l, this.n);
    else this.l.fill(0, this.n, this.n + 128);
    const r = input[1] ?? l;
    if (r) this.r.set(r, this.n);
    else this.r.fill(0, this.n, this.n + 128);
    this.n += 128;
    if (this.n === 4096) {
      this.port.postMessage({ frame: this.from, wall: Date.now(), l: this.l, r: this.r }, [this.l.buffer, this.r.buffer]);
      this.l = new Float32Array(4096);
      this.r = new Float32Array(4096);
      this.n = 0;
    }
    return true;
  }
}
registerProcessor('tap', Tap);
