import type { LatLon, LocalText, MissionDef, Vehicle } from '@contracts';
import { t } from './words.ts';

const CARS: ReadonlyArray<{ id: string; at: LatLon; who: string; why: LocalText; bye: LocalText }> = [
  { id: 'egeli-sedan', at: [41.05, 28.9935], who: 'Sinem', why: t('Park yasağı mı? Levhayı ağaç kapatmış! Ağaç benden önce dikilmiş ama...', 'No parking? A tree hides the sign! The tree was here before me, admittedly...'), bye: t('Arabam otoparkta tatil yapıyor demek. Ben de dolmuşla dönerim.', 'So my car is on holiday in the pound. I shall take the dolmuş.') },
  { id: 'toroslu-12', at: [41.06, 28.987], who: 'Mehmet Amca', why: t('Marşa basıyorum, öksürüyor. Kırk yıllık araba, nezle olmuştur.', 'I turn the key and it coughs. The car is forty years old, it has a cold.'), bye: t('Usta baksın, ıhlamur içirsin.', 'The mechanic should have a look and give it some linden tea.') },
];
/** Metres between the hook and the middle of the towed car. */
const ROPE = 3.6;

export const tow: MissionDef = {
  id: 'job-tow', kind: 'job', name: t('Çekici', 'Tow Truck'), about: t('Yanlış parkları ve yolda kalanları topla.', 'Collect the badly parked and the broken down.'),
  start: { at: [41.05653, 28.98844], prompt: t('Çekicinin anahtarını al', 'Take the keys of the tow truck') }, needs: ['vehicles', 'player', 'roads'], reward: { money: 300 },
  async run(m) {
    const yard = m.road([41.05653, 28.98844]), truck = await m.vehicle('voltra-truck', yard.position, { headingDeg: (-yard.yaw * 180) / Math.PI, color: '#f0a51e', ride: true });
    await m.board(truck);
    for (const [i, job] of CARS.entries()) {
      const at = m.road(job.at), car = await m.vehicle(job.id, at.position, { headingDeg: (-at.yaw * 180) / Math.PI });
      await m.step(`tow ${i}`, async () => {
        await m.stopAt(at.position, { radius: 13, text: t('Arabanın önüne yanaş ve dur', 'Pull up at the car and stop') });
        await m.say(job.who, job.why);
        await m.press(['horn', 'interact'], { text: t('Kancayı tak: {horn}', 'Hook it up: {horn}') });
        const drop = m.every(0, (dt) => pull(truck, car, dt));
        const ride = m.ride(truck);
        const lost = m.guard(() => ride.crashes > 5, t('Çekilen araba artık iki parça. Sigorta aradı.', 'The towed car now comes in two parts. The insurance has called.'));
        await m.stopAt(yard.position, { radius: 12, text: t('Otoparka çek, geniş dön', 'Tow it to the pound, take the corners wide') });
        drop();
        lost();
        car.mode = 'parked';
        m.pay(450 - ride.crashes * 60, 'job:tow');
        await m.say(job.who, job.bye);
      });
    }
    await m.say('Otoparkçı Şaban', t('İki araba, sıfır küfür. Bu mahallede görülmüş şey değil.', 'Two cars and not one curse. Unheard of in this quarter.'));
  },
};

/** The car hangs on the hook with its nose and rolls after it, like a trailer. */
function pull(truck: Vehicle, car: Vehicle, dt: number): void {
  if (car.mode !== 'kinematic') car.mode = 'kinematic';
  const back = truck.def.dimensions.length / 2 + 0.5, hx = truck.position.x + Math.sin(truck.yaw) * back, hz = truck.position.z + Math.cos(truck.yaw) * back;
  let dx = hx - car.position.x, dz = hz - car.position.z;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d;
  dz /= d;
  const x = hx - dx * ROPE, z = hz - dz * ROPE, v = dt > 0 ? Math.min(40, Math.hypot(x - car.position.x, z - car.position.z) / dt) : 0;
  car.place([x, car.position.y + (truck.position.y - car.position.y) * Math.min(1, dt * 6), z], Math.atan2(-dx, -dz), [dx * v, 0, dz * v]);
}
