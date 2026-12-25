/** One picture per kind of shop: below what stands in the window, above the wall at the back of the room. Layer 0 holds the cards and posters. */
import { THEMES, type Theme } from '../street/trades.ts';
import { Brush } from './brush.ts';
import * as g from './goods.ts';

export const PICTURE = { width: 640, height: 384, backRows: 160, metres: 3.4 } as const;
export const DISPLAY_HEIGHT = ((PICTURE.height - PICTURE.backRows) / PICTURE.width) * PICTURE.metres, BACK_HEIGHT = 2.5;
/** Opening hours that exist as a printed card, in eight columns. */
export const HOUR_CARDS: ReadonlyArray<readonly [opens: number, closes: number]> = [[7, 0], [8, 20], [9, 19], [9, 21], [10, 22], [10, 0], [16, 3], [0, 24]];
export const POSTERS = ['İNDİRİM\n%50', 'YENİ\nSEZON', 'PAKET\nSERVİS', 'TOPTAN\nPERAKENDE'] as const;

type Paint = (p: Brush) => void;
const DARK = '#3a2618', WHITE = '#e8e8e4', PINE = '#b98a52';
const NUTS = ['#b5793a', '#d8b878', '#7a4a24', '#c9a05a', '#8f3a22', '#e4d3a2'], SPICES = ['#b3261a', '#d99a1c', '#5a2a1a', '#6b7a2a', '#e0b84a', '#8a1f1a'], SWEETS = ['#f3c9d2', '#f4ecd8', '#cfe0a8', '#e8a24a', '#f6f0ea', '#c96a7a'], WINE = ['#1c3a24', '#4a1a1f', '#c9a24a', '#e8eef0', '#16202a'], DRINKS = ['#c8201f', '#1a1a1a', '#e8b20f', '#2f8f45', '#1c6fb8', '#e9eef0'];
const FRUIT = [['#d3311f', 0.034], ['#f08a1c', 0.038], ['#f2cf2e', 0.032], ['#8fbf3a', 0.036], ['#a81e24', 0.036], ['#4a2352', 0.024], ['#3f8a2b', 0.03]] as const;

/** Glass counter with a lit inside. */
function counter(p: Brush, top: string, fill: (a: number, b: number, y: number, h: number) => void, y = p.height, h = 1.05): void {
  p.rect(0, y - h, p.width, h, '#f3efe6').rect(0, y - h * 0.42, p.width, h * 0.42, top);
  fill(0.06, p.width - 0.06, y - h * 0.44, h * 0.42);
  p.rect(0, y - h, p.width, 0.03, '#dfe5e8').rect(0, y - h * 0.44, p.width, 0.02, '#c5cacd');
}

const step: Paint = (p) => void p.rect(0, p.height - 0.1, p.width, 0.1, '#d8d2c6').rect(0, p.height - 0.1, p.width, 0.012, '#fff');
const base = (p: Brush): number => p.height - 0.1;

