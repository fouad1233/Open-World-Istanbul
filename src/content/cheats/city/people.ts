import type { AnimationId, CharacterLook, CheatDef, GameContext, HatStyle, Npc, NpcCommand, TopStyle } from '@contracts';
import { ahead, cheats, sorry, whileOn } from './tools.ts';

/** Repeats an order for everybody, newcomers included; the end lets them go. */
const order = (command: (npc: Npc, ctx: GameContext, i: number) => NpcCommand | null, every = 4): CheatDef['run'] => whileOn((ctx) => {
  const npcs = ctx.services.get('npcs'), led = new Set<Npc>();
  const stop = cheats(ctx).every(every, () => {
    let i = 0;
    for (const npc of npcs.all) {
      const cmd = npc.tags.has('mission') ? null : command(npc, ctx, i++);
      if (!cmd) continue;
      npc.command(cmd);
      led.add(npc);
    }
  });
  return () => {
    stop();
    for (const npc of led) if (npcs.all.has(npc)) npc.release();
  };
});
const act = (animation: AnimationId): CheatDef['run'] => order(() => ({ type: 'animate', animation, seconds: 6 }));

/** Everybody gets another look; the old one comes back at the end. */
const dress = (look: (npc: Npc, ctx: GameContext) => CharacterLook, hold?: string): CheatDef['run'] => whileOn((ctx) => {
  const npcs = ctx.services.get('npcs'), before = new Map<Npc, CharacterLook>();
  const stop = cheats(ctx).every(1.5, () => {
    for (const npc of npcs.all) {
      if (before.has(npc) || npc.tags.has('mission')) continue;
      before.set(npc, npc.handle.look);
      npc.handle.setLook(look(npc, ctx));
      if (hold) npc.handle.hold(hold);
    }
    for (const npc of before.keys()) if (!npcs.all.has(npc)) before.delete(npc);
  });
  return () => {
    stop();
    for (const [npc, old] of before) {
      if (!npcs.all.has(npc)) continue;
      npc.handle.setLook(old);
      if (hold) npc.handle.hold(null);
    }
  };
});

const halay = act('halay');

const HATS: readonly HatStyle[] = ['fez', 'captain', 'chef', 'helmet', 'sun-hat', 'police-cap'], TOPS: readonly TopStyle[] = ['robe', 'uniform', 'suit', 'apron', 'dress', 'jersey'];
const BRIGHT = ['#e4312b', '#f7b500', '#1fa34a', '#1c6dd0', '#8b3fc4', '#ff6fae', '#17c3b2', '#f4f4f0'];
const pick = <T>(list: readonly T[], n: number): T => list[Math.abs(n) % list.length]!;
const costume = ({ id, handle }: Npc): CharacterLook => ({
  ...handle.look, hat: { style: pick(HATS, id), color: pick(BRIGHT, id * 3) }, top: { style: pick(TOPS, id * 5 + 1), color: pick(BRIGHT, id * 7), accent: pick(BRIGHT, id * 11 + 2) }, bottom: { style: 'shalwar', color: pick(BRIGHT, id * 13 + 4) },
});

function simitSeller({ id, handle }: Npc, { services }: GameContext): CharacterLook {
  const people = services.tryGet('characters'), kind = [...(people?.archetypes.keys() ?? [])].find((a) => a.includes('simit'));
  return people && kind ? people.randomLook(kind, id) : { ...handle.look, hat: { style: 'cap', color: '#f4f4f0' }, top: { style: 'apron', color: '#b3202a', accent: '#f4f4f0' } };
}

/** Everybody goes for the nearest other person. */
const riot = order((npc, { services }) => {
  const other = services.tryGet('entities')?.nearest(npc.position, 25, (e) => e.kind === 'npc' && e.id !== npc.id && e.alive);
  return other ? { type: 'attack', target: other } : null;
}, 6);

