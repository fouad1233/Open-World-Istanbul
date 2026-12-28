/** Fine goods that exist only around the player: small instanced models, one set of copies per piece of street. */
import type { GameContext, LandmarkSite, ModelBuilderApi, Unsubscribe } from '@contracts';
import { buildModel } from '@kit/model/index.ts';

/** `up`: unit vector out of a floor that climbs; straight up when absent. */
export interface NearSpot { kind: string; x: number; y: number; z: number; ry: number; up?: readonly [number, number, number] }

/** A piece of street in the frame of the landmark; `spots` is asked once, when somebody comes near. */
export interface NearPiece { x0: number; z0: number; x1: number; z1: number; y: number; spots(): readonly NearSpot[]; /** False where a wall hides the goods from a camera at (x, z). */ seen?(x: number, z: number): boolean }

/** Metres from the piece at which its goods appear and go, and at which the kinds are built one by one in advance. */
const SHOW = 17, HIDE = 21, READY = 60;
/** Seconds between two looks at where the camera is. */
const LOOK = 0.25;

export function distanceTo(p: NearPiece, x: number, y: number, z: number): number {
  const dx = p.x1 - p.x0, dz = p.z1 - p.z0, t = Math.max(0, Math.min(1, ((x - p.x0) * dx + (z - p.z0) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - p.x0 - dx * t, z - p.z0 - dz * t, Math.max(0, Math.abs(y - p.y) - 4));
}

/** Column-major matrices: turned about y, leaned with the floor, moved to the spot. */
export function placements(spots: readonly NearSpot[]): Float32Array {
  const m = new Float32Array(spots.length * 16);
  spots.forEach(({ x, y, z, ry, up: [a, b, c] = [0, 1, 0] }, i) => {
    const cos = Math.cos(ry), sin = Math.sin(ry), k = 1 / (1 + b);
    // The shortest turn from (0, 1, 0) to `up`, applied to a level axis (p, 0, q).
    const lean = (p: number, q: number): [number, number, number] => [p - a * k * (a * p + c * q), -(a * p + c * q), q - c * k * (a * p + c * q)];
    m.set([...lean(cos, -sin), 0, a, b, c, 0, ...lean(sin, cos), 0, x, y, z, 1], i * 16);
  });
  return m;
}

export function nearGoods(ctx: GameContext, site: LandmarkSite, name: string, draw: Readonly<Record<string, (b: ModelBuilderApi) => void>>, pieces: readonly NearPiece[]): { update(dt: number): void; dispose(): void } {
  const models = ctx.services.tryGet('models'), jobs = ctx.services.tryGet('jobs'), render = ctx.services.tryGet('render');
  const wanted = new Set<number>(), shown = new Map<number, Unsubscribe[]>(), ready = new Map<string, Promise<Unsubscribe | undefined>>();
  const cos = Math.cos(site.yaw), sin = Math.sin(site.yaw), [px, py, pz] = site.position;
  const ahead = Object.keys(draw);
  let gone = false, wait = 0;
  if (!models || !jobs || !render) return { update: () => {}, dispose: () => {} };

  const keyOf = (kind: string): string => `${name}/near/${kind}`;
  const data = new Map<string, ReturnType<typeof buildModel>>();
  /** Builds a kind once and keeps it as long as the landmark lives. */
  const prepare = (kind: string): Promise<Unsubscribe | undefined> => {
    let p = ready.get(kind);
    if (!p) ready.set(kind, (p = (async () => {
      const model = await jobs.main(() => buildModel(draw[kind]!, { lod: 0, seed: keyOf(kind) }));
      data.set(kind, model);
      return models.prepare?.(keyOf(kind), model, { moving: false });
    })()));
    return p;
  };
  const show = async (i: number): Promise<void> => {
    const all = await jobs.main(() => pieces[i]!.spots()), off: Unsubscribe[] = [];
    for (const kind of new Set(all.map((s) => s.kind))) {
      const spots = all.filter((s) => s.kind === kind);
      await prepare(kind);
      await jobs.main(() => {
        if (gone || !wanted.has(i)) return;
        const { root, dispose } = models.instanced(keyOf(kind), data.get(kind)!, placements(spots));
        root.position.set(px, py, pz);
        root.rotation.y = site.yaw;
        // The hall is dark anyway; its walls keep the sun out.
        root.traverse((o) => void (o.castShadow = false));
        render.scene.add(root);
        off.push(dispose);
      });
    }
    if (gone || !wanted.has(i)) for (const f of off) f();
    else shown.set(i, off);
  };
  return {
    update(dt) {
      if ((wait -= dt) > 0) return;
      wait = LOOK;
      const { x, y, z } = render.camera.position, dx = x - px, dz = z - pz, lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
      let nearest = Infinity;
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i]!, d = p.seen?.(lx, lz) === false ? Infinity : distanceTo(p, lx, y - py, lz);
        nearest = Math.min(nearest, d);
        if (d < SHOW && !wanted.has(i)) {
          wanted.add(i);
          show(i).catch((error: unknown) => ctx.log(name).error('goods near the player:', error));
        } else if (d > HIDE && shown.has(i)) {
          wanted.delete(i);
          for (const f of shown.get(i)!) f();
          shown.delete(i);
        }
      }
      if (nearest < READY && ahead.length) void prepare(ahead.pop()!);
    },
    dispose() {
      gone = true;
      for (const off of shown.values()) for (const f of off) f();
      shown.clear();
      for (const p of ready.values()) void p.then((release) => release?.());
    },
  };
}
