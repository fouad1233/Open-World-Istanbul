import type { GameContext, Vec3 } from '@contracts';
import type { MissionPlace } from '@contracts/ext/missions.ts';

/** From places on the map to points under the feet. */
export class Places {
  readonly #ctx: GameContext;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  point(at: MissionPlace): Vec3 {
    if (at.length === 3) return at;
    const world = this.#ctx.services.tryGet('world');
    if (!world) return [0, 0, 0];
    const { x, z } = world.toLocal(at);
    return [x, world.isWater(x, z) ? Math.max(0, world.surfaceHeight(x, z)) : world.surfaceHeight(x, z), z];
  }

  /** Far tiles only know the ground to a few metres; the height is asked again while the player comes closer. */
  live(at: MissionPlace): () => Vec3 {
    let p = this.point(at), calls = 0;
    return () => {
      if (at.length === 2 && ++calls % 40 === 0) p = this.point(at);
      return p;
    };
  }

  road(at: MissionPlace, headingDeg?: number): { position: Vec3; yaw: number } {
    const [x, y, z] = this.point(at), roads = this.#ctx.services.tryGet('roads'), wish = headingDeg === undefined ? null : (-headingDeg * Math.PI) / 180;
    const hit = roads?.nearest(x, z, { mode: 'car', maxDistance: 120 });
    if (!roads || !hit) return { position: [x, y, z], yaw: wish ?? 0 };
    const lanes = ([1, -1] as const).filter((d) => (d === 1 ? hit.edge.lanesForward : hit.edge.lanesBackward) > 0).map((direction) => {
      const s = hit.lane.direction === direction ? hit.lane.s : hit.edge.length - hit.lane.s;
      const count = direction === 1 ? hit.edge.lanesForward : hit.edge.lanesBackward;
      return roads.sample({ edge: hit.edge.id, direction, lane: count - 1, s });
    });
    // `sample` may reuse its result, so take the numbers out at once.
    const best = lanes.map((l) => ({ ...l })).sort((a, b) => off(a.yaw, wish) - off(b.yaw, wish))[0];
    return best ? { position: [best.x, best.y, best.z], yaw: best.yaw } : { position: hit.point, yaw: wish ?? 0 };
  }

  way(from: MissionPlace, to: MissionPlace): number {
    const a = this.point(from), b = this.point(to);
    return this.#ctx.services.tryGet('roads')?.route([a[0], a[2]], [b[0], b[2]])?.length ?? Math.hypot(a[0] - b[0], a[2] - b[2]) * 1.3;
  }
}

const off = (yaw: number, wish: number | null): number => (wish === null ? 0 : 1 - Math.cos(yaw - wish));
