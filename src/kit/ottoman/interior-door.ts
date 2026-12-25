import type { GameContext, LocalText, Vec3 } from '@contracts';
import '@contracts/ext/interiors.ts';

/** Door of a great building: the prompt stands at the portal and one comes out where one went in. `at` and `out` in metres of the landmark. */
export function interiorDoor(ctx: GameContext, site: { id: string; yaw: number; toWorld(p: Vec3): Vec3 }, room: string, name: LocalText, at: Vec3, out: Vec3): { dispose(): void } | undefined {
  const { services } = ctx, [x, y, z] = site.toWorld(at);
  const off = services.tryGet('interaction')?.add({
    id: `${site.id}.enter`, position: { x, y: y + 1.1, z }, radius: 3, priority: 1, prompt: { tr: `${name.tr}: içeri gir`, en: `Enter: ${name.en}` }, enabled: () => !services.tryGet('interiors')?.current,
    use: () => services.tryGet('interiors')?.enter(room, { exitTo: site.toWorld(out), exitYaw: site.yaw }),
  });
  return off && { dispose: off };
}
