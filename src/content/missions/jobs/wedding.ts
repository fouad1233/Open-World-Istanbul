import type { LatLon, MissionDef } from '@contracts';
import '@contracts/ext/drivers.ts';
import { t } from './words.ts';

const HOME: LatLon = [41.0262, 29.0215], HALL: LatLon = [41.05, 29.053];

export const wedding: MissionDef = {
  id: 'job-wedding', kind: 'job', name: t('Düğün Konvoyu', 'Wedding Convoy'), about: t('Gelin arabasının peşine takıl, kornaya acıma.', 'Follow the bridal car and do not spare the horn.'),
  start: { at: [41.02610, 29.02134], prompt: t('Konvoya katıl', 'Join the convoy') }, needs: ['vehicles', 'player', 'roads', 'drivers'], reward: { money: 800, items: ['lokum-box'] },
  async run(m) {
    const drivers = m.game.services.get('drivers'), at = m.road(HOME), goal = m.road(HALL), [x, y, z] = at.position, heading = (-at.yaw * 180) / Math.PI;
    const row = (n: number): [number, number, number] => [x + Math.sin(at.yaw) * n * 8, y, z + Math.cos(at.yaw) * n * 8];
    const mine = await m.vehicle('haci-124', row(1), { headingDeg: heading, color: '#ffffff', ride: true }), p = mine.position;
    // After "try again" the convoy waits where the player is.
    const again = Math.hypot(p.x - row(1)[0], p.z - row(1)[2]) > 40 ? m.road([p.x - Math.sin(mine.yaw) * 14, p.y, p.z - Math.cos(mine.yaw) * 14], (-mine.yaw * 180) / Math.PI) : at;
    const bride = await m.vehicle('cavallo-296', again.position, { headingDeg: (-again.yaw * 180) / Math.PI, color: '#ffffff' });
    const uncles = [await m.vehicle('toroslu-12', row(2)), await m.vehicle('egeli-sedan', row(3))];
    await m.step('start', async () => {
      await m.say('Damat Serkan', t('Kaptan sensin! Gelin önde, annesi arkada, akrabalar her yerde. Sakın kaybolma.', 'You are the captain! Bride in front, her mother behind, relatives everywhere. Do not get lost.'));
      await m.board(mine);
      await m.press(['horn'], { seconds: 1.2, text: t('Kornaya bas ki mahalle duysun: {horn}', 'Lean on the horn for the neighbours: {horn}') });
    });
    await m.board(mine);
    const handle = drivers.drive(bride, { to: goal.position, style: 'calm', topSpeed: 11 }, { archetype: 'businessman' }), behind = uncles.map((u, i) => drivers.drive(u, { follow: i ? uncles[i - 1]! : mine, style: 'normal' }, { archetype: 'local-man' }));
    m.own(() => {
      for (const h of [handle, ...behind]) h.release();
    });
    let lost = 0, joy = 0;
    const gap = (): number => Math.hypot(bride.position.x - mine.position.x, bride.position.z - mine.position.z);
    m.every(0, (dt) => {
      lost = gap() > 90 ? lost + dt : Math.max(0, lost - dt);
      if (mine.controls.horn) joy = Math.min(100, joy + dt * 4);
    });
    m.line(t('Gelin arabası', 'Bridal car'), () => `${Math.round(gap())} m`);
    m.line(t('Neşe', 'Joy'), () => `%${Math.round(joy)}`);
    m.guard(() => lost > 18, t('Konvoyu kaybettin. Başka bir düğüne girdin, yemekler güzelmiş.', 'You lost the convoy and ended up at another wedding. The food was good.'));
    m.objective(t('Gelin arabasını takip et, kornayı susturma', 'Follow the bridal car and keep honking'));
    const near = (): number => Math.hypot(bride.position.x - goal.position[0], bride.position.z - goal.position[2]);
    const half = near() / 2;
    await m.until(() => near() < half || handle.state === 'arrived');
    await m.step('children', async () => {
      const paid = await m.choose(t('Çocuklar yolu kesti: "Zarf vermeden geçemezsin!"', 'Children block the road: "Nobody passes without an envelope!"'), [t('50 ₺ ver', 'Give ₺50'), t('Lokum ver', 'Give them Turkish delight'), t('"Ben de çocuktum" de', 'Say "I was a child once"')]);
      if (paid === 0) m.game.services.tryGet('economy')?.spend(50, 'job:wedding');
      await m.say('Mahallenin Çocukları', [t('Yaşasın! Bir ömür boyu mutluluklar! Size değil, geline!', 'Hooray! A lifetime of happiness! Not you, the bride!'), t('Lokum yapıştı abi, dişim gitti ama geçebilirsiniz.', 'It sticks! I lost a tooth, but you may pass.'), t('Yalan! Sen büyük doğmuşsun. Hadi geç, geç.', 'Liar! You were born old. Off you go.')][paid]!);
    });
    m.objective(t('Düğün salonuna kadar takip et', 'Follow them to the wedding hall'));
    await m.until(() => near() < 45 || handle.state === 'arrived' || handle.state === 'stopped');
    await m.stopAt(goal.position, { radius: 40, text: t('Salonun önüne park et', 'Park in front of the hall') });
    m.game.services.tryGet('vfx')?.burst('confetti', { x: bride.position.x, y: bride.position.y + 2, z: bride.position.z }, { scale: 2 });
    m.pay(joy * 6, 'job:wedding');
    await m.say('Gelin Ece', joy > 40 ? t('Korna çınlıyor kulağımda, ne güzel! Halaya gel, mendil sende!', 'My ears are ringing, how lovely! Join the halay, you lead!') : t('Biraz sessizdi ama olsun, zurna telafi eder.', 'A little quiet, but the zurna will make up for it.'));
  },
};
