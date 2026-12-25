import type { LocalText } from '@contracts';

/** Turkish first, as people in the city would say it. */
export const t = (tr: string, en: string): LocalText => ({ tr, en });
