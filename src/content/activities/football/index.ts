import type { CharacterHandle, LocalText, ModelBuilderApi } from '@contracts';
import type { ActivityDef, ActivitySession } from '@contracts/ext/activities.ts';
import { clamp } from '@core';
import { aimError, KeepUp, saves } from './ball.ts';

const GOAL = -11, KIDS: readonly LocalText[] = [
  { tr: 'Abi top bizim, camı kıran öder!', en: 'It’s our ball, and whoever breaks a window pays!' },
  { tr: 'Üç korner bir penaltı, unutma!', en: 'Three corners make a penalty, don’t forget!' },
  { tr: 'Annem çağırmadan bitirelim.', en: 'Let’s finish before mum calls us in.' },
];
const GOALS: readonly LocalText[] = [{ tr: 'Gooool!', en: 'Goooal!' }, { tr: 'Doksana taktın!', en: 'Top corner!' }, { tr: 'Kaleci bakakaldı!', en: 'The keeper just stood there!' }];

export function drawBall(b: ModelBuilderApi): void {
  b.mat('plastic', '#f4f2ec').sphere(0.11, { segments: 18 });
  b.mat('plastic', '#22262b');
  for (const [rx, ry] of [[0, 0], [1.2, 0.4], [1.2, 1.7], [1.2, 2.9], [1.2, 4.2], [1.2, 5.4], [2, 1], [2, 2.3], [2, 3.5], [2, 4.8], [2, 6], [3.14, 0]] as const) b.at({ y: 0.11, ry }, (c) => c.at({ rx }, (d) => d.cylinder(0.034, 0.003, { y: 0.109, segments: 5 })));
}

/** Two steel posts, a bar and a net the neighbourhood has knotted itself. */
function drawGoal(b: ModelBuilderApi): void {
  b.mat('metal-painted', '#e9e6dd').tube([[-2.6, 0, 0], [-2.6, 2.1, 0], [2.6, 2.1, 0], [2.6, 0, 0]], 0.045, { elbow: 0.08 });
  b.mat('metal-painted', '#a8a69e').mirrorX((c) => c.tube([[2.6, 2.1, 0], [2.6, 1.9, 0.7], [2.6, 0, 1.3]], 0.025));
  b.mat('fabric', '#dcdad2');
  for (let i = 0; i <= 20; i++) b.tube([[-2.6 + i * 0.26, 2.08, 0], [-2.6 + i * 0.26, 1.9, 0.7], [-2.6 + i * 0.26, 0.02, 1.3]], 0.006, { segments: 3 });
  for (let i = 0; i <= 9; i++) {
    const k = i / 9;
    b.tube([[-2.6, 1.9 * (1 - k), 0.7 + 0.6 * k], [2.6, 1.9 * (1 - k), 0.7 + 0.6 * k]], 0.006, { segments: 3 });
  }
}

