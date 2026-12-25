/** The inside: seen through the glass and from the driver's seat. */
import type { ModelBuilderApi, SeatDef, Vec2, Vec3 } from '@contracts';
import { carWells, type Panels } from './body.ts';
import { lerp } from './curve.ts';
import { cushion, pod, slab } from './forms.ts';
import { skin } from './surface.ts';
import type { CarBody } from './shape.ts';

/** Where people sit; everything in the cabin is placed around these numbers. */
export interface CabinPlan {
  /** Hip points of the rows: z and height of the seat surface, front to back. */
  rows: ReadonlyArray<{ z: number; y: number; seats: number; kind: 'bucket' | 'bench' | 'sport' | 'chair' }>;
  /** Half distance between the two front seats. */
  seatX: number;
  /** Steering wheel radius and tilt from the vertical. */
  wheel: { radius: number; tilt: number };
}

export interface CabinLook {
  /** Colours of dashboard, seats and lower trim. */
  dash?: string;
  seat?: string;
  seatMaterial?: 'fabric' | 'leather';
  carpet?: string;
  /** Roof lining and pillars. */
  lining?: string;
  /** `classic` = flat dashboard with round clocks, `modern` = hood and centre screen, `race` = bare. */
  style?: 'classic' | 'modern' | 'race';
  wheelStyle?: 'three' | 'two' | 'race';
  /** Trim strip across the dashboard. */
  strip?: string;
  handbrake?: boolean;
}

/** Usual seating for a car body: rows follow the roof height and the wheelbase. */
export function cabinPlan(car: CarBody, rows: 1 | 2 | 3 | 4 = 2, kind: 'bucket' | 'sport' = 'bucket'): CabinPlan {
  const s = car.shape, c = s.cabin;
  const z0 = lerp(c.header, c.roofEnd, 0.02) + (kind === 'sport' ? 0.3 : 0.4);
  // Under a high roof people sit at the height the windows ask for.
  const height = (z: number, head: number): number => Math.min(car.roof.height(0.36, z + 0.14) - head, car.deck.height(s.width / 2, z) - 0.2);
  const first = { z: z0, y: height(z0, kind === 'sport' ? 0.86 : 0.97), seats: 2, kind };
  const list: Array<CabinPlan['rows'][number]> = [first];
  for (let i = 1; i < rows; i++) {
    // Backrests stay in front of the rear window.
    const z = Math.min(z0 + 0.82 * i, s.rearAxle - 0.12 + (i - 1) * 0.5, car.glass.plan.z(car.glass.plan.length) - 0.5);
    list.push({ z, y: Math.max(first.y + 0.02, height(z, 0.95)), seats: 3, kind: 'bucket' });
  }
  return { rows: list, seatX: Math.min(0.38, s.width * 0.205), wheel: { radius: kind === 'sport' ? 0.172 : 0.185, tilt: 0.42 } };
}

/** Seat list for the vehicle definition: driver on the left, entry points beside the doors. */
export function carSeats(car: CarBody, plan: CabinPlan, doorsPerSide: 1 | 2 = 2): SeatDef[] {
  const out: SeatDef[] = [], w = car.shape.width / 2 + 0.55;
  // Three people side by side need the width of a van.
  const three = car.shape.width >= 1.9;
  plan.rows.forEach((row, r) => {
    const xs = r === 0 || row.seats < 3 ? [-plan.seatX, plan.seatX] : three ? [-0.5, 0.5, 0] : doorsPerSide === 1 ? [0.09 - plan.seatX, plan.seatX - 0.09] : [-plan.seatX - 0.02, plan.seatX + 0.02];
    xs.slice(0, r === 0 ? Math.min(2, row.seats) : 3).forEach((x, i) => {
      const middle = i === 2;
      const side = i === 0 ? 'l' : 'r', back = r > 0 && doorsPerSide === 2;
      out.push({
        id: r === 0 && i === 0 ? 'driver' : r === 0 ? 'front' : `rear.${r > 1 ? `${r}.` : ''}${middle ? 'm' : side}`,
        role: r === 0 && i === 0 ? 'driver' : 'passenger', position: [x, row.y, row.z], entry: [(i === 0 ? -1 : 1) * w, 0, row.z - 0.1],
        door: `door.${back ? 'r' : 'f'}${side}`, pose: r === 0 && i === 0 ? 'sit-drive' : 'sit-ride',
      });
    });
  });
  return out;
}

