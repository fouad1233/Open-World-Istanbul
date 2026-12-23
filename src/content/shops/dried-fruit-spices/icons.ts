import type { IconSet } from '@contracts/ext/inventory.ts';

/** Goods that only this shop sells; the drawing language is explained in `src/content/items/README.md`. */
export default {
  'spice-bag': [['paper', 'M8,10C6,15,5,22,7,28H25C27,22,26,15,24,10Z'], ['red', 'M8.6,10 16,4.4 23.4,10Z'], ['wood-d', 'M8,11.4C12,13,20,13,24,11.4', 2], ['red', 'O16,20.4,5,4'], ['yellow', 'M13,20c1-2.4,5-2.4,6,0'], ['shade', 'M20,12c3,5,3,11,1,16h4C27,22,26,15,24,10Z']],
  saffron: [['glass', 'M10,8H22V28H10Z'], ['wood', 'R9,4,14,5,1.4'], ['red', 'M12,26 15,14M14,26.4 20,13M16,26 13,16M19,26 16,12M20.4,25.6 18.4,18', 1.3], ['orange', 'M13,26.6 17,18M18,26.6 20.6,17', 1.1]],
  'tea-pack': [['green-d', 'M7,8H25V28H7Z'], ['red', 'M7,14H25V23H7Z'], ['green', 'M7,8 9,4H23L25,8Z'], ['white', 'M13.4,15.6H18.6C18.2,17.4,17.6,18,17.8,19.2S16.8,21.6,16,21.6 14,20.6,14.2,19.2 13.8,17.4,13.4,15.6Z'], ['shade', 'M20,8H25V28H20Z']],
  'coffee-pack': [['wood-d', 'M8,9H24L25.6,28H6.4Z'], ['wood', 'M8,9 10.6,4.4H21.4L24,9Z'], ['paper', 'R10,14,12,9,1'], ['coffee', 'O16,18.4,2.6,3.4'], ['paper', 'M16.6,15.4c-1.6,2,1,4-.8,6', 0.9]],
} satisfies IconSet;
