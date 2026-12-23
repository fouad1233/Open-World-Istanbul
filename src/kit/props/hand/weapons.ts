/** Arms of no real make: plain shapes that say what they are. The fist holds the grip at the origin, the barrel points to -Z; anchor `muzzle` marks its end. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { PropSet } from '../types.ts';
import { GLAZE } from '../market/shapes.ts';
import { held } from './held.ts';

const DARK = '#23262b', GREY = '#4a4f56', WOOD = '#7a4a28';
/** Side view drawn with [forward, up] points, `w` thick across, centred. */
function plate(b: ModelBuilderApi, side: readonly Vec2[], w: number, bevel = 0.0025): void {
  b.at({ x: w / 2, rz: Math.PI / 2 }, () => b.extrude(side.map(([f, u]): Vec2 => [u, -f]), w, { bevel }));
}
/** Barrel along -Z from `from` to `to`, at height y. */
function barrel(b: ModelBuilderApi, r: number, y: number, from: number, to: number, segments = 10): void {
  b.at({ y, z: -from, rx: -Math.PI / 2 }, () => b.cylinder(r, to - from, { segments }));
}
const grip = (b: ModelBuilderApi, mat = 'rubber', color?: string): void => { b.mat(mat, color); plate(b, [[-0.03, -0.095], [0.012, -0.095], [0.026, 0.03], [-0.014, 0.03]], 0.028, 0.005); };
const guard = (b: ModelBuilderApi, y = 0.0, f = 0.028): void => { b.mat('metal-painted', DARK).tube([[0, y + 0.018, -f], [0, y - 0.018, -f - 0.012], [0, y - 0.018, -f - 0.042], [0, y + 0.02, -f - 0.052]], 0.0028, { segments: 4, elbow: 0.01 }); if (b.detail) b.box(0.006, 0.026, 0.005, { y: y - 0.01, z: -f - 0.02 }); };