const DISPLAY: Record<Theme, Paint> = {
  bread: (p) => { counter(p, '#8a5a2c', (a, b, y, h) => g.tray(p, a, b, y, h * 0.8, ['#c98a3a', '#b8722c', '#e0b060'], 0.08)); g.simits(p, 0.2, 1.1, p.height - 1.05, 0.13); g.loaves(p, 1.3, 3.3, p.height - 1.05, 0.13); },
  cakes: (p) => { step(p); p.rect(0, 0.55, p.width, 0.015, '#dfe8ea'); g.cakes(p, 0.08, 3.3, 0.55, 0.42); g.cakes(p, 0.1, 3.3, base(p), 0.4); },
  meat: (p) => { counter(p, '#a8adb0', (a, b, y, h) => g.tray(p, a, b, y, h * 0.75, ['#a8323a', '#c2525a', '#8f2430', '#e6b8a8'], 0.07)); },
  fish: (p) => g.fish(p, 0, p.width, p.height, 0.42),
  fruit: (p) => { p.rect(0, p.height - 0.35, p.width, 0.35, '#2c6b3a'); g.heaps(p, 0.02, p.width, p.height - 0.32, 0.3, FRUIT); },
  nuts: (p) => { p.rect(0, p.height - 0.5, p.width, 0.5, '#6a4424'); for (let i = 0; i < 2; i++) g.heaps(p, 0.02 + i * 0.1, p.width, p.height - 0.1 - i * 0.36, 0.2, NUTS.map((c) => [c, 0.016] as const)); },
  lokum: (p) => { step(p); g.tray(p, 0.05, 3.35, base(p), 0.3, SWEETS, 0.05); p.rect(0, 0.62, p.width, 0.015, '#e8dcc0'); g.jars(p, 0.1, 1.6, 0.62, 0.24, SWEETS); g.packs(p, 1.8, 3.3, 0.62, 0.26, ['#8a1f3a', '#c9a24a', '#16494f', '#f3e6c8']); },
  books: (p) => { step(p); g.covers(p, 0.1, 3.3, base(p), 0.24); p.rect(0, 0.7, p.width, 0.015, '#8a6a42'); g.covers(p, 0.16, 3.25, 0.7, 0.24); },
  phones: (p) => { step(p); g.phones(p, 0.1, 3.3, base(p), 0.2); p.rect(0, 0.72, p.width, 0.012, '#cfe3ea'); g.phones(p, 0.18, 3.2, 0.72, 0.2); },
  clothes: (p) => { step(p); g.dolls(p, 0.12, 3.2, base(p), p.height - 0.14); },
  shoes: (p) => { step(p); for (let i = 0; i < 3; i++) { const y = base(p) - i * 0.34; if (i) p.rect(0, y, p.width, 0.012, '#d5dde0'); g.shoes(p, 0.08 + (i % 2) * 0.1, 3.3, y, 0.2); } },
  jewels: (p) => { step(p); g.velvet(p, 0.06, 3.3, base(p), 0.22, '#e8bd4a'); p.rect(0, 0.72, p.width, 0.012, '#dfe8ea'); g.busts(p, 0.1, 3.3, 0.72, 0.32, '#efc85a'); },
  carpets: (p) => { step(p); for (let i = 0; i < 4; i++) g.carpet(p, 0.06 + i * 0.84, 0.04 + p.r(0, 0.12), 0.72, 0.98); },
  souvenirs: (p) => { step(p); g.lamps(p, 0.05, 3.3, 0, 0.5); for (let i = 0; i < 13; i++) p.ball(0.18 + i * 0.25, base(p) - 0.11, 0.1, 0.1, '#1a4fa8').ball(0.18 + i * 0.25, base(p) - 0.11, 0.062, 0.062, '#f4f7fa').ball(0.18 + i * 0.25, base(p) - 0.11, 0.036, 0.036, '#58b4e6').ball(0.18 + i * 0.25, base(p) - 0.11, 0.017, 0.017, '#0b1424'); },
  hardware: (p) => { step(p); g.tools(p, 0.05, 3.3, base(p), 0.5); p.rect(0, 0.5, p.width, 0.012, '#b9bcbe'); g.packs(p, 0.05, 3.35, 0.5, 0.26); },
  pharmacy: (p) => { step(p); const c = ['#fff', '#d9eef2', '#f2c9d4', '#bfe3cf', '#e9e4f2', '#0f8a7a']; g.bottles(p, 0.1, 1.6, base(p), 0.26, c); g.packs(p, 1.7, 3.3, base(p), 0.24, c); p.rect(0, 0.66, p.width, 0.012, '#d5e6ea'); g.packs(p, 0.1, 3.3, 0.66, 0.22, c); },
  market: (p) => { step(p); g.packs(p, 0.05, 3.35, base(p), 0.3); p.rect(0, 0.66, p.width, 0.012, '#c9ced1'); g.bottles(p, 0.05, 3.35, 0.66, 0.3, DRINKS); },
  cafe: (p) => { p.rect(0, p.height - 0.05, p.width, 0.05, DARK); g.tables(p, p.height, ['#6a452a', '#7a5030', '#54351f']); },
  tables: (p) => g.tables(p, p.height, ['#f4f1e8', '#a8252a', '#f4f1e8', '#2a5a48']),
  doner: (p) => {
    p.rect(0, p.height - 0.8, p.width, 0.8, '#d9dcdd').rect(0, p.height - 0.8, p.width, 0.03, '#fff').rect(0, p.height - 0.35, p.width, 0.05, '#b3121b');
    for (const x of [0.75, 2.5]) { const y = p.height - 0.8; p.rect(x - 0.28, y - 0.36, 0.56, 0.36, '#3a1a10').rect(x - 0.24, y - 0.34, 0.48, 0.32, '#ff7a2a').shape([[x - 0.19, y - 0.36], [x + 0.19, y - 0.36], [x + 0.09, y], [x - 0.09, y]], '#7a3a1a'); for (let i = 0; i < 9; i++) p.line(x - 0.18 + i * 0.01, y - 0.34 + i * 0.037, x + 0.18 - i * 0.01, y - 0.33 + i * 0.037, 0.014, i % 2 ? '#a85a28' : '#5a2410'); p.rect(x - 0.008, y - 0.39, 0.016, 0.39, '#c5c9cc'); }
    g.tray(p, 1.15, 2.1, p.height - 0.78, 0.18, ['#c8401f', '#3f8a2b', '#f0e6cc'], 0.05);
  },
  barber: (p) => { for (const x of [0.75, 2.2]) p.body(x - 0.3, p.height - 0.62, 0.6, 0.2, '#7a1a1e', 0.04).body(x - 0.24, p.height - 1.08, 0.48, 0.52, '#8a1f24', 0.06).body(x - 0.12, p.height - 1.17, 0.24, 0.12, '#8a1f24', 0.03).rect(x - 0.04, p.height - 0.42, 0.08, 0.36, '#cfd4d8').body(x - 0.24, p.height - 0.06, 0.48, 0.06, '#aab0b5', 0.02); },
  office: (p) => { p.rect(0.1, 0.05, 3.2, 0.02, '#c8ccd0'); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) p.rect(0.12 + i * 0.4, 0.1 + j * 0.34, 0.34, 0.27, '#fff').rect(0.14 + i * 0.4, 0.12 + j * 0.34, 0.3, 0.15, p.pick(['#8fb8d8', '#c9b48a', '#a3b88a', '#d8a890'])).rect(0.14 + i * 0.4, 0.29 + j * 0.34, 0.3, 0.05, p.pick(['#b3121b', '#0f3b6b', '#e8a01c'])); },
  garage: (p) => { for (let i = 0; i < 6; i++) p.ball(0.3 + i * 0.56, p.height - 0.3, 0.27, 0.3, '#1b1b1c').ball(0.3 + i * 0.56, p.height - 0.3, 0.13, 0.15, '#9aa0a4').ball(0.3 + i * 0.56, p.height - 0.3, 0.04, 0.05, '#2a2a2a'); },
  flowers: (p) => { step(p); g.flowers(p, 0.05, 3.35, base(p), 0.85); },
  bar: (p) => g.tables(p, p.height, ['#2b1a14', '#3a221a'], '#1f1410'),
  vacant: () => undefined,
};

