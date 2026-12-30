/** Starts the headless browser of the picture tools. */
import { execSync } from 'node:child_process';
import { cpSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const FLAGS = ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=vulkan', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
/** A build of SwiftShader that needs less than half the processor time of the one inside Chromium; present on the cloud machines. */
const FAST = '/opt/swiftshader-llvm-fast/libvk_swiftshader.so';

/** Same files under a second name (hard links): costs no room and leaves the original alone. */
function link(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const a = join(from, entry.name), b = join(to, entry.name);
    if (entry.isDirectory()) link(a, b);
    else if (entry.isFile()) {
      try {
        linkSync(a, b);
      } catch {
        cpSync(a, b);
      }
    }
  }
}

/**
 * WebGPU in Chromium always loads the library that lies beside the program, whatever the environment says.
 * So the faster one gets a folder of its own with the same browser in it. Undefined = use the installed browser as it is.
 */
function fastBrowser(installed) {
  if (!existsSync(FAST) || !existsSync(installed)) return undefined;
  const from = dirname(installed), stamp = Math.round(statSync(FAST).size + statSync(installed).size);
  const folder = join(tmpdir(), `owi-browser-${basename(dirname(from))}-${stamp}`), program = join(folder, basename(installed));
  if (existsSync(program)) return program;
  const making = `${folder}.${process.pid}`;
  try {
    link(from, making);
    rmSync(join(making, 'libvk_swiftshader.so'), { force: true });
    cpSync(FAST, join(making, 'libvk_swiftshader.so'));
    // The start script names its program by the full path.
    const script = readFileSync(installed);
    if (script.subarray(0, 2).toString() === '#!') {
      rmSync(join(making, basename(installed)));
      writeFileSync(join(making, basename(installed)), script.toString().replaceAll(`${from}/`, `${folder}/`), { mode: 0o755 });
    }
    renameSync(making, folder);
  } catch {
    rmSync(making, { recursive: true, force: true });
  }
  return existsSync(program) ? program : undefined;
}

/** Playwright drives the browser. It is a tool of the computer, not a package of the project: beside the project, beside Node, or where `npm` keeps global packages. */
export function loadPlaywright() {
  const homes = [import.meta.url, `${process.execPath}/../../lib/node_modules/`, () => `${execSync('npm root -g', { encoding: 'utf8' }).trim()}/`];
  for (const home of homes) try {
    return createRequire(typeof home === 'function' ? home() : home)('playwright');
  } catch {}
  console.error('Pictures and play tests need a browser, once:\n  npm install -g playwright\n  npx playwright install chromium');
  process.exit(2);
}

/** Playwright names the full browser; without a window it starts the small one that is installed next to it. */
const headless = (full) => full.replace(/chromium-(\d+)([\\/])chrome-linux64[\\/]chrome$/, 'chromium_headless_shell-$1$2chrome-headless-shell-linux64$2chrome-headless-shell');

export async function launchBrowser(playwright) {
  let executablePath;
  try {
    executablePath = process.env.OWI_CHROMIUM ?? fastBrowser(headless(playwright.chromium.executablePath()));
  } catch { /* no browser of Playwright's own: launch() says what is missing */ }
  const browser = await playwright.chromium.launch({ args: FLAGS, executablePath }), open = browser.newPage.bind(browser);
  // Many people edit one tree: the dev server's notice about somebody else's half-written file must not cover the picture. The tools print it.
  browser.newPage = async (options) => {
    const tab = await open(options);
    await tab.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      document.head.append(Object.assign(document.createElement('style'), { textContent: 'vite-error-overlay { display: none !important }' }));
    }));
    return tab;
  };
  return browser;
}
