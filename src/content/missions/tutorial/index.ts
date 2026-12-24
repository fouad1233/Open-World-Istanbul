import type { LatLon, MissionContext, MissionDef, Vec3 } from '@contracts';
import '@contracts/ext/missions.ts';
import '@contracts/ext/spots.ts';
import '@contracts/ext/animals.ts';
import '@contracts/ext/interiors.ts';
import '@contracts/ext/seating.ts';
import '@contracts/ext/transit.ts';
import '@contracts/ext/economy.ts';
import { t } from './words.ts';

const DOOR: LatLon = [41.03205, 28.98395], PARK: LatLon = [41.03187, 28.98572], CAR: LatLon = [41.0316, 28.98615], QUAY: LatLon = [41.02209, 28.97734];
/** Water in front of the quay, and the place with the best view of the old city. */
const BOAT: LatLon = [41.0212, 28.9788], VIEW: LatLon = [41.0192, 28.9885];
const NEIGHBOUR = 'Nezahat Teyze', FRIEND = 'Rıfat Amca';

/** Closest announced spot of this kind, or the place itself. */
function spotNear(m: MissionContext, at: LatLon, kind: string, radius: number): { at: LatLon | Vec3; yaw: number; found: boolean } {
  const [x, , z] = m.point(at), spots = m.game.services.tryGet('spots'), spot = spots?.nearestFree(x, z, radius, (s) => s.kind === kind && !s.on && (kind !== 'seat' || !!s.tags?.includes('bench')));
  return spot ? { at: spot.position, yaw: spot.yaw, found: true } : { at, yaw: -1.9, found: false };
}

async function flat(m: MissionContext): Promise<void> {
  const { services } = m.game, home = services.tryGet('interiors'), inventory = services.tryGet('inventory');
  if (home) {
    const inside = home.current === 'home-cihangir' ? Promise.resolve() : home.enter('home-cihangir');
    // Skipped on the doorstep: the way in goes on, so go out again after it.
    m.own(() => void inside.then(() => (home.current === 'home-cihangir' ? home.leave() : undefined)));
    await m.during(inside);
  }
  await m.step('wake', async () => {
    m.game.events.emit('ui:title', { text: t('Cihangir, sabah', 'Cihangir, morning'), subtitle: t('Çatılar, martılar, bir de çay kokusu', 'Rooftops, gulls and the smell of tea'), seconds: 4 });
    m.say(NEIGHBOUR, t('Uyandın mı yavrum? Duvar ince, horladığını duyuyordum. Günaydın!', 'Awake at last, dear? The wall is thin, I could hear you snore. Good morning!')).catch(() => {});
    await m.press(['look-x', 'look-y'], { seconds: 0.5, text: t('Etrafına bak: {look}', 'Look around: {look}') });
    await m.press(['move-x', 'move-y'], { seconds: 1.2, text: t('Yürü: {move}', 'Walk: {move}') });
  });
  await m.step('breakfast', async () => {
    m.objective(t('Mutfakta çay demle ya da tost yap: {interact}', 'Make tea or toast in the kitchen: {interact}'));
    let ready = false;
    for (const e of ['home:cooked', 'home:ate', 'item:used'] as const) m.own(m.game.events.on(e, () => void (ready = true)));
    // Whoever is not hungry walks on.
    const before = inventory?.count('tea') ?? 0;
    await m.until(() => ready || (inventory?.count('tea') ?? 0) > before || (!!home && !home.current), { timeout: home ? 75 : 3 });
    await m.say(NEIGHBOUR, ready ? t('Ohh, kokusu bana kadar geldi. Bir bardak da duvarın bu tarafına!', 'Mmm, I can smell it from here. One glass for this side of the wall!') : t('Aç aç nereye? Neyse, köşede simitçi var.', 'Leaving on an empty stomach? Well, there is a simit seller on the corner.'));
  });
  await m.step('rubbish', async () => {
    if (home?.current) {
      m.objective(t('Çöp poşetini al, sonra kapıdan çık: {interact}', 'Take the rubbish bag, then leave by the door: {interact}'));
      m.say(NEIGHBOUR, t('İnerken çöpü de al. Kediler dün gece parti verdi.', 'Take the rubbish with you. The cats had a party last night.')).catch(() => {});
      await m.until(() => !home.current);
    } else await m.teleport(DOOR, { headingDeg: 110, title: t('Cihangir', 'Cihangir') });
    if (inventory && !inventory.count('garbage-bag')) return;
    const bin = spotNear(m, DOOR, 'bin', 60);
    let thrown = false;
    m.own(m.game.events.on('litter:thrown', (l) => void (thrown ||= l.item === 'garbage-bag')));
    if (bin.found) {
      const mark = m.goTo(bin.at, { radius: 2.4, text: t('Poşeti çöpe at', 'Throw the bag into the bin') });
      await mark;
      m.objective(t('Çöpe at: {interact}', 'Into the bin: {interact}'));
      await m.until(() => thrown || !inventory?.count('garbage-bag'), { timeout: 12 });
    } else await m.use(bin.at, t('Çöpü bırak', 'Leave the rubbish'), { text: t('Poşeti kapının önüne bırak, akşam kamyon alır', 'Leave the bag by the door, the truck takes it tonight') });
    if (!thrown) inventory?.remove('garbage-bag');
    await m.say(NEIGHBOUR, t('Aferin! Bu apartmanda çöpü indiren ikinci kişisin. İlki bendim.', 'Well done! You are the second person in this house to take out the rubbish. I was the first.'));
  });
}

