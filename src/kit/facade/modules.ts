/** The bays every facade is made of, painted once at start. Add a bay here, then use it in `STYLE_BAYS`. */
import { FacadePainter, LAYER_SIZE, type HeadShape, type Stuff } from './painter.ts';
import { STYLES, type WallStyle } from './types.ts';

interface Bay {
  /** Real size of the picture in metres. */
  w: number;
  h: number;
  /** Metres from the wall face to the glass. */
  depth: number;
  paint(p: FacadePainter): void;
}

interface Sash { cols?: number; rows?: number; depth?: number; frame?: number; bar?: number; head?: HeadShape; /** Height of a fixed light above a bar. */ transom?: number; swing?: number }

/** Glazed opening: glass at the back, frame and bars a little in front of it. */
function sash(p: FacadePainter, x0: number, y0: number, x1: number, y1: number, o: Sash = {}): void {
  const { cols = 2, rows = 1, depth = 0.14, frame = 0.065, bar = 0.05, head = 'rect', transom = 0 } = o, front = 0.05 - depth;
  p.rect(x0, y0, x1, y1, { h: front, of: 'joinery', head }).rect(x0 + frame, y0 + frame, x1 - frame, y1 - frame, { h: -depth, of: 'glass', head });
  const top = y1 - transom;
  if (transom) p.rect(x0, top - bar, x1, top + bar * 0.6, { h: front, of: 'joinery' });
  for (let i = 1; i < cols; i++) {
    const x = x0 + ((x1 - x0) * i) / cols;
    p.rect(x - bar, y0, x + bar, top, { h: front + 0.01, of: 'joinery', head }).rect(x - 0.006, y0 + 0.05, x + 0.006, top - 0.05, { h: front - 0.02, shade: 0.55 }).rect(x - bar, y0 + 0.02, x - bar + 0.012, top, { shade: 0.85 });
  }
  for (let j = 1; j < rows; j++) {
    const y = y0 + ((top - y0) * j) / rows;
    p.rect(x0 + frame, y - bar * 0.55, x1 - frame, y + bar * 0.55, { h: front, of: 'joinery', head });
  }
  // Rubber joint between frame and wall.
  p.rect(x0, y0, x0 + 0.014, y1, { shade: 0.6 }).rect(x1 - 0.014, y0, x1, y1, { shade: 0.6 }).rect(x0, y0, x1, y0 + 0.014, { shade: 0.6 });
}

const sill = (p: FacadePainter, x0: number, x1: number, y: number, out = 0.07, of: Stuff = 'trim'): FacadePainter => p.rect(x0 - 0.06, y - 0.055, x1 + 0.06, y, { h: out, of });

function surround(p: FacadePainter, x0: number, y0: number, x1: number, y1: number, w: number, h = 0.045, head: HeadShape = 'rect'): void {
  p.rect(x0 - w, y0, x1 + w, y1 + w, { h, of: 'trim', head }).rect(x0 - w + 0.035, y0, x1 + w - 0.035, y1 + w - 0.035, { h: h * 0.6, of: 'trim', head });
}

/** Cornice on consoles above a window. */
function hood(p: FacadePainter, x0: number, x1: number, y: number): void {
  for (const x of [x0 - 0.12, x1 + 0.02]) p.rect(x, y - 0.32, x + 0.1, y, { h: 0.1, of: 'trim' }).rect(x + 0.02, y - 0.3, x + 0.08, y - 0.2, { h: 0.06, shade: 0.85 });
  p.rect(x0 - 0.18, y, x1 + 0.18, y + 0.06, { h: 0.09, of: 'trim' }).rect(x0 - 0.22, y + 0.06, x1 + 0.22, y + 0.13, { h: 0.16, of: 'trim' });
}

function bars(p: FacadePainter, x0: number, y0: number, x1: number, y1: number, step: number, bar = 0.018): void {
  for (let x = x0 + step / 2; x < x1; x += step) p.rect(x - bar / 2, y0, x + bar / 2, y1, { h: 0.06, of: 'joinery', shade: 0.35 });
  for (const y of [y0, (y0 + y1) / 2, y1]) p.rect(x0, y - bar, x1, y + bar, { h: 0.065, of: 'joinery', shade: 0.35 });
}

