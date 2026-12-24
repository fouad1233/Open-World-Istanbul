/** Service of the `phone` module: other modules send messages to the player and open apps. */
import type { LocalText, Unsubscribe } from '../common.ts';

export interface PhoneMessage {
  /** Same id = same message, it is not sent twice. Absent = always new. */
  id?: string;
  /** Who writes: one conversation per sender. */
  from: LocalText;
  text: LocalText;
  /** Buttons under the message; they are gone after a reload. The message closes with the first tap. */
  actions?: ReadonlyArray<{ label: LocalText; run(): void }>;
  /** Default `person`. `alert` = weather and city warnings. */
  kind?: 'person' | 'job' | 'alert' | 'bank';
}

export interface PhoneService {
  readonly isOpen: boolean;
  /** Takes the phone out, on the home screen or in an app: `taxi`, `gallery`, `messages`... */
  open(app?: string): void;
  close(): void;
  message(message: PhoneMessage): void;
  readonly unread: number;
  /** One more app on the home screen. */
  addApp(app: PhoneApp): Unsubscribe;
}

export interface PhoneApp {
  id: string;
  title: LocalText;
  /** Inner markup of an SVG with the view box 0 0 24 24, drawn with lines in `currentColor`. */
  icon: string;
  /** Background of the icon. */
  color: string;
  /** Lower comes first; under 10 = the bar at the bottom of the home screen. */
  order: number;
  /** Small number on the icon. */
  badge?(): number;
  /** Fills the empty host each time the app opens; the returned function cleans up. */
  open(host: HTMLElement): Unsubscribe | void;
}

declare module '../services.ts' {
  interface ServiceMap { phone: PhoneService }
}

declare module '../events.ts' {
  interface GameEventMap {
    'phone:opened': { app: string | null };
    'phone:message': { from: LocalText; text: LocalText };
  }
}
