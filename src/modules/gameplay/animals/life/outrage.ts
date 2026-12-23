import type { DamageInfo, GameContext, LocalText, Npc } from '@contracts';
import '@contracts/ext/animals.ts';
import type { Creature } from './creature.ts';

/** What people shout when somebody hurts an animal in front of them. */
const LINES: readonly LocalText[] = [
  { tr: 'Ne istiyorsun hayvandan, vicdansız!', en: 'What did that animal do to you, you heartless man!' },
  { tr: 'Utanmıyor musun sen? Dokunma ona!', en: 'Have you no shame? Leave it alone!' },
  { tr: 'O bizim mahallenin canı! Çek elini!', en: 'That one belongs to our street! Hands off!' },
  { tr: 'Polisi arıyorum, sakın kaçma!', en: "I'm calling the police, don't you run!" },
  { tr: 'Senin canın can da onunki değil mi?', en: 'You think only your life matters?' },
];
const WITNESS = 22;

/** Harm is never rewarded: the animal is gone for good, the people nearby are furious and somebody calls the police. */
export function outrage(ctx: GameContext, c: Creature, info: DamageInfo): void {
  const { services, events } = ctx, player = services.tryGet('player'), by = info.source ?? null, p = c.position;
  events.emit('animal:harmed', { animal: c, by, position: [p.x, p.y, p.z] });
  if (!player || !by || (by !== player && by !== player.vehicle)) return;
  const seen: Npc[] = [];
  for (const npc of services.tryGet('npcs')?.all ?? []) {
    if (npc.alive && Math.hypot(npc.position.x - p.x, npc.position.z - p.z) < WITNESS) seen.push(npc);
  }
  seen.sort((a, b) => Math.hypot(a.position.x - p.x, a.position.z - p.z) - Math.hypot(b.position.x - p.x, b.position.z - p.z));
  seen.slice(0, 3).forEach((npc, i) => npc.say(LINES[(npc.id + i) % LINES.length]!, 4));
  if (seen.length && info.type !== 'collision') services.tryGet('wanted')?.crime('assault', p, c);
}
