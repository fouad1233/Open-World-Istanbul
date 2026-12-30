import type { InteriorDef, LocalText, ModelBuilderApi, Vec3 } from '@contracts';
import type { PlanWall, RoomPlan } from '@contracts/ext/interiors.ts';
import { picnicTable } from '@kit/props/street/play.ts';
import { sell } from '@kit/rooms/index.ts';
import { bins, boardChair, cabinet, dispenser, drawingChair, drinksFridge, flight, highTable, lectureDesk, lift, OAK, PI, pinBoard, reception, screen, tableFootball, woodDoor } from './parts.ts';
import { COURT, FRONT, H, JOINT, LIFTS, LOBBY, N, ROOM, S, shell, WALL, WEST } from './shell.ts';

/**
 * Ground floor of the department after a walk filmed in December 2026: porch, hall, northern corridor along the courtyard, lobby at its end and one lecture room.
 * Doors to everything else are closed. Frame and measurements: `shell.ts`.
 */
type B = ModelBuilderApi;
/** Turns for things on a wall: they look away from it. */
const ON = { north: -PI / 2, south: PI / 2, west: 0, east: PI } as const;
const WINDOW = { y: 0.95, w: 1.75, h: 1.75, fit: 'pane', frame: '#e3e6e6' } as const;
const SIDE = [13, 15.5, 18.5, 21], END = [-20.6, -18.1, -14.6];

const wall = (from: PlanWall['from'], to: PlanWall['to'], openings: PlanWall['openings'] = []): PlanWall => ({ from, to, h: H, mat: 'white', tint: WALL, trim: null, openings });
const plan: RoomPlan = {
  floors: [],
  walls: [
    wall([N, FRONT], [N, 10.7]),
    wall([N, 10.7], [LOBBY, 10.7]),
    wall([LOBBY, 10.7], [LOBBY, WEST], [{ x: 1.2, w: 0.96, h: 2.08, fit: 'hole' }]),
    wall([LOBBY, WEST], [-2.6, WEST]),
    wall([-2.6, WEST], [-2.6, 10.7]),
    wall([-2.6, 10.7], [-COURT, 10.7]),
    wall([S, -5.4], [S, FRONT], [{ x: 7.85, w: 1.9, h: 2.1, fit: 'hole' }]),
    wall([COURT, -5.4], [S, -5.4]),
    wall([13.6, -16.6], [10.05, -16.6]),
    wall([13.6, -10.8], [13.6, -16.6]),
    wall([10.05, -10.8], [13.6, -10.8]),
    // Lecture room; its door is the hole in the wall of the lobby.
    wall([LOBBY - 0.25, ROOM.z0], [ROOM.x, ROOM.z0]),
    wall([ROOM.x, ROOM.z0], [ROOM.x, ROOM.z1], SIDE.map((z) => ({ x: z - ROOM.z0, ...WINDOW }))),
    wall([ROOM.x, ROOM.z1], [LOBBY - 0.25, ROOM.z1], END.map((x) => ({ x: x - ROOM.x, ...WINDOW }))),
    wall([LOBBY - 0.25, ROOM.z1], [LOBBY - 0.25, WEST]),
  ],
};

/** `fn` with its back to one of the walls. */
const hang = (b: B, side: keyof typeof ON, along: number, y: number, fn: (b: B) => void, face?: number): void => {
  const at = { north: [face ?? N, along], south: [face ?? S, along], west: [along, face ?? WEST], east: [along, face ?? 0] }[side];
  b.at({ x: at[0]!, y, z: at[1]!, ry: ON[side] }, fn);
};
const frameOfDoor = (b: B, w: number, h: number): void => {
  b.mat('wood-light', OAK);
  for (const s of [-1, 1]) b.box(0.08, h + 0.08, 0.32, { x: s * (w / 2 + 0.04), z: 0.11 });
  b.box(w, 0.08, 0.32, { y: h, z: 0.11 });
};