async function park(m: MissionContext): Promise<void> {
  const { services } = m.game, inventory = services.tryGet('inventory'), seat = spotNear(m, PARK, 'seat', 45), [sx, sy, sz] = m.point(seat.at);
  const corner: LatLon = [41.03195, 28.98545], seller = await m.person('simit-seller', corner, { headingDeg: 250, activity: 'sell' }), cost = services.tryGet('economy')?.price?.('simit') ?? 15;
  await m.step('simit', async () => {
    m.help(t('Koşmak için {sprint}, zıplamak için {jump}', 'Run with {sprint}, jump with {jump}'), 6).catch(() => {});
    await m.use(corner, t(`Simit al (${cost} ₺)`, `Buy a simit (₺${cost})`), { radius: 2.8, text: t('Köşedeki simitçiden simit al', 'Buy a simit from the seller on the corner') });
    const paid = services.tryGet('economy')?.spend(cost, 'buy:simit') ?? true;
    inventory?.add('simit', 2);
    seller?.handle.play('sell', { once: true });
    await m.say('Simitçi Yaşar', paid ? t('Çıtır çıtır! Birini martıya diye verdim, ama martı seni bulur zaten.', 'Nice and crisp! One of them is for the gull. It will find you anyway.') : t('Para mı yok? Olsun, bugün benden, yarın senden.', 'No money? Never mind, today is on me, tomorrow on you.'));
  });
  await m.step('bench', async () => {
    await m.goTo(seat.at, { radius: 2.6, text: seat.found ? t('Denize bakan banka git', 'Go to the bench with the sea view') : t('Parkta denizi gören yere git', 'Go to the spot in the park that looks out to sea') });
    if (seat.found) {
      m.objective(t('Otur: {interact}', 'Sit down: {interact}'));
      await m.until(() => services.tryGet('player')?.mode === 'activity', { timeout: 20 });
    } else {
      await m.use(seat.at, t('Çimlere otur', 'Sit down on the grass'));
      const pose = services.tryGet('player')?.beginActivity('bench', { position: [sx, sy, sz], yaw: seat.yaw, animation: 'sit-ground' });
      if (pose) m.own(() => pose.end());
    }
    await m.say(FRIEND, t(`Manzara bedava, simit ${cost} lira. Bu şehrin hesabı böyle.`, `The view is free, the simit is ${cost} lira. That is how this city does its sums.`));
  });
  await m.step('gull', async () => {
    const animals = services.tryGet('animals'), out: Vec3 = [sx - Math.sin(seat.yaw) * 2.6, sy, sz - Math.cos(seat.yaw) * 2.6], gull = animals?.spawn('gull', out, { persistent: true });
    if (gull) m.own(() => animals!.despawn(gull));
    await m.use([sx, sy, sz], t('Martıya simit at', 'Throw some simit to the gull'), { radius: 3.4, modes: ['activity', 'foot'], column: false, text: t('Martı gözünü simidine dikti: {interact}', 'The gull has its eye on your simit: {interact}') });
    inventory?.remove('simit');
    animals?.feed(out, 'simit');
    await m.say(FRIEND, t('Bir martı besledin, artık seni bütün sülalesi tanıyor.', 'You have fed one gull, now the whole family knows you.'));
  });
}

async function drive(m: MissionContext): Promise<void> {
  const at = m.road(CAR), owner = await m.person('elder-man', [at.position[0] + Math.cos(at.yaw) * 2.8, at.position[1], at.position[2] - Math.sin(at.yaw) * 2.8], { headingDeg: 300 });
  const car = await m.vehicle('anatol-s16', at.position, { headingDeg: (-at.yaw * 180) / Math.PI, color: '#d8782a', ride: true });
  await m.step('car', async () => {
    m.objective(t('Rıfat Amca\'nın arabasına git', 'Go to Uncle Rıfat\'s car'));
    m.say(FRIEND, t('Benim Anatol\'u al, Karaköy\'e kadar açılsın. 73 model, benden yaşlı davranıyor. Çizersen sen de boyarsın.', 'Take my Anatol down to Karaköy, she needs the air. Built in 73 and moodier than me. If you scratch her, you paint her.')).catch(() => {});
    await m.board(car);
    owner?.handle.play('wave', { once: true });
  });
  await m.board(car);
  await m.step('drive', async () => {
    await m.press(['throttle', 'move-y'], { seconds: 1.5, text: t('Gaza bas: {gas}, direksiyon: {steer}', 'Accelerate: {gas}, steer: {steer}') });
    await m.press(['handbrake'], { text: t('El freni kayarak döndürür: {handbrake}', 'The handbrake makes her slide round: {handbrake}') });
    await m.press(['radio-next', 'radio-prev'], { text: t('Radyoyu aç, istasyon değiştir: {radio-next}', 'Switch the radio on and change the station: {radio-next}') });
    m.say(FRIEND, t('Radyo hep iki şarkı geride çalar, ona da alış.', 'The radio is always two songs behind, you will get used to it.')).catch(() => {});
    m.help(t('Haritayı {map} ile aç. Yol yerde ve radarda çizili.', 'Open the map with {map}. The way is drawn on the radar.'), 7).catch(() => {});
    const quay = m.road(QUAY);
    await m.goTo(quay.position, { radius: 22, inVehicle: true, text: t('Karaköy iskelesine sür', 'Drive to the quay in Karaköy') });
    await m.alight(t('Dur ve in: {enter-exit}', 'Stop and get out: {enter-exit}'));
  });
}

