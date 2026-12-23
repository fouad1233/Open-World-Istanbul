import type { GameContext, ItemDef, LocalText, Npc } from '@contracts';

const REACH = 2.6;
const THANKS: readonly LocalText[] = [
  { tr: 'Aa, bana mı? Çok teşekkür ederim!', en: 'Oh, for me? Thank you so much!' },
  { tr: 'Ne zahmet ettin, sağ ol!', en: 'You shouldn’t have. Thank you!' },
  { tr: 'Ay çok incesin, günümü güzelleştirdin.', en: 'How kind. You have made my day.' },
  { tr: 'Allah razı olsun evladım.', en: 'Bless you, my dear.' },
  { tr: 'Hayırdır, bugün ne günü?', en: 'What’s the occasion?' },
];
const PURR: LocalText = { tr: 'Ayağına sürtündü. Artık arkadaşsınız.', en: 'It rubs against your leg. You are friends now.' };

/** Gives it to the nearest person or animal; false when nobody is there. */
export function giveGift(ctx: GameContext, item: ItemDef): boolean {
  const { services, events, time } = ctx;
  const player = services.tryGet('player');
  const who = player && services.tryGet('entities')?.nearest(player.position, REACH, (e) => e.alive && (e.kind === 'npc' || e.kind === 'animal'));
  if (!player || !who) return false;
  player.character.play('wave', { upperBody: true, once: true });
  if (who.kind === 'npc') {
    const npc = who as Npc;
    npc.command?.({ type: 'animate', animation: 'talk', seconds: 3 });
    npc.say?.(THANKS[(time.frame + item.id.length) % THANKS.length]!, 3.5);
  } else {
    events.emit('ui:toast', { text: PURR, icon: 'heart', seconds: 4 });
  }
  return true;
}