function hall(b: B): void {
  hang(b, 'north', -12.4, 0, () => woodDoor(b, { leaves: 2, plate: 'A-101' }));
  hang(b, 'north', -15.2, 1.1, () => pinBoard(b, 1.9));
  hang(b, 'north', -17.6, 1.1, () => pinBoard(b, 1.3));
  b.at({ x: -11.45, z: -16, ry: ON.north }, () => reception(b));
  b.mat('plastic', '#eef0ee').box(0.02, 0.22, 0.28, { x: N + 0.01, y: 1.45, z: -13.75 }).box(0.06, 0.24, 0.12, { x: N + 0.03, y: 0.95, z: -13.8 });
  hang(b, 'south', -13.25, 0, () => frameOfDoor(b, 1.9, 2.1));
  hang(b, 'south', -13.3, 2.32, () => b.mat('iron-black').box(1.15, 0.68, 0.05, { z: -0.07 }).mat('glass-dark').box(1.1, 0.63, 0.006, { y: 0.025, z: -0.1 }));
  for (const [side, z] of [['north', -9.3], ['south', -9.3]] as const) hang(b, side, z, 1.5, cabinet);
  hang(b, 'south', -7.5, 0, () => highTable(b, 2.3));
  b.at({ x: 1.35, z: LIFTS - 0.01 }, lift).at({ x: -6.2, z: -10.81 }, lift);
  // Red cabinet of the fire hose, blue board of the lift, poster.
  b.mat('metal-painted', '#b3261f').box(0.62, 0.86, 0.05, { x: 3.5, y: 0.75, z: -11.82 }).mat('paper', '#eceae2').box(0.3, 0.44, 0.006, { x: 4.3, y: 1.15, z: -11.81 }).mat('plastic', '#1f4f9a').box(0.62, 0.46, 0.012, { x: 2.32, y: 1.3, z: LIFTS - 0.01 }).mat('plastic', '#e3d62f').box(0.28, 0.3, 0.004, { x: 2.46, y: 1.35, z: LIFTS - 0.02 }).mat('paper', '#7fc6dd').box(0.36, 0.52, 0.005, { x: 0.35, y: 1.5, z: LIFTS - 0.01 });
  b.at({ x: -5.2, z: -11.75, ry: PI / 2 }, () => flight(b, 1.3, 13, 0.17, 0.3, [1, -1]));
  b.mat('limestone-smooth', '#e8e0d0').box(1.4, 0.18, 2.45, { x: -0.6, y: 2.03, z: -11.17 }).collideBox(1.4, 0.18, 2.45, { x: -0.6, y: 2.03, z: -11.17 });
  b.at({ x: -1.3, y: 2.21, z: -10.55, ry: -PI / 2 }, () => flight(b, 1.1, 13, 0.17, 0.3, [1])).collideBox(0.1, 1.6, 1.2, { x: -1.4, y: 2.2, z: -10.5 });
  b.at({ x: -0.95, z: -11.6 }, screen);
  b.mat('plastic', '#b3352a').cylinder(0.2, 0.55, { x: -2, z: -11.2, segments: 14 }).mat('plastic', '#20232a').cylinder(0.21, 0.05, { x: -2, y: 0.55, z: -11.2, segments: 14 });
  // Pin board on legs and a mat of cardboard in the porch, yellow sign behind the inner door.
  b.at({ x: 1.25, z: -19.4, ry: PI / 2 - 0.12 }, () => b.mat('fabric', '#b3a98a').box(1.15, 1.7, 0.03, { y: 0.15 }).mat('wood-light', '#c79a5a').box(0.05, 1.85, 0.05, { x: -0.6 }).box(0.05, 1.85, 0.05, { x: 0.6 }).box(0.05, 0.05, 0.5, { x: -0.6 }).box(0.05, 0.05, 0.5, { x: 0.6 }).mat('paper', '#f0ece2').box(0.42, 0.6, 0.005, { x: 0.25, y: 1.15, z: -0.02 }).mat('paper', '#e7b9b4').box(0.4, 0.58, 0.005, { x: -0.28, y: 1.17, z: -0.02 }).collideBox(1.25, 1.8, 0.2));
  b.mat('paper', '#a98a5c').box(1.1, 0.012, 0.8, { x: -0.3, z: -20.2, ry: 0.35 }).mat('plastic', '#e6d21f').at({ x: -2.6, z: -17.4, ry: 0.5 }, () => b.at({ z: -0.1, rx: 0.2 }, () => b.box(0.28, 0.6, 0.015)).at({ z: 0.1, rx: -0.2 }, () => b.box(0.28, 0.6, 0.015)).collideBox(0.3, 0.6, 0.3));
  // Canteen behind the open door.
  b.at({ x: 11.6, z: -13.4, ry: 0.2 }, tableFootball);
  hang(b, 'south', -14.9, 0, drinksFridge, 13.6);
  hang(b, 'south', -14.1, 0, drinksFridge, 13.6);
  b.mat('wood-light', '#9a7048').box(2.2, 1.05, 0.5, { x: 12.3, z: -11.3 }).mat('plastic', '#dcdedd').box(2.3, 0.04, 0.6, { x: 12.3, y: 1.05, z: -11.3 }).collideBox(2.3, 1.1, 0.6, { x: 12.3, z: -11.3 });
  for (let i = 0; i < 12; i++) b.mat('white').cylinder(0.04, 0.09, { x: 11.5 + (i % 6) * 0.1, y: 1.09 + Math.floor(i / 6) * 0.09, z: -11.2, segments: 8 });
  b.at({ x: 7.65, z: -5.4 }, () => woodDoor(b, { leaves: 2 }));
}

