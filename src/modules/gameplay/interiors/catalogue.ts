import type { InteriorDef } from '@contracts';
import '@contracts/ext/interiors.ts';

/** Folder scan: a new folder in `src/content/interiors` is a new room. */
const files = import.meta.glob<{ default: InteriorDef }>(['/src/content/interiors/*/index.ts']);
const loaders = new Map(Object.entries(files).map(([path, load]) => [path.split('/').at(-2)!, load]));

export const interiorIds = (): string[] => [...loaders.keys()];

/** Throws a sentence that says what is wrong with the definition. */
export async function loadInterior(id: string): Promise<InteriorDef> {
  const load = loaders.get(id);
  if (!load) throw new Error(`Unknown interior "${id}"; known: ${interiorIds().join(', ')}`);
  const def = (await load()).default;
  const problem = !def ? 'no default export' : def.id !== id ? `its id is "${def.id}"` : typeof def.build !== 'function' ? 'build() is missing'
    : !def.spawn ? 'spawn is missing' : !(def.size?.x > 0 && def.size.y > 0 && def.size.z > 0) ? 'size is missing' : null;
  if (problem) throw new Error(`Interior "${id}": ${problem}`);
  return def;
}
