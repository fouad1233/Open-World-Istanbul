import type { BlipIcon } from '@contracts';

export type Glyph = BlipIcon | 'mosque' | 'church' | 'synagogue' | 'tower' | 'palace' | 'fortress' | 'bridge' | 'stadium' | 'park' | 'fire' | 'book' | 'mask' | 'museum' | 'fountain';

const ring = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
const squares = [[8, 3], [14.6, 3], [11.3, 6.3], [17.9, 6.3], [8, 9.6], [14.6, 9.6]].map(([x, y]) => `M${x} ${y}h3.3v3.3h-3.3z`).join('');

/** Our own signs on a 24 x 24 field, filled with the even-odd rule. */
export const GLYPHS: Readonly<Record<Glyph, string>> = {
  waypoint: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 4.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z',
  mission: 'M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.7l-6.300 3.800 1.600-7.200L2 9.600 9 9z',
  job: 'M9 4h6a2 2 0 0 1 2 2v1h3a2 2 0 0 1 2 2v3H2V9a2 2 0 0 1 2-2h3V6a2 2 0 0 1 2-2zm0 3h6V6H9zM2 13.500h8V15h4v-1.500h8V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
  race: `M4.500 2h2v20h-2z${squares}`,
  shop: 'M7 8V7a5 5 0 0 1 10 0v1h3l1 13H3L4 8zm2 0h6V7a3 3 0 0 0-6 0z',
  food: 'M5.600 2H7v6h1.200V2h1.300v6h1.200V2h1.400v7.200a3 3 0 0 1-2.200 2.900V22H7.800v-9.900A3 3 0 0 1 5.600 9.200zM15 2c3 .6 4 4 4 7.500 0 2-.8 3.300-1.700 3.800V22H15z',
  // A tulip-shaped tea glass on its saucer.
  cafe: 'M7 3h10c0 3-2.200 4.600-2.200 7 0 2.600 2.200 3.800 2.200 7 0 1.500-1 2.500-2.400 2.500H9.400C8 19.500 7 18.500 7 17c0-3.200 2.200-4.400 2.200-7C9.200 7.600 7 6 7 3zM4.500 20.500h15V22h-15z',
  clothes: 'M8.500 3c.6 1.500 1.900 2.300 3.500 2.300S14.900 4.500 15.500 3L22 6.500 19.800 11l-2.300-1v11h-11V10l-2.300 1L2 6.500z',
  weapon: 'M2 6h19v4.500h-8.500c0 2-1.200 3-3 3H8.700L7.500 20H3l2-9.500H2z',
  garage: 'M12 3l10 6v12h-3V11H5v10H2V9zM7 13h10v2H7zm0 3h10v2H7zm0 3h10v2H7z',
  dealer: 'M8 6a5.500 5.500 0 1 0 5.200 7.200H15v3.300h3v-3.300h1.500v3.300H22V10h-8.800A5.500 5.500 0 0 0 8 6zm0 3.600a1.900 1.900 0 1 1 0 3.800 1.900 1.900 0 0 1 0-3.800z',
  home: 'M12 3l10 8.500h-3V21h-5.500v-6h-3v6H5v-9.500H2z',
  hospital: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  police: 'M12 2l8 3v6c0 5.500-3.400 9.300-8 11-4.600-1.700-8-5.500-8-11V5zm0 5l-1.300 3-3.200.3 2.400 2.100-.7 3.200L12 14l2.800 1.600-.7-3.200 2.400-2.100-3.200-.3z',
  airport: 'M12 2c1 0 1.600 1.200 1.600 3v4.500L22 15v2.200l-8.400-2.700v4.200l2.600 1.900V22L12 20.800 7.800 22v-1.400l2.600-1.900v-4.200L2 17.200V15l8.400-5.500V5c0-1.800.6-3 1.600-3z',
  marina: 'M12 2a3 3 0 0 1 1.300 5.700V10H17v2.400h-3.700v6.800c2.600-.5 4.500-2.200 5-4.500L16.500 16 19 11.500l3 4-1.700-.3C19.500 19 16 22 12 22s-7.500-3-8.300-6.800L2 15.500l3-4L7.500 16l-1.800-1.300c.5 2.300 2.400 4 5 4.500v-6.800H7V10h3.700V7.700A3 3 0 0 1 12 2zm0 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  // The city-line steamer with its funnel.
  ferry: 'M10 3h3v3h4v4h2.500v3.500H22L19.500 19h-15L2 13.500h2.500V10H7V6h3zM7 11.500V13h2v-1.500zm4 0V13h2v-1.500zm4 0V13h2v-1.500zM3 20.300c2 0 2-.8 4.500-.8s2.500.8 4.500.8 2-.8 4.500-.8 2.500.8 4.500.8v1.900H3z',
  station: 'M7 2h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3l2 3.500h-2.600L15 19H9l-1.400 2.500H5L7 18a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3zm-.5 3v5.500h11V5zM8 13a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm8 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z',
  landmark: 'M12 2l10 5v2H2V7zM4 10.500h3V18H4zm6.500 0h3V18h-3zm6.500 0h3V18h-3zM2 19.500h20V22H2z',
  viewpoint: `M12 5c5 0 8.600 3.600 10 7-1.400 3.400-5 7-10 7S3.400 15.400 2 12c1.400-3.400 5-7 10-7z${ring(12, 12, 4)}${ring(12, 12, 1.8)}`,
  // The blue bead against the evil eye.
  collectible: `${ring(12, 12, 10)}${ring(12, 12, 6.6)}${ring(12, 12, 3)}`,
  car: `M6 5h12l2.500 6H22v8h-3v2h-3v-2H8v2H5v-2H2v-8h1.500zm1.500 2L6 11h12l-1.500-4z${ring(6.2, 15, 1.5)}${ring(17.8, 15, 1.5)}`,
  enemy: 'M12 2l10 10-10 10L2 12zM10.800 7v6.500h2.400V7zm0 8v2.400h2.400V15z',
  friend: 'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-5 3.400-8 8-8s8 3 8 8z',
  mosque: 'M3.200 21V4.500l1-2.500 1 2.500V21zM18.800 21V4.500l1-2.500 1 2.500V21zM12 3.500c.5 2.300 5.200 3.800 5.200 8v1.300H6.800v-1.300c0-4.200 4.700-5.700 5.200-8zM6.800 14h10.400v7h-3.300v-3a1.900 1.900 0 0 0-3.800 0v3H6.800z',
  church: 'M11 1.500h2v2h2v2h-2V8l5 3.500V21h-4.500v-4a1.500 1.500 0 0 0-3 0v4H6v-9.500L11 8V5.500H9v-2h2z',
  synagogue: 'M12 1.800l2.900 5h5.900L17.900 12l2.900 5.200h-5.900l-2.900 5-2.900-5H3.200L6.100 12 3.200 6.800h5.900zM12 8l-2.300 4L12 16l2.300-4z',
  tower: 'M12 1l4.500 6.500h-1V9H17v2h-1.200l1 11H7.200l1-11H7V9h1.500V7.500h-1zM11 13v3h2v-3z',
  palace: 'M2.500 21V9l2-2.500 2 2.500v2h3V8L12 4.500 14.500 8v3h3V9l2-2.500 2 2.500v12H14v-3.500a2 2 0 0 0-4 0V21z',
  fortress: 'M3 4h3v2h3V4h6v2h3V4h3v6l-2 2v9h-5v-4a2 2 0 0 0-4 0v4H5v-9l-2-2z',
  bridge: 'M2 16h20v2.600H2zM6 4.500h2V22H6zM16 4.500h2V22h-2zM8 5.500c.6 4.500 2 6.800 4 6.800s3.400-2.300 4-6.800V9c-.9 3.300-2.300 4.900-4 4.900S8.900 12.300 8 9zM6 5.500V9c-.8 2.600-2 4-4 5v-1.800c2-1.300 3.300-3.300 4-6.700zM18 5.500V9c.8 2.600 2 4 4 5v-1.800c-2-1.300-3.300-3.300-4-6.700z',
  stadium: 'M12 5c6 0 10 2.600 10 6v3c0 3.400-4 6-10 6S2 17.400 2 14v-3c0-3.400 4-6 10-6zm0 2.500c-4.300 0-7 1.600-7 3.500s2.700 3.500 7 3.500 7-1.600 7-3.500-2.700-3.500-7-3.500z',
  park: 'M12 2c3.500 0 6 2.600 6 5.600 1.800.8 3 2.400 3 4.400 0 2.800-2.200 4.800-5 4.800h-2.800V22h-2.400v-5.200H8c-2.800 0-5-2-5-4.800 0-2 1.200-3.600 3-4.400C6 4.600 8.500 2 12 2z',
  fire: 'M12.500 2c.5 4 6.500 6.500 6.500 13a7 7 0 0 1-14 0c0-3 1.500-5 3-6.500.2 1.800.8 2.800 1.800 3.300C9.500 8.500 10 5 12.500 2zM12 14c-1.500 1.500-2.500 2.500-2.500 4a2.500 2.500 0 0 0 5 0c0-1.500-1-2.500-2.500-4z',
  book: 'M2 4c4-.8 7.500-.4 9.200 1v15C9 18.800 6 18.500 2 19.200zM22 4c-4-.8-7.500-.4-9.200 1v15c2.200-1.200 5.200-1.500 9.200-.8z',
  mask: 'M3 4c6 2 12 2 18 0v7c0 6-4 10-9 11-5-1-9-5-9-11zm3.500 5.500c1.500-1 3-1 4 0-1 1-2.800 1-4 0zm7 0c1-1 2.500-1 4 0-1.200 1-3 1-4 0zM7.500 14c1 3 2.500 4 4.500 4s3.500-1 4.500-4c-3 1-6 1-9 0z',
  museum: 'M12 2l10 5v2H2V7zM3.500 10.500h17V18h-17zM6 12v4.500h2V12zm5 0v4.500h2V12zm5 0v4.500h2V12zM2 19.500h20V22H2z',
  fountain: 'M11 3h2c4 0 6 2.500 6 6h-2.200c0-2.200-1-3.600-3.300-3.800V13h-3V5.200C8.200 5.400 7.200 6.800 7.200 9H5c0-3.500 2-6 6-6zM3 14.500h18L18.500 18h-5v2H17v2H7v-2h3.500v-2h-5z',
};

