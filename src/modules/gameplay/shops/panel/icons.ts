import type { InventoryService, ShopType } from '@contracts';
import type { IconLayer, IconPaint, IconSet } from '@contracts/ext/inventory.ts';
import '@contracts/ext/shops.ts';

/** The palette of the item icons (`inventory/icons.ts`), so that goods and services lie on one shelf without a difference. */
const PAINT: Readonly<Record<IconPaint, string>> = {
  ink: '#262a36', white: '#ffffff', paper: '#e6d7b9', shade: 'rgb(30 18 12 / .2)', steel: '#c6d0d6', 'steel-d': '#84929c', glass: 'rgb(196 228 236 / .62)',
  bread: '#e5a24d', 'bread-d': '#bd712c', crust: '#8a4a1f', seed: '#fbe8b8', cream: '#fff0ce', 'cream-d': '#e9cd97', butter: '#ffd873', yellow: '#fac42d', orange: '#f28a2c',
  red: '#dc3b30', 'red-d': '#a22527', pink: '#f28db0', tea: '#b8371a', coffee: '#4a2c21', meat: '#ab603c', 'meat-d': '#723a24', green: '#69ad48', 'green-d': '#3b7a36',
  leaf: '#97cf62', olive: '#7d7b34', blue: '#3178c6', 'blue-d': '#1d4a88', sky: '#8dccee', purple: '#7e4a91', wood: '#b57e4b', 'wood-d': '#7d5230',
};
const RIM = 2.6;

