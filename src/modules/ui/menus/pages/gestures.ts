import type { LocalText, UiService } from '@contracts';
import { el, say } from '../dom.ts';

const t = (tr: string, en: string): LocalText => ({ tr, en });

/** What the fingers do, in the order a new player needs it. */
const GESTURES: ReadonlyArray<{ title: LocalText; rows: ReadonlyArray<readonly [LocalText, LocalText]> }> = [
  {
    title: t('Yürürken', 'On foot'), rows: [
      [t('Sol tarafa bas, sürükle', 'Press and drag on the left'), t('Yürü', 'Walk')],
      [t('Çubuğu sonuna kadar it', 'Push the stick to the rim'), t('Koş', 'Run')],
      [t('Boş yerde parmağını sürükle', 'Drag anywhere else'), t('Etrafına bak', 'Look around')],
      [t('Ortadaki düğmeye dokun', 'Tap the button in the middle'), t('Konuş, otur, kullan', 'Talk, sit, use')],
      [t('Bin düğmesi, araca yaklaşınca', 'Get in, close to a vehicle'), t('Araca bin', 'Get into it')],
    ],
  },
  {
    title: t('Direksiyonda', 'At the wheel'), rows: [
      [t('Direksiyonu çevir', 'Turn the wheel'), t('Dön', 'Steer')],
      [t('Gaz ve fren pedalı', 'Gas and brake pedal'), t('Hızlan, yavaşla, geri git', 'Faster, slower, reverse')],
      [t('Görüş düğmesi', 'View button'), t('Kamerayı değiştir', 'Change the camera')],
    ],
  },
  {
    title: t('Haritada', 'On the map'), rows: [
      [t('Küçük haritaya dokun', 'Tap the small map'), t('Büyük haritayı aç', 'Open the big map')],
      [t('İki parmağını aç, kapa', 'Spread or pinch two fingers'), t('Yaklaş, uzaklaş', 'Zoom')],
      [t('Bir yere dokun', 'Tap a place'), t('Yol tarifi al, taksi çağır', 'Get directions, call a taxi')],
    ],
  },
];

export function gestureList(host: HTMLElement, ui: UiService): () => void {
  for (const { title, rows } of GESTURES) {
    host.append(say(ui, 'h3', 'menu-group ui-name', title), el('dl', 'menu-rows', ...rows.map(([hand, does]) => el('div', 'menu-row menu-gesture', say(ui, 'dt', '', hand), say(ui, 'dd', '', does)))));
  }
  host.append(say(ui, 'p', 'menu-text menu-note menu-foot', t('Direksiyon yerine ok ya da eğme, solak düzeni ve düğme boyu: Ayarlar, Kontrol.', 'Arrows or tilt instead of the wheel, left-handed play and button size: Settings, Controls.')));
  return () => {};
}
