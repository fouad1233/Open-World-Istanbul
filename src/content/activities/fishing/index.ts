import type { GameContext, LocalText } from '@contracts';
import type { ActivityDef, ActivityFrame, ActivitySession } from '@contracts/ext/activities.ts';
import '@contracts/ext/environment.ts';
import '@contracts/ext/inventory.ts';
import { clamp, yawToDirection } from '@core';
import { Fight } from './fight.ts';
import { draw, FISH, value, waterAt, type Bait, type Catch } from './fish.ts';
import { paintCatch, paintFish } from './paint.ts';

const BAITS: ReadonlyArray<{ id: Bait; price: number; text: LocalText }> = [
  { id: 'feathers', price: 40, text: { tr: 'Çapari, istavrit sürüsüne (40 ₺)', en: 'Feather rig, for mackerel shoals (₺40)' } },
  { id: 'mussel', price: 30, text: { tr: 'Midye içi, dip balığına (30 ₺)', en: 'Mussel, for fish at the bottom (₺30)' } },
  { id: 'shrimp', price: 60, text: { tr: 'Karides, seçicilere (60 ₺)', en: 'Shrimp, for the picky ones (₺60)' } },
  { id: 'bread', price: 10, text: { tr: 'Ekmek hamuru, kefale (10 ₺)', en: 'Bread dough, for mullet (₺10)' } },
  { id: 'lure', price: 90, text: { tr: 'Zoka, lüfere palamuda (90 ₺)', en: 'Metal lure, for bluefish and bonito (₺90)' } },
];
const WAITING: readonly LocalText[] = [
  { tr: 'Balık sabır işi. Çay var mı çay?', en: 'Fishing is patience. Is there any tea?' },
  { tr: 'Az önce tam burada kol gibi palamut çıktı.', en: 'Somebody pulled a bonito as thick as an arm right here.' },
  { tr: 'Martıya kaptırma, kovayı kapalı tut.', en: 'Mind the gulls, keep the bucket covered.' },
  { tr: 'Oltaya bak, denize değil. Deniz dalgın eder.', en: 'Watch the rod, not the sea. The sea makes you dream.' },
];

type Book = Record<string, { n: number; cm: number }>;

function overWater(ctx: GameContext): boolean {
  const world = ctx.services.tryGet('world'), player = ctx.services.tryGet('player'), yaw = ctx.services.tryGet('camera')?.yaw ?? player?.yaw ?? 0;
  if (!world || !player) return false;
  const d = yawToDirection(yaw), { x, y, z } = player.position;
  // Never from a height nobody has line for.
  return y < 25 && [4, 7].some((m) => world.isWater(x + d.x * m, z + d.z * m));
}

/** Where the line meets the water, in local metres. */
const float = (s: ActivitySession, out: number): [number, number, number] => [0.4, -s.place.y, -4 - out];

function paintLine(f: ActivityFrame, s: ActivitySession, out: number, bend: number, dip: number): void {
  const tip = s.project([0.25, 3.1 - bend * 0.8, -2.2 - bend * 0.2]), at = s.project(float(s, out)), { g } = f;
  if (!tip || !at) return;
  g.strokeStyle = 'rgb(250 250 250 / .7)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(tip.x, tip.y);
  g.quadraticCurveTo((tip.x + at.x) / 2, (tip.y + at.y) / 2 + (1 - bend) * 40, at.x, at.y + dip * 10);
  g.stroke();
  for (let i = 0; i < 2; i++) {
    const r = ((f.t * 0.7 + i * 0.5) % 1) * (16 + dip * 26);
    g.strokeStyle = `rgb(255 255 255 / ${0.5 * (1 - r / (16 + dip * 26))})`;
    g.beginPath();
    g.ellipse(at.x, at.y + 4, r, r * 0.35, 0, 0, 7);
    g.stroke();
  }
  g.fillStyle = '#f7f1e6';
  g.beginPath();
  g.arc(at.x, at.y + dip * 10, 6, 0, 7);
  g.fill();
  g.fillStyle = '#d8322f';
  g.beginPath();
  g.arc(at.x, at.y + dip * 10, 6, Math.PI, 0);
  g.fill();
}

