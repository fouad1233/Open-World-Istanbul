import type { IconSet } from '@contracts/ext/inventory.ts';

/** Goods that only this shop sells; the drawing language is explained in `src/content/items/README.md`. */
export default {
  raki: [['glass', 'M11,5H21L20,27H12Z'], ['white', 'M11.5,11H20.5L19.8,26H12.2Z'], ['shade', 'M17,11h3.5L19.8,26H17Z'], ['sky', 'R12.6,13,5,4.6,.8R14,18.6,4.8,4.4,.8'], ['steel', 'M11,5H21L20,27H12Z', 0.9]],
  beer: [['yellow', 'M8,9H21V28H8Z'], ['orange', 'M17,9h4V28H17Z'], ['white', 'M7,10C5.6,6,9,4,11,5.4 12.6,2.4,17,2.6,18,5c3.4-.6,5,3,3.4,5.6L19,12H9Z'], ['steel', 'M21,13h3a2.4,2.4 0 0 1 2.4,2.4v5A2.4,2.4 0 0 1 24,23H21', 1.8]],
} satisfies IconSet;
