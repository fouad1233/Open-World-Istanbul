import type { GameContext } from '@contracts';
import { clock } from './pages/status.ts';
import { el, say } from './dom.ts';
import { confirmPress } from './rows.ts';
import type { MenuEntry } from './screen.ts';

/** Entries that only the pause menu has. */
export function pauseEntries(ctx: GameContext, close: () => void): MenuEntry[] {
  const { services } = ctx;
  const ui = services.get('ui'), save = services.tryGet('save'), missions = services.tryGet('missions');
  const entries: MenuEntry[] = [{ id: 'resume', plays: true, icon: 'play', order: 10, title: { tr: 'Devam et', en: 'Resume' }, run: close }];
  if (missions?.active?.skippable) {
    entries.push({
      id: 'skip', icon: 'next', order: 60, title: { tr: 'Görevi geç', en: 'Skip mission' }, note: missions.active.name,
      run() {
        close();
        missions.skip();
      },
    });
  }
  if (save) {
    entries.push({
      id: 'save', icon: 'save', order: 70, title: { tr: 'Kaydet', en: 'Save' },
      run(button) {
        const words = button.querySelector<HTMLElement>('.menu-item-title')!;
        const tell = (tr: string, en: string): void => {
          ui.write(words, { tr, en });
          setTimeout(() => ui.write(words, { tr: 'Kaydet', en: 'Save' }), 2200);
        };
        save.save().then(() => tell('Kaydedildi', 'Saved'), () => tell('Kaydedilemedi', 'Could not save'));
      },
    });
  }
  const leave = { tr: 'Ana menü', en: 'Main menu' };
  entries.push({
    id: 'leave', icon: 'home', order: 900, title: leave,
    // A fresh page is the only state that is surely clean.
    run: (button) => confirmPress(ui, button.querySelector<HTMLElement>('.menu-item-title')!, leave, { tr: 'Emin misin? Tekrar bas', en: 'Sure? Press again' }, () => location.reload()),
  });
  return entries;
}

export function pauseHead(ctx: GameContext): HTMLElement {
  const { services } = ctx;
  const ui = services.get('ui');
  const player = services.tryGet('player'), environment = services.tryGet('environment');
  const district = player && services.tryGet('world')?.districtAt(player.position.x, player.position.z);
  const head = el('header', 'menu-head', say(ui, 'h1', 'menu-place ui-name', district?.name ?? { tr: 'Mola', en: 'Paused' }));
  const time = environment ? clock(environment.timeOfDay) : '';
  if (district) head.append(say(ui, 'p', 'menu-claim', { tr: ['Mola', time].filter(Boolean).join(' · '), en: ['Paused', time].filter(Boolean).join(' · ') }));
  else if (time) head.append(say(ui, 'p', 'menu-claim', { tr: time, en: time }));
  return head;
}