/** Service pistol. Node `slide` moves back when it fires. */
export function pistol(b: ModelBuilderApi): void {
  grip(b); b.mat('metal-painted', DARK); plate(b, [[-0.024, 0.024], [0.13, 0.03], [0.13, 0.046], [-0.024, 0.046]], 0.024);
  b.node('slide', [0, 0.046, 0], () => { b.mat('metal-painted', GREY); b.box(0.026, 0.026, 0.175, { z: -0.053, bevel: 0.003 }); if (b.detail) { b.mat('metal-painted', DARK); for (let i = 0; i < 5; i++) b.box(0.0268, 0.018, 0.0022, { y: 0.003, z: 0.026 - i * 0.006 }); b.box(0.004, 0.005, 0.008, { y: 0.026, z: -0.134 }).box(0.014, 0.006, 0.008, { y: 0.026, z: 0.025 }).box(0.002, 0.01, 0.034, { x: 0.0126, y: 0.014, z: -0.05 }); } });
  b.mat('black'); barrel(b, 0.0062, 0.0595, 0.13, 0.1425, 9); guard(b); b.anchor('muzzle', [0, 0.0595, -0.143]);
}
/** Compact machine pistol with a straight magazine and a wire stock. */
export function smg(b: ModelBuilderApi): void {
  grip(b); b.mat('metal-painted', GREY); plate(b, [[-0.1, 0.03], [0.19, 0.03], [0.2, 0.045], [0.2, 0.082], [-0.1, 0.082]], 0.042, 0.005);
  b.mat('metal-painted', DARK); plate(b, [[0.085, -0.15], [0.115, -0.155], [0.12, 0.03], [0.082, 0.03]], 0.026); barrel(b, 0.011, 0.062, 0.2, 0.31); barrel(b, 0.0145, 0.062, 0.285, 0.31);
  b.tube([[0, 0.066, 0.1], [0, 0.066, 0.29], [0, -0.02, 0.29]], 0.006, { segments: 5, elbow: 0.015 }).box(0.022, 0.1, 0.012, { y: -0.03, z: 0.29 }); guard(b);
  if (b.detail) { b.box(0.012, 0.012, 0.26, { y: 0.082, z: -0.05 }).box(0.004, 0.02, 0.006, { y: 0.094, z: -0.17 }).box(0.016, 0.018, 0.01, { y: 0.094, z: 0.05 }).cylinder(0.005, 0.02, { x: -0.022, y: 0.056, z: -0.1, segments: 6 }); }
  b.anchor('muzzle', [0, 0.062, -0.312]);
}
/** Pump-action shotgun with walnut furniture. Node `pump` slides back. */
export function shotgun(b: ModelBuilderApi): void {
  b.mat('wood-dark', WOOD); plate(b, [[0.03, 0.045], [-0.02, 0.05], [-0.33, 0.02], [-0.34, -0.1], [-0.3, -0.105], [-0.09, -0.035], [-0.02, -0.028], [0.03, -0.0]], 0.036, 0.008); b.mat('rubber').box(0.036, 0.126, 0.012, { y: -0.103, z: 0.345 });
  b.mat('metal-painted', GREY); plate(b, [[0.02, 0.0], [0.2, 0.0], [0.21, 0.058], [0.0, 0.058]], 0.036, 0.005); b.mat('metal-painted', DARK); barrel(b, 0.0115, 0.044, 0.2, 0.72); barrel(b, 0.013, 0.018, 0.2, 0.58);
  b.node('pump', [0, 0.018, -0.38], () => { b.mat('wood-dark', WOOD); b.at({ z: 0.09, rx: -Math.PI / 2 }, () => b.cylinder(0.024, 0.18, { segments: 10 })); if (b.detail) { b.mat('wood-dark', '#4a2a16'); for (let i = 0; i < 6; i++) b.at({ z: 0.07 - i * 0.025, rx: -Math.PI / 2 }, () => b.cylinder(0.0246, 0.005, { segments: 10, caps: false })); } });
  guard(b, 0.0, 0.03); if (b.detail) b.mat('gold').sphere(0.0035, { y: 0.054, z: -0.71, segments: 6 }); b.anchor('muzzle', [0, 0.044, -0.722]);
}
/** Self-loading rifle with a curved magazine; `scope` adds a telescope and a longer barrel. */
export function rifle(b: ModelBuilderApi, o: { scope?: boolean } = {}): void {
  const { scope = false } = o, end = scope ? 0.8 : 0.62; grip(b);
  b.mat('metal-painted', GREY); plate(b, [[-0.09, 0.028], [0.21, 0.028], [0.21, 0.085], [-0.09, 0.085]], 0.04, 0.005); b.mat(scope ? 'wood-dark' : 'metal-painted', scope ? WOOD : '#3a4038'); plate(b, [[-0.08, 0.08], [-0.33, 0.07], [-0.34, -0.055], [-0.3, -0.06], [-0.2, 0.005], [-0.08, 0.03]], 0.034, 0.006); plate(b, [[0.21, 0.032], [0.44, 0.04], [0.44, 0.078], [0.21, 0.082]], 0.042, 0.007);
  b.mat('metal-painted', DARK); if (!scope) { for (let i = 0; i < 4; i++) b.at({ y: 0.03 - i * 0.042, z: -0.115 - i * i * 0.0042, rx: 0.07 + i * 0.1 }, () => b.box(0.024, 0.046, 0.056, { y: -0.044 })); } else plate(b, [[0.09, -0.04], [0.15, -0.045], [0.155, 0.03], [0.085, 0.03]], 0.024);
  barrel(b, 0.0085, 0.062, 0.44, end); barrel(b, 0.013, 0.062, end - 0.05, end); guard(b);
  if (b.detail) { for (let i = 0; i < 5; i++) b.box(0.0445, 0.012, 0.02, { y: 0.056, z: -0.245 - i * 0.04 }); if (!scope) b.box(0.005, 0.036, 0.008, { y: 0.066, z: -0.5 }).box(0.014, 0.018, 0.012, { y: 0.085, z: -0.02 }); }
  if (scope) { b.at({ y: 0.122, z: 0.07, rx: -Math.PI / 2 }, () => { b.lathe([[0.019, 0], [0.019, 0.05], [0.0125, 0.07], [0.0125, 0.2], [0.022, 0.23], [0.022, 0.29], [0.019, 0.29]], { segments: 14, caps: false }); b.mat('glass-dark', '#4a3f7a').cylinder(0.019, 0.004, { y: 0.281, segments: 12 }).cylinder(0.017, 0.004, { y: 0.004, segments: 12 }); }); b.mat('metal-painted', DARK).box(0.014, 0.03, 0.016, { y: 0.084, z: -0.02 }).box(0.014, 0.03, 0.016, { y: 0.084, z: -0.12 }); }
  b.anchor('muzzle', [0, 0.062, -end - 0.002]);
}
/** Shoulder tube with a rocket in it. Node `rocket` leaves when it fires. */
export function launcher(b: ModelBuilderApi): void {
  grip(b); b.at({ z: -0.16 }, () => grip(b)); b.mat('metal-painted', '#4f5a3f'); b.at({ y: 0.085, z: 0.55, rx: -Math.PI / 2 }, () => { b.lathe([[0.075, 0], [0.05, 0.09], [0.046, 0.1], [0.046, 1.0], [0.05, 1.01], [0.05, 1.04], [0.042, 1.04], [0.042, 0.95]], { segments: 16, caps: false }); b.mat('wood-dark', WOOD).cylinder(0.052, 0.24, { y: 0.4, segments: 16 }); });
  b.mat('metal-painted', DARK).box(0.02, 0.012, 0.24, { y: 0.028, z: -0.09 }).box(0.01, 0.06, 0.02, { x: 0.02, y: 0.125, z: -0.2 }).box(0.03, 0.03, 0.09, { x: 0.036, y: 0.13, z: -0.04, bevel: 0.004 }); guard(b);
  b.node('rocket', [0, 0.085, -0.45], () => b.at({ rx: -Math.PI / 2 }, () => { b.mat('metal-painted', '#5f6a48').lathe([[0.03, 0], [0.036, 0.05], [0.055, 0.12], [0.055, 0.17], [0.018, 0.3], [0, 0.31]], { segments: 14, caps: false }); if (b.detail) b.mat('metal-painted', '#d8a22c').lathe([[0.0555, 0.13], [0.0555, 0.145]], { segments: 14, caps: false }); })); b.anchor('muzzle', [0, 0.085, -0.49]);
}

