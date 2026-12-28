/**
 * Full screen belongs to the window, not to the page: Escape ends the full screen of a page, and in the game Escape is the pause key.
 * The page keeps the words of the browser, so its own switch in the settings works, shows the truth and is remembered.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.executeInMainWorld({
  // Runs in the page and knows nothing from outside of it.
  func: (ask, listen) => {
    let full = false;
    const root = () => document.documentElement;
    listen((now) => {
      if (now === full) return;
      full = now;
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    Object.defineProperties(Document.prototype, {
      fullscreenEnabled: { get: () => true, configurable: true },
      fullscreenElement: { get: () => (full ? root() : null), configurable: true },
      exitFullscreen: { value: () => ask(false), configurable: true },
    });
    Object.defineProperty(Element.prototype, 'requestFullscreen', { value: () => ask(true), configurable: true });
  },
  args: [
    (on) => ipcRenderer.invoke('full-screen', on),
    (tell) => void ipcRenderer.on('full-screen', (_event, on) => tell(on)),
  ],
});