/** Balcony seen from the front, for views from afar; near the player it is real. */
function balcony(p: FacadePainter, x0: number, x1: number, kind: 'bars' | 'solid' | 'glass'): void {
  p.rect(x0, 1.0, x1, 2.7, { shade: 0.72 });
  if (kind === 'solid') p.rect(x0, 0, x1, 1.0, { h: 0.17, of: 'wall', shade: 1 }).rect(x0, 0.94, x1, 1.02, { h: 0.18, of: 'trim' });
  else if (kind === 'glass') p.rect(x0, 0.12, x1, 1.02, { h: 0.12, of: 'glass', shade: 1.1 }).rect(x0, 1.0, x1, 1.05, { h: 0.17, of: 'joinery' });
  else {
    p.rect(x0, 0.12, x1, 1.0, { shade: 0.6 });
    bars(p, x0, 0.12, x1, 1.0, 0.13, 0.03);
  }
  p.rect(x0, 0, x1, 0.13, { h: 0.18, of: 'trim' });
}

function balconyDoor(p: FacadePainter): void {
  sash(p, -0.95, 0.12, -0.12, 2.3, { cols: 1, rows: 1 });
  p.rect(-0.88, 0.16, -0.19, 0.78, { h: -0.1, of: 'joinery' }).rect(-0.8, 0.24, -0.27, 0.7, { h: -0.115 });
  sash(p, -0.12, 0.95, 1.05, 2.3, { cols: 1 });
  sill(p, -0.1, 1.05, 0.95, 0.05);
}

function shutters(p: FacadePainter, x0: number, x1: number, y0: number, y1: number, w: number): void {
  for (const x of [x0 - w - 0.02, x1 + 0.02]) {
    p.rect(x, y0, x + w, y1, { h: 0.045, of: 'joinery' });
    for (let y = y0 + 0.07; y < y1 - 0.08; y += 0.05) p.rect(x + 0.05, y, x + w - 0.05, y + 0.025, { h: 0.02, shade: 0.72 });
  }
}

/** Board for the shop sign and the box of the roller shutter. */
function fascia(p: FacadePainter, x0: number, x1: number, y0: number, y1: number): void {
  p.rect(x0, y0, x1, y1, { h: 0.1, of: 'trim', shade: 0.9 }).rect(x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, { h: 0.085, shade: 0.96 }).rect(x0, y0 - 0.12, x1, y0, { h: 0.06, of: 'joinery', shade: 0.7 });
}

function slats(p: FacadePainter, x0: number, y0: number, x1: number, y1: number, step: number, h: number, dark = 0.78): void {
  p.rect(x0, y0, x1, y1, { h, of: 'joinery' });
  for (let y = y0; y < y1; y += step) p.rect(x0, y, x1, y + step * 0.28, { h: h - 0.02, shade: dark });
}

const bay = (w: number, h: number, depth: number, paint: Bay['paint']): Bay => ({ w, h, depth, paint });

