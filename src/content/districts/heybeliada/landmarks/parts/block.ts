import type { ModelBuilderApi } from '@contracts';

export interface BlockOptions {
  w: number;
  d: number;
  floors: number;
  storey: number;
  wall: string;
  trim: string;
  roof: string;
  shutter?: string;
  rise?: number;
}

/** A rendered masonry wing centred on the origin: windows on all four sides, string courses and a hipped tile roof. */
export function block(b: ModelBuilderApi, o: BlockOptions): void {
  const h = o.floors * o.storey;
  b.mat('plaster', o.wall).box(o.w, h, o.d, { skip: 'b' });
  b.mat('plaster', o.trim).box(o.w + 0.5, 0.35, o.d + 0.5, { y: h - 0.15 });
  if (b.lod < 2) for (let f = 1; f < o.floors; f++) b.box(o.w + 0.16, 0.14, o.d + 0.16, { y: f * o.storey });
  for (const [yaw, len, half] of [[0, o.w, o.d / 2], [Math.PI, o.w, o.d / 2], [Math.PI / 2, o.d, o.w / 2], [-Math.PI / 2, o.d, o.w / 2]] as const) {
    b.at({ ry: yaw }, () => {
      const n = Math.max(1, Math.floor((len - 1) / 3.2)), step = len / n;
      for (let f = 0; f < o.floors; f++) for (let i = 0; i < n; i++) {
        const x = -len / 2 + step * (i + 0.5), y = f * o.storey + 0.9;
        b.window(1.25, o.storey * 0.55, { x, y, z: -half - 0.02, frame: 'wood-painted' });
        if (o.shutter && b.detail) for (const s of [-1, 1]) b.mat('wood-painted', o.shutter).box(0.45, o.storey * 0.55, 0.08, { x: x + s * 0.92, y, z: -half - 0.06 });
      }
    });
  }
  b.mat('roof-tile', o.roof).roof('hip', o.w + 0.9, o.d + 0.9, o.rise ?? Math.min(o.w, o.d) * 0.16, { y: h + 0.2 });
  b.collideBox(o.w, h, o.d);
}
