import type { GameContext, LocalText, WeaponDef } from '@contracts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';

const SPEAKER: LocalText = { tr: 'Avcı Rıza', en: 'Rıza the hunter' };
const PER_PAGE = 4;

/** What may lie on the counter: everything with a price, cheap things first. */
export const catalogue = (weapons: Iterable<WeaponDef>): WeaponDef[] => [...weapons].filter((w) => w.price > 0).sort((a, b) => a.price - b.price);

/** Page `n` of the list, wrapping round. */
export function page<T>(list: readonly T[], n: number): readonly T[] {
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE)), first = (n % pages) * PER_PAGE;
  return list.slice(first, first + PER_PAGE);
}

/** Leaf through the wall behind the counter and buy. Three magazines come with every firearm. */
export async function sellArms({ services, events }: GameContext): Promise<void> {
  const dialog = services.tryGet('dialog'), combat = services.tryGet('combat'), economy = services.tryGet('economy'), list = catalogue(combat?.weapons.values() ?? []);
  if (!dialog || !combat || !list.length) return events.emit('ui:subtitle', { speaker: SPEAKER.tr, text: { tr: 'Ruhsat dosyaları emniyette evlat. Bugün silah yok, olta var.', en: 'The licence papers are at the police, son. No guns today, but I have fishing rods.' }, seconds: 4 });
  if ((services.tryGet('wanted')?.level ?? 0) > 0) return events.emit('ui:subtitle', { speaker: SPEAKER.tr, text: { tr: 'Dışarıda siren çalıyor, sen bana silah soruyorsun. Önce git o işi hallet.', en: 'There are sirens outside and you ask me for a gun. Go and settle that first.' }, seconds: 4 });
  let text: LocalText = { tr: 'Namlu yere bakacak, parmak tetikten uzak. Neye bakmıştın?', en: 'Muzzle down, finger off the trigger. What are you looking for?' };
  for (let n = 0; ; ) {
    const shown = page(list, n), more = list.length > PER_PAGE;
    const pick = await dialog.ask({
      speaker: SPEAKER, text,
      options: [
        ...shown.map(({ name, price }) => ({ text: { tr: `${name.tr}, ${price} ₺`, en: `${name.en}, ${price} ₺` }, disabled: Boolean(economy && economy.money < price) })),
        ...(more ? [{ text: { tr: 'Başka ne var?', en: 'What else is there?' } }] : []),
        { text: { tr: 'Sağ ol usta', en: 'Thanks, that is all' } },
      ],
    }), weapon = shown[pick];
    if (weapon) {
      if (economy && !economy.spend(weapon.price, `buy:${weapon.id}`)) return;
      combat.give(weapon.id, weapon.magazine * 3);
      text = { tr: 'Hayırlı olsun. Şakası olmaz bunun, bilesin.', en: 'Use it wisely. This is no toy, remember that.' };
    } else if (more && pick === shown.length) {
      n++;
      text = { tr: 'Bir de bunlara bak.', en: 'Have a look at these, too.' };
    } else return;
  }
}
