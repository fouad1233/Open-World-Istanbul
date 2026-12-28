/**
 * Additions of the `radio` module.
 *
 * All stations share the audio clock: second `t` of the AudioContext is always the same moment of a station's
 * programme, so a station has moved on when the player tunes back to it.
 */
import type { LocalText, Point3 } from '../common.ts';

/** What a station sends at this moment. */
export interface OnAir {
  kind: 'song' | 'jingle' | 'link';
  /** Empty for jingles and links. */
  title: string;
  artist: string;
  /** Length of the item and position in it. */
  seconds: number;
  elapsed: number;
  /** Spoken text; `at` in seconds from the start of the item. */
  lines: ReadonlyArray<{ at: number; text: LocalText }>;
}

/** What `RadioStation.start` returns when the station is made with `@kit/music`. */
export interface StationVoice {
  stop(): void;
  nowPlaying(): { title: string; artist: string };
  onAir?(): OnAir | null;
  /** False while the item on the air cannot be heard yet because its file is on the way. */
  ready?(): boolean;
}

export interface WheelEntry {
  id: string;
  name: string;
  frequency: string;
  color: string;
  genre: LocalText;
  dj: LocalText;
}

/** A loudspeaker in the world. `setPosition` follows a moving car. */
export interface RadioSpeaker {
  setPosition(p: Point3): void;
  setVolume(v: number): void;
  stop(): void;
}

declare module '../audio.ts' {
  interface RadioService {
    /** Everything a station wheel shows, sorted by frequency. `null` (radio off) is the caller's own slice. */
    wheel?(): readonly WheelEntry[];
    /** Puts a radio into the world: `car` = bass through closed windows, `shop` = small speaker, `open` = full sound of a beach bar. */
    speaker?(station: string, position: Point3, kind: 'car' | 'shop' | 'open'): RadioSpeaker;
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    /** A new song, jingle or spoken link on the station the player listens to; title and artist are empty between songs. */
    'radio:song': { station: string; title: string; artist: string };
  }
}

declare module '../kernel.ts' {
  interface GameSettings {
    /** The presenter speaks with the browser's Turkish voice, if there is one. Default true. */
    radioVoice?: boolean;
  }
}