/** Half width of floor, benches and shelves: 12 cm less than the car, less again where the waist is narrow. */
function cabinHalf(car: CarBody, front: number, back: number, floor: number): number {
  let half = car.shape.width / 2 - 0.12;
  for (let i = 0; i <= 6; i++) for (const y of [floor + 0.02, floor + 0.25]) {
    const z = lerp(front, back, i / 6);
    // Between the wheels only: the outline of a nose or tail says nothing about the cabin.
    if (z > car.shape.frontAxle + car.arch[0] && z < car.shape.rearAxle - car.arch[1]) half = Math.min(half, car.sideAt(z, y) - 0.05);
  }
  return half;
}

/** Complete interior: floor, dashboard, steering wheel (node `steering`), pedals, console, seats and roof lining. */
export function cabin(b: ModelBuilderApi, p: Panels, plan: CabinPlan, look: CabinLook = {}): void {
  if (!b.detail) return;
  const { car } = p, s = car.shape, first = plan.rows[0]!;
  const style = look.style ?? 'modern', dash = look.dash ?? '#2b2c2e', seat = look.seat ?? '#3b3d42';
  const floor = car.wall.span(car.wall.side(0, 0.3)[0])[0] + 0.1;
  const van = p.plan.rear === 'hatch', front = s.cabin.cowl - 0.12, back = van ? car.tailAt(0.8) - 0.1 : Math.max(...plan.rows.map((r) => r.z)) + 0.42;
  const half = cabinHalf(car, front, back, floor);

  b.mat('carpet', look.carpet ?? '#26272a').ao(0.55);
  b.box(half * 2, 0.02, back - front, { y: floor, z: (front + back) / 2 });
  // Bulkhead, bench step and tunnel.
  b.box(half * 2, Math.min(0.45, car.deck.height(half * 0.9, front) - floor - 0.06), 0.03, { y: floor, z: front + 0.05 });
  b.box(0.2, 0.09, back - front - 0.1, { y: floor + 0.01, z: (front + back) / 2, bevel: 0.04 });
  if (!van) b.at({ y: floor, z: back }, (c) => c.box(half * 2, plan.rows[plan.rows.length - 1]!.y - floor + 0.1, 0.02));
  if (!p.plan.open) lining(b, p, look.lining ?? '#b3afa5');
  dashboard(b, p, plan, look, style, dash);
  steeringWheel(b, p, plan, look.wheelStyle ?? 'three');
  pedals(b, plan, floor);

  for (const row of plan.rows) {
    b.mat(look.seatMaterial ?? 'fabric', seat).ao(0.85);
    if (row.kind === 'bench' || (row !== first && row.seats === 3)) bench(b, row, half, look.seatMaterial ?? 'fabric', seat);
    else for (const x of row.seats === 1 ? [0] : [-plan.seatX, plan.seatX]) b.at(x, row.y, row.z, (c) => carSeat(c, row.kind, row.y - floor));
  }
  if (style !== 'race') centreConsole(b, first.z, first.y, floor, look, dash);
  if (plan.rows.length > 1 && p.plan.rear !== 'hatch') {
    // Parcel shelf up to the rear window.
    const last = plan.rows[plan.rows.length - 1]!, z0 = last.z + 0.26, z1 = s.cabin.heel - 0.06;
    if (z1 > z0) b.mat('plastic', dash).ao(0.8).box(half * 1.72, 0.02, z1 - z0, { y: car.deck.height(0, z1) - 0.06, z: (z0 + z1) / 2 });
  }
}

