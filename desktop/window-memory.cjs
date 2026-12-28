/** Size, place and full screen of the window from one start to the next. */
const { readFileSync, writeFileSync } = require('node:fs');

const FIRST = { bounds: { width: 1280, height: 720 }, maximized: false, fullScreen: false };

/** The strip by which a window is dragged must lie on a screen; a second screen may be gone since the last time. */
const reachable = ({ x, y, width }, areas) => areas.some((a) => x + width > a.x + 80 && x < a.x + a.width - 80 && y >= a.y - 10 && y < a.y + a.height - 40);

/** `areas` = the parts of the screens that programs may use. */
function recall(file, areas) {
  try {
    const { bounds, maximized, fullScreen } = JSON.parse(readFileSync(file, 'utf8'));
    return { bounds: reachable(bounds, areas) ? bounds : FIRST.bounds, maximized: maximized === true, fullScreen: fullScreen === true };
  } catch {
    return FIRST;
  }
}

function remember(file, win) {
  try {
    writeFileSync(file, JSON.stringify({ bounds: win.getNormalBounds(), maximized: win.isMaximized(), fullScreen: win.isFullScreen() }));
  } catch {
    // A full disk: the next start opens in the usual size.
  }
}

module.exports = { recall, remember };
