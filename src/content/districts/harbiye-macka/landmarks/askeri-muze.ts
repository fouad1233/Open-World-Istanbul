import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * Mehter ground of the Military Museum in Harbiye: paved court with the janissary band in its half-moon,
 * great bronze cannons and the museum gate. Origin in the middle of the court, −Z looks to the street.
 */
function janissary(b: ModelBuilderApi, robe: string): void {
  b.mat('paint', '#2a2320').box(0.34, 0.45, 0.22);
  b.mat('paint', robe).cylinder(0.32, 1.0, { top: 0.22, segments: 8, y: 0.35 });
  b.mat('paint', '#c9966f').sphere(0.14, { y: 1.38 });
  b.mat('paint', '#f2eee2').cylinder(0.15, 0.5, { top: 0.09, segments: 8, y: 1.62 });
  if (b.detail) {
    b.mat('paint', '#d9a520').cylinder(0.25, 0.1, { segments: 8, y: 0.95 });
    b.mat('paint', '#2a2320').box(0.28, 0.05, 0.08, { y: 1.3, z: -0.13 });
  }
}

function cannon(b: ModelBuilderApi): void {
  b.mat('wood-painted', '#5b3b25').box(1.0, 0.45, 2.6, { y: 0.45 });
  for (const x of [-0.65, 0.65]) b.at({ x, y: 0.55, z: -0.2 }, () => b.at({ rz: Math.PI / 2 }, () => b.mat('iron-black').cylinder(0.55, 0.16, { segments: 14, y: -0.08 })));
  b.at({ y: 1.05, z: 1.2 }, () => b.at({ rx: -Math.PI / 2 + 0.06 }, () => b.mat('paint', '#7a5a32').cylinder(0.34, 3.2, { top: 0.24, segments: 14 }).cylinder(0.31, 0.25, { segments: 14, y: 3.0 })));
  b.collideBox(1.5, 1.3, 3.4);
}

export default {
  build(b) {
    b.mat('limestone', '#cfc6b4').box(30, 0.18, 20);
    b.mat('paint', '#8c2f28').cylinder(6.2, 0.02, { segments: 32, y: 0.18, z: 1 });
    // From far away only the court, the gate and the red of the band remain.
    if (b.lod === 2) {
      b.mat('limestone-pale').box(15, 2.5, 1.4, { y: 5.6, z: 9 }).box(1, 5.6, 1, { x: -6, z: 9 }).box(1, 5.6, 1, { x: 6, z: 9 }).box(1, 9.2, 0.3, { x: -12.5, z: -7 });
      b.mat('paint', '#b3231f').box(9, 1.9, 1.5, { z: 3.5 });
      return;
    }
    // The band stands in a crescent, open towards the listeners.
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI * 0.42 + (i / 12) * Math.PI * 0.84;
      b.at({ x: Math.sin(a) * 7, y: 0.18, z: -2 + Math.cos(a) * 6.5, ry: a }, () => {
        janissary(b, i % 4 === 0 ? '#1f6b46' : '#b3231f');
        if (i % 3 === 0) b.at({ y: 0.95, z: -0.45 }, () => b.at({ rz: Math.PI / 2 }, () => b.mat('paint', '#e8dcc0').cylinder(0.34, 0.45, { segments: 12, y: -0.22 })));
        else if (i % 3 === 1 && b.detail) b.at({ y: 1.3, z: -0.2 }, () => b.at({ rx: -1.9 }, () => b.mat('wood-painted', '#3a2314').cylinder(0.02, 0.55, { top: 0.09, segments: 6 })));
      });
    }
    // The two great kettle drums in front of the leader.
    for (const x of [-0.9, 0.9]) b.at({ x, y: 0.18, z: 2.2 }, () => {
      b.mat('paint', '#7a5a32').cylinder(0.3, 0.7, { top: 0.75, segments: 16 });
      b.mat('paint', '#e8dcc0').cylinder(0.73, 0.05, { segments: 16, y: 0.7 });
    });
    b.at({ y: 0.18, z: 0.6 }, () => janissary(b, '#d9a520'));
    // Horsetail standards and red flags behind the band.
    for (const x of [-8, -5.5, 5.5, 8]) {
      b.mat('wood-painted', '#4a3020').cylinder(0.06, 4.6, { segments: 6, x, z: 5 });
      b.mat('paint', '#7a5a32').sphere(0.18, { x, y: 4.6, z: 5 });
      b.mat('paint', Math.abs(x) > 6 ? '#c11f26' : '#191614').cylinder(0.34, 1.1, { top: 0.06, segments: 9, x, y: 3.35, z: 5 });
    }
    for (const x of [-12.5, 12.5]) {
      b.mat('iron-black').cylinder(0.08, 9, { segments: 8, x, z: -7 });
      b.mat('paint', '#d3161c').box(2.4, 1.5, 0.04, { x: x + 1.25, y: 7.3, z: -7 });
      if (b.detail) b.mat('paint', '#ffffff').torus(0.3, 0.07, { x: x + 1.0, y: 8.05, z: -7.04 });
    }
    for (const x of [-10, 10]) b.at({ x, y: 0.18, z: -6 }, () => cannon(b));
    // Gate of the museum behind the court.
    for (const x of [-6.5, -3.4, 3.4, 6.5]) b.mat('limestone-pale').cylinder(0.45, 5.6, { top: 0.38, segments: 12, x, z: 9 }).collideBox(0.9, 5.6, 0.9, { x, z: 9 });
    b.mat('limestone-pale').box(15, 1.3, 1.4, { y: 5.6, z: 9 }).box(8, 1.2, 1.2, { y: 6.9, z: 9 });
    b.sign('ASKERÎ MÜZE', 7, 0.9, { y: 5.8, z: 8.25, background: '#6e1f1a', color: '#f4e6c0' });
    b.sign('MEHTER · 15.00', 3.4, 0.6, { y: 7.2, z: 8.35, background: '#e8dcc0', color: '#3a2418' });
    b.light([0, 5, -2], { color: '#ffd9a0', intensity: 120, range: 16, when: 'night' });
    b.anchor('photo.1', [0, 0, -9], Math.PI).anchor('stage.1', [0, 0.18, 1], 0);
  },
} satisfies LandmarkBuilder;