const BAYS = {
  blank: bay(3, 3, 0.1, () => {}),
  /* 1950-90 flats */
  'flat-window': bay(3.2, 3, 0.14, (p) => { sash(p, -0.72, 0.95, 0.72, 2.32); sill(p, -0.72, 0.72, 0.95); }),
  'flat-wide': bay(3.2, 3, 0.14, (p) => { sash(p, -1.1, 0.9, 1.1, 2.32, { cols: 3 }); sill(p, -1.1, 1.1, 0.9); }),
  'flat-small': bay(3.2, 3, 0.12, (p) => { sash(p, -0.34, 1.45, 0.34, 2.2, { cols: 1 }); sill(p, -0.34, 0.34, 1.45, 0.04); }),
  'flat-narrow': bay(3.2, 3, 0.12, (p) => { sash(p, -0.36, 0.95, 0.36, 2.3, { cols: 1 }); sill(p, -0.36, 0.36, 0.95, 0.04); }),
  'flat-ac': bay(3.2, 3, 0.14, (p) => {
    sash(p, -0.72, 0.95, 0.72, 2.32); sill(p, -0.72, 0.72, 0.95);
    p.rect(-0.1, 0.2, 0.75, 0.76, { h: 0.18, of: 'trim', shade: 1.15 }).disc(0.16, 0.48, 0.21, { h: 0.12, shade: 0.35 });
  }),
  'flat-door': bay(3.2, 3, 0.14, balconyDoor),
  'flat-far-bars': bay(3.2, 3, 0.14, (p) => { balconyDoor(p); balcony(p, -1.35, 1.35, 'bars'); }),
  'flat-far-solid': bay(3.2, 3, 0.14, (p) => { balconyDoor(p); balcony(p, -1.35, 1.35, 'solid'); }),
  'flat-stair': bay(3.2, 3, 0.1, (p) => {
    for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) p.rect(-0.4 + i * 0.2, 0.45 + j * 0.2, -0.22 + i * 0.2, 0.63 + j * 0.2, { h: -0.06, of: 'glass', shade: 1.2 });
  }),
  /* new estates */
  'estate-window': bay(3.6, 3.1, 0.18, (p) => { sash(p, -0.95, 0.5, 0.95, 2.5, { cols: 2, depth: 0.18 }); p.rect(-0.9, 0.5, 0.9, 0.55, { h: -0.12, of: 'joinery' }); sill(p, -0.95, 0.95, 0.5, 0.03, 'joinery'); }),
  'estate-wide': bay(3.6, 3.1, 0.18, (p) => sash(p, -1.35, 0.14, 1.35, 2.55, { cols: 3, depth: 0.18 })),
  'estate-far': bay(3.6, 3.1, 0.18, (p) => { sash(p, -1.35, 0.14, 1.35, 2.55, { cols: 3, depth: 0.18 }); balcony(p, -1.6, 1.6, 'glass'); }),
  /* stone and stucco, 1880-1930 */
  'lev-flat': bay(2.4, 3.7, 0.22, (p) => {
    surround(p, -0.55, 0.85, 0.55, 3.05, 0.16); hood(p, -0.55, 0.55, 3.24);
    sash(p, -0.55, 0.85, 0.55, 3.05, { depth: 0.22, transom: 0.55, frame: 0.055, bar: 0.04 });
    sill(p, -0.62, 0.62, 0.85, 0.12); p.rect(-0.62, 0.3, 0.62, 0.72, { h: 0.03, of: 'trim' }).rect(-0.54, 0.38, 0.54, 0.64, { h: 0.005, of: 'wall' });
  }),
  'lev-arch': bay(2.4, 3.7, 0.22, (p) => {
    surround(p, -0.55, 0.85, 0.55, 3.2, 0.18, 0.05, 'round');
    p.rect(-0.09, 3.1, 0.09, 3.5, { h: 0.12, of: 'trim' }).rect(-0.8, 2.55, -0.55, 2.67, { h: 0.09, of: 'trim' }).rect(0.55, 2.55, 0.8, 2.67, { h: 0.09, of: 'trim' });
    sash(p, -0.55, 0.85, 0.55, 3.2, { depth: 0.22, transom: 0.6, frame: 0.055, bar: 0.04, head: 'round' }); sill(p, -0.62, 0.62, 0.85, 0.12);
  }),
  'lev-door': bay(2.4, 3.7, 0.22, (p) => {
    surround(p, -0.6, 0, 0.6, 3.05, 0.16); hood(p, -0.6, 0.6, 3.24);
    sash(p, -0.6, 0.06, 0.6, 3.05, { depth: 0.22, transom: 0.5, frame: 0.055, bar: 0.045 });
    for (const x of [-0.53, 0.06]) p.rect(x, 0.12, x + 0.47, 0.85, { h: -0.17, of: 'joinery' }).rect(x + 0.08, 0.2, x + 0.39, 0.77, { h: -0.19 });
  }),
  'lev-far': bay(2.4, 3.7, 0.22, (p) => {
    surround(p, -0.6, 0, 0.6, 3.05, 0.16); hood(p, -0.6, 0.6, 3.24); sash(p, -0.6, 0.06, 0.6, 3.05, { depth: 0.22, transom: 0.5 });
    bars(p, -1, 0.14, 1, 1.0, 0.12, 0.03); p.rect(-1.05, 0, 1.05, 0.14, { h: 0.18, of: 'trim' });
  }),
  /* painted timber and row houses */
  'timber-sash': bay(2.2, 3.1, 0.1, (p) => {
    surround(p, -0.44, 0.78, 0.44, 2.5, 0.12, 0.05); p.rect(-0.64, 2.62, 0.64, 2.7, { h: 0.11, of: 'trim' });
    sash(p, -0.44, 0.78, 0.44, 2.5, { cols: 2, rows: 2, depth: 0.1, frame: 0.05, bar: 0.03 }); sill(p, -0.5, 0.5, 0.78, 0.09);
  }),
  'timber-shutters': bay(2.2, 3.1, 0.1, (p) => {
    surround(p, -0.44, 0.78, 0.44, 2.5, 0.1, 0.04); sash(p, -0.44, 0.78, 0.44, 2.5, { cols: 2, rows: 3, depth: 0.1, frame: 0.05, bar: 0.03 });
    shutters(p, -0.54, 0.54, 0.78, 2.5, 0.42); sill(p, -0.5, 0.5, 0.78, 0.09);
  }),
  'timber-narrow': bay(2.2, 3.1, 0.08, (p) => { surround(p, -0.24, 0.78, 0.24, 2.5, 0.07, 0.04); sash(p, -0.24, 0.78, 0.24, 2.5, { cols: 1, rows: 2, depth: 0.08, frame: 0.04, bar: 0.03 }); sill(p, -0.26, 0.26, 0.78, 0.07); }),
  'row-window': bay(2.2, 3.1, 0.16, (p) => {
    surround(p, -0.48, 0.8, 0.48, 2.45, 0.13, 0.04, 'segment'); p.rect(-0.08, 2.4, 0.08, 2.68, { h: 0.08, of: 'trim' });
    sash(p, -0.48, 0.8, 0.48, 2.45, { cols: 2, depth: 0.16, transom: 0.42, frame: 0.05, bar: 0.035, head: 'segment' }); sill(p, -0.54, 0.54, 0.8, 0.09);
  }),
  'row-flat': bay(2.2, 3.1, 0.16, (p) => { surround(p, -0.48, 0.8, 0.48, 2.4, 0.11, 0.035); sash(p, -0.48, 0.8, 0.48, 2.4, { cols: 2, depth: 0.16, frame: 0.05, bar: 0.035 }); sill(p, -0.54, 0.54, 0.8, 0.08); }),
  /* stone and brick */
  'otto-upper': bay(3, 4.2, 0.3, (p) => {
    p.rect(-0.8, 1.7, 0.8, 3.5, { h: 0.02, of: 'trim', head: 'pointed' }).rect(-0.62, 1.7, 0.62, 3.28, { h: -0.03, of: 'wall', head: 'pointed' });
    p.rect(-0.45, 1.8, 0.45, 3.1, { h: -0.3, of: 'glass', head: 'pointed' });
    for (let x = -0.36; x < 0.45; x += 0.18) for (let y = 1.9; y < 3.1; y += 0.18) p.disc(x, y, 0.105, { h: -0.24, of: 'trim', shade: 0.8 }).disc(x, y, 0.07, { h: -0.3, of: 'glass' });
  }),
  'otto-lower': bay(3, 4.2, 0.3, (p) => {
    p.rect(-0.95, 2.85, 0.95, 3.75, { h: 0.02, of: 'trim', head: 'pointed' }).rect(-0.75, 2.85, 0.75, 3.5, { h: -0.04, of: 'wall', head: 'pointed' });
    p.rect(-0.85, 0.75, 0.85, 2.85, { h: 0.03, of: 'trim' }).rect(-0.62, 0.95, 0.62, 2.65, { h: -0.3, of: 'glass' });
    for (let x = -0.46; x < 0.5; x += 0.23) p.rect(x - 0.014, 0.95, x + 0.014, 2.65, { h: -0.08, of: 'joinery', shade: 0.4 });
    for (let y = 1.15; y < 2.6; y += 0.24) p.rect(-0.62, y - 0.014, 0.62, y + 0.014, { h: -0.07, of: 'joinery', shade: 0.4 });
  }),
  'otto-door': bay(3.4, 4.4, 0.34, (p) => {
    p.rect(-1.35, 0, 1.35, 4.2, { h: 0.05, of: 'trim' }).rect(-1.05, 0, 1.05, 3.75, { h: 0.02, of: 'wall', shade: 0.95, head: 'pointed' }).rect(-0.85, 0, 0.85, 3.3, { h: -0.3, of: 'joinery', shade: 0.8, head: 'round' });
    for (const x of [-0.78, 0.04]) for (const y of [0.2, 1.05, 1.9]) p.rect(x, y, x + 0.74, y + 0.72, { h: -0.27 }).rect(x + 0.1, y + 0.1, x + 0.64, y + 0.62, { h: -0.3, shade: 0.75 });
  }),
  /* work */
  'office-strip': bay(3.2, 3.5, 0.12, (p) => {
    p.rect(-1.6, 0.85, 1.6, 2.75, { h: -0.12, of: 'glass' });
    for (let x = -1.6; x <= 1.6; x += 0.8) p.rect(x - 0.035, 0.85, x + 0.035, 2.75, { h: -0.03, of: 'joinery' });
    p.rect(-1.6, 0.82, 1.6, 0.9, { h: 0.02, of: 'joinery' }).rect(-1.6, 2.7, 1.6, 2.78, { h: 0.02, of: 'joinery' }).rect(-1.6, 2.1, 1.6, 2.14, { h: -0.05, of: 'joinery' });
  }),
  'office-punch': bay(3.2, 3.5, 0.2, (p) => { sash(p, -1.05, 0.75, 1.05, 2.75, { cols: 2, depth: 0.2, transom: 0.5 }); sill(p, -1.05, 1.05, 0.75, 0.04); }),
  tower: bay(3.2, 3.8, 0.05, (p) => {
    p.rect(-1.6, 0, 1.6, 3.8, { h: -0.05, of: 'glass' }).rect(-1.6, 0, 1.6, 0.85, { h: -0.03, of: 'wall', shade: 0.75 });
    for (const x of [-1.6, -0.53, 0.53, 1.6]) p.rect(x - 0.03, 0, x + 0.03, 3.8, { h: 0.04, of: 'joinery' });
    for (const y of [0, 0.85]) p.rect(-1.6, y - 0.025, 1.6, y + 0.035, { h: 0.02, of: 'joinery' });
  }),
  lobby: bay(3.4, 5, 0.12, (p) => {
    p.rect(-1.7, 0.1, 1.7, 4.2, { h: -0.12, of: 'glass' });
    for (const x of [-1.66, 0, 1.66]) p.rect(x - 0.05, 0, x + 0.05, 4.2, { h: 0, of: 'joinery' });
    for (const y of [0.05, 2.4, 4.2]) p.rect(-1.7, y - 0.05, 1.7, y + 0.05, { h: 0, of: 'joinery' });
    p.rect(-1.7, 4.25, 1.7, 5, { h: 0.05, of: 'trim' });
  }),
  'rough-window': bay(3, 2.7, 0.12, (p) => { p.rect(-0.7, 0.75, 0.7, 2.15, { h: 0.012, of: 'trim', shade: 0.85 }); sash(p, -0.58, 0.88, 0.58, 2.05, { frame: 0.05, bar: 0.035 }); sill(p, -0.62, 0.62, 0.88, 0.05); }),
  'mill-window': bay(5, 5.2, 0.12, (p) => { sash(p, -1.9, 2.5, 1.9, 4.3, { cols: 7, rows: 3, depth: 0.12, frame: 0.05, bar: 0.022 }); sill(p, -1.9, 1.9, 2.5, 0.05); }),
  gate: bay(5, 5.4, 0.2, (p) => { p.rect(-2.05, 0, 2.05, 4.45, { h: 0.03, of: 'trim' }); slats(p, -1.9, 0, 1.9, 4.3, 0.12, -0.16); }),
  panels: bay(5.2, 5, 0.05, (p) => { for (const y of [0, 1.66, 3.33]) p.rect(-2.6, y, 2.6, y + 0.025, { h: -0.03, shade: 0.55 }); for (const x of [-1.3, 0, 1.3, 2.59]) p.rect(x, 0, x + 0.025, 5, { h: -0.03, shade: 0.55 }); }),
  'civic-tall': bay(2.9, 4, 0.24, (p) => { surround(p, -0.68, 0.85, 0.68, 3.2, 0.17); sash(p, -0.68, 0.85, 0.68, 3.2, { cols: 2, depth: 0.24, transom: 0.7 }); sill(p, -0.76, 0.76, 0.85, 0.1); p.rect(-0.95, 3.4, 0.95, 3.52, { h: 0.13, of: 'trim' }); }),
  'school-wide': bay(3.2, 3.6, 0.14, (p) => { sash(p, -1.2, 0.95, 1.2, 2.85, { cols: 3, transom: 0.55 }); sill(p, -1.2, 1.2, 0.95, 0.06); }),
  'villa-window': bay(3, 3.1, 0.16, (p) => { surround(p, -0.62, 0.85, 0.62, 2.35, 0.1, 0.03); sash(p, -0.62, 0.85, 0.62, 2.35, { depth: 0.16 }); shutters(p, -0.74, 0.74, 0.85, 2.4, 0.5); sill(p, -0.62, 0.62, 0.85, 0.08); }),
  /* ground floors */
  shop: bay(3.6, 3.4, 0.1, (p) => {
    p.rect(-1.7, 0, 1.7, 2.55, { h: -0.1, of: 'glass' }).rect(-1.7, 0, 0.55, 0.42, { h: -0.04, of: 'trim', shade: 0.8 }).rect(-1.7, 0.4, 0.55, 0.47, { h: -0.02, of: 'joinery' });
    for (const x of [-1.7, -0.6, 0.55, 1.62]) p.rect(x, 0, x + 0.07, 2.55, { h: -0.03, of: 'joinery' });
    p.rect(-1.7, 2.1, 1.7, 2.16, { h: -0.04, of: 'joinery' }).rect(0.62, 0, 1.62, 0.1, { h: -0.05, of: 'joinery' }).rect(0.74, 0.95, 0.77, 1.35, { h: 0, of: 'joinery', shade: 1.2 });
    fascia(p, -1.75, 1.75, 2.62, 3.25);
  }),
  shutter: bay(3.6, 3.4, 0.1, (p) => { slats(p, -1.7, 0, 1.7, 2.58, 0.09, -0.06, 0.8); p.rect(-1.7, 0, 1.7, 0.08, { h: -0.03, of: 'joinery', shade: 0.6 }); fascia(p, -1.75, 1.75, 2.62, 3.25); }),
  cafe: bay(3.6, 3.4, 0.12, (p) => {
    p.rect(-1.7, 0, 1.7, 2.6, { h: -0.12, of: 'glass' }).rect(-1.7, 0, 1.7, 0.09, { h: -0.05, of: 'joinery' });
    for (let i = 0; i <= 4; i++) p.rect(-1.7 + i * 0.835, 0, -1.63 + i * 0.835, 2.6, { h: -0.04, of: 'joinery' });
    p.rect(-1.7, 0.85, 1.7, 0.9, { h: -0.06, of: 'joinery' }); fascia(p, -1.75, 1.75, 2.66, 3.25);
  }),
  'flat-entrance': bay(3.2, 3.4, 0.2, (p) => {
    p.rect(-1.15, 0, 1.15, 2.75, { h: 0.03, of: 'trim', shade: 0.92 }).rect(-0.9, 0, 0.9, 2.5, { h: -0.16, of: 'joinery' });
    p.rect(-0.9, 2.05, 0.9, 2.5, { h: -0.2, of: 'glass' });
    for (const x of [-0.84, 0.05]) { p.rect(x, 0.1, x + 0.79, 1.98, { h: -0.14, of: 'joinery' }).rect(x + 0.1, 0.55, x + 0.69, 1.88, { h: -0.2, of: 'glass' }); for (let y = 0.7; y < 1.85; y += 0.2) p.rect(x + 0.1, y, x + 0.69, y + 0.016, { h: -0.15, of: 'joinery', shade: 0.5 }); }
    p.rect(-0.02, 0.9, 0.02, 1.3, { h: -0.1, of: 'joinery', shade: 1.2 }).rect(1.0, 1.35, 1.12, 1.65, { h: 0.06, of: 'joinery', shade: 0.9 });
  }),
  'barred-window': bay(3.2, 3, 0.14, (p) => { sash(p, -0.72, 0.95, 0.72, 2.32); sill(p, -0.72, 0.72, 0.95); bars(p, -0.76, 0.98, 0.76, 2.34, 0.12); }),
  garage: bay(3.2, 3.2, 0.14, (p) => { slats(p, -1.3, 0, 1.3, 2.4, 0.5, -0.1, 0.5); p.rect(-1.3, 0, 1.3, 2.4, { shade: 0.62 }); p.rect(-1.42, 2.4, 1.42, 2.5, { h: 0.03, of: 'trim' }); }),
  'lev-entrance': bay(2.6, 4.6, 0.3, (p) => {
    surround(p, -0.72, 0, 0.72, 3.7, 0.24, 0.08, 'round'); p.rect(-0.12, 3.6, 0.12, 4.05, { h: 0.16, of: 'trim' }).rect(-1.05, 4.05, 1.05, 4.2, { h: 0.17, of: 'trim' });
    p.rect(-0.72, 0, 0.72, 3.7, { h: -0.24, of: 'joinery', head: 'round' }).rect(-0.62, 2.75, 0.62, 3.6, { h: -0.3, of: 'glass', head: 'round' });
    for (const x of [-0.66, 0.05]) { p.rect(x, 0.12, x + 0.61, 1.05, { h: -0.21 }).rect(x + 0.09, 0.22, x + 0.52, 0.95, { h: -0.24, shade: 0.8 }).rect(x + 0.1, 1.2, x + 0.51, 2.55, { h: -0.3, of: 'glass' }); for (let y = 1.3; y < 2.5; y += 0.19) p.disc(x + 0.305, y + 0.05, 0.1, { h: -0.22, of: 'joinery', shade: 0.4 }).disc(x + 0.305, y + 0.05, 0.075, { h: -0.3, of: 'glass' }); }
  }),
  'wood-entrance': bay(2.2, 3.3, 0.16, (p) => {
    surround(p, -0.56, 0, 0.56, 2.75, 0.13, 0.05); p.rect(-0.78, 2.88, 0.78, 2.97, { h: 0.13, of: 'trim' }).rect(-0.56, 0, 0.56, 2.75, { h: -0.11, of: 'joinery' }).rect(-0.48, 2.3, 0.48, 2.68, { h: -0.16, of: 'glass' });
    for (const x of [-0.5, 0.03]) for (const [y, h] of [[0.15, 0.6], [0.88, 0.55], [1.56, 0.6]] as const) p.rect(x, y, x + 0.47, y + h, { h: -0.09 }).rect(x + 0.07, y + 0.07, x + 0.4, y + h - 0.07, { h: -0.12, shade: 0.82 });
    p.disc(0.06, 1.2, 0.03, { h: -0.03, of: 'trim' });
  }),
  vent: bay(3.2, 3, 0.08, (p) => slats(p, -0.3, 2.05, 0.3, 2.4, 0.06, -0.05, 0.4)),
} satisfies Record<string, Bay>;