function lining(b: ModelBuilderApi, p: Panels, color: string): void {
  const { car } = p, g = car.glass;
  b.mirrorX((c) => {
    c.mat('fabric', color).ao(0.75);
    skin(c, car.roof, p.roofRim(), { offset: -0.035, inside: true, step: 0.4 });
    c.mat('plastic', color).ao(0.68);
    skin(c, g, [[0, g.vEdge * 0.94], [g.plan.length, g.vEdge * 0.94], [g.plan.length, g.vRim], [0, g.vRim]], { offset: (_, v) => (v > g.vEdge ? -0.012 : -0.03), inside: true, step: 0.4 });
    skin(c, g, [[p.screenU, 0], [p.glassFrontU, 0], [p.glassFrontU, g.vEdge], [p.screenU, g.vEdge]], { offset: -0.03, inside: true, step: 0.25 });
    if (p.plan.rear === 'hatch') {
      // Panels behind the last door and boxes over the rear wheels.
      const { wall } = car, last = p.plan.doors[p.plan.doors.length - 1] ?? 0, u0 = wall.side(last + 0.03, 0.8)[0], u1 = Math.min(p.sideU[1], wall.plan.side[1]);
      skin(c, wall, [[u0, wall.vEdge * 0.18], [u1, wall.vEdge * 0.18], [u1, wall.vBelt], [u0, wall.vBelt]], { offset: -0.055, inside: true, step: 0.4 });
      const { z, r, R, inner } = carWells(car)[1], wide = Math.min(car.shape.width / 2, ...[-1, 1].map((k) => car.sideAt(z + k * (R + 0.03), r + R))) - 0.05 - inner;
      c.box(wide, R + r - 0.36, R * 2 + 0.06, { x: inner - 0.01 + wide / 2, y: 0.38, z, skip: 'rb' });
    }
    const quarter = p.panes().quarter;
    if (p.plan.blind !== 'none' && quarter) skin(c, g, quarter, { offset: -0.035, inside: true, step: 0.4 });
    const end = g.side(p.plan.glassEnd[0], 0)[0], top = g.side(p.plan.glassEnd[1], 9)[0];
    if (end < p.backlightU) skin(c, g, [[end - 0.02, 0], [p.backlightU, 0], [p.backlightU, g.vEdge], [Math.min(top, p.backlightU - 0.05), g.vEdge]], { offset: -0.035, inside: true, step: 0.25 });
  });
}

/** One seat; origin on the seat surface at the hip. */
export function carSeat(b: ModelBuilderApi, kind: 'bucket' | 'bench' | 'sport' | 'chair', legs = 0.3): void {
  const w = kind === 'chair' ? 0.44 : 0.5, sport = kind === 'sport';
  b.at({ y: -0.13, z: -0.1, rx: 0.07 }, (c) => cushion(c, w, 0.14, 0.52, 0.05));
  b.at({ y: -0.02, z: 0.13, rx: 0.3 }, (c) => {
    cushion(c, w, sport ? 0.72 : 0.6, 0.13, 0.05);
    if (kind !== 'chair') {
      c.mirrorX((d) => {
        d.at({ x: w / 2 - 0.045, y: 0.04, z: -0.055, ry: -0.35 }, (e) => cushion(e, 0.09, sport ? 0.5 : 0.42, 0.1, 0.035));
      });
    }
    if (!sport) {
      c.at({ y: 0.65, z: -0.01 }, (d) => cushion(d, 0.27, 0.17, 0.1, 0.04));
      c.mat('chrome').cylinder(0.006, 0.1, { x: 0.07, y: 0.58, segments: 5 }).cylinder(0.006, 0.1, { x: -0.07, y: 0.58, segments: 5 });
    }
  });
  if (kind !== 'chair') b.mirrorX((c) => c.at({ x: w / 2 - 0.05, y: -0.02, z: -0.12 }, (d) => cushion(d, 0.09, 0.055, 0.42, 0.025)));
  b.mat('plastic', '#1b1c1e').ao(0.5).box(w * 0.82, Math.max(0.04, legs - 0.14), 0.4, { y: -legs, z: -0.08 });
}

function bench(b: ModelBuilderApi, row: CabinPlan['rows'][number], half: number, material: string, color: string): void {
  const w = half * 1.66;
  b.at(0, row.y, row.z, (c) => {
    c.at({ y: -0.13, z: -0.08, rx: 0.07 }, (d) => cushion(d, w, 0.14, 0.52, 0.045));
    c.at({ y: 0, z: 0.16, rx: 0.36 }, (d) => cushion(d, w, 0.56, 0.12, 0.045));
    c.at({ y: 0.52, z: 0.35, rx: 0.3 }, (d) => {
      for (const x of [-w * 0.3, w * 0.3]) d.at({ x }, (e) => cushion(e, 0.26, 0.15, 0.08, 0.035));
    });
    c.mat('black').ao(0.5).box(0.006, 0.52, 0.01, { y: 0.03, z: 0.115 });
    c.mat('plastic', '#1b1c1e').ao(0.45).box(w, 0.2, 0.44, { y: -0.32, z: -0.04 });
    c.mat(material, color);
  });
}

