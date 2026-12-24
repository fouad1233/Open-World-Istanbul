import type { MissionDef } from '@contracts';
import { somewhere } from './places.ts';
import { lira, pickOne, t } from './words.ts';
import { PASSENGERS } from './passengers.ts';
import { another, here, mood, price, rush } from './shift.ts';

/** Metres per second a good ride makes through the city, lights included. */
const PACE = 8.5;

export const taxi: MissionDef = {
  id: 'job-taxi', kind: 'job', name: t('Taksi Şoförü', 'Taxi Driver'), about: t('Yolcu al, sarsmadan götür, bahşişi kap.', 'Pick people up, do not shake them, earn the tip.'),
  start: { at: [41.03715, 28.98346], prompt: t('Taksi vardiyasına başla', 'Start a taxi shift') }, needs: ['vehicles', 'player', 'roads'],
  async run(m) {
    const rng = m.game.rng(`taxi ${m.game.services.tryGet('environment')?.day ?? 0} ${m.memory.fares ?? 0}`), stand = m.road([41.03715, 28.98346]);
    const cab = await m.vehicle('taxi', stand.position, { headingDeg: (-stand.yaw * 180) / Math.PI, ride: true });
    await m.step('hello', async () => {
      await m.say('Durak Şefi Kemal', t('Anahtar kontakta, çay ocakta. Taksiyi çizme, çayı dökme.', 'The key is in the car and the tea is on the stove. Do not scratch the one or spill the other.'));
      await m.board(cab);
    });
    await m.board(cab);
    m.line(t('Kazanç', 'Earned'), () => `${Math.round(Number(m.memory.earned ?? 0))} ₺`);
    do {
      const n = Number(m.memory.fares ?? 0), who = PASSENGERS[(n * 7 + rng.int(0, PASSENGERS.length - 1)) % PASSENGERS.length]!;
      const from = somewhere(m, here(m), n ? 150 : 250, 1600, rng), stop = m.road(from.at), to = somewhere(m, from.at, 1000, 4500, rng), goal = m.road(to.at);
      const person = await m.person(who.archetype, [stop.position[0] + Math.cos(stop.yaw) * 3.2, stop.position[1], stop.position[2] - Math.sin(stop.yaw) * 3.2], { activity: 'wave' });
      await m.stopAt(stop.position, { radius: 9, text: t(`${who.name} seni bekliyor: ${from.name.tr}`, `${who.name} is waiting at ${from.name.en}`) });
      await m.getIn(person, cab);
      await m.say(who.name, who.hello);
      const metres = m.way(stop.position, goal.position), time = (metres / PACE + 25) * (who.hurry ? 0.85 : 1), ride = m.ride(cab), clock = m.timer(time, { label: t('Yolcunun sabrı', 'Patience') });
      const comfort = m.line(t('Konfor', 'Comfort'), () => `%${Math.round(ride.comfort * 100)}`);
      const talk = (async () => {
        for (const line of who.onTheWay) {
          await m.until(() => ride.metres > metres * 0.25 * (1 + who.onTheWay.indexOf(line)));
          await m.say(who.name, line);
        }
      })();
      talk.catch(() => {});
      await m.stopAt(goal.position, { radius: 10, text: t(`${who.name} yolcusunu götür: ${to.name.tr}`, `Take ${who.name} to ${to.name.en}`) });
      const late = clock.left <= 0, how = mood(ride.comfort, late), busy = rush(m) ? 1.3 : 1;
      const fare = (price(m, 'fare.taxi-start', 42) + (metres / 1000) * price(m, 'fare.taxi-km', 28)) * busy, tip = how === 2 ? fare * (0.2 + 0.3 * ride.comfort) * (who.hurry ? 1.5 : 1) : how === 1 ? fare * 0.05 : 0;
      clock.stop();
      comfort();
      await m.say(who.name, who.bye[how === 2 ? 0 : how === 1 ? 1 : 2]);
      m.getOut(person, cab);
      m.pay(fare + tip, 'job:taxi');
      m.memory.earned = Number(m.memory.earned ?? 0) + fare + tip;
      m.memory.fares = n + 1;
      const paid = lira(fare), extra = lira(tip);
      m.game.events.emit('ui:toast', { text: t(`Taksimetre ${paid.tr} · bahşiş ${extra.tr}`, `Meter ${paid.en} · tip ${extra.en}`) });
    } while (Number(m.memory.fares) < 3 || (await another(m, t('Bir yolcu daha', 'One more passenger'))));
    m.record(Number(m.memory.earned));
    await m.say('Durak Şefi Kemal', pickOne([t('Vardiya bitti. Çay taze, gel otur.', 'Shift over. The tea is fresh, come and sit down.'), t('Araba sağlam, sen sağlam. Bu meslekte rekor.', 'The car is whole and so are you. In this trade that is a record.')], rng));
  },
};
