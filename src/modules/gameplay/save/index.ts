import type { GameContext, GameModule, LocalText, Unsubscribe } from '@contracts';
import { Autosave, isCalm } from './autosave.ts';
import { AUTO, Saves, type LoadResult } from './saves.ts';
import { savesPage } from './saves-page.ts';
import { LastPlace, playerSection, worldSection } from './sections.ts';
import { statisticsPage } from './statistics/statistics-page.ts';
import { Tracker } from './statistics/tracker.ts';
import { MemoryStore, openStore } from './store.ts';

/** Movements worth an autosave: things the player would hate to lose. */
const WORTH_SAVING = /^(buy|vehicle|car|home|weapon|clothes|service):/;

const NEWS: Readonly<Record<Exclude<LoadResult, 'ok' | 'empty'>, LocalText>> = {
  backup: { tr: 'Son kayıt bozulmuş, bir öncekinden devam ediyorsun.', en: 'The last save was damaged. You continue from the one before.' },
  damaged: { tr: 'Bu kayıt bozulmuş, açılamadı.', en: 'This save is damaged and cannot be opened.' },
};
const NO_STORAGE: LocalText = { tr: 'Tarayıcı kayıt tutmaya izin vermiyor. Oyunun bu sekmeyle birlikte silinir.', en: 'The browser does not allow saving. Your game ends with this tab.' };

class SaveModule {
  readonly #ctx: GameContext;
  readonly #saves: Saves;
  readonly #tracker = new Tracker();
  readonly #place: LastPlace;
  readonly #auto: Autosave;
  readonly #off: Unsubscribe[] = [];
  /** The start screen is over: before that nothing may be written. */
  #playing = false;
  #second = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    const { events, services } = ctx, log = ctx.log('save');
    const store = openStore().then((s) => {
      if (!s) events.emit('ui:toast', { text: NO_STORAGE, icon: 'warning', seconds: 9 });
      return s ?? new MemoryStore();
    });
    this.#saves = new Saves({
      store, log,
      label: () => {
        const at = this.#place.read(), economy = services.tryGet('economy'), ui = services.tryGet('ui');
        const district = at && services.tryGet('world')?.districtAt(at.x, at.z);
        return [district && (ui?.t(district.name) ?? district.name.tr), economy && ui?.money(economy.money)].filter(Boolean).join(' · ') || 'İstanbul';
      },
      loaded: (slot, result) => {
        this.#auto.done();
        if (result === 'backup' || result === 'damaged') events.emit('ui:toast', { text: NEWS[result], icon: 'warning', seconds: 7 });
        if (result === 'ok' || result === 'backup') events.emit('save:loaded', { slot });
      },
      written: (slot) => {
        this.#auto.done();
        events.emit('save:written', { slot, auto: slot === AUTO });
      },
    });
    this.#auto = new Autosave(() => void this.#saves.save(AUTO).catch((e: unknown) => log.error('autosave failed:', e)));
    this.#place = new LastPlace(ctx);
    services.provide('save', Object.assign(this.#saves, { statistics: this.#tracker, requestAutosave: () => this.#auto.request() }));

    this.#saves.section('player', playerSection(ctx, this.#place));
    this.#saves.section('world', worldSection(ctx));
    this.#saves.section('statistics', this.#tracker);

    const hidden = (): void => {
      if (document.hidden && this.#playing && this.#auto.safe) this.#auto.now();
    };
    document.addEventListener('visibilitychange', hidden);
    this.#off.push(
      () => document.removeEventListener('visibilitychange', hidden),
      this.#tracker.listen(ctx),
      events.on('game:started', () => (this.#playing = true)),
      // `?play` and games without a menu module start at once; pictures and tests never write.
      events.once('kernel:ready', () => (this.#playing ||= !ctx.params.has('shot') && (ctx.params.has('play') || !services.has('menus')))),
      events.on('mission:ended', ({ result }) => result === 'done' && this.#auto.request()),
      events.on('economy:changed', ({ delta, reason }) => delta < 0 && WORTH_SAVING.test(reason) && this.#auto.request()),
      events.on('player:damaged', () => this.#auto.hurt()),
      events.on('player:died', () => this.#auto.hurt()),
    );
    ctx.debug.action('save', 'save now', () => void this.#saves.save());
    ctx.debug.action('save', 'load newest', () => void this.#saves.load());
    ctx.debug.value('save', 'safe place', () => this.#auto.safe);
  }

  start(): void {
    const menus = this.#ctx.services.tryGet('menus');
    if (menus) this.#off.push(menus.addPage(statisticsPage(this.#ctx, this.#tracker)), menus.addPage(savesPage(this.#ctx, this.#saves)));
  }

  update(dt: number): void {
    if (!this.#playing) return;
    const player = this.#ctx.services.tryGet('player');
    if (player) this.#tracker.update(dt, player);
    if ((this.#second += dt) < 1) return;
    this.#place.note();
    this.#auto.update(this.#second, isCalm(this.#ctx));
    this.#second = 0;
  }

  dispose(): void {
    for (const off of this.#off) off();
  }
}

let save: SaveModule | null = null;

export default {
  init(ctx) {
    save = new SaveModule(ctx);
  },
  start: () => save?.start(),
  update: (dt) => save?.update(dt),
  dispose() {
    save?.dispose();
    save = null;
  },
} satisfies GameModule;