/** What is not an item: services, clothes, vehicles. */
const SERVICES: IconSet = {
  fuel: [['red', 'R5,4,14,24,1.8'], ['white', 'R7.4,6.6,9.2,6.4,.8'], ['ink', 'M9,11.4 12,8 15,11.4', 1.2], ['steel-d', 'R3.6,26,16.8,3,.8'], ['ink', 'M19,13h2a2,2 0 0 1 2,2v7a2,2 0 0 0 4,0V12L23.6,8', 1.8], ['yellow', 'O12,19.4,2.4,3']],
  wrench: [['steel', 'M7,3.6A7,7 0 0 0 5,13c1.6,1.6,4,2.2,6,1.6L22,27.4a3.2,3.2 0 0 0 4.8-4.6L14.4,11.4C15,9,14.4,6.6,12.8,5A7,7 0 0 0 10.4,3.6L11,8.4 8,10 5.6,8Z'], ['steel-d', 'O24.2,24.8,1.4']],
  oil: [['orange', 'M8,10H21L25,14V28H8Z'], ['yellow', 'R10.4,16,11.6,8.4,1'], ['ink', 'R11,5,6,5,1'], ['ink', 'M16.2,17.6c2,2.4,2.4,3.4,2.4,4.2a2.4,2.4 0 0 1-4.8,0c0-.8.4-1.8,2.4-4.2Z']],
  spray: [['blue', 'R9,12,11,17,1.6'], ['steel', 'M10.4,12C10.4,8.6,18.6,8.6,18.6,12Z'], ['ink', 'R12.4,4.6,4.4,4.6,.8'], ['white', 'R9,17,11,6'], ['pink', 'O22,5,1.4O25.4,3.6,1.6O25.6,7.6,1.8O28.4,5.6,1.4']],
  bed: [['wood-d', 'M3.6,8V27M28.4,15V27', 2.6], ['wood', 'R4,19,24,5'], ['white', 'M5,15H28V20H5Z'], ['sky', 'M13,14.4H28V21H13Z'], ['cream', 'R5.4,11.4,7,4.6,1.8']],
  deposit: [['green', 'R4,13,24,14,1.4'], ['leaf', 'R6.4,15.4,19.2,9.2,.8'], ['green-d', 'O16,20,3.2'], ['yellow', 'M16,2V9.6M12.4,6.6 16,10.4 19.6,6.6', 2.6]],
  withdraw: [['green', 'R4,13,24,14,1.4'], ['leaf', 'R6.4,15.4,19.2,9.2,.8'], ['green-d', 'O16,20,3.2'], ['orange', 'M16,10.4V3M12.4,6 16,2.4 19.6,6', 2.6]],
  car: [['red', 'M3,17C3,14.6,5,14,8,13.6L11.4,9H20.6L25,13.8C28,14.4,29.4,15.4,29.4,18V22H3Z'], ['sky', 'M10.4,13.6 12.6,10.4H15.4V13.6ZM17,13.6V10.4H20L22.8,13.6Z'], ['yellow', 'R27,16.4,2.4,1.8,.6'], ['ink', 'O9.4,22,3.4O23,22,3.4'], ['steel', 'O9.4,22,1.5O23,22,1.5']],
  'sports-car': [['orange', 'M2.4,19C3,16.4,6,16,9.4,15.4L14,12H20L23.4,15.6C27,16,29.6,17,29.8,20V22.4H2.4Z'], ['ink', 'M12.4,15.4 15,12.9H19.4L21.4,15.6Z'], ['orange', 'M2.6,13.4H6.6M5,13.6V17', 1.6], ['ink', 'O8.6,22,3.4O23.6,22,3.4'], ['steel', 'O8.6,22,1.5O23.6,22,1.5']],
  scooter: [['ink', 'O7.4,23.6,4O24.6,23.6,4'], ['steel', 'O7.4,23.6,1.7O24.6,23.6,1.7'], ['green', 'M4.6,18C6,14,12,14,13,18.6L18,19.4 21,9H23.4L25.6,21H20.6C19,24,14,24,11.6,23.6Z'], ['wood-d', 'R5,13,9,3,1.4'], ['ink', 'M19.6,8.4H24.6', 1.8]],
  boat: [['white', 'M2.6,18H29.4L25.6,25H7Z'], ['blue', 'M4.4,21.4H27.6L25.6,25H7Z'], ['white', 'M9,18 11.4,12H19L22.4,18Z'], ['sky', 'M11.6,16.4 13,13.4H18L20,16.4Z'], ['sky', 'M2,27.6c2.4-2,4.6,2,7,0s4.6,2,7,0,4.6,2,7,0,4.6,2,7,0', 1.6], ['red', 'M12,12V5.6L17.4,7.4 12,9.4']],
  pistol: [['ink', 'M4,9H27V14.4H16L14.4,17H12L9.6,26H4L6.4,15.4H4Z'], ['steel-d', 'M7,11h17', 1.2]],
  rifle: [['wood', 'M2.6,20 11,14.6 14,17 5,25Z'], ['ink', 'M11,14.4 28.6,5.4 29.6,7.2 15,17.4Z'], ['steel-d', 'M14,14 27,7', 1]],
  bat: [['wood', 'M6,26 10,22 21,6C23,3.4,28,6,26,9.4L12,24 8,28Z'], ['ink', 'M6.4,27.6 12,22', 2.6]],
  tshirt: [['blue', 'M11,5 4,9 6.4,15 9,14V27H23V14L25.6,15 28,9 21,5C19.6,8,12.4,8,11,5Z'], ['shade', 'M18,8.4C19.6,8,20.6,7,21,5L28,9 25.6,15 23,14V27H18Z']],
  shirt: [['white', 'M11,4 5,8.6 4,24H8L9,14V28H23V14L24,24H28L27,8.6 21,4 16,9Z'], ['steel', 'M16,9V28M11,4 16,9 13,12ZM21,4 16,9 19,12Z', 1], ['steel-d', 'O16,14,.7O16,18,.7O16,22,.7'], ['shade', 'M19,12 21,4 27,8.6 28,24H24L23,14V28H19Z']],
  sweater: [['red', 'M11,5 5,9 3.6,25H8L9.4,15V28H22.6V15L24,25H28.4L27,9 21,5C19,7.4,13,7.4,11,5Z'], ['cream', 'M9.4,15.4 12,13 14.6,15.4 17.4,13 20,15.4 22.6,13M9.4,19.6H22.6', 1.3], ['red-d', 'R9.4,25.6,13.2,2.4']],
  hoodie: [['green-d', 'M10,7 5,10 3.6,25H8L9.4,16V28H22.6V16L24,25H28.4L27,10 22,7Z'], ['green', 'M9.6,8C10,2.6,22,2.6,22.4,8 20,12,12,12,9.6,8Z'], ['ink', 'M12.4,8C13,5,19,5,19.6,8 18,10,14,10,12.4,8Z'], ['white', 'M14,10.6V15M18,10.6V15', 1], ['shade', 'M11.4,20H20.6L22,25H10Z']],
  jacket: [['ink', 'M11,4 5,8 3.6,25H8L9.4,15V28H22.6V15L24,25H28.4L27,8 21,4 16,8Z'], ['steel', 'M16,8V28', 1.2], ['steel-d', 'M11,4 16,8 12.6,13ZM21,4 16,8 19.4,13Z'], ['steel', 'M11,19l3,1.6M21,19l-3,1.6', 1]],
  coat: [['steel-d', 'M11,3 6,7 4.6,22H8L8.6,14V29.4H23.4V14L24,22H27.4L26,7 21,3 16,8Z'], ['ink', 'M11,3 16,8 12,15ZM21,3 16,8 20,15Z'], ['ink', 'O14,17.4,.9O18,17.4,.9O14,22,.9O18,22,.9'], ['shade', 'M16,8V29.4H17V8Z']],
  suit: [['blue-d', 'M11,4 5,8 3.6,25H8L9.4,15V28H22.6V15L24,25H28.4L27,8 21,4 16,14Z'], ['white', 'M12.4,4H19.6L16,14Z'], ['red', 'M15,5.6H17L17.6,12 16,14 14.4,12Z'], ['ink', 'M11,4 16,14 12.4,15.6 9.6,8ZM21,4 16,14 19.6,15.6 22.4,8Z']],
  dress: [['pink', 'M11.6,4 13,11 6,28H26L19,11 20.4,4 18,4C17.6,7,14.4,7,14,4Z'], ['red', 'M12.6,11h6.8l.6,2H12Z'], ['shade', 'M17,13H20L26,28H20Z']],
  jeans: [['blue', 'M9,4H23L25.4,28H18.4L16,13 13.6,28H6.6Z'], ['blue-d', 'M9,4H23L23.4,7.4H8.6ZM16,7.4V13'], ['yellow', 'M10,9c1.6,1,3,.4,3.6-1.4M22,9c-1.6,1-3,.4-3.6-1.4M7,26h6.6M18.6,26h6.6', .9]],
  trousers: [['steel-d', 'M10,4H22L24.4,28H18L16,13 14,28H7.6Z'], ['ink', 'R9.8,4,12.4,2.6'], ['shade', 'M12.4,9 10.8,28H11.8ZM19.6,9 21.2,28H20.2Z']],
  shorts: [['orange', 'M8,7H24L27,22H18L16,15.4 14,22H5Z'], ['white', 'M8.6,7H23.4V10H8.6ZM14,10V15M18,10V14', 1]],
  'flat-cap': [['wood', 'M4,18C4,10,11,7,18,8.4 25,9.6,28,14,28,19Z'], ['wood-d', 'M4,18H28.6C30,20,28,22.6,24,22.6 18,20.6,10,20,4,21Z'], ['shade', 'M12,9C12,13,15,17,20,18H28C28,14,25,9.6,18,8.4Z']],
  beanie: [['red', 'M6,20C5,10,10,6,16,6s11,4,10,14Z'], ['red-d', 'R5,19,22,6,2'], ['white', 'O16,5,3'], ['cream', 'M9,20v4M13,20v4M17,20v4M21,20v4', 1]],
  'no-hat': [['steel', 'M6,19C6,11,10,8,16,8s10,3,10,11Z'], ['steel-d', 'M3,19H29V22H3Z'], ['red', 'M5,27 27,5', 3]],
  sneakers: [['white', 'M4,11 10,10C12,14,16,15,21,16.4 26,17.4,28.6,18.6,28.6,23H4Z'], ['red', 'M4,23H28.6V26H4Z'], ['blue', 'M4,11 8,10.4V16L4,17ZM14,13.4 12,17M17.6,15 16,18', 1.4]],
  'leather-shoes': [['wood-d', 'M4,11H11C12,15,17,16,22,17c5,1,6.6,3,6.6,6H4Z'], ['ink', 'M4,23H28.6V25H12V26H4Z'], ['wood', 'M11.4,13 15,12M13,15 16.4,14', 1.2]],
  boots: [['wood-d', 'M7,4H16V15C18,17.4,27,17,27,24H7Z'], ['ink', 'M7,24H27.4V28H7Z'], ['yellow', 'M12,8h4M12,11h4M12,14h4', 1.3]],
  plimsolls: [['yellow', 'M4,12 11,11C13,15,17,15.6,22,17c4.6,1.2,6.4,2.6,6.4,6H4Z'], ['white', 'M4,23H28.4V26H4Z'], ['white', 'M24,18.4c3,1,4.4,2.4,4.4,4.6H22Z']],
  yemeni: [['red', 'M3.6,17C7,14,9,16,13,17s10-1,15.4-6C28,17,28.6,20,26,23H6C4,22,3.4,19.4,3.6,17Z'], ['ink', 'M5,23H26V25H6Z'], ['ink', 'M7.4,16.4C9,18.4,12,19,15,18.6', 1.6]],
  scissors: [['steel', 'M20,3 23,5 13,20 10.6,18.4ZM12,3 9,5 19,20 21.4,18.4Z'], ['red', 'O9.4,24,4', 2.6], ['red', 'O22.6,24,4', 2.6], ['ink', 'O16,15.4,1.1']],
  clippers: [['ink', 'M11,11H21L23,28H9Z'], ['steel', 'M10,5H22V11H10Z'], ['steel-d', 'M12,5V2.6M14.6,5V2.6M17.4,5V2.6M20,5V2.6', 1.4], ['red', 'R14.4,14,3.2,5,1.4']],
  razor: [['wood-d', 'M5,13.4 8,11.4 27,23.6C29,25.4,27.4,28.4,24.6,27.4Z'], ['steel', 'M6,8.6 25,3.4 27,8 8.4,13.6C5.6,14,4.6,10,6,8.6Z'], ['steel-d', 'M8,12.4 26.6,7', 1.2], ['yellow', 'O7.4,11.8,1.3']],
  comb: [['orange', 'R4,8,24,6,1.6'], ['orange', 'M6,13V23M9,13V23M12,13V23M15,13V23M18,13V23M21,13V23M24,13V23M26.6,13V23', 1.5]],
  curls: [['wood-d', 'O11,10,5O20,9,5.4O8,17,4.4O24,16,4.6O16,7,5'], ['cream', 'O16,18,7,8'], ['wood', 'O11,10,2.4O20,9,2.6O15.6,6.4,2.2', 1.2], ['ink', 'O13.4,18,.9O18.6,18,.9'], ['red', 'M13.6,22c1.4,1.2,3.4,1.2,4.8,0', 1.2]],
  'beard-stubble': [['cream', 'O16,15,8.4,10.6'], ['steel-d', 'M10,19l.2,1M12,22l.2,1M14.6,24h.6M18,24h.6M20,22l.2-1M22,19l-.2,1M13,19.6h.6M18.6,19.6h.6', 1.4], ['ink', 'O13,13,.9O19,13,.9']],
  moustache: [['coffee', 'M16,14C13,11,8,13,7,16.4 6,19,3.6,19,2.6,18 3,23,10,24,16,18 22,24,29,23,29.4,18 28.4,19,26,19,25,16.4 24,13,19,11,16,14Z']],
  beard: [['cream', 'O16,12,8,9'], ['coffee', 'M7.6,12C9,16,10,15,12,14.6 14,13.6,18,13.6,20,14.6 22,15,23,16,24.4,12 26,22,21,29.4,16,29.4S6,22,7.6,12Z'], ['ink', 'O13,10,.9O19,10,.9'], ['red', 'M13.6,18.4h4.8', 1.4]],
};

