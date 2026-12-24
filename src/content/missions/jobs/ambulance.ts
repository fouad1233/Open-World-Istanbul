import type { LatLon, LocalText, MissionDef } from '@contracts';
import { t } from './words.ts';

const CALLS: ReadonlyArray<{ at: LatLon; to: { name: LocalText; at: LatLon }; name: string; archetype: string; what: LocalText; saved: LocalText }> = [
  { at: [41.0262, 28.9737], to: { name: t('Taksim Hastanesi', 'Taksim Hospital'), at: [41.03355, 28.98385] }, name: 'Galip Amca', archetype: 'elder-man', what: t('Kuleye asansörsüz çıkmaya kalktım kızım... Dokuzuncu kat, ondan sonrası karanlık.', 'I tried to climb the tower without the lift... Floor nine, then everything went dark.'), saved: t('Yaşıyor muyum? O zaman manzarayı da görseydim.', 'Am I alive? Then I should at least have seen the view.') },
  { at: [41.0482, 29.026], to: { name: t('Şişli Hastanesi', 'Şişli Hospital'), at: [41.0578, 28.9905] }, name: 'Canan', archetype: 'student', what: t('Kumpirin dibini görmek istedim. Dibi yokmuş.', 'I wanted to see the bottom of the stuffed potato. There is none.'), saved: t('Doktor bey, yanımda kalan yarısı var, ister misiniz?', 'Doctor, I still have the other half. Would you like it?') },
  { at: [41.01, 28.9695], to: { name: t('Çapa Hastanesi', 'Çapa Hospital'), at: [41.0162, 28.9355] }, name: 'Halil Usta', archetype: 'carpet-dealer', what: t('Halının altında kaldım. "Son fiyat" dedim, raf cevap verdi.', 'I was buried under the carpets. I said "final price" and the shelf answered.'), saved: t('Sana bir kilim borcum var. Pazarlık etmeden.', 'I owe you a kilim. Without haggling.') },
];

export const ambulance: MissionDef = {
  id: 'job-ambulance', kind: 'job', name: t('Ambulans Nöbeti', 'Ambulance Shift'), about: t('Sirenle git, sarsmadan dön.', 'There with the siren, back without a bump.'),
  start: { at: [41.03342, 28.98399], prompt: t('Ambulans nöbetini devral', 'Take over the ambulance shift') }, needs: ['vehicles', 'player', 'roads'], reward: { money: 600 },
  async run(m) {
    const base = m.road([41.03342, 28.98399]), van = await m.vehicle('ambulance', base.position, { headingDeg: (-base.yaw * 180) / Math.PI, ride: true });
    await m.board(van);
    await m.step('siren', () => m.press(['siren', 'horn'], { text: t('Sireni aç: {siren}', 'Switch the siren on: {siren}') }));
    van.siren = true;
    for (const [i, call] of CALLS.entries()) {
      await m.step(`call ${i}`, async () => {
        const at = m.road(call.at), goal = m.road(call.to.at), clock = m.timer(m.way(van.position ? [van.position.x, van.position.y, van.position.z] : at.position, at.position) / 10 + 45, { label: t('Yetiş', 'Hurry'), late: t('Geç kaldın. Neyse ki komşusu taksiyle götürmüş.', 'Too late. Luckily a neighbour took the patient by taxi.') });
        const patient = await m.person(call.archetype, [at.position[0] + Math.cos(at.yaw) * 3.5, at.position[1], at.position[2] - Math.sin(at.yaw) * 3.5], { activity: 'sit-ground' });
        await m.stopAt(at.position, { radius: 11, text: t(`${call.name} yardım bekliyor`, `${call.name} needs help`) });
        clock.stop();
        await m.getIn(patient, van);
        await m.say(call.name, call.what);
        const ride = m.ride(van), way = m.way(at.position, goal.position);
        let pulse = 100;
        const row = m.line(t('Hasta', 'Patient'), () => `%${Math.round(pulse)}`), beat = m.every(0, (dt) => void (pulse -= (dt * 70) / (way / 9 + 40) + (1 - ride.comfort) * dt * 0.8));
        const lost = m.guard(() => pulse <= 0, t('Hasta "Ben yürüyerek giderim" deyip indi.', 'The patient said "I would rather walk" and got out.'));
        await m.stopAt(goal.position, { radius: 11, text: t(`${call.to.name.tr} aciline götür, yumuşak sür`, `To the emergency ward of ${call.to.name.en}, gently`) });
        beat();
        lost();
        row();
        m.getOut(patient, van);
        m.pay(250 + pulse * 4, 'job:ambulance');
        await m.say(call.name, call.saved);
      });
    }
    van.siren = false;
    await m.say('Başhemşire Sevgi', t('Üçte üç! Kantinde çayın bizden, bardakla değil, sürahiyle.', 'Three out of three! Tea is on us, and not by the glass but by the jug.'));
  },
};
