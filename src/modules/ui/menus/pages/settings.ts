import type { GameContext, GameSettings, UiService } from '@contracts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import { byTouch, el, say } from '../dom.ts';
import { actionRow, choiceRow, confirmPress, sliderRow, toggleRow, type Row } from '../rows.ts';
import { formatSetting, SETTING_GROUPS, type SettingRow } from '../settings-spec.ts';

let lastGroup = SETTING_GROUPS[0]!.id;

function build(ctx: GameContext, ui: UiService, spec: SettingRow, test: () => void): Row {
  const { settings } = ctx;
  const set = (key: keyof GameSettings, value: unknown): void => settings.set(key, value as never);
  switch (spec.kind) {
    case 'fullscreen':
      return toggleRow(ui, {
        name: spec.name, get: () => document.fullscreenElement !== null,
        set: (on) => void (on ? document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }) : document.exitFullscreen?.())?.catch(() => {}),
      });
    case 'action':
      return actionRow(ui, { ...spec, run: test });
    case 'toggle':
      return toggleRow(ui, { ...spec, get: () => settings.get(spec.key) ?? spec.fallback ?? false, set: (v) => set(spec.key, v) });
    case 'choice':
      return choiceRow<string>(ui, { ...spec, get: () => (settings.get(spec.key) as string | undefined) ?? spec.fallback ?? '', set: (v) => set(spec.key, v) });
    case 'slider':
      return sliderRow(ui, { ...spec, format: (v) => formatSetting(v, spec.unit, settings.get('language')), get: () => settings.get(spec.key) ?? spec.fallback ?? 1, set: (v) => set(spec.key, v) });
  }
}

/** Picture, sound, controls, gameplay as tabs. Everything takes effect at once. */
/** `test` leaves the menu and starts the heat test. */
export function settingsPage(ctx: GameContext, test: () => void): MenuPage {
  const ui = ctx.services.get('ui');
  const title = { tr: 'Ayarlar', en: 'Settings' };
  return {
    id: 'settings', title, where: 'both',
    open(host) {
      let rows: Row[] = [];
      const list = el('div', 'menu-rows'), tabs = el('div', 'menu-tabs');
      tabs.setAttribute('role', 'tablist');
      const show = (id: string): void => {
        lastGroup = id;
        const group = SETTING_GROUPS.find((g) => g.id === id) ?? SETTING_GROUPS[0]!;
        rows = group.rows.filter((r) => !r.on || (r.on === 'touch') === byTouch()).filter((r) => r.kind !== 'fullscreen' || document.fullscreenEnabled).filter((r) => r.kind !== 'action' || ctx.services.tryGet('heatTest')).map((r) => build(ctx, ui, r, test));
        list.replaceChildren(...rows.map((r) => r.root));
        for (const tab of tabs.children) tab.setAttribute('aria-current', String((tab as HTMLElement).dataset.id === group.id));
      };
      for (const group of SETTING_GROUPS) {
        const tab = say(ui, 'button', 'menu-tab', group.title);
        tab.dataset.id = group.id;
        tab.addEventListener('click', () => show(group.id));
        tabs.append(tab);
      }
      const normal = { tr: 'Varsayılana dön', en: 'Restore defaults' };
      const reset = say(ui, 'button', 'ui-button', normal);
      reset.addEventListener('click', () => confirmPress(ui, reset, normal, { tr: 'Hepsi sıfırlansın mı? Tekrar bas', en: 'Reset everything? Press again' }, () => {
        const language = ctx.settings.get('language');
        ctx.settings.reset();
        // Settings of single modules have no entry in the defaults of the core.
        for (const row of SETTING_GROUPS.flatMap((g) => g.rows)) if ('fallback' in row && row.fallback !== undefined) ctx.settings.set(row.key, row.fallback as never);
        ctx.settings.set('language', language);
      }));
      host.append(tabs, list, el('div', 'menu-foot', reset));
      show(lastGroup);
      const refresh = (): void => rows.forEach((r) => r.refresh());
      const off = ctx.events.on('settings:changed', refresh);
      document.addEventListener('fullscreenchange', refresh);
      return () => {
        off();
        document.removeEventListener('fullscreenchange', refresh);
      };
    },
  };
}
