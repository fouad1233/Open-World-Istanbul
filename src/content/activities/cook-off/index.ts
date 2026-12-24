import type { ItemDef, LocalText } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import { drawProp } from '@kit/props/index.ts';
import { taste, THEMES } from './jury.ts';

const JURY: readonly LocalText[] = [{ tr: 'Aşçı Rüstem', en: 'Rüstem the cook' }, { tr: 'Nebahat Teyze', en: 'Auntie Nebahat' }, { tr: 'Muhtar', en: 'The headman' }];

export default {
  id: 'cook-off',
  title: { tr: 'Mahalle yemek yarışması', en: 'Neighbourhood cook-off' },
  prompt: { tr: 'Jüriye tabak götür', en: 'Take a dish to the jury' },
  hint: { tr: 'Mutfakta pişir, çantana koy, jüriye getir. Günün konusuna uyan ve elinden çıkan yemek kazanır.', en: 'Cook at home, put it into your bag, bring it here. A dish of your own that fits the theme wins.' },
  mode: 'board',
  hours: [11, 22],
  places: [
    { at: [41.02890, 28.94960], headingDeg: 90, name: { tr: 'Yemek yarışması, Balat', en: 'Cook-off, Balat' } },
    { at: [41.03000, 28.98330], headingDeg: 200, name: { tr: 'Yemek yarışması, Cihangir', en: 'Cook-off, Cihangir' } },
  ],
  setup(b) {
    drawProp(b, 'table-long', { z: -1 });
    b.mat('wood-dark').mirrorX((c) => c.cylinder(0.035, 2.5, { x: 1.7, z: -2.4 }));
    b.sign('YEMEK YARIŞMASI', 3.2, 0.5, { y: 2, z: -2.4, ry: Math.PI });
  },
  host: { archetype: 'cook', at: [0, 0, -1.8], yaw: Math.PI },
  async play(s) {
    const bag = s.game.services.tryGet('inventory'), day = s.game.services.tryGet('environment')?.day ?? 0, theme = THEMES[((day % THEMES.length) + THEMES.length) % THEMES.length]!;
    s.pose('talk');
    s.look({ from: [2.1, 1.8, 1.6], to: [-0.2, 1.1, -1.4], fov: 48, cut: true });
    s.person('elder-woman', [-0.9, 0, -1.8], Math.PI);
    s.person('local-man', [0.9, 0, -1.8], Math.PI);
    if (s.memory.day === day) {
      await s.ask({ speaker: JURY[0], text: { tr: 'Bugünlük yedik, doyduk. Yarın yeni konuyla bekleriz.', en: 'We are full for today. Come back tomorrow for a new theme.' }, options: [{ text: { tr: 'Peki, elinize sağlık', en: 'All right, thank you' } }] });
      return;
    }
    // What can come out of an oven or off a stove counts as home-made.
    const home = new Set([...(bag?.items.values() ?? [])].flatMap((i) => (i.cooksInto ? [i.cooksInto.item] : [])));
    const dishes: ItemDef[] = (bag?.list() ?? []).filter(({ item }) => item.kind === 'food').map(({ item }) => item).sort((a, b) => Number(home.has(b.id)) + Number(theme.fits(b)) - Number(home.has(a.id)) - Number(theme.fits(a))).slice(0, 5);
    const n = await s.ask({
      speaker: JURY[0], text: { tr: `Bugünün konusu: ${theme.text.tr}. ${dishes.length ? 'Ne getirdin?' : 'Elin boş gelmişsin; pişir de gel.'}`, en: `Today’s theme: ${theme.text.en}. ${dishes.length ? 'What have you brought?' : 'Your hands are empty; cook something first.'}` },
      options: [...dishes.map((d) => ({ text: home.has(d.id) ? { tr: `${d.name.tr} (ev yapımı)`, en: `${d.name.en} (home-made)` } : d.name })), { text: { tr: 'Sonra gelirim', en: 'I’ll come back' } }],
    }), dish = dishes[n];
    if (!dish || !bag?.remove(dish.id)) return;
    s.memory.day = day;
    s.sound('home.eat');
    const { points, words } = taste(dish, theme, home.has(dish.id), s.rng);
    let open = 0;
    s.draw((f) => {
      const w = Math.min(230, f.free.w / 3.2), y = f.free.y + f.free.h * 0.5;
      for (let i = 0; i < open; i++) {
        const x = f.w / 2 + (i - 1) * w * 1.05;
        f.plate(x - w / 2 + 6, y - 85, w - 12, 170, '#f7f1e6', 12);
        f.text(JURY[i]!, x, y - 60, { size: 15, color: '#151d27' });
        f.text(String(points[i]), x, y + 14, { size: 84, weight: 800, color: points[i]! >= 8 ? '#1f8a4c' : points[i]! >= 5 ? '#17468c' : '#b3202a' });
      }
    });
    for (const [i, speaker] of JURY.entries()) {
      await s.wait(1.2);
      open = i + 1;
      s.sound('activity.ding', { rate: 0.8 + points[i]! * 0.05 });
      s.say(words[i]!, 3, speaker);
      await s.wait(2.2);
    }
    const sum = points.reduce((a, b) => a + b, 0), prize = sum >= 25 ? 1500 : sum >= 19 ? 400 : 50;
    s.earn(prize, 'activity:cook-off');
    if (sum >= 25) {
      s.memory.wins = Number(s.memory.wins ?? 0) + 1;
      s.game.events.emit('activity:feat', { id: 'cook-off', feat: 'contest-won', value: sum });
    }
    s.record(sum);
    s.toast(sum >= 25 ? { tr: `Birinci! ${prize} ₺`, en: `First prize! ₺${prize}` } : { tr: `${sum} puan, ${prize} ₺`, en: `${sum} points, ₺${prize}` });
    await s.wait(3);
  },
} satisfies ActivityDef;
