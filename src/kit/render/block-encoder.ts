/**
 * Packs RGBA8 pictures into 4 x 4 blocks of 16 bytes that the graphics card reads directly: BC7 on computers, ASTC on phones.
 * Made for speed: every block is one straight line through the colours. `split` allows a second line for red alone, because
 * the two directions of a normal map have nothing to do with each other.
 */
export type BlockFormat = 'bc7' | 'astc';

/** The 16 texels of the block being packed. */
const P = new Float32Array(64);
/** Ends of the line, then the same after rounding to what the format can store. */
const A = new Float32Array(4), B = new Float32Array(4), QA = new Float32Array(4), QB = new Float32Array(4);
const CODE_A = new Uint8Array(4), CODE_B = new Uint8Array(4);
const INDEX = new Uint8Array(16), RED = new Uint8Array(16);
const mean = new Float32Array(4), axis = new Float32Array(4);

// ---- bits
const word = new Uint32Array(4);
let at = 0;
function put(value: number, bits: number): void {
  const w = at >>> 5, s = at & 31;
  word[w]! |= value << s;
  if (s + bits > 32) word[w + 1]! |= value >>> (32 - s);
  at += bits;
}

/**
 * Principal axis of all four channels, or of the last three: fills A, B and returns the squared distance of the texels to that line.
 * Written out by hand: this is where the time goes.
 */
function fitLine(from: 0 | 1): number {
  let m0 = 0, m1 = 0, m2 = 0, m3 = 0;
  for (let i = 0; i < 64; i += 4) {
    m0 += P[i]!;
    m1 += P[i + 1]!;
    m2 += P[i + 2]!;
    m3 += P[i + 3]!;
  }
  m0 /= 16;
  m1 /= 16;
  m2 /= 16;
  m3 /= 16;
  let c00 = 0, c01 = 0, c02 = 0, c03 = 0, c11 = 0, c12 = 0, c13 = 0, c22 = 0, c23 = 0, c33 = 0;
  for (let i = 0; i < 64; i += 4) {
    const r = from ? 0 : P[i]! - m0, g = P[i + 1]! - m1, b = P[i + 2]! - m2, a = P[i + 3]! - m3;
    c00 += r * r;
    c01 += r * g;
    c02 += r * b;
    c03 += r * a;
    c11 += g * g;
    c12 += g * b;
    c13 += g * a;
    c22 += b * b;
    c23 += b * a;
    c33 += a * a;
  }
  const trace = c00 + c11 + c22 + c33, most = Math.max(c00, c11, c22, c33);
  let [x, y, z, w] = most === c00 ? [c00, c01, c02, c03] : most === c11 ? [c01, c11, c12, c13] : most === c22 ? [c02, c12, c22, c23] : [c03, c13, c23, c33];
  let length = 0;
  for (let round = 0; round < 3; round++) {
    const p = c00 * x + c01 * y + c02 * z + c03 * w, q = c01 * x + c11 * y + c12 * z + c13 * w, r = c02 * x + c12 * y + c22 * z + c23 * w, s = c03 * x + c13 * y + c23 * z + c33 * w;
    length = Math.sqrt(p * p + q * q + r * r + s * s);
    if (length < 1e-3) break;
    x = p / length;
    y = q / length;
    z = r / length;
    w = s / length;
  }
  mean[0] = m0;
  mean[1] = m1;
  mean[2] = m2;
  mean[3] = m3;
  axis[0] = x;
  axis[1] = y;
  axis[2] = z;
  axis[3] = w;
  if (length < 1e-3) {
    for (let c = from; c < 4; c++) A[c] = B[c] = mean[c]!;
    return 0;
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 64; i += 4) {
    const t = (from ? 0 : (P[i]! - m0) * x) + (P[i + 1]! - m1) * y + (P[i + 2]! - m2) * z + (P[i + 3]! - m3) * w;
    if (t < lo) lo = t;
    if (t > hi) hi = t;
  }
  for (let c = from; c < 4; c++) {
    A[c] = Math.min(255, Math.max(0, mean[c]! + axis[c]! * lo));
    B[c] = Math.min(255, Math.max(0, mean[c]! + axis[c]! * hi));
  }
  return Math.max(0, trace - length);
}

/** Nearest of `top + 1` steps between the rounded ends for every texel. */
function place(from: 0 | 1, to: 1 | 4, top: number, out: Uint8Array): void {
  const r = from ? 0 : QB[0]! - QA[0]!, g = to > 1 ? QB[1]! - QA[1]! : 0, b = to > 1 ? QB[2]! - QA[2]! : 0, a = to > 1 ? QB[3]! - QA[3]! : 0;
  const len = r * r + g * g + b * b + a * a, k = len > 0 ? top / len : 0, zero = (QA[0]! * r + QA[1]! * g + QA[2]! * b + QA[3]! * a) * k - 0.5;
  for (let i = 0, p = 0; i < 16; i++, p += 4) out[i] = Math.min(top, Math.max(0, (P[p]! * r + P[p + 1]! * g + P[p + 2]! * b + P[p + 3]! * a) * k - zero));
}

