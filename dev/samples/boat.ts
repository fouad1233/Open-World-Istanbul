import type { ModelBuilderApi } from '@contracts';
import { classicFerry } from '../../src/kit/boat/index.ts';
export const ferry = (b: ModelBuilderApi): void => classicFerry(b);
export default ferry;
