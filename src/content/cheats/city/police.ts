import type { CheatDef } from '@contracts';
import { whileOn } from './tools.ts';

export default [
  { code: 'BASIMDERTTE', aliases: ['OSRBLHH'], category: 'police', name: { tr: 'Aranma: iki yıldız fazla', en: 'Wanted: two stars more' }, needs: ['wanted'], run: ({ services }) => services.get('wanted').set(Math.min(5, services.get('wanted').level + 2)) },
  { code: 'YILDIZDUS', aliases: ['TURNDOWNTHEHEAT'], category: 'police', name: { tr: 'Aranma: bir yıldız eksik', en: 'Wanted: one star less' }, needs: ['wanted'], run: ({ services }) => services.get('wanted').set(Math.max(0, services.get('wanted').level - 1)) },
  { code: 'TERTEMIZ', aliases: ['ASNAEB'], category: 'police', name: { tr: 'Sicil temiz', en: 'Clean record' }, needs: ['wanted'], run: ({ services }) => services.get('wanted').set(0) },
  { code: 'KIRMIZIBULTEN', aliases: ['LJSPQK'], category: 'police', name: { tr: 'Kırmızı bülten: beş yıldız', en: 'Most wanted: five stars' }, needs: ['wanted'], run: ({ services }) => services.get('wanted').set(5) },
  {
    code: 'DOKUNULMAZLIK', aliases: ['AEZAKMI'], category: 'police', toggle: true, name: { tr: 'Dokunulmazlık: polis karışmaz', en: 'Immunity: the police look away' }, needs: ['wanted'],
    run: whileOn(({ services }) => {
      const wanted = services.get('wanted');
      wanted.set(0);
      wanted.immune = true;
      return () => void (wanted.immune = false);
    }),
  },
] satisfies CheatDef[];