/** Chairs with writing boards along the corridor: z and colour of the frame. */
const CHAIRS = [[-6.2, 0], [-5.65, 0], [-5.05, 1], [-4.5, 1], [-3.95, 1], [-3.4, 0], [-2.85, 0]] as const;

function corridor(b: B): void {
  hang(b, 'north', -8.35, 0, () => highTable(b, 3.1));
  b.instances(CHAIRS.filter(([, w]) => !w).map(([z], i) => ({ x: N + 0.42, z, ry: ON.north + ((i % 3) - 1) * 0.12 })), () => boardChair(b));
  b.instances([...CHAIRS.filter(([, w]) => w).map(([z], i) => ({ x: N + 0.42, z, ry: ON.north + (i - 1) * 0.1 })), { x: -9.25, z: -7.1, ry: ON.north }], () => boardChair(b, '#e4e6e6', '#d9dcdc'));
  b.collideBox(0.7, 0.8, 3.8, { x: N + 0.38, z: -4.5 }).mat('plastic', '#b8241c').box(0.03, 0.1, 0.1, { x: N + 0.02, y: 1.35, z: -6.6 });
  for (const [z, plate] of [[-1.3, 'A-105'], [5, 'A-107'], [8.2, 'A-109']] as const) hang(b, 'north', z, 0, () => woodDoor(b, { plate }));
  b.mat('white', '#f0dcc6').box(0.16, H, 0.3, { x: N + 0.08, z: -0.2 });
  hang(b, 'north', 1.9, 0, dispenser);
  hang(b, 'north', 3.4, 1.35, () => b.mat('metal-painted', '#a9b0ae').box(0.5, 0.75, 0.06, { z: -0.03 }));
  // Counters with drawing chairs in the bay before the courtyard.
  for (const [z, w] of [[-2.65, 3.2], [3.35, 2.9]] as const) b.at({ x: -4.4, z, ry: ON.south }, () => {
    b.mat('wood-dark', '#9a7a58').box(w, 0.035, 0.5, { y: 0.93, z: -0.27 });
    for (const x of [-w / 2 + 0.03, 0, w / 2 - 0.03]) b.box(0.035, 0.93, 0.48, { x, z: -0.27 });
    b.collideBox(w, 0.96, 0.5, { z: -0.27 });
  });
  b.instances([-3.7, -2.7, -1.7, 2.6, 3.5, 4.4].map((z, i) => ({ x: -5.2, z, ry: ON.north + PI + (i % 3 - 1) * 0.35 })), () => drawingChair(b));
}

