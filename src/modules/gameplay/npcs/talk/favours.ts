import type { GameContext, LocalText } from '@contracts';
import type { Favour } from '@contracts/ext/npcs.ts';
import type { Person } from '../body/person.ts';
import type { City } from '../life/city.ts';

/** Things somebody might be short of; only items the backpack knows are asked for. */
const WISHES: ReadonlyArray<{ item: string; ask: LocalText }> = [
  { item: 'simit', ask: { tr: 'Sabahtan beri ayaktayım, bir simit kapıp gelir misin? Parasını fazlasıyla veririm.', en: 'I’ve been on my feet since morning. Could you grab me a simit? I’ll pay you more than it costs.' } },
  { item: 'tea', ask: { tr: 'Tezgâhı bırakamıyorum. Bir bardak çay getirsen, dünyalar benim olur.', en: 'I can’t leave my place. If you brought me a glass of tea I’d be so happy.' } },
  { item: 'water', ask: { tr: 'Dilim damağıma yapıştı. Bir şişe su bulabilir misin bana?', en: 'My mouth is dry as dust. Could you find me a bottle of water?' } },
];
const ERRANDS: ReadonlyArray<LocalText> = [
  { tr: 'Şu zarfı ilerideki dükkâna bırakır mısın? Dizlerim tutmuyor artık.', en: 'Could you drop this envelope at the shop up the road? My knees won’t carry me.' },
  { tr: 'Kuzenim dükkânında anahtarını unutmuş, bende kaldı. Götürüversen?', en: 'My cousin left his keys with me. Would you take them to his shop?' },
  { tr: 'Bu paketi bekliyorlar, ben yetişemem. Bir koşu gider misin?', en: 'They’re waiting for this parcel and I won’t make it. Could you run over?' },
];
/** Seconds until people stop waiting. */
const PATIENCE = 900;

/** One small favour at a time: bring this, fetch that. Missions may listen to `npc:favour` and make more of it. */
export class Favours {
  active: { npc: Person; favour: Favour; until: number; blip: (() => void) | null } | null = null;
  readonly #ctx: GameContext;
  readonly #city: City;

  constructor(ctx: GameContext, city: City) {
    this.#ctx = ctx;
    this.#city = city;
  }

  /** What this person would ask for; null when they need nothing. The question belongs to the favour. */
  offer(p: Person): { favour: Favour; ask: LocalText } | null {
    if (this.active || p.tags.has('police') || p.tags.has('visitor') || p.tags.has('child')) return null;
    const { services } = this.#ctx, items = services.tryGet('inventory')?.items, { x, z } = p.position, wish = p.rng.pick(WISHES);
    if (items?.has(wish.item) && p.rng.chance(0.5)) return { favour: { kind: 'fetch', title: { tr: `Getir: ${items.get(wish.item)!.name.tr}`, en: `Bring: ${items.get(wish.item)!.name.en}` }, item: wish.item, reward: Math.round((items.get(wish.item)!.price * 2 + 40) / 5) * 5 }, ask: wish.ask };
    for (let k = 0; k < 6; k++) {
      const door = this.#city.door(x + p.rng.range(-90, 90), z + p.rng.range(-90, 90), 90, p.rng), d = door ? p.far(door.x, door.z) : 0;
      if (door && d > 60) return { favour: { kind: 'deliver', title: { tr: 'Emaneti dükkâna götür', en: 'Take it to the shop' }, to: [door.x, p.position.y, door.z], reward: Math.round((60 + d * 0.5) / 10) * 10 }, ask: p.rng.pick(ERRANDS) };
    }
    return null;
  }

  accept(npc: Person, favour: Favour): void {
    const { services, events } = this.#ctx, at = favour.to ?? [npc.position.x, npc.position.y, npc.position.z], map = services.tryGet('map');
    npc.persistent = true;
    this.active = { npc, favour, until: this.#city.now + PATIENCE, blip: map?.addBlip({ position: { x: at[0], y: at[1], z: at[2] }, icon: 'job', label: favour.title, sticky: true }) ?? null };
    if (favour.to) map?.setWaypoint({ x: at[0], z: at[2] });
    events.emit('npc:favour', { npc, favour, state: 'accepted' });
    events.emit('ui:help', { text: favour.title, seconds: 6 });
  }

  update(): void {
    const a = this.active, me = this.#city.player;
    if (!a || !me) return;
    const { favour, npc } = a, { services } = this.#ctx, near = (x: number, z: number, r: number): boolean => Math.hypot(me.position.x - x, me.position.z - z) < r;
    if (favour.kind === 'deliver' && favour.to && near(favour.to[0], favour.to[2], 4.5)) this.#close('done');
    else if (favour.kind === 'fetch' && npc.alive && near(npc.position.x, npc.position.z, 2.6) && services.tryGet('inventory')?.remove(favour.item!)) {
      npc.say({ tr: 'Hay yaşa! Al bakalım, hakkın.', en: 'You’re a star! Here, you’ve earned it.' }, 4);
      this.#close('done');
    } else if (this.#city.now > a.until || !npc.alive) this.#close('dropped');
  }

  #close(state: 'done' | 'dropped'): void {
    const { npc, favour, blip } = this.active!, { services, events } = this.#ctx;
    this.active = null;
    blip?.();
    if (!npc.tags.has('station') && !npc.tags.has('scene')) npc.persistent = false;
    if (state === 'done') {
      services.tryGet('economy')?.earn(favour.reward, 'job:favour');
      events.emit('ui:toast', { text: { tr: `Emanet yerini buldu. +${favour.reward} ₺`, en: `Favour done. +₺${favour.reward}` }, seconds: 4 });
    }
    events.emit('npc:favour', { npc, favour, state });
  }

  dispose(): void {
    this.active?.blip?.();
    this.active = null;
  }
}