export type BayId = keyof typeof BAYS;
export const BAY_IDS = Object.keys(BAYS) as BayId[];

/** Eight upper bays in the order of `BAY`, eight ground bays in the order of `GROUND_BAY`. `far` replaces what stands out near the player. */
interface StyleBays { upper: readonly BayId[]; ground: readonly BayId[]; far?: Partial<Record<BayId, BayId>> }

const FLAT_GROUND: readonly BayId[] = ['blank', 'flat-window', 'shop', 'shutter', 'flat-entrance', 'garage', 'cafe', 'vent'];
const FLATS: StyleBays = { upper: ['blank', 'flat-window', 'flat-wide', 'flat-door', 'flat-small', 'flat-window', 'flat-stair', 'flat-narrow'], ground: FLAT_GROUND, far: { 'flat-door': 'flat-far-bars' } };
const OFFICE_GROUND: readonly BayId[] = ['blank', 'office-punch', 'shop', 'shutter', 'lobby', 'garage', 'cafe', 'vent'];

export const STYLE_BAYS: Record<WallStyle, StyleBays> = {
  apartment: FLATS,
  estate: { upper: ['blank', 'estate-window', 'estate-wide', 'estate-wide', 'flat-small', 'estate-window', 'flat-stair', 'flat-narrow'], ground: FLAT_GROUND.map((b) => (b === 'flat-window' ? 'estate-window' : b)), far: { 'estate-wide': 'estate-far' } },
  levantine: { upper: ['blank', 'lev-flat', 'lev-arch', 'lev-door', 'timber-narrow', 'lev-flat', 'flat-stair', 'timber-narrow'], ground: ['blank', 'lev-arch', 'shop', 'shutter', 'lev-entrance', 'garage', 'cafe', 'vent'], far: { 'lev-door': 'lev-far' } },
  timber: { upper: ['blank', 'timber-sash', 'timber-sash', 'timber-sash', 'timber-narrow', 'timber-shutters', 'timber-narrow', 'timber-narrow'], ground: ['blank', 'timber-sash', 'shop', 'shutter', 'wood-entrance', 'garage', 'cafe', 'vent'] },
  rowhouse: { upper: ['blank', 'row-window', 'row-flat', 'lev-door', 'timber-narrow', 'row-flat', 'timber-narrow', 'timber-narrow'], ground: ['blank', 'row-window', 'shop', 'shutter', 'wood-entrance', 'garage', 'cafe', 'vent'], far: { 'lev-door': 'lev-far' } },
  yali: { upper: ['blank', 'timber-sash', 'timber-shutters', 'timber-sash', 'timber-narrow', 'timber-sash', 'timber-narrow', 'timber-narrow'], ground: ['blank', 'timber-sash', 'shop', 'shutter', 'wood-entrance', 'garage', 'cafe', 'vent'] },
  ottoman: { upper: ['blank', 'otto-upper', 'otto-upper', 'otto-upper', 'otto-upper', 'otto-upper', 'blank', 'timber-narrow'], ground: ['blank', 'otto-lower', 'shop', 'shutter', 'otto-door', 'otto-door', 'shop', 'blank'] },
  office: { upper: ['office-strip', 'office-strip', 'office-strip', 'office-strip', 'office-punch', 'office-strip', 'flat-stair', 'flat-narrow'], ground: OFFICE_GROUND },
  'glass-tower': { upper: ['tower', 'tower', 'tower', 'tower', 'tower', 'tower', 'tower', 'tower'], ground: ['lobby', 'lobby', 'shop', 'lobby', 'lobby', 'lobby', 'lobby', 'lobby'] },
  informal: { upper: ['blank', 'rough-window', 'flat-window', 'flat-door', 'flat-small', 'rough-window', 'flat-small', 'flat-narrow'], ground: ['blank', 'rough-window', 'shop', 'shutter', 'wood-entrance', 'garage', 'cafe', 'vent'], far: { 'flat-door': 'flat-far-bars' } },
  industrial: { upper: ['blank', 'mill-window', 'mill-window', 'blank', 'blank', 'mill-window', 'blank', 'blank'], ground: ['blank', 'mill-window', 'shop', 'gate', 'office-punch', 'gate', 'shop', 'vent'] },
  mall: { upper: ['panels', 'panels', 'office-strip', 'panels', 'panels', 'panels', 'panels', 'panels'], ground: ['panels', 'panels', 'lobby', 'gate', 'lobby', 'gate', 'lobby', 'panels'] },
  civic: { upper: ['blank', 'civic-tall', 'civic-tall', 'civic-tall', 'flat-small', 'civic-tall', 'flat-stair', 'timber-narrow'], ground: ['blank', 'civic-tall', 'shop', 'shutter', 'lev-entrance', 'garage', 'cafe', 'vent'] },
  villa: { upper: ['blank', 'villa-window', 'flat-wide', 'flat-door', 'flat-small', 'villa-window', 'flat-stair', 'flat-narrow'], ground: ['blank', 'villa-window', 'shop', 'shutter', 'wood-entrance', 'garage', 'cafe', 'vent'], far: { 'flat-door': 'flat-far-bars' } },
  school: { upper: ['blank', 'school-wide', 'school-wide', 'school-wide', 'flat-small', 'school-wide', 'flat-stair', 'flat-narrow'], ground: ['blank', 'school-wide', 'shop', 'shutter', 'flat-entrance', 'garage', 'cafe', 'vent'] },
};