function lobby(b: B): void {
  b.at({ x: -8.45, z: WEST }, bins);
  b.mat('white', WALL).box(0.4, H, 0.16, { x: -9.15, z: WEST - 0.08 });
  b.at({ x: -10.4, z: WEST }, () => woodDoor(b, { slit: true, plate: 'A-112' }));
  b.mat('white', '#e6e6e2').box(0.7, 0.55, 0.09, { x: -11.35, y: 0.12, z: WEST - 0.06 });
  b.mat('wood-light', '#c98a5a').cylinder(0.05, H, { x: LOBBY + 0.08, z: WEST - 0.08, segments: 8 });
  b.at({ x: -10.6, z: 14.35, ry: PI / 2 }, () => picnicTable(b, { w: 1.9, color: '#6d5545' })).at({ x: LOBBY + 0.42, z: 12.95, ry: ON.north }, () => boardChair(b)).collideBox(0.5, 0.8, 0.5, { x: LOBBY + 0.42, z: 12.95 });
  hang(b, 'north', 11.9, 0, () => frameOfDoor(b, 0.96, 2.08), LOBBY);
  b.at({ x: LOBBY - 0.3, z: 11.44, ry: PI }, () => b.mat('plastic', '#d3d7d6').box(0.92, 2.04, 0.045, { x: 0.46 }).collideBox(0.92, 2.04, 0.06, { x: 0.46 }));
  b.sign('DERSLİK  A-110', 0.42, 0.1, { x: LOBBY + 0.015, y: 1.72, z: 12.85, ry: ON.north, background: '#4a2a2c', color: '#e9e4da', font: 'sans', glow: 0.1 }).mat('paper', '#f3f2ec').box(0.006, 0.24, 0.32, { x: LOBBY + 0.005, y: 1.42, z: 12.85 });
  b.at({ x: -2.6, z: 13.5, ry: ON.south }, () => woodDoor(b, { leaves: 2 }));
}

/** Rows of the lecture room: middle of the benches along x, lines along z. */
const BENCHES = [-21.05, -18.8, -15.4], LINES = Array.from({ length: 8 }, (_, i) => 14.1 + i * 0.98);

function lectureRoom(b: B): void {
  b.instances(LINES.flatMap((z) => BENCHES.map((x) => ({ x, z }))), () => lectureDesk(b));
  b.instances([[-16.9, 13.2, 0.4], [-17.1, 14.3, -0.3], [-16.95, 15.4, 0.2], [-13.4, 14.2, 0.1], [-13.5, 15.1, -0.2]].map(([x, z, ry]) => ({ x: x!, z: z!, ry })), () => boardChair(b));
  // Dark roller blinds, most of them down.
  b.mat('fabric', '#262a33');
  for (const [i, z] of SIDE.entries()) b.box(0.012, i === 0 ? 0.8 : 1.86, 1.9, { x: ROOM.x + 0.07, y: i === 0 ? 1.98 : 0.92, z });
  for (const [i, x] of END.entries()) b.box(1.9, i === 1 ? 0.95 : 1.86, 0.012, { x, y: i === 1 ? 1.83 : 0.92, z: ROOM.z1 - 0.07 });
  b.at({ x: -18.2, y: 0.95, z: ROOM.z0, ry: ON.east }, () => b.mat('metal-painted', '#cfd3d4').box(3.4, 1.25, 0.03, { z: -0.015 }).mat('plastic', '#f6f7f7').box(3.3, 1.15, 0.01, { y: 0.05, z: -0.033 }));
  b.mat('wood-light', '#b98a66').box(1.5, 0.76, 0.6, { x: -20.9, z: 12.2 }).collideBox(1.5, 0.76, 0.6, { x: -20.9, z: 12.2 }).mat('metal-painted', '#e4e6e4').box(0.34, 0.12, 0.3, { x: -18.2, y: H - 0.42, z: 15 }).box(0.03, 0.3, 0.03, { x: -18.2, y: H - 0.3, z: 15 });
  b.mat('iron-black', '#1c1e22').box(0.55, 0.95, 0.5, { x: -21.6, z: 13.1 }).collideBox(0.55, 0.95, 0.5, { x: -21.6, z: 13.1 });
}

