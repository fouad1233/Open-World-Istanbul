import { describe, expect, it } from 'vitest';
import { ARROWS, BUTTONS, place, situation, STEERING, pedal, unitFor, type Situation } from './controls.ts';
import { stick, tilt, Wheel } from './motion.ts';

const ALL = Object.keys(BUTTONS) as Situation[];
const NONE = { left: 0, right: 0, bottom: 0 };

describe('places', () => {
  for (const [w, h] of [[780, 360], [780, 300], [667, 375], [844, 390], [1180, 820], [390, 844]] as const) for (const leftHanded of [false, true]) {
    it(`${w}x${h}${leftHanded ? ', left-handed' : ''}: large enough, on the screen, never two in one place`, () => {
      const u = unitFor(w, h);
      for (const s of ALL) {
        const boxes = [...BUTTONS[s], ...(STEERING[s] === 'wheel' ? ARROWS : [])].map((b) => ({ id: b.id, round: !b.h, ...place(b, u, w, h, leftHanded, NONE) }));
        if (STEERING[s] === 'wheel') boxes.push({ id: 'wheel', round: true, x: leftHanded ? w - u * 3.51 : u * 0.21, y: h - u * 3.51, w: u * 3.3, h: u * 3.3 });
        for (const a of boxes) {
          expect(Math.min(a.w, a.h), `${s}/${a.id}`).toBeGreaterThanOrEqual(w < h ? 50 : 52);
          expect(a.x, `${s}/${a.id}`).toBeGreaterThanOrEqual(0);
          expect(a.x + a.w, `${s}/${a.id}`).toBeLessThanOrEqual(w);
          expect(a.y + a.h, `${s}/${a.id}`).toBeLessThanOrEqual(h);
          for (const b of boxes) {
            if (a === b || (a.id === 'wheel' && b.id.startsWith('steer')) || (b.id === 'wheel' && a.id.startsWith('steer'))) continue;
            const gap = a.round && b.round ? Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) - (a.w + b.w) / 2 : Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
            expect(gap, `${w}x${h} ${s}: ${a.id} and ${b.id}`).toBeGreaterThan(w < h ? 1 : 7.5);
          }
        }
      }
    });
  }
});

it('left stays left in either hand', () => {
  for (const leftHanded of [false, true]) for (const [list, a, b] of [[ARROWS, 'steer-left', 'steer-right'], [BUTTONS.plane, 'yaw-left', 'yaw-right']] as const) {
    const x = (id: string): number => place(list.find((l) => l.id === id)!, 50, 844, 390, leftHanded, NONE).x;
    expect(x(a)).toBeLessThan(x(b));
  }
});

it('the buttons follow what the player does', () => {
  const s = (over: Partial<Parameters<typeof situation>[0]>): Situation | null => situation({ context: 'foot', mode: 'foot', passenger: false, gun: false, falling: false, ...over });
  expect([s({}), s({ gun: true }), s({ mode: 'swim' }), s({ mode: 'parachute' }), s({ falling: true }), s({ context: 'activity' })]).toEqual(['foot', 'armed', 'swim', 'air', 'air', 'seated']);
  expect([s({ context: 'car' }), s({ context: 'helicopter' }), s({ context: 'car', passenger: true })]).toEqual(['car', 'helicopter', 'passenger']);
  expect([s({ context: 'menu' }), s({ context: 'free' }), s({ mode: 'dead' })]).toEqual([null, null, null]);
});

describe('motion', () => {
  it('stick: rests in the middle, full before the rim, y is up', () => {
    expect(stick(3, 3, 60)).toMatchObject({ x: 0, y: 0 });
    expect(stick(0, -58, 60).y).toBeCloseTo(1);
    expect(stick(300, 0, 60).x).toBeCloseTo(1);
    expect(Math.abs(stick(20, 0, 60).x)).toBeLessThan(0.3);
  });
  it('wheel: follows the finger round, stops at the lock, runs back', () => {
    const w = new Wheel();
    w.grab(-0.9, -0.1);
    for (let a = Math.PI; a <= Math.PI * 1.5; a += 0.1) w.drag(0.9 * Math.cos(a), 0.9 * Math.sin(a));
    expect(w.angle).toBeGreaterThan(1.3);
    expect(w.steer).toBeGreaterThan(0.5);
    w.drag(0.9, -0.1);
    expect(w.steer).toBeCloseTo(1);
    w.release();
    for (let i = 0; i < 60; i++) w.update(1 / 60);
    expect(w.steer).toBe(0);
  });
  it('wheel: a thumb that pushes to the right turns right, also at the hub and below it', () => {
    for (const y of [-0.8, 0, 0.3, 0.8]) {
      const w = new Wheel();
      w.grab(-0.3, y);
      for (let x = -0.3; x <= 0.31; x += 0.05) w.drag(x, y);
      expect(w.steer, `at ${y}`).toBeGreaterThan(0.2);
      for (let x = 0.3; x >= -0.31; x -= 0.05) w.drag(x, y);
      expect(Math.abs(w.steer), `back at ${y}`).toBeLessThan(0.05);
    }
  });
  it('pedal: soft at the lower end, full in the upper half', () => {
    expect([pedal(0.02), pedal(0.5), pedal(1)].map((v) => Number(v.toFixed(1)))).toEqual([0.3, 1, 1]);
  });
  it('tilt: right is right in every position of the screen', () => {
    expect(Math.abs(tilt(45, 0, 0))).toBe(0);
    expect(tilt(45, 30, 0)).toBeGreaterThan(0.5);
    // Landscape, top of the phone to the left, half upright: gamma -45, then the right side goes down.
    expect(Math.abs(tilt(0, -45, 90))).toBe(0);
    expect(tilt(20, -45, 90)).toBeGreaterThan(0.3);
    expect(tilt(-20, -45, 90)).toBeLessThan(-0.3);
    expect(tilt(-20, 45, 270)).toBeGreaterThan(0.3);
  });
});
