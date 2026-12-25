import type { ModelAnchor, Vec3 } from '@contracts';
import type { SpotKind, WorldSpot } from '@contracts/ext/spots.ts';

/** First word of an anchor name -> kind of spot: `sit.3` is a seat, `lean.1` a place at the railing. Other anchors stay private. */
const KINDS: Readonly<Record<string, Pick<WorldSpot, 'kind' | 'pose'>>> = {
  sit: { kind: 'seat', pose: 'sit' }, seat: { kind: 'seat', pose: 'sit' }, lean: { kind: 'lean' }, fishing: { kind: 'fishing' }, queue: { kind: 'queue' },
  photo: { kind: 'photo' }, stage: { kind: 'stage' }, counter: { kind: 'counter' }, table: { kind: 'table' }, bin: { kind: 'bin' }, atm: { kind: 'atm' },
};

export function spotsOf(anchors: readonly ModelAnchor[], landmark: string, toWorld: (p: Vec3) => Vec3, yaw: number): WorldSpot[] {
  return anchors.flatMap((a) => {
    const kind = KINDS[a.name.split('.')[0]!];
    return kind ? [{ ...kind, position: toWorld(a.position), yaw: yaw + a.yaw, tags: ['landmark', landmark] satisfies readonly (SpotKind | string)[] }] : [];
  });
}

/** Seats that nobody drew: the steps of wide stairs, see `floor/seats.ts`. */
export function stepsOf(seats: Float32Array, landmark: string): WorldSpot[] {
  return Array.from({ length: seats.length / 4 }, (_, i) => ({ kind: 'seat', pose: 'sit', position: [seats[i * 4]!, seats[i * 4 + 1]!, seats[i * 4 + 2]!], yaw: seats[i * 4 + 3]!, tags: ['landmark', landmark, 'steps'] }));
}