/** How people live behind the glass: 0 homes with curtains, 1 offices, 2 shops, 3 empty halls. */
const lifeOf = (style: WallStyle, ground: boolean, kind: number): number => {
  if (ground && (kind === 2 || kind === 6)) return 2;
  if (style === 'office' || style === 'glass-tower' || style === 'school' || style === 'civic') return 1;
  return style === 'industrial' || style === 'mall' || style === 'ottoman' ? 3 : 0;
};

export const TABLE_WIDTH = 32;

/** Shader table, one row per style: 16 texels `layer near, layer far, width, height`, then 16 texels `depth, life, -, -`. */
export function bayTable(): Float32Array {
  const out = new Float32Array(TABLE_WIDTH * STYLES.length * 4);
  STYLES.forEach((style, row) => {
    const s = STYLE_BAYS[style];
    for (let k = 0; k < 16; k++) {
      const id = k < 8 ? s.upper[k] : s.ground[k - 8], far = k === 3 || style === 'estate' ? s.far?.[id] ?? id : k === 5 && id === 'flat-window' ? 'flat-ac' : k === 9 && id === 'flat-window' ? 'barred-window' : id, b: Bay = BAYS[id];
      out.set([BAY_IDS.indexOf(id), BAY_IDS.indexOf(far), b.w, b.h], (row * TABLE_WIDTH + k) * 4);
      out.set([b.depth, lifeOf(style, k >= 8, k - 8), 0, 0], (row * TABLE_WIDTH + 16 + k) * 4);
    }
  });
  return out;
}

/** All layers of the two facade texture arrays; about one second of work, so call it in a worker. */
export function paintBays(): { size: number; layers: number; paint: Uint8Array<ArrayBuffer>; relief: Uint8Array<ArrayBuffer> } {
  const bytes = LAYER_SIZE * LAYER_SIZE * 4, layers = BAY_IDS.length, paint = new Uint8Array(bytes * layers), relief = new Uint8Array(bytes * layers);
  BAY_IDS.forEach((id, i) => {
    const b: Bay = BAYS[id], p = new FacadePainter(b.w, b.h);
    b.paint(p);
    p.finish(paint, relief, i * bytes);
  });
  return { size: LAYER_SIZE, layers, paint, relief };
}