const wall = (p: Brush, color: string, floor = 1): void => void p.rect(0, 0, p.width, p.height, color).rect(0, p.height - floor, p.width, floor, 'rgba(0,0,0,.12)');
const racks = (goods: (p: Brush, a: number, b: number, y: number, h: number, row: number) => void, rows = 6, back = WHITE, wood = '#d5d7d6'): Paint => (p) => void p.shelves(0.25, p.height, rows, back, wood, (a, b, y, h, row) => goods(p, a, b, y, h, row)).rect(0, 0, p.width, 0.25, back);
const menu = (p: Brush, x: number, title: string, ground = '#1d1d1f'): void => { p.rect(x, 0.35, 0.72, 0.5, ground).text(title, x + 0.36, 0.42, 0.075, '#ffd25a', 0.65); for (let i = 0; i < 5; i++) p.rect(x + 0.05, 0.5 + i * 0.065, p.r(0.25, 0.42), 0.025, '#f4f1e6').rect(x + 0.56, 0.5 + i * 0.065, 0.1, 0.025, '#ffd25a'); };

const BACK: Record<Theme, Paint> = {
  bread: racks((p, a, b, y, h, row) => (row % 2 ? g.simits(p, a, b, y, h * 0.7) : g.loaves(p, a, b, y, h)), 6, '#e9d3a8', PINE),
  cakes: racks((p, a, b, y, h, row) => (row < 3 ? g.packs(p, a, b, y, h, ['#f3dfe2', '#8a2444', '#e9d3a8', '#fff']) : g.tray(p, a, b, y, h, ['#c98a3a', '#e8c890', '#7a4a24'])), 6, '#f7ece6', '#caa882'),
  meat: (p) => { wall(p, '#eef1f1'); for (let x = 0; x < 3.4; x += 0.2) p.rect(x, 0, 0.006, 2.5, '#c9d2d4'); for (let y = 0; y < 2.5; y += 0.2) p.rect(0, y, 3.4, 0.006, '#c9d2d4'); g.meat(p, 0.1, 3.3, 0.5, 1.2); },
  fish: (p) => { wall(p, '#2f7fa8'); for (let y = 0; y < 2.5; y += 0.15) p.rect(0, y, 3.4, 0.006, '#8fc4dc'); menu(p, 0.4, 'GÜNÜN BALIĞI', '#0b3f63'); menu(p, 2, 'TAZE', '#0b3f63'); p.rect(0, 1.5, 3.4, 1, '#e4ebee'); },
  fruit: (p) => { wall(p, '#dfe6cf'); for (let i = 0; i < 4; i++) { const y = 2.5 - i * 0.48; p.rect(0, y - 0.16, 3.4, 0.16, i % 2 ? '#c9a878' : '#b8925c'); g.heaps(p, 0.02, 3.4, y - 0.14, 0.2, FRUIT); } p.row(0.1, 3.2, (x) => { for (let i = 0; i < 7; i++) p.ball(x + 0.05 + (i % 3) * 0.03, 0.25 + i * 0.04, 0.028, 0.03, x % 0.5 < 0.25 ? '#e8d9b0' : '#b3202a'); return 0.28; }); },
  nuts: racks((p, a, b, y, h, row) => (row > 3 ? g.heaps(p, a, b, y, h, SPICES.map((c) => [c, 0.02] as const)) : g.jars(p, a, b, y, h, row % 2 ? SPICES : NUTS)), 6, '#7a5230', DARK),
  lokum: racks((p, a, b, y, h, row) => (row % 2 ? g.jars(p, a, b, y, h, SWEETS) : g.packs(p, a, b, y, h, ['#8a1f3a', '#c9a24a', '#16494f', '#f3e6c8', '#d9447a'])), 6, '#5a2430', '#c9a24a'),
  books: racks((p, a, b, y, h) => g.books(p, a, b, y, h), 7, '#5a3c22', PINE),
  phones: (p) => { wall(p, '#dfe8f2'); for (let x = 0; x < 3.4; x += 0.07) p.rect(x, 0.3, 0.004, 1.5, '#a8b4c0'); g.blisters(p, 0.05, 3.35, 1.72, 1.4); counter(p, '#2b5a9a', (a, b, y, h) => g.phones(p, a, b, y, h)); },
  clothes: (p) => { wall(p, '#ece7dd'); g.hangers(p, 0.1, 3.3, 1.35, 0.95); g.hangers(p, 0.1, 3.3, 2.4, 0.95); p.rect(0, 0, 3.4, 0.36, '#f7f4ee'); },
  shoes: racks((p, a, b, y, h) => g.shoes(p, a, b, y, h), 8, '#f0ece4', '#cbb692'),
  jewels: racks((p, a, b, y, h, row) => (row % 2 ? g.velvet(p, a, b, y, h, '#e8bd4a') : g.busts(p, a, b, y, h, '#efc85a')), 6, '#2a1218', '#c9a24a'),
  carpets: (p) => { wall(p, '#6a4a34'); for (let i = 0; i < 4; i++) g.carpet(p, 0.04 + i * 0.85, 0.12, 0.78, 1.5); for (let i = 0; i < 9; i++) p.body(0, 1.72 + i * 0.09, 3.4, 0.085, p.pick(['#8e1b22', '#1f3a63', '#a8502a', '#d8c496', '#5a1a2a']), 0.03); },
  souvenirs: (p) => { p.shelves(0.75, p.height, 4, '#e6d3b0', PINE, (a, b, y, h, row) => (row % 2 ? g.packs(p, a, b, y, h) : p.row(a, b, (x) => { const c = p.pick(['#1f6fb5', '#1a8a8a', '#c8281e', '#f2efe6']); p.ball(x + 0.12, y - h * 0.45, 0.11, h * 0.44, c).ball(x + 0.12, y - h * 0.45, 0.06, h * 0.24, '#f7f4ea').ball(x + 0.12, y - h * 0.45, 0.03, h * 0.12, '#c8281e'); return 0.25; }))); p.rect(0, 0, 3.4, 0.75, '#8a6a4a'); g.lamps(p, 0.05, 3.3, 0, 0.6); },
  hardware: racks((p, a, b, y, h, row) => (row % 2 ? g.tools(p, a, b, y, h) : g.packs(p, a, b, y, h)), 6, '#c9ccca', '#8f979c'),
  pharmacy: racks((p, a, b, y, h) => g.packs(p, a, b, y, h, ['#fff', '#d9eef2', '#f2d2da', '#bfe3cf', '#1c6fb8', '#e8b20f', '#f7f7f7']), 7, '#f4f7f7', '#dfe6e8'),
  market: racks((p, a, b, y, h, row) => (row === 2 || row === 4 ? g.bottles(p, a, b, y, h, DRINKS) : g.packs(p, a, b, y, h)), 6, '#eceeed', '#c5cacc'),
  cafe: (p) => { wall(p, '#6a4a36'); for (let x = 0; x < 3.4; x += 0.24) for (let y = 0; y < 1.4; y += 0.08) p.rect(x + (Math.round(y / 0.08) % 2) * 0.12, y, 0.232, 0.073, p.pick(['#8a4a34', '#94523a', '#7c402c'])); menu(p, 0.3, 'KAHVE'); menu(p, 1.15, 'TATLI'); p.rect(2.1, 0.75, 1.2, 0.04, PINE); g.bottles(p, 2.15, 3.2, 0.75, 0.3, WINE); p.rect(0, 1.45, 3.4, 1.05, '#3a2a20').rect(0, 1.42, 3.4, 0.05, PINE).body(0.5, 1.02, 0.7, 0.4, '#b9bec2', 0.03).rect(0.56, 1.1, 0.58, 0.14, '#2a2c2e'); g.cakes(p, 1.5, 3.2, 1.42, 0.3); },
  tables: (p) => { wall(p, '#e6d6b8'); p.rect(0, 1.4, 3.4, 1.1, '#7a5434'); for (const x of [0.3, 1.4, 2.5]) p.rect(x, 0.5, 0.6, 0.45, DARK).rect(x + 0.04, 0.54, 0.52, 0.37, p.pick(['#7fa6bf', '#b8a070', '#8a9a72'])).shape([[x + 0.04, 0.91], [x + 0.2, 0.68], [x + 0.34, 0.8], [x + 0.56, 0.7], [x + 0.56, 0.91]], '#4a5a5f'); g.tables(p, 2.5, ['#f4f1e8', '#a8252a']); },
  doner: (p) => { wall(p, '#efe6d6'); p.rect(0, 0, 3.4, 0.3, '#b3121b'); menu(p, 0.2, 'DÖNER', '#7a1210'); menu(p, 1.05, 'KEBAP', '#7a1210'); menu(p, 1.9, 'İÇECEK', '#7a1210'); p.body(2.75, 0.4, 0.6, 1.9, '#c8201f', 0.02).rect(2.8, 0.55, 0.5, 1.6, '#dfeaf0'); for (let i = 0; i < 4; i++) g.bottles(p, 2.82, 3.28, 0.92 + i * 0.4, 0.3, DRINKS); g.tables(p, 2.5, ['#c9c2b2', '#a8252a']); },
  barber: (p) => { wall(p, '#dfe3e6'); p.rect(0, 1.42, 3.4, 0.05, '#3a2a20'); for (const x of [0.3, 1.75]) p.rect(x, 0.35, 1.2, 1, '#3a2a20').rect(x + 0.05, 0.4, 1.1, 0.9, '#a9c2cc').shape([[x + 0.1, 1.3], [x + 0.5, 0.4], [x + 0.75, 0.4], [x + 0.35, 1.3]], '#cfe0e6'); g.bottles(p, 0.35, 3.1, 1.42, 0.2, ['#1c6fb8', '#e8b20f', '#fff', '#2f8f45', '#1a1a1a']); },
  office: (p) => { wall(p, '#e4e8ea'); p.rect(0.4, 0.4, 1.1, 0.8, '#fff').shape([[0.5, 1.1], [0.8, 0.7], [1, 0.85], [1.4, 0.5], [1.4, 1.1]], '#7fb0cc'); p.rect(2, 0.5, 1.1, 0.6, '#1d3f73').rect(0, 1.5, 3.4, 0.05, PINE).rect(0, 1.55, 3.4, 0.95, '#8a6a48'); for (const x of [0.6, 2.1]) p.body(x, 1.12, 0.5, 0.34, '#1b1d20', 0.01).rect(x + 0.02, 1.14, 0.46, 0.28, '#5aa0c8'); g.books(p, 1.2, 2, 1.5, 0.28); },
  garage: (p) => { wall(p, '#9aa0a2'); p.rect(0, 0, 3.4, 1.2, '#c4c6c2'); g.tools(p, 0.1, 3.2, 1.1, 0.6); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) p.ball(0.4 + i * 0.64, 2.2 - j * 0.62, 0.29, 0.3, '#19191a').ball(0.4 + i * 0.64, 2.2 - j * 0.62, 0.15, 0.16, '#6a7074'); },
  flowers: (p) => { wall(p, '#c5d3bf'); for (let i = 0; i < 3; i++) { p.rect(0, 0.85 + i * 0.8, 3.4, 0.04, PINE); g.flowers(p, 0.05, 3.35, 0.85 + i * 0.8, 0.62); } },
  bar: racks((p, a, b, y, h, row) => (row > 3 ? p.rect(a, y - h, b - a, h, '#2a1712') : g.bottles(p, a, b, y, h, WINE)), 6, '#3a1c18', '#6a3a22'),
  vacant: (p) => { wall(p, '#8f8a80'); p.rect(0, 1.9, 3.4, 0.6, '#6a655c'); },
};

