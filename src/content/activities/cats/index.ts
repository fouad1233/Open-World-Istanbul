import type { LocalText, Vec3 } from '@contracts';
import type { ActivityDef } from '@contracts/ext/activities.ts';
import type { Animal } from '@contracts/ext/animals.ts';
import { Trust } from './trust.ts';

const NAMES = ['Pamuk', 'Duman', 'Zeytin', 'Tarçın', 'Gofret', 'Paşa', 'Boncuk', 'Köfte', 'Minnoş', 'Şerbet', 'Karamel', 'Müdür'];
const FOOD = 25;
const SAYS: readonly LocalText[] = [
  { tr: 'Bu şehir önce onların, sonra bizim.', en: 'This city is theirs first, and then ours.' }, { tr: 'Göz kırparsan “seni seviyorum” demek.', en: 'A slow blink means “I love you”.' }, { tr: 'Tavuklusunu sever, balıklısına burun kıvırır.', en: 'She likes the chicken one and turns up her nose at fish.' },
];

export default {
  id: 'cats',
  title: { tr: 'Kedi besleme', en: 'Feeding the cats' },
  prompt: { tr: `Kedilere mama ver (${FOOD} ₺)`, en: `Feed the cats (₺${FOOD})` },
  hint: { tr: 'Basılı tut: elini uzat. Kulaklarını yatırınca bırak ve bekle. Güven dolunca dost olursunuz.', en: 'Hold to reach out. When the ears go back, let go and wait. A full meter makes a friend.' },
  mode: 'stage',
  places: [
    { at: [41.03150, 28.98424], headingDeg: 140, name: { tr: 'Kedi evi, Cihangir', en: 'Cat house, Cihangir' } },
    { at: [41.02592, 28.97387], headingDeg: 40, name: { tr: 'Kule kedileri, Galata', en: 'Tower cats, Galata' } },
    { at: [41.01290, 28.98080], headingDeg: 120, name: { tr: 'Park kedileri, Gülhane', en: 'Park cats, Gülhane' } },
    { at: [40.98630, 29.02750], headingDeg: 200, name: { tr: 'Sahaf kedileri, Kadıköy', en: 'Bookshop cats, Kadıköy' } },
  ],
  setup(b) {
    // Little wooden house, bowls of water and food, as the street has it.
    b.at(0.95, 0, -1.7, (c) => {
      c.mat('wood-painted', '#4f8f8a').box(0.62, 0.36, 0.44, { y: 0.06 });
      c.mat('black').at({ y: 0.08, z: 0.221 }, (d) => d.cylinder(0.001, 0.001).box(0.2, 0.22, 0.004));
      c.mat('wood-painted', '#c4472f').at({ y: 0.42 }, (d) => d.roof('gable', 0.62, 0.44, 0.16, { overhang: 0.06, thickness: 0.02 }));
      c.mat('wood-dark').mirrorX((d) => d.box(0.05, 0.06, 0.4, { x: 0.26 }));
    });
    for (const [x, color] of [[0.35, '#74b8ea'], [0.62, '#d9d4c6']] as const) b.at(x, 0, -1.15, (c) => c.mat('steel').lathe([[0.001, 0.004], [0.09, 0.004], [0.105, 0.05], [0.112, 0.05], [0.1, 0]], { segments: 18 }).mat('plastic', color).cylinder(0.095, 0.004, { y: 0.034, segments: 18 }));
  },
  async play(s) {
    const { keys, rng, place } = s, animals = s.game.services.tryGet('animals'), book = (s.memory.trust ??= {}) as Record<string, number>, colony = Math.abs(Math.round(place.x / 50) * 31 + Math.round(place.z / 50) * 17);
    if (!s.pay(FOOD, 'activity:cats')) return;
    s.pose('pet', { hold: null });
    s.look({ from: [1.15, 0.95, 0.75], to: [0, 0.32, -1.05], fov: 46, cut: true });
    const seats: Vec3[] = [[0, 0, -1.0], [-0.75, 0, -1.6], [0.5, 0, -2.2]], cats = seats.map((at, i) => {
      const name = NAMES[(colony + i * 5) % NAMES.length]!, id = `${colony}-${i}`, animal: Animal | null = animals?.spawn('cat', s.world(at), { seed: colony + i, persistent: true }) ?? null;
      if (animal) s.own(() => animals?.despawn(animal));
      return { name, id, at, animal };
    });
    const [bx, by, bz] = s.world([0, 0, -0.9]);
    animals?.feed([bx, by, bz], 'cat-food');
    s.sound('animal.cat', { position: { x: bx, y: by, z: bz } });
    s.say(rng.pick(SAYS), 5);
    // The least trusting one that is not yet a friend gets the attention.
    const cat = cats.find((c) => (book[c.id] ?? 0) < 100) ?? cats[0]!, trust = new Trust(book[cat.id] ?? 0, () => rng.next()), c = Math.cos(place.yaw), n = Math.sin(place.yaw);
    s.button({ tr: 'Elini uzat', en: 'Reach out' });
    let hearts = 0;
    s.draw((f) => {
      const p = cat.animal?.position, dx = p ? p.x - place.x : 0, dz = p ? p.z - place.z : 0, at = s.project(p ? [dx * c - dz * n, p.y - place.y + 0.42, dx * n + dz * c] : [cat.at[0], 0.42, cat.at[2]]), { g } = f;
      if (at) {
        f.plate(at.x - 62, at.y - 44, 124, 30, trust.wary ? '#ff6a5c' : 'rgb(12 18 25 / .84)', 15);
        f.text(trust.wary ? { tr: 'Ürktü, bekle', en: 'Startled, wait' } : cat.name, at.x, at.y - 29, { size: 15, weight: 750, color: trust.wary ? '#1b0712' : '#f7f1e6' });
        g.fillStyle = '#ec6aa8';
        for (let i = 0; i < hearts; i++) {
          const k = (f.t * 0.5 + i * 0.23) % 1, x = at.x + Math.sin(i * 2.4 + f.t) * 34, y = at.y - 50 - k * 80, r = 9 * (1 - k * 0.5);
          g.globalAlpha = 1 - k;
          g.beginPath();
          g.moveTo(x, y + r);
          g.bezierCurveTo(x - r * 1.8, y - r * 0.3, x - r * 0.8, y - r * 1.5, x, y - r * 0.45);
          g.bezierCurveTo(x + r * 0.8, y - r * 1.5, x + r * 1.8, y - r * 0.3, x, y + r);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      const w = Math.min(360, f.free.w - 20), y = f.free.y + f.free.h - 24;
      f.text({ tr: `${cat.name} sana güveniyor`, en: `${cat.name} trusts you` }, f.w / 2, y - 22, { size: 15 });
      f.gauge(f.w / 2 - w / 2, y, w, 14, trust.value / 100, { color: trust.value > 75 ? '#7bd389' : '#f3d06b' });
    });
    let ears = false;
    const purr = s.sound('animal.cat-purr', { loop: true, volume: 0 });
    for (let t = 0; t < 30 && trust.value < 100 && !trust.scratched; ) {
      const dt = await s.frame();
      t += dt;
      trust.update(dt, keys.down('main'));
      purr?.setVolume(trust.wary ? 0 : (trust.value / 100) * 0.6);
      if (trust.wary && !ears) s.sound('animal.cat', { rate: 1.25, volume: 0.5 });
      ears = trust.wary;
      s.line({ tr: `Mama ${Math.ceil(30 - t)} sn yeter`, en: `Food for ${Math.ceil(30 - t)} s` });
    }
    book[cat.id] = Math.round(trust.value);
    s.button(null);
    if (trust.scratched) {
      book[cat.id] = Math.round(trust.value * 0.7);
      s.pose('hit');
      s.toast({ tr: `Ah! ${cat.name} tırmaladı`, en: `Ouch! ${cat.name} scratched you` });
      s.sound('animal.cat', { rate: 0.7 });
    } else if (trust.value >= 100) {
      hearts = 5;
      s.toast({ tr: `${cat.name} artık dostun!`, en: `${cat.name} is your friend now!` });
      s.sound('activity.chime');
      if (cat.animal) s.game.events.emit('animal:petted', { animal: cat.animal });
      s.game.services.get('player').heal(15);
      const friends = Object.values(book).filter((v) => v >= 100).length;
      s.record(friends);
      s.game.events.emit('activity:feat', { id: 'cats', feat: 'friends', value: friends });
    } else s.toast({ tr: `${cat.name}: %${Math.round(trust.value)} güven. Yarın yine gel.`, en: `${cat.name}: ${Math.round(trust.value)}% trust. Come again tomorrow.` });
    await s.wait(3.2);
  },
} satisfies ActivityDef;
