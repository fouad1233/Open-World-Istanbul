import type { CheatDef, GameContext, WeatherId } from '@contracts';
import '@contracts/ext/environment.ts';
import { cheats, whileOn } from './tools.ts';

const weather = (code: string, alias: string, tr: string, en: string, id: WeatherId): CheatDef => ({
  code, aliases: [alias], category: 'world', name: { tr, en }, needs: ['environment'], run: ({ services }) => services.get('environment').setWeather(id, 6),
});
const hour = (code: string, alias: string, tr: string, en: string, at: number): CheatDef => ({
  code, aliases: [alias], category: 'world', name: { tr, en }, needs: ['environment'], run: ({ services }) => services.get('environment').setTime(at),
});
/** The sun stays where it is. */
const stay = (at: number | null, speed = 0): CheatDef['run'] => whileOn(({ services }) => {
  const env = services.get('environment'), before = env.timeScale;
  if (at !== null) env.setTime(at);
  env.timeScale = speed || (at === null ? before * 60 : 0);
  return () => void (env.timeScale = before);
});
const pace = (scale: number): CheatDef['run'] => whileOn(({ time }) => {
  time.scale = scale;
  return () => void (time.scale = 1);
});

/** Everything that falls does so as on the moon, and the player jumps to match. */
const moon = whileOn((ctx: GameContext) => {
  const { world } = ctx.services.get('physics'), before = world.gravity.y, { powers } = cheats(ctx), jump = powers.jumpSpeed;
  world.gravity.y = -1.62;
  powers.jumpSpeed ||= 11;
  return () => {
    world.gravity.y = before;
    powers.jumpSpeed = jump;
  };
});

export default [
  weather('GUNLUKGUNESLIK', 'PLEASANTLYWARM', 'Hava günlük güneşlik', 'Bright and sunny', 'clear'),
  weather('PARCABULUT', 'TOODAMNHOT', 'Parçalı bulutlu', 'A few clouds', 'few-clouds'),
  weather('KAPALIHAVA', 'DULLDULLDAY', 'Hava kapalı', 'Overcast', 'overcast'),
  weather('YAGMURLU', 'STAYINANDWATCHTV', 'Yağmur', 'Rain', 'rain'),
  weather('FIRTINA', 'SCOTTISHSUMMER', 'Fırtına', 'Thunderstorm', 'storm'),
  weather('SIS', 'CFVFGMJ', 'Sis bastı', 'Fog', 'fog'),
  weather('KARYAGDI', 'WHITECHRISTMAS', 'Kar yağdı', 'Snow', 'snow'),
  weather('LODOS', 'SANDINMYEARS', 'Lodos çıktı', 'The lodos gale', 'lodos'),
  hour('GUNDOGUMU', 'EARLYBIRD', 'Gün doğumu', 'Sunrise', 6.2),
  hour('SABAH', 'WAKEUPCALL', 'Sabah', 'Morning', 8.5),
  hour('OGLEN', 'HIGHNOON', 'Öğlen', 'Noon', 12.5),
  hour('IKINDI', 'TEAATFOUR', 'İkindi', 'Afternoon', 16),
  hour('GUNBATIMI', 'GOLDENHOUR', 'Gün batımı', 'Sunset', 19.6),
  hour('GECE', 'NIGHTPROWLER', 'Gece', 'Night', 23),
  { code: 'ZAMANAKSIN', aliases: ['YSOHNUL'], category: 'world', toggle: true, group: 'clock', name: { tr: 'Saat uçup gitsin', en: 'Faster clock' }, needs: ['environment'], run: stay(null) },
  { code: 'AKSAMKALSIN', aliases: ['OFVIASF'], category: 'world', toggle: true, group: 'clock', name: { tr: 'Hep akşamüstü', en: 'Always sunset' }, needs: ['environment'], run: stay(19.4) },
  { code: 'GUNESDOGMASIN', aliases: ['XJVSNAJ'], category: 'world', toggle: true, group: 'clock', name: { tr: 'Güneş doğmasın', en: 'Always midnight' }, needs: ['environment'], run: stay(0) },
  { code: 'AGIRCEKIM', aliases: ['LIYOAAY'], category: 'world', toggle: true, group: 'pace', name: { tr: 'Ağır çekim', en: 'Slow motion' }, run: pace(0.3) },
  { code: 'HIZLICEKIM', aliases: ['PPGWJHT'], category: 'world', toggle: true, group: 'pace', name: { tr: 'Hızlı çekim', en: 'Fast motion' }, run: pace(2) },
  { code: 'AYDAYIZ', aliases: ['MOONWALKER'], category: 'world', toggle: true, name: { tr: 'Ay’daki yer çekimi', en: 'Moon gravity' }, needs: ['physics'], run: moon },
  {
    code: 'YAZORTASIKAR', aliases: ['SNOWINAUGUST'], category: 'world', name: { tr: 'Temmuzda kar', en: 'Snow in July' }, needs: ['environment'],
    run({ services }) {
      const env = services.get('environment');
      env.setDate?.(env.date?.year ?? 2025, 7, 15);
      env.setTime(13);
      env.setWeather('snow', 8);
    },
  },
] satisfies CheatDef[];
