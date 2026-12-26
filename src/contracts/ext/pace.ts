/** How many pictures a second the game draws. Everything above what the eye needs only heats the device. */
declare module '../kernel.ts' {
  interface GameSettings {
    /** Pictures per second at most: a number, or `screen` = as many as the screen shows. Absent = 60. */
    fpsLimit?: '30' | '40' | '60' | 'screen';
  }
}

export {};