function lights(b: B): void {
  const lamp = (x: number, z: number, on: boolean): void => void b.at(x, H, z, () => b.mat('metal-painted', '#d8dad8').box(0.62, 0.02, 0.62, { y: -0.018 }).mat(on ? 'led-white' : 'plastic', on ? '#fbf8ef' : '#e2e3df').box(0.56, 0.006, 0.56, { y: -0.023 }));
  for (const x of [-7.5, -2.7, 2.7, 7.5]) for (const z of [-18, -14.1]) lamp(x, z, z < -15 === (Math.round(x) === -3 || Math.round(x) === 8));
  for (const z of [-8.1, -3.9, 0.3, 4.5, 8.7]) lamp(-7.5, z, z !== 0.3 && z !== 8.7);
  for (const x of [-10.5, -6.3]) lamp(x, 13.5, true);
  for (const x of [-20.1, -14.7]) for (const z of [13.5, 16.5, 19.5]) lamp(x, z, z < 15 || (x > -15 && z > 18));
  const shine = (at: Vec3, intensity: number, range: number): void => void b.light(at, { color: '#fff6e9', intensity, range, when: 'always' });
  for (const [x, z] of [[-7.5, -14.1], [-2.7, -18], [2.7, -14.1], [7.5, -18]] as const) shine([x, H - 0.06, z], 26, 13);
  for (const z of [-8.1, -3.9, 4.5]) shine([-7.5, H - 0.06, z], 22, 12);
  for (const x of [-10.5, -6.3]) shine([x, H - 0.06, 13.5], 18, 11);
  shine([-0.3, 2.8, -19.7], 9, 6);
  for (const [x, z] of [[-20.1, 13.5], [-14.7, 13.5], [-14.7, 19.5]] as const) shine([x, H - 0.06, z], 20, 12);
  shine([-2.6, 6.4, -11.1], 16, 9);
  shine([11.8, H - 0.06, -13.6], 8, 6);
}

const CLERK: LocalText = { tr: 'Danışma', en: 'Reception' }, COOK: LocalText = { tr: 'Kantinci Hasan', en: 'Hasan of the canteen' };

