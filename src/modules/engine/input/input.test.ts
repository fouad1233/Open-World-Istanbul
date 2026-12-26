import { describe, expect, it, vi } from 'vitest';
import type { GameSettings } from '@contracts';
import { DEFAULT_SETTINGS } from '@core';
import { DEFAULT_BINDINGS, parseKey } from './bindings.ts';
import { stick } from './gamepad.ts';
import { InputSystem } from './input-system.ts';
import { KeyNames, plainLetter } from './labels.ts';

function setup() {
  const values: GameSettings = { ...DEFAULT_SETTINGS };
  const settings = { get: (k: keyof GameSettings) => values[k], set: (k: keyof GameSettings, v: unknown) => void Object.assign(values, { [k]: v }) };
  const input = new InputSystem({ settings, log: () => ({}) } as never);
  const frame = (pads: unknown[] = []): void => input.poll(1 / 60, pads as Gamepad[]);
  return { input, frame, values };
}

function pad(buttons: Record<number, number> = {}, axes = [0, 0, 0, 0]): unknown {
  return { connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ value: buttons[i] ?? 0, pressed: (buttons[i] ?? 0) > 0.5 })) };
}

describe('actions', () => {
  it('are pressed for one frame, down while held, released once', () => {
    const { input, frame } = setup();
    input.keyDown('Space');
    frame();
    expect([input.pressed('jump'), input.down('jump')]).toEqual([true, true]);
    frame();
    expect([input.pressed('jump'), input.down('jump')]).toEqual([false, true]);
    input.keyUp('Space');
    frame();
    expect([input.down('jump'), input.released('jump')]).toEqual([false, true]);
    frame();
    expect(input.released('jump')).toBe(false);
  });

  it('notice a tap that was shorter than a frame', () => {
    const { input, frame } = setup();
    input.keyDown('KeyE');
    input.keyUp('KeyE');
    frame();
    expect(input.pressed('interact')).toBe(true);
    frame();
    expect(input.down('interact')).toBe(false);
  });

  it('are the same whatever device sends them', () => {
    const { input, frame } = setup();
    frame([pad({ 0: 1 })]);
    expect(input.pressed('jump')).toBe(true);
    expect(input.device).toBe('gamepad');
    frame([pad()]);
    input.inject('touch', { actions: { jump: true } });
    frame();
    expect(input.pressed('jump')).toBe(true);
    expect(input.device).toBe('touch');
    input.inject('touch', null);
    frame();
    expect(input.down('jump')).toBe(false);
  });
});

describe('contexts', () => {
  it('give one key different meanings; the last one pushed wins', () => {
    const { input, frame } = setup();
    const car = input.push('car'), menu = input.push('menu');
    input.keyDown('Space');
    car();
    expect(input.context).toBe('menu');
    menu();
    frame();
    expect(input.context).toBe('foot');
    expect([input.down('jump'), input.down('handbrake')]).toEqual([true, false]);
    input.push('car');
    expect([input.down('jump'), input.down('handbrake')]).toEqual([false, true]);
  });

  it('do not turn the key that opened a menu into the key that closes it', () => {
    const { input, frame } = setup();
    input.keyDown('Escape');
    frame();
    expect(input.pressed('pause')).toBe(true);
    input.push('menu');
    expect(input.pressed('cancel')).toBe(false);
    frame();
    expect(input.pressed('cancel')).toBe(false);
    input.keyUp('Escape');
    frame();
    input.keyDown('Escape');
    frame();
    expect(input.pressed('cancel')).toBe(true);
  });

  it('stop the legs in a menu', () => {
    const { input, frame } = setup();
    input.keyDown('KeyW');
    input.push('menu');
    frame();
    expect(input.axis('move-y')).toBe(0);
  });
});

describe('axes', () => {
  it('add up opposite keys, stroll with the walk key and clamp', () => {
    const { input, frame } = setup();
    input.keyDown('KeyD');
    input.keyDown('ArrowRight');
    frame();
    expect(input.axis('move-x')).toBe(1);
    input.keyDown('KeyA');
    input.keyDown('ArrowLeft');
    frame();
    expect(input.axis('move-x')).toBe(0);
    input.keyUp('KeyA');
    input.keyUp('ArrowLeft');
    input.keyDown('AltLeft');
    frame();
    expect(input.axis('move-x')).toBeGreaterThan(0.2);
    expect(input.axis('move-x')).toBeLessThan(0.5);
  });

  it('cut a round dead zone out of a stick', () => {
    const out = { x: 0, y: 0 };
    expect(stick(0.1, 0.1, out)).toEqual({ x: 0, y: 0 });
    stick(0.7071, 0.7071, out);
    expect(Math.hypot(out.x, out.y)).toBeCloseTo(1);
    const { input, frame, values } = setup();
    frame([pad({}, [0, -1, 0, 0])]);
    expect(input.axis('move-y')).toBeCloseTo(1);
    input.push('plane');
    expect(input.axis('pitch')).toBeCloseTo(-1); // stick forward = nose down
    values.invertFlight = true;
    frame([pad({}, [0, -1, 0, 0])]);
    expect(input.axis('pitch')).toBeCloseTo(1);
  });

  it('turn the view by mouse independent of the frame rate and by injection', () => {
    const { input, values } = setup();
    input.mouseMove(100, -50);
    input.poll(1 / 60, []);
    expect(input.look.x).toBeCloseTo(0.21);
    expect(input.look.y).toBeCloseTo(0.105);
    values.invertY = true;
    input.mouseMove(100, -50);
    input.poll(1 / 10, []);
    expect(input.look.x).toBeCloseTo(0.21);
    expect(input.look.y).toBeCloseTo(-0.105);
    input.poll(1 / 60, []);
    expect(input.look.x).toBe(0);
    input.inject('test', { axes: { 'look-x': 1 } });
    input.poll(0.1, []);
    expect(input.look.x).toBeCloseTo(0.34);
  });
});