const paths = new Map<Glyph, Path2D>();
const pathOf = (glyph: Glyph): Path2D => {
  let p = paths.get(glyph);
  if (!p) paths.set(glyph, (p = new Path2D(GLYPHS[glyph])));
  return p;
};
const sprites = new Map<string, HTMLCanvasElement>();
/** Room around the badge for its shadow, as a share of the size. */
const ROOM = 0.22;

/** Draws a badge with its middle at (x, y). Badges are painted once per look and size. */
export function drawBadge(c: CanvasRenderingContext2D, glyph: Glyph, color: string, size: number, x: number, y: number, dpr: number, count = 0): void {
  const key = `${glyph}|${color}|${size}|${dpr}|${count}`, full = size * (1 + ROOM * 2);
  let sprite = sprites.get(key);
  if (!sprite) {
    if (sprites.size > 700) sprites.clear();
    sprites.set(key, (sprite = badge(glyph, color, size, full, dpr, count)));
  }
  c.drawImage(sprite, x - full / 2, y - full / 2, full, full);
}

function badge(glyph: Glyph, color: string, size: number, full: number, dpr: number, count: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!, px = Math.ceil(full * dpr), k = px / full, m = full / 2, r = size / 2;
  canvas.width = canvas.height = px;
  c.scale(k, k);
  c.shadowColor = 'rgba(10, 14, 20, .5)';
  c.shadowBlur = size * 0.14 * k;
  c.shadowOffsetY = size * 0.05 * k;
  c.fillStyle = '#fffaf0';
  c.beginPath();
  if (glyph === 'waypoint') {
    c.translate(m - r, m - r);
    c.scale(size / 24, size / 24);
    c.fillStyle = color;
    c.fill(pathOf(glyph), 'evenodd');
    c.lineWidth = 1.4;
    c.strokeStyle = '#fffaf0';
    c.shadowColor = 'transparent';
    c.stroke(pathOf(glyph));
    return canvas;
  }
  c.arc(m, m, r, 0, 7);
  c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = color;
  c.beginPath();
  c.arc(m, m, r - Math.max(1.1, size * 0.06), 0, 7);
  c.fill();
  c.save();
  const g = size * 0.6;
  c.translate(m - g / 2, m - g / 2);
  c.scale(g / 24, g / 24);
  c.fillStyle = '#fffaf0';
  c.fill(pathOf(glyph), 'evenodd');
  c.restore();
  if (count > 1) {
    c.font = `700 ${size * 0.42}px Archivo, system-ui, sans-serif`;
    const text = count > 99 ? '99+' : String(count), w = Math.max(size * 0.5, c.measureText(text).width + size * 0.22), x = m + r * 0.62, y = m - r * 0.62, h = size * 0.5;
    c.fillStyle = '#fffaf0';
    c.beginPath();
    c.roundRect(Math.min(x, full - w / 2) - w / 2, y - h / 2, w, h, h / 2);
    c.fill();
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, Math.min(x, full - w / 2), y + size * 0.03);
  }
  return canvas;
}

/** The same sign for buttons and lists. */
export function glyphElement(glyph: Glyph, color: string): SVGElement {
  const box = document.createElement('span');
  box.innerHTML = `<svg class="map-glyph" viewBox="-8 -8 40 40" aria-hidden="true"><circle cx="12" cy="12" r="20" fill="${color}"/><path fill="#fffaf0" fill-rule="evenodd" d="${GLYPHS[glyph]}"/></svg>`;
  return box.firstElementChild as SVGElement;
}
