/** The table of movements when more is asked of it than it holds. */
import { describe, expect, it } from 'vitest';
import type { JobService, Logger } from '@contracts';
import type { BodyClass } from './body-class.ts';
import { ROW } from './format.ts';
import { Motions, relatives } from './motions.ts';
import { Tables } from './tables.ts';

const FRAMES = 31;

function stage(): { motions: Motions; tables: Tables; body: BodyClass; warnings: string[]; ask(id: string): Promise<ReturnType<Motions['rows']>> } {
  const warnings: string[] = [], tables = new Tables({ vertices: 1, pieces: 1, rows: 1 }), body = { key: 'male-adult' } as BodyClass;
  const jobs = { run: async () => ({ packed: { rows: new Uint16Array((FRAMES + 1) * ROW), frames: FRAMES, seconds: 2, loop: true, speed: 0, cycles: 1, seat: 0, next: null }, clip: null }) } as unknown as JobService;
  const motions = new Motions(tables, jobs, { warn: (m: string) => warnings.push(m), error: (m: string) => warnings.push(m) } as unknown as Logger);
  return { motions, tables, body, warnings, async ask(id) {
    motions.rows(body, id);
    await new Promise((r) => setTimeout(r));
    return motions.rows(body, id);
  } };
}

describe('movements', () => {
  it('knows what is similar', () => {
    expect(relatives('walk.elder+talk.insist')).toEqual(['walk+talk.insist', 'walk.elder+talk', 'walk+talk', 'walk.elder', 'walk']);
    expect(relatives('phone.text')).toEqual(['phone']);
    expect(relatives('sit')).toEqual([]);
  });

  it('forgets what nobody shows any more, not what somebody does', async () => {
    const { motions, tables, body, warnings, ask } = stage();
    for (const id of ['walk', 'idle', 'sit', 'talk']) expect((await ask(id))?.id).toBe(id);
    expect(tables.used.rows).toBe(128);
    motions.now = 10;
    for (const id of ['walk', 'sit', 'talk']) motions.rows(body, id)!.used = 10;
    expect((await ask('selfie'))?.id).toBe('selfie');
    expect(tables.used.rows).toBe(128);
    expect(motions.forgotten).toBe(1);
    expect(motions.rows(body, 'walk')?.id).toBe('walk');
    expect(motions.rows(body, 'idle')).toBeNull();
    expect(warnings).toEqual([]);
  });

  it('gives the nearest relative when everything is in use, and asks again later', async () => {
    const { motions, body, warnings, ask } = stage();
    const first = [];
    for (const id of ['walk', 'idle', 'sit', 'phone']) first.push((await ask(id))!);
    expect((await ask('phone.text'))?.id).toBe('phone');
    expect((await ask('walk+talk'))?.id).toBe('walk');
    expect(warnings).toHaveLength(1);
    motions.now = 9;
    for (const c of first.slice(1)) c.used = 9;
    expect((await ask('phone.text'))?.id).toBe('phone.text');
    expect(motions.rows(body, 'sit')?.id).toBe('sit');
  });
});
