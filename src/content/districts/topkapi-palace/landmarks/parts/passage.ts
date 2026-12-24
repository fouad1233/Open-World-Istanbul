import type { GameContext, LandmarkSite, LocalText, Unsubscribe, Vec3 } from '@contracts';

export interface PassageOptions { outside: Vec3; inside: Vec3; enter: LocalText; leave: LocalText }

/**
 * Lets the player through a gate whose passage is blocked by a wall of the map. `outside` lies in front of -Z, `inside` behind +Z.
 */
export function passage(ctx: GameContext, site: LandmarkSite, o: PassageOptions): { dispose(): void } | undefined {
  const interaction = ctx.services.tryGet('interaction');
  if (!interaction) return undefined;
  const way = (id: string, from: Vec3, to: Vec3, yaw: number, prompt: LocalText): Unsubscribe => {
    const [x, y, z] = site.toWorld(from), [toX, , toZ] = site.toWorld(to);
    return interaction.add({
      id: `${site.id}.${id}`, position: { x, y, z }, radius: 4, prompt,
      // Without a height the player lands on whatever ground is there.
      use: async (game) => { await game.services.tryGet('player')?.teleport({ x: toX, z: toZ }, site.yaw + yaw); },
    });
  };
  const off = [way('in', o.outside, o.inside, Math.PI, o.enter), way('out', o.inside, o.outside, 0, o.leave)];
  return { dispose: () => { for (const stop of off) stop(); } };
}
