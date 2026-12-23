import type { LandmarkBuilder } from '@contracts';

/** One code file per landmark, loaded when somebody comes near. Used in the worker for `build` and on the main thread for `live`. */
const files = import.meta.glob<{ default?: LandmarkBuilder }>(['/src/content/districts/*/landmarks/**/*.ts', '!/src/**/*.test.ts']);

export async function loadBuilder(file: string): Promise<LandmarkBuilder> {
  const load = files[`/src/content/districts/${file}.ts`];
  if (!load) throw new Error(`no file src/content/districts/${file}.ts; landmark files live in the "landmarks" folder of their district`);
  const builder = (await load()).default;
  if (typeof builder?.build !== 'function') throw new Error(`src/content/districts/${file}.ts has no default export with a build function`);
  return builder;
}
