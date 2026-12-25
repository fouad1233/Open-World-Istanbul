import type { CheatDef, GameContext, WeaponDef } from '@contracts';
import { cheats, sorry, whileOn } from './tools.ts';

const KINDS: ReadonlyArray<WeaponDef['kind']> = ['melee', 'pistol', 'smg', 'shotgun', 'rifle', 'launcher', 'thrown'];

/** One weapon of every kind: the cheapest, the middle one or the dearest. `share` 0..1. */
function arm({ services }: GameContext, share: number): void {
  const combat = services.get('combat'), all = [...combat.weapons.values()];
  if (!all.length) throw sorry('Dükkânda silah kalmamış.', 'The shop has run out of weapons.');
  for (const kind of KINDS) {
    const some = all.filter((w) => w.kind === kind).sort((a, b) => a.price - b.price), w = some[Math.round(share * (some.length - 1))];
    if (w) combat.give(w.id, Math.max(5, w.magazine * 10));
  }
}

const set = (code: string, alias: string, tr: string, en: string, share: number): CheatDef => ({ code, aliases: [alias], category: 'weapon', name: { tr, en }, needs: ['combat'], run: (ctx) => arm(ctx, share) });

export default [
  set('DELIKANLI', 'LXGIWYL', 'Silah takımı 1: mahalle', 'Weapon set 1: the street', 0),
  set('KABADAYI', 'PROFESSIONALSKIT', 'Silah takımı 2: kabadayı', 'Weapon set 2: the tough guy', 0.5),
  set('MAFYABABASI', 'UZUMYMW', 'Silah takımı 3: baba', 'Weapon set 3: the godfather', 1),
  {
    code: 'MERMIBITMEZ', aliases: ['WANRLTW'], category: 'weapon', toggle: true, name: { tr: 'Mermi bitmez', en: 'Endless ammunition' }, needs: ['combat'],
    run: whileOn((ctx) => cheats(ctx).every(1, () => {
      const combat = ctx.services.tryGet('combat'), now = combat?.current;
      if (combat && now && now.ammo < now.def.magazine * 3) combat.give(now.def.id, now.def.magazine * 3);
    })),
  },
] satisfies CheatDef[];
