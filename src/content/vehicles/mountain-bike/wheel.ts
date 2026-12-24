/** 29 inch spoked wheel with a knobbly tyre and a brake rotor; the kit's tyres are smooth. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

export function wheel29(b: ModelBuilderApi, name: string, at: Vec3, size: { radius: number; width: number }, rear: boolean): void {
  const { radius: R, width: w } = size, h = w / 2, knob = 0.01, T = R - knob, r = T - w * 0.8;
  const draw = (m: ModelBuilderApi): void => void m.at({ rz: -Math.PI / 2 }, (c) => {
    const seg = b.lod === 0 ? 40 : b.lod === 1 ? 14 : 8;
    const side: Vec2[] = b.lod === 0
      ? [[r, -h * 0.45], [r + 0.012, -h * 0.82], [T - 0.018, -h], [T - 0.004, -h * 0.6], [T, 0], [T - 0.004, h * 0.6], [T - 0.018, h], [r + 0.012, h * 0.82], [r, h * 0.45]]
      : [[r, -h * 0.5], [R - 0.012, -h], [R, 0], [R - 0.012, h], [r, h * 0.5]];
    c.mat('rubber').ao(1).lathe(side, { segments: seg, caps: false });
    if (b.lod === 2) return;
    c.mat('metal-painted', '#2a2c30').lathe([[r + 0.002, h * 0.45], [r - 0.02, h * 0.35], [r - 0.02, -h * 0.35], [r + 0.002, -h * 0.45]], { segments: seg, caps: false });
    c.lathe([[r + 0.002, h * 0.45], [r - 0.02, h * 0.3]], { segments: seg, caps: false }).lathe([[r - 0.02, -h * 0.3], [r + 0.002, -h * 0.45]], { segments: seg, caps: false });
    if (b.lod === 1) return;
    c.mat('rubber', '#28282c');
    c.ring(42, 0, (d) => {
      for (const y of [-h * 0.95, h * 0.45]) d.box(0.018, h * 0.5, knob + 0.006, { y, z: -R + knob / 2 + 0.003, skip: 'k' });
    });
    c.ring(42, 0, (d) => d.box(0.016, h * 0.7, knob, { y: -h * 0.35, z: -R + knob / 2, skip: 'k' }), { start: Math.PI / 42 });
    c.mat('steel').ring(28, 0, (d, i) => {
      const y = i % 2 ? 0.032 : -0.032, s = i % 4 < 2 ? 0.055 : -0.055;
      d.tube([[s * 0.4, y, -0.02], [s * 0.1, 0, -r + 0.018]], 0.0012, { segments: 3 });
    });
    c.mat('metal-painted', '#1d1e20').cylinder(0.024, rear ? 0.13 : 0.11, { y: rear ? -0.065 : -0.055, segments: 14 });
    // Rotor on the left (the far side of the chain).
    c.mat('steel').lathe([[0.09, -0.044], [0.07, -0.044]], { segments: 26, caps: false }).lathe([[0.07, -0.042], [0.09, -0.042]], { segments: 26, caps: false });
    c.ring(6, 0.05, (d) => d.box(0.01, 0.003, 0.045, { y: -0.044 }));
  });
  if (b.detail) b.node(name, at, draw);
  else b.at(at[0], at[1], at[2], draw);
}
