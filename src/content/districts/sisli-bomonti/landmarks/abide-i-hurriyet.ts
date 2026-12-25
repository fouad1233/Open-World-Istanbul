import type { LandmarkBuilder } from '@contracts';

/**
 * Monument of Liberty (1911, Muzaffer Bey): a marble gun barrel aimed at the sky on a three-cornered stepped
 * base, among the graves of those who fell in 1909. Origin under the barrel, −Z is the approach.
 */
const triangle = (r: number): [number, number][] => [0, 1, 2].map((i) => [r * Math.sin((i * Math.PI * 2) / 3), -r * Math.cos((i * Math.PI * 2) / 3)]);

export default {
  build(b) {
    b.mat('limestone', '#c9c1b0').box(22, 0.25, 22).collideBox(22, 0.25, 22);
    for (let k = 0; k < 3; k++) b.solid(() => void b.mat('marble-grey').extrude(triangle(8 - k * 1.3), 0.4, { y: 0.25 + k * 0.4 }));
    b.mat('marble').extrude(triangle(3.4), 2.8, { y: 1.45 }).extrude(triangle(3.8), 0.3, { y: 4.25 });
    b.collideCylinder(2.4, 4.6, {});
    b.cylinder(1.35, 1, { top: 1.1, segments: 20, y: 4.55 });
    b.cylinder(0.95, 7.6, { top: 0.68, segments: 20, y: 5.55 });
    for (const y of [5.7, 8.4, 11]) b.cylinder(1.12 - (y - 5.55) * 0.036, 0.3, { segments: 20, y });
    b.cylinder(0.88, 0.7, { segments: 20, y: 13.15 });
    b.mat('paint', '#1a1a1c').cylinder(0.45, 0.05, { segments: 16, y: 13.86 });
    b.sign('HÜRRİYET-İ EBEDİYE', 3, 0.45, { y: 2.6, z: -1.82, background: '#22483a', color: '#e8cf7a' });
    for (let i = 0; i < 6; i++) for (const x of [-9, 9]) b.mat('marble').box(0.9, 0.3, 2, { x, y: 0.25, z: -7.5 + i * 3 }).box(0.5, 1, 0.14, { x, y: 0.55, z: -6.6 + i * 3 });
    b.balustrade([[-11, 0.25, -3], [-11, 0.25, 11], [11, 0.25, 11], [11, 0.25, -3]], { style: 'bars' });
    b.light([0, 1, -7], { color: '#fff1d0', intensity: 160, range: 20, when: 'night' });
    b.anchor('photo.1', [0, 0, -18], Math.PI).anchor('sit.1', [-7, 0.45, -9], 0);
  },
} satisfies LandmarkBuilder;
