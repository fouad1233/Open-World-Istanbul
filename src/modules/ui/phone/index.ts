import type { GameModule, Unsubscribe } from '@contracts';
import '@contracts/ext/save.ts';
import './phone.css';
import './apps.css';
import { Cab } from './cab.ts';
import { Errands } from './errands.ts';
import { Inbox, type Kept } from './inbox.ts';
import type { AppMaker, Kit } from './kit.ts';
import { Phone } from './phone.ts';
import { Rumours } from './rumours.ts';
import { Senders } from './senders.ts';

/** One file, one app. */
const APPS = import.meta.glob<AppMaker>('./apps/*.ts', { eager: true, import: 'default' });

let off: Unsubscribe[] = [];
let run: ((dt: number) => void) | null = null;

export default {
  init(ctx) {
    const { services } = ctx, ui = services.get('ui'), inbox = new Inbox(ctx), rumours = new Rumours(ctx), phone = new Phone(ctx, inbox), cab = new Cab(ctx), errands = new Errands(ctx, inbox), senders = new Senders(ctx, inbox, rumours), store: Record<string, number> = {};
    const kit: Kit = {
      ctx, ui, phone, inbox, cab, errands, rumours, store,
      pickOnMap: () => new Promise((done) => {
        const map = services.tryGet('map'), input = services.tryGet('input'), before = map?.waypoint ?? null;
        phone.close();
        if (!map || !input) return done(null);
        input.inject('phone', { actions: { map: true } });
        let seen = false, frames = 0;
        const off = watch(() => {
          if (++frames === 2) input.inject('phone', null);
          seen ||= ui.menuOpen;
          const at = map.waypoint, marked = at !== null && (at.x !== before?.x || at.z !== before.z);
          // Until the map is closed again; it may also not have opened at all.
          if ((seen && !ui.menuOpen) || (!seen && frames > 90)) off(), done(marked ? { x: at.x, z: at.z } : null);
        });
      }),
    };
    const watchers = new Set<() => void>(), watch = (f: () => void): Unsubscribe => (watchers.add(f), () => void watchers.delete(f));
    for (const make of Object.values(APPS)) phone.addApp(make(kit));
    services.provide('phone', phone);
    const kept = services.tryGet('save')?.section('phone', {
      save: () => ({ messages: inbox.list, codes: rumours.known, store }),
      load: (data) => {
        const d = (data ?? {}) as { messages?: Kept[]; codes?: string[]; store?: Record<string, number> };
        inbox.list = Array.isArray(d.messages) ? d.messages.filter((m) => m?.from?.tr && m.text?.tr) : [];
        rumours.known = Array.isArray(d.codes) ? d.codes.filter((c) => typeof c === 'string') : [];
        for (const k of Object.keys(store)) delete store[k];
        Object.assign(store, d.store);
        inbox.tell();
      },
    });
    if (kept) off.push(kept);
    off.push(
      () => phone.dispose(), () => cab.dispose(), () => errands.dispose(), () => senders.dispose(),
      ctx.debug.value('Phone', 'taxi', () => cab.state), ctx.debug.action('Phone', 'call a taxi', () => void cab.call()), ctx.debug.action('Phone', 'invitation', () => void senders.invite()),
    );
    run = (dt) => {
      phone.update(dt);
      cab.update(dt);
      errands.update(dt);
      senders.update(dt);
      for (const f of watchers) f();
    };
  },
  update: (dt) => run?.(dt),
  dispose() {
    for (const undo of off) undo();
    off = [];
    run = null;
  },
} satisfies GameModule;
