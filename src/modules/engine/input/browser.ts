import type { Unsubscribe } from '@contracts';
import type { InputSystem } from './input-system.ts';
import { plainLetter } from './labels.ts';

/** Some mice and drivers report one huge step when the pointer is locked or the window changes. */
const SPIKE = 600;
/** Combinations that stay with the browser: reload, new tab, developer tools. */
const BROWSER_KEYS = new Set(['KeyR', 'KeyT', 'KeyN', 'KeyL', 'F5', 'F11', 'F12']);

const isTextField = (e: Element | null): boolean =>
  e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement || (e instanceof HTMLElement && e.isContentEditable)
  || (e instanceof HTMLInputElement && !['range', 'checkbox', 'button', 'radio', 'color', 'submit'].includes(e.type));

/** Turns DOM events into keys, holds the pointer lock. Returns the function that removes everything. */
export function connectBrowser(input: InputSystem): Unsubscribe {
  const off = new AbortController(), on = { signal: off.signal } as const;
  const inMenu = (): boolean => input.context === 'menu' || input.context === 'map';
  const locked = (): boolean => document.pointerLockElement !== null;
  /** The picture itself, not a button on top of it. */
  const onPicture = (t: EventTarget | null): boolean => t instanceof HTMLCanvasElement || t === document.body || t === document.documentElement;
  let ourRelease = false, refused = false, touchedAt = -Infinity, escapeAt = -Infinity;

  /* keyboard ------------------------------------------------------- */

  window.addEventListener('keydown', (e) => {
    // Keyboards on the glass report no code; they do not mean that somebody plays with keys.
    if (!e.code || e.isComposing || (isTextField(document.activeElement) && e.code !== 'Escape')) return;
    const command = e.metaKey || (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight');
    if (e.metaKey || (command && BROWSER_KEYS.has(e.code)) || (e.ctrlKey && e.shiftKey && e.code === 'KeyI')) return;
    // Escape also ends the pointer lock, and that has already been reported as a press.
    if (e.code === 'Escape' && performance.now() - escapeAt < 400) return e.preventDefault();
    if (!inMenu() ? input.uses(e.code) || locked() : e.code === 'F3') e.preventDefault();
    input.device = 'keyboard';
    if (e.repeat) return;
    input.keyDown(e.code);
    if (command || e.altKey) return;
    if (!e.shiftKey && !e.getModifierState('CapsLock')) input.names.learn(e.code, e.key);
    const letter = plainLetter(e.key, e.code);
    if (letter) input.letter(letter);
  }, on);
  window.addEventListener('keyup', (e) => {
    input.keyUp(e.code);
    // While ⌘ is held macOS swallows the key-up of every other key.
    if (e.code.startsWith('Meta')) input.releaseAll();
    // A lone Alt would open the menu bar of the browser.
    if (e.code === 'AltLeft' && !inMenu()) e.preventDefault();
  }, on);
  // Ctrl is the crouch key and Ctrl+W closes the tab; no page may block that, but it may ask first.
  let ctrl = false;
  window.addEventListener('keydown', (e) => (ctrl = e.ctrlKey), on);
  window.addEventListener('keyup', (e) => (ctrl = e.ctrlKey), on);
  window.addEventListener('beforeunload', (e) => {
    if (ctrl && !inMenu()) e.preventDefault();
  }, on);

  /* mouse ---------------------------------------------------------- */

  window.addEventListener('mousedown', (e) => {
    if (performance.now() - touchedAt < 1000 || (!locked() && !onPicture(e.target))) return;
    input.device = 'keyboard';
    if (e.button === 1) e.preventDefault();
    // The click that catches the pointer is not a shot.
    if (!locked() && !inMenu() && !refused) return request();
    input.keyDown(`Mouse${e.button}`);
  }, on);
  window.addEventListener('mouseup', (e) => input.keyUp(`Mouse${e.button}`), on);
  window.addEventListener('mousemove', (e) => {
    // Where the lock is not allowed (some embedded frames), dragging turns the view.
    if (!locked() && !(refused && e.buttons && !inMenu())) return;
    if (Math.abs(e.movementX) > SPIKE || Math.abs(e.movementY) > SPIKE) return;
    input.mouseMove(e.movementX, e.movementY);
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3) input.device = 'keyboard';
  }, on);
  window.addEventListener('wheel', (e) => {
    if ((locked() || onPicture(e.target)) && e.deltaY) input.tap(e.deltaY < 0 ? 'WheelUp' : 'WheelDown');
  }, { ...on, passive: true });
  window.addEventListener('contextmenu', (e) => {
    if (locked() || onPicture(e.target) || (input.device === 'touch' && !isTextField(e.target as Element))) e.preventDefault();
  }, on);
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    touchedAt = performance.now();
    input.device = 'touch';
  }, on);

  /* pointer lock --------------------------------------------------- */

  const canvas = (): Element => document.querySelector('canvas') ?? document.body;
  const request = (): void => {
    if (locked() || input.device === 'touch') return;
    const target = canvas() as HTMLElement & { requestPointerLock(o?: { unadjustedMovement?: boolean }): Promise<void> | void };
    // Raw mouse data has no acceleration; not every system offers it.
    const fail = (error: unknown): void => {
      // Too early after Escape is a passing refusal; everything else means: never in this frame.
      if (error instanceof DOMException && error.name === 'SecurityError' && !document.hasFocus()) return;
      if (error instanceof DOMException && error.name === 'NotSupportedError') void Promise.resolve(target.requestPointerLock()).catch(() => (refused = true));
      else if (error instanceof DOMException && error.name === 'WrongDocumentError') refused = true;
    };
    try {
      void Promise.resolve(target.requestPointerLock({ unadjustedMovement: true })).catch(fail);
    } catch (error) {
      fail(error);
    }
  };
  input.pointer = {
    request,
    release: () => {
      if (!locked()) return;
      ourRelease = true;
      document.exitPointerLock();
    },
  };
  document.addEventListener('pointerlockchange', () => {
    if (locked()) refused = false;
    else {
      // The browser eats the Escape that ends the lock. For the player it is still the pause key.
      if (!ourRelease && document.hasFocus() && !inMenu()) {
        escapeAt = performance.now();
        input.tap('Escape');
      }
      ourRelease = false;
      input.releaseAll();
    }
  }, on);

  /* focus ---------------------------------------------------------- */

  window.addEventListener('blur', () => {
    ctrl = false;
    input.releaseAll();
  }, on);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) input.releaseAll();
  }, on);

  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) input.device = 'touch';
  void input.names.loadLayout();
  return () => {
    off.abort();
    input.pointer?.release();
    input.pointer = null;
  };
}