it('releases everything when the window loses the focus', () => {
  const { input, frame } = setup();
  input.keyDown('KeyW');
  input.keyDown('ShiftLeft');
  frame();
  input.releaseAll();
  frame();
  expect([input.axis('move-y'), input.down('sprint')]).toEqual([0, false]);
});

describe('key settings', () => {
  it('rebind, keep the change in the settings and go back', () => {
    const { input, frame, values } = setup();
    input.rebind('jump', ['KeyJ']);
    expect(values.keys).toEqual({ jump: ['KeyJ'] });
    input.keyDown('Space');
    frame();
    expect(input.down('jump')).toBe(false);
    input.keyDown('KeyJ');
    frame();
    expect(input.pressed('jump')).toBe(true);
    expect(input.label('jump')).toBe('J');
    input.resetBindings();
    expect(input.bindings().jump).toEqual(['Space', 'PadA']);
  });

  it('capture the next key without passing it on; Escape gives up', async () => {
    const { input, frame } = setup();
    const next = input.capture();
    input.keyDown('KeyK');
    expect(await next).toBe('KeyK');
    const none = input.capture();
    input.keyDown('Escape');
    expect(await none).toBeNull();
    frame();
    expect(input.pressed('pause')).toBe(false);
  });

  it('survive nonsense in the settings', () => {
    const { input, values } = setup();
    values.keys = { jump: 5, dance: ['KeyD'] } as never;
    input.loadBindings();
    expect(input.bindings().jump).toEqual(['Space', 'PadA']);
  });
});

describe('labels', () => {
  it('follow language, device and context', () => {
    const { input, frame, values } = setup();
    expect(input.label('jump')).toBe('Boşluk');
    values.language = 'en';
    expect(input.label('jump')).toBe('Space');
    frame([pad({ 2: 1 })]);
    expect(input.label('jump')).toBe('A');
    input.device = 'touch';
    expect([input.label('jump'), input.label('interact'), input.label('enter-exit')]).toEqual(['Jump', 'Tap', 'Get in']);
    input.push('car');
    expect(input.label('enter-exit')).toBe('Get out');
  });

  it('show the letter of the real keyboard', () => {
    const names = new KeyNames();
    expect(names.name('KeyW', 'tr')).toBe('W');
    names.learn('KeyW', 'z');
    expect(names.name('KeyW', 'tr')).toBe('Z');
    names.learn('KeyI', 'ı');
    names.learn('Quote', 'i');
    expect([names.name('KeyI', 'en'), names.name('Quote', 'en')]).toEqual(['I', 'İ']);
  });
});

it('sends plain letters for cheat codes from any keyboard', () => {
  const heard = vi.fn(), { input } = setup();
  input.onLetter(heard);
  for (const key of ['ş', 'I', 'ı', 'İ', 'q']) input.letter(plainLetter(key, 'KeyX')!);
  expect(heard.mock.calls.flat().join('')).toBe('siiiq');
  expect(plainLetter('ф', 'KeyA')).toBe('a');
  expect([plainLetter('5', 'Digit5'), plainLetter('Shift', 'ShiftLeft'), plainLetter('!', 'KeyA')]).toEqual([null, null, null]);
});

it('no key has two meanings in one context, except on purpose', () => {
  // ArrowUp steers and answers questions at once, R and X reload next to something to use, the stick rolls and steers.
  const allowed = new Set(['up', 'down', 'left', 'right', 'steer', 'collective', 'reload', 'attack', 'zoom-in', 'zoom-out']);
  const seen = new Map<string, string>(), doubles: string[] = [];
  for (const b of DEFAULT_BINDINGS) for (const context of b.in) for (const k of b.keys) {
    if (allowed.has(b.id)) continue;
    const { key, sign } = parseKey(k), slot = `${context} ${key}${key.length === 5 && key.startsWith('Pad') ? sign : ''}`;
    if (seen.has(slot) && seen.get(slot) !== b.id) doubles.push(`${slot}: ${seen.get(slot)} / ${b.id}`);
    seen.set(slot, b.id);
  }
  expect(doubles).toEqual([]);
});