function extras(c: OffscreenCanvasRenderingContext2D): void {
  // Pixels: eight hour cards of 80 x 120, then AÇIK and KAPALI (160 x 80), then four posters (160 x 160).
  const text = (t: string, x: number, y: number, size: number, color: string, w: number): void => { c.font = `700 ${size}px Arial, "Liberation Sans", sans-serif`; c.fillStyle = color; c.fillText(t, x, y, w); };
  const box = (x: number, y: number, w: number, h: number, color: string): void => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const hour = (h: number): string => `${String(h % 24).padStart(2, '0')}:00`;
  HOUR_CARDS.forEach(([a, b], i) => {
    const x = i * 80;
    box(x, 0, 80, 120, '#fbfaf5'); box(x, 0, 80, 34, i % 2 ? '#b3121b' : '#16305a');
    text('ÇALIŞMA', x + 40, 11, 13, '#fff', 72); text('SAATLERİ', x + 40, 25, 13, '#fff', 72);
    if (b - a >= 24) { text('7 GÜN', x + 40, 60, 21, '#111', 72); text('24 SAAT', x + 40, 88, 21, '#b3121b', 72); }
    else { text(hour(a), x + 40, 52, 23, '#111', 72); text('–', x + 40, 68, 16, '#111', 72); text(hour(b), x + 40, 86, 23, '#111', 72); text('Pazar açığız', x + 40, 109, 11, '#555', 72); }
  });
  for (const [i, t, bg] of [[0, 'AÇIK', '#12803c'], [1, 'KAPALI', '#b3121b']] as const) { box(i * 160, 128, 160, 80, '#fff'); box(i * 160 + 5, 133, 150, 70, bg); text(t, i * 160 + 80, 170, 42, '#fff', 138); }
  const looks = [['#c8101c', '#fff'], ['#111', '#fff'], ['#f3b61c', '#141414'], ['#0f4f9a', '#fff']] as const;
  POSTERS.forEach((t, i) => { box(i * 160, 224, 160, 160, looks[i]![0]); t.split('\n').forEach((l, k) => text(l, i * 160 + 80, 268 + k * 68, i === 0 && k ? 66 : 40, looks[i]![1], 146)); });
}

