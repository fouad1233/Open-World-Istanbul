/** Spoked wheel with a knobbly tyre; the kit's tyres are smooth. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

export function knobbyWheel(b: ModelBuilderApi, name: string, at: Vec3, size: { radius: number; width: number }, disc: number): void {
  const { radius: R, width: w } = size, h = w / 2, knob = 0.022, r = R - knob - Math.min(w * 0.6, 0.065);
  const draw = (m: ModelBuilderApi): void => void m.at({ rz: -Math.PI / 2 }, (c) => {
    const seg = b.lod === 0 ? 32 : b.lod === 1 ? 12 : 7, T = R - knob;
    const side: Vec2[] = b.lod === 0
      ? [[r, -h * 0.55], [r + 0.018, -h * 0.9], [T - 0.018, -h * 0.88], [T - 0.002, -h * 0.5], [T, 0], [T - 0.002, h * 0.5], [T - 0.018, h * 0.88], [r + 0.018, h * 0.9], [r, h * 0.55]]
      : [[r, -h * 0.55], [R - 0.008, -h * 0.8], [R - 0.008, h * 0.8], [r, h * 0.55]];
    c.mat('rubber').ao(1).lathe(side, { segments: seg, caps: false });
    if (b.lod === 2) return void c.lathe([[r, h * 0.55], [0, h * 0.3]], { segments: seg, caps: false }).lathe([[0, -h * 0.3], [r, -h * 0.55]], { segments: seg, caps: false });
    // Black anodised rim.
    c.mat('metal-painted', '#202124').lathe([[r + 0.002, h * 0.55], [r - 0.016, h * 0.45], [r - 0.016, -h * 0.45], [r + 0.002, -h * 0.55]], { segments: seg, caps: false });
    c.lathe([[r + 0.002, h * 0.55], [r - 0.016, h * 0.4]], { segments: seg, caps: false }).lathe([[r - 0.016, -h * 0.4], [r + 0.002, -h * 0.55]], { segments: seg, caps: false });
    if (b.lod === 1) return void c.lathe([[r - 0.01, 0.012], [0, 0.02]], { segments: seg, caps: false }).lathe([[0, -0.02], [r - 0.01, -0.012]], { segments: seg, caps: false });
    // Knobs in three rows, the middle row between the outer ones.
    c.mat('rubber', '#26262a');
    c.ring(30, 0, (d) => {
      for (const y of [-h * 0.68, h * 0.68]) d.box(0.026, h * 0.55, knob + 0.004, { y: y - h * 0.275, z: -R + knob / 2 + 0.002, skip: 'k' });
    });
    c.ring(30, 0, (d) => d.box(0.024, h * 0.6, knob, { y: -h * 0.3, z: -R + knob / 2, skip: 'k' }), { start: Math.PI / 30 });
    c.mat('chrome').ring(24, 0, (d, i) => {
      const y = i % 2 ? h * 0.75 : -h * 0.75, s = i % 4 < 2 ? 0.05 : -0.05;
      d.tube([[s * 0.5, y * 0.8, -0.028], [s * 0.1, 0, -r + 0.012]], 0.0016, { segments: 3 });
    });
    c.cylinder(0.03, w * 0.95, { y: -w * 0.475, segments: 14 }).mat('steel').cylinder(0.014, 0.19, { y: -0.095, segments: 8 });
    c.mat('steel').lathe([[disc, h * 0.55], [disc, h * 0.55 + 0.004], [disc * 0.62, h * 0.55 + 0.004]], { segments: 28, caps: false }).lathe([[disc * 0.62, h * 0.55], [disc, h * 0.55]], { segments: 28, caps: false });
    c.mat('iron-black').ring(6, disc * 0.4, (d) => d.box(0.016, 0.006, disc * 0.45, { y: h * 0.55 }));
  });
  if (b.detail) b.node(name, at, draw);
  else b.at(at[0], at[1], at[2], draw);
}
