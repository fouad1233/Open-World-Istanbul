import type { LatLon, LocalText, MissionDef, Vec3 } from '@contracts';
import '@contracts/ext/transit.ts';
import '@contracts/ext/trains.ts';
import { t } from './words.ts';

const PIERS: ReadonlyArray<{ name: LocalText; at: LatLon; call: LocalText }> = [
  { name: t('Üsküdar açığı', 'off Üsküdar'), at: [41.0288, 29.0108], call: t('Üsküdar! İnecekler acele etmesin, vapur kaçmaz, siz kaçarsınız.', 'Üsküdar! No need to rush, the ferry will not run away.') },
  { name: t('Beşiktaş açığı', 'off Beşiktaş'), at: [41.0392, 29.0085], call: t('Beşiktaş! Martılara simit atan teyzeye selam olsun.', 'Beşiktaş! Greetings to the lady who feeds the gulls.') },
  { name: t('Karaköy açığı', 'off Karaköy'), at: [41.0208, 28.9808], call: t('Karaköy! Balık ekmek kokusu alan önden insin.', 'Karaköy! Whoever smells the fish sandwiches may get off first.') },
];

export const ferry: MissionDef = {
  id: 'job-ferry', kind: 'job', name: t('Vapur Kaptanı', 'Ferry Captain'), about: t('Üç iskele, bin yolcu, bir düdük.', 'Three piers, a thousand passengers, one horn.'),
  start: { at: [41.02209, 28.97734], prompt: t('Kaptan köşküne çık', 'Climb to the bridge') }, needs: ['vehicles', 'player'], reward: { money: 500 },
  async run(m) {
    const ship = await m.vehicle('passenger-motor', [41.0208, 28.9808], { headingDeg: 75, ride: true }), player = m.game.services.get('player');
    if (player.vehicle !== ship) player.enterVehicle(ship, 'driver');
    await m.board(ship);
    const ride = m.ride(ship);
    m.line(t('Çaylar', 'Tea glasses'), () => `%${Math.round(ride.comfort * 100)}`);
    m.guard(() => ride.crashes > 3, t('Gemi yara aldı, liman başkanlığı arıyor.', 'The ship is damaged and the harbour master is on the phone.'));
    await m.step('horn', async () => {
      await m.say('Çarkçı Dursun', t('Kaptanım makine hazır. Düdüğü uzun çek, martılar da duysun.', 'The engine is ready, captain. A long blast, let the gulls hear it.'));
      await m.press(['horn'], { text: t('Düdüğü çal: {horn}', 'Sound the horn: {horn}') });
    });
    for (const [i, pier] of PIERS.entries()) {
      await m.step(`pier ${i}`, async () => {
        await m.goTo(pier.at, { radius: 70, inVehicle: true, text: t(`Rotan: ${pier.name.tr}`, `Course: ${pier.name.en}`) });
        m.objective(t('Yolu kes, yavaşça yanaş', 'Take the way off her and come in slowly'));
        await m.until(() => Math.abs(ship.speed) < 1.6);
        await m.say('Hoparlör', pier.call);
        m.pay(150 + ride.comfort * 150, 'job:ferry');
      });
    }
    await m.say('Çarkçı Dursun', ride.comfort > 0.7 ? t('Tek bardak devrilmedi kaptanım. Boğaz sana selam durdu.', 'Not one glass fell over, captain. The Bosphorus salutes you.') : t('Bardaklar gitti ama gemi duruyor, o da bir şey.', 'The glasses are gone but the ship is still here, that is something.'));
  },
};

export const tram: MissionDef = {
  id: 'job-tram', kind: 'job', name: t('Vatman', 'Tram Driver'), about: t('Çizgide dur, yumuşak fren yap, zamanında var.', 'Stop at the mark, brake gently, arrive on time.'),
  start: { at: [41.0229, 28.97525], prompt: t('Tramvay vardiyasına başla', 'Start a tram shift') }, needs: ['vehicles', 'player', 'transit'],
  async run(m) {
    const transit = m.game.services.get('transit'), player = m.game.services.get('player');
    const stop = [...transit.stops].filter((s) => s.kind === 'tram').sort((a, b) => far(a.position, player.position) - far(b.position, player.position))[0];
    if (!stop) m.fail(t('Bugün hat kapalı.', 'The line is closed today.'));
    await m.step('stop', () => m.goTo(stop.position, { radius: 9, text: t(`Durağa git: ${stop.name.tr}`, `Go to the stop: ${stop.name.en}`) }));
    await m.say('Hareket Amiri Leyla', t('Gelen ilk tramvay senin. Kabine {enter-exit} ile geç. Kapıyı kapatmadan kalkma, o film bizde de oynandı.', 'The next tram is yours. Get into the cab with {enter-exit}. Close the doors before you go, we have seen that film.'));
    m.objective(t('Tramvayı bekle, kabine bin: {enter-exit}', 'Wait for the tram and get into the cab: {enter-exit}'));
    await m.until(() => player.vehicle?.def.kind === 'rail');
    m.guard(() => player.vehicle?.def.kind !== 'rail', t('Tramvayı yolun ortasında bıraktın.', 'You left the tram standing in the street.'));
    let points = 0;
    m.line(t('Puan', 'Points'), () => String(points));
    for (let i = 1; i <= 4; i++) {
      const r = await m.event('transit:score', undefined, { text: t(`Çizgide dur, yolcuyu indir (${i}/4)`, `Stop at the mark and open the doors (${i}/4)`) });
      points += r?.score ?? 0;
      m.pay(60 + (r?.score ?? 0) * 1.5, 'job:tram');
    }
    m.record(points);
    await m.say('Hareket Amiri Leyla', points > 280 ? t('Dört durak, dört nokta atışı. Seni kadroya alıyorum.', 'Four stops, four bullseyes. You are hired.') : t('İdare eder. Ama kapılar yolcunun önünde açılsın, manavın değil.', 'It will do. But the doors should open for the passengers, not for the greengrocer.'));
  },
};

const far = ([x, , z]: Vec3, p: { x: number; z: number }): number => Math.hypot(x - p.x, z - p.z);
