import { NodeMaterial, type Node } from 'three/webgpu';
import { dot, float, Fn, fract, If, mix, sin, smoothstep, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { globals } from '@kit/render/globals.ts';

type V2 = Node<'vec2'>;
type F = Node<'float'>;
const rand = (p: V2): F => fract(sin(dot(p, vec2(12.99, 78.23))).mul(43758.5)) as F;
const disc = (p: V2, x: number | F, y: number | F, r: number): F => smoothstep(0.012, 0, p.sub(vec2(x as number, y as number)).length().sub(r)) as F;
const box = (p: V2, x: number | F, y: number | F, w: number, h: number): F => step(p.x.sub(x).abs(), w).mul(step(p.y.sub(y).abs(), h)) as F;

/** Television programmes drawn by the picture tube itself: football, news, a sad series, a cooking show. Index -1 = off. */
export function screenMaterial(): { material: NodeMaterial; channel: { value: number } } {
  const channel = uniform(-1), material = new NodeMaterial();
  material.name = 'interiors / television';
  material.lights = false;
  material.fog = false;
  material.fragmentNode = Fn(() => {
    // -0.89..0.89 x -0.5..0.5
    const p = vec2(uv().x.sub(0.5).mul(1.78), uv().y.sub(0.5)).toVar(), t = globals.time, c = vec3(0.004, 0.005, 0.006).toVar();
    If(channel.lessThan(-0.5), () => {}).ElseIf(channel.lessThan(0.5), () => {
      // Match: striped pitch, two teams, the ball, score in the corner.
      const pan = sin(t.mul(0.23)).mul(0.5), q = vec2(p.x.add(pan), p.y).toVar();
      c.assign(mix(vec3(0.05, 0.3, 0.07), vec3(0.07, 0.38, 0.09), step(0.5, fract(q.x.mul(2.2)))));
      c.assign(mix(c, vec3(0.75), step(q.x.abs(), 0.006).add(step(q.length().sub(0.2).abs(), 0.005)).clamp()));
      c.assign(mix(c, vec3(0.18, 0.18, 0.22).mul(rand(q.mul(60).floor() as V2).add(0.5)), step(0.33, p.y)));
      for (let i = 0; i < 12; i++) {
        const x = float(-0.95 + (i % 6) * 0.38).add(sin(t.mul(0.5 + i * 0.07).add(i * 2)).mul(0.2)), y = float(-0.3 + (i % 4) * 0.16).add(sin(t.mul(0.7 + i * 0.05).add(i)).mul(0.06));
        c.assign(mix(c, i % 2 ? vec3(0.75, 0.62, 0.05) : vec3(0.7, 0.7, 0.72), box(q, x as F, y as F, 0.011, 0.028)));
      }
      c.assign(mix(c, vec3(1), disc(q, sin(t.mul(0.9)).mul(0.7) as F, sin(t.mul(1.7)).mul(0.22) as F, 0.007)));
      c.assign(mix(c, vec3(0.02, 0.05, 0.16), box(p, -0.62, 0.41, 0.2, 0.035)));
      c.assign(mix(c, vec3(0.8), box(p, -0.7, 0.41, 0.05, 0.012).add(box(p, -0.55, 0.41, 0.05, 0.012))));
    }).ElseIf(channel.lessThan(1.5), () => {
      // News: anchor behind a desk, ticker, skyline.
      c.assign(mix(vec3(0.02, 0.05, 0.14), vec3(0.08, 0.22, 0.45), p.y.add(0.5)));
      c.assign(mix(c, vec3(0.02, 0.04, 0.1), step(p.y, rand(vec2(p.x.mul(16).floor(), 3) as V2).mul(0.3).sub(0.05)).mul(step(0.1, p.x))));
      const nod = sin(t.mul(2.3)).mul(0.004);
      c.assign(mix(c, vec3(0.03, 0.03, 0.05), smoothstep(0.02, 0, vec2(p.x.add(0.32), p.y.add(0.33).mul(0.75)).length().sub(0.24))));
      c.assign(mix(c, vec3(0.7, 0.68, 0.65), box(p, -0.32, -0.14, 0.028, 0.06)));
      c.assign(mix(c, vec3(0.5, 0.28, 0.18), disc(p, -0.32, nod as F, 0.085)));
      c.assign(mix(c, vec3(0.03, 0.02, 0.02), disc(p, -0.32, nod.add(0.05) as F, 0.075).mul(step(0.045, p.y))));
      c.assign(mix(c, vec3(0.55, 0.03, 0.03), box(p, 0, -0.42, 0.9, 0.045)));
      const letters = step(0.42, rand(vec2(p.x.add(t.mul(0.16)).mul(44).floor(), 1) as V2));
      c.assign(mix(c, vec3(0.9), letters.mul(box(p, 0, -0.42, 0.9, 0.018)).mul(step(0.22, fract(p.x.add(t.mul(0.16)).mul(44))))));
      c.assign(mix(c, vec3(0.8, 0.8, 0.82), box(p, 0.36, -0.31, 0.5, 0.035)));
    }).ElseIf(channel.lessThan(2.5), () => {
      // Series: two people who look past each other at sunset for a very long time.
      const face = step(4, fract(t.div(8)).mul(8)), dusk = mix(vec3(0.75, 0.28, 0.1), vec3(0.12, 0.1, 0.25), p.y.add(0.4));
      c.assign(dusk.mul(0.8).add(disc(p, 0.45, -0.02, 0.09).mul(vec3(0.7, 0.4, 0.15))));
      c.assign(mix(c, vec3(0.05, 0.07, 0.13).add(rand(vec2(p.x.mul(50), p.y.mul(90).sub(t)).floor() as V2).mul(0.04)), step(p.y, -0.12)));
      const zoom = p.div(float(1).add(fract(t.div(4)).mul(0.12))), side = mix(float(-0.3), float(0.3), face);
      c.assign(mix(c, vec3(0.33, 0.17, 0.11), smoothstep(0.02, 0, vec2(zoom.x.sub(side).mul(1.25), zoom.y.sub(0.02)).length().sub(0.2))));
      c.assign(mix(c, vec3(0.02, 0.013, 0.012), smoothstep(0.02, 0, vec2(zoom.x.sub(side).mul(1.1), zoom.y.sub(0.12)).length().sub(0.18)).mul(step(0.06, zoom.y.add(zoom.x.sub(side).mul(face.mul(2).sub(1)).mul(0.5))))));
      c.assign(mix(c, mix(vec3(0.1, 0.02, 0.03), vec3(0.02, 0.03, 0.06), face), smoothstep(0.02, 0, vec2(zoom.x.sub(side).mul(0.8), zoom.y.add(0.5)).length().sub(0.29))));
      c.mulAssign(step(p.y.abs(), 0.4));
    }).ElseIf(channel.lessThan(3.5), () => {
      // Cooking show: a pan from above, the spoon goes round.
      c.assign(mix(vec3(0.6, 0.5, 0.38), vec3(0.5, 0.4, 0.3), step(0.93, fract(p.x.mul(5)))));
      const r = p.sub(vec2(-0.1, 0)).toVar(), a = t.mul(1.6);
      c.assign(mix(c, vec3(0.05), smoothstep(0.01, 0, r.length().sub(0.38))));
      c.assign(mix(c, mix(vec3(0.55, 0.08, 0.03), vec3(0.75, 0.4, 0.06), rand(vec2(r.x.mul(a.cos()).add(r.y.mul(a.sin())), r.y.mul(a.cos()).sub(r.x.mul(a.sin()))).mul(16).floor() as V2)), smoothstep(0.01, 0, r.length().sub(0.34))));
      c.assign(mix(c, vec3(0.5, 0.3, 0.13), disc(p, a.sin().mul(0.17).sub(0.1) as F, a.cos().mul(0.17) as F, 0.05)));
      c.assign(mix(c, vec3(0.75, 0.75, 0.72), box(p, 0.6, 0.35, 0.2, 0.06)));
    });
    const on = step(-0.5, channel), lines = sin(uv().y.mul(420)).mul(0.04).add(0.96);
    return vec4(c.mul(lines).mul(mix(1, 1.5, on)), 1);
  })() as unknown as Node;
  return { material, channel };
}
