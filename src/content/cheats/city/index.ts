import type { CheatDef } from '@contracts';

/** Every file of this folder with a default export is a chapter of the cheat book. */
const chapters = import.meta.glob<{ default?: readonly CheatDef[] }>(['./*.ts', '!./index.ts', '!./tools.ts', '!./*.test.ts'], { eager: true });

export default Object.values(chapters).flatMap((c) => c.default ?? []);
