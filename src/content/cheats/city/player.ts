import type { CharacterLook, CheatDef, GameContext } from '@contracts';
import '@contracts/ext/player.ts';
import { cheats, help, power, sorry, whileOn } from './tools.ts';

/** Another body until the switch goes off. */
const body = (change: Partial<CharacterLook>): CheatDef['run'] => whileOn((ctx) => {
  const { character } = ctx.services.get('player'), before = character.look;
  character.setLook({ ...before, ...change });
  return () => ctx.services.tryGet('player')?.character.setLook(before);
});

async function toWaypoint(ctx: GameContext): Promise<void> {
  const at = ctx.services.get('map').waypoint;
  if (!at) throw sorry('Önce haritada bir yer işaretle.', 'Mark a place on the map first.');
  await ctx.services.get('player').teleport({ x: at.x, z: at.z });
}

export default [
  {
    code: 'PARABABASI', aliases: ['HESOYAM'], category: 'player', name: { tr: 'Para, can, zırh', en: 'Money, health, armour' }, needs: ['player'],
    run({ services }) {
      const player = services.get('player');
      services.tryGet('economy')?.earn(250_000, 'cheat:money');
      player.health = player.maxHealth;
      player.armor = 100;
      player.vehicle?.repair();
    },
  },
  { code: 'OLUMSUZ', aliases: ['BAGUVIX'], category: 'player', toggle: true, name: { tr: 'Ölümsüzlük', en: 'Immortality' }, needs: ['player'], run: power({ immortal: true }, { immortal: false }) },
  { code: 'TOKKARNI', aliases: ['AEDUWNV'], category: 'player', toggle: true, name: { tr: 'Hiç acıkma', en: 'Never hungry' }, needs: ['player'], run: power({ fed: true }, { fed: false }) },
  {
    code: 'SIMITCAY', aliases: ['BREAKFASTCLUB'], category: 'player', name: { tr: 'Simit ve çay, benden', en: 'Simit and tea, on me' }, needs: ['player', 'inventory'],
    run({ services }) {
      const bag = services.get('inventory'), player = services.get('player');
      for (const id of ['simit', 'tea']) if (bag.items.has(id)) bag.add(id, 5);
      player.hunger = Math.max(0, player.hunger - 0.5);
      if (player.mode === 'foot') bag.use('simit');
    },
  },
  {
    code: 'DOKTORCIVANIM', aliases: ['MEDICINEMAN'], category: 'player', name: { tr: 'Sağlık tam', en: 'Full health' }, needs: ['player'],
    run({ services }) {
      const player = services.get('player');
      player.health = player.maxHealth;
      player.stamina = 1;
    },
  },
  {
    code: 'ZIRHGIY', aliases: ['IRONMARKET'], category: 'player', name: { tr: 'Çelik yelek', en: 'Body armour' }, needs: ['player'],
    run: ({ services }) => void (services.get('player').armor = 100),
  },
  {
    code: 'KANGURU', aliases: ['KANGAROO'], category: 'player', toggle: true, name: { tr: 'Süper zıplama', en: 'Super jump' }, needs: ['player'],
    run: power({ jumpSpeed: 14.6 }, { jumpSpeed: 0 }, { tr: '{jump} ile iki kat yukarı zıpla.', en: 'Jump two floors high with {jump}.' }),
  },
  {
    code: 'RUZGARGIBI', aliases: ['ROADRUNNER'], category: 'player', toggle: true, name: { tr: 'Rüzgâr gibi koş', en: 'Run like the wind' }, needs: ['player'],
    run: power({ runBoost: 17, tireless: true }, { runBoost: 0, tireless: false }, { tr: '{sprint} basılıyken koş.', en: 'Run while holding {sprint}.' }),
  },
  { code: 'BALIKADAM', aliases: ['CVWKXAM'], category: 'player', toggle: true, name: { tr: 'Sınırsız nefes ve kondisyon', en: 'Endless breath and stamina' }, needs: ['player'], run: power({ tireless: true }, { tireless: false }) },
  {
    code: 'YAMACATLA', aliases: ['AIYPWZQP'], category: 'player', name: { tr: 'Paraşütle atla', en: 'Parachute jump' }, needs: ['player'],
    async run(ctx) {
      const player = ctx.services.get('player'), { x, y, z } = player.position;
      if (player.vehicle) player.exitVehicle();
      await player.teleport([x, y + 450, z]);
      help(ctx, { tr: '{jump} ile paraşütü aç. Manzaranın tadını çıkar.', en: 'Open the parachute with {jump}. Enjoy the view.' });
    },
  },
  {
    code: 'ROKETADAM', aliases: ['ROCKETMAN'], category: 'player', toggle: true, name: { tr: 'Sırt roketi', en: 'Jet pack' }, needs: ['player'],
    run: power({ jetpack: true }, { jetpack: false }, { tr: '{jump} havalan ve yüksel, {crouch} alçal, {sprint} hızlan.', en: '{jump} take off and climb, {crouch} sink, {sprint} faster.' }),
  },
  { code: 'IMLECEGIT', aliases: ['TIMETOTRAVEL'], category: 'player', name: { tr: 'Haritadaki işarete ışınlan', en: 'Teleport to the waypoint' }, needs: ['player', 'map'], run: toWaypoint },
  { code: 'CUCEADAM', aliases: ['TINYTIM'], category: 'player', toggle: true, group: 'body', name: { tr: 'Minik ol', en: 'Tiny' }, needs: ['player', 'characters'], run: body({ height: 0.7 }) },
  { code: 'DEVGIBI', aliases: ['GULLIVER'], category: 'player', toggle: true, group: 'body', name: { tr: 'Dev ol', en: 'Giant' }, needs: ['player', 'characters'], run: body({ height: 4.2 }) },
  { code: 'GOBEKLI', aliases: ['BTCDBCB'], category: 'player', toggle: true, group: 'body', name: { tr: 'Göbek yap', en: 'Big belly' }, needs: ['player', 'characters'], run: body({ build: 1 }) },
  { code: 'COPGIBI', aliases: ['KVGYZQK'], category: 'player', toggle: true, group: 'body', name: { tr: 'Çöp gibi incel', en: 'Thin as a stick' }, needs: ['player', 'characters'], run: body({ build: 0 }) },
  {
    code: 'TOVBELER', aliases: ['CLEANSLATE'], category: 'player', name: { tr: 'Bütün hileleri kapat', en: 'Switch all cheats off' },
    run: (ctx) => cheats(ctx).stopAll(),
  },
] satisfies CheatDef[];
