/** The game as a program: one window that shows the web build which travels inside the program. */
const { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, screen, shell } = require('electron');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const { pathToFileURL } = require('node:url');
const { askCard } = require('./card.cjs');
const { menu } = require('./menu.cjs');
const { ADDRESS, answerFrom, SCHEME } = require('./serve.cjs');
const { smoke } = require('./smoke.cjs');
const { DEAD, NO_CARD } = require('./words.cjs');
const { recall, remember } = require('./window-memory.cjs');

const GAME = app.isPackaged ? join(__dirname, 'game') : join(__dirname, '..', 'dist');
const test = app.commandLine.getSwitchValue('smoke');

// Saves and settings lie here. The folder keeps this name for ever, or a new version would begin without them.
app.setPath('userData', test ? mkdtempSync(join(tmpdir(), 'owi-smoke-')) : join(app.getPath('appData'), 'Open World Istanbul'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// On Windows WebGPU runs on the card of Chromium itself, whatever the page asks for: without this a laptop with two cards plays on the weak one.
app.commandLine.appendSwitch('force_high_performance_gpu');
protocol.registerSchemesAsPrivileged([SCHEME]);

/** Closes an open message: on a Mac it hangs on the window and would keep the program alive. */
const messages = new AbortController();
let win, leaving = false;

function open() {
  const memory = join(app.getPath('userData'), 'window.json');
  const { bounds, maximized, fullScreen } = recall(memory, screen.getAllDisplays().map((d) => d.workArea));
  protocol.handle(SCHEME.scheme, answerFrom(GAME, (file) => net.fetch(pathToFileURL(file).href)));
  Menu.setApplicationMenu(menu());
  win = new BrowserWindow({
    ...bounds, minWidth: 640, minHeight: 360, title: app.getName(), backgroundColor: '#0d1b2a',
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  if (maximized) win.maximize();
  if (fullScreen) win.setFullScreen(true);
  const goodbye = () => {
    if (leaving) return;
    leaving = true;
    messages.abort();
    remember(memory, win);
    void leave();
  };
  win.on('close', (event) => {
    event.preventDefault();
    goodbye();
  });
  // Steam and the shutdown of Linux end a program this way; it still has a game to save.
  process.on('SIGTERM', goodbye);
  connectFullScreen();
  stayInside(win.webContents);
  if (test) return smoke(win, test, () => win.loadURL(ADDRESS));
  win.webContents.on('render-process-gone', (_event, { reason }) => reason !== 'clean-exit' && restart());
  return win.loadURL(ADDRESS).then(checkCard);
}

/** The game saves when it is no longer seen. The player sees the window go at once; the save gets the time to reach the disk. */
async function leave() {
  win.hide();
  // The answer comes when the page has heard of it. A dead page never answers.
  await Promise.race([win.webContents.executeJavaScript('0').catch(() => {}), sleep(5000)]);
  await sleep(500);
  win.destroy();
}

/** The window fills the screen, not the page (see preload.cjs), so the page has to be told. */
function connectFullScreen() {
  const page = win.webContents, tell = () => page.send('full-screen', win.isFullScreen());
  win.on('enter-full-screen', tell);
  win.on('leave-full-screen', tell);
  page.on('dom-ready', tell);
  ipcMain.handle('full-screen', (_event, on) => win.setFullScreen(on));
  page.on('before-input-event', (event, { type, key, isAutoRepeat }) => {
    if (type !== 'keyDown' || key !== 'F11') return;
    event.preventDefault();
    if (!isAutoRepeat) win.setFullScreen(!win.isFullScreen());
  });
}

/** Other sites open in the browser of the player. */
function stayInside(page) {
  const outside = (url) => /^https?:/.test(url) && void shell.openExternal(url);
  page.setWindowOpenHandler(({ url }) => {
    outside(url);
    return { action: 'deny' };
  });
  page.on('will-navigate', (event) => {
    if (event.url.startsWith(ADDRESS)) return;
    event.preventDefault();
    outside(event.url);
  });
  // In a browser the game asks before Ctrl+W closes it, because Ctrl is the crouch key. Here only the player closes the window.
  page.on('will-prevent-unload', (event) => event.preventDefault());
}

async function checkCard() {
  if (await askCard(win.webContents)) return;
  await dialog.showMessageBox(win, { type: 'error', signal: messages.signal, ...NO_CARD });
  app.quit();
}

/** The page died, mostly for want of memory; without a word the player would look at an empty window. */
async function restart() {
  const { response } = await dialog.showMessageBox(win, { type: 'error', signal: messages.signal, ...DEAD });
  if (leaving) return;
  if (response === 0) win.webContents.reload();
  else app.quit();
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(open);
} else app.quit();
