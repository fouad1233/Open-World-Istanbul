import type { GameModule, Unsubscribe } from '@contracts';
import '@contracts/ext/hud.ts';
import './hud.css';
import { NameCards, RadioCard } from './cards.ts';
import { Centre } from './centre.ts';
import { Money, Wanted, Weapon } from './corner.ts';
import { Drive } from './drive.ts';
import { Objective, Prompt, Subtitles } from './lines.ts';
import { el, type HudPart, type HudWorld } from './part.ts';
import { Vitals } from './vitals.ts';

/** With the display switched off, these still help: what a key does, what people say, what to do. */
const ALWAYS: ReadonlyArray<new (world: HudWorld) => HudPart> = [Prompt, Objective, Subtitles];
const PARTS: ReadonlyArray<new (world: HudWorld) => HudPart> = [Centre, Wanted, Money, Weapon, Drive, NameCards, RadioCard];

let home: HTMLElement | null = null;
let parts: HudPart[] = [];
let off: Unsubscribe[] = [];
let mode: 'auto' | 'always' | 'off' = 'auto';

export default {
  init(ctx) {
    const radar = el('div', 'hud-radar');
    home = el('div', 'hud-home', radar);
    off.push(ctx.services.get('ui').dock('bottom-left', home, 10));
    ctx.services.provide('hud', { radar });
  },
  start(ctx) {
    const { services, settings, events } = ctx;
    const world: HudWorld = {
      ctx, ui: services.get('ui'), player: services.tryGet('player'), camera: services.tryGet('camera'), input: services.tryGet('input'),
      economy: services.tryGet('economy'), wanted: services.tryGet('wanted'), combat: services.tryGet('combat'), interaction: services.tryGet('interaction'),
      radio: services.tryGet('radio'), roads: services.tryGet('roads'),
    };
    parts = [new Vitals(world, home!), ...[...PARTS, ...ALWAYS].map((Part) => new Part(world))];
    const root = document.getElementById('ui')!;
    const apply = (): void => {
      mode = settings.get('hud') ?? 'auto';
      root.toggleAttribute('data-hud-minimal', mode === 'off');
      for (const part of parts) part.refresh?.();
    };
    apply();
    off.push(events.on('settings:changed', ({ key }) => {
      if (key === 'hud' || key === 'language' || key === 'units') apply();
    }));
  },
  update(dt) {
    for (const part of parts) part.update(dt, mode === 'always');
  },
  dispose() {
    for (const part of parts) part.dispose?.();
    for (const undo of off) undo();
    parts = [];
    off = [];
  },
} satisfies GameModule;
