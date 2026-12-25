import type { Vec3, Vehicle } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { bikeDock } from '@kit/props/street/cycles.ts';
import { DEPOSIT, fee, OPEN } from './fee.ts';

const FLEET = [
  { vehicle: 'city-bike', name: { tr: 'Bisiklet', en: 'Bicycle' }, minute: 2 },
  { vehicle: 'e-scooter', name: { tr: 'Elektrikli scooter', en: 'Electric scooter' }, minute: 5 },
  { vehicle: 'mountain-bike', name: { tr: 'Dağ bisikleti', en: 'Mountain bike' }, minute: 3 },
];

/** The one that is out. It lives only as long as the vehicle itself, so it is not saved. */
let out: { vehicle: Vehicle; minute: number; since: number } | null = null;

export default {
  id: 'bike-hire',
  title: { tr: 'Bisiklet ve scooter kiralama', en: 'Bicycle and scooter hire' },
  prompt: { tr: 'Bisiklet kirala ya da bırak', en: 'Hire or return a bicycle' },
  hint: { tr: 'Kirala, gez, herhangi bir durağa bırak; depozitonu geri al.', en: 'Hire it, ride it, leave it at any station and get your deposit back.' },
  mode: 'free',
  places: [
    { at: [41.01935, 29.00861], headingDeg: 285, name: { tr: 'Bisiklet durağı, Salacak', en: 'Bicycle station, Salacak' } },
    { at: [41.04190, 29.00750], headingDeg: 180, name: { tr: 'Bisiklet durağı, Beşiktaş', en: 'Bicycle station, Beşiktaş' } },
    { at: [41.07660, 29.04360], headingDeg: 90, name: { tr: 'Bisiklet durağı, Bebek', en: 'Bicycle station, Bebek' } },
    { at: [40.96450, 29.06424], headingDeg: 180, name: { tr: 'Bisiklet durağı, Caddebostan', en: 'Bicycle station, Caddebostan' } },
    { at: [41.00560, 28.98509], headingDeg: 120, name: { tr: 'Bisiklet durağı, Ahırkapı', en: 'Bicycle station, Ahırkapı' } },
    { at: [40.98001, 29.02312], headingDeg: 200, name: { tr: 'Bisiklet durağı, Moda', en: 'Bicycle station, Moda' } },
  ],
  setup(b) {
    b.at({ z: -1.2 }, (c) => bikeDock(c, { docks: 5, bikes: 3, brand: 'PEDAL', color: '#17468c' }));
  },
  async play(s) {
    const { vehicles, clock } = { vehicles: s.game.services.tryGet('vehicles'), clock: s.game.time };
    if (!vehicles) return;
    if (out && !out.vehicle.alive) out = null;
    if (out) {
      const { vehicle, minute, since } = out, cost = fee(clock.elapsed - since, minute);
      if (Math.hypot(vehicle.position.x - s.place.x, vehicle.position.z - s.place.z) > 22) {
        s.toast({ tr: `Kiraladığın nerede? Buraya getir, ${DEPOSIT} ₺ depoziton bekliyor.`, en: `Where is the one you hired? Bring it here, ₺${DEPOSIT} of deposit is waiting.` }, 'warning');
        return;
      }
      const n = await s.ask({ text: { tr: `Borcun ${cost} ₺. Bırakıyor musun?`, en: `That makes ₺${cost}. Return it?` }, options: [{ text: { tr: `Bırak, ${DEPOSIT - cost} ₺ geri al`, en: `Return it, ₺${DEPOSIT - cost} back` } }, { text: { tr: 'Daha gezeceğim', en: 'I’m still riding' } }] });
      if (n !== 0) return;
      vehicles.despawn(vehicle);
      out = null;
      s.earn(DEPOSIT - cost, 'activity:bike-hire');
      s.memory.rides = Number(s.memory.rides ?? 0) + 1;
      return;
    }
    const stock = FLEET.filter((f) => vehicles.catalogue.has(f.vehicle));
    const n = await s.ask({ text: { tr: `Açılış ${OPEN} ₺, depozito ${DEPOSIT} ₺. Bıraktığında üstünü alırsın.`, en: `₺${OPEN} to start, ₺${DEPOSIT} deposit. You get the rest back when you return it.` }, options: stock.map((f) => ({ text: { tr: `${f.name.tr}, dakikası ${f.minute} ₺`, en: `${f.name.en}, ₺${f.minute} a minute` } })) }), pick = stock[n];
    if (!pick || !s.pay(DEPOSIT, 'activity:bike-hire')) return;
    const at: Vec3 = s.world([1.5, 0.15, 0.6]), { x, y, z } = s.place;
    const vehicle = await vehicles.spawn(pick.vehicle, { position: [at[0], y + 0.15, at[2]], yaw: s.place.yaw, mode: 'parked', tags: ['owned'] }).catch(() => null);
    if (!vehicle) {
      s.earn(DEPOSIT, 'activity:bike-hire');
      return;
    }
    // Whoever walked away in the meantime still has paid for it: it waits at the station.
    out = { vehicle, minute: pick.minute, since: clock.elapsed };
    s.sound('vehicle.bicycle-bell', { position: { x, y, z } });
    s.toast({ tr: `${pick.name.tr} kilidi açıldı. İyi yolculuklar, yokuşlara dikkat!`, en: `${pick.name.en} unlocked. Have a good ride, and mind the hills!` });
    await s.frame();
  },
} satisfies ActivityDef;
