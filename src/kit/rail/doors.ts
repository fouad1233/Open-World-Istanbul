import type { ColliderShape, ModelBuilderApi, Vec3 } from '@contracts';
import type { Names } from './names.ts';
import type { Paint } from './paint.ts';
import { sheet, type Zone } from './sheet.ts';
import type { RailShell, Side } from './shell.ts';

export interface DoorSpec {
  /** Middle of the opening. */
  z: number;
  w: number;
  leaves?: 1 | 2;
  /** Which side of the car. Default both. */
  side?: Side;
}

export interface DoorStyle {
  y: readonly [number, number];
  /** `plug` lies flush and swings out before it slides, `pocket` slides inside the wall. */
  kind: 'plug' | 'pocket';
  paint: Paint;
  zones?: readonly Zone[];
  /** Window: distance from the edges of a leaf, and its heights. */
  glass: { edge: number; y: readonly [number, number]; round?: number };
  tint?: Paint;
  inner?: Paint;
}

/** One doorway as the game needs it, in the frame of its car. */
export interface RailDoor {
  name: string;
  /** Leaves: node name and how far it moves when the door is wide open. */
  leaves: Array<{ node: string; slide: Vec3 }>;
  side: Side;
  /** Middle of the threshold. */
  at: Vec3;
  w: number;
  /** Blocks the doorway while it is shut. */
  collider: Extract<ColliderShape, { shape: 'box' }>;
}

const doorName = (d: DoorSpec, side: Side, i: number): string => `door.${side > 0 ? 'r' : 'l'}${i + 1}`;

/** All doorways of a car with the movement of their leaves. */
export function doorways(doors: readonly DoorSpec[], style: DoorStyle, half: number, floor: number, lean = 0): RailDoor[] {
  return doors.flatMap((d, i) => ([1, -1] as Side[]).filter((s) => !d.side || d.side === s).map((side): RailDoor => {
    const name = doorName(d, side, i), two = (d.leaves ?? 2) === 2, travel = two ? d.w / 2 : d.w, out = style.kind === 'plug' ? 0.09 * side : 0;
    return {
      name, side, w: d.w, at: [half * side, floor, d.z + floor * lean],
      leaves: two ? [{ node: `${name}.a`, slide: [out, 0, -travel] }, { node: `${name}.b`, slide: [out, 0, travel] }] : [{ node: `${name}.a`, slide: [out, 0, travel] }],
      collider: { shape: 'box', center: [(half - 0.04) * side, (style.y[0] + style.y[1]) / 2, d.z + ((style.y[0] + style.y[1]) / 2) * lean], halfExtents: [0.04, (style.y[1] - style.y[0]) / 2, d.w / 2] },
    };
  }));
}

/** The leaves of all doors as nodes; from LOD 1 on they are painted on the body by the caller. */
export function doorLeaves(b: ModelBuilderApi, names: Names, shell: RailShell, doors: readonly DoorSpec[], style: DoorStyle): void {
  if (!b.detail) return;
  const { y, glass, tint = 'glass#46545c', inner = '#d5d8d9' } = style, inset = style.kind === 'plug' ? 0.002 : 0.03, gap = 0.006, mid = (y[0] + y[1]) / 2;
  doors.forEach((d, i) => ([1, -1] as Side[]).filter((s) => !d.side || d.side === s).forEach((side) => {
    const two = (d.leaves ?? 2) === 2, spans = two ? [[d.z - d.w / 2, d.z], [d.z, d.z + d.w / 2]] : [[d.z - d.w / 2, d.z + d.w / 2]];
    spans.forEach(([a, c], k) => {
      const u = [a! + gap, c! - gap] as const, [px, pz] = [shell.station(mid).x * side, (a! + c!) / 2 + mid * shell.lean];
      b.node(names.node(`${doorName(d, side, i)}.${'ab'[k]}`), [px, mid, pz], (n) => n.at(-px, -mid, -pz, (m) => {
        const hole = { u: [u[0] + glass.edge, u[1] - glass.edge] as const, y: glass.y, round: glass.round ?? 0.05 }, yy = [y[0] + gap, y[1] - gap] as const;
        // A black seam of rubber where the leaves meet.
        const seam = two ? [{ u: k === 0 ? [u[1] - 0.022, u[1]] as const : [u[0], u[0] + 0.022] as const, y, paint: 'rubber' }] : [];
        sheet(m, shell, side, { u, y: yy, paint: style.paint, zones: [...(style.zones ?? []), ...seam], holes: [hole], inset, thick: 0.035, glass: tint, ends: inset + 0.035 });
        sheet(m, shell, side, { u, y: yy, paint: inner, zones: seam, holes: [{ ...hole, glass: null }], inset: inset + 0.035, inside: true });
      }));
    });
  }));
}
