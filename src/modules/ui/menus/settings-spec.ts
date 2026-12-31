import type { GameSettings, LocalText } from '@contracts';
import '@contracts/ext/ui.ts';
import '@contracts/ext/hud.ts';
import '@contracts/ext/input.ts';
import '@contracts/ext/pace.ts';
import '@contracts/ext/touch.ts';
import { usualMotionBlur } from '@contracts/ext/render.ts';

type KeysOf<T> = { [K in keyof GameSettings]-?: NonNullable<GameSettings[K]> extends T ? K : never }[keyof GameSettings];

/** What the settings pages show, as data. `fallback` stands in for optional settings that were never changed. */
/** `on` = only for this kind of hand; absent = for both. */
export type SettingRow = { name: LocalText; hint?: LocalText; on?: 'touch' | 'keys' } & (
  | { kind: 'toggle'; key: KeysOf<boolean>; fallback?: boolean }
  | { kind: 'choice'; key: KeysOf<string>; fallback?: string; options: ReadonlyArray<{ value: string; name: LocalText }> }
  | { kind: 'slider'; key: KeysOf<number>; fallback?: number; min: number; max: number; step: number; unit: 'percent' | 'degrees' | 'times' }
  | { kind: 'fullscreen' }
  /** Something that starts and leaves the menu; hidden while its service is missing. */
  | { kind: 'action'; id: 'heat-test' }
);

export interface SettingGroup {
  id: string;
  title: LocalText;
  rows: readonly SettingRow[];
}

const same = (text: string): LocalText => ({ tr: text, en: text });

