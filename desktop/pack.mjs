#!/usr/bin/env node
/**
 * Packs the finished web build and the shell into a program:
 *
 *   node pack.mjs                                       for this machine, into desktop/dist
 *   node pack.mjs --platform darwin --arch arm64 --zip    and the file for the player (needs 7-Zip on Windows, a Mac for the Mac)
 *   node pack.mjs --web /elsewhere/dist
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { packager } from '@electron/packager';
import { icns, ico, readPng } from './icons.mjs';

const here = import.meta.dirname, out = join(here, 'dist');
const { values: o } = parseArgs({
  options: { web: { type: 'string', default: join(here, '../dist') }, platform: { type: 'string', default: process.platform }, arch: { type: 'string', default: process.arch }, zip: { type: 'boolean', default: false } },
});
const { productName: name, version, devDependencies } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const SHELL = ['main.cjs', 'card.cjs', 'menu.cjs', 'preload.cjs', 'serve.cjs', 'smoke.cjs', 'window-memory.cjs', 'words.cjs'];
/** The texts of Chromium itself, 45 MB in 50 languages. The game brings its own. */
const LANGUAGES = /^(en|en-US|tr)\.(pak|lproj)$/;
const SYSTEMS = { win32: 'Windows', darwin: { arm64: 'Mac-Apple-chip', x64: 'Mac-Intel' }[o.arch], linux: 'Linux' };

const app = join(out, 'app'), icons = join(out, 'icons');
rmSync(app, { recursive: true, force: true });
mkdirSync(icons, { recursive: true });
cpSync(resolve(o.web), join(app, 'game'), { recursive: true });
for (const file of SHELL) cpSync(join(here, file), join(app, file));
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'open-world-istanbul', productName: name, version, main: 'main.cjs' }));
const picture = readPng(readFileSync(join(app, 'game/icons/icon-512.png')));
writeFileSync(join(icons, 'icon.ico'), ico(picture));
writeFileSync(join(icons, 'icon.icns'), icns(picture));

const [made] = await packager({
  dir: app, out, name, platform: o.platform, arch: o.arch, electronVersion: devDependencies.electron, overwrite: true, prune: false, quiet: true,
  // One file instead of 4,600: virus scanners look at every single one.
  asar: true,
  icon: join(icons, 'icon'), appVersion: version, appBundleId: 'io.github.fouad1233.open-world-istanbul', appCopyright: 'Open World Istanbul. Map: © OpenStreetMap contributors.',
  win32metadata: { CompanyName: name, FileDescription: name },
  // A Mac gives a game in full screen the first place on the processor and the graphics card.
  appCategoryType: 'public.app-category.games', extendInfo: { LSSupportsGameMode: true, GCSupportsGameMode: true },
  afterExtract: [({ buildPath }) => dropLanguages(buildPath)],
});

// The folder of the player: the program and two words about its first start.
const folder = join(out, `${name} ${version.replace(/\.0$/, '')}`);
rmSync(folder, { recursive: true, force: true });
renameSync(made, folder);
cpSync(join(here, 'Beni oku - Read me.txt'), join(folder, 'Beni oku - Read me.txt'));
// Apple silicon starts nothing without a signature, and packing has broken the one of Electron. This one names nobody and costs nothing.
if (o.platform === 'darwin' && process.platform === 'darwin') {
  const bundle = join(folder, `${name}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', bundle], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', bundle], { stdio: 'inherit' });
}
console.log(folder);

if (o.zip) {
  const zip = join(out, `Open-World-Istanbul-${version.replace(/\.0$/, '')}-${SYSTEMS[o.platform]}.zip`);
  rmSync(zip, { force: true });
  // ditto keeps the links and the signature of a Mac program.
  if (o.platform === 'darwin') execFileSync('ditto', ['-c', '-k', '--zlibCompressionLevel', '9', '--keepParent', folder, zip], { stdio: 'inherit' });
  else execFileSync('7z', ['a', '-tzip', '-mx=9', '-bso0', '-bsp0', zip, folder], { stdio: 'inherit' });
  console.log(`${zip}  ${(statSync(zip).size / 1e6).toFixed(0)} MB`);
}

function dropLanguages(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (/^[a-z]{2,3}([-_]\w+)*\.(pak|lproj)$/.test(entry.name)) {
      if (!LANGUAGES.test(entry.name)) rmSync(path, { recursive: true });
    } else if (entry.isDirectory()) dropLanguages(path);
  }
}
