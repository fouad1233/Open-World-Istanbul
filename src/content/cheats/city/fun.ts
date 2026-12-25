import type { CheatDef, GameContext } from '@contracts';
import type { AnimalKind } from '@contracts/ext/animals.ts';
import type { FallingThing } from '@contracts/ext/cheats.ts';
import '@contracts/ext/vfx.ts';
import { ahead, cheats, sorry, whileOn } from './tools.ts';

/** A crowd of animals in a half circle in front of the player. */
function flock(ctx: GameContext, kind: AnimalKind, count: number, from: number, up = 0): void {
  const animals = ctx.services.get('animals');
  for (let i = 0; i < count; i++) {
    const { x, y, z } = ahead(ctx, from + ((i * 7) % 11) * 0.8, ((i / (count - 1)) * 2 - 1) * 1.5);
    animals.spawn(kind, [x, y + up * (0.6 + ((i * 5) % 7) / 7), z], { seed: i * 31 + count });
  }
}

/** Gulls dive for the simit in the hand of the player, and there is always another simit. */
const gulls = whileOn((ctx) => {
  flock(ctx, 'gull', 22, 5, 9);
  const { services } = ctx;
  return cheats(ctx).every(1.6, () => {
    const player = services.tryGet('player'), animals = services.tryGet('animals');
    if (!player || !animals) return;
    const { x, y, z } = player.position;
    animals.feed([x, y, z], 'simit');
    services.tryGet('audio')?.play('animal.gull-laugh', { position: { x, y: y + 6, z }, volume: 0.8 });
    for (const a of animals.all) {
      if (a.species !== 'gull' || Math.hypot(a.position.x - x, a.position.y - y - 1, a.position.z - z) > 1.6) continue;
      player.damage({ amount: 2, type: 'melee', source: a });
      break;
    }
  });
});

const rain = (thing: FallingThing): CheatDef['run'] => (ctx, active) => cheats(ctx).rain(active ? thing : null);

/** Colours of an old film: the browser tints the finished picture, which costs next to nothing. */
const film = (filter: string): CheatDef['run'] => whileOn(({ services }) => {
  const { style } = services.get('render').renderer.domElement;
  style.filter = filter;
  return () => void (style.filter = '');
});

const heads = whileOn((ctx) => {
  const { services } = ctx, me = services.tryGet('player')?.character, big = new Set<{ headSize?: number }>();
  if (me?.headSize === undefined) throw sorry('Kafalar henüz büyüyemiyor.', 'Heads cannot grow yet.');
  const stop = cheats(ctx).every(1, () => {
    for (const h of [me, ...[...(services.tryGet('npcs')?.all ?? [])].map((n) => n.handle)]) {
      h.headSize = 2.4;
      big.add(h);
    }
  });
  return () => {
    stop();
    for (const h of big) h.headSize = 1;
  };
});

