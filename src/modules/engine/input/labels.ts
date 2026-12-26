/** Names of keys as they are printed on the keyboard or the gamepad of the player. */
import type { ActionId, GameSettings, InputContext, LocalText } from '@contracts';

const NAMES: Record<string, LocalText | string> = {
  Space: { tr: 'Boşluk', en: 'Space' }, Escape: 'Esc', Enter: 'Enter', Tab: 'Tab', Backspace: '⌫', Delete: 'Del', CapsLock: 'Caps',
  ShiftLeft: 'Shift', ShiftRight: { tr: 'Sağ Shift', en: 'Right Shift' }, ControlLeft: 'Ctrl', ControlRight: { tr: 'Sağ Ctrl', en: 'Right Ctrl' },
  AltLeft: 'Alt', AltRight: 'AltGr', MetaLeft: '⌘', MetaRight: '⌘', ContextMenu: { tr: 'Menü', en: 'Menu' },
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', PageUp: 'PgUp', PageDown: 'PgDn', Home: 'Home', End: 'End', Insert: 'Ins',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num ×', NumpadDivide: 'Num ÷', NumpadEnter: 'Num ⏎', NumpadDecimal: 'Num .',
  Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', IntlBackslash: '<',
  Mouse0: { tr: 'Sol tık', en: 'Left click' }, Mouse1: { tr: 'Orta tuş', en: 'Middle button' }, Mouse2: { tr: 'Sağ tık', en: 'Right click' },
  Mouse3: { tr: 'Fare 4', en: 'Mouse 4' }, Mouse4: { tr: 'Fare 5', en: 'Mouse 5' },
  WheelUp: { tr: 'Tekerlek ↑', en: 'Wheel ↑' }, WheelDown: { tr: 'Tekerlek ↓', en: 'Wheel ↓' },
  PadA: 'A', PadB: 'B', PadX: 'X', PadY: 'Y', PadLB: 'LB', PadRB: 'RB', PadLT: 'LT', PadRT: 'RT', PadBack: 'Back', PadStart: 'Start', PadGuide: 'Guide',
  PadL3: 'L3', PadR3: 'R3', PadUp: { tr: 'Yön ↑', en: 'D-pad ↑' }, PadDown: { tr: 'Yön ↓', en: 'D-pad ↓' }, PadLeft: { tr: 'Yön ←', en: 'D-pad ←' }, PadRight: { tr: 'Yön →', en: 'D-pad →' },
  PadLX: { tr: 'Sol çubuk ↔', en: 'Left stick ↔' }, PadLY: { tr: 'Sol çubuk ↕', en: 'Left stick ↕' }, PadRX: { tr: 'Sağ çubuk ↔', en: 'Right stick ↔' }, PadRY: { tr: 'Sağ çubuk ↕', en: 'Right stick ↕' },
};

const TAP: LocalText = { tr: 'Dokun', en: 'Tap' };
/** What is written on the buttons of the `touch` module. */
const GLASS: Partial<Record<ActionId, LocalText>> = {
  jump: { tr: 'Zıpla', en: 'Jump' }, sprint: { tr: 'Koş', en: 'Run' }, crouch: { tr: 'Eğil', en: 'Crouch' }, attack: { tr: 'Vur', en: 'Hit' }, aim: { tr: 'Nişan', en: 'Aim' }, reload: { tr: 'Doldur', en: 'Reload' }, holster: { tr: 'Silah', en: 'Weapon' },
  handbrake: { tr: 'El freni', en: 'Handbrake' }, horn: { tr: 'Korna', en: 'Horn' }, siren: { tr: 'Siren', en: 'Siren' }, 'radio-next': { tr: 'Radyo', en: 'Radio' }, camera: { tr: 'Görüş', en: 'View' }, gear: { tr: 'Teker', en: 'Wheels' }, flaps: { tr: 'Flap', en: 'Flaps' },
  map: { tr: 'Radar', en: 'Radar' }, phone: { tr: 'Telefon', en: 'Phone' }, inventory: { tr: 'Çanta', en: 'Backpack' }, pause: { tr: 'Duraklat', en: 'Pause' }, photo: { tr: 'Fotoğraf', en: 'Photo' }, cancel: { tr: 'Kalk', en: 'Get up' },
};

/** Name of an action on a touch screen; what has no button of its own is a prompt to tap. */
export function glassName(id: ActionId, context: InputContext): LocalText {
  if (id === 'enter-exit') return context === 'foot' || context === 'menu' ? { tr: 'Bin', en: 'Get in' } : { tr: 'İn', en: 'Get out' };
  if (id === 'handbrake' && context === 'boat') return { tr: 'Demir', en: 'Anchor' };
  return GLASS[id] ?? TAP;
}

/**
 * `code` names a place on the keyboard, so `KeyW` is a `Z` on a French board and a `G` on a Turkish F board. The real
 * letter comes from the browser's layout map where it exists (Chromium) and from what the player types.
 */
export class KeyNames {
  readonly #layout = new Map<string, string>();

  async loadLayout(): Promise<void> {
    const keyboard = (navigator as { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } }).keyboard;
    try {
      const map = await keyboard?.getLayoutMap?.();
      map?.forEach((letter, code) => this.#layout.set(code, letter));
    } catch {
      // Not allowed inside some frames; typing teaches the letters.
    }
  }

  learn(code: string, key: string): void {
    if ([...key].length === 1 && key !== ' ' && !code.startsWith('Numpad')) this.#layout.set(code, key);
  }

  name(key: string, language: GameSettings['language']): string {
    const known = NAMES[key];
    // Letters, digits and signs depend on the layout, everything with a word on it does not.
    const printed = this.#layout.get(key);
    if (printed) return printed === 'ß' ? 'ß' : printed.toLocaleUpperCase(this.#turkish ? 'tr' : 'en');
    if (known) return typeof known === 'string' ? known : known[language];
    return key.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
  }

  /** On a Turkish board capital i is İ. */
  get #turkish(): boolean {
    const i = this.#layout.get('KeyI');
    return i === 'ı' || [...this.#layout.values()].includes('ğ');
  }
}

const PLAIN: Record<string, string> = { ı: 'i', 'i̇': 'i', ş: 's', ğ: 'g', ç: 'c', ö: 'o', ü: 'u', â: 'a', î: 'i', û: 'u' };

/** Lower-case a-z for cheat codes, or null. Boards without Latin letters answer with the letter printed at that place in the US layout. */
export function plainLetter(key: string, code: string): string | null {
  if ([...key].length > 1 && key !== 'i̇') return null;
  const low = key.toLowerCase(), plain = PLAIN[low] ?? low;
  if (/^[a-z]$/.test(plain)) return plain;
  return /^\p{L}$/u.test(low) && /^Key[A-Z]$/.test(code) ? code[3]!.toLowerCase() : null;
}