export function paintWindows(scale: number): { width: number; height: number; layers: number; data: Uint8Array<ArrayBuffer> } {
  const width = Math.round(PICTURE.width * scale), height = Math.round(PICTURE.height * scale), layers = THEMES.length + 1, data = new Uint8Array(width * height * 4 * layers);
  const canvas = new OffscreenCanvas(width, height), c = canvas.getContext('2d', { willReadFrequently: true })!, m = PICTURE.metres;
  for (let i = 0; i < layers; i++) {
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, PICTURE.width, PICTURE.height);
    if (!i) extras(c);
    else {
      const theme = THEMES[i - 1]!, px = (PICTURE.width / m) * scale;
      for (const [paint, h, y0, rows] of [[BACK[theme], BACK_HEIGHT, 0, PICTURE.backRows], [DISPLAY[theme], DISPLAY_HEIGHT, PICTURE.backRows, PICTURE.height - PICTURE.backRows]] as const) {
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.beginPath();
        c.rect(0, y0 * scale, width, rows * scale);
        c.clip();
        c.setTransform(px, 0, 0, (rows / h) * scale, 0, y0 * scale);
        paint(new Brush(c, m, h, `${theme}${y0}`));
        c.restore();
      }
    }
    data.set(c.getImageData(0, 0, width, height).data, i * width * height * 4);
  }
  return { width, height, layers, data };
}
