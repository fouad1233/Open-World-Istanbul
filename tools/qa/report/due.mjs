/** Which tests a change needs. What stands at the root of everything needs all of them. */

/** A change below one of these can break any test. */
const ROOTS = [/^src\/(contracts|core|kit)\//, /^public\/worlds\//, /^worlds\//, /^tools\/(geo|lib|qa)\//, /^(package(-lock)?|tsconfig)\.json$/, /^vite\.config\.ts$/, /^src\/[^/]+$/];
/** Tests that look at a kind of content from outside its folder. */
const OUTSIDE = {
  districts: ['src/modules/engine/world', 'src/modules/engine/landmarks', 'tools/geo/gateways'],
  interiors: ['src/content/interiors', 'src/modules/gameplay/interiors'],
  vehicles: ['src/content/vehicles', 'src/modules/engine/vehicles'],
  shops: ['src/content/shops', 'src/modules/gameplay/shops'],
};
const isDocument = (f) => /\.(md|txt)$/.test(f) || f.startsWith('docs/') || f.startsWith('.github/');

export const districtsOf = (files) => [...new Set(files.map((f) => /^src\/content\/districts\/([^/]+)\//.exec(f)?.[1]).filter(Boolean))];

/** `{ paths, why }` for vitest, no paths = everything; null when nothing has to run. */
export function dueTests(files) {
  const code = files.filter((f) => !isDocument(f));
  if (!code.length) return null;
  const root = code.find((f) => ROOTS.some((r) => r.test(f)));
  if (root) return { paths: [], why: `all of them, because of \`${root}\`` };
  const paths = new Set();
  for (const f of code) {
    const [, kind, name, id] = f.split('/');
    if (f.startsWith('src/content/')) {
      paths.add(`src/content/${name}/${id}`);
      for (const p of OUTSIDE[name] ?? [`src/content/${name}`]) paths.add(p);
    } else if (f.startsWith('src/modules/')) paths.add(`src/modules/${name}/${id}`);
    else paths.add(kind ? `${f.split('/')[0]}/${kind}` : f);
  }
  // A folder inside another one of the list would only be counted twice.
  const short = [...paths].filter((p) => ![...paths].some((q) => q !== p && p.startsWith(`${q}/`))).sort();
  return { paths: short, why: short.map((p) => `\`${p}\``).join(', ') };
}