export default {
  id: 'gtu-bilgisayar',
  name: { tr: 'Bilgisayar Mühendisliği', en: 'Computer Engineering' },
  size: { x: 45, y: 7.2, z: 45.4 },
  spawn: { position: [-0.65, 0.02, -19.5], yaw: PI },
  view: { scene: 'none', height: 0, headingDeg: 104.9 },
  door: { at: [40.807984, 29.356389], headingDeg: 104.9 },
  blip: 'landmark',
  ground: 'tile',
  ambience: 'people.crowd',
  plan,

  build(b) {
    shell(b);
    hall(b);
    corridor(b);
    lobby(b);
    lectureRoom(b);
    lights(b);
    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    // The way out are the glass doors (see `leave`); the wooden door every room must have lies out of sight below them.
    f('door', -0.2, -3, -20.7, PI);
    for (const [i, [z]] of CHAIRS.entries()) if (i !== 2) f(`seat.corridor.${i}`, N + 0.42, 0.46, z, ON.north);
    for (const [i, z] of [-3.7, -2.7, 2.6, 4.4].entries()) f(`seat.bay.${i}`, -5.2, 0.6, z, ON.south + PI);
    for (const [i, z] of [13.9, 14.8].entries()) f(`seat.picnic.${i}`, -9.92, 0.46, z, ON.south);
    for (const [i, [x, z]] of [[-17.99, 1], [-17.99, 3], [-17.99, 5], [-14.59, 0], [-14.59, 2], [-14.59, 6]].entries()) f(`seat.lecture.${i}`, x!, 0.47, LINES[z!]! + 0.5, 0);
    // Under the ceiling: every light carries a small halo.
    for (const [i, [x, z]] of [[-6.6, -18.9], [0, -17.6], [6.6, -18.9], [-6, -7.2], [-5, 0.2], [-6, 7.9], [-21.3, 13.4], [-19, 21.4]].entries()) f(`daylight.${i}`, x!, H - 0.1, z!);
  },

  npcs: [
    { archetype: 'office-worker', position: [-9.15, 0.02, -16], yaw: ON.north, activity: 'phone' },
    { archetype: 'student', position: [-4.4, 0.02, -18.4], yaw: -1.3, activity: 'talk' },
    { archetype: 'student', position: [-3.4, 0.02, -18.1], yaw: 1.7, activity: 'listen' },
    { archetype: 'student', position: [N + 0.42, 0.02, -5.05], yaw: ON.north, activity: 'sit' },
    { archetype: 'student', position: [-11.28, 0.02, 14.2], yaw: ON.north, activity: 'sit' },
    { archetype: 'student', position: [-18.53, 0.02, LINES[2]! + 0.5], yaw: 0, activity: 'sit' },
    { archetype: 'student', position: [-15.67, 0.02, LINES[1]! + 0.5], yaw: 0, activity: 'sit' },
    { archetype: 'student', position: [-7.2, 0.02, 7], yaw: PI, activity: 'phone' },
  ],

  interactables: (ctx, room) => {
    const { services, events } = ctx, say = (speaker: LocalText, tr: string, en: string): void => events.emit('ui:subtitle', { speaker: speaker.tr, text: { tr, en }, seconds: 5 });
    return [
      { id: 'leave', position: { x: -0.2, y: 1.1, z: -20.6 }, radius: 1.3, prompt: { tr: 'Meydana çık', en: 'Go out to the square' }, use: () => void room.leave() },
      {
        id: 'canteen', position: { x: 12.3, y: 1.1, z: -11.7 }, radius: 1.6, prompt: { tr: 'Kantinden al', en: 'Buy at the canteen' },
        use: () => sell(ctx, {
          speaker: COOK, greeting: { tr: 'Final haftası tarifesi: çay demli, tost çift kaşarlı. Ne vereyim?', en: 'Exam week menu: strong tea, toast with double cheese. What will it be?' }, more: { tr: 'Kod derlendi mi bari? Başka?', en: 'Did the code compile at least? Anything else?' },
          goods: ['tea', 'simit', 'water', 'chocolate', 'crisps'],
        }),
      },
      { id: 'desk', position: { x: -7.9, y: 1.1, z: -16 }, radius: 1.4, prompt: { tr: 'Danışmaya sor', en: 'Ask at the desk' }, use: () => say(CLERK, 'Derslik koridorun sonunda, sağda. Asansör bozuk değil, sadece düşünüyor.', 'The lecture room is at the end of the corridor, on the right. The lift is not broken, it is just thinking.') },
      { id: 'board', position: { x: N + 0.4, y: 1.5, z: -14.3 }, radius: 0.9, facing: true, prompt: { tr: 'Panoyu oku', en: 'Read the notice board' }, use: () => say({ tr: 'Pano', en: 'Notice board' }, '“Bitirme projesi için ekip arkadaşı aranıyor. Yazılım bilmesi şart değil, uyumaması yeter.”', '“Wanted: teammate for the final project. Need not know programming, only how to stay awake.”') },
      { id: 'lift', position: { x: 1.1, y: 1.1, z: LIFTS - 0.3 }, radius: 1, facing: true, prompt: { tr: 'Asansörü çağır', en: 'Call the lift' }, use: () => say({ tr: 'Asansör', en: 'Lift' }, 'Kat 3… kat 3… hâlâ kat 3.', 'Floor 3… floor 3… still floor 3.') },
      {
        id: 'water', position: { x: N + 0.5, y: 0.9, z: 1.9 }, radius: 1, facing: true, prompt: { tr: 'Su iç', en: 'Drink water' },
        use: () => {
          services.tryGet('audio')?.play('home.tap', { volume: 0.5 });
          events.emit('ui:toast', { text: { tr: 'Buz gibi! Beyin yeniden başlatıldı.', en: 'Ice cold! Brain rebooted.' } });
        },
      },
      { id: 'football', position: { x: 11.6, y: 1, z: -14.1 }, radius: 1, prompt: { tr: 'Langırt oyna', en: 'Play table football' }, use: () => say({ tr: 'Rakip', en: 'Opponent' }, 'Döndürmek yok demiştik! Neyse, 10-9 yendin, çaylar benden.', 'We said no spinning! Never mind, you won 10-9, tea is on me.') },
    ];
  },
} satisfies InteriorDef;
