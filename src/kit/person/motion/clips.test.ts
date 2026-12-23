/** Every clip against the numbers a body has to keep: ground, joints, loops, targets. */
import { describe, expect, it } from 'vitest';
import type { AnimationId } from '../../../contracts/characters.ts';
import { bakeClip, clipFor, CLIPS, makeRig, REFERENCE_JOINTS, REFERENCE_RIG, VARIANTS, type ClipId } from './index.ts';
import { closure, fastest, footSlide, limitsOf, lowest, targetMiss } from './measure.ts';

const ids = Object.keys(CLIPS) as ClipId[];
/** These live off the ground, below the seat or beside a car. */
const NO_FLOOR = new Set<ClipId>(['sit-ground.edge', 'jump', 'fall', 'enter-car', 'exit-car']);
/** Fists, jumps and sprints: joints turn up to 2000 degrees a second. */
const HASTY = new Set<ClipId>(['jump', 'punch', 'punch.jab', 'punch.hook', 'kick', 'swing', 'hit', 'sprint', 'flee', 'get-up']);
/** A child of 1.2 m: big head, short legs. */
const CHILD = makeRig(Object.fromEntries(Object.entries(REFERENCE_JOINTS).map(([name, [x, y, z]]) => {
  const leg = /thigh|shin|foot|toes/.test(name);
  return [name, [x * 0.72, leg ? y * 0.64 : 0.64 * 0.935 + (y - 0.935) * 0.76, z * 0.68]];
})) as unknown as typeof REFERENCE_JOINTS);

describe('clips', () => {
  it.each(ids)('%s', (id) => {
    const def = CLIPS[id], clip = bakeClip(id, def, REFERENCE_RIG);
    if (def.loop) expect(closure(def, REFERENCE_RIG), 'loop closure in degrees').toBeLessThan(0.5);
    if (def.speed) expect(footSlide(clip, REFERENCE_RIG), 'foot slide in metres').toBeLessThan(0.01);
    expect(limitsOf(clip, 0.8), 'joints out of range').toBe('');
    expect(targetMiss(def, REFERENCE_RIG).cm, 'hand or foot off its target').toBeLessThan(1.5);
    if (!NO_FLOOR.has(id)) expect(lowest(clip, REFERENCE_RIG).cm, 'depth below the ground').toBeGreaterThan(-0.5);
    expect(fastest(clip), 'fastest joint, degrees per frame').toBeLessThan(HASTY.has(id) ? 34 : 18);
    if (def.next) expect(ids).toContain(def.next);
    for (const s of clip.steps) expect(s.at).toBeGreaterThanOrEqual(0);
  });

  it('covers every animation of the game', () => {
    for (const [animation, list] of Object.entries(VARIANTS)) {
      expect(list.length).toBeGreaterThan(0);
      for (const id of list) expect(ids).toContain(id);
      expect(list).toContain(clipFor(animation as AnimationId, 0.999));
    }
  });

  it('keeps the feet of a child on the ground too', () => {
    for (const id of ['walk', 'run', 'sprint'] as const) {
      const clip = bakeClip(id, CLIPS[id], CHILD);
      expect(footSlide(clip, CHILD), id).toBeLessThan(0.01);
      expect(limitsOf(clip), id).toBe('');
      expect(clip.speed).toBeCloseTo(CLIPS[id].speed! * CHILD.scale, 5);
    }
  });

  it('knows when feet come down', () => {
    const { steps } = bakeClip('walk', CLIPS.walk, REFERENCE_RIG);
    expect(steps.map((s) => s.foot)).toEqual(['l', 'r']);
    expect(steps[0]!.at).toBeCloseTo(0, 1);
    expect(steps[1]!.at).toBeCloseTo(0.5, 1);
  });

  it('ends where the next clip begins', () => {
    const last = bakeClip('knockdown', CLIPS.knockdown, REFERENCE_RIG), first = bakeClip('get-up', CLIPS['get-up'], REFERENCE_RIG);
    const end = last.data.subarray(last.data.length - 107);
    for (let i = 0; i < 107; i++) expect(end[i]).toBeCloseTo(first.data[i]!, 3);
  });
});
