import { CanvasTexture, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu';
import { texture as textureNode, uv } from 'three/tsl';
import type { ModelSign } from '@contracts';
import { globals } from './globals.ts';

const FONTS: Record<ModelSign['font'], string> = {
  sans: '700 {}px "Arial Narrow", Arial, sans-serif',
  serif: '700 {}px Georgia, "Times New Roman", serif',
  display: '900 {}px Impact, "Arial Black", sans-serif',
  plate: '700 {}px "DIN Alternate", "Arial Narrow", Arial, sans-serif',
  neon: 'italic 700 {}px "Brush Script MT", "Segoe Script", cursive',
};

const cache = new Map<string, MeshStandardNodeMaterial>();

/** One texture per distinct sign; the same text on two buildings is painted once. */
export function signMaterial(sign: ModelSign, aspect: number): MeshStandardNodeMaterial {
  const key = [sign.text, sign.background, sign.color, sign.font, sign.glow, aspect.toFixed(2)].join('|');
  let m = cache.get(key);
  if (m) return m;
  const h = 128;
  const w = Math.min(1024, Math.max(64, Math.round((h * aspect) / 4) * 4));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  c.fillStyle = sign.background;
  c.fillRect(0, 0, w, h);
  const lines = sign.text.split('\n');
  const line = (h * 0.86) / lines.length;
  let size = line * 0.86;
  const font = (px: number): string => FONTS[sign.font].replace('{}', px.toFixed(0));
  c.font = font(size);
  const widest = Math.max(...lines.map((t) => c.measureText(t).width));
  if (widest > w * 0.92) size *= (w * 0.92) / widest;
  c.font = font(size);
  c.fillStyle = sign.color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (sign.font === 'neon') {
    c.shadowColor = sign.color;
    c.shadowBlur = size * 0.3;
  }
  lines.forEach((t, i) => c.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * line));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  m = new MeshStandardNodeMaterial({ roughness: 0.5 });
  const texel = textureNode(map, uv());
  m.colorNode = texel;
  m.emissiveNode = texel.rgb.mul(globals.night).mul(sign.glow * 1.8);
  cache.set(key, m);
  return m;
}