function turn(out: Uint8Array, top: number): void {
  for (let i = 0; i < 16; i++) out[i] = top - out[i]!;
}

// ---- BC7
/** Mode 6 rounds an end to 7 bits per channel plus one lowest bit for all four. */
function roundShared(from: Float32Array, code: Uint8Array, value: Float32Array): number {
  let even = 0, odd = 0;
  for (let c = 0; c < 4; c++) {
    const v = from[c]!, e = Math.min(127, Math.round(v / 2)) * 2, o = Math.min(127, Math.max(0, Math.round((v - 1) / 2))) * 2 + 1;
    even += (v - e) ** 2;
    odd += (v - o) ** 2;
  }
  const p = odd < even ? 1 : 0;
  for (let c = 0; c < 4; c++) {
    code[c] = Math.min(127, Math.max(0, Math.round((from[c]! - p) / 2)));
    value[c] = code[c]! * 2 + p;
  }
  return p;
}

function bc7One(): void {
  let pa = roundShared(A, CODE_A, QA), pb = roundShared(B, CODE_B, QB), a = CODE_A, b = CODE_B;
  place(0, 4, 15, INDEX);
  if (INDEX[0]! > 7) {
    turn(INDEX, 15);
    [a, b, pa, pb] = [b, a, pb, pa];
  }
  put(64, 7);
  for (let c = 0; c < 4; c++) {
    put(a[c]!, 7);
    put(b[c]!, 7);
  }
  put(pa, 1);
  put(pb, 1);
  put(INDEX[0]!, 3);
  for (let i = 1; i < 16; i++) put(INDEX[i]!, 4);
}

/** Mode 5, rotation 1: red travels in the alpha channel with steps of its own, alpha in the red one. */
function bc7Two(): void {
  for (let c = 1; c < 4; c++) {
    CODE_A[c] = Math.round((A[c]! * 127) / 255);
    CODE_B[c] = Math.round((B[c]! * 127) / 255);
    QA[c] = (CODE_A[c]! << 1) | (CODE_A[c]! >> 6);
    QB[c] = (CODE_B[c]! << 1) | (CODE_B[c]! >> 6);
  }
  QA[0] = CODE_A[0] = Math.round(A[0]!);
  QB[0] = CODE_B[0] = Math.round(B[0]!);
  place(1, 4, 3, INDEX);
  place(0, 1, 3, RED);
  const swap = INDEX[0]! > 1, swapRed = RED[0]! > 1;
  if (swap) turn(INDEX, 3);
  if (swapRed) turn(RED, 3);
  const a = swap ? CODE_B : CODE_A, b = swap ? CODE_A : CODE_B;
  put(32, 6);
  put(1, 2);
  for (const c of [3, 1, 2]) {
    put(a[c]!, 7);
    put(b[c]!, 7);
  }
  put(swapRed ? CODE_B[0]! : CODE_A[0]!, 8);
  put(swapRed ? CODE_A[0]! : CODE_B[0]!, 8);
  for (const list of [INDEX, RED]) {
    put(list[0]!, 1);
    for (let i = 1; i < 16; i++) put(list[i]!, 2);
  }
}

// ---- ASTC
/** Byte that holds five base-3 digits, by the number the digits make; the smallest one where several do. */
const TRITS = new Uint8Array(243);
for (let t = 255; t >= 0; t--) {
  let c: number, t4: number, t3: number, t2: number, t1: number, t0: number;
  if (((t >> 2) & 7) === 7) {
    c = ((t >> 5) << 2) | (t & 3);
    t4 = t3 = 2;
  } else {
    c = t & 31;
    if (((t >> 5) & 3) === 3) [t4, t3] = [2, t >> 7];
    else [t4, t3] = [t >> 7, (t >> 5) & 3];
  }
  if ((c & 3) === 3) [t2, t1, t0] = [2, c >> 4, (((c >> 3) & 1) << 1) | ((c >> 2) & 1 & ~(c >> 3))];
  else if (((c >> 2) & 3) === 3) [t2, t1, t0] = [2, 2, c & 3];
  else [t2, t1, t0] = [c >> 4, (c >> 2) & 3, (((c >> 1) & 1) << 1) | (c & 1 & ~(c >> 1))];
  TRITS[t0 + t1 * 3 + t2 * 9 + t3 * 27 + t4 * 81] = t;
}

interface Steps { bits: number; /** Best code for a byte: digit * 2^bits + low bits. */ code: Uint8Array; value: Uint8Array }

/** The two roundings of end points that the sizes of our blocks imply: 192 steps and 48 steps, both one base-3 digit and some bits. */
function steps(bits: 6 | 4): Steps {
  const n = 3 << bits, value = new Uint8Array(n), code = new Uint8Array(256);
  for (let i = 0; i < n; i++) {
    const low = i & ((1 << bits) - 1), digit = i >> bits, mirror = low & 1 ? 0x1ff : 0, high = low >> 1;
    const spread = bits === 6 ? (high << 4) | (high >> 4) : (high << 6) | high;
    const t = (digit * (bits === 6 ? 5 : 22) + spread) ^ mirror;
    value[i] = (mirror & 0x80) | (t >> 2);
  }
  for (let v = 0; v < 256; v++) {
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(value[i]! - v) < Math.abs(value[best]! - v)) best = i;
    code[v] = best;
  }
  return { bits, code, value };
}
const FINE = steps(6), COARSE = steps(4);
const ends = new Uint8Array(8);

