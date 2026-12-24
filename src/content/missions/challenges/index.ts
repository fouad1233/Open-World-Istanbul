import type { LatLon, LocalText, MissionDef } from '@contracts';
import '@contracts/ext/missions.ts';
import { t } from './words.ts';

interface Jump {
  id: string;
  name: LocalText;
  /** Run-up begins here. */
  from: LatLon;
  /** Foot of the ramp and the way it points. */
  ramp: LatLon;
  headingDeg: number;
  size?: { length: number; height: number };
  /** Metres for bronze, silver and gold. */
  metres: readonly [number, number, number];
  car: string;
  line: LocalText;
}

/** Straight streets and slopes with room to land. Run-up and landing are checked on the real road graph. */
export const JUMPS: readonly Jump[] = [
  { id: 'jump-shore', name: t('Sahil Uçuşu', 'Shore Flight'), from: [41.00262, 28.96739], ramp: [41.00247, 28.96868], headingDeg: 99, metres: [18, 32, 45], car: 'rally-hatch', line: t('Sahil yolunda rampa mı? Belediyenin haberi yok.', 'A ramp on the shore road? The city council does not know.') },
  { id: 'jump-macka', name: t('Kadırgalar Rampası', 'Kadırgalar Ramp'), from: [41.03899, 28.99614], ramp: [41.03982, 28.99542], headingDeg: 327, metres: [18, 32, 45], car: 'muscle-69', line: t('Sultan görse madalya takardı. Ya da zindana atardı.', 'The sultan would have given you a medal. Or a cell.') },
  { id: 'jump-levent', name: t('Plaza Atlayışı', 'Office Leap'), from: [41.08545, 29.01320], ramp: [41.08605, 29.01423], headingDeg: 52, metres: [20, 36, 52], car: 'karera-9', line: t('Dördüncü kattaki muhasebe pencereye çıktı, el salla.', 'Accounting on the fourth floor is at the window. Wave.') },
  { id: 'jump-beylerbeyi', name: t('Beylerbeyi Yokuşu', 'Down Beylerbeyi Hill'), from: [41.03862, 29.04908], ramp: [41.03785, 29.04827], headingDeg: 219, metres: [18, 32, 45], car: 'atmaca-tuned', line: t('Yokuş aşağı her araba yarış arabasıdır.', 'Downhill, every car is a racing car.') },
  { id: 'jump-walls', name: t('Sur Atlayışı', 'Leap at the Walls'), from: [41.01018, 28.92168], ramp: [41.00919, 28.92163], headingDeg: 182, metres: [14, 24, 31], car: 'haci-124', line: t('Bu surları aşan az oldu. Sen aşma, yanından uç.', 'Few have crossed these walls. Do not try, just fly past.') },
  { id: 'jump-suadiye', name: t('Suadiye Uçuşu', 'Suadiye Flight'), from: [40.95644, 29.07854], ramp: [40.95585, 29.07959], headingDeg: 126, metres: [18, 32, 45], car: 'drift-silva', line: t('Sahilde yürüyenler başlarını kaldırsın.', 'Let the walkers on the shore look up for once.') },
];

const jump = (j: Jump): MissionDef => ({
  id: j.id, kind: 'challenge', name: j.name, about: t(`Rampadan ${j.metres[0]} metre uç. Altın: ${j.metres[2]} metre.`, `Fly ${j.metres[0]} metres off the ramp. Gold: ${j.metres[2]} metres.`),
  start: { at: j.from, prompt: t(`Atlayış: ${j.name.tr}`, `Jump: ${j.name.en}`) }, needs: ['vehicles', 'player', 'roads'], reward: { money: 500 },
  async run(m) {
    const from = m.road(j.from, j.headingDeg), foot = m.road(j.ramp, j.headingDeg), car = await m.vehicle(j.car, from.position, { headingDeg: (-from.yaw * 180) / Math.PI, ride: true });
    m.ramp(foot.position, (-foot.yaw * 180) / Math.PI, j.size);
    await m.step('hello', () => m.say('Cambaz Ferdi', j.line));
    await m.board(car);
    const best = await m.leap(j.metres[0], { text: t(`Gaza kök, rampadan en az ${j.metres[0]} metre uç`, `Foot down, fly at least ${j.metres[0]} metres off the ramp`) });
    const medal = best.metres >= j.metres[2] ? 'gold' : best.metres >= j.metres[1] ? 'silver' : 'bronze', far = best.metres.toFixed(1);
    m.record(best.metres, { medal });
    m.pay({ bronze: 0, silver: 400, gold: 1200 }[medal], 'job:stunt');
    await m.until(() => Math.abs(car.speed) < 4 || car.health < 200, { timeout: 6 });
    await m.say('Cambaz Ferdi', t(`${far} metre! ${best.seconds.toFixed(1)} saniye kuş oldun.`, `${far} metres! You were a bird for ${best.seconds.toFixed(1)} seconds.`));
  },
});