async function penalties(s: ActivitySession): Promise<number> {
  const { keys, rng } = s, ball = s.model('ball', drawBall, [0.15, 0, -0.6]), chars = s.game.services.tryGet('characters');
  s.model('goal', drawGoal, [0, 0, GOAL - 0.1], Math.PI);
  let keeper: CharacterHandle | null = null;
  if (chars) {
    keeper = chars.create(chars.randomLook('child', rng.int(1, 999)), { detail: 'hero' });
    s.own(() => keeper?.dispose());
  }
  const stand = (x: number, y = 0): void => {
    if (!keeper) return;
    const [wx, wy, wz] = s.world([x, y, GOAL]);
    Object.assign(keeper.position, { x: wx, y: wy, z: wz });
    keeper.yaw = s.place.yaw + Math.PI;
  };
  stand(0);
  keeper?.play('idle');
  s.pose('idle', { at: [-0.5, 0, 0.7], hold: null });
  s.look({ from: [1.5, 1.9, 4.2], to: [0, 1, GOAL], fov: 44, cut: true });
  const aim = { x: 0, y: 1 };
  let power = 0, goals = 0, flight = false;
  const marks: boolean[] = [];
  s.draw((f) => {
    const p = s.project([aim.x, aim.y, GOAL]);
    for (let i = 0; i < 5; i++) {
      f.g.fillStyle = marks[i] === undefined ? 'rgb(12 18 25 / .6)' : marks[i] ? '#7bd389' : '#ff6a5c';
      f.g.beginPath();
      f.g.arc(f.w / 2 + (i - 2) * 30, f.free.y + 14, 10, 0, 7);
      f.g.fill();
    }
    if (!p || flight) return;
    const r = 15 + aimError(power) * 60;
    f.g.strokeStyle = power > 0.85 ? '#ff6a5c' : '#f3d06b';
    f.g.lineWidth = 3;
    f.g.beginPath();
    f.g.arc(p.x, p.y, r, 0, 7);
    f.g.moveTo(p.x - r - 7, p.y);
    f.g.lineTo(p.x + r + 7, p.y);
    f.g.moveTo(p.x, p.y - r - 7);
    f.g.lineTo(p.x, p.y + r + 7);
    f.g.stroke();
    f.gauge(f.w / 2 - 120, f.free.y + f.free.h - 22, 240, 13, power, { good: [0.5, 0.85], needle: true });
  });
  for (let shot = 0; shot < 5; shot++) {
    ball.move(0.15, 0, -0.6);
    stand(0);
    keeper?.play('idle');
    power = 0;
    flight = false;
    s.button({ tr: 'Basılı tut, bırak: vur', en: 'Hold and release to shoot' });
    for (let held = false; ;) {
      const dt = await s.frame();
      aim.x = clamp(aim.x + keys.x * dt * 3.4 + keys.look.x * 3, -3, 3);
      aim.y = clamp(aim.y + keys.y * dt * 2.4 + keys.look.y * 3, 0.15, 2.5);
      if (keys.down('main')) {
        held = true;
        power = Math.min(1, power + dt * 0.85);
        // The boy on the line cannot stand still.
        stand(Math.sin(s.game.time.elapsed * 3) * 0.35);
      } else if (held) break;
    }
    s.button(null);
    s.pose('kick', { at: [-0.1, 0, 0.1] });
    await s.wait(0.22);
    flight = true;
    s.sound('activity.ball', { rate: 0.8 + power * 0.4 });
    const wide = aimError(power), hit = { x: aim.x + rng.range(-1, 1) * wide, y: clamp(aim.y + rng.range(-0.7, 1) * wide, 0.12, 4) }, time = 0.95 - power * 0.45;
    const dive = rng.chance(0.62) ? Math.sign(hit.x) * Math.min(2, Math.abs(hit.x) + rng.range(-0.7, 0.4)) : rng.range(-2, 2), on = Math.abs(hit.x) < 2.55 && hit.y < 2.05, saved = on && saves(dive, hit, power);
    keeper?.play('jump', { once: true, speed: 0.8 });
    for (let t = 0; t < 1; t += (await s.frame()) / time) {
      const end = saved ? 1 : 1.04;
      ball.move(0.15 + (hit.x - 0.15) * t, 0.05 + (hit.y - 0.11) * t + Math.sin(Math.PI * t) * 0.5 * (1 - power * 0.6), -0.6 + (GOAL * end + 0.6) * t);
      ball.turn(-t * 26, t * 5, 0);
      stand(dive * Math.min(1, t * 1.2), Math.sin(Math.PI * Math.min(1, t)) * 0.35);
    }
    const goal = on && !saved;
    marks.push(goal);
    if (goal) {
      goals++;
      s.sound('activity.swish');
      s.sound('activity.whistle', { volume: 0.5 });
      s.toast(rng.pick(GOALS));
    } else {
      s.sound('activity.ball', { rate: 1.2 });
      s.toast(saved ? { tr: 'Kaleci aldı!', en: 'Saved!' } : { tr: 'Auta! Koş getir…', en: 'Wide! Go and fetch it…' });
    }
    for (let t = 0; t < 1.4; t += await s.frame()) if (goal) ball.move(hit.x, Math.max(0, hit.y - 0.11 - 5 * t * t), GOAL - 0.7 - Math.min(0.4, t));
  }
  return goals;
}

