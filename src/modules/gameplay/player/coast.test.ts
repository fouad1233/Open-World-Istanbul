/** Whoever falls into the sea gets out again, all along the built coast of the real map. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Vehicle } from '@contracts';
import { DT } from './body/testing.ts';
import { Coast, hasMap, type Edge } from './coast.ts';

const AREAS: Record<string, readonly [number, number]> = {
  Karakoy: [41.02215, 28.97665], 'Karakoy pier': [41.02143, 28.97673], Galataport: [41.0247, 28.9808], Eminonu: [41.01837, 28.9712], 'Eminonu ferries': [41.018153, 28.972837], Sirkeci: [41.016821, 28.976553],
  Kadikoy: [40.992, 29.0218], Haydarpasa: [40.996185, 29.017987], Besiktas: [41.040037, 29.005565], Dolmabahce: [41.037995, 28.998657], 'Dolmabahce east': [41.039047, 29.002276], Kabatas: [41.0335, 28.9925],
  Uskudar: [41.026833, 29.013854], Salacak: [41.016494, 29.010087], Moda: [40.9788, 29.024], 'Moda pier': [40.97899, 29.025104], 'Moda shore': [40.97981, 29.0266], Kalamis: [40.976, 29.0375],
  Ortakoy: [41.047369, 29.026396], Arnavutkoy: [41.0675, 29.0435], Bebek: [41.0764, 29.0444], 'Bebek north': [41.078, 29.0447], Baltalimani: [41.095624, 29.053684], 'Rumeli Hisari': [41.0845, 29.056],
  Buyukada: [40.874921, 29.128228], 'Buyukada east': [40.87455, 29.1276], Kinaliada: [40.910585, 29.055665], Balat: [41.03305, 28.94995], Eyup: [41.04737, 28.93812], Fener: [41.03, 28.952], 'Kiz Kulesi': [41.0211, 29.0041],
  Kuzguncuk: [41.0365, 29.03], Beylerbeyi: [41.043, 29.04], Cengelkoy: [41.052, 29.052], Bakirkoy: [40.97, 28.872], Istinye: [41.113, 29.056],
};
/** Seconds to get out from a metre away, and back to the wall and out after a run over the edge. */
const OUT = 4, BACK = 9;

describe.skipIf(!hasMap)('the coast of the real map', () => {
  let coast: Coast, falls = 0;
  beforeAll(async () => {
    coast = await Coast.open();
  }, 120_000);

  const state = (): string => {
    const { mode, grounded, place } = coast.stage.player;
    return `${mode}${grounded ? ', stands' : ''} at ${place.x.toFixed(1)}, ${place.y.toFixed(2)}, ${place.z.toFixed(1)}`;
  };
  const isOut = (): boolean => coast.stage.player.grounded && coast.stage.player.place.y > 0.1;
  const look = (e: Edge, out: boolean): number => (coast.stage.camera.yaw = Math.atan2(e.nx, e.nz) + (out ? Math.PI : 0));

  /** A metre from the edge, forward and now and then the jump button. Null = fine. */
  async function swimsOut(e: Edge): Promise<string | null> {
    const { stage } = coast;
    await stage.at(e.x + e.nx, -1.4, e.z + e.nz, look(e, false));
    stage.press('move-y+');
    let n = 0;
    stage.run(OUT, () => {
      if (++n % 40 === 1) stage.press('jump');
      else if (n % 40 === 20) stage.release('jump');
      return isOut();
    });
    const at = state(), done = isOut();
    stage.release();
    stage.run(1.5);
    return !done ? `still in the water after ${OUT} s: ${at}` : isOut() ? null : `slipped back: ${state()}`;
  }

  /** Runs over the edge, turns round and only holds the key. Null = fine, or the way is barred. */
  async function fallsIn(e: Edge): Promise<string | null> {
    const { stage } = coast, x = e.x - e.nx * 2.5, z = e.z - e.nz * 2.5, ground = coast.top(x, z);
    if (ground < 0.3 || ground > 4.4) return null;
    await stage.at(x, ground + 0.05, z, look(e, true));
    stage.press('move-y+');
    stage.run(2.5, () => stage.player.mode === 'swim');
    if (stage.player.mode !== 'swim') return stage.release(), null;
    falls++;
    stage.run(2);
    look(e, false);
    let seconds = 0;
    stage.run(BACK, () => ((seconds += DT), isOut()));
    const done = isOut();
    stage.release();
    return done ? null : `fell in and is still there after ${seconds.toFixed(0)} s: ${state()}`;
  }

  let boat: Vehicle | null = null;
  /** A boat that lies half a metre from the edge. */
  async function leavesBoat(e: Edge): Promise<string | null> {
    const { stage } = coast, x = e.x + e.nx * 1.5, z = e.z + e.nz * 1.5;
    boat ??= stage.vehicle([x, -0.4, z], { kind: 'boat' });
    const yaw = Math.atan2(e.nx, e.nz) + Math.PI / 2;
    Object.assign(boat.position, { x, y: -0.4, z });
    Object.assign(boat, { yaw });
    boat.body.setTranslation({ x, y: -0.4, z }, true);
    boat.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
    stage.run(DT);
    if (!stage.player.enterVehicle(boat, 'driver')) return 'no seat';
    stage.run(3, () => !!stage.player.vehicle);
    stage.player.exitVehicle();
    stage.run(2);
    const done = isOut(), at = state();
    // Out of the way of the next places.
    boat.body.setTranslation({ x, y: -60, z }, true);
    return done ? null : `not from the boat onto the quay: ${at}`;
  }

  it('gives everybody back who fell in', async () => {
    const stuck: string[] = [];
    let places = 0;
    for (const [name, [lat, lon]] of Object.entries(AREAS)) for (const e of await coast.edges(lat, lon, 2)) {
      places++;
      for (const test of [swimsOut, fallsIn, leavesBoat]) {
        const wrong = await test(e);
        if (wrong) stuck.push(`${name} ${e.x.toFixed(1)}, ${e.z.toFixed(1)}, ${e.height.toFixed(2)} m: ${wrong}`);
      }
    }
    console.log(`${places} places, ${falls} falls, ${stuck.length} stuck`);
    expect(places).toBeGreaterThanOrEqual(50);
    expect(falls).toBeGreaterThanOrEqual(40);
    expect(stuck).toEqual([]);
  }, 240_000);
});
