/** Settings of the `touch` module: how the game is steered on phones and tablets. */
declare module '../kernel.ts' {
  interface GameSettings {
    /** Stick on the right, buttons on the left. */
    touchLeftHanded?: boolean;
    /** Short buzz of the phone at every button. Absent = on. */
    touchHaptics?: boolean;
    /** How cars and boats are steered. Absent = `wheel`. */
    touchSteer?: 'wheel' | 'arrows' | 'tilt';
    /** Size of stick and buttons, 0.8..1.3; absent = 1. */
    touchSize?: number;
    /** 0.4..2.5; absent = 1. */
    touchLook?: number;
  }
}

declare module '../player.ts' {
  interface InputService {
    /** Turns the view by exactly this angle in the next frame, radians, + = right and up: a finger on the glass. */
    turn?(x: number, y: number): void;
  }
}

export {};
