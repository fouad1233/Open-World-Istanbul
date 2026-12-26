import type { DebugItem, GameContext } from '@contracts';
import type { Kernel, LogEntry, ModuleReport } from '@core';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  e.append(...children);
  return e;
}

/** `main.ts` puts the kernel on the window; module reports and the log are not part of the game context. */
export const kernel = (): Partial<Kernel> | undefined => (window as { owi?: Partial<Kernel> }).owi;

const show = (v: string | number | boolean): string => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(Math.abs(v) < 10 ? 2 : 1)) : typeof v === 'boolean' ? (v ? 'yes' : 'no') : v);

interface Line {
  item: DebugItem;
  root: HTMLElement;
  text: string;
  /** Reads the live value and writes it when it differs. */
  read(): void;
}

function line(item: DebugItem): Line {
  const text = `${item.group} ${item.label}`.toLowerCase();
  const root = el('label', `dbg-line dbg-${item.kind}`, el('span', '', item.label));
  let last: unknown;
  const guarded = (read: () => void) => (): void => {
    try {
      read();
    } catch (error) {
      // One broken read must not stop the panel.
      root.title = String(error);
      root.classList.add('broken');
    }
  };
  if (item.kind === 'value') {
    const out = el('output');
    root.append(out);
    return { item, root, text, read: guarded(() => {
      const now = show(item.read());
      if (now !== last) out.textContent = last = now;
    }) };
  }
  if (item.kind === 'action') {
    const button = el('button', '', item.label);
    button.addEventListener('click', () => item.run());
    root.replaceChildren(button);
    return { item, root, text, read() {} };
  }
  const input = el('input');
  if (item.kind === 'toggle') {
    input.type = 'checkbox';
    input.addEventListener('change', () => item.set(input.checked));
    root.append(input);
    return { item, root, text, read: guarded(() => {
      const now = item.get();
      if (now !== last) input.checked = last = now;
    }) };
  }
  const out = el('output');
  Object.assign(input, { type: 'range', min: String(item.min), max: String(item.max), step: String(item.step) });
  input.addEventListener('input', () => item.set(Number(input.value)));
  root.append(input, out);
  return { item, root, text, read: guarded(() => {
    const now = item.get();
    if (now === last) return;
    last = now;
    out.textContent = show(now);
    if (document.activeElement !== input || !input.matches(':active')) input.value = String(now);
  }) };
}

/** Everything modules registered with `ctx.debug`, in one folding group per name. */
export class ItemList {
  readonly root = el('div', 'dbg-items');
  readonly #ctx: GameContext;
  #lines: Line[] = [];
  #groups = new Map<string, HTMLDetailsElement>();
  readonly #closed = new Set<string>();
  #filter = '';

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  set filter(text: string) {
    this.#filter = text.trim().toLowerCase();
    this.#applyFilter();
  }

  /** Modules add and remove items at any time. */
  #rebuild(): void {
    const { items } = this.#ctx.debug;
    if (items.length === this.#lines.length && items.every((item, i) => this.#lines[i]!.item === item)) return;
    const kept = new Map(this.#lines.map((l) => [l.item, l]));
    this.#lines = items.map((item) => kept.get(item) ?? line(item));
    this.#groups = new Map();
    for (const l of this.#lines) {
      let group = this.#groups.get(l.item.group);
      if (!group) {
        const name = l.item.group;
        group = el('details', 'dbg-group', el('summary', '', name));
        group.open = !this.#closed.has(name);
        group.addEventListener('toggle', (e) => {
          if (this.#filter) return;
          if ((e.currentTarget as HTMLDetailsElement).open) this.#closed.delete(name);
          else this.#closed.add(name);
        });
        this.#groups.set(name, group);
      }
      group.append(l.root);
    }
    this.root.replaceChildren(...[...this.#groups].sort(([a], [b]) => a.localeCompare(b)).map(([, g]) => g));
    this.#applyFilter();
  }

  #applyFilter(): void {
    for (const l of this.#lines) l.root.hidden = !l.text.includes(this.#filter);
    for (const [name, group] of this.#groups) {
      group.hidden = ![...group.children].some((c) => c.tagName !== 'SUMMARY' && !(c as HTMLElement).hidden);
      group.open = this.#filter ? true : !this.#closed.has(name);
    }
  }

  refresh(): void {
    this.#rebuild();
    for (const l of this.#lines) if (!l.root.hidden && l.root.parentElement instanceof HTMLDetailsElement && l.root.parentElement.open) l.read();
  }
}

/** State, time per frame, start time and errors of every module; the slowest first. */
export class ModuleTable {
  readonly root = el('table', 'dbg-modules');
  readonly #rows = new Map<string, HTMLTableCellElement[]>();
  readonly #body = el('tbody');

  constructor() {
    this.root.append(el('thead', '', el('tr', '', ...['module', 'ms', 'start', 'err'].map((t) => el('th', '', t)))), this.#body);
  }

  refresh(): void {
    const reports = [...(kernel()?.reports?.values() ?? [])];
    const order = (r: ModuleReport): number => (r.state === 'failed' ? 1000 : r.state === 'skipped' ? -1 : r.frameMs);
    reports.sort((a, b) => order(b) - order(a) || a.id.localeCompare(b.id));
    reports.forEach((r, i) => {
      let cells = this.#rows.get(r.id);
      if (!cells) {
        cells = [el('td'), el('td'), el('td'), el('td')];
        this.#rows.set(r.id, cells);
        this.#body.append(el('tr', '', ...cells));
      }
      const row = cells[0]!.parentElement as HTMLTableRowElement;
      const texts = [r.id, r.state === 'running' ? r.frameMs.toFixed(2) : r.state, String(Math.round(r.loadMs + r.initMs + r.startMs)), r.errors ? String(r.errors) : ''];
      texts.forEach((t, k) => cells[k]!.textContent !== t && (cells[k]!.textContent = t));
      const name = r.state === 'failed' ? 'bad' : r.state !== 'running' ? 'off' : r.frameMs > 0.5 ? 'slow' : '';
      if (row.className !== name) row.className = name;
      if (r.reason && row.title !== r.reason) row.title = r.reason;
      if (this.#body.children[i] !== row) this.#body.insertBefore(row, this.#body.children[i] ?? null);
    });
  }
}

/** The last warnings and errors, newest first. */
export class LogList {
  readonly root = el('ol', 'dbg-log');
  #last: LogEntry | undefined;

  refresh(): void {
    const entries = (kernel()?.logs?.entries ?? []).filter((e) => e.level === 'warn' || e.level === 'error');
    const last = entries.at(-1);
    if (last === this.#last) return;
    this.#last = last;
    this.root.replaceChildren(...entries.slice(-12).reverse().map((e) => el('li', e.level, el('b', '', e.scope), ` ${e.text.slice(0, 400)}`)));
  }
}