function astc(two: boolean): void {
  const s = two ? COARSE : FINE;
  for (let c = 0; c < 4; c++) {
    CODE_A[c] = s.code[Math.round(A[c]!)]!;
    CODE_B[c] = s.code[Math.round(B[c]!)]!;
    QA[c] = s.value[CODE_A[c]!]!;
    QB[c] = s.value[CODE_B[c]!]!;
  }
  const top = two ? 3 : 7;
  place(two ? 1 : 0, 4, top, INDEX);
  if (two) place(0, 1, top, RED);
  // The brighter end comes second, otherwise the card reads the pair in another way.
  const swap = QA[0]! + QA[1]! + QA[2]! > QB[0]! + QB[1]! + QB[2]!;
  if (swap) {
    turn(INDEX, top);
    if (two) turn(RED, top);
  }
  for (let c = 0; c < 4; c++) {
    ends[c * 2] = swap ? CODE_B[c]! : CODE_A[c]!;
    ends[c * 2 + 1] = swap ? CODE_A[c]! : CODE_B[c]!;
  }
  put(two ? 0x442 : 0x53, 13);
  put(12, 4);
  const low = (1 << s.bits) - 1;
  const digit = (i: number): number => ends[i]! >> s.bits;
  let t = TRITS[digit(0) + digit(1) * 3 + digit(2) * 9 + digit(3) * 27 + digit(4) * 81]!;
  put(ends[0]! & low, s.bits); put(t & 3, 2);
  put(ends[1]! & low, s.bits); put((t >> 2) & 3, 2);
  put(ends[2]! & low, s.bits); put((t >> 4) & 1, 1);
  put(ends[3]! & low, s.bits); put((t >> 5) & 3, 2);
  put(ends[4]! & low, s.bits); put(t >> 7, 1);
  t = TRITS[digit(5) + digit(6) * 3 + digit(7) * 9]!;
  put(ends[5]! & low, s.bits); put(t & 3, 2);
  put(ends[6]! & low, s.bits); put((t >> 2) & 3, 2);
  put(ends[7]! & low, s.bits); put((t >> 4) & 1, 1);
  // Weights run backwards from the last bit.
  if (two) {
    for (let i = 0; i < 16; i++) {
      const w = INDEX[i]! | (RED[i]! << 2), back = ((w & 1) << 3) | ((w & 2) << 1) | ((w & 4) >> 1) | (w >> 3);
      at = 124 - i * 4;
      put(back, 4);
    }
  } else {
    for (let i = 0; i < 16; i++) {
      const w = INDEX[i]!;
      at = 125 - i * 3;
      put(((w & 1) << 2) | (w & 2) | (w >> 2), 3);
    }
  }
}

/** Packs a square picture of `n` texels (a power of two) into `out` from byte `offset` on. Returns the bytes written. */
export function encodeBlocks(px: Uint8Array, n: number, format: BlockFormat, split: boolean, out: Uint8Array, offset: number): number {
  const blocks = Math.max(1, n >> 2), wrap = n - 1, top = format === 'bc7' ? 15 : 7;
  const words = new Uint32Array(out.buffer, out.byteOffset + offset, blocks * blocks * 4);
  let o = 0;
  for (let by = 0; by < blocks; by++) for (let bx = 0; bx < blocks; bx++) {
    let low = 255, high = 0;
    for (let y = 0, k = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const s = (((by * 4 + y) & wrap) * n + ((bx * 4 + x) & wrap)) * 4;
      const r = (P[k++] = px[s]!);
      P[k++] = px[s + 1]!;
      P[k++] = px[s + 2]!;
      P[k++] = px[s + 3]!;
      if (r < low) low = r;
      if (r > high) high = r;
    }
    let two = false;
    const loose = fitLine(0);
    if (split && loose > 60) {
      let span = 0;
      for (let c = 0; c < 4; c++) span += (B[c]! - A[c]!) ** 2;
      const one = loose + (span / (top * top)) * 1.33;
      const rest = fitLine(1);
      span = (high - low) ** 2;
      for (let c = 1; c < 4; c++) span += (B[c]! - A[c]!) ** 2;
      two = rest + (span / 9) * 1.33 < one;
      if (two) [A[0], B[0]] = [low, high];
      else fitLine(0);
    }
    word.fill(0);
    at = 0;
    if (format === 'astc') astc(two);
    else if (two) bc7Two();
    else bc7One();
    words[o++] = word[0]!;
    words[o++] = word[1]!;
    words[o++] = word[2]!;
    words[o++] = word[3]!;
  }
  return blocks * blocks * 16;
}
