import type { IconSet } from '@contracts/ext/inventory.ts';

/** Goods that only this shop sells; the drawing language is explained in `src/content/items/README.md`. */
export default {
  daisies: [['green-d', 'M16,29C15,23,11,19,9,14M16,29V12M16,29c1-6,5-10,7-15', 1.6], ['white', 'O9,10,4.6O16,7.4,4.8O23,10,4.6'], ['yellow', 'O9,10,1.8O16,7.4,1.9O23,10,1.8'], ['paper', 'M9.6,19H22.4L18,30H14Z']],
  mimosa: [['green-d', 'M16,29C14,22,10,16,8,8M16,29C17,21,21,15,25,8M16,29V8', 1.5], ['yellow', 'O8,8,2.4O11,12,2.6O7.4,13,2O16,6,2.6O14.4,10.4,2.2O18,11,2.4O24.6,8,2.4O21.4,12.4,2.6O25,13,2O16,15,2.4'], ['paper', 'M10,20H22L18,30H14Z']],
} satisfies IconSet;