/** Throw, wait, strike, fight. Null = nothing caught. */
async function cast(s: ActivitySession, bait: Bait): Promise<Catch | null> {
  const { services } = s.game, env = services.tryGet('environment'), [lat, lon] = services.tryGet('world')?.toLatLon(s.place.x, s.place.z) ?? [41.02, 28.98];
  const { keys, rng } = s;
  s.pose('fish', { hold: 'fishing-rod' });
  s.button({ tr: 'Basılı tut, bırak: at', en: 'Hold and release to cast' });
  let power = 0, up = true;
  s.draw((f) => f.gauge(f.w / 2 - 130, f.free.y + f.free.h - 26, 260, 14, power, { color: '#74b8ea', good: [0.62, 0.86] }));
  while (!keys.down('main')) await s.frame();
  while (keys.down('main')) {
    power += (up ? 1 : -1) * (await s.frame()) * 0.95;
    if (power >= 1 || power <= 0) up = power <= 0;
    power = clamp(power, 0, 1);
  }
  s.button(null);
  s.sound('body.cloth');
  const out = 3 + power * 9, sweet = power >= 0.62 && power <= 0.86;
  s.sound('water.splash');
  let dip = 0;
  s.draw((f) => paintLine(f, s, out, 0.1, dip));
  s.line({ tr: 'Şamandırayı izle', en: 'Watch the float' });
  s.button({ tr: 'Asıl', en: 'Strike' });
  if (rng.chance(0.4)) s.say(rng.pick(WAITING));
  // Nibbles first; whoever pulls at them pulls an empty hook.
  const nibbles = rng.int(0, 3);
  let wait = rng.range(1.5, sweet ? 4 : 8);
  for (let i = 0; i <= nibbles; i++) {
    for (; wait > 0; wait -= await s.frame()) {
      dip = Math.max(0, dip - 0.06);
      if (!keys.hit('main')) continue;
      s.toast({ tr: 'Erken davrandın', en: 'Too early' });
      return null;
    }
    if (i < nibbles) dip = 0.45, s.sound('water.drip');
    wait = rng.range(0.7, 2);
  }
  const found = draw(rng, { month: env?.date?.month ?? 10, water: waterAt(lat, lon), bait, night: env?.night ?? 0 });
  s.sound('water.splash');
  s.toast({ tr: 'Vurdu!', en: 'A bite!' });
  let struck = false;
  for (let t = 1; t > 0 && !struck; t -= await s.frame()) {
    dip = 1.6;
    struck = keys.hit('main');
  }
  if (!struck || !found) {
    s.toast({ tr: 'Yemi alıp gitti', en: 'It took the bait and left' });
    return null;
  }

  const fight = new Fight(found.fish.pull, out + 6, () => rng.next()), size = clamp(found.cm / 60, 0.2, 1);
  s.button({ tr: 'Basılı tut: sar', en: 'Hold to reel in' });
  s.line({ tr: 'Balık kaçarken bırak, dinlenirken sar', en: 'Let go while it runs, reel while it rests' });
  let click = 0;
  s.draw((f) => {
    const at = float(s, clamp(fight.line - 6, -2, 14)), p = s.project([at[0] + Math.sin(f.t * 2.4) * (fight.running ? 1.4 : 0.5), at[1], at[2]]);
    paintLine(f, s, clamp(fight.line - 6, -2, 14), clamp(fight.tension, 0, 1), fight.running ? 1 : 0.5);
    if (p) {
      f.g.globalAlpha = 0.5;
      paintFish(f.g, found.fish, p.x, p.y + 20, 50 + 90 * size, Math.sin(f.t * 14));
      f.g.globalAlpha = 1;
    }
    const w = Math.min(420, f.free.w - 20), x = f.w / 2 - w / 2, y = f.free.y + f.free.h - 60;
    f.text({ tr: fight.running ? 'Kaçıyor, bırak!' : 'Dinleniyor, sar!', en: fight.running ? 'It runs, let go!' : 'It rests, reel!' }, f.w / 2, y - 24, { size: 19, weight: 750, color: fight.running ? '#ff6a5c' : '#7bd389' });
    f.gauge(x, y, w, 16, fight.tension, { color: fight.tension > 0.78 ? '#ff6a5c' : '#f3d06b', needle: true, good: [0.2, 0.75] });
    f.gauge(x, y + 34, w, 8, fight.progress, { color: '#74b8ea' });
  });
  while (fight.state === 'on') {
    const dt = await s.frame(), reeling = keys.down('main');
    fight.update(dt, reeling);
    if (reeling && (click -= dt) < 0) {
      click = 0.07;
      s.sound('activity.reel', { rate: 0.8 + fight.tension * 0.6 });
    }
  }
  if (fight.state === 'landed') return found;
  s.toast(fight.state === 'snapped' ? { tr: 'Misina koptu!', en: 'The line broke!' } : { tr: 'İğneden kurtuldu', en: 'It slipped the hook' });
  return null;
}

