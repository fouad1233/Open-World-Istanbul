/** What the near walls and the boxes of the far city share, so a house keeps its colour when it changes its level. */
import type { Node } from 'three/webgpu';
import { smoothstep } from 'three/tsl';

type F = Node<'float'>;

/** Average colour of a window by day, curtains and dark rooms together. */
export const PANE = [0.21, 0.2, 0.18] as const;

/**
 * Light that reaches a wall this many metres above the street. Beyond the shadow map nothing else darkens the narrow streets
 * and courtyards, and without it the houses look like boxes put on a table.
 */
export const streetShade = (above: F): F => smoothstep(-2, 13, above).mul(0.36).add(0.64) as F;
