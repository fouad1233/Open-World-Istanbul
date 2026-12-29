import type { Node, TextureNode, UniformNode, Vector2 } from 'three/webgpu';
import { float, ivec2, max, min, screenCoordinate, select, smoothstep, vec2, vec4 } from 'three/tsl';
import { FLEETING } from '@kit/render/fleeting.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V4 = Node<'vec4'>;
type I2 = Node<'ivec2'>;

/** What far things count as, in metres: half floats end at 65504. */
const FAR = 60000;
/** Share of the distance and metres by which something must have stood in front to have hidden a surface. */
const HIDES = 0.03, HIDES_LEAST = 0.15;
/** Steps of brightness between a line and both its sides: from here on it counts, and here fully. */
const LINE = 0.025, LINE_FULL = 0.09;
/** What a line loses with every picture that does not hit it: longer than one round of the camera through the pixel. */
const FORGETS = 1 / 20;
/** Pixels of the scene by which a line may move against what is seen beside it: a pole near the road leaves its place in front of the hills, and so does a car in front of a kerb. */
const APART = 0.5;

/** See `Surface.way`. */
export const BODY = 2.5, BRIEF = 4.5;

const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;

/** What the shader of the way needs from outside. */
export interface WayInputs {
  /** Depth of the scene, and whether near things have the larger numbers. */
  depth: TextureNode;
  reversed: boolean;
  metres(depth: F): F;
  /** The scene as it was drawn; alpha below 1 = something fleeting, see `kit/render/fleeting.ts`. */
  scene: TextureNode;
  /** The finished small picture, brightness in alpha. */
  picture: TextureNode;
  /** The same as this, one picture ago; `known` = 0: there is none. */
  past: TextureNode;
  known: UniformNode<'float', number>;
  /** Half the view one metre ahead, pixels of the scene, place inside a pixel where the camera looks. */
  lens: UniformNode<'vec2', Vector2>;
  size: UniformNode<'vec2', Vector2>;
  shift: UniformNode<'vec2', Vector2>;
}

export interface Surface {
  /** Place of the nearest surface around the pixel in the frame of the camera. */
  readonly place: V4;
  /**
   * xy = way since the last picture as a share of the picture, z = farthest metres around, w = 0..1 how much of a thin line it is, or -1: it was not in sight.
   * With `limbs` = part of a body that also moves in itself: `BODY`, or -`BODY` when it was not in sight. `BRIEF`: here only in this picture.
   */
  way(before: V4, limbs?: Node<'bool'>): V4;
}

/**
 * Where does the surface of this pixel come from? The nearest one of nine counts, so an edge travels with what stands in front. A surface has a past
 * unless something nearer covered all nine pixels there. Thin lines (wires, railings, glazing bars) are hit by one picture and missed by the next:
 * they are marked for a while, so the mixing does not take their past for a mistake.
 */
export function surface({ depth, reversed, metres, scene, picture, past, known, lens, size, shift }: WayInputs): Surface {
  const here = ivec2(screenCoordinate.xy).toConst() as unknown as I2, last = ivec2(size).sub(1).toConst();
  const at = (x: number, y: number): I2 => min(max(here.add(ivec2(x, y)) as never, ivec2(0) as never), last as never) as unknown as I2;
  const deep = (p: I2): F => (depth as unknown as { load(p: I2): V4 }).load(p).r.toConst() as unknown as F;
  const middle = deep(here), near = middle.toVar() as unknown as F & { assign(v: unknown): void }, far = middle.toVar() as unknown as F & { assign(v: unknown): void }, off = vec2(0).toVar();
  for (const [x, y] of AROUND) {
    const d = deep(at(x, y)), nearer = (reversed ? d.greaterThan(near) : d.lessThan(near)).toConst();
    off.assign(select(nearer, vec2(x, y), off));
    near.assign(select(nearer, d, near));
    far.assign(reversed ? min(far, d) : max(far, d));
  }
  const z = metres(near).min(FAR).toConst() as F, spot = vec2(here).add(off).add(0.5).add(shift).div(size).toConst();
  const place = vec4(spot.mul(2).sub(1).mul(vec2(1, -1)).mul(lens).mul(z), z.negate(), 1).toConst() as unknown as V4;

  const line = (): F => {
    const light = (x: number, y: number): F => (picture as unknown as { load(p: I2): V4 }).load(at(x, y)).a.toConst() as unknown as F;
    const m = light(0, 0), [a, b, c, d, e, f, g, h] = AROUND.map(([x, y]) => light(x, y)) as [F, F, F, F, F, F, F, F];
    // Brighter or darker than both sides, across in any of four directions.
    let up: F = float(0) as F, down: F = float(0) as F;
    for (const [p, q] of [[a, h], [b, g], [c, f], [d, e]] as const) {
      up = max(up, min(m.sub(p), m.sub(q))) as F;
      down = max(down, min(p.sub(m), q.sub(m))) as F;
    }
    return smoothstep(LINE, LINE_FULL, max(up, down)) as F;
  };
  return {
    place,
    way: (before, limbs) => {
      const way = spot.sub(before.xy.div(before.w).mul(vec2(0.5, -0.5)).add(0.5)).toConst() as unknown as V2, from = vec2(here).add(0.5).div(size).sub(way).toConst();
      const inside = from.x.greaterThan(0).and(from.y.greaterThan(0)).and(from.x.lessThan(1)).and(from.y.lessThan(1)).and(before.w.greaterThan(0.05));
      const old = (past as unknown as { load(p: I2): V4 }).load(min(max(ivec2(from.mul(size)) as never, ivec2(0) as never), last as never) as unknown as I2).toConst();
      const hidden = known.greaterThan(0).and(old.z.lessThan(before.w.mul(1 - HIDES).sub(HIDES_LEAST)));
      // Something else went by here in the last picture: what it left behind is no line, even where there is one.
      const together = old.xy.sub(way).mul(size).length().lessThan(APART);
      const lines = select(together.or(known.lessThan(0.5)), max(line(), select(old.w.greaterThan(1.5), 0, old.w.max(0)).mul(known).sub(FORGETS)).clamp(0, 1), 0), seen = inside.and(hidden.not());
      const kind = limbs ? select(limbs, select(seen, BODY, -BODY), select(seen, lines, -1)) : select(seen, lines, -1);
      const brief = (scene as unknown as { load(p: I2): V4 }).load(here).a.lessThan(FLEETING);
      return vec4(way, metres(far).min(FAR), select(brief, BRIEF, kind)) as unknown as V4;
    },
  };
}