const expand = (d: string): string => d.replace(/([OR])\s*([-\d.,\s]+)/g, (_, kind: string, list: string) => {
  const [x = 0, y = 0, w = 1, h = kind === 'O' ? w : 1, r = 0] = list.trim().split(/[\s,]+/).map(Number);
  if (kind === 'O') return `M${x - w},${y}a${w},${h} 0 1 0 ${2 * w},0a${w},${h} 0 1 0 ${-2 * w},0Z`;
  return `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${2 * r - w}a${r},${r} 0 0 1 ${-r},${-r}v${2 * r - h}a${r},${r} 0 0 1 ${r},${-r}Z`;
});

function svg(layers: readonly IconLayer[]): string {
  const paths = layers.map(([paint, d, line]) => ({ paint, d: expand(d), line }));
  const rim = paths.filter((p) => p.paint !== 'shade').map((p) => `<path d="${p.d}" stroke-width="${(p.line ?? 0) + RIM}"${p.line ? ' fill="none"' : ''}/>`).join('');
  const body = paths.map((p) => (p.line ? `<path d="${p.d}" fill="none" stroke="${PAINT[p.paint]}" stroke-width="${p.line}"/>` : `<path d="${p.d}" fill="${PAINT[p.paint]}"/>`)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><g fill="#fffaf0" stroke="#fffaf0">${rim}</g>${body}</svg>`;
}

/** Pictures of everything on a counter. */
export class Icons {
  readonly #own: IconSet;
  readonly #inventory: () => InventoryService | undefined;

  constructor(types: Iterable<ShopType>, inventory: () => InventoryService | undefined) {
    this.#own = Object.assign({}, SERVICES, ...[...types].map((t) => t.drawings ?? {})) as IconSet;
    this.#inventory = inventory;
  }

  has(id: string): boolean {
    return id in this.#own;
  }

  draw(id: string): string {
    return svg(this.#own[id] ?? this.#own.deposit!);
  }

  /** Goods of a shop have their drawing in the shop, all others in the item packs. */
  item(id: string): string {
    return this.has(id) ? this.draw(id) : (this.#inventory()?.iconSvg?.(id) ?? '');
  }
}
