import { BufferAttribute, BufferGeometry, Color, type MeshStandardNodeMaterial, type Node, type NodeMaterial, type TextureNode } from 'three/webgpu';
import { attribute, fwidth, mix, smoothstep, step, texture, varying } from 'three/tsl';
import type { ModelSign, Vec3 } from '@contracts';
import { signAtlas } from '@kit/render/index.ts';
import { signClass } from '@kit/render/sign-material.ts';
import type { TextAtlas } from './text-atlas.ts';

const length = (a: Vec3, b: Vec3): number => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 1e-3);

/** The sign material of the kit, reading the texts of the shops. */
export function shopSignMaterial(atlas: TextAtlas): NodeMaterial {
  const m = signClass() as MeshStandardNodeMaterial, shared = signAtlas().texture;
  for (const part of [m.colorNode, m.emissiveNode]) (part as Node).traverse((n) => {
    const t = n as TextureNode;
    if (t.isTextureNode && t.value === shared) t.value = atlas.texture;
  });
  // The kit lights the box through the letters as well; dark ones would vanish at night.
  const row = (name: string): Node<'vec4'> => varying(attribute<'vec4'>(name, 'vec4'));
  const at = varying(attribute<'vec2'>('signText', 'vec2')), rect = row('signRect'), ink = row('signInk'), ground = row('signGround');
  const field = texture(atlas.texture, rect.xy.add(at.clamp().mul(rect.zw))).depth(ground.w.add(0.5).toInt()).r, soft = fwidth(field).mul(0.75).clamp(0.02, 0.5);
  const letter = smoothstep(soft.negate(), soft, field.sub(0.5)).mul(step(ink.w, 1.5)), bright = ink.r.max(ink.g).max(ink.b).mul(1.6).clamp(0.04, 1);
  m.emissiveNode = (m.emissiveNode as Node<'vec3'>).mul(mix(1, bright, letter));
  return m;
}

/** All signs of a square as one mesh, with the attributes `signClass` reads. Disposing it gives the texts back. */
export function signMesh(signs: readonly ModelSign[], atlas: TextAtlas): BufferGeometry | null {
  if (!signs.length) return null;
  const n = signs.length, cu = new Color(), cv = new Color();
  const position = new Float32Array(n * 12), normal = new Float32Array(n * 12), board = new Float32Array(n * 8), text = new Float32Array(n * 8);
  const rect = new Float32Array(n * 16), ink = new Float32Array(n * 16), ground = new Float32Array(n * 16), index = new Uint16Array(n * 6);
  signs.forEach((s, i) => {
    atlas.hold(s);
    const [a, b, , d] = s.corners, w = length(a, b), h = length(a, d), [x, y, tw, th, page] = atlas.place(s);
    // The text fills 92% of the width or 86% of the height; `kx`, `ky` = half the board in painted texts.
    const scale = Math.min((w * 0.92) / tw, (h * 0.86) / th), kx = w / (tw * scale) / 2, ky = h / (th * scale) / 2;
    const [ux, uy, uz] = [(b[0] - a[0]) / w, (b[1] - a[1]) / w, (b[2] - a[2]) / w], [vx, vy, vz] = [(d[0] - a[0]) / h, (d[1] - a[1]) / h, (d[2] - a[2]) / h];
    cu.set(s.color);
    cv.set(s.background);
    board.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
    text.set([0.5 - kx, 0.5 - ky, 0.5 + kx, 0.5 - ky, 0.5 + kx, 0.5 + ky, 0.5 - kx, 0.5 + ky], i * 8);
    for (let k = 0; k < 4; k++) {
      const o = (i * 4 + k) * 4;
      position.set(s.corners[k]!, (i * 4 + k) * 3);
      normal.set([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], (i * 4 + k) * 3);
      rect.set([x, y, tw, th], o);
      ink.set([cu.r, cu.g, cu.b, s.font === 'neon' ? s.glow + 2 : s.glow], o);
      ground.set([cv.r, cv.g, cv.b, page], o);
    }
    for (let k = 0; k < 6; k++) index[i * 6 + k] = i * 4 + [0, 1, 2, 0, 2, 3][k]!;
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('normal', new BufferAttribute(normal, 3));
  g.setAttribute('uv', new BufferAttribute(board, 2));
  g.setAttribute('signText', new BufferAttribute(text, 2));
  g.setAttribute('signRect', new BufferAttribute(rect, 4));
  g.setAttribute('signInk', new BufferAttribute(ink, 4));
  g.setAttribute('signGround', new BufferAttribute(ground, 4));
  g.setIndex(new BufferAttribute(index, 1));
  const free = (): void => {
    g.removeEventListener('dispose', free);
    for (const s of signs) atlas.release(s);
  };
  g.addEventListener('dispose', free);
  return g;
}
