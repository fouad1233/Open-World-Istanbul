import type { GameContext, InteriorDef, InteriorRoom, LocalText, ModelBuilderApi, Vec3 } from '@contracts';
import '@contracts/ext/interiors.ts';
import '@contracts/ext/environment.ts';
import { mosqueShoeShelf } from '../props/furniture/worship.ts';
import { pose } from '../rooms/index.ts';
import type { Palette } from './interior-paint.ts';
import { Skin, type LampSpot } from './interior-skin.ts';
import type { HallLight } from './interior-show.ts';
import { woodenDoor } from './portal.ts';

// Painting needs a page and the renderer; the worker that builds the furniture has neither. Loaded with the game, long before a door opens.
let show: typeof import('./interior-show.ts').showHall | null = null;
if (typeof document !== 'undefined' && typeof OffscreenCanvas !== 'undefined') void import('./interior-show.ts').then((m) => { show = m.showHall; });

const PI = Math.PI;

/** Hoop of small oil lamps on long chains. `y` = height of the lamps, `top` = where the chain is fixed. */
export interface Hoop { x: number; z: number; y: number; r: number; top: number; /** Real light for people and furniture. */ light?: boolean }

export interface MosqueSpec {
  id: string; name: LocalText;
  headingDeg: number;
  walls: { x: number; z0: number; z1: number; h: number };
  door: { w: number; h: number };
  /** Everything painted; also says what is solid. */
  paint(k: Skin): void;
  palette: Palette;
  light: Omit<HallLight, 'floor'>;
  hoops: readonly Hoop[];
  /** Pulpit, tribunes, railings: things people come close to. */
  furnish(b: ModelBuilderApi): void;
  /** Turn of the rows against the axis of the hall: old churches do not look to Mecca. */
  skew?: number;
  /** First row of those who pray. */
  rowZ: number;
  visitors: NonNullable<InteriorDef['npcs']>;
  facts: ReadonlyArray<{ id: string; at: Vec3; radius: number; prompt: LocalText; lines: readonly LocalText[] }>;
}

/** Radius and height of every hoop of one hanger. */
const rings = (h: Hoop): ReadonlyArray<readonly [number, number]> => h.r > 3 ? [[h.r, 0], [h.r * 0.72, 0.16], [h.r * 0.44, 0.32]] : [[h.r, 0], [h.r * 0.55, 0.18]];

/** Places of all little lamps. */
function flames(list: readonly Hoop[]): Vec3[] {
  return list.flatMap((h) => rings(h).flatMap(([r, dy]) => { const n = Math.round((r * 2 * PI) / 0.55); return Array.from({ length: n }, (_, i): Vec3 => [h.x + r * Math.sin((i / n) * 2 * PI), h.y + dy, h.z + r * Math.cos((i / n) * 2 * PI)]); }));
}

function hoops(b: ModelBuilderApi, list: readonly Hoop[]): void {
  b.mat('iron-black', '#3a3228');
  for (const h of list) {
    for (const [r, dy] of rings(h)) b.at(h.x, h.y + dy + 0.13, h.z, (c) => {
      c.tube(Array.from({ length: 32 }, (_, i): Vec3 => [r * Math.sin((i / 32) * 2 * PI), 0, r * Math.cos((i / 32) * 2 * PI)]), 0.02, { segments: 4, closed: true });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; c.tube([[r * Math.sin(a), 0, r * Math.cos(a)], [0, 2.2 + h.r * 0.5 - dy, 0]], 0.009, { segments: 3 }); }
    });
    b.tube([[h.x, h.y + 2.3 + h.r * 0.5, h.z], [h.x, h.top, h.z]], 0.014, { segments: 3 });
    if (h.light) b.light([h.x, h.y + 0.1, h.z], { color: '#ffcf8c', intensity: 9 + h.r * 3, range: 11 + h.r * 2, when: 'always' });
  }
}

function shell(b: ModelBuilderApi, s: MosqueSpec): void {
  const { x, z0, z1, h } = s.walls, d = z1 - z0, mid = (z0 + z1) / 2, k = new Skin();
  s.paint(k);
  b.collideBox(x * 2 + 2, 1, d + 2, { y: -1, z: mid });
  for (const e of [-1, 1]) b.collideBox(1, h, d + 2, { x: e * (x + 0.5), z: mid });
  b.collideBox(x * 2, h, 1, { z: z0 - 0.5 }).collideBox(x * 2, h, 1, { z: z1 + 0.5 });
  for (const o of k.solids) if (o.r) b.at(o.x, 0, o.z, (c) => c.collideCylinder(o.r!, o.h)); else b.at({ x: o.x, z: o.z, ry: o.ry ?? 0 }, (c) => c.collideBox(o.w!, o.h, o.d!));
}

/** Socks instead of shoes while inside; the pair waits on the shelf. */
function shoesOff(ctx: GameContext, room: InteriorRoom): void {
  const person = ctx.services.tryGet('player')?.character;
  if (!person?.look) return;
  const { look } = person;
  person.setLook({ ...look, shoes: { color: '#d9d2c4' } });
  room.own(() => person.setLook({ ...person.look, shoes: look.shoes }));
  ctx.events.emit('ui:toast', { text: { tr: 'Ayakkabılarını kapıdaki rafa bıraktın', en: 'You left your shoes on the shelf by the door' } });
}

