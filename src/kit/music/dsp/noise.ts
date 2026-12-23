/** Fast repeatable white noise in [-1, 1). */
export class Noise {
  private s: number;

  constructor(seed: number) {
    this.s = (seed | 0) || 0x9e3779b9;
  }

  next(): number {
    let s = this.s;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this.s = s;
    return s * 4.656612873077393e-10;
  }
}
