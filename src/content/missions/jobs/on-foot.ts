import type { LatLon, LocalText, MissionContext, MissionDef, Vec3 } from '@contracts';
import '@contracts/ext/seating.ts';
import { lira, pickOne, t } from './words.ts';

const CATCH = [
  { name: t('istavrit', 'horse mackerel'), worth: 25, line: t('İstavrit! Küçük ama gururlu.', 'A horse mackerel! Small but proud.') },
  { name: t('çinekop', 'young bluefish'), worth: 60, line: t('Çinekop! Yengesi lüfer olurmuş.', 'A young bluefish! They say his uncle is a big one.') },
  { name: t('lüfer', 'bluefish'), worth: 160, line: t('Lüfer! Boğaz\'ın efendisi. Sakın bağırma, herkes gelir.', 'A bluefish! The lord of the Bosphorus. Keep quiet or everybody will come.') },
  { name: t('eski bir terlik', 'an old slipper'), worth: 0, line: t('Terlik. Kırk iki numara, sol tek. Eşini de tutarsan satarız.', 'A slipper. Size forty-two, left. Catch the other one and we can sell them.') },
  { name: t('palamut', 'bonito'), worth: 110, line: t('Palamut! Soğanı hazırla.', 'A bonito! Get the onions ready.') },
];

export const fishing: MissionDef = {
  id: 'job-fishing', kind: 'job', name: t('Balık Nasibi', 'Luck with the Rod'), about: t('Rıhtımdan olta at, tuttuğunu balıkçıya sat.', 'Fish from the quay and sell your catch at the market.'),
  start: { at: [41.02158, 28.97675], prompt: t('Oltayı eline al', 'Pick up the rod') }, needs: ['player'],
  async run(m) {
    const rng = m.game.rng(`fishing ${m.game.services.tryGet('environment')?.day ?? 0}`), player = m.game.services.get('player'), spot: LatLon = [41.02152, 28.97675], [x, y, z] = m.point(spot);
    await m.step('hello', () => m.say('Balıkçı Temel', t('Balık sabır işi. Ben 1987\'den beri aynı lüferi bekliyorum.', 'Fishing takes patience. I have been waiting for the same bluefish since 1987.')));
    let worth = Number(m.memory.worth ?? 0);
    m.line(t('Kova', 'Bucket'), () => `${worth} ₺`);
    await m.step('fish', async () => {
      await m.use(spot, t('Oltayı at', 'Cast the line'));
      const pose = player.beginActivity('fishing', { position: [x, y, z], yaw: -2.6, animation: 'fish', hold: 'fishing-rod' }), stop = (): void => pose.end();
      m.own(stop);
      for (let n = 0, caught = 0; caught < 5 && n < 12; n++) {
        m.objective(t('Bekle... mantar kıpırdayınca çek', 'Wait... pull when the float dips'));
        await m.wait(rng.range(2.5, 6));
        if (!(await m.react('interact', { text: t('VURDU! Çek: {interact}', 'A BITE! Pull: {interact}'), within: 1.3 }))) {
          await m.say('Balıkçı Temel', pickOne([t('Kaçtı! Yemi yedi, teşekkür de etmedi.', 'Gone! He ate the bait without a thank-you.'), t('Geç kaldın, balık çoktan Karadeniz\'de.', 'Too late, that fish is in the Black Sea by now.')], rng));
          continue;
        }
        caught++;
        const fish = CATCH[rng.int(0, CATCH.length - 1)]!;
        worth += fish.worth;
        m.memory.worth = worth;
        await m.say('Balıkçı Temel', fish.line);
      }
      stop();
    });
    await m.use([41.02206, 28.97656], t(`Balıkları sat (${lira(worth).tr})`, `Sell the catch (${lira(worth).en})`), { text: t('Kovayı balıkçı tezgâhına götür', 'Take the bucket to the fish stall') });
    m.pay(worth, 'job:fishing');
    m.record(worth);
    await m.say('Tezgâhtan Hamdi', worth > 300 ? t('Bunları sen mi tuttun, yoksa akvaryuma mı girdin?', 'Did you catch these or rob an aquarium?') : t('Kediler bayılacak. İnsanlara da kalırsa ne âlâ.', 'The cats will love them. If there is any left for people, all the better.'));
  },
};

const BUYERS: readonly LocalText[] = [
  t('Simitçiii! Çıtır olandan, altı yanık olsun.', 'Simit! A crisp one, dark underneath.'), t('İki tane ver, biri martıya.', 'Two please, one is for the gull.'), t('Bozuk yok, simidi de geri verme.', 'I have no change, and you are not getting the simit back.'),
  t('Diyetteyim. Ama simidin ortası boş, sayılmaz.', 'I am on a diet. But there is a hole in the middle, so it does not count.'), t('Peynir var mı? Yok mu? O zaman hayal ederim.', 'Any cheese? No? Then I shall imagine it.'), t('Dedem de senden alırdı. Yani senin dedenden.', 'My grandfather bought from you. I mean, from your grandfather.'),
];

/** Somewhere people walk, `near` to `far` metres from here. */
function corner(m: MissionContext, rng: { range(a: number, b: number): number }, near: number, most: number): Vec3 {
  const p = m.game.services.get('player').position, roads = m.game.services.tryGet('roads');
  for (let n = 0; n < 12; n++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(near, most), hit = roads?.nearest(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, { mode: 'foot', maxDistance: 60 });
    if (hit && !hit.edge.tunnel && Math.hypot(hit.point[0] - p.x, hit.point[2] - p.z) > near * 0.6) return hit.point;
  }
  return [p.x + near, p.y, p.z];
}

