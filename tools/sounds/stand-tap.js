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

/** Loudness of one bus in steps of 10 ms: power after the K weighting of BS.1770 (coefficients for any sample rate as in libebur128). */
class Ear extends AudioWorkletProcessor {
  constructor({ processorOptions: { bus } }) {
    super();
    this.bus = bus;
    let k = Math.tan((Math.PI * 1681.974450955533) / sampleRate), q = 0.7071752369554196, a = 1 + k / q + k * k;
    const h = 10 ** (3.999843853973347 / 20), b = h ** 0.4996667741545416;
    this.shelf = [(h + (b * k) / q + k * k) / a, (2 * (k * k - h)) / a, (h - (b * k) / q + k * k) / a, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a];
    k = Math.tan((Math.PI * 38.13547087602444) / sampleRate);
    q = 0.5003270373238773;
    a = 1 + k / q + k * k;
    this.high = [1, -2, 1, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a];
    this.state = [new Float64Array(8), new Float64Array(8)];
    this.step = Math.round(sampleRate / 100);
    this.sum = this.n = 0;
    this.out = [];
    this.from = currentFrame;
  }
  process([input]) {
    for (let i = 0; i < 128; i++) {
      for (let c = 0; c < 2; c++) {
        const s = this.state[c], x = (input[c] ?? input[0])?.[i] ?? 0, [b0, b1, b2, a1, a2] = this.shelf, [c0, c1, c2, d1, d2] = this.high;
        const y = b0 * x + b1 * s[0] + b2 * s[1] - a1 * s[2] - a2 * s[3], z = c0 * y + c1 * s[4] + c2 * s[5] - d1 * s[6] - d2 * s[7];
        s[1] = s[0]; s[0] = x; s[3] = s[2]; s[2] = y; s[5] = s[4]; s[4] = y; s[7] = s[6]; s[6] = z;
        this.sum += z * z;
      }
      if (++this.n < this.step) continue;
      this.out.push(this.sum / this.step);
      this.sum = this.n = 0;
    }
    if (this.out.length >= 50) {
      this.port.postMessage({ bus: this.bus, from: this.from / sampleRate, power: this.out });
      this.from = currentFrame + 128;
      this.out = [];
    }
    return true;
  }
}
registerProcessor('ear', Ear);
