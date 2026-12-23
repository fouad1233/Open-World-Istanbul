import { AdditiveBlending, Mesh, NodeMaterial, PlaneGeometry, type Node } from 'three/webgpu';
import { Fn, float, positionGeometry, sin, smoothstep, vec2, vec4 } from 'three/tsl';
import { globals } from '@kit/render/globals.ts';

/** Sunlight that the Bosphorus throws up to the ceiling: thin bright lines that wander and join. */
export function waterLight(area: { x: number; y: number; z: number; w: number; d: number }): Mesh {
  const m = new NodeMaterial();
  m.name = 'interiors / water light';
  m.transparent = true;
  m.depthWrite = false;
  m.fog = false;
  m.lights = false;
  m.blending = AdditiveBlending;
  m.fragmentNode = Fn(() => {
    const at = positionGeometry.xy, p = vec2(at.x.mul(2.1), at.y.mul(2.6)).toVar(), t = globals.time.mul(0.9), q = p.toVar(), sum = float(1).toVar();
    // Classic folding of a plane into itself: each turn sharpens the net of light.
    for (let i = 1; i <= 4; i++) {
      const s = t.mul(1 - 3.5 / (i + 1.5));
      q.assign(p.add(vec2(sin(s.sub(q.x)).add(sin(s.add(q.y).add(1.57))), sin(s.sub(q.y)).add(sin(s.add(q.x)))).mul(0.75)));
      sum.addAssign(vec2(p.x.div(sin(q.x.add(s)).mul(28).add(0.001)), p.y.div(sin(q.y.add(s).add(1.57)).mul(28).add(0.001))).length().reciprocal());
    }
    const net = float(1.17).sub(sum.div(4).mul(0.14).pow(1.4)).abs().pow(8);
    // Strongest near the window (-y of the plane), gone at the walls.
    const edge = smoothstep(0.5, 0.3, at.x.div(area.w).abs()).mul(smoothstep(0.5, -0.45, at.y.div(area.d))).mul(smoothstep(-0.5, -0.42, at.y.div(area.d)));
    const sun = globals.sunColor.mul(smoothstep(0.02, 0.35, globals.sunDirection.y)).mul(globals.night.oneMinus());
    return vec4(sun.mul(net.clamp(0, 1.4)).mul(edge).mul(0.05), 1);
  })() as unknown as Node;
  const mesh = new Mesh(new PlaneGeometry(area.w, area.d), m);
  mesh.name = 'interior-water-light';
  mesh.position.set(area.x, area.y, area.z);
  // Face down; its lower edge points to -Z, where the windows are.
  mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}
