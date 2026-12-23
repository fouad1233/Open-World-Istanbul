/** Turns "something is wrong" into the call that caused it: name, arguments, file and line. */

/** A model that cannot be drawn. The innermost public call adds itself to the message. */
export class ModelError extends Error {
  override name = 'ModelError';
  #located = false;

  locate(name: string, args: readonly unknown[]): void {
    if (this.#located) return;
    this.#located = true;
    const old = this.message;
    this.message = `${describeCall(name, args)}${callSite()}: ${old}`;
    // The stack holds a copy of the first message.
    if (this.stack) this.stack = this.stack.replace(old, this.message);
  }
}

function show(value: unknown, depth = 0): string {
  if (typeof value === 'number') return Number.isInteger(value) || !Number.isFinite(value) ? String(value) : String(+value.toFixed(3));
  if (typeof value === 'string') return `'${value}'`;
  if (typeof value === 'function') return 'fn';
  if (Array.isArray(value) || ArrayBuffer.isView(value)) {
    const list = Array.from(value as ArrayLike<unknown>);
    if (depth > 1 || list.length > 6) return `[${list.length} items]`;
    return `[${list.map((v) => show(v, depth + 1)).join(', ')}]`;
  }
  if (value && typeof value === 'object') {
    if (depth > 1) return '{...}';
    return `{ ${Object.entries(value).map(([k, v]) => `${k}: ${show(v, depth + 1)}`).join(', ')} }`;
  }
  return String(value);
}

/** `box(2, NaN, 4, { bevel: 0.1 })` */
export function describeCall(name: string, args: readonly unknown[]): string {
  const text = `${name}(${args.map((a) => show(a)).join(', ')})`;
  return text.length > 160 ? `${text.slice(0, 157)}...` : text;
}

/** File and line of the code outside this folder that made the call, when the engine tells. */
export function callSite(): string {
  for (const line of (new Error().stack ?? '').split('\n').slice(1)) {
    if (/\/kit\/model\/(?!.*\.test\.)/.test(line)) continue;
    const m = /(?:\/|\\)?((?:src|dev|tools)\/[^\s?)]+\.ts)(?:\?[^:)]*)?(:\d+)?/.exec(line) ?? /([^/\s()]+\.[jt]s)(?:\?[^:)]*)?(:\d+)?/.exec(line);
    if (m) return ` at ${m[1]}${m[2] ?? ''}`;
  }
  return '';
}
