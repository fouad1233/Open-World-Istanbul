import type { GameContext, LocalText } from '@contracts';
import type { PhoneMessage } from '@contracts/ext/phone.ts';

export interface Kept {
  id: string;
  from: LocalText;
  text: LocalText;
  kind: NonNullable<PhoneMessage['kind']>;
  /** Day and hour of the game. */
  day: number;
  hour: number;
  read: boolean;
  mine?: boolean;
}

/** More than anybody scrolls back. */
const KEEP = 80;

/** Messages, newest last. Buttons live only as long as the page. */
export class Inbox {
  readonly #ctx: GameContext;
  readonly #handlers = new Set<() => void>();
  readonly #actions = new Map<string, NonNullable<PhoneMessage['actions']>>();
  /** Newest arrival, for the card in the corner. */
  onArrival: ((m: PhoneMessage) => void) | null = null;
  list: Kept[] = [];
  #count = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  get unread(): number {
    return this.list.reduce((n, m) => n + (m.read ? 0 : 1), 0);
  }

  add(m: PhoneMessage, mine = false): boolean {
    if (m.id && this.list.some((x) => x.id === m.id)) return false;
    const { services, events } = this.#ctx, environment = services.tryGet('environment'), id = m.id ?? `m${Date.now().toString(36)}${this.#count++}`;
    this.list.push({ id, from: m.from, text: m.text, kind: m.kind ?? 'person', day: environment?.day ?? 0, hour: environment?.timeOfDay ?? 12, read: mine, ...(mine && { mine }) });
    if (this.list.length > KEEP) this.list.splice(0, this.list.length - KEEP);
    if (m.actions) this.#actions.set(id, m.actions);
    if (!mine) {
      services.tryGet('audio')?.play('ui.phone', { bus: 'ui' });
      events.emit('phone:message', { from: m.from, text: m.text });
      this.onArrival?.(m);
    }
    this.tell();
    return true;
  }

  actions(id: string): NonNullable<PhoneMessage['actions']> {
    return this.#actions.get(id) ?? [];
  }

  answered(id: string): void {
    this.#actions.delete(id);
    this.tell();
  }

  read(from: LocalText): void {
    let changed = false;
    for (const m of this.list) if (!m.read && m.from.tr === from.tr) changed = m.read = true;
    if (changed) this.tell();
  }

  onChange(handler: () => void): () => void {
    this.#handlers.add(handler);
    return () => void this.#handlers.delete(handler);
  }

  tell(): void {
    for (const h of [...this.#handlers]) h();
  }
}
