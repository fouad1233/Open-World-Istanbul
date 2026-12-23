import type { IconSet } from '@contracts/ext/inventory.ts';

/** Goods that only this shop sells; the drawing language is explained in `src/content/items/README.md`. */
export default {
  painkiller: [['white', 'R4,9,24,16,2'], ['red', 'R4,9,24,4.6,2'], ['shade', 'M4,22H28v1a2,2 0 0 1-2,2H6a2,2 0 0 1-2-2Z'], ['sky', 'R8,16,7.4,4.6,2.3'], ['red', 'R17,16,7.4,4.6,2.3'], ['white', 'M20.7,16v4.6M11.7,16v4.6', 0.9]],
  bandage: [['cream', 'O13,17,9'], ['cream-d', 'O13,17,5.4', 1.6], ['white', 'O13,17,2'], ['cream', 'M14,26H28V20.6L21,14Z'], ['red', 'M23,20.4v5M20.5,22.9h5', 1.8]],
  vitamins: [['orange', 'R9,9,14,19.4,1.6'], ['white', 'R8.4,4,15.2,6,1.4'], ['yellow', 'O16,19,4.8'], ['orange', 'M16,14.6v8.8M12,16.6l8,4.8M20,16.6l-8,4.8', 0.9], ['shade', 'M19.4,10H23V26.8a1.6,1.6 0 0 1-1.6,1.6h-2Z']],
  'cough-syrup': [['red-d', 'M12,9H20C20,12,24,13,24,17V28H8V17C8,13,12,12,12,9Z'], ['white', 'R11.4,3.6,9.2,5.4,1'], ['cream', 'R8,17.4,16,7.4'], ['red', 'O13,21,1.9O17.6,21.8,1.9'], ['green-d', 'M13,19.2c1-1.6,3-1.6,5,.8', 0.9]],
  cologne: [['leaf', 'M11,11H21L24,16V28H8V16Z'], ['yellow', 'M8,20H24V28H8Z'], ['steel', 'R12.6,4,6.8,7,1'], ['white', 'R10.6,17,10.8,7.6,1'], ['yellow', 'O16,20.8,3.2,2.4'], ['green', 'M18.4,18.8c1-1.4,2-1.4,2.8-1', 1]],
} satisfies IconSet;