/** Side section of the dashboard (z, y) relative to the lower edge of the windscreen; the driver sits behind it. */
function dashboard(b: ModelBuilderApi, p: Panels, plan: CabinPlan, look: CabinLook, style: string, color: string): void {
  const { car } = p, c = car.shape.cabin, first = plan.rows[0]!;
  const wheelZ = first.z - 0.43, zBack = wheelZ - 0.12, yTop = car.deck.height(0, c.cowl);
  // Doors with a drawn-in waist are narrower than the car.
  const half = Math.min(car.shape.width / 2 - 0.13, ...[0.02, 0.15, 0.35].map((d) => car.sideAt(zBack, yTop - d) - 0.075));
  // The lower edge leaves room for the knees of people who sit on the floor of a low car.
  // In a high off-roader they have it anyway, and the edge stays below the vents.
  const low = Math.min(yTop - 0.22, Math.max(yTop - 0.42, first.y + 0.17));
  const n = 6, cols: Vec3[][] = [];
  for (let i = 0; i <= n; i++) {
    const x = (half * i) / n;
    // The front edge follows the foot of the windscreen, the back edge bows gently towards the seats.
    const g = car.glass, u = Math.min(g.screen(Math.min(x, half - 0.06), 0.02)[0], p.glassFrontU), z0 = g.plan.z(u) + 0.01, zb = zBack + 0.05 * (x / half) ** 2 + (x / half) ** 6 * 0.06;
    const y0 = Math.min(car.deck.height(x, z0) - 0.006, yTop);
    cols.push([[x, y0, z0], [x, yTop + 0.012, lerp(z0, zb, 0.35)], [x, yTop + 0.006, lerp(z0, zb, 0.78)], [x, yTop - 0.02, zb - 0.02], [x, yTop - 0.05, zb], [x, yTop - 0.17, zb - 0.012], [x, Math.max(yTop - 0.24, low + 0.03), zb - 0.02], [x, low, zb - 0.16]]);
  }
  b.mirrorX((side) => {
    side.mat('leather', color).ao(0.9);
    const pos = cols.flat(2), idx: number[] = [], m = cols[0]!.length;
    for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) {
      const q = i * m + k;
      idx.push(q, q + 1, q + m + 1, q, q + m + 1, q + m);
    }
    side.mesh(pos, idx).polygon(cols[n]!);
    // Outer vents.
    side.at({ x: half - 0.13, y: yTop - 0.115, z: zBack + 0.052 }, (d) => vent(d, 0.11, 0.07));
  });
  if (look.strip) b.mat(look.strip).ao(1).box(half * 1.5, 0.018, 0.006, { y: yTop - 0.155, z: zBack - 0.002 + 0.004 });
  b.at({ y: yTop, z: zBack }, (d) => {
    if (style === 'modern') {
      // Instrument hood in front of the driver and a screen in the middle.
      d.at({ x: -plan.seatX }, (e) => {
        e.mat('leather', color).ao(0.9);
        pod(e, [{ at: -0.24, y: -0.03, w: 0.3, h: 0.07, n: 4 }, { at: -0.1, y: -0.005, w: 0.37, h: 0.13, n: 4 }, { at: 0.015, y: 0, w: 0.39, h: 0.15, n: 4 }], { segments: 16 });
        clocks(e, 0.02, 0.0, 0.05);
      });
      d.mat('black').at({ y: -0.02, z: 0.02, rx: -0.12 }, (e) => {
        e.box(0.27, 0.165, 0.018, { y: -0.03, bevel: 0.006 });
        e.mat('window', '#26496b').box(0.245, 0.135, 0.002, { y: -0.015, z: 0.0105, skip: 'ftblr' });
        e.mat('led-white', '#9fc6e8').box(0.09, 0.006, 0.001, { x: 0.05, y: 0.085, z: 0.012 }).box(0.05, 0.03, 0.001, { x: -0.07, y: 0.02, z: 0.012 });
      });
      d.at({ y: -0.115, z: 0.004 }, (e) => e.mirrorX((f) => f.at({ x: 0.07 }, (h) => vent(h, 0.12, 0.05))));
      d.at({ y: -0.2, z: 0.004 }, (e) => {
        e.mat('iron-black').box(0.26, 0.055, 0.01);
        e.mat('chrome').at({ rx: Math.PI / 2 }, (f) => {
          for (const x of [-0.09, 0, 0.09]) f.cylinder(0.018, 0.022, { x, z: -0.028, segments: 12 });
        });
      });
    } else if (style === 'classic') {
      d.at({ x: -plan.seatX, y: -0.105, z: 0.006 }, (e) => clocks(e, 0, 0, 0.055));
      d.mat('plastic', '#141516').box(0.2, 0.06, 0.02, { y: -0.13, z: 0.005 });
      d.mat('chrome').at({ y: -0.1, z: 0.015, rx: Math.PI / 2 }, (e) => e.cylinder(0.012, 0.018, { x: -0.075, segments: 10 }).cylinder(0.012, 0.018, { x: 0.075, segments: 10 }));
    } else {
      d.at({ x: -plan.seatX, y: -0.06, z: 0.02 }, (e) => {
        e.mat('carbon').box(0.24, 0.12, 0.02, { y: -0.06 });
        e.mat('window', '#1b2a3a').box(0.2, 0.09, 0.002, { y: -0.045, z: 0.011 });
        e.mat('led-green').box(0.12, 0.008, 0.002, { y: 0.03, z: 0.013 });
      });
    }
  });
  mirrorInside(b, p);
}

