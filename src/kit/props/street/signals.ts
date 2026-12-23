import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import { pictogram } from './pictograms.ts';
import { ANTHRACITE, GALVANISED, disc, far, freeName, rod } from './shapes.ts';

export type SignalColor = 'red' | 'yellow' | 'green';

export interface SignalOptions {
  /**
   * Switchable lenses are nodes called `<name>.red`, `<name>.yellow`, `<name>.green`: show one, hide the others.
   * Default `signal`; a second one in the same model becomes `signal2`.
   */
  name?: string;
  /** Only this lens burns and nothing can be switched: cheaper, for pictures and far streets. */
  lit?: SignalColor;
  color?: string;
}

const LENS = { red: 'led-red', yellow: 'led-amber', green: 'led-green' } as const;
const DARK = { red: '#3a1210', yellow: '#3a2a0c', green: '#0e2f1c' } as const;

/** Box with three lenses that looks to -Z, middle of its back at z = 0, foot at y = 0; 0.98 m high. */
export function signalHead(b: ModelBuilderApi, o: SignalOptions & { visor?: boolean } = {}): void {
  const { lit, visor = true } = o, name = lit ? '' : freeName(b, o.name ?? 'signal');
  b.mat('plastic', '#17191b').box(0.32, 0.98, 0.16, { z: -0.08, bevel: b.detail ? 0.02 : 0 });
  (['green', 'yellow', 'red'] as const).forEach((c, i) => {
    const y = 0.17 + i * 0.32;
    b.mat('plastic', DARK[c]);
    disc(b, 0, y, 0.108, -0.162, b.detail ? 16 : 8);
    const lens = (d: ModelBuilderApi, v: number, z: number): void => { d.mat(LENS[c]); disc(d, 0, v, 0.104, z, d.detail ? 16 : 8); };
    if (lit === c) lens(b, y, -0.166);
    if (!lit) b.node(`${name}.${c}`, [0, y, -0.166], (d) => lens(d, 0, 0));
    if (b.detail && visor) b.mat('plastic', '#17191b').at({ y, z: -0.16, rx: -Math.PI / 2 }, (d) => {
      const [r, n] = [0.122, 8];
      for (let k = 0; k < n; k++) {
        const p = (j: number, z: number): Vec3 => { const a = (j / n) * Math.PI; return [r * Math.cos(a), z, r * Math.sin(a)]; };
        d.quad(p(k, 0), p(k + 1, 0), p(k + 1, 0.2 * Math.sin(((k + 1) / n) * Math.PI)), p(k, 0.2 * Math.sin((k / n) * Math.PI)));
        d.quad(p(k + 1, 0), p(k, 0), p(k, 0.2 * Math.sin((k / n) * Math.PI)), p(k + 1, 0.2 * Math.sin(((k + 1) / n) * Math.PI)));
      }
    });
  });
}

/** Two-lens box for people on foot: standing man red, walking man green. Nodes `<name>.red` and `<name>.green`. */
export function pedestrianHead(b: ModelBuilderApi, o: SignalOptions = {}): void {
  const { lit } = o, name = lit ? '' : freeName(b, o.name ?? 'walk');
  b.mat('plastic', '#17191b').box(0.3, 0.64, 0.14, { z: -0.07, bevel: b.detail ? 0.02 : 0 });
  (['green', 'red'] as const).forEach((c, i) => {
    const y = 0.17 + i * 0.3, picture = c === 'red' ? 'stander' : 'walker';
    b.mat('black').box(0.23, 0.24, 0.012, { y: y - 0.12, z: -0.146, skip: 'k' });
    const draw = (d: ModelBuilderApi, v: number, z: number): void => { d.mat(LENS[c]); if (d.detail) pictogram(d, picture, 0.21, 0, v, z); else disc(d, 0, v, 0.06, z, 6); };
    if (lit === c) draw(b, y, -0.156);
    if (!lit) b.node(`${name}.${c}`, [0, y, -0.156], (d) => draw(d, 0, 0));
  });
}

function post(b: ModelBuilderApi, h: number, r: number, color: string): void {
  b.mat('metal-painted', color).cylinder(r, h, { segments: b.detail ? 12 : 6 });
  if (b.detail) b.mat('steel').cylinder(r * 1.9, 0.02, { segments: 12 }).mat('metal-painted', color).cylinder(r * 1.25, 0.22, { segments: 12, y: 0.02, top: r * 1.02, caps: false });
  b.collideCylinder(r * 1.3, h);
}

/** Traffic light on a post, for the driver who comes from -Z, with a pedestrian signal and a push button if wanted. */
export function trafficLight(b: ModelBuilderApi, o: SignalOptions & { h?: number; pedestrian?: boolean } = {}): void {
  const { h = 3.4, pedestrian = false, color = GALVANISED } = o;
  if (far(b, 'metal-painted', color, 0.12, h, 0.12)) return;
  post(b, h, 0.057, color);
  if (b.detail) b.mat('metal-painted', color).repeat(2, [0, 0.62, 0], (c) => c.box(0.1, 0.05, 0.12, { y: h - 0.88, z: -0.1 }));
  b.at(0, h - 1.02, -0.09, (c) => signalHead(c, o));
  if (!pedestrian) return;
  b.at({ y: 2.15, ry: Math.PI / 2, x: -0.075 }, (c) => pedestrianHead(c, { name: `${o.name ?? 'signal'}.walk`, lit: o.lit && (o.lit === 'red' ? 'green' : 'red') }));
  if (b.detail) {
    b.mat('metal-painted', '#e0b11e').box(0.13, 0.22, 0.09, { x: -0.09, y: 1, bevel: 0.015 });
    b.mat('steel').at({ x: -0.156, y: 1.08, rz: Math.PI / 2 }, (c) => c.cylinder(0.028, 0.014, { segments: 10 }));
  }
}