interface Drop {
  id: string;
  name: LocalText;
  start: LatLon;
  target: LatLon;
  /** Where the helicopter lets go. */
  exit: LatLon;
  height: number;
  line: LocalText;
}

export const DROPS: readonly Drop[] = [
  { id: 'drop-sultanahmet', name: t('Meydana İniş', 'Down to the Square'), start: [41.0062, 28.9772], target: [41.0064, 28.9757], exit: [41.0085, 28.9795], height: 520, line: t('Altı minare arasından süzül, güvercinleri ürkütme.', 'Glide between six minarets and do not scare the pigeons.') },
  { id: 'drop-macka', name: t('Maçka Çimleri', 'The Lawns of Maçka'), start: [41.0455, 28.9925], target: [41.0448, 28.9932], exit: [41.0480, 28.9890], height: 480, line: t('Piknikçilerin köftesine basma, affetmezler.', 'Do not land in the picnic. They never forgive.') },
  { id: 'drop-caddebostan', name: t('Caddebostan Sahili', 'Caddebostan Shore'), start: [40.9655, 29.0625], target: [40.9640, 29.0628], exit: [40.9610, 29.0585], height: 550, line: t('Denize düşersen havlu yok, baştan söyleyeyim.', 'If you end up in the sea there is no towel, just so you know.') },
  { id: 'drop-taksim', name: t('Meydanın Ortası', 'Bang in the Middle'), start: [41.0375, 28.9862], target: [41.0370, 28.9852], exit: [41.0400, 28.9880], height: 600, line: t('Tramvay geçiyor olabilir. Pilot değil, vatman da haklı.', 'There may be a tram. The driver will be right, not you.') },
];

const drop = (d: Drop): MissionDef => ({
  id: d.id, kind: 'challenge', name: d.name, about: t('Helikopterden atla, paraşütle hedefin ortasına in.', 'Jump from the helicopter and land in the middle of the target.'),
  start: { at: d.start, prompt: t(`Paraşüt: ${d.name.tr}`, `Parachute: ${d.name.en}`) }, needs: ['player'], reward: { money: 600 },
  async run(m) {
    await m.step('hello', () => m.say('Pilot Aylin', d.line));
    const [x, , z] = m.point(d.exit), inventory = m.game.services.tryGet('inventory');
    if (inventory && !inventory.count('parachute')) {
      inventory.add('parachute');
      m.own(() => void inventory.remove('parachute'));
    }
    await m.teleport([x, d.height, z], { headingDeg: 180, title: d.name });
    m.help(t('{jump} ile paraşütü aç, {move} ile yönet', 'Open the parachute with {jump}, steer with {move}'), 8).catch(() => {});
    const off = await m.landing(d.target, { radius: 14, text: t('Kırmızı halkanın ortasına in', 'Land in the middle of the red circles') }), medal = off < 2.5 ? 'gold' : off < 6 ? 'silver' : off < 14 ? 'bronze' : null;
    if (!medal) return m.fail(t(`Hedefin ${Math.round(off)} metre uzağına indin.`, `You landed ${Math.round(off)} metres away from the target.`));
    m.record(off, { lower: true, medal });
    m.pay({ gold: 1500, silver: 700, bronze: 0 }[medal], 'job:parachute');
    await m.say('Pilot Aylin', t(`Merkeze ${off.toFixed(1)} metre. Tüy gibi indin.`, `${off.toFixed(1)} metres from the middle. Light as a feather.`));
  },
});

const ARMS = [
  { who: 'Çaycı Hüsnü', strength: 0.9, line: t('Ben günde bin bardak taşırım. Ver bakayım elini.', 'I carry a thousand glasses a day. Give me your hand.'), won: t('Bileğim çay tutmaktan yoruldu, yoksa...', 'My wrist is tired from all that tea, otherwise...') },
  { who: 'Hamal Rüstem', strength: 1.2, line: t('Sırtımda buzdolabı taşıdım, dolu halde. Hazır mısın?', 'I have carried a fridge on my back. A full one. Ready?'), won: t('Eyvallah. Buzdolabı daha kolaydı.', 'Respect. The fridge was easier.') },
  { who: 'Nakliyeci Perihan', strength: 1.5, line: t('Herkes Rüstem\'i konuşur. Rüstem\'i kim yetiştirdi sanıyorsun?', 'Everybody talks about Rüstem. Who do you think trained him?'), won: t('Kırk senedir yenilmedim. Çaylar benden, şampiyon.', 'Forty years undefeated. The tea is on me, champion.') },
];

