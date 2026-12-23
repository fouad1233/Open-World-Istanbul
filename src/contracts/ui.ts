/** Screen furniture. DOM and CSS on top of the canvas; every module styles its own root element. */
import type { LocalText, Point3, Unsubscribe } from './common.ts';

export type UiLayer = 'world' | 'hud' | 'prompt' | 'menu' | 'modal' | 'loading' | 'debug';

export interface UiService {
  /** Adds a root element to a layer. Layers stack in the order of `UiLayer`. */
  mount(layer: UiLayer, element: HTMLElement): Unsubscribe;
  /** Text in the player's language. */
  t(text: LocalText): string;
  /** `12.500 ₺` */
  money(amount: number): string;
  /** Hides the HUD for photos and cutscenes. */
  hudVisible: boolean;
  /** A menu is open and the game should ignore movement. */
  readonly menuOpen: boolean;
  /** Pushes the `menu` input context and pauses unless `pause` is false. */
  openMenu(id: string, opts?: { pause?: boolean }): Unsubscribe;
}

export type BlipIcon =
  | 'waypoint' | 'mission' | 'job' | 'race' | 'shop' | 'food' | 'cafe' | 'clothes' | 'weapon' | 'garage' | 'dealer' | 'home'
  | 'hospital' | 'police' | 'airport' | 'marina' | 'ferry' | 'station' | 'landmark' | 'viewpoint' | 'collectible' | 'car' | 'enemy' | 'friend';

export interface Blip {
  position: Point3;
  icon: BlipIcon;
  color?: string;
  label?: LocalText;
  /** Stays on the edge of the radar when far away. */
  sticky?: boolean;
  /** `map` = full-screen map only. */
  show?: 'both' | 'map' | 'radar';
}

export interface MapService {
  addBlip(blip: Blip): Unsubscribe;
  readonly blips: ReadonlySet<Blip>;
  /** Route guidance over the road graph; null clears it. */
  setWaypoint(at: { x: number; z: number } | null): void;
  readonly waypoint: { x: number; z: number } | null;
  readonly route: ReadonlyArray<readonly [number, number, number]> | null;
}
