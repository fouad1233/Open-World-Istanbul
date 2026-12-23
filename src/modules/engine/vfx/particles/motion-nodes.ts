import type { Node } from 'three/webgpu';
import { exp, float, floor, Fn, If, log, max, pow, sin, sqrt, vec3 } from 'three/tsl';
import { FRICTION, LEAST_BOUNCE } from './motion.ts';

interface Path {
  start: Node<'vec3'>;
  speed: Node<'vec3'>;
  /** x and z of the wind this particle was born into. */
  wind: Node<'vec2'>;
  /** Drag, gravity, wind share, turbulence. */
  forces: Node<'vec4'>;
  /** What the ground does, see `GROUND`. */
  hit: Node<'float'>;
  ground: Node<'float'>;
  random: Node<'vec4'>;
}

/** `positionAt` and `bounceHeight` of `motion.ts` in the vertex shader, plus the wandering, which sorting can ignore. */
export function pathNode(p: Path, age: Node<'float'>): Node<'vec3'> {
  return Fn(() => {
    const drag = p.forces.x, gravity = p.forces.y, t = age.max(0).toConst();
    const lost = exp(drag.mul(t).negate()).oneMinus().div(drag).toVar();
    const height = float(0).toVar();
    If(p.hit.greaterThanEqual(0), () => {
      const h = p.start.y.sub(p.ground).max(0).toConst();
      const impact = sqrt(p.speed.y.mul(p.speed.y).add(gravity.mul(h).mul(2))).toConst();
      const first = p.speed.y.add(impact).div(gravity).toConst();
      height.assign(h.add(p.speed.y.mul(t)).sub(gravity.mul(t).mul(t).mul(0.5)));
      If(t.greaterThan(first), () => {
        const after = t.sub(first).toConst(), e = max(p.hit, LEAST_BOUNCE).toConst();
        lost.assign(exp(drag.mul(first).negate()).mul(exp(after.mul(-FRICTION)).oneMinus().mul(drag).div(FRICTION).oneMinus()).oneMinus().div(drag));
        const up = e.mul(impact).toConst(), hop = up.mul(2).div(gravity).max(1e-6).toConst();
        const left = after.mul(e.oneMinus()).div(hop).oneMinus().toConst();
        height.assign(0);
        If(left.greaterThan(1e-4), () => {
          const shrink = pow(e, floor(log(left).div(log(e)))).toConst();
          const s = after.sub(hop.mul(shrink.oneMinus()).div(e.oneMinus())).toConst();
          height.assign(up.mul(shrink).mul(s).sub(gravity.mul(s).mul(s).mul(0.5)).max(0));
        });
      });
      height.addAssign(p.ground);
    }).Else(() => {
      const fall = gravity.div(drag).negate();
      height.assign(p.start.y.add(p.speed.y.sub(fall).mul(lost)).add(fall.mul(t)));
    });
    const flat = p.start.xz.add(p.speed.xz.sub(p.wind).mul(lost)).add(p.wind.mul(t));
    const phase = p.random.mul(6.283).toConst();
    const wander = vec3(
      sin(t.mul(1.7).add(phase.x)).sub(sin(phase.x)), sin(t.mul(1.3).add(phase.y)).sub(sin(phase.y)).mul(0.5), sin(t.mul(1.9).add(phase.z)).sub(sin(phase.z)),
    ).add(vec3(sin(t.mul(4.3).add(phase.w)).sub(sin(phase.w)), 0, sin(t.mul(3.7).add(phase.x)).sub(sin(phase.x))).mul(0.3));
    return vec3(flat.x, height, flat.y).add(wander.mul(p.forces.w));
  })() as unknown as Node<'vec3'>;
}