/** Speedometer and rev counter with glowing scales; look to +Z. */
function clocks(b: ModelBuilderApi, z: number, y: number, r: number): void {
  for (const x of [-r * 1.12, r * 1.12]) {
    b.at({ x, y, z, rx: Math.PI / 2 }, (c) => {
      c.mat('iron-black').cylinder(r, 0.004, { segments: 20 });
      c.mat('chrome').lathe([[r * 1.04, 0], [r * 1.02, 0.007], [r * 0.95, 0.004]], { segments: 20, caps: false });
      c.mat('glass-lit', '#e9edf2').ring(9, r * 0.8, (d) => d.box(0.0025, 0.0052, r * 0.16), { start: -0.7, sweep: 4.5 });
      c.mat('led-red').at({ ry: x < 0 ? 0.9 : 1.6 }, (d) => d.box(0.003, 0.006, r * 0.72, { z: -r * 0.32 }));
    });
  }
}

function vent(b: ModelBuilderApi, w: number, h: number): void {
  b.mat('black').ao(0.6).box(w, h, 0.004, { y: -h / 2 });
  b.mat('plastic', '#3a3b3e').ao(1);
  for (let i = 0; i < 3; i++) b.at({ y: -h / 2 + h * (0.2 + i * 0.3), z: 0.004, rx: 0.4 }, (c) => c.box(w * 0.92, 0.004, 0.012));
}

function mirrorInside(b: ModelBuilderApi, p: Panels): void {
  const g = p.car.glass, [u, v] = g.screen(0, 0.82), q = g.at(u, v);
  b.at(0, q[1] - 0.035, q[2] + 0.055, (c) => {
    c.mat('black').tube([[0, 0.03, -0.045], [0, 0, 0]], 0.006, { segments: 5 });
    pod(c, [{ at: -0.012, w: 0.16, h: 0.035, n: 4 }, { at: 0, w: 0.225, h: 0.062, n: 4 }, { at: 0.012, w: 0.225, h: 0.062, n: 4 }], { segments: 14 });
    c.mat('chrome').box(0.205, 0.048, 0.002, { y: -0.024, z: 0.0135, skip: 'ftblr' });
  });
}

/** Steering wheel as node `steering`: turn it with `rotation.z` in its own tilted frame. */
export function steeringWheel(b: ModelBuilderApi, p: Panels, plan: CabinPlan, style: 'three' | 'two' | 'race'): void {
  const first = plan.rows[0]!, r = plan.wheel.radius;
  // Low enough to see the instruments over its rim.
  const y = Math.min(first.y + 0.33, p.car.deck.height(0, p.car.shape.cabin.cowl) - 0.12), z = first.z - 0.43;
  b.at({ x: -plan.seatX, y, z, rx: -plan.wheel.tilt }, (c) => {
    c.mat('black').ao(0.7).at({ rx: -Math.PI / 2 }, (d) => d.cylinder(0.035, 0.24, { segments: 10 }));
    c.mat('plastic', '#1a1b1d').tube([[-0.03, 0.02, -0.05], [-0.2, 0.045, -0.045]], 0.009, { segments: 5 }).tube([[0.03, 0.02, -0.05], [0.2, 0.045, -0.045]], 0.009, { segments: 5 });
    c.node('steering', [0, 0, 0], (d) => {
      d.mat('leather', '#1d1d1f').ao(1);
      const rim = Array.from({ length: 24 }, (_, i): Vec3 => {
        const a = (Math.PI * 2 * i) / 24, flat = style === 'race' ? Math.max(-0.62, Math.min(0.62, Math.sin(a))) / 0.8 : Math.sin(a);
        return [Math.cos(a) * r, flat * r, 0];
      });
      d.tube(rim, 0.0155, { segments: 7, closed: true });
      pod(d, [{ at: -0.04, w: 0.1, h: 0.09, n: 3 }, { at: 0.01, w: 0.13, h: 0.11, n: 3 }, { at: 0.022, w: 0.09, h: 0.075, n: 3 }], { segments: 12 });
      d.mat('steel', '#75797d');
      const arms: Vec2[] = style === 'two' ? [[-1, -0.1], [1, -0.1]] : style === 'race' ? [[-1, 0.12], [1, 0.12]] : [[-1, 0.05], [1, 0.05], [0, -1]];
      for (const [ax, ay] of arms) {
        const l = Math.hypot(ax, ay), [dx, dy] = [ax / l, ay / l], [ex, ey] = [-dy * 0.017, dx * 0.017];
        const [i0, i1] = [0.055, r - 0.012];
        const face: Vec3[] = [[dx * i0 - ex, dy * i0 - ey, 0.008], [dx * i1 - ex * 0.8, dy * i1 - ey * 0.8, 0.004], [dx * i1 + ex * 0.8, dy * i1 + ey * 0.8, 0.004], [dx * i0 + ex, dy * i0 + ey, 0.008]];
        d.polygon(face).polygon(face.map(([q, w, e]): Vec3 => [q, w, e - 0.014]).reverse());
      }
      if (style === 'race') for (const x of [-0.045, 0.045]) d.mat('led-red').box(0.014, 0.014, 0.004, { x, y: 0.02, z: 0.024 });
      else d.mat('chrome').at({ z: 0.0225, rx: Math.PI / 2 }, (e) => e.cylinder(0.014, 0.002, { segments: 12 }));
    });
  });
}

