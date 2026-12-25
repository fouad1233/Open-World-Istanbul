import type { MissionDef } from '@contracts';
import { somewhere } from './places.ts';
import { lira, pickOne, t } from './words.ts';
import { another, here } from './shift.ts';

const ORDERS = [
  { what: t('iki lahmacun', 'two lahmacun'), who: 'Efe', thanks: t('Hâlâ çıtır! Abi sen kuryelerin şahısın.', 'Still crisp! You are the king of couriers.'), cold: t('Bu lahmacun mu, mouse pad mi?', 'Is this lahmacun or a mouse pad?') },
  { what: t('bol soslu ıslak hamburger', 'a wet burger with extra sauce'), who: 'Pınar', thanks: t('Gece üçte bunu yapan insana evlenme teklif edilir.', 'Somebody who brings this at night deserves a marriage proposal.'), cold: t('Islaktı, şimdi soğuk ve ıslak. Kedi gibi.', 'It was wet, now it is cold and wet. Like a cat.') },
  { what: t('üç kâse mercimek çorbası', 'three bowls of lentil soup'), who: 'Muzaffer Amca', thanks: t('Dumanı üstünde! Limonu da unutmamışsın.', 'Steaming! And you remembered the lemon.'), cold: t('Çorba poşette, poşet çorbada...', 'The soup is in the bag, the bag is in the soup...') },
  { what: t('dev boy kumpir', 'a giant stuffed potato'), who: 'Ofis 4. Kat', thanks: t('Kattakiler alkışlıyor, duyuyor musun?', 'The whole floor is clapping, can you hear it?'), cold: t('Toplantı bitti, iştah da bitti.', 'The meeting is over, and so is our appetite.') },
];

export const courier: MissionDef = {
  id: 'job-courier', kind: 'job', name: t('Moto Kurye', 'Motor Courier'), about: t('Yemek soğumadan yetiştir, ara sokakları kullan.', 'Get there while it is hot, use the back streets.'),
  start: { at: [41.04327, 29.00456], prompt: t('Kurye çantasını sırtla', 'Shoulder the courier bag') }, needs: ['vehicles', 'player', 'roads'],
  async run(m) {
    const rng = m.game.rng(`courier ${m.memory.drops ?? 0}`), base = m.road([41.04327, 29.00456]);
    const scooter = await m.vehicle('scooter-courier', base.position, { headingDeg: (-base.yaw * 180) / Math.PI, ride: true });
    await m.step('hello', () => m.say('Mutfaktan Gönül', t('Kask tak, kaldırımda gitme, çorbayı dik tut. Üçünden ikisini yap, razıyım.', 'Wear the helmet, stay off the pavement, keep the soup upright. I will settle for two out of three.')));
    await m.board(scooter);
    let heat = 100, hits = 0;
    m.line(t('Sıcaklık', 'Heat'), () => `%${Math.max(0, Math.round(heat))}`);
    m.own(m.game.events.on('vehicle:crash', (c) => {
      if (c.vehicle !== scooter || c.impulse / scooter.def.physics.mass < 2) return;
      hits++;
      heat -= 12;
    }));
    do {
      const order = ORDERS[Number(m.memory.drops ?? 0) % ORDERS.length]!, from = somewhere(m, here(m), 120, 1300, rng), kitchen = m.road(from.at), to = somewhere(m, from.at, 700, 3200, rng), door = m.road(to.at);
      await m.stopAt(kitchen.position, { radius: 8, text: t(`Siparişi al: ${order.what.tr} (${from.name.tr})`, `Fetch the order: ${order.what.en} (${from.name.en})`) });
      const metres = m.way(kitchen.position, door.position), good = metres / 11 + 15;
      heat = 100;
      hits = 0;
      const cooling = m.every(0, (dt) => void (heat -= (dt * 62) / good));
      const frozen = m.guard(() => heat <= 0, t('Yemek buz gibi oldu, müşteri siparişi iptal etti.', 'The food is ice cold and the customer cancelled.'));
      await m.stopAt(door.position, { radius: 8, text: t(`${order.who} aç bekliyor: ${to.name.tr}`, `${order.who} is hungry: ${to.name.en}`) });
      cooling();
      frozen();
      await m.say(order.who, heat > 45 && hits < 2 ? order.thanks : order.cold);
      const pay = 60 + metres * 0.035, tip = Math.max(0, heat - 40) * 1.4;
      m.pay(pay + tip, 'job:courier');
      m.memory.drops = Number(m.memory.drops ?? 0) + 1;
      m.game.events.emit('ui:toast', { text: t(`Teslimat ${lira(pay).tr} · bahşiş ${lira(tip).tr}`, `Delivery ${lira(pay).en} · tip ${lira(tip).en}`) });
    } while (Number(m.memory.drops) < 3 || (await another(m, t('Sıradaki sipariş', 'Next order'))));
    m.record(Number(m.memory.drops));
    await m.say('Mutfaktan Gönül', pickOne([t('Sırtın terli, yemekler sıcak. Tam tersini de gördük.', 'Your back is sweaty and the food is hot. We have seen it the other way round.')], rng));
  },
};