async function sea(m: MissionContext): Promise<void> {
  const { services } = m.game, player = services.get('player'), transit = services.tryGet('transit');
  const ferry = transit?.stops.some((s) => s.kind === 'ferry') ? await m.choose(t('Karşıya nasıl geçelim?', 'How shall we cross the water?'), [t('Sürat motoru: rüzgâr saçımda', 'Speedboat: wind in my hair'), t('Vapur: çay, simit, martı', 'Ferry: tea, simit, gulls')]) === 1 : false;
  if (ferry && transit) {
    const pier = [...transit.stops].filter((s) => s.kind === 'ferry').sort((a, b) => away(a.position, player.position) - away(b.position, player.position))[0]!;
    await m.step('pier', () => m.goTo(pier.position, { radius: 12, text: t('Vapur iskelesine yürü', 'Walk to the ferry pier') }));
    m.objective(t('İlk vapura bin', 'Board the next ferry'));
    await m.until(() => !!transit.carrying(player), { timeout: 150 });
    if (transit.carrying(player)) {
      m.objective(t('Güverteye çık, vapur açılınca manzaraya bak', 'Go on deck and wait for the view'));
      await m.until(() => away(pier.position, player.position) > 220 || !transit.carrying(player), { timeout: 200 });
      return;
    }
    await m.say('Çımacı Osman', t('Vapur gecikti abi, sis falan... Gel şu motoru al, akşama getirirsin.', 'The ferry is late, fog and all that... Take this boat and bring it back tonight.'));
  }
  const boat = await m.vehicle('speedboat', BOAT, { headingDeg: 110, ride: true });
  await m.step('boat', async () => {
    await m.goTo(QUAY, { radius: 9, text: t('Rıhtıma, motorun yanına git', 'Go to the boat at the quay') });
    if (player.vehicle !== boat) player.enterVehicle(boat, 'driver');
    await m.board(boat);
  });
  await m.goTo(VIEW, { radius: 45, inVehicle: true, text: t('Boğaz\'a açıl: {gas}, dümen: {steer}', 'Out onto the Bosphorus: {gas}, rudder: {steer}') });
}

const away = ([x, , z]: Vec3, p: { x: number; z: number }): number => Math.hypot(x - p.x, z - p.z);

async function skyline(m: MissionContext): Promise<void> {
  const { services, events } = m.game, camera = services.tryGet('camera'), p = services.get('player').position, [x, , z] = m.point([41.0105, 28.981]);
  if (camera) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1, back = (metres: number, side: number, up: number): Vec3 => [p.x - (dx / d) * metres - (dz / d) * side, p.y + up, p.z - (dz / d) * metres + (dx / d) * side];
    m.own(() => camera.release());
    camera.shot({ from: back(9, -4, 3), to: back(26, 14, 13), lookFrom: [x, 30, z], lookTo: [x, 42, z], seconds: 10, ease: true }).catch(() => {});
  }
  m.objective(t('Şehre bak', 'Look at the city'));
  await m.say('', t('Kubbeler, minareler, martılar... Şehir sana bakıyor.', 'Domes, minarets, gulls... The city is looking back at you.'), 5);
  events.emit('ui:title', { text: t('Artık İstanbul senin', 'Istanbul is yours now'), subtitle: t('Çal, sür, yüz, uç, ya da sadece çay iç', 'Drive, swim, fly, or just have a tea'), style: 'success', seconds: 6 });
  await m.wait(5);
}

const tutorial: MissionDef = {
  id: 'tutorial', kind: 'tutorial', name: t('İlk Sabah', 'First Morning'), about: t('Cihangir\'de uyan, Boğaz\'da bitir.', 'Wake up in Cihangir, end on the Bosphorus.'),
  skippable: true, repeatable: true, needs: ['player'], reward: { money: 500 },
  async run(m) {
    m.help(t('İstediğin an geç: {skip}', 'Skip at any time: {skip}'), 5).catch(() => {});
    if (!m.memory.outside) await flat(m);
    m.memory.outside = true;
    await park(m);
    await drive(m);
    await sea(m);
    await skyline(m);
  },
};

export default [tutorial] satisfies MissionDef[];
