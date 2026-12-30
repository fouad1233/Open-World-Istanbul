/** Where the frames of an MP3 file lie. Any run of whole frames is a file of its own, so a piece can be decoded bit by bit. */
export interface Mp3 {
  /** Byte at which each frame begins, and the end of the last one. */
  starts: Uint32Array;
  /** Seconds of one frame. */
  frame: number;
}

/** kbit/s of layer III, by the four bits in the header. */
const BITS = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] } as const;
const RATES = [44100, 48000, 32000];

/** Null when there are no frames of layer III in it. */
export function readFrames(file: Uint8Array): Mp3 | null {
  let at = 0;
  // ID3 in front: its length without the ten bytes of its head, seven bits to a byte.
  if (file[0] === 0x49 && file[1] === 0x44 && file[2] === 0x33) at = 10 + ((file[6]! << 21) | (file[7]! << 14) | (file[8]! << 7) | file[9]!);
  const starts: number[] = [];
  let frame = 0;
  while (at + 4 <= file.length) {
    const b = file[at + 1]!, c = file[at + 2]!, version = (b >> 3) & 3, bits = c >> 4, rate = RATES[(c >> 2) & 3];
    // Eleven ones, a known version, layer III.
    if (file[at] !== 0xff || (b & 0xe0) !== 0xe0 || version === 1 || (b & 6) !== 2 || !bits || bits === 15 || !rate) {
      if (starts.length) break;
      at++;
      continue;
    }
    const first = version === 3, hertz = first ? rate : version === 2 ? rate / 2 : rate / 4, samples = first ? 1152 : 576;
    const length = Math.floor(((samples / 8) * BITS[first ? 1 : 2][bits]! * 1000) / hertz) + ((c >> 1) & 1);
    // The encoder's note about the file stands in a frame of its own without sound.
    const mono = file[at + 3]! >> 6 === 3, note = at + 4 + (first ? (mono ? 17 : 32) : mono ? 9 : 17);
    const says = String.fromCharCode(...file.subarray(note, note + 4));
    if (starts.length || (says !== 'Xing' && says !== 'Info')) starts.push(at);
    frame = samples / hertz;
    at += length;
  }
  if (!starts.length) return null;
  // A last frame that is cut off does not count.
  if (at <= file.length) starts.push(at);
  return starts.length > 1 ? { starts: Uint32Array.from(starts), frame } : null;
}
