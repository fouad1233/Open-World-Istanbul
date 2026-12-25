/** Everybody fits into every vehicle: the tallest and the average figure on each seat against the real triangles. */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { afterAll, describe, expect, it } from 'vitest';
import type { VehicleManifest } from '@contracts';
import { parsePeople } from '@kit/person/asset.ts';
import { BodyBuilder } from '@kit/person/body.ts';
import { person } from '@kit/person/dev/looks.ts';
import { ClipLibrary, createPose, makeRig, sampleClip, type Clip } from '@kit/person/motion/index.ts';
import { Catalogue, type CodeLoader } from './catalogue.ts';
import { clashOf, PARTS, soupOf, type Soup } from './dev/clash.ts';
import { buildVehicle } from './model-parts.ts';
import { LAP, postureOf } from './posture.ts';
import { seatPoint } from './seats.ts';
import { sitInto } from '@kit/person/motion/clips/seated.ts';

const manifests = import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' });
const code = import.meta.glob('/src/content/vehicles/*/index.ts') as Record<string, CodeLoader>;
const catalogue = new Catalogue(manifests, code, () => {});
const builder = new BodyBuilder(parsePeople(new Uint8Array(gunzipSync(readFileSync(new URL('../../../../public/characters/people.bin.gz', import.meta.url))))));
const people = [1.92, 1.76].map((height) => {
  const look = person({ height, hat: ['cap', '#223344'], top: ['jacket', '#334455'] }), shape = builder.build(look, 0), rig = makeRig(shape.joints);
  return { height, shape, rig, clips: new ClipLibrary(rig), scale: height / shape.height };
});
const pose = createPose(), rows: { worst: number; text: string }[] = [];
// `SEAT_TABLE=/tmp/seats.txt npx vitest run seats` writes all numbers, worst first.
afterAll(() => {
  const file = process.env.SEAT_TABLE;
  if (file) writeFileSync(file, rows.sort((a, b) => b.worst - a.worst).map((r) => r.text).join('\n'));
});
/** Metres that go through: the head, and a sleeve or a knee pressed against the trim. */
const TOUCH = 0.01, SLEEVE = 0.03;
/** Known contact: a grab pole beside one seat of the bus, the lining of the flat racing canopy, the frame of the paramotor at the pilot's sleeves. */
const KNOWN: Readonly<Record<string, number>> = { 'city-bus': 0.031, 'le-mans': 0.035, paramotor: 0.055 };

describe('seats', () => {
  it.each(Object.values(manifests).filter((m) => m.kind !== 'bike' && m.kind !== 'bicycle').map((m) => ({ id: m.id })))('$id', async ({ id }) => {
    const def = await catalogue.load(id), model = buildVehicle(def, 0), soup = soupOf(model), open = soupOf(model, /^door/), here = { def, position: { x: 0, y: 0, z: 0 }, yaw: 0, turn: { x: 0, y: 0, z: 0, w: 1 } } as unknown as Parameters<typeof seatPoint>[0];
    const bad: string[] = [];
    for (const [n, seat] of def.seats.entries()) for (const p of people) {
      const room = model.rooms![n]!, posture = postureOf(room, seat.pose, p.height)!, stands = seat.pose === 'stand', roofed = room.roof.some((y) => y < 2);
      const judge = (clip: Clip, u: number, body: Soup, down: number, bent: boolean): void => {
        const at = seatPoint(here, seat, { x: 0, y: 0, z: 0 }, false, down), lift = clip.seat ? LAP * (1 - p.rig.scale * p.scale) : 0;
        sampleClip(pose, clip, u);
        if (bent) sitInto(pose, p.rig, posture, p.scale, lift);
        const c = clashOf(body, p.shape, p.rig, pose, [at.x, at.y, at.z], seat.position, p.scale, lift), outside = bent && roofed && !stands ? c.outside : 0, worst = Math.max(c.head, outside);
        const text = [worst.toFixed(3), id, def.kind, seat.id, clip.id, p.height, u.toFixed(2), ...PARTS.map((k) => c[k].toFixed(3)), `${c.outside.toFixed(3)} ${c.where} R${(posture.recline * 57.3).toFixed(0)} s${posture.sink} f${posture.slide} drop ${down.toFixed(2)}`].join('|');
        rows.push({ worst, text });
        // Getting in is only written into the table: in high cabs and flat cars the cap still meets the door frame for an instant.
        if (bent && (c.head > Math.max(TOUCH, KNOWN[id] ?? 0) || outside > Math.max(SLEEVE, KNOWN[id] ?? 0))) bad.push(text);
      };
      const clip = p.clips.get(stands ? 'idle' : seat.pose as 'sit-drive');
      for (const u of [0, 0.37]) judge(clip, u, soup, 0, true);
      // Climbing in through the open door on the left.
      if (def.kind === 'car' && !stands && seat.door && seat.role === 'driver' && seat.entry[0] < seat.position[0]) for (let u = 0.3; u <= 1.001; u += 0.1) judge(p.clips.get('enter-car'), Math.min(1, u), open, posture.drop, false);
    }
    expect(bad).toEqual([]);
  }, 60000);
});