/** A great mosque as a room of the `interiors` module: painted hall, lamps, shoe shelves, people in the rows. */
export function mosque(s: MosqueSpec): InteriorDef {
  const { x, z0, z1, h } = s.walls, skew = s.skew ?? 0, spawnZ = z0 + 2.6, look: HallLight = { ...s.light, floor: { x: x - 0.2, z0, z1 } };
  // Rows are filled from the middle; people keep their distance from the visitors.
  const place = (i: number, row: number): Vec3 => { const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.86 + 0.3, r = s.rowZ - row * 1.3; return [a * Math.cos(skew), 0.02, r + a * Math.sin(skew)]; };
  const people = ['elder-man', 'local-man', 'elder-man', 'local-man', 'local-man', 'elder-man', 'local-man'];
  return {
    id: s.id, name: s.name, ground: 'carpet', size: { x: x * 2 + 1.2, y: h, z: z1 - z0 + 1.2 },
    spawn: { position: [0, 0.03, spawnZ], yaw: PI },
    view: { scene: 'none', height: 0, headingDeg: s.headingDeg },
    blip: 'landmark',
    build(b) {
      shell(b, s);
      hoops(b, s.hoops);
      // The way out of the `interiors` module; its own small door stays hidden behind the great one.
      b.anchor('fixture.door', [0, 0, z0 - 0.15], PI);
      b.at({ z: z0 + 0.12, ry: PI }, (c) => woodenDoor(c, s.door.w, s.door.h));
      // Marble frame with a cornice.
      b.at({ z: z0 + 0.14 }, (c) => {
        const { w, h: top } = s.door, side = w * 0.11 + 0.14;
        c.mat('marble', '#d9d0bd');
        for (const e of [-1, 1]) c.box(side, top + 0.1, 0.34, { x: e * (w / 2 + side / 2), bevel: 0.03 }).box(side * 0.5, top + 0.1, 0.42, { x: e * (w / 2 + side / 2), bevel: 0.03 });
        c.box(w + side * 2, side * 1.3, 0.36, { y: top, bevel: 0.03 }).box(w + side * 2.6, 0.16, 0.56, { y: top + side * 1.3, bevel: 0.04 }).box(w + side * 3, 0.12, 0.7, { y: top + side * 1.3 + 0.16, bevel: 0.03 });
      });
      // Heavy leather curtain that keeps the warmth in, tied back at one side.
      for (const e of [-1, 1]) b.at({ x: e * (s.door.w / 2 - 0.05), z: z0 + 0.5 }, (c) => c.mat('leather', '#2f4a3c').box(0.7, s.door.h * 0.94, 0.09, { taper: [0.8, 1], round: 0.03 }).mat('brass').box(0.74, 0.05, 0.12, { y: 1.3 }));
      for (const e of [-1, 1]) b.at({ x: e * (s.door.w / 2 + 2.6), z: z0 + 0.4, ry: PI }, (c) => mosqueShoeShelf(c, { w: 2.2, seed: 3 + e }));
      // The pair of the player.
      b.at({ x: s.door.w / 2 + 2.05, y: 1.5, z: z0 + 0.42, ry: PI }, (c) => { for (const e of [-1, 1]) c.mat('leather', '#3b2a20').box(0.09, 0.055, 0.27, { x: e * 0.06, bevel: 0.02 }).box(0.085, 0.05, 0.13, { x: e * 0.06, y: 0.05, z: 0.06, taper: 0.8, bevel: 0.015 }); });
      s.furnish(b);
    },
    npcs: [
      ...Array.from({ length: 9 }, (_, i) => ({ archetype: people[i % people.length]!, position: place(i < 6 ? i : (i - 6) * 2 + 1, i < 6 ? 0 : 1), yaw: PI - skew, activity: 'pray' })),
      ...s.visitors,
    ],
    interactables: (ctx, room) => {
      const turn = new Map<string, number>();
      let busy = false;
      return [
        {
          id: 'pray', position: { x: 2.6, y: 0.6, z: s.rowZ - 2.6 }, radius: 1.6, prompt: { tr: 'Saf tut', en: 'Join the row' }, enabled: () => !busy,
          use: async () => {
            busy = true;
            try { await pose(ctx, room, s.id, { position: [2.6, 0.03, s.rowZ - 2.6], yaw: PI - skew, animation: 'pray' }, 26); } finally { busy = false; }
          },
        },
        ...s.facts.map((f) => ({
          id: f.id, position: { x: f.at[0], y: f.at[1], z: f.at[2] }, radius: f.radius, prompt: f.prompt,
          use: () => { const i = turn.get(f.id) ?? 0; turn.set(f.id, i + 1); ctx.events.emit('ui:subtitle', { text: f.lines[i % f.lines.length]!, seconds: 7 }); },
        })),
      ];
    },
    live: (ctx, room) => {
      shoesOff(ctx, room);
      if (!show) return;
      const k = new Skin(), lamps: LampSpot[] = s.hoops.map((o) => ({ at: [o.x, o.y + 0.4, o.z], power: 4 + o.r * 5.5 }));
      s.paint(k);
      const fires = flames(s.hoops);
      for (const f of fires) k.flame(f, 0.055);
      return show(ctx, room, k.finish(lamps), k.openings, fires, s.palette, look);
    },
  };
}
