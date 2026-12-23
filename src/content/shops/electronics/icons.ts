import type { IconSet } from '@contracts/ext/inventory.ts';

/** Goods that only this shop sells; the drawing language is explained in `src/content/items/README.md`. */
export default {
  phone: [['ink', 'R9,3,14,26,2.6'], ['sky', 'R10.6,5.6,10.8,20,1'], ['blue', 'M10.6,18c3-3,5,1,7.4-1.4 1.4-1.4,2.4-1.4,3.4-1V25.6H10.6Z'], ['yellow', 'O18.4,9.8,1.8'], ['white', 'M14.6,27.2h2.8', 0.9]],
  headphones: [['ink', 'M6,20V16a10,10 0 0 1 20,0v4', 2.8], ['red', 'R4,17,6,9.6,2.4R22,17,6,9.6,2.4'], ['shade', 'R8,17,2,9.6,1R22,17,2,9.6,1']],
  'power-bank': [['steel-d', 'R7,7,18,21,3'], ['steel', 'R7,7,18,17.6,3'], ['green', 'R10.6,20,2,2,.6R13.8,20,2,2,.6R17,20,2,2,.6'], ['ink', 'M16.6,9.4 12.4,15.4H15.6L14.8,19 19.6,13.4H16.4Z'], ['ink', 'M13,5.4h6V7H13Z']],
} satisfies IconSet;
