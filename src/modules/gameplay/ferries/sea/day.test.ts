import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { RouteFile } from './course.ts';
import { Harbour } from './harbour.ts';
import { clearance } from './traffic.ts';
import file from '../data/routes.json' with { type: 'json' };

/** Coarse map of the whole city, 8 m: true over the sea. */
let sea: (x: number, z: number) => boolean;
beforeAll(async () => {
  const { openFar } = await import('@kit/world/index.ts');
  const b = readFileSync('public/worlds/istanbul/far.owc'), far = await openFar(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), ids = (JSON.parse(readFileSync('worlds/ground.json', 'utf8')) as Array<{ id: string }>).map((g) => g.id), g = far.ground;
  sea = (x, z) => { const c = Math.floor((x - g.x) / g.cell), r = Math.floor((z - g.z) / g.cell); return c < 0 || r < 0 || c >= g.width || ids[g.data[r * g.width + c]!] === 'sea'; };
});

/** Seconds; 86400 is a whole day (two minutes of computing). */
const DAY = 6 * 3600;

describe('a day at sea', () => {
  it('keeps every hull in the water, apart from the others, and every berth exact', () => {
    const h = new Harbour(file as unknown as RouteFile), calls = new Map<string, number[]>(), was = h.sailors.map((s) => s.voyage.wait > 0);
    let least = Infinity, pair = '', dry = 0, points = 0, off = 0, hardest = 0, stuck = 0;
    const slow = h.sailors.map(() => 0), v0 = h.sailors.map((s) => s.voyage.v), where = new Map<string, number>();
    for (let t = 0; t < DAY; t++) {
      h.step(1);
      for (const [i, s] of h.sailors.entries()) {
        const v = s.voyage;
        hardest = Math.max(hardest, v0[i]! - v.v);
        v0[i] = v.v;
        slow[i] = v.wait > 0 || v.v > 0.05 ? 0 : slow[i]! + 1;
        stuck = Math.max(stuck, slow[i]!);
        if (v.wait > 0 && !was[i] && s.line) {
          const b = s.line.berthOf(v.leg);
          off = Math.max(off, Math.hypot(v.at.x - b.x, v.at.z - b.z));
          const key = `${s.line.id}/${v.leg}`;
          (calls.get(key) ?? calls.set(key, []).get(key)!).push(t);
        }
        was[i] = v.wait > 0;
      }
      if (t % 5) continue;
      for (let i = 0; i < h.sailors.length; i++) for (let j = i + 1; j < h.sailors.length; j++) {
        const a = h.sailors[i]!, b = h.sailors[j]!;
        if (Math.abs(a.at.x - b.at.x) + Math.abs(a.at.z - b.at.z) > 500) continue;
        const d = clearance(a, b);
        if (d < least) [least, pair] = [d, `${a.voyage.name} ${b.voyage.name} at ${a.at.x.toFixed(0)}, ${a.at.z.toFixed(0)}`];
        if (d < 1) where.set(`${a.voyage.name.split('/')[0]} ${b.voyage.name.split('/')[0]} ${Math.round(a.at.x / 300) * 300},${Math.round(a.at.z / 300) * 300}`, (where.get(`${a.voyage.name.split('/')[0]} ${b.voyage.name.split('/')[0]} ${Math.round(a.at.x / 300) * 300},${Math.round(a.at.z / 300) * 300}`) ?? 0) + 5);
      }
      if (t % 20 || t > 14_400) continue;
      for (const s of h.sailors) {
        const { x, z, yaw } = s.at, sin = Math.sin(yaw), cos = Math.cos(yaw);
        for (const k of [-0.42, 0, 0.42]) {
          points++;
          if (!sea(x + sin * k * s.length, z + cos * k * s.length)) {
            dry++;
            const key = `dry ${s.voyage.name.split('/')[0]} ${Math.round(x / 100) * 100},${Math.round(z / 100) * 100}`;
            where.set(key, (where.get(key) ?? 0) + 1);
          }
        }
      }
    }
    const report = h.lines.map((l) => {
      const gaps = [...calls].filter(([k]) => k.startsWith(`${l.id}/`)).flatMap(([, c]) => c.slice(1).map((x, i) => x - c[i]!)), late = Math.max(...l.ships.map((s) => s.late));
      return `${l.id}: ${l.ships.length} ships, round ${(l.round / 60).toFixed(0)} min, a ship every ${(gaps.reduce((a, b) => a + b, 0) / gaps.length / 60).toFixed(1)} min (longest ${(Math.max(...gaps) / 60).toFixed(1)}), ${late.toFixed(0)} s late at the end`;
    });
    process.stderr.write(`${report.join('\n')}\n${h.sailors.length} ships, closest ${least.toFixed(1)} m (${pair}), berth missed by ${off.toFixed(2)} m, on land ${((100 * dry) / points).toFixed(2)} %, longest stop at sea ${stuck} s, hardest brake ${hardest.toFixed(2)}\n${[...where].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => `   ${k}: ${n}`).join('\n')}\n`);
    expect(off).toBeLessThan(0.5);
    // Overlap of the boxes round two hulls, in ship seconds of the whole day; bows and sterns are much narrower than their box.
    expect([...where].filter(([k]) => !k.startsWith('dry')).reduce((a, [, n]) => a + n, 0)).toBeLessThan(90);
    expect(least).toBeGreaterThan(-15);
    expect(dry / points).toBeLessThan(0.002);
    expect(stuck).toBeLessThan(900);
    for (const l of h.lines) expect(calls.size).toBeGreaterThan(l.data.berths.length);
  }, 240_000);
});