const wrestling: MissionDef = {
  id: 'arm-wrestling', kind: 'challenge', name: t('Bilek Güreşi', 'Arm Wrestling'), about: t('Kahvenin üç bileği. Hepsini yatır.', 'Three wrists of the coffee house. Beat them all.'),
  start: { at: [41.03205, 28.94925], prompt: t('Bilek güreşine otur', 'Sit down for arm wrestling') }, needs: ['player'], reward: { money: 900 },
  async run(m) {
    for (const [i, a] of ARMS.entries()) {
      await m.step(`arm ${i}`, async () => {
        await m.say(a.who, a.line);
        if (!(await m.wrestle(a.strength, { text: t('{interact} tuşuna art arda bas, bileği yatır', 'Tap {interact} again and again to push the arm down') }))) m.fail(t(`${a.who} seni yatırdı.`, `${a.who} beat you.`));
        await m.say(a.who, a.won);
        m.pay(150 * (i + 1), 'job:wrestling');
      });
    }
  },
};

const tavla: MissionDef = {
  id: 'tavla', kind: 'challenge', name: t('Zar Kimden Yana', 'Whose Dice Are They'), about: t('Kahvede zar iddiası: büyük mü, küçük mü, çift mi? Üç kere bil.', 'Dice in the coffee house: high, low or a double? Be right three times.'),
  start: { at: [41.03175, 28.98345], prompt: t('Tavlanın başına otur', 'Sit down at the tavla board') }, needs: ['player', 'dialog'], reward: { money: 500 },
  async run(m) {
    const names = [['yek', 'one'], ['dü', 'two'], ['se', 'three'], ['cehar', 'four'], ['penç', 'five'], ['şeş', 'six']] as const, rng = m.game.rng(`tavla ${m.game.time.frame}`);
    let right = 0, wrong = 0;
    m.line(t('Bildin', 'Right'), () => `${right}/3`);
    m.line(t('Bilemedin', 'Wrong'), () => `${wrong}/3`);
    await m.say('Emekli Cevdet', t('Oyun açmaya vakit yok, çay soğuyor. Zara soralım: büyük mü, küçük mü?', 'No time for a whole game, the tea is getting cold. Let us ask the dice: high or low?'));
    while (right < 3) {
      const guess = await m.choose(t('Zarlar elinde. Ne gelecek?', 'The dice are in his hand. What will it be?'), [t('Küçük (2-6)', 'Low (2-6)'), t('Büyük (8-12)', 'High (8-12)'), t('Çift (iki sayılır)', 'A double (counts twice)')]);
      const a = rng.int(1, 6), b = rng.int(1, 6), sum = a + b, hit = guess === 0 ? sum < 7 : guess === 1 ? sum > 7 : a === b, big = names[Math.max(a, b) - 1]!, small = names[Math.min(a, b) - 1]!;
      if (hit) right += guess === 2 ? 2 : 1;
      else wrong++;
      const roll = a === b ? t(`Çift ${big[0]}!`, `Double ${big[1]}!`) : t(`${big[0]} ${small[0]}!`, `${big[1]} and ${small[1]}!`);
      await m.say('Emekli Cevdet', t(`${roll.tr[0]!.toLocaleUpperCase('tr')}${roll.tr.slice(1)} ${hit ? 'Bildin kerata.' : 'Zar tutmayı da mı bilmezsin?'}`, `${roll.en[0]!.toUpperCase()}${roll.en.slice(1)} ${hit ? 'Right, you rascal.' : 'Can you not even guess?'}`));
      if (wrong >= 3) m.fail(t('Üç yanlış. Çaylar senden.', 'Three wrong guesses. The tea is on you.'));
    }
    await m.say('Emekli Cevdet', t('Zar seni sevmiş. Yarın gel, bir de tavla açalım, orada şans yetmez.', 'The dice like you. Come back tomorrow for a real game, luck is not enough there.'));
  },
};

export default [...JUMPS.map(jump), ...DROPS.map(drop), wrestling, tavla] satisfies MissionDef[];
