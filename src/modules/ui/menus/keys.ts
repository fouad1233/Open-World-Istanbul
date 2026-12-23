import type { ActionId, AxisId, LocalText } from '@contracts';

/** The key settings as data, and the arithmetic of changing a key. No DOM, tested. */

export interface KeyRow {
  id: ActionId | AxisId;
  name: LocalText;
  /** One direction of an axis: its keys are written `+KeyD`, `-KeyA`. */
  sign?: '+' | '-';
}

export interface KeyGroup {
  id: 'foot' | 'drive' | 'fly' | 'all';
  title: LocalText;
  rows: readonly KeyRow[];
}

export const KEY_GROUPS: readonly KeyGroup[] = [
  {
    id: 'foot', title: { tr: 'Yaya', en: 'On foot' }, rows: [
      { id: 'move-y', sign: '+', name: { tr: 'İleri', en: 'Forward' } }, { id: 'move-y', sign: '-', name: { tr: 'Geri', en: 'Backward' } },
      { id: 'move-x', sign: '-', name: { tr: 'Sola', en: 'Left' } }, { id: 'move-x', sign: '+', name: { tr: 'Sağa', en: 'Right' } },
      { id: 'sprint', name: { tr: 'Koş', en: 'Run' } }, { id: 'jump', name: { tr: 'Zıpla, tırman', en: 'Jump, climb' } }, { id: 'crouch', name: { tr: 'Çömel', en: 'Crouch' } },
      { id: 'attack', name: { tr: 'Vur, ateş et', en: 'Hit, shoot' } }, { id: 'aim', name: { tr: 'Nişan al', en: 'Aim' } }, { id: 'reload', name: { tr: 'Şarjör değiştir', en: 'Reload' } },
      { id: 'next-weapon', name: { tr: 'Sonraki silah', en: 'Next weapon' } }, { id: 'prev-weapon', name: { tr: 'Önceki silah', en: 'Previous weapon' } }, { id: 'holster', name: { tr: 'Silahı kaldır', en: 'Holster' } },
      { id: 'emote', name: { tr: 'Selam ver, dans et', en: 'Wave, dance' } },
    ],
  },
  {
    id: 'drive', title: { tr: 'Araba ve tekne', en: 'Cars and boats' }, rows: [
      { id: 'throttle', sign: '+', name: { tr: 'Gaz', en: 'Accelerate' } }, { id: 'brake', sign: '+', name: { tr: 'Fren, geri', en: 'Brake, reverse' } },
      { id: 'steer', sign: '-', name: { tr: 'Sola dön', en: 'Steer left' } }, { id: 'steer', sign: '+', name: { tr: 'Sağa dön', en: 'Steer right' } },
      { id: 'handbrake', name: { tr: 'El freni', en: 'Handbrake' } }, { id: 'horn', name: { tr: 'Korna', en: 'Horn' } }, { id: 'lights', name: { tr: 'Farlar', en: 'Lights' } }, { id: 'siren', name: { tr: 'Siren', en: 'Siren' } },
      { id: 'boost', name: { tr: 'Nitro', en: 'Boost' } }, { id: 'look-back', name: { tr: 'Arkaya bak', en: 'Look back' } },
      { id: 'radio-next', name: { tr: 'Sonraki radyo', en: 'Next station' } }, { id: 'radio-prev', name: { tr: 'Önceki radyo', en: 'Previous station' } },
    ],
  },
  {
    id: 'fly', title: { tr: 'Uçak ve helikopter', en: 'Planes and helicopters' }, rows: [
      { id: 'pitch', sign: '+', name: { tr: 'Burun yukarı', en: 'Nose up' } }, { id: 'pitch', sign: '-', name: { tr: 'Burun aşağı', en: 'Nose down' } },
      { id: 'roll', sign: '-', name: { tr: 'Sola yat', en: 'Roll left' } }, { id: 'roll', sign: '+', name: { tr: 'Sağa yat', en: 'Roll right' } },
      { id: 'yaw', sign: '+', name: { tr: 'Burun sola', en: 'Yaw left' } }, { id: 'yaw', sign: '-', name: { tr: 'Burun sağa', en: 'Yaw right' } },
      { id: 'collective', sign: '+', name: { tr: 'Yüksel (helikopter)', en: 'Climb (helicopter)' } }, { id: 'collective', sign: '-', name: { tr: 'Alçal (helikopter)', en: 'Descend (helicopter)' } },
      { id: 'gear', name: { tr: 'İniş takımı', en: 'Landing gear' } }, { id: 'flaps', name: { tr: 'Flap', en: 'Flaps' } },
    ],
  },
  {
    id: 'all', title: { tr: 'Her yerde', en: 'Everywhere' }, rows: [
      { id: 'interact', name: { tr: 'Kullan, konuş, otur', en: 'Use, talk, sit' } }, { id: 'enter-exit', name: { tr: 'Araca bin, in', en: 'Get in or out' } },
      { id: 'camera', name: { tr: 'Kamera', en: 'Camera' } }, { id: 'map', name: { tr: 'Harita', en: 'Map' } }, { id: 'phone', name: { tr: 'Telefon', en: 'Phone' } },
      { id: 'inventory', name: { tr: 'Çanta', en: 'Bag' } }, { id: 'photo', name: { tr: 'Fotoğraf', en: 'Photo' } }, { id: 'skip', name: { tr: 'Sahneyi geç', en: 'Skip scene' } }, { id: 'pause', name: { tr: 'Duraklat', en: 'Pause' } },
    ],
  },
];

