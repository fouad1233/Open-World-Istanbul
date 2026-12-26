import type { GameModule, Unsubscribe } from '@contracts';
import '@contracts/ext/seating.ts';
import type { PhotoService } from '@contracts/ext/photos.ts';
import './photo-mode.css';
import { Album } from './album.ts';
import { GOOD } from './score.ts';
import { Sight } from './sight.ts';
import { Studio } from './studio.ts';

let off: Unsubscribe[] = [];
let service: (PhotoService & { studio: Studio | null; update(dt: number): void }) | null = null;

export default {
  // The world stands still while this module works.
  runsWhilePaused: true,

  init(ctx) {
    const { services } = ctx, ui = services.get('ui'), album = new Album(), best = new Map<string, number>();
    let sight: Sight | null = null, wanted = false, last = performance.now();
    const eye = (): Sight => (sight ??= new Sight(ctx));
    service = {
      album, best, studio: null,
      get active() {
        return service?.studio != null;
      },
      get targets() {
        return eye().count;
      },
      // Not at once: whoever calls may still have a menu to close.
      open: () => void (wanted = true),
      close() {
        service?.studio?.dispose();
        if (service) service.studio = null;
      },
      update() {
        const s = service!, input = services.tryGet('input'), now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (s.studio) {
          if (input?.pressed('photo') || input?.pressed('pause')) s.close();
          else s.studio.update(dt);
          return;
        }
        if ((wanted || (input?.pressed('photo') && input.context !== 'free')) && !ui.menuOpen && !ctx.time.paused && services.tryGet('player')?.mode !== 'dead') s.studio = new Studio(ctx, eye(), album, best, () => s.close());
        // The studio opens a menu of its own: without the first half the camera would come back after every goodbye.
        wanted &&= !s.studio && ui.menuOpen;
      },
    };
    services.provide('photos', service);
    const kept = services.tryGet('save')?.section('photos', {
      save: () => Object.fromEntries(best),
      load: (data) => {
        best.clear();
        for (const [id, score] of Object.entries((data ?? {}) as Record<string, number>)) if (typeof score === 'number') best.set(id, score);
      },
    });
    if (kept) off.push(kept);
    off.push(() => album.dispose(), ctx.debug.value('Photo', 'landmarks collected', () => `${[...best.values()].filter((v) => v >= GOOD).length} / ${sight?.count ?? '?'}`), ctx.debug.action('Photo', 'open', () => service?.open()));
  },

  update: (dt) => service?.update(dt),
  lateUpdate: () => service?.studio?.lateUpdate(),
  render: () => service?.studio?.drawn(),

  dispose() {
    service?.close();
    for (const undo of off) undo();
    off = [];
    service = null;
  },
} satisfies GameModule;
