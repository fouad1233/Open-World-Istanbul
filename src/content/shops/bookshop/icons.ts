import type { IconSet } from '@contracts/ext/inventory.ts';

/** Goods that only this shop sells; the drawing language is explained in `src/content/items/README.md`. */
export default {
  'poetry-book': [['red-d', 'M6,6H24a2,2 0 0 1 2,2V27H8a2,2 0 0 1-2-2Z'], ['cream', 'M8,23.4H26V27H8a1.8,1.8 0 0 1 0-3.6Z'], ['yellow', 'M13,18c4-1,6-4,6-8-4,1-6,4-6,8Z'], ['yellow', 'M12,19.6 17,13', 0.9]],
  novel: [['ink', 'M6,5H24a2,2 0 0 1 2,2V27H8a2,2 0 0 1-2-2Z'], ['cream', 'M8,23.4H26V27H8a1.8,1.8 0 0 1 0-3.6Z'], ['yellow', 'O16,12.4,4.6'], ['ink', 'M11,17.6 16,8.6 21,17.6Z'], ['red', 'M10,20h12', 1.4]],
  'old-novel': [['wood', 'M6,6H24a2,2 0 0 1 2,2V27H8a2,2 0 0 1-2-2Z'], ['cream-d', 'M8,23.4H26V27H8a1.8,1.8 0 0 1 0-3.6Z'], ['cream-d', 'R11,9.4,10,7,.6'], ['wood-d', 'M13,12h6M14,14h4', 0.9], ['sky', 'M19,4H24V11L21.5,9 19,11Z']],
  'city-map': [['cream', 'M4,8 12,5 20,8 28,5V24L20,27 12,24 4,27Z'], ['sky', 'M14,5.8C12,11,17,14,14,18S16,23,15,25.2L20,27V8Z'], ['shade', 'M12,5 20,8V27L12,24Z'], ['red', 'M23.4,10a2.6,2.6 0 0 1 2.6,2.6c0,2-2.6,5-2.6,5s-2.6-3-2.6-5A2.6,2.6 0 0 1 23.4,10Z'], ['leaf', 'M5.4,12h4v4h-4ZM6,19h4v3H6Z']],
} satisfies IconSet;
