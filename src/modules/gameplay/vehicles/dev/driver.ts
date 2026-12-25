/**
 * Vehicles with the player at the wheel, for the eye. The figure is cast in its pose and mixed into the model.
 *
 *   npm run -s shot -- model src/modules/gameplay/vehicles/dev/driver.ts --export taxi --views left,front --focus 0,1,0 --zoom 3
 */
import type { ModelBuilderApi, Vec3, VehicleDef } from '@contracts';
import { inflate, parsePeople } from '@kit/person/asset.ts';
import { BodyBuilder } from '@kit/person/body.ts';
import { person } from '@kit/person/dev/looks.ts';
import { sitInto } from '@kit/person/motion/clips/seated.ts';
import { ClipLibrary, createPose, makeRig, sampleClip, solveSkeleton } from '@kit/person/motion/index.ts';
import { qRotate } from '@kit/person/motion/quat.ts';
import { SLOTS } from '@kit/person/slots.ts';
import { buildVehicle } from '../model-parts.ts';
import { LAP, postureOf } from '../posture.ts';

const code = import.meta.glob<{ default: VehicleDef }>('/src/content/vehicles/*/index.ts');
const asset = parsePeople(await inflate(new Uint8Array(await (await fetch('/characters/people.bin.gz')).arrayBuffer())));
const look = person({ height: 1.86, hat: ['cap', '#8c2f2a'], top: ['jacket', '#c9b458'] }), shape = new BodyBuilder(asset).build(look, 0), rig = makeRig(shape.joints), clips = new ClipLibrary(rig), scale = look.height / shape.height;
const TINTS: Record<string, Parameters<ModelBuilderApi['mat']>> = { skin: ['plaster', '#d9a582'], hair: ['fabric', '#241812'], top: ['fabric', '#c9b458'], bottom: ['fabric', '#35465f'], shoes: ['leather', '#3a3a3d'], hat: ['fabric', '#8c2f2a'] };

/** The skinned body on the seat, in the frame of the vehicle. */
function figure(b: ModelBuilderApi, def: VehicleDef, index: number, room: NonNullable<ReturnType<typeof buildVehicle>['rooms']>[number]): void {
  const seat = def.seats[index]!, stands = seat.pose === 'stand', clip = clips.get(stands ? 'idle' : seat.pose as 'sit-drive'), pose = createPose(), lift = stands ? 0 : LAP * (1 - rig.scale * scale);
  sampleClip(pose, clip, 0);
  sitInto(pose, rig, postureOf(room, seat.pose, look.height)!, scale, lift);
  const P = new Float64Array(78), W = new Float64Array(104), v = new Float64Array(3), g = shape.geometry, M = shape.inverseBind;
  solveSkeleton(pose, rig, P, W);
  const at = g.getAttribute('position').array, joint = g.getAttribute('skinIndex').array, weight = g.getAttribute('skinWeight').array, tone = g.getAttribute('color').array, ix = g.index!.array, out: number[] = [];
  for (let i = 0; i < at.length / 3; i++) {
    const p = [0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const w = weight[i * 4 + k]! / 255, bone = joint[i * 4 + k]!, m = bone * 16, r = [0, 1, 2].map((a) => M[m + a]! * at[i * 3]! + M[m + 4 + a]! * at[i * 3 + 1]! + M[m + 8 + a]! * at[i * 3 + 2]! + M[m + 12 + a]!);
      qRotate(v, 0, W, bone * 4, r[0]!, r[1]!, r[2]!);
      for (let a = 0; a < 3; a++) p[a] = p[a]! + w * (v[a]! + P[bone * 3 + a]!);
    }
    out.push(p[0]! * scale + seat.position[0], p[1]! * scale + lift + seat.position[1] - (stands ? 0 : LAP), p[2]! * scale + seat.position[2]);
  }
  const lists = new Map<string, number[]>();
  for (let i = 0; i < ix.length; i += 3) {
    const slot = SLOTS[tone[ix[i]! * 4 + 3]!] ?? 'skin', key = slot in TINTS ? slot : 'skin';
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key)!.push(ix[i]!, ix[i + 1]!, ix[i + 2]!);
  }
  for (const [key, list] of lists) b.mat(...TINTS[key]!).ao(1).mesh(out, list);
}

/** One vehicle with the driver's seat over the origin; `all` = every seat taken. */
async function crewed(id: string, all = false): Promise<(b: ModelBuilderApi) => void> {
  const { default: def } = await code[`/src/content/vehicles/${id}/index.ts`]!(), rooms = buildVehicle(def, 0).rooms!, [x, , z] = def.seats[0]!.position;
  return (b) => void b.at({ x: -x, z: -z }, (c) => {
    // Nodes would leave the frame of the figure.
    const flat = Object.assign(c, { node: (_: string, pivot: Vec3, fn: (b: ModelBuilderApi) => void) => c.at(pivot[0], pivot[1], pivot[2], fn), anchor: () => c });
    def.build(flat, { lod: 0, seed: 1 });
    def.seats.forEach((s, n) => (all || s.role === 'driver') && figure(c, def, n, rooms[n]!));
  });
}

export const supercar = await crewed('supercar-falcon');
export const race = await crewed('gt3-racer');
export const hatch = await crewed('clia-hatch');
export const taxi = await crewed('taxi');
export const van = await crewed('transit-van');
export const bus = await crewed('city-bus');
export const helicopter = await crewed('police-helicopter');
export const plane = await crewed('trainer-plane');
export const tractor = await crewed('tractor');
export const speedboat = await crewed('speedboat');
/** Everybody on board. */
export const full = await crewed('toga-t10', true);
export default full;
