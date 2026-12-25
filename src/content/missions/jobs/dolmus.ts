import type { LatLon, LocalText, MissionDef, Npc } from '@contracts';
import { lira, t } from './words.ts';
import { price } from './shift.ts';

interface Stop {
  name: LocalText;
  at: LatLon;
  /** People who get in, and one of them pays with a note. */
  in: ReadonlyArray<readonly [name: string, archetype: string]>;
  note?: { seats: number; gives: number; line: LocalText };
  out: number;
}

const STOPS: readonly Stop[] = [
  { name: t('Taksim', 'Taksim'), at: [41.0365, 28.9862], in: [['Meliha Abla', 'local-woman'], ['Koray', 'student'], ['Rafet Bey', 'elder-man']], out: 0, note: { seats: 2, gives: 200, line: t('Şuradan iki kişi uzatır mısın, iki yüz verdim.', 'Two from here please, pass it on. I gave you two hundred.') } },
  { name: t('Dolmabahçe', 'Dolmabahçe'), at: [41.0385, 28.9965], in: [['Gülten', 'office-worker']], out: 1, note: { seats: 1, gives: 100, line: t('Yüz lira, bir kişi. Bozuk yoksa çikolata da olur.', 'A hundred for one. If you have no change, chocolate will do.') } },
  { name: t('Beşiktaş Çarşı', 'Beşiktaş Market'), at: [41.0425, 29.0065], in: [['Tarık', 'fan'], ['Nesrin Hanım', 'elder-woman']], out: 1, note: { seats: 3, gives: 500, line: t('Üç kişi, beş yüzlük. Torun da var ama kucakta, o sayılmaz.', 'Three, from five hundred. The grandchild is on my lap and does not count.') } },
  { name: t('Ortaköy', 'Ortaköy'), at: [41.0482, 29.026], in: [], out: 9 },
];

const CHATTER: readonly LocalText[] = [
  t('Müsait bir yerde inecek var! ...Yani birazdan. Heyecanlandım.', 'Stop anywhere convenient! ...In a minute, I mean. I got excited.'),
  t('Kaptan camı aç, börek yiyen var arkada.', 'Open the window, captain, somebody is eating börek at the back.'),
  t('Ayaktaki kardeşim, para senden geçiyor, uzatıver.', 'You there, the money goes through you, pass it on.'),
];

export const dolmus: MissionDef = {
  id: 'job-dolmus', kind: 'job', name: t('Dolmuş Hattı', 'Dolmuş Route'), about: t('Taksim–Ortaköy. Yolcu al, para üstünü şaşırma.', 'Taksim to Ortaköy. Pick people up and get the change right.'),
  start: { at: [41.03635, 28.98703], prompt: t('Dolmuşun direksiyonuna geç', 'Take the wheel of the dolmuş') }, needs: ['vehicles', 'player', 'roads'], reward: { money: 400 },
  async run(m) {
    const start = m.road(STOPS[0]!.at), bus = await m.vehicle('dolmus', start.position, { headingDeg: (-start.yaw * 180) / Math.PI, ride: true }), fare = Math.round(price(m, 'fare.dolmus', 35) / 5) * 5;
    const aboard: Array<Npc | null> = [];
    await m.board(bus);
    const ride = m.ride(bus);
    m.line(t('Yolcu', 'Passengers'), () => String(aboard.length));
    m.line(t('Konfor', 'Comfort'), () => `%${Math.round(ride.comfort * 100)}`);
    m.guard(() => ride.comfort <= 0.05, t('Yolcular "İneceğiz!" deyip toptan indi.', 'The passengers shouted "We are getting off!" and did.'));
    for (const [i, stop] of STOPS.entries()) {
      const at = m.road(stop.at);
      await m.step(`stop ${i}`, async () => {
        if (i) {
          await m.stopAt(at.position, { radius: 11, text: t(`Sıradaki durak: ${stop.name.tr}`, `Next stop: ${stop.name.en}`) });
          bus.setDoor?.(null, 1);
          for (const p of aboard.splice(0, stop.out)) m.getOut(p, bus);
        }
        for (const [name, archetype] of stop.in) {
          const person = await m.person(archetype, [at.position[0] + Math.cos(at.yaw) * 3.4, at.position[1], at.position[2] - Math.sin(at.yaw) * 3.4]);
          await m.getIn(person, bus);
          aboard.push(person);
          m.pay(fare, 'job:dolmus');
          if (stop.in.at(-1)![0] === name && stop.note) {
            const right = stop.note.gives - stop.note.seats * fare, wrong = [right + 20, Math.max(5, right - 25)], at = (i * 2 + 1) % 3, options = [...wrong];
            options.splice(at, 0, right);
            await m.say(name, stop.note.line);
            const given = await m.choose(t(`Kişi başı ${fare} ₺. Para üstü?`, `₺${fare} each. How much change?`), options.map(lira));
            const ok = given === at;
            if (ok) m.pay(20, 'job:dolmus');
            await m.say(name, ok ? t('Tamamdır kaptan, bereketini gör.', 'Spot on, captain, may it bring you luck.') : given === (at === 0 ? 1 : 0) ? t('Fazla verdin kaptan, al yirmiliği geri. Dürüstüz biz.', 'Too much, captain, here is your twenty back. We are honest people.') : t('Eksik bu kaptan! Neyse, benzine sayarım.', 'That is short, captain! Never mind, call it petrol money.'));
          }
        }
        bus.setDoor?.(null, 0);
        if (i && i < STOPS.length - 1) await m.say('Koray', CHATTER[i - 1]!);
      });
    }
    m.pay(ride.comfort * 300, 'job:dolmus');
    await m.say('Hat Başkanı Sadık', ride.comfort > 0.7 ? t('Şikâyet yok, teşekkür bile var. Bunu çerçeveletiriz.', 'No complaints, and even a thank-you. We shall frame it.') : t('Üç şikâyet, bir kayıp şemsiye. Normal gün.', 'Three complaints and a lost umbrella. A normal day.'));
  },
};
