import { BufferAttribute, BufferGeometry, Color, MeshStandardNodeMaterial, type Node, type NodeMaterial } from 'three/webgpu';
import { attribute, float, fwidth, mix, smoothstep, step, texture, uv, varying } from 'three/tsl';
import type { ModelSign, Vec3 } from '@contracts';
import { globals } from './globals.ts';
import { signAtlas } from './sign-atlas.ts';

const length = (a: Vec3, b: Vec3): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const linear = (css: string): Color => new Color(css);

/**
 * All signs of a model (or of a whole street) as one mesh for `classMaterial('sign')`: one draw call however many
 * texts there are. Disposing the geometry gives the texts back to the atlas.
 */
export function signGeometry(signs: readonly ModelSign[]): BufferGeometry | null {
  if (!signs.length || typeof document === 'undefined') return null;
  const atlas = signAtlas(), n = signs.length, size = atlas.texture.image.width;
  const position = new Float32Array(n * 12), board = new Float32Array(n * 8), text = new Float32Array(n * 8), rect = new Float32Array(n * 16);
  const ink = new Float32Array(n * 16), ground = new Float32Array(n * 16), index: number[] = [];
  signs.forEach((s, i) => {
    const [a, b, , d] = s.corners;
    const w = Math.max(length(a, b), 1e-3), h = Math.max(length(a, d), 1e-3);
    const t = atlas.acquire(s.text, s.font);
    // Fit the text into 92% of the width and 86% of the height; `kx`, `ky` = size of the board in painted texts.
    const scale = Math.min((w * 0.92) / t.width, (h * 0.86) / t.height);
    const kx = w / (t.width * scale), ky = h / (t.height * scale);
    const [cu, cv] = [linear(s.color), linear(s.background)];
    position.set(s.corners.flat(), i * 12);
    board.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
    text.set([0.5 - kx / 2, 0.5 - ky / 2, 0.5 + kx / 2, 0.5 - ky / 2, 0.5 + kx / 2, 0.5 + ky / 2, 0.5 - kx / 2, 0.5 + ky / 2], i * 8);
    for (let k = 0; k < 4; k++) {
      const o = (i * 4 + k) * 4;
      rect.set([t.slot.x / size, t.slot.y / size, t.width / size, t.height / size], o);
      ink.set([cu.r, cu.g, cu.b, s.font === 'neon' ? s.glow + 2 : s.glow], o);
      ground.set([cv.r, cv.g, cv.b, t.slot.page], o);
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('uv', new BufferAttribute(board, 2));
  g.setAttribute('signText', new BufferAttribute(text, 2));
  g.setAttribute('signRect', new BufferAttribute(rect, 4));
  g.setAttribute('signInk', new BufferAttribute(ink, 4));
  g.setAttribute('signGround', new BufferAttribute(ground, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  const texts = signs.map((s) => [s.text, s.font] as const);
  const free = (): void => {
    g.removeEventListener('dispose', free);
    for (const [t, font] of texts) atlas.release(t, font);
  };
  g.addEventListener('dispose', free);
  return g;
}

/** Painted board by day; at night the letters shine and the box behind them glows, or, for neon, the wall around them. */
export function signClass(): NodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const at = varying(attribute<'vec2'>('signText', 'vec2'));
  const rect = varying(attribute<'vec4'>('signRect', 'vec4'));
  const ink = varying(attribute<'vec4'>('signInk', 'vec4')), ground = varying(attribute<'vec4'>('signGround', 'vec4'));
  const neon = step(1.5, ink.w), glow = ink.w.sub(neon.mul(2));

  const field = texture(signAtlas().texture, rect.xy.add(at.clamp().mul(rect.zw))).depth(ground.w.add(0.5).toInt()).r;
  const inside = step(at.sub(0.5).abs().x, 0.5).mul(step(at.sub(0.5).abs().y, 0.5));
  // Pixels wider than a stroke blend the letters into the board instead of cutting them.
  const soft = fwidth(field).mul(0.75).clamp(0.02, 0.5);
  const letter = smoothstep(soft.negate(), soft, field.sub(0.5)).mul(inside);
  const halo = smoothstep(0.02, 0.5, field).mul(inside);

  const board = uv(), edge = board.mul(board.oneMinus()).mul(4);
  const box = edge.x.mul(edge.y).clamp().pow(0.25);
  m.colorNode = mix(ground.rgb, ink.rgb, letter) as Node<'vec3'>;
  m.roughnessNode = float(0.42);
  m.metalnessNode = float(0);
  const lightBox = ground.rgb.mul(box.mul(0.55)).add(ink.rgb.mul(letter).mul(1.5));
  const tube = ink.rgb.mul(letter.mul(3.4).add(halo.mul(halo).mul(0.7)));
  m.emissiveNode = mix(lightBox, tube, neon).mul(glow).mul(globals.night.mul(1.5));
  return m;
}
