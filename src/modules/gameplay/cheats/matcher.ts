/** Finds codes in a stream of letters. Pure. */

const TURKISH: Readonly<Record<string, string>> = { ç: 'C', ğ: 'G', ı: 'I', ö: 'O', ş: 'S', ü: 'U', â: 'A', î: 'I', û: 'U' };

/** Capital letters A-Z only: `Şiş kebap` → `SISKEBAP`. */
export function plain(text: string): string {
  return [...text.toLocaleLowerCase('tr')].map((c) => TURKISH[c] ?? c.toUpperCase()).join('').replace(/[^A-Z]/g, '');
}

/** Seconds of silence after which a started code is forgotten. */
export const PATIENCE = 2;

export class Matcher {
  /** Everything that can be typed → the code it stands for. */
  readonly #codes = new Map<string, string>();
  #longest = 0;
  #typed = '';
  #last = -Infinity;

  add(typed: string, code: string): void {
    this.#codes.set(typed, code);
    this.#longest = Math.max(this.#longest, typed.length);
  }

  remove(typed: string): void {
    this.#codes.delete(typed);
  }

  resolve(typed: string): string | undefined {
    return this.#codes.get(typed);
  }

  /** `now` in seconds. The code that is complete with this letter; the longest one if there are several. */
  letter(letter: string, now: number): string | null {
    if (now - this.#last > PATIENCE) this.#typed = '';
    this.#last = now;
    this.#typed = (this.#typed + plain(letter)).slice(-this.#longest);
    for (let i = 0; i < this.#typed.length; i++) {
      const code = this.#codes.get(this.#typed.slice(i));
      if (!code) continue;
      this.#typed = '';
      return code;
    }
    return null;
  }

  /** The longest beginning of a code that has just been typed. */
  started(now: number): string {
    if (now - this.#last > PATIENCE) return '';
    for (let i = 0; i < this.#typed.length; i++) {
      const rest = this.#typed.slice(i);
      for (const code of this.#codes.keys()) if (code.startsWith(rest)) return rest;
    }
    return '';
  }

  /** Letters that would continue the code that has been started. */
  next(now: number): ReadonlySet<string> {
    const start = this.started(now), out = new Set<string>();
    if (start) for (const code of this.#codes.keys()) if (code.startsWith(start)) out.add(code[start.length]!);
    return out;
  }
}