function pedals(b: ModelBuilderApi, plan: CabinPlan, floor: number): void {
  const z = plan.rows[0]!.z - 0.98;
  for (const [dx, h, w] of [[-0.12, 0.075, 0.055], [0, 0.075, 0.055], [0.115, 0.14, 0.045]] as const) {
    b.mat('rubber', '#2d2e30').ao(0.7).at({ x: -plan.seatX + dx, y: floor + 0.07, z, rx: -0.6 }, (c) => c.box(w, h, 0.012, { bevel: 0.003 }));
    b.mat('iron-black').tube([[-plan.seatX + dx, floor + 0.12, z - 0.02], [-plan.seatX + dx, floor + 0.3, z - 0.1]], 0.007, { segments: 4 });
  }
}

/** Centre console with gear lever, handbrake and cup holders. */
function centreConsole(b: ModelBuilderApi, z: number, y: number, floor: number, look: CabinLook, color: string): void {
  const top = Math.min(y + 0.02, floor + 0.36), tall = top - floor;
  b.mat('plastic', color).ao(0.8);
  b.at({ y: floor }, (c) => {
    slab(c, [[z - 0.62, 0], [z + 0.24, 0], [z + 0.24, tall + 0.06], [z - 0.06, tall + 0.06], [z - 0.1, tall], [z - 0.42, tall + 0.01], [z - 0.58, tall + 0.14], [z - 0.62, tall + 0.14]], 0.17, 0.012);
    c.mat('leather', look.seat ?? '#2a2a2c').ao(1).at({ y: tall + 0.055, z: z + 0.09 }, (d) => cushion(d, 0.16, 0.035, 0.28, 0.015));
    c.mat('black').ao(0.6).cylinder(0.036, 0.004, { y: tall + 0.002, z: z - 0.15, x: 0.03, segments: 12 }).at({ y: tall + 0.004, z: z - 0.3 }, (d) => pod(d, [{ at: 0, w: 0.1, h: 0.12, n: 3 }, { at: 0.03, w: 0.06, h: 0.07 }, { at: 0.06, w: 0.026, h: 0.03 }], { axis: 'y', segments: 10 }));
    c.mat('chrome').tube([[0, tall + 0.04, z - 0.3], [0, tall + 0.12, z - 0.285]], 0.007, { segments: 5 });
    c.mat('leather', '#1b1b1d').at({ y: tall + 0.11, z: z - 0.285 }, (d) => pod(d, [{ at: 0, w: 0.018, h: 0.018 }, { at: 0.012, w: 0.042, h: 0.046 }, { at: 0.034, w: 0.046, h: 0.05 }, { at: 0.05, w: 0.026, h: 0.028 }], { axis: 'y', segments: 10 }));
    if (look.handbrake !== false) c.mat('plastic', '#1c1d1f').tube([[-0.055, tall + 0.0, z - 0.2], [-0.055, tall + 0.045, z - 0.06], [-0.055, tall + 0.06, z + 0.0]], 0.013, { segments: 6 });
  });
}
