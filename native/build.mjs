#!/usr/bin/env node
/**
 * Builds the game as a program without a browser, on ThreeRT (what it is: README.md):
 *
 *   node native/build.mjs                    the program for this machine, into native/dist
 *   node native/build.mjs --zip              and the file for the player
 *   node native/build.mjs --script-only      the game anew into the program of the last time
 *   node native/build.mjs --android          the APK for phones (Mac or Linux)
 *
 * Needs Node 22.18 or newer, rustup and a C compiler; the APK Node 24. The first APK fetches Google's Android SDK and NDK: read their licence
 * (https://developer.android.com/studio/terms) and, if you accept it, add --sdk-license-accepted. Runs the code of ThreeRT at the commit in host.json, with our patches.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { icns, readPng } from '../desktop/icons.mjs';

const here = import.meta.dirname, root = resolve(here, '..'), host = join(here, '.host'), game = join(here, '.game'), out = join(here, 'dist');
const { values: o } = parseArgs({ options: { zip: { type: 'boolean' }, 'script-only': { type: 'boolean' }, android: { type: 'boolean' }, 'sdk-license-accepted': { type: 'boolean' } } });
// The player's folder is called like the id: never change it.
const { name, id, version } = JSON.parse(readFileSync(join(root, 'threert.json'), 'utf8'));
const mac = process.platform === 'darwin', windows = process.platform === 'win32';
const system = `${{ darwin: 'Mac', win32: 'Windows', linux: 'Linux' }[process.platform]}${mac ? (process.arch === 'arm64' ? '-Apple-chip' : '-Intel') : ''}`;
const run = (what, args, cwd, env = {}) => execFileSync(what, args, { cwd, stdio: 'inherit', shell: windows && what === 'npm', env: { ...process.env, ...env } });

// What the page puts on its window by itself: the names that the minifier gives to its own must not meet them there.
const names = { THREERT_GLOBALS: 'owi,__shot,__view' };

prepareHost();
if (o.android) console.log(apk());
else {
  buildGame();
  const folder = pack();
  console.log(folder);
  if (o.zip) console.log(zip(folder));
}

/** ThreeRT at our commit with our patches. Changed patches or another commit: a fresh copy. */
function prepareHost() {
  const { repository, commit } = JSON.parse(readFileSync(join(here, 'host.json'), 'utf8'));
  const patches = readdirSync(join(here, 'patches')).filter((f) => f.endsWith('.patch')).sort().map((f) => join(here, 'patches', f));
  const wanted = createHash('sha256').update(commit).update(patches.map((p) => readFileSync(p, 'utf8')).join('\0')).digest('hex'), stamp = join(host, '.owi');
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === wanted) return;
  // What was compiled stays: most of it does not depend on our patches.
  const compiled = ['webgpu/target', 'android/native/target'].map((place) => ({ target: join(host, place), kept: join(here, '.target', place.split('/')[0]) }));
  mkdirSync(join(here, '.target'), { recursive: true });
  for (const { target, kept } of compiled) if (existsSync(target)) renameSync(target, kept);
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  run('git', ['init', '-q'], host);
  // The patches have the line ends of the repository.
  run('git', ['config', 'core.autocrlf', 'false'], host);
  run('git', ['fetch', '-q', '--depth', '1', repository, commit], host);
  run('git', ['checkout', '-q', 'FETCH_HEAD'], host);
  for (const patch of patches) run('git', ['apply', patch], host);
  for (const { target, kept } of compiled) if (existsSync(kept)) renameSync(kept, target);
  run('npm', ['ci', '--no-audit', '--no-fund'], host);
  writeFileSync(stamp, wanted);
}

function buildGame() {
  // The page itself is the entry: `vite build` with our own configuration, then linked with the renderer of the host.
  const args = ['cli/threert.ts', 'build', 'desktop', '--renderer', 'hybrid', '--project', root, '--entry', 'index.html', '--out', game];
  run(process.execPath, o['script-only'] ? [...args, '--js-only'] : args, host, names);
  // Ray tracing would draw another picture than the web and take longer; `--mode hybrid` on the command line shows it.
  writeFileSync(join(game, 'app.json'), `${JSON.stringify({ name, id, version, launch: { '--mode': 'raster', '--size': '1280x720' } }, null, 2)}\n`);
}

