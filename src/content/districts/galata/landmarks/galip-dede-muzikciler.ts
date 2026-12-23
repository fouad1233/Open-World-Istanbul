import type { LandmarkBuilder } from '@contracts';
import { rowHouse, street } from '@kit/houses/index.ts';
import { saz } from '@kit/props/hand/carry.ts';
import { darbuka, drumKit, guitar } from './parts/instruments.ts';

/**
 * The row of narrow music shops on Galip Dede Street, between the Mevlevi lodge and Tünel: one shop, one house.
 * Origin: middle of the row on the map, -Z looks west to the street. Widths follow the plots of the map; shop names are invented.
 */
const FRONT = -4.4;
const PLOTS = [
  { x: -9.8, w: 5, d: 8, floors: 4, color: '#c9b28a', bay: 'narrow', shop: 'MIZRAP SAZ EVİ' },
  { x: -4.4, w: 5.6, d: 8, floors: 4, color: '#9fae9f', bay: 'none', shop: 'AKORT MÜZİK' },
  { x: 1.3, w: 5.6, d: 7, floors: 3, color: '#d8c3a0', bay: 'narrow', shop: 'YOKUŞ GİTAR' },
  { x: 7, w: 5.6, d: 5.4, floors: 3, color: '#b98a6a', bay: 'none', shop: 'ZİL VE TOKMAK' },
  { x: 12.6, w: 5.4, d: 5.4, floors: 2, color: '#d5cdb9', bay: 'none', shop: 'PLAK DOLABI' },
] as const;
const FINISH = ['#b9793a', '#7c2f1d', '#d9b36a', '#20242c', '#3f5f73', '#a8261f'];

export default {
  build(b) {
    street(b, () => {
      PLOTS.forEach((p, i) => b.at(p.x, 0, FRONT + p.d / 2, () => rowHouse(b, { w: p.w, d: p.d, floors: p.floors, color: p.color, bay: p.bay, shop: p.shop, seed: i === 4 ? 61 : 40 + i, wear: 0.35 })));
    });
    if (!b.detail) return;
    PLOTS.forEach((p, i) => {
      // A rail under the fascia carries the instruments; they hang in front of the glass.
      const z = FRONT - 0.34, left = p.x - p.w / 2 + 0.35;
      b.mat('iron-black').box(p.w - 0.7, 0.035, 0.035, { x: p.x, y: 2.62, z }).box(0.03, 0.03, 0.36, { x: left, y: 2.62, z: z + 0.17 }).box(0.03, 0.03, 0.36, { x: left + p.w - 0.7, y: 2.62, z: z + 0.17 });
      const n = i === 3 ? 3 : 6;
      for (let k = 0; k < n; k++) {
        const x = left + 0.25 + ((p.w - 1.2) * k) / (n - 1);
        if (i === 0) b.mat('fabric', '#3a2f28').box(0.03, 0.5, 0.03, { x, y: 2.14, z }).at({ x, y: 2.13, z, rz: Math.PI / 2 }, () => saz(b));
        else b.at(x, 1.57, z, () => guitar(b, FINISH[(i + k) % FINISH.length], i === 1 || (i === 2 && k % 2 === 0)));
      }
    });
    b.at(7.6, 0, FRONT - 1, () => drumKit(b));
    b.at(4.9, 0, FRONT - 0.8, () => { darbuka(b); b.at(0.4, 0, 0.1, () => darbuka(b, '#3c6a78')); b.at(0.15, 0, -0.35, () => darbuka(b, '#a03a2e')); });
    b.at(-11.6, 0, FRONT - 0.7, () => { darbuka(b, '#c08a48'); b.at(0.36, 0, 0.12, () => darbuka(b, '#5d6b3a')); });
    b.anchor('stage.1', [1.2, 0, FRONT - 2.2]).anchor('photo.1', [6.6, 0, FRONT - 3.4], Math.PI);
  },
} satisfies LandmarkBuilder;
