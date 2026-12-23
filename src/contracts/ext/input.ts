/**
 * Additions of the `input` module.
 *
 * Signs of the axes: `move-x`, `steer`, `roll` + = right · `move-y`, `throttle` + = forward · `pitch` + = nose up ·
 * `yaw` + = nose to the LEFT (like `rotation.y`) · `collective` + = climb · `look-x` + = right, `look-y` + = up.
 *
 * Keys: `KeyE`, `Space`, `ArrowUp` (KeyboardEvent.code, the same place on every keyboard layout), `Mouse0`..`Mouse4`,
 * `WheelUp`, `WheelDown`, `PadA`, `PadRT`, `PadUp`... On an axis a key carries its direction: `+KeyD`, `-KeyA`, `+PadLX`.
 *
 * `onLetter` sends lower-case a-z whatever the layout: `ş` arrives as `s`, `ı` and `İ` as `i`.
 */
declare module '../player.ts' {
  interface InputService {
    /** Radians the view turns in this frame, from mouse, stick and touch; sensitivity and inversion are applied. x + = right, y + = up. */
    readonly look?: Readonly<{ x: number; y: number }>;
    /** Readable name of a key: `Space` → `Boşluk`, `PadA` → `A`. */
    keyLabel?(key: string): string;
    /** For the key settings: the next key, button or stick the player touches; null after Escape. Nothing else reacts to it. */
    capture?(): Promise<string | null>;
    /** Back to the default keys. */
    resetBindings?(): void;
  }
}

declare module '../kernel.ts' {
  interface GameSettings {
    /** Keys the player changed, by action or axis id. */
    keys?: Readonly<Record<string, readonly string[]>>;
    /** Pulling the stick of an aircraft back lifts the nose; true turns it round. */
    invertFlight?: boolean;
  }
}

export {};
