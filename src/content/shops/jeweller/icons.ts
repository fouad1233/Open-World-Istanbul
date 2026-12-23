import type { IconSet } from '@contracts/ext/inventory.ts';

/** Goods that only this shop sells; the drawing language is explained in `src/content/items/README.md`. */
export default {
  'gram-gold': [['yellow', 'R8,5,16,22,2'], ['butter', 'R10.4,7.4,11.2,17.2,1'], ['orange', 'M13,12h6M13,15h6M14,18.6h4', 1.2]],
  'quarter-gold': [['red', 'M10,3H22L20,12H12Z'], ['yellow', 'O16,19,9'], ['orange', 'O16,19,7.2', 1], ['orange', 'M17.6,14.8a4.6,4.6 0 1 0 0,8.4 5.4,5.4 0 0 1 0-8.4Z']],
  'gold-bracelet': [['yellow', 'O16,16,10,9.4', 4.4], ['orange', 'M7,10l3,3M12,6.4l1.6,4M20,6.4l-1.6,4M25,10l-3,3M26.4,16h-4M25,22l-3-3M20,25.6l-1.6-4M12,25.6l1.6-4M7,22l3-3M5.6,16h4', 1.4]],
  'silver-ring': [['steel', 'O16,20,7.6,7.4', 2.8], ['steel-d', 'M10,16c1-2,3-3,6-3s5,1,6,3', 1.2], ['blue', 'M16,3.6 21,8.4 16,13.6 11,8.4Z'], ['sky', 'M16,3.6 18,8.4 16,13.6 14,8.4Z']],
  watch: [['wood-d', 'M11.6,3H20.4L21,10H11ZM11,22H21L20.4,29H11.6Z'], ['steel', 'O16,16,8'], ['white', 'O16,16,6'], ['ink', 'M16,12.4V16l2.6,1.6', 1.2], ['steel-d', 'R23.6,14.8,2,2.4,.6']],
} satisfies IconSet;
