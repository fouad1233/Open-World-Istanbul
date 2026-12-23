import type { GameContext } from '@contracts';
import type { WorldItem } from './world-items.ts';

/** Puts a thing from the ground where it belongs: wallet, holster or backpack. */
export function pocket(ctx: GameContext, item: WorldItem): boolean {
  const { services, events } = ctx, player = services.get('player'), combat = services.tryGet('combat'), inventory = services.tryGet('inventory');
  if (item.item === 'money') services.tryGet('economy')?.earn(item.count, 'found');
  else if (combat?.weapons.has(item.item)) combat.give(item.item, item.count > 1 ? item.count : undefined);
  else if (inventory) inventory.add(item.item, item.count);
  else return false;
  if (!item.auto && player.mode === 'foot') player.character.play('pickup', { once: true, upperBody: true });
  services.tryGet('audio')?.play(item.item === 'money' ? 'ui.money' : 'ui.pickup', { bus: 'ui', volume: 0.7 });
  events.emit('litter:picked', { item: item.item, count: item.count });
  return true;
}