/** The same game for phones with Android 10 or newer. */
function apk() {
  run('bash', ['android/tools/setup.sh', ...(o['sdk-license-accepted'] ? ['--sdk-license-accepted'] : [])], host);
  run(process.execPath, ['cli/threert.ts', 'build', 'android', '--project', root, '--release'], host, names);
  const file = join(out, `Open-World-Istanbul-${version.replace(/\.0$/, '')}-Android.apk`);
  mkdirSync(out, { recursive: true });
  renameSync(join(root, 'build/android', `${name.replace(/[^A-Za-z0-9]+/g, '')}.apk`), file);
  return `${file}  ${(statSync(file).size / 1e6).toFixed(0)} MB`;
}

/** The folder of the player: the program and a word about its first start. */
function pack() {
  const to = join(out, `${name} ${version.replace(/\.0$/, '')} native`);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  // The same words as with the other program, but the keys for the full screen are that one's own.
  writeFileSync(join(to, 'Beni oku - Read me.txt'), readFileSync(join(root, 'desktop/Beni oku - Read me.txt'), 'utf8')
    .replace(/^Tam ekran: .*$/m, 'Tam ekran: oyunun içinde Esc, Ayarlar, Tam ekran.').replace(/^Full screen: .*$/m, 'Full screen: in the game, Esc, Settings, Full screen.'));
  // What ThreeRT is made of asks that its licences go with every copy.
  for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) cpSync(join(host, file), join(to, 'ThreeRT licences', file));
  if (mac) packMac(join(to, `${name}.app`));
  else {
    const place = join(to, 'game');
    cpSync(game, place, { recursive: true });
    renameSync(join(place, `threert-hybrid${windows ? '.exe' : ''}`), join(place, windows ? `${name}.exe` : 'open-world-istanbul'));
  }
  return to;
}

function packMac(bundle) {
  const contents = join(bundle, 'Contents'), resources = join(contents, 'Resources');
  mkdirSync(join(contents, 'MacOS'), { recursive: true });
  cpSync(game, join(resources, 'game'), { recursive: true });
  renameSync(join(resources, 'game/threert-hybrid'), join(contents, 'MacOS', name));
  writeFileSync(join(resources, 'icon.icns'), icns(readPng(readFileSync(join(root, 'public/icons/icon-512.png')))));
  const plist = {
    CFBundleDevelopmentRegion: 'tr', CFBundleExecutable: name, CFBundleIconFile: 'icon', CFBundleIdentifier: id, CFBundleInfoDictionaryVersion: '6.0', CFBundleName: name, CFBundleDisplayName: name,
    CFBundlePackageType: 'APPL', CFBundleShortVersionString: version, CFBundleVersion: version, LSMinimumSystemVersion: '14.0', LSApplicationCategoryType: 'public.app-category.games',
    // A Mac gives a game in full screen the first place on the processor and the graphics card.
    LSSupportsGameMode: true, GCSupportsGameMode: true, NSHighResolutionCapable: true, NSSupportsAutomaticGraphicsSwitching: true,
    NSHumanReadableCopyright: 'Open World Istanbul. Map: © OpenStreetMap contributors',
  };
  const list = join(contents, 'Info.plist');
  writeFileSync(list, JSON.stringify(plist));
  run('plutil', ['-convert', 'xml1', list]);
  // Names nobody and costs nothing. Without the right to compile, JavaScript would only be interpreted.
  run('codesign', ['--force', '--sign', '-', '--entitlements', join(host, 'macos/ThreeRT/ThreeRT.entitlements'), bundle]);
  run('codesign', ['--verify', '--deep', '--strict', bundle]);
}

function zip(folder) {
  const file = join(out, `Open-World-Istanbul-${version.replace(/\.0$/, '')}-${system}-native.zip`);
  rmSync(file, { force: true });
  // ditto keeps the signature of a Mac program.
  if (mac) run('ditto', ['-c', '-k', '--zlibCompressionLevel', '9', '--keepParent', folder, file]);
  else if (windows) run('7z', ['a', '-tzip', '-mx=9', '-bso0', '-bsp0', file, folder]);
  else run('zip', ['-9', '-q', '-r', file, `${name} ${version.replace(/\.0$/, '')} native`], out);
  return `${file}  ${(statSync(file).size / 1e6).toFixed(0)} MB`;
}
