/** What never comes in, and what a maintainer has to look at, read from the names and the added lines of a change. */

const FILMS = /\.(mp4|mov|avi|mkv|webm|zip|7z|rar|tar|gz|psd|blend|fbx|obj|glb|gltf|dae|skp|exe|dll|dylib|so)$/i;
const PICTURES = /\.(jpe?g|png|webp|heic|gif|avif|tiff?|bmp)$/i;
/** Folders in which a picture is part of the game or of its documents. */
const PICTURE_HOMES = [/^docs\/pictures\//, /^public\/(textures|icons|characters)\//, /^desktop\//];
const ASSETS = /^public\/(sounds|music|textures|characters|fonts)\/(.+)$/;
const added = (diff) => diff.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));
const removed = (diff) => diff.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---')).map((l) => l.slice(1));
const names = (list) => `${list.slice(0, 4).map((f) => `\`${f}\``).join(', ')}${list.length > 4 ? ` and ${list.length - 4} more` : ''}`;

/** `changes`: { state, file } as git names them. `diff(path)`, `size(path)`: what git says about a file. */
export function limits(changes, { diff, size }) {
  const out = [], stop = (text) => out.push({ stop: true, text }), look = (text) => out.push({ stop: false, text });
  const here = changes.filter((c) => c.state !== 'D').map((c) => c.file), fresh = changes.filter((c) => c.state === 'A').map((c) => c.file), all = changes.map((c) => c.file);

  const films = fresh.filter((f) => FILMS.test(f));
  if (films.length) stop(`films, archives and ready-made models stay outside: ${names(films)}. Models are written in code, films are linked in the issue`);
  const pictures = fresh.filter((f) => PICTURES.test(f) && !PICTURE_HOMES.some((h) => h.test(f)));
  if (pictures.length) stop(`pictures do not belong here: ${names(pictures)}. Drop pictures of the game into the text of the pull request; photographs and frames of films never enter the repository`);
  const heavy = here.filter((f) => !f.startsWith('public/worlds/') && size(f) > 3e6);
  if (heavy.length) stop(`larger than 3 MB: ${names(heavy)}`);

  if (all.includes('package.json') && added(diff('package.json')).concat(removed(diff('package.json'))).some((l) => /^\s*"(@?[\w./-]+)":\s*"[\^~]?\d/.test(l) && !/"version"/.test(l))) stop('no new or changed npm packages');
  const tests = all.filter((f) => /\.test\.ts$|_test\.py$/.test(f));
  const muted = tests.filter((f) => here.includes(f) && added(diff(f)).some((l) => /\b(it|test|describe)\.(skip|only|todo)\b|@unittest\.skip/.test(l)));
  if (muted.length) stop(`tests are switched off or alone: ${names(muted)}`);
  const lost = changes.filter((c) => c.state === 'D' && tests.includes(c.file)).map((c) => c.file);
  if (lost.length) stop(`tests are deleted: ${names(lost)}`);
  const compiler = all.some((f) => f.startsWith('worlds/') || f.startsWith('tools/geo/'));
  if (!compiler && all.some((f) => f.startsWith('public/worlds/'))) stop('files of the map change only through the compiler: commit what you changed in `worlds/` or `tools/geo/` too');
  const assets = fresh.filter((f) => ASSETS.test(f) && !/README\.md$/.test(f)), documented = (f) => all.includes('docs/LICENSES.md') || all.includes(`${/^public\/[^/]+/.exec(f)[0]}/README.md`);
  const nameless = assets.filter((f) => !documented(f));
  if (nameless.length) stop(`author, licence and source are missing in \`docs/LICENSES.md\` for ${names(nameless)}`);
  const dice = here.filter((f) => /^src\/(content|kit)\/.*\.ts$/.test(f) && !/\.test\.ts$/.test(f) && added(diff(f)).some((l) => /Math\.random\(/.test(l)));
  if (dice.length) stop(`\`Math.random()\` in the world: ${names(dice)}. Use \`ctx.rng\`, \`b.random\` or \`hash2\``);

  const contracts = all.filter((f) => f.startsWith('src/contracts/') && f.endsWith('.ts') && removed(diff(f)).some((l) => l.trim() && !/^\s*(\/?\*|\/\/)/.test(l)));
  if (contracts.length) look(`existing lines of the contracts change: ${names(contracts)}. That needs the word of a maintainer in the issue first`);
  const judges = all.filter((f) => /^(tools\/qa|\.github)\//.test(f));
  if (judges.length) look(`the rules themselves change: ${names(judges)}`);
  const districts = new Set(all.map((f) => /^src\/content\/districts\/([^/]+)\//.exec(f)?.[1]).filter(Boolean));
  if (districts.size > 1) look(`${districts.size} districts in one pull request: one each is judged faster`);
  const lines = here.filter((f) => /\.(ts|mjs|py)$/.test(f) && !/\.test\./.test(f)).reduce((n, f) => n + added(diff(f)).length, 0);
  if (lines > 4000) look(`${lines} new lines of code: split it if it can stand in parts`);
  return out;
}