export type Bindings = Readonly<Record<string, readonly string[]>>;

const isPad = (key: string): boolean => /^[+-]?Pad/.test(key);
const signOf = (key: string): string => (/^[+-]/.test(key) ? key[0]! : '');
const bare = (key: string): string => key.replace(/^[+-]/, '');
/** An unsigned key of an axis counts as `+`. A stick drives both directions, so it belongs to both rows. */
const belongs = (row: KeyRow, key: string): boolean => !row.sign || (signOf(key) || '+') === row.sign || /^[+-]?Pad[LR][XY]$/.test(key);

/** Keys of a row, without signs, split into keyboard with mouse and gamepad. */
export function keysOf(row: KeyRow, bindings: Bindings): { board: string[]; pad: string[] } {
  const mine = (bindings[row.id] ?? []).filter((k) => belongs(row, k));
  const names = (pad: boolean): string[] => [...new Set(mine.filter((k) => isPad(k) === pad).map(bare))];
  return { board: names(false), pad: names(true) };
}

/**
 * Gives a row a new key. It replaces the first key of the same device. When another row of the same
 * situation has that key already, the two swap, so nothing ends up without a key.
 */
export function changeKey(target: KeyRow, key: string, bindings: Bindings, groups: readonly KeyGroup[] = KEY_GROUPS): { changes: Record<string, string[]>; swapped: KeyRow | null } {
  const changes: Record<string, string[]> = {};
  const list = (row: KeyRow): string[] => (changes[row.id] ??= [...(bindings[row.id] ?? [])]);
  const put = (row: KeyRow, from: string | null, to: string | null): void => {
    const keys = list(row);
    const at = keys.findIndex((k) => belongs(row, k) && (from === null ? isPad(k) === isPad(key) && !/^[+-]?Pad[LR][XY]$/.test(k) : bare(k) === from));
    const text = to && `${row.sign ?? ''}${to}`;
    if (at >= 0) keys.splice(at, 1, ...(text ? [text] : []));
    else if (text) keys.unshift(text);
  };
  const own = keysOf(target, bindings)[isPad(key) ? 'pad' : 'board'];
  if (own.includes(key)) return { changes: {}, swapped: null };
  const same = (a: KeyRow, b: KeyRow): boolean => a.id === b.id && a.sign === b.sign;
  const home = groups.find((g) => g.rows.some((r) => same(r, target)));
  const rivals = groups.filter((g) => g === home || g.id === 'all' || home?.id === 'all').flatMap((g) => g.rows);
  const swapped = rivals.find((r) => !same(r, target) && Object.values(keysOf(r, bindings)).flat().includes(key)) ?? null;
  const old = own.find((k) => !/^Pad[LR][XY]$/.test(k)) ?? null;
  put(target, old, key);
  if (swapped) put(swapped, key, old);
  return { changes, swapped };
}