/** Traffic light on a long arm over the lanes: one box above the road and one on the mast. All boxes share one state, so switch `<name>.*` and `<name>.arm.*`. */
export function trafficLightArm(b: ModelBuilderApi, o: SignalOptions & { h?: number; reach?: number } = {}): void {
  const { h = 6, reach = 5.5, color = GALVANISED, name = 'signal' } = o;
  b.mat('metal-painted', color);
  if (b.lod === 2) return void b.box(0.2, h, 0.2, { skip: 'b' }).box(reach, 0.14, 0.14, { x: reach / 2, y: h - 0.2 });
  post(b, h, 0.11, color);
  rod(b.mat('metal-painted', color), [[0, h - 0.35, 0], [0.35, h - 0.12, 0], [reach, h + 0.1, 0]], 0.062, 8);
  b.at(reach - 0.5, h - 0.85, -0.07, (c) => { c.mat('plastic', '#101214').box(0.62, 1.3, 0.02, { y: -0.16, z: 0.02 }); signalHead(c, { ...o, name: `${name}.arm` }); });
  b.at(0, 2.45, -0.12, (c) => signalHead(c, { ...o, name }));
}

/** Signal for pedestrians on its own post, for somebody who comes from -Z. */
export function pedestrianSignal(b: ModelBuilderApi, o: SignalOptions & { h?: number } = {}): void {
  const { h = 2.9, color = GALVANISED } = o;
  if (far(b, 'metal-painted', color, 0.1, h, 0.1)) return;
  post(b, h, 0.05, color);
  b.at(0, h - 0.7, -0.07, (c) => pedestrianHead(c, o));
  if (!b.detail) return;
  b.mat('metal-painted', '#e0b11e').box(0.13, 0.22, 0.09, { z: -0.08, y: 1, bevel: 0.015 });
  b.mat('steel').at({ z: -0.126, y: 1.11, rx: -Math.PI / 2 }, (c) => c.cylinder(0.028, 0.014, { segments: 10 }));
  b.sign('LÜTFEN\nBASIN', 0.1, 0.05, { y: 1.03, z: -0.127, background: '#e0b11e', color: '#1a1a1a', glow: 0 });
}

/** Warning light before schools and works: amber lamp over a small panel. Node `<name>.yellow`. */
export function blinker(b: ModelBuilderApi, o: SignalOptions & { h?: number } = {}): void {
  const { h = 2.8, color = ANTHRACITE } = o;
  if (far(b, 'metal-painted', color, 0.1, h, 0.1)) return;
  post(b, h, 0.045, color);
  b.mat('plastic', '#17191b').box(0.3, 0.3, 0.12, { y: h - 0.32, z: -0.1, bevel: 0.02 });
  const lens = (c: ModelBuilderApi): void => { c.mat('led-amber'); disc(c, 0, 0, 0.11, 0, c.detail ? 16 : 8); };
  if (o.lit) b.at(0, h - 0.17, -0.166, lens); else b.node(`${freeName(b, o.name ?? 'blink')}.yellow`, [0, h - 0.17, -0.166], lens);
  b.mat('steel').box(0.5, 0.3, 0.04, { y: h - 0.06 }).mat('glass-dark').at({ y: h + 0.24, rx: 0.5 }, (c) => c.box(0.5, 0.02, 0.34));
}

export const SIGNALS: PropSet = {
  'traffic-light': { about: 'traffic light on a post, 3.4 m; nodes signal.red, .yellow, .green', build: (b) => trafficLight(b), breaksAt: 9, mass: 70, tags: ['signal', 'road'] },
  'traffic-light-crossing': { about: 'traffic light with pedestrian signal and push button; nodes signal.* and signal.walk.*', build: (b) => trafficLight(b, { pedestrian: true }), breaksAt: 9, mass: 85, tags: ['signal', 'road'] },
  'traffic-light-arm': { about: 'traffic light on a 5.5 m arm over the lanes; nodes signal.* and signal.arm.*', build: (b) => trafficLightArm(b), breaksAt: 15, mass: 320, tags: ['signal', 'road'] },
  'pedestrian-signal': { about: 'signal for people on foot, 2.9 m; nodes walk.red, walk.green', build: (b) => pedestrianSignal(b), breaksAt: 8, mass: 45, tags: ['signal', 'road'] },
  'warning-blinker': { about: 'solar amber warning light, 2.8 m; node blink.yellow', build: (b) => blinker(b), breaksAt: 8, mass: 40, tags: ['signal', 'road'] },
};