export default [
  {
    code: 'HALAYBASI', aliases: ['BIFBUZZ'], category: 'people', toggle: true, group: 'people', name: { tr: 'Herkes halay çeker', en: 'Everybody dances the halay' }, needs: ['npcs'],
    run(ctx, active) {
      if (active) ctx.services.tryGet('radio')?.tune(ctx.services.get('radio').stations[0]?.id ?? null);
      return halay(ctx, active);
    },
  },
  { code: 'ORTALIKKARISTI', aliases: ['STATEOFEMERGENCY'], category: 'people', toggle: true, group: 'people', name: { tr: 'Ortalık karıştı', en: 'Riot' }, needs: ['npcs'], run: riot },
  {
    code: 'ARKAMDANGEL', aliases: ['SJMAHPE'], category: 'people', toggle: true, group: 'people', name: { tr: 'Herkes peşinden gelir', en: 'Everybody follows you' }, needs: ['npcs', 'player'],
    run: order((_, { services }, i) => ({ type: 'follow', target: services.get('player'), distance: 1.5 + Math.sqrt(i) * 0.9 }), 5),
  },
  { code: 'HERKESSIMITCI', aliases: ['BREADWINNER'], category: 'people', toggle: true, group: 'clothes', name: { tr: 'Herkes simitçi', en: 'Everybody sells simit' }, needs: ['npcs'], run: dress(simitSeller, 'simit') },
  { code: 'KIYAFETBALOSU', aliases: ['FUNHOUSE'], category: 'people', toggle: true, group: 'clothes', name: { tr: 'Kıyafet balosu', en: 'Costume party' }, needs: ['npcs'], run: dress(costume) },
  { code: 'ELLERYUKARI', aliases: ['REACHFORTHESKY'], category: 'people', toggle: true, group: 'people', name: { tr: 'Eller yukarı', en: 'Hands up' }, needs: ['npcs'], run: act('hands-up') },
  { code: 'ALKISLARSANA', aliases: ['STANDINGOVATION'], category: 'people', toggle: true, group: 'people', name: { tr: 'Herkes seni alkışlar', en: 'Everybody applauds you' }, needs: ['npcs'], run: act('clap') },
  { code: 'TURISTLER', aliases: ['SAYCHEESE'], category: 'people', toggle: true, group: 'people', name: { tr: 'Herkes özçekim yapar', en: 'Everybody takes selfies' }, needs: ['npcs'], run: act('selfie') },
  {
    code: 'KACINLAN', aliases: ['ONLYHOMIESALLOWED'], category: 'people', name: { tr: 'Kaçın!', en: 'Run for it!' }, needs: ['npcs', 'player'],
    run: ({ services }) => services.get('npcs').panic(services.get('player').position, 120),
  },
  {
    code: 'SOKAKLARBOS', aliases: ['GHOSTTOWN'], category: 'people', toggle: true, name: { tr: 'Sokaklar bomboş', en: 'Empty streets' },
    run: whileOn(({ settings }) => {
      const before = settings.get('pedestrianDensity');
      settings.set('pedestrianDensity', 0);
      return () => settings.set('pedestrianDensity', before);
    }),
  },
  {
    code: 'MAHALLELI', aliases: ['BLOCKPARTY'], category: 'people', name: { tr: 'On beş kişi çağır', en: 'Call fifteen people' }, needs: ['npcs', 'player', 'characters'],
    run(ctx) {
      const { npcs, kinds } = { npcs: ctx.services.get('npcs'), kinds: [...ctx.services.get('characters').archetypes.keys()] };
      if (!kinds.length) throw sorry('Mahallede kimse yok.', 'Nobody is at home.');
      for (let i = 0; i < 15; i++) {
        const { x, y, z } = ahead(ctx, 4 + (i % 3) * 1.4, ((i % 5) - 2) * 0.28);
        npcs.spawn({ archetype: pick(kinds, i * 7 + 3), position: [x, y, z] });
      }
    },
  },
] satisfies CheatDef[];
