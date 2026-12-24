import type { LocalText, Point3, Unsubscribe, Vec3, Vehicle } from '@contracts';

export type MarkLook = 'start' | 'goal' | 'check' | 'finish' | 'target' | 'ring';

export interface Mark {
  /** Live. */
  readonly position: Point3;
  radius: number;
  /** `rotation.y` of the arrow inside, or of a ring; null = no arrow. */
  turn: number | null;
  visible: boolean;
  remove(): void;
}

/** Everything the missions show in the picture. Tests run without it. */
export interface StageView {
  mark(at: Point3, look: MarkLook, radius: number): Mark;
  /** Line of the panel at the upper edge. `alarm` colours it. */
  row(label: LocalText, value: () => string, opts?: { big?: boolean; alarm?: () => boolean }): Unsubscribe;
  /** 3, 2, 1. */
  shout(text: LocalText, seconds: number): void;
  /** Translucent copy of a vehicle. */
  ghost(of: Vehicle): { place(position: Vec3, yaw: number): void; remove(): void };
  ramp(foot: Vec3, yaw: number, size: { length: number; height: number; width: number }): Unsubscribe;
}

export const blankView = (): StageView & { readonly count: number } => {
  let count = 0;
  const take = (): Unsubscribe => {
    let gone = false;
    count++;
    return () => {
      if (!gone) count--;
      gone = true;
    };
  };
  return {
    get count() {
      return count;
    },
    mark: (at, _, radius) => ({ position: { x: at.x, y: at.y, z: at.z }, radius, turn: null, visible: true, remove: take() }),
    row: take, shout: () => {}, ghost: () => ({ place: () => {}, remove: take() }), ramp: take,
  };
};
