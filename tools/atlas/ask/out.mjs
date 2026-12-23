/** Terse text for people and agents, or the same facts as JSON. */
import { compass } from '../geo.mjs';

export class Out {
  constructor({ json, limit }) {
    this.json = json;
    this.limit = limit;
    this.lines = [];
    this.data = {};
  }

  line(text) {
    this.lines.push(text);
  }

  /** One line of text, and the values behind it in the JSON. */
  fact(key, value, text) {
    this.data[key] = value;
    if (text) this.lines.push(text);
  }

  /** One line per row, cut at the limit. */
  rows(key, list, format, { limit = this.limit, title } = {}) {
    this.data[key] = list.slice(0, limit);
    if (title && list.length) this.lines.push(title);
    for (const r of list.slice(0, limit)) this.lines.push(`${title ? '  ' : ''}${format(r)}`);
    if (list.length > limit) this.lines.push(`${title ? '  ' : ''}… ${list.length - limit} more (-n ${list.length})`);
  }

  print() {
    return this.json ? JSON.stringify(this.data, (k, v) => (v instanceof Uint8Array ? undefined : v)) : this.lines.join('\n');
  }
}

export const m = (v) => (v >= 1000 ? `${(v / 1000).toFixed(v < 10000 ? 2 : 1)} km` : `${Math.round(v)} m`);
export const n1 = (v) => String(Math.round(v * 10) / 10);
export const dir = (deg) => `${n1(deg)}° ${compass(deg)}`;
/** Joined without the empty parts. */
export const join = (...parts) => parts.filter((p) => p !== null && p !== undefined && p !== '' && p !== false && p !== 0).join(' · ');
export const tally = (list) => Object.entries(list.reduce((t, k) => ((t[k] = (t[k] ?? 0) + 1), t), {})).sort((a, b) => b[1] - a[1]);
