import type { IconSet } from '@contracts/ext/inventory.ts';

/** Goods that only this shop sells; the drawing language is explained in `src/content/items/README.md`. */
export default {
  'silk-carpet': [['cream', 'M4,7H28V25H4Z'], ['cream', 'M4,7l-1.4,1M4,11l-1.4,1M4,15l-1.4,1M4,19l-1.4,1M4,23l-1.4,1M28,7l1.4,1M28,11l1.4,1M28,15l1.4,1M28,19l1.4,1M28,23l1.4,1', 1], ['blue-d', 'R5.6,8.6,20.8,14.8'], ['red-d', 'R8,11,16,10'], ['yellow', 'M16,11.6 21,16 16,20.4 11,16Z'], ['sky', 'M16,13.6 18.6,16 16,18.4 13.4,16Z']],
  'wool-carpet': [['red-d', 'R4,10,24,17,1'], ['yellow', 'R6.4,12.4,19.2,12.2', 1.2], ['blue-d', 'M16,13.4 20.4,18.5 16,23.6 11.6,18.5Z'], ['cream', 'O16,18.5,1.8'], ['orange', 'M4,10C4,5,28,5,28,10Z'], ['red', 'M5.6,9.4c2-2.6,18.8-2.6,20.8,0', 1.6]],
  kilim: [['orange', 'R5,5,22,22'], ['red', 'M5,10H27V14H5ZM5,18H27V22H5Z'], ['cream', 'M7,14 10,10 13,14ZM13,14 16,10 19,14ZM19,14 22,10 25,14ZM7,18 10,22 13,18ZM13,18 16,22 19,18ZM19,18 22,22 25,18Z'], ['blue-d', 'M8,16h16', 1.6], ['cream', 'M7,27v2M11,27v2M15,27v2M19,27v2M23,27v2', 1]],
  peshtemal: [['white', 'R5,9,22,15,2'], ['blue', 'M5,12.4H27M5,15H27M5,20.6H27', 1.4], ['cream', 'M7,24v3M10.4,24v3M13.8,24v3M17.2,24v3M20.6,24v3M24,24v3', 1.1], ['shade', 'M20,9h5a2,2 0 0 1 2,2v11a2,2 0 0 1-2,2h-5Z']],
} satisfies IconSet;