async function decide(s: ActivitySession, c: Catch): Promise<void> {
  const { fish, cm } = c, price = value(c), book = (s.memory.book ??= {}) as Book, old = book[fish.id], isRecord = cm > (old?.cm ?? 0), small = cm < fish.keep, bag = s.game.services.tryGet('inventory');
  book[fish.id] = { n: (old?.n ?? 0) + 1, cm: Math.max(cm, old?.cm ?? 0) };
  s.sound('body.splash', { volume: 0.5 });
  if (isRecord) s.sound('activity.ding');
  s.game.events.emit('activity:feat', { id: 'fishing', feat: 'fish-caught', value: cm });
  let k = 0;
  s.button(null);
  s.line({ tr: `Rekor defteri: ${Object.keys(book).length} / ${FISH.length} tür`, en: `Record book: ${Object.keys(book).length} of ${FISH.length} species` });
  s.draw((f) => paintCatch(f, c, price, !!old && isRecord, (k = Math.min(1, k + f.dt * 4))));
  await s.wait(1.6);
  const answer = await s.ask({
    text: small ? { tr: `${cm.toFixed(1)} cm. Daha yavru bu; ${fish.keep} cm altı denize döner.`, en: `${cm.toFixed(1)} cm. Just a baby; under ${fish.keep} cm it goes back.` } : { tr: 'Balık senin. Ne yapalım?', en: 'The fish is yours. What now?' },
    options: [
      { text: { tr: `Balıkçıya sat (${price} ₺)`, en: `Sell it to the fishmonger (₺${price})` }, disabled: small },
      { text: { tr: 'Mangala at, burada ye', en: 'Grill it and eat it here' }, disabled: small },
      { text: { tr: 'Çantaya koy', en: 'Put it into the bag' }, disabled: small || !bag?.items.has('fish-raw') },
      { text: { tr: 'Denize sal', en: 'Let it go' } },
    ],
  });
  s.draw(null);
  if (answer === 0) s.earn(price, 'sell:fish');
  else if (answer === 1) {
    const { player } = { player: s.game.services.get('player') };
    s.pose('stand-eat', { hold: 'fish-sandwich' });
    s.sound('home.fry', { loop: true, volume: 0.6 })?.stop(3);
    s.toast({ tr: 'Afiyet olsun', en: 'Enjoy your meal' });
    await s.wait(3);
    player.hunger = clamp(player.hunger - 0.1 - c.grams / 1500, 0, 1);
    player.heal(10 + c.grams / 25);
  } else if (answer === 2) bag?.add('fish-raw');
  else {
    s.sound('water.splash');
    s.memory.freed = Number(s.memory.freed ?? 0) + 1;
    s.say(small ? { tr: 'Büyü de gel, koçum.', en: 'Grow up and come back, little one.' } : { tr: 'Helal olsun, deniz unutmaz.', en: 'Good on you. The sea does not forget.' });
  }
}

export default {
  id: 'fishing',
  title: { tr: 'Balık tutmak', en: 'Fishing' },
  prompt: { tr: 'Oltanı at', en: 'Cast your line' },
  hint: { tr: 'At, şamandıra batınca asıl. Balık kaçarken bırak, dinlenirken sar; misina gerilirse kopar.', en: 'Cast, strike when the float goes down. Let go while the fish runs, reel while it rests; a tight line breaks.' },
  mode: 'stage',
  spot: 'fishing',
  tool: { item: 'fishing-rod', where: overWater },
  places: [
    { at: [41.01985, 28.97348], headingDeg: 119, exact: true, name: { tr: 'Olta yeri, Galata Köprüsü', en: 'Fishing place, Galata Bridge' } },
    { at: [41.04736, 29.02545], headingDeg: 130, name: { tr: 'Olta yeri, Ortaköy', en: 'Fishing place, Ortaköy' } },
    { at: [41.01905, 29.00812], headingDeg: 285, name: { tr: 'Olta yeri, Salacak', en: 'Fishing place, Salacak' } },
  ],
  setup(b) {
    // Bucket and tackle box of somebody who is fetching tea.
    b.at(0.75, 0, 0.1, (c) => {
      c.mat('plastic', '#3c6fae').lathe([[0.001, 0.01], [0.12, 0.01], [0.155, 0.3], [0.165, 0.3], [0.165, 0.315], [0.14, 0.31], [0.115, 0.03]], { segments: 18 });
      c.mat('metal-painted', '#b9bdc0').at({ y: 0.31, rx: 0.9 }, (h) => h.torus(0.155, 0.004, { segments: 18 }));
    });
    b.at({ x: 1.15, z: 0.15, ry: 0.4 }, (c) => c.mat('plastic', '#c4472f').box(0.36, 0.16, 0.2, { bevel: 0.015 }).mat('plastic', '#2a2f35').box(0.12, 0.03, 0.03, { y: 0.17 }));
  },
  async play(s) {
    s.look({ from: [1.5, 2.3, 2.7], to: [0.3, 1.1, -4], fov: 58, cut: true });
    s.pose('fish', { hold: 'fishing-rod' });
    let bait: Bait | null = null, left = 0;
    for (;;) {
      if (left <= 0) {
        const answer: number = await s.ask({ text: { tr: 'İğneye ne takalım? Bir yem beş atış gider.', en: 'What goes on the hook? One bait lasts five casts.' }, options: BAITS.map(({ text }) => ({ text })) });
        if (answer < 0) return;
        if (!s.pay(BAITS[answer]!.price, 'activity:fishing')) return;
        bait = BAITS[answer]!.id;
        left = 5;
      }
      left--;
      const caught = await cast(s, bait!);
      if (caught) await decide(s, caught);
      else await s.wait(1.2);
      s.draw(null);
    }
  },
} satisfies ActivityDef;