export const simit: MissionDef = {
  id: 'job-simit', kind: 'job', name: t('Seyyar Simitçi', 'Simit Seller'), about: t('Tepsi kafada, müşteri sokakta, simitler soğumadan sat.', 'Tray on your head, customers in the street, sell them warm.'),
  start: { at: [41.01745, 28.97165], prompt: t('Simit tepsisini al', 'Take the tray of simits') }, needs: ['player', 'roads'],
  async run(m) {
    const rng = m.game.rng(`simit ${m.memory.sold ?? 0}`);
    await m.step('hello', () => m.say('Fırıncı Bekir', t('On simit, beş dakika. Bağıracaksın: "Taze simiiit!" Utanırsan satamazsın.', 'Ten simits, five minutes. You have to shout: "Fresh simiiit!" The shy ones sell nothing.')));
    let left = 10, warm = 1;
    const clock = m.timer(300, { label: t('Simitler sıcak', 'Still warm'), late: t('Simitler taş oldu. Martılar bile çevirdi.', 'The simits are like stone. Even the gulls refused.') });
    m.line(t('Tepside', 'On the tray'), () => `${left}`);
    while (left > 0) {
      const at = corner(m, rng, 35, 95), buyer = await m.person(rng.chance(0.3) ? 'tourist' : rng.chance(0.5) ? 'student' : 'local-woman', at, { activity: 'wave' }), n = Math.min(left, rng.int(1, 3));
      await m.use(at, t(`${n} simit ver`, n > 1 ? `Hand over ${n} simits` : 'Hand over a simit'), { radius: 2.8, text: t('El sallayan müşteriye git', 'Go to the customer who waves') });
      left -= n;
      warm = clock.left / 300;
      m.pay(n * (15 + 10 * warm), 'job:simit');
      buyer?.handle.hold('simit');
      m.say('Müşteri', BUYERS[(10 - left) % BUYERS.length]!).catch(() => {});
    }
    clock.stop();
    m.record(Math.round(clock.left));
    await m.say('Fırıncı Bekir', t('Tepsi boş, kasa dolu. Yarın yirmi veriyorum.', 'The tray is empty and the till is full. Tomorrow you get twenty.'));
  },
};

const SHOTS: ReadonlyArray<{ name: LocalText; stand: LatLon; look: LatLon; note: LocalText }> = [
  { name: t('Galata Kulesi', 'Galata Tower'), stand: [41.02467, 28.97424], look: [41.02563, 28.97421], note: t('Kule kadrajda, turist değil. Turist hep girer, sorun değil.', 'The tower in the frame, not the tourists. They always get in anyway.') },
  { name: t('Kız Kulesi', 'the Maiden\'s Tower'), stand: [41.0221, 29.0077], look: [41.02106, 29.00409], note: t('Kız Kulesi\'ni önden çek, yalnızlığı belli olsun.', 'Take the Maiden\'s Tower from the front, show how lonely she is.') },
  { name: t('Ortaköy Camii', 'Ortaköy Mosque'), stand: [41.0476, 29.0261], look: [41.0472, 29.0270], note: t('Cami, köprü, bir de kumpir. Kumpir şart değil, kapakta kokmuyor.', 'The mosque, the bridge and a stuffed potato. The potato is optional, covers do not smell.') },
  { name: t('Tarihi yarımada', 'the old city'), stand: [41.0236, 28.9797], look: [41.0115, 28.9835], note: t('Silüeti çek: kubbeler, minareler, martı. Martıya para verme, poz keser.', 'The skyline: domes, minarets, a gull. Do not pay the gull, it will only show off.') },
];

export const photo: MissionDef = {
  id: 'job-photo', kind: 'job', name: t('Dergi Fotoğrafçısı', 'Magazine Photographer'), about: t('Dört kare, bir kapak. Makineni al.', 'Four pictures, one cover. Bring your camera.'),
  start: { at: [41.0276, 28.9722], prompt: t('Çekim listesini al', 'Take the list of pictures') }, needs: ['player', 'camera'], reward: { money: 700 },
  async run(m) {
    const camera = m.game.services.get('camera');
    for (const [i, shot] of SHOTS.entries()) {
      await m.step(`shot ${i}`, async () => {
        await m.say('Editör Feride', shot.note);
        await m.goTo(shot.stand, { radius: 14, text: t(`Çekim yeri ${i + 1}/${SHOTS.length}: ${shot.name.tr}`, `Place ${i + 1}/${SHOTS.length}: ${shot.name.en}`) });
        const [x, , z] = m.point(shot.look);
        /** Radians between the view and the subject. */
        const off = (): number => {
          const p = m.game.services.get('player').position, wish = Math.atan2(p.x - x, p.z - z);
          return Math.abs(Math.atan2(Math.sin(camera.yaw - wish), Math.cos(camera.yaw - wish)));
        };
        for (;;) {
          await m.event('photo:taken', undefined, { text: t(`${shot.name.tr} kadraja girsin: {photo}`, `Get ${shot.name.en} into the frame: {photo}`) });
          if (off() < 0.45) break;
          await m.say('Editör Feride', t('Bu ne? Güzel bir duvar. Duvarı değil, onu çek.', 'What is this? A lovely wall. Not the wall, the other thing.'));
        }
        m.pay(250 * (1.3 - Math.min(0.45, off())), 'job:photo');
      });
    }
    await m.say('Editör Feride', t('Kapak hazır! Adını yazdık, soyadını matbaa yuttu.', 'We have a cover! Your name is on it, the printer swallowed your surname.'));
  },
};
