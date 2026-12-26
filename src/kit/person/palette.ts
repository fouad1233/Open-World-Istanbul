/** Colours of all people in one small texture: a row per person, two texels per slot (colour + spare, surface). */
import { Color, DataTexture, HalfFloatType, NearestFilter, RGBAFormat, DataUtils } from 'three/webgpu';
import type { CharacterLook } from '@contracts';
import { luckOf } from './traits.ts';
import { SLOTS, SLOT_COUNT, type Slot } from './slots.ts';

export const PALETTE_WIDTH = SLOT_COUNT * 2;
const ROWS = 2048;

/** roughness, metalness, velvet (bright rim of fluffy cloth), cloth (0 nothing, 1 canvas, 2 knit, 3 denim, 4 leather, 5 wool, 6 smooth; tiles of `detail.ts`). */
type Surface = readonly [number, number, number, number];
const COTTON: Surface = [0.86, 0, 0.25, 1], KNIT: Surface = [0.94, 0, 0.6, 2], WOOL: Surface = [0.92, 0, 0.5, 5], DENIM: Surface = [0.84, 0, 0.15, 3], SATIN: Surface = [0.55, 0, 0.2, 6];
const LEATHER: Surface = [0.5, 0, 0, 4], RUBBER: Surface = [0.82, 0, 0, 4], METAL: Surface = [0.35, 1, 0, 0], PLASTIC: Surface = [0.32, 0, 0, 0], HAIR: Surface = [0.66, 0, 0.1, 0];

const IRISES = ['#3a2415', '#4a2e18', '#2e1c12', '#5b3b20', '#3f2a18', '#6b5630', '#5a6340', '#4f6b7a', '#6d8494'];
/** Mostly brown, sometimes hazel, green or blue. */
const irisOf = (luck: number): string => IRISES[luck < 0.78 ? Math.floor((luck / 0.78) * 5) : 5 + Math.floor(((luck - 0.78) / 0.22) * 4)]!;

const TIES = ['#7a1f2b', '#1f2f52', '#2f4a3a', '#4b3a5e', '#8a6a2a', '#30343a'];
const INNERS = ['#f1efe9', '#e8ecf0', '#2b2d31', '#9aa3ad', '#c9b79c', '#3d4c63'];

/** Eyes, not a formula, decide here: skin tones are given in sRGB hex like every colour of a look. */
export function paletteOf(look: CharacterLook): { color: Record<Slot, string>; surface: Record<Slot, Surface>; spare: Partial<Record<Slot, number>> } {
  const luck = luckOf(look), { style } = look.top, scarf = look.hair.style === 'headscarf';
  const second: string = look.top.accent ?? (style === 'suit' ? TIES[Math.floor(luck(30) * TIES.length)]! : style === 'uniform' ? '#c8e01e' : style === 'apron' ? '#f2efe8' : style === 'shirt' || style === 'robe' ? darker(look.top.color, 0.6) : look.top.color);
  // Below a scarf nothing white shines at the throat.
  const inner = scarf ? darker(look.top.color, 0.45) : style === 'suit' ? (luck(31) < 0.7 ? '#f4f3ef' : '#c9d8ea') : style === 'vest' ? INNERS[Math.floor(luck(31) * 2)]! : INNERS[Math.floor(luck(31) * INNERS.length)]!;
  // Nobody sees the hair below a scarf, but the brows still need a colour.
  const natural = scarf || look.hair.style === 'none' ? (look.age === 'elder' ? '#8d8a86' : ['#1c1410', '#2a1c14', '#3b281b'][Math.floor(luck(32) * 3)]!) : look.hair.color;
  const knit = style === 'sweater' || style === 'vest', wool = style === 'coat' || style === 'suit';
  const top = knit ? KNIT : wool ? WOOL : style === 'jersey' ? SATIN : COTTON;
  const elder = look.age === 'elder' ? 1 : 0;
  return {
    color: {
      skin: look.skin, hair: look.hair.color, top: look.top.color, accent: second, bottom: look.bottom.color, shoes: look.shoes.color, hat: look.hat?.color ?? '#333333',
      pack: look.backpack ?? '#333333', inner, leather: '#2a1d15', metal: '#b9b6ae', iris: irisOf(luck(33)), sole: luck(34) < 0.65 ? '#e9e6df' : darker(look.shoes.color, 0.5), frame: luck(35) < 0.7 ? '#17181a' : '#4a2f1d',
      reflective: style === 'uniform' || look.hat?.style !== 'captain' ? '#dfe3e6' : '#f4f3ef', brow: darker(natural, 0.75),
    },
    surface: {
      skin: [0.52, look.hair.style === 'buzz' ? 0.75 : look.hair.style === 'bald-ring' ? 0.12 : 0, elder, look.sex === 'female' && look.age !== 'child' ? 0.35 + luck(36) * 0.65 : 0.12],
      hair: scarf ? [0.8, 0, 0.3, 1] : HAIR, top, accent: style === 'suit' ? SATIN : style === 'apron' ? COTTON : top, bottom: look.bottom.style === 'jeans' ? DENIM : look.bottom.style === 'trousers' ? WOOL : COTTON,
      shoes: LEATHER, hat: look.hat?.style === 'hard-hat' || look.hat?.style === 'helmet' ? PLASTIC : look.hat?.style === 'beanie' ? KNIT : WOOL, pack: [0.7, 0, 0.1, 1], inner: COTTON, leather: LEATHER, metal: METAL,
      iris: [0.07, 0, 0, 0], sole: RUBBER, frame: PLASTIC, reflective: [0.42, 0, 0, 0], brow: [0.72, 0, 0, 0],
    },
    spare: { skin: look.beard === 'stubble' ? 0.75 : look.beard === 'full' ? 0.9 : look.beard === 'moustache' ? 0.35 : look.sex === 'male' && look.age !== 'child' ? 0.14 + 0.16 * luck(37) : 0 },
  };
}

function darker(hex: string, factor: number): string {
  return `#${new Color(hex).multiplyScalar(factor).getHexString()}`;
}

/** Rows of people. One instance is shared by the whole game (`palettes`). */
export class PaletteTexture {
  readonly texture: DataTexture;
  readonly #data = new Uint16Array(PALETTE_WIDTH * ROWS * 4);
  readonly #free: number[] = [];
  #next = 0;

  constructor() {
    const t = new DataTexture(this.#data, PALETTE_WIDTH, ROWS, RGBAFormat, HalfFloatType);
    t.minFilter = t.magFilter = NearestFilter;
    t.generateMipmaps = false;
    this.texture = t;
  }

  /** Row number for `personMaterial`; give it back with `remove`. */
  add(look: CharacterLook): number {
    const row = this.#free.pop() ?? this.#next++;
    if (row >= ROWS) throw new Error(`More than ${ROWS} people have colours; palettes.remove was forgotten somewhere`);
    this.set(row, look);
    return row;
  }

  set(row: number, look: CharacterLook): void {
    const { color, surface, spare } = paletteOf(look), c = new Color();
    SLOTS.forEach((slot, i) => {
      const o = (row * PALETTE_WIDTH + i * 2) * 4, s = surface[slot];
      c.set(color[slot]);
      [c.r, c.g, c.b, spare[slot] ?? 0, ...s].forEach((v, k) => (this.#data[o + k] = DataUtils.toHalfFloat(v)));
    });
    this.texture.needsUpdate = true;
  }

  remove(row: number): void {
    this.#free.push(row);
  }
}

export const palettes = new PaletteTexture();
