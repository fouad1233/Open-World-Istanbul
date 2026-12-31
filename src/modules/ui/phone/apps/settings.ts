import type { GameSettings, LocalText } from '@contracts';
import '@contracts/ext/menus.ts';
import '@contracts/ext/touch.ts';
import { ICONS } from '../icons.ts';
import { button, el, say, text, type AppMaker } from '../kit.ts';

export default ((kit) => ({
  id: 'settings', order: 15, color: '#59636f', icon: ICONS.settings, title: text('Ayarlar', 'Settings'),
  open(host) {
    const { ui, ctx } = kit, { settings } = ctx;
    const choice = <K extends keyof GameSettings>(key: K, name: LocalText, usual: GameSettings[K], ...options: Array<readonly [GameSettings[K], LocalText]>): HTMLElement => {
      const group = el('div', 'pn-choice');
      for (const [value, words] of options) {
        const b = button(ui, '', words, () => {
          settings.set(key, value);
          group.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        });
        b.setAttribute('aria-pressed', String((settings.get(key) ?? usual) === value));
        group.append(b);
      }
      return el('div', 'pn-setting', say(ui, 'span', '', name), group);
    };
    const range = (key: 'masterVolume' | 'musicVolume' | 'cityVolume' | 'touchSize' | 'touchLook' | 'mouseSensitivity', name: LocalText, min: number, max: number, usual: number): HTMLElement => {
      const input = el('input'), paint = (): void => input.style.setProperty('--at', String((Number(input.value) - min) / (max - min)));
      Object.assign(input, { type: 'range', min: String(min), max: String(max), step: '0.05' });
      input.value = String(settings.get(key) ?? usual);
      paint();
      input.addEventListener('input', () => {
        paint();
        settings.set(key, Number(input.value));
      });
      return el('label', 'pn-setting', say(ui, 'span', '', name), input);
    };
    const yes = text('Açık', 'On'), no = text('Kapalı', 'Off');
    host.append(choice('language', text('Dil', 'Language'), 'tr', ['tr', text('Türkçe', 'Türkçe')], ['en', text('English', 'English')]), range('masterVolume', text('Ses', 'Volume'), 0, 1, 1), range('musicVolume', text('Müzik', 'Music'), 0, 1, 1), range('cityVolume', text('Şehir sesi', 'City sound'), 0, 1, 0.7));
    if (ctx.services.tryGet('input')?.device === 'touch' || matchMedia('(pointer: coarse)').matches) host.append(
      say(ui, 'h3', 'pn-title', text('Dokunmatik', 'Touch controls')),
      choice('touchSteer', text('Direksiyon', 'Steering'), 'wheel', ['wheel', text('Direksiyon', 'Wheel')], ['arrows', text('Oklar', 'Arrows')], ...('DeviceOrientationEvent' in globalThis ? [['tilt', text('Eğerek', 'Tilt')] as const] : [])),
      choice('touchLeftHanded', text('Hangi el?', 'Which hand?'), false, [false, text('Sağ', 'Right')], [true, text('Sol', 'Left')]),
      choice('touchHaptics', text('Titreşim', 'Vibration'), true, [true, yes], [false, no]),
      range('touchSize', text('Düğme boyu', 'Button size'), 0.8, 1.3, 1), range('touchLook', text('Bakış hızı', 'View speed'), 0.4, 2.5, 1),
    );
    else host.append(range('mouseSensitivity', text('Fare hızı', 'Mouse speed'), 0.2, 3, 1));
    const menus = ctx.services.tryGet('menus');
    if (menus) host.append(button(ui, 'wide', text('Tüm ayarlar', 'All settings'), () => {
      kit.phone.close();
      menus.open('settings');
    }));
  },
})) satisfies AppMaker;
