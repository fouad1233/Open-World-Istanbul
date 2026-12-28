/** Fine things that exist only around the camera: small models, one set of instanced copies per kind and piece of street. */
import type { GameContext, LandmarkSite, ModelBuilderApi, ModelData, Unsubscribe } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import { distanceTo, type NearPiece, placements } from './places.ts';

/** Metres from the piece at which its copies appear and go, and at which the kinds are built one by one in advance. */
export const SHOW = 17, HIDE = 21, READY = 60;
/** Seconds between two looks at where the camera is. */
export const LOOK = 0.25;

/** Copies of one piece; `over` once the camera has left, also while they are still being made. */
interface Shown { off: Unsubscribe[]; over: boolean }

/**
 * For `live` of a landmark: shows the copies of every piece the camera is near to and gives them back behind it.
 * `name` keeps the models of two callers apart; `draw` holds one drawing per kind, built once, with the front to −Z.
 */
export function nearCopies(ctx: GameContext, site: LandmarkSite, name: string, draw: Readonly<Record<string, (b: ModelBuilderApi) => void>>, pieces: readonly NearPiece[]): { update(dt: number): void; dispose(): void } {
  const models = ctx.services.tryGet('models'), jobs = ctx.services.tryGet('jobs'), render = ctx.services.tryGet('render');
  if (!models || !jobs || !render) return { update: () => {}, dispose: () => {} };
  const shown = new Map<number, Shown>(), ready = new Map<string, Promise<ModelData>>(), release: Unsubscribe[] = [], ahead = Object.keys(draw);
  const cos = Math.cos(site.yaw), sin = Math.sin(site.yaw), [px, py, pz] = site.position, keyOf = (kind: string): string => `${name}/near/${kind}`;
  let gone = false, wait = 0;
  const watch = (work: Promise<unknown>): void => void work.catch((error: unknown) => ctx.log(name).error('things near the camera:', error));

  const giveBack = (): void => { for (const off of release.splice(0)) off(); };
  const build = async (kind: string): Promise<ModelData> => {
    const key = keyOf(kind), data = await jobs.main(() => buildModel(draw[kind]!, { lod: 0, seed: key }));
    const off = gone ? undefined : await models.prepare?.(key, data, { moving: false });
    if (off) release.push(off);
    // The landmark may have gone while its models were being made.
    if (gone) giveBack();
    return data;
  };
  /** Every kind is built once and kept as long as the landmark lives. */
  const kindOf = (kind: string): Promise<ModelData> => {
    let data = ready.get(kind);
    if (!data) ready.set(kind, (data = build(kind)));
    return data;
  };
  const show = async (i: number): Promise<void> => {
    const here: Shown = { off: [], over: false };
    shown.set(i, here);
    const all = await jobs.main(() => pieces[i]!.spots());
    for (const kind of new Set(all.map((s) => s.kind))) {
      if (here.over) return;
      const data = await kindOf(kind);
      await jobs.main(() => {
        if (here.over) return;
        const { root, dispose } = models.instanced(keyOf(kind), data, placements(all.filter((s) => s.kind === kind)));
        root.position.set(px, py, pz);
        root.rotation.y = site.yaw;
        // So small that nobody misses their shadow, and every shadow map would draw them again.
        root.traverse((o) => void (o.castShadow = false));
        render.scene.add(root);
        here.off.push(dispose);
      });
    }
  };
  const hide = (i: number): void => {
    const here = shown.get(i)!;
    here.over = true;
    for (const off of here.off) off();
    shown.delete(i);
  };
  return {
    update(dt) {
      if (gone || (wait -= dt) > 0) return;
      wait = LOOK;
      const { x, y, z } = render.camera.position, dx = x - px, dz = z - pz, lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
      let nearest = Infinity;
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i]!, d = p.seen?.(lx, lz) === false ? Infinity : distanceTo(p, lx, y - py, lz);
        nearest = Math.min(nearest, d);
        if (d < SHOW && !shown.has(i)) watch(show(i));
        else if (d > HIDE && shown.has(i)) hide(i);
      }
      if (nearest < READY && ahead.length) watch(kindOf(ahead.pop()!));
    },
    dispose() {
      gone = true;
      for (const i of [...shown.keys()]) hide(i);
      giveBack();
    },
  };
}
