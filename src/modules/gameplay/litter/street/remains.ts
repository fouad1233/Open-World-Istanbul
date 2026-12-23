import type { EntityRef, GameContext } from '@contracts';
import type { WorldItems } from '../world-items.ts';

const WITH_MONEY = 0.6, MOST_MONEY = 380, KEEP = 180;

/** What a person leaves behind: some money, and the weapon named in a tag `weapon:<id>`. */
export function leaveRemains(ctx: GameContext, items: WorldItems, entity: EntityRef, random: () => number): void {
  if (entity.kind !== 'npc') return;
  const { x, y, z } = entity.position;
  const toss = (): [number, number, number] => [(random() - 0.5) * 2.4, 1.6, (random() - 0.5) * 2.4];
  if (random() < WITH_MONEY) items.drop({ item: 'money', count: 20 + Math.round(random() ** 2 * (MOST_MONEY / 5)) * 5, position: [x, y + 0.9, z], velocity: toss(), auto: true, from: entity, lifetime: KEEP });
  for (const tag of entity.tags) {
    const weapon = tag.startsWith('weapon:') ? tag.slice(7) : '';
    if (ctx.services.tryGet('combat')?.weapons.has(weapon)) items.drop({ item: weapon, position: [x, y + 1.1, z], velocity: toss(), from: entity, lifetime: KEEP });
  }
}