export default [
  { code: 'KEDIISTILASI', aliases: ['HERDINGCATS'], category: 'fun', name: { tr: 'Her yer kedi', en: 'Cats everywhere' }, needs: ['animals', 'player'], run: (ctx) => flock(ctx, 'cat', 26, 2.5) },
  { code: 'MARTISALDIRISI', aliases: ['TIPPIHEDREN'], category: 'fun', toggle: true, name: { tr: 'Martılar saldırıyor', en: 'Gulls attack' }, needs: ['animals', 'player'], run: gulls },
  { code: 'GUVERCINUCUR', aliases: ['MESSAGEINABIRD'], category: 'fun', name: { tr: 'Güvercin sürüsü', en: 'A flock of pigeons' }, needs: ['animals', 'player'], run: (ctx) => flock(ctx, 'pigeon', 34, 4) },
  { code: 'KARABAS', aliases: ['MANSBESTFRIENDS'], category: 'fun', name: { tr: 'Mahallenin köpekleri', en: 'Dogs of the neighbourhood' }, needs: ['animals', 'player'], run: (ctx) => flock(ctx, 'dog', 9, 4) },
  {
    code: 'KONFETIPATLAT', aliases: ['TICKERTAPE'], category: 'fun', name: { tr: 'Konfeti', en: 'Confetti' }, needs: ['vfx', 'player'],
    run(ctx) {
      const vfx = ctx.services.get('vfx');
      for (let i = 0; i < 7; i++) {
        const { x, y, z } = ahead(ctx, 3 + (i % 3) * 1.6, (i - 3) * 0.3);
        vfx.burst('confetti', { x, y: y + 1.6 + (i % 2), z }, { direction: { x: 0, y: 1, z: 0 }, scale: 2.2 });
      }
    },
  },
  {
    code: 'HAVAIFISEK', aliases: ['HAPPYNEWYEAR'], category: 'fun', name: { tr: 'Havai fişek', en: 'Fireworks' }, needs: ['vfx', 'player'],
    run(ctx) {
      const { x, y, z } = ahead(ctx, 90), vfx = ctx.services.get('vfx');
      if (!vfx.fireworks) throw sorry('Fişekler ıslanmış.', 'The rockets got wet.');
      vfx.fireworks({ x, y, z }, { seconds: 25 });
    },
  },
  { code: 'KOCAKAFA', aliases: ['BIGHEADMODE'], category: 'fun', toggle: true, name: { tr: 'Koca kafalar', en: 'Big heads' }, needs: ['player', 'characters'], run: heads },
  { code: 'DISKOTEK', aliases: ['SATURDAYNIGHT'], category: 'fun', toggle: true, name: { tr: 'Diskotek ışıkları', en: 'Disco lights' }, needs: ['render', 'player'], run: (ctx, active) => cheats(ctx).disco(active) },
  { code: 'ESKIFILM', aliases: ['BLACKANDWHITE'], category: 'fun', toggle: true, group: 'film', name: { tr: 'Siyah beyaz film', en: 'Black and white film' }, needs: ['render'], run: film('grayscale(1) contrast(1.18) brightness(1.04)') },
  { code: 'YESILCAM', aliases: ['TECHNICOLOR'], category: 'fun', toggle: true, group: 'film', name: { tr: 'Yeşilçam renkleri', en: 'Colours of old Turkish films' }, needs: ['render'], run: film('sepia(.42) saturate(1.55) contrast(1.06) hue-rotate(-12deg)') },
  { code: 'CIZGIFILM', aliases: ['LOLLIPOP'], category: 'fun', toggle: true, group: 'film', name: { tr: 'Şeker gibi renkler', en: 'Candy colours' }, needs: ['render'], run: film('saturate(2.1) contrast(1.08)') },
  { code: 'CAYYAGMURU', aliases: ['ITSRAININGTEA'], category: 'fun', toggle: true, group: 'rain', name: { tr: 'Çay yağmuru', en: 'It rains tea' }, needs: ['render'], run: rain('tea') },
  { code: 'SIMITYAGMURU', aliases: ['CARBHEAVEN'], category: 'fun', toggle: true, group: 'rain', name: { tr: 'Simit yağmuru', en: 'It rains simit' }, needs: ['render'], run: rain('simit') },
  { code: 'PARASACILDI', aliases: ['MAKEITRAIN'], category: 'fun', toggle: true, group: 'rain', name: { tr: 'Gökten para yağıyor', en: 'Money from the sky' }, needs: ['render'], run: rain('money') },
  {
    code: 'SALLANIYORUZ', aliases: ['RICHTERSCALE'], category: 'fun', name: { tr: 'Yer sallanıyor', en: 'The ground shakes' }, needs: ['camera'],
    run({ services }) {
      services.get('camera').shake(0.9, 6);
      const p = services.tryGet('player')?.position;
      if (p) services.tryGet('animals')?.scare([p.x, p.y, p.z], 120);
      for (const v of services.tryGet('vehicles')?.all ?? []) if (v.mode !== 'kinematic' && v.def.kind === 'car') v.body.applyImpulse({ x: 0, y: v.body.mass() * 2.4, z: 0 }, true);
    },
  },
] satisfies CheatDef[];
