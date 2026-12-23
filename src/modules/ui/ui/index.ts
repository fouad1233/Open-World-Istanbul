import type { GameModule } from '@contracts';
import './styles/index.css';
import { Ui } from './ui-service.ts';

let ui: Ui | null = null;

export default {
  runsWhilePaused: true,
  init(ctx) {
    ui = new Ui(ctx);
    ctx.services.provide('ui', ui);
    ctx.debug.toggle('ui', 'HUD', { get: () => ui?.hudVisible ?? false, set: (v) => ui && (ui.hudVisible = v) });
    ctx.debug.action('ui', 'Türkçe / English', () => ctx.settings.set('language', ctx.settings.get('language') === 'tr' ? 'en' : 'tr'));
  },
  update: (dt) => ui?.update(dt),
  dispose() {
    ui?.dispose();
    ui = null;
  },
} satisfies GameModule;
