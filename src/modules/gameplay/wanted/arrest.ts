import type { GameContext, Unsubscribe } from '@contracts';
import '@contracts/ext/combat.ts';
import '@contracts/ext/dialog.ts';
import type { LocalText } from '@contracts';
import { bribeFor, fineFor, GRAB } from './law/rules.ts';
import { nearestStation, openPlace } from './places.ts';
import type { Scene } from './scene.ts';

const GOODBYE: readonly LocalText[] = [
  { tr: 'İfaden alındı, çayın içildi. Bir daha görüşmeyelim.', en: 'Your statement is taken, your tea is drunk. Let us not meet again.' },
  { tr: 'Komiser “bu sefer” dedi. Bu sefer.', en: 'The inspector said “this time”. This time.' },
  { tr: 'Annen aradı, eve ekmek al diyor.', en: 'Your mother called: bring bread on your way home.' },
];
const OFFER_YES: LocalText = { tr: 'Çay parası mı? Estağfurullah… Kimseyi görmedik biz. Dağılın.', en: 'Tea money? Good heavens… We have not seen anybody. Move along.' };
const OFFER_NO: LocalText = { tr: 'Bana mı? Rüşvet mi? Yaz oğlum, ceza ikiye katlandı!', en: 'To me? A bribe? Write it down, son, the fine has just doubled!' };

/** From the hand on the shoulder to the door of the police station. */
export class Arrest {
  readonly #ctx: GameContext;
  readonly #waits: Array<{ left: number; go: () => void }> = [];
  readonly #curtain: HTMLElement | null;
  readonly #unmount: Unsubscribe | undefined;
  readonly #rng;
  /** 0..1 */
  progress = 0;
  busy = false;
  #tries = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.#rng = ctx.rng('wanted/arrest');
    const ui = ctx.services.tryGet('ui');
    this.#curtain = ui && typeof document !== 'undefined' ? document.createElement('div') : null;
    if (this.#curtain) this.#curtain.className = 'wanted-curtain';
    this.#unmount = this.#curtain ? ui!.mount('modal', this.#curtain) : undefined;
  }

  /** `s.grab` is above zero while somebody holds the player. */
  update(dt: number, s: Scene, clean: () => void): void {
    for (let i = this.#waits.length - 1; i >= 0; i--) if ((this.#waits[i]!.left -= dt) <= 0) this.#waits.splice(i, 1)[0]!.go();
    if (this.busy) return;
    const held = s.grab > 0 && s.player.alive;
    this.progress = held ? this.progress + dt / (s.gaveUp ? GRAB * 0.4 : GRAB) : Math.max(0, this.progress - dt * 1.5);
    if (this.progress < 1) return;
    this.busy = true;
    void this.#take(s, clean).catch((error: unknown) => this.#ctx.log('wanted').error('arrest failed:', error)).finally(() => {
      this.busy = false;
      this.progress = 0;
      this.#curtain?.classList.remove('on');
    });
  }

  #after(seconds: number): Promise<void> {
    return new Promise((go) => this.#waits.push({ left: seconds, go }));
  }

  async #take(s: Scene, clean: () => void): Promise<void> {
    const { services, events } = this.#ctx, { player } = s, { level } = s.file, economy = services.tryGet('economy'), dialog = services.tryGet('dialog'), free = player.lock('arrest');
    let factor = 1;
    try {
      player.character.play('hands-up', { upperBody: true });
      const bribe = bribeFor(level);
      if (level <= 2 && dialog && economy && economy.money >= bribe && this.#tries < 2) {
        const pick = await dialog.ask({
          speaker: { tr: 'Polis memuru', en: 'Officer' }, text: { tr: 'Nihayet durdun. Karakola mı gidiyoruz, bir açıklaman mı var?', en: 'You have stopped at last. Off to the station, or do you have an explanation?' },
          options: [{ text: { tr: `Çay parası versem? (${bribe} ₺)`, en: `How about some tea money? (₺${bribe})` } }, { text: { tr: 'Tamam memur bey, gidelim', en: 'All right, officer, let us go' } }],
        });
        // Somebody else has settled it meanwhile.
        if (!s.file.level) return;
        if (pick === 0) {
          this.#tries++;
          if (economy.spend(bribe, 'fine') && this.#rng.chance(level === 1 ? 0.75 : 0.5)) {
            events.emit('ui:subtitle', { speaker: 'Polis memuru', text: OFFER_YES, seconds: 4 });
            return clean();
          }
          events.emit('ui:subtitle', { speaker: 'Polis memuru', text: OFFER_NO, seconds: 4 });
          factor = 2;
        }
      }
      await this.#station(s, level, factor, clean);
    } finally {
      player.character.play('idle', { upperBody: true });
      free();
    }
  }

  async #station(s: Scene, level: number, factor: number, clean: () => void): Promise<void> {
    const { services, events } = this.#ctx, { player } = s, economy = services.tryGet('economy'), world = services.tryGet('world'), env = services.tryGet('environment');
    events.emit('ui:title', { text: { tr: 'Tutuklandın', en: 'Busted' }, style: 'failure', seconds: 3 });
    await this.#after(1.6);
    this.#curtain?.classList.add('on');
    await this.#after(0.9);
    const fine = fineFor(level * factor, economy?.money ?? 0), weapons = services.tryGet('combat')?.confiscate?.() ?? 0;
    if (fine) economy?.spend(fine, 'fine');
    clean();
    if (world) {
      const station = nearestStation(world, player.position);
      await world.prepare(station.x, station.z, 60);
      const at = openPlace(world, station.x, station.z);
      await player.teleport(at);
      events.emit('ui:title', { text: station.name, subtitle: { tr: `Ceza ${fine} ₺${weapons ? `, ${weapons} silaha el kondu` : ''}`, en: `Fine ₺${fine}${weapons ? `, ${weapons} weapon${weapons > 1 ? 's' : ''} taken` : ''}` }, style: 'district', seconds: 5 });
    }
    // An afternoon on a wooden bench.
    if (env) env.setTime((env.timeOfDay + 4) % 24);
    events.emit('player:arrested', { level, fine, weapons });
    await this.#after(0.6);
    this.#curtain?.classList.remove('on');
    events.emit('ui:subtitle', { speaker: 'Nöbetçi memur', text: this.#rng.pick(GOODBYE), seconds: 5 });
  }

  dispose(): void {
    this.#waits.length = 0;
    this.#unmount?.();
  }
}