export const SETTING_GROUPS: readonly SettingGroup[] = [
  {
    id: 'picture', title: { tr: 'Görüntü', en: 'Picture' }, rows: [
      { kind: 'fullscreen', name: { tr: 'Tam ekran', en: 'Full screen' } },
      { kind: 'toggle', key: 'autoFullscreen', fallback: true, on: 'touch', name: { tr: 'Oyun tam ekran açılsın', en: 'Play in full screen' } },
      {
        kind: 'choice', key: 'quality', name: { tr: 'Kalite', en: 'Quality' }, hint: { tr: 'Otomatik, cihazının hızına göre seçer.', en: 'Automatic follows the speed of your device.' },
        options: [
          { value: 'auto', name: { tr: 'Otomatik', en: 'Automatic' } }, { value: 'low', name: { tr: 'Düşük', en: 'Low' } }, { value: 'medium', name: { tr: 'Orta', en: 'Medium' } },
          { value: 'high', name: { tr: 'Yüksek', en: 'High' } }, { value: 'ultra', name: { tr: 'Çok yüksek', en: 'Very high' } },
        ],
      },
      {
        kind: 'choice', key: 'fpsLimit', fallback: '30', name: { tr: 'Kare hızı', en: 'Frame rate' },
        hint: { tr: '30 kare cihazı serin tutar ve pili korur. 60 daha akıcıdır ama daha çok ısıtır.', en: '30 keeps the device cool and saves battery. 60 is smoother but warmer.' },
        options: [{ value: '20', name: same('20') }, { value: '30', name: same('30') }, { value: '40', name: same('40') }, { value: '60', name: same('60') }, { value: 'screen', name: { tr: 'Ekran kadar', en: 'As the screen' } }],
      },
      { kind: 'slider', key: 'renderScale', name: { tr: 'Çözünürlük', en: 'Resolution' }, min: 0.5, max: 1, step: 0.05, unit: 'percent' },
      { kind: 'slider', key: 'viewDistance', name: { tr: 'Görüş uzaklığı', en: 'View distance' }, min: 0.5, max: 2, step: 0.1, unit: 'times' },
      { kind: 'toggle', key: 'shadows', name: { tr: 'Gölgeler', en: 'Shadows' } },
      {
        kind: 'choice', key: 'motionBlur', fallback: typeof navigator === 'object' && typeof matchMedia === 'function' ? usualMotionBlur() : 'light', name: { tr: 'Hareket bulanıklığı', en: 'Motion blur' }, hint: { tr: 'Yalnızca hızlı giderken; kendi aracın net kalır.', en: 'Only at speed; your own vehicle stays sharp.' },
        options: [{ value: 'off', name: { tr: 'Kapalı', en: 'Off' } }, { value: 'light', name: { tr: 'Hafif', en: 'Light' } }, { value: 'strong', name: { tr: 'Güçlü', en: 'Strong' } }],
      },
      {
        kind: 'choice', key: 'grade', fallback: 'cinema', name: { tr: 'Renk havası', en: 'Colour mood' }, hint: { tr: 'Sinema, saate ve havaya göre değişir.', en: 'Cinema follows the hour and the weather.' },
        options: [{ value: 'natural', name: { tr: 'Doğal', en: 'Natural' } }, { value: 'cinema', name: { tr: 'Sinema', en: 'Cinema' } }, { value: 'vivid', name: { tr: 'Canlı', en: 'Vivid' } }],
      },
      { kind: 'slider', key: 'fov', name: { tr: 'Görüş açısı', en: 'Field of view' }, min: 50, max: 95, step: 1, unit: 'degrees' },
      { kind: 'slider', key: 'uiScale', fallback: 1, name: { tr: 'Yazı ve gösterge boyu', en: 'Size of text and display' }, min: 0.8, max: 1.4, step: 0.05, unit: 'percent' },
      { kind: 'toggle', key: 'showFps', name: { tr: 'Hız raporunu göster', en: 'Show performance' } },
      {
        kind: 'action', id: 'heat-test', name: { tr: 'Isı testi (10 dakika)', en: 'Heat test (10 minutes)' },
        hint: { tr: 'Oyun şehri kendi kendine gezer ve cihazın ne zaman ısınıp yavaşladığını ölçer.', en: 'The game rides through the city by itself and finds out when your device gets hot and slow.' },
      },
    ],
  },
  {
    id: 'sound', title: { tr: 'Ses', en: 'Sound' }, rows: [
      { kind: 'slider', key: 'masterVolume', name: { tr: 'Genel ses', en: 'Overall volume' }, min: 0, max: 1, step: 0.05, unit: 'percent' },
      { kind: 'slider', key: 'musicVolume', name: { tr: 'Radyo ve müzik', en: 'Radio and music' }, min: 0, max: 1, step: 0.05, unit: 'percent' },
      { kind: 'slider', key: 'cityVolume', fallback: 0.7, name: { tr: 'Şehir sesi', en: 'City sound' }, min: 0, max: 1, step: 0.05, unit: 'percent' },
      { kind: 'slider', key: 'sfxVolume', name: { tr: 'Efektler', en: 'Effects' }, min: 0, max: 1, step: 0.05, unit: 'percent' },
      { kind: 'toggle', key: 'subtitles', name: { tr: 'Altyazı', en: 'Subtitles' } },
    ],
  },
  {
    id: 'mouse', title: { tr: 'Kontrol', en: 'Controls' }, rows: [
      {
        kind: 'choice', key: 'touchSteer', fallback: 'wheel', on: 'touch', name: { tr: 'Direksiyon', en: 'Steering' }, options: [
          { value: 'wheel', name: { tr: 'Direksiyon', en: 'Wheel' } }, { value: 'arrows', name: { tr: 'Oklar', en: 'Arrows' } },
          // (The program without a browser does not hear how the phone is held.)
          ...('DeviceOrientationEvent' in globalThis ? [{ value: 'tilt', name: { tr: 'Telefonu eğ', en: 'Tilt' } }] : []),
        ],
      },
      { kind: 'slider', key: 'touchLook', fallback: 1, on: 'touch', name: { tr: 'Bakış hızı', en: 'Look speed' }, min: 0.4, max: 2.5, step: 0.1, unit: 'times' },
      { kind: 'slider', key: 'touchSize', fallback: 1, on: 'touch', name: { tr: 'Düğme boyu', en: 'Button size' }, min: 0.8, max: 1.3, step: 0.05, unit: 'percent' },
      { kind: 'toggle', key: 'touchLeftHanded', fallback: false, on: 'touch', name: { tr: 'Solak düzeni', en: 'Left-handed' } },
      { kind: 'toggle', key: 'touchHaptics', fallback: true, on: 'touch', name: { tr: 'Titreşim', en: 'Vibration' } },
      { kind: 'slider', key: 'mouseSensitivity', on: 'keys', name: { tr: 'Bakış hızı', en: 'Look speed' }, min: 0.2, max: 3, step: 0.1, unit: 'times' },
      { kind: 'toggle', key: 'invertY', name: { tr: 'Dikey bakışı ters çevir', en: 'Invert vertical look' } },
      { kind: 'toggle', key: 'invertFlight', fallback: false, name: { tr: 'Uçuş kolunu ters çevir', en: 'Invert flight stick' }, hint: { tr: 'Kapalıyken kolu çekmek burnu kaldırır.', en: 'When off, pulling back lifts the nose.' } },
    ],
  },
  {
    id: 'game', title: { tr: 'Oynanış', en: 'Gameplay' }, rows: [
      { kind: 'choice', key: 'language', name: { tr: 'Dil', en: 'Language' }, options: [{ value: 'tr', name: same('Türkçe') }, { value: 'en', name: same('English') }] },
      {
        kind: 'choice', key: 'hud', fallback: 'auto', name: { tr: 'Göstergeler', en: 'Display' }, options: [
          { value: 'auto', name: { tr: 'Gerekince', en: 'When needed' } }, { value: 'always', name: { tr: 'Hep açık', en: 'Always' } }, { value: 'off', name: { tr: 'Kapalı', en: 'Off' } },
        ],
      },
      { kind: 'choice', key: 'units', name: { tr: 'Birimler', en: 'Units' }, options: [{ value: 'kmh', name: { tr: 'Kilometre', en: 'Kilometres' } }, { value: 'mph', name: { tr: 'Mil', en: 'Miles' } }] },
      { kind: 'slider', key: 'trafficDensity', name: { tr: 'Trafik', en: 'Traffic' }, hint: { tr: '%100, İstanbul’da sakin bir gün.', en: '100% is a calm day in Istanbul.' }, min: 0, max: 2, step: 0.1, unit: 'percent' },
      { kind: 'slider', key: 'pedestrianDensity', name: { tr: 'Kalabalık', en: 'Crowds' }, min: 0, max: 2, step: 0.1, unit: 'percent' },
    ],
  },
];

export function formatSetting(value: number, unit: 'percent' | 'degrees' | 'times', language: GameSettings['language']): string {
  if (unit === 'degrees') return `${Math.round(value)}°`;
  if (unit === 'times') return `${value.toFixed(1).replace('.', language === 'tr' ? ',' : '.')}×`;
  // Turkish writes the sign in front: %80.
  const percent = Math.round(value * 100);
  return language === 'tr' ? `%${percent}` : `${percent}%`;
}
