import type { CheatDef, GameContext, Vehicle } from '@contracts';
import { help, power, sorry, whileOn } from './tools.ts';

function mine(ctx: GameContext): Vehicle {
  const v = ctx.services.get('player').vehicle;
  if (!v) throw sorry('Önce bir araca bin.', 'Get into a vehicle first.');
  return v;
}

/** Every junction shows green to everybody. Whoever asks the road graph gets this answer until the switch goes off. */
const greenWave = whileOn(({ services }) => {
  const roads = services.get('roads'), before = roads.signal;
  roads.signal = (edge, direction) => (before.call(roads, edge, direction) === 'none' ? 'none' : 'green');
  return () => void (roads.signal = before);
});

const emptyRoads = whileOn(({ settings }) => {
  const before = settings.get('trafficDensity');
  settings.set('trafficDensity', 0);
  return () => settings.set('trafficDensity', before);
});

export default [
  {
    code: 'UCANARABA', aliases: ['RIPAZHA'], category: 'vehicle', toggle: true, name: { tr: 'Arabalar uçar', en: 'Flying cars' }, needs: ['player', 'vehicles'],
    run: power({ carsFly: true }, { carsFly: false }, { tr: 'Hızlan, {handbrake} ile havalan. Bırakınca süzülürsün, fren alçaltır.', en: 'Speed up and take off with {handbrake}. Let go to glide, brake to come down.' }),
  },
  {
    code: 'SUDAYURUR', aliases: ['AFSNHTW'], category: 'vehicle', toggle: true, name: { tr: 'Arabalar suda gider', en: 'Cars drive on water' }, needs: ['player', 'vehicles'],
    run: power({ carsFloat: true }, { carsFloat: false }, { tr: 'Köprü trafiğine son: denizden geç.', en: 'No more bridge traffic: take the sea.' }),
  },
  { code: 'YERCEKIMSIZ', aliases: ['FLOATINGAWAY'], category: 'vehicle', toggle: true, name: { tr: 'Arabalara yer çekimi yok', en: 'No gravity for cars' }, needs: ['vehicles'], run: power({ carsWeightless: true }, { carsWeightless: false }) },
  { code: 'HAYALETARABA', aliases: ['WHEELSONLYPLEASE'], category: 'vehicle', toggle: true, name: { tr: 'Görünmez araba', en: 'Invisible car' }, needs: ['player', 'vehicles'], run: power({ carsHidden: true }, { carsHidden: false }) },
  { code: 'YAPISKANLASTIK', aliases: ['STICKLIKEGLUE'], category: 'vehicle', toggle: true, name: { tr: 'Kusursuz yol tutuş', en: 'Perfect grip' }, needs: ['player', 'vehicles'], run: power({ carsGrip: true }, { carsGrip: false }) },
  {
    code: 'NITROBAS', aliases: ['SPEEDFREAK'], category: 'vehicle', toggle: true, name: { tr: 'Nitro', en: 'Nitro' }, needs: ['player', 'vehicles'],
    run: power({ carsNitro: true }, { carsNitro: false }, { tr: '{boost} ile nitroyu ateşle.', en: 'Fire the nitro with {boost}.' }),
  },
  { code: 'DOKUNPATLASIN', aliases: ['JCNRUAD'], category: 'vehicle', toggle: true, name: { tr: 'Çarptığın araba patlar', en: 'Cars you hit explode' }, needs: ['player', 'vehicles'], run: power({ carsExplosive: true }, { carsExplosive: false }) },
  {
    code: 'BUMBUMBUM', aliases: ['CPKTNWT'], category: 'vehicle', name: { tr: 'Çevredeki bütün araçlar patlar', en: 'All vehicles around blow up' }, needs: ['player', 'vehicles'],
    run(ctx) {
      const own = ctx.services.get('player').vehicle, all = [...ctx.services.get('vehicles').all].filter((v) => v !== own && v.def.kind !== 'rail' && !v.tags.has('mission'));
      const p = ctx.services.get('player').position, near = all.filter((v) => Math.hypot(v.position.x - p.x, v.position.z - p.z) < 220);
      if (!near.length) throw sorry('Yakında patlayacak araç yok.', 'No vehicles nearby to blow up.');
      for (const v of near) v.explode();
      ctx.services.tryGet('camera')?.shake(0.8, 1.5);
    },
  },
  {
    code: 'TAMIRCI', aliases: ['BODYSHOP'], category: 'vehicle', name: { tr: 'Aracı tamir et', en: 'Repair the vehicle' }, needs: ['player', 'vehicles'],
    run(ctx) {
      const { services } = ctx, { x, z } = services.get('player').position, v = services.get('player').vehicle ?? services.get('vehicles').nearest(x, z, 15);
      (v ?? mine(ctx)).repair();
    },
  },
  { code: 'YESILDALGA', aliases: ['ZEIIVG'], category: 'vehicle', toggle: true, name: { tr: 'Bütün ışıklar yeşil', en: 'All lights green' }, needs: ['roads'], run: greenWave },
  { code: 'SIYAHTRAFIK', aliases: ['IOWDLAC'], category: 'vehicle', toggle: true, group: 'paint', name: { tr: 'Bütün arabalar siyah', en: 'Black traffic' }, needs: ['vehicles'], run: power({ trafficPaint: '#0c0c0e' }, { trafficPaint: null }) },
  { code: 'PEMBETRAFIK', aliases: ['LLQPFBN'], category: 'vehicle', toggle: true, group: 'paint', name: { tr: 'Bütün arabalar pembe', en: 'Pink traffic' }, needs: ['vehicles'], run: power({ trafficPaint: '#ff5fa8' }, { trafficPaint: null }) },
  { code: 'BAYRAMTATILI', aliases: ['EASYSUNDAY'], category: 'vehicle', toggle: true, name: { tr: 'Yollar bomboş', en: 'Empty roads' }, run: emptyRoads },
  {
    code: 'ZIPLAT', aliases: ['HYDRAULICS'], category: 'vehicle', name: { tr: 'Arabayı zıplat', en: 'Make the car jump' }, needs: ['player', 'vehicles'],
    run(ctx) {
      const { body } = mine(ctx), v = body.linvel();
      body.setLinvel({ x: v.x, y: v.y + 8, z: v.z }, true);
      help(ctx, { tr: 'Sıkı tutun!', en: 'Hold on tight!' }, 2);
    },
  },
] satisfies CheatDef[];
