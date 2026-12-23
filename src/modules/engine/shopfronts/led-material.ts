import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { float, floor, fract, length, max, mix, select, smoothstep, step, uv, vec3 } from 'three/tsl';
import { globals } from '@kit/render/index.ts';

type F = Node<'float'>;

/** Green pharmacy cross of single diodes: it fills from the middle, blinks twice and starts again. */
export function ledMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), p = uv(), cells = 22, cell = floor(p.mul(cells / 2)).add(0.5).div(cells / 2), arm = 0.36;
  const inCross = (q: Node<'vec2'>): F => max(step(q.x.abs(), arm).mul(step(q.y.abs(), 0.97)), step(q.y.abs(), arm).mul(step(q.x.abs(), 0.97))) as F;
  const phase = fract(globals.time.div(5)).mul(5), reach = max(cell.x.abs(), cell.y.abs()), fill = step(reach, phase.mul(0.5)), rim = step(0.86, reach);
  const on = select(phase.lessThan(2.2), fill, select(phase.lessThan(3.4), step(0.5, fract(phase.mul(2.5))), max(rim, step(fract(reach.mul(2).sub(globals.time)), 0.4)))) as F;
  const dot = smoothstep(0.52, 0.3, length(fract(p.mul(cells / 2)).sub(0.5))), cross = inCross(cell as Node<'vec2'>);
  m.colorNode = mix(vec3(0.02), vec3(0.03, 0.09, 0.05), dot.mul(cross));
  m.emissiveNode = vec3(0.05, 1, 0.28).mul(on.mul(0.95).add(0.03)).mul(dot).mul(cross).mul(mix(float(1.6), float(2.6), globals.night));
  m.roughnessNode = float(0.5);
  m.name = 'shopfronts / leds';
  return m;
}