/** Weapons by id; `WeaponDef.prop`. */
export const WEAPONS: PropSet = {
  'baseball-bat': held('wooden bat, 0.84 m, thick end up', 0.9, { size: [0.065, 0.84, 0.065], color: '#c79a5c', at: [0, 0.32, 0] }, (b) => { b.mat('wood-light', '#cfa264').lathe([[0, -0.1], [0.024, -0.098], [0.024, -0.088], [0.0135, -0.075], [0.0135, 0.12], [0.02, 0.32], [0.032, 0.56], [0.033, 0.7], [0.026, 0.735], [0, 0.742]], { segments: 14, caps: false }); b.mat('rubber', '#2a2a2e').cylinder(0.0148, 0.19, { y: -0.07, segments: 10, caps: false }); if (b.detail) b.mat(GLAZE, '#a8202c').lathe([[0.0331, 0.6], [0.0334, 0.625]], { segments: 14, caps: false }); }, ['weapon', 'melee']),
  knife: held('kitchen knife, blade up', 0.2, { size: [0.03, 0.32, 0.02], color: '#c9ccd0', at: [0, 0.09, 0] }, (b) => b.at({ rx: Math.PI / 2 }, () => { b.mat('chrome').extrude([[-0.017, -0.055], [0.017, -0.055], [0.017, -0.2], [0.004, -0.25], [-0.017, -0.215]], 0.0022, { y: -0.0011 }); b.mat('wood-dark', '#3a2214').box(0.026, 0.017, 0.12, { y: -0.0085, z: 0.005, round: 0.006 }); b.mat('steel').box(0.03, 0.018, 0.008, { y: -0.009, z: -0.056 }); if (b.detail) for (const z of [-0.03, 0.01, 0.045]) b.cylinder(0.003, 0.0182, { y: -0.0091, z, segments: 6 }); }), ['weapon', 'melee']),
  pistol: held('pistol; node slide, anchor muzzle', 0.9, { size: [0.03, 0.17, 0.18], color: DARK, at: [0, 0, -0.05] }, pistol, ['weapon', 'gun']),
  smg: held('submachine gun; anchor muzzle', 2.6, { size: [0.05, 0.24, 0.6], color: DARK, at: [0, 0, 0] }, smg, ['weapon', 'gun']),
  shotgun: held('pump-action shotgun; node pump, anchor muzzle', 3.4, { size: [0.045, 0.16, 1.06], color: WOOD, at: [0, 0, -0.19] }, shotgun, ['weapon', 'gun']),
  rifle: held('assault rifle; anchor muzzle', 3.6, { size: [0.05, 0.2, 0.95], color: '#3a4038', at: [0, 0.02, -0.14] }, (b) => rifle(b), ['weapon', 'gun']),
  'sniper-rifle': held('hunting rifle with a telescope; anchor muzzle', 5, { size: [0.05, 0.2, 1.14], color: WOOD, at: [0, 0.03, -0.23] }, (b) => rifle(b, { scope: true }), ['weapon', 'gun']),
  launcher: held('shoulder launcher; node rocket, anchor muzzle', 7, { size: [0.11, 0.2, 1.3], color: '#4f5a3f', at: [0, 0.07, -0.1] }, launcher, ['weapon', 'heavy']),
  grenade: held('hand grenade; node pin', 0.4, { size: [0.06, 0.1, 0.06], color: '#4a5a3a' }, (b) => { b.mat('metal-painted', '#4a5a3a').lathe([[0, -0.045], [0.02, -0.043], [0.03, -0.02], [0.03, 0.008], [0.018, 0.03], [0.011, 0.034], [0, 0.034]], { segments: 12, caps: false }); if (b.detail) { b.mat('metal-painted', '#3a4830'); for (const y of [-0.022, -0.006, 0.01]) b.torus(0.029, 0.0022, { y: y - 0.002, segments: 12 }); b.ring(8, 0.0292, () => b.box(0.003, 0.05, 0.003, { y: -0.032 })); } b.mat('steel').cylinder(0.009, 0.018, { y: 0.034, segments: 8 }).tube([[0.004, 0.05, 0], [0.02, 0.048, 0], [0.034, 0.015, 0], [0.033, -0.012, 0]], 0.0035, { segments: 4, elbow: 0.01 }); b.node('pin', [-0.01, 0.043, 0], () => b.mat('chrome').at({ x: -0.013, rx: Math.PI / 2 }, () => b.torus(0.012, 0.0015, { y: -0.0015, segments: 12 }))); }, ['weapon', 'thrown']),
  molotov: held('bottle with a burning rag; anchor flame', 0.6, { size: [0.075, 0.3, 0.075], color: '#5a7a4a', at: [0, 0.04, 0] }, (b) => { b.mat(GLAZE, '#b8862c').cylinder(0.031, 0.11, { y: -0.088, segments: 12 }); b.mat('glass', '#8fc49a').lathe([[0, -0.095], [0.034, -0.095], [0.036, -0.085], [0.036, 0.045], [0.014, 0.095], [0.0135, 0.14], [0.016, 0.145]], { segments: 14, caps: false }); b.mat('fabric', '#e2d6bc').cylinder(0.011, 0.06, { y: 0.115, top: 0.014, segments: 7 }).tube([[0, 0.165, 0], [0.018, 0.18, 0], [0.03, 0.15, 0.006]], 0.0085, { segments: 5, elbow: 0.008 }); b.mat('led-amber', '#ff7a1c').lathe([[0.012, 0.165], [0.021, 0.185], [0.012, 0.215], [0, 0.245]], { segments: 7, caps: false }); b.anchor('flame', [0, 0.19, 0]); }, ['weapon', 'thrown']),
};