async function keepyUppy(s: ActivitySession): Promise<number> {
  const { keys, rng } = s, game = new KeepUp(() => rng.next()), ball = s.model('ball', drawBall, [0, 1, -0.45]);
  s.look({ from: [1.4, 1.3, -4.4], to: [0, 1.15, 0], fov: 46, cut: true });
  s.pose('idle', { hold: null });
  s.button({ tr: 'Dokun', en: 'Touch' });
  s.draw((f) => {
    f.text(String(game.count), f.w / 2, f.free.y + 48, { size: 72, weight: 800 });
    const at = s.project([game.x, 0.15, -0.45]), now = s.project([game.x, game.y, -0.45]);
    if (!at || !now) return;
    const near = clamp((game.y - 0.3) / 1.6, 0, 1), falls = game.v < 0;
    f.g.lineWidth = 4;
    f.g.strokeStyle = falls && game.good ? '#7bd389' : 'rgb(247 241 230 / .7)';
    f.g.beginPath();
    f.g.ellipse(at.x, at.y, 26 + near * 70, (26 + near * 70) * 0.4, 0, 0, 7);
    f.g.stroke();
  });
  s.line({ tr: 'Halka ayağına kapanınca dokun, topun altında kal', en: 'Touch the ball when the ring closes, stay under it' });
  let kick = 0;
  while (!game.down) {
    const dt = await s.frame();
    // Seen from the front: right on the picture is left for the feet.
    if (game.update(dt, -keys.x, keys.hit('main'))) {
      s.sound('activity.ball', { rate: rng.range(0.95, 1.2), volume: 0.7 });
      s.pose('kick');
      kick = 0.35;
    } else if (kick > 0 && (kick -= dt) <= 0) s.pose('idle');
    ball.move(game.x, game.y - 0.11, -0.45);
    ball.turn(game.y * 3, 0, game.count);
  }
  s.sound('activity.ball', { rate: 0.7 });
  return game.count;
}

export default {
  id: 'football',
  title: { tr: 'Mahalle maçı', en: 'Street football' },
  prompt: { tr: 'Çocuklarla top oyna', en: 'Play ball with the kids' },
  hint: { tr: 'Penaltı: nişan al, basılı tut, yeşilde bırak. Sektirme: halka kapanınca dokun.', en: 'Penalty: aim, hold, let go in the green. Keepy-uppy: touch when the ring closes.' },
  mode: 'stage',
  places: [
    { at: [41.03905, 28.98720], headingDeg: 20, name: { tr: 'Top oynayan çocuklar, Gezi', en: 'Kids with a ball, Gezi Park' } },
    { at: [41.00452, 28.97462], headingDeg: 212, name: { tr: 'Top oynayan çocuklar, Sultanahmet', en: 'Kids with a ball, Sultanahmet' } },
    { at: [40.98030, 29.02640], headingDeg: 150, name: { tr: 'Top oynayan çocuklar, Moda', en: 'Kids with a ball, Moda' } },
  ],
  host: { archetype: 'child', at: [1.7, 0, -1.6], yaw: 2.4 },
  async play(s) {
    s.pose('idle');
    s.look({ from: [-2.2, 1.9, 2.6], to: [0.9, 1, -1.6], fov: 46, cut: true });
    s.say(s.rng.pick(KIDS));
    s.person('child', [2.7, 0, -2.4], 2, 'clap');
    for (;;) {
      const what = await s.ask({ speaker: { tr: 'Mahallenin çocukları', en: 'The kids of the street' }, text: { tr: 'Abi, abla, oynar mısın?', en: 'Hey, do you want to play?' }, options: [{ text: { tr: 'Penaltı atalım', en: 'Let’s shoot penalties' } }, { text: { tr: 'Top sektirelim', en: 'Let’s keep it up' } }, { text: { tr: 'Belim ağrıyor', en: 'My back hurts' } }] });
      if (what < 0 || what > 1) return;
      const n = await (what === 0 ? penalties(s) : keepyUppy(s)), key = what ? 'juggle' : 'goals', best = Number(s.memory[key] ?? 0), isNew = n > best;
      s.draw(null);
      s.button(null);
      s.memory[key] = Math.max(best, n);
      s.game.events.emit('activity:feat', { id: 'football', feat: key, value: n });
      await s.wait(0.6);
      const text = what ? { tr: `${n} sektirdin${isNew ? ', rekor!' : `. Rekorun ${best}.`}`, en: `${n} touches${isNew ? ', a record!' : `. Your best is ${best}.`}` } : { tr: `Beşte ${n}. ${n > 3 ? 'Transfer teklifi gelir!' : 'Çocuklar gülüyor.'}`, en: `${n} out of five. ${n > 3 ? 'The scouts will call!' : 'The kids are giggling.'}` };
      if (!(await s.again(text, isNew))) return;
    }
  },
} satisfies ActivityDef;
