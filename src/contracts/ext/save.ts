/** Additions of the `save` module: files, damaged saves, statistics. */
export interface PlayerStatistics {
  /** Seconds. */
  readonly playTime: number;
  /** Metres. */
  readonly walked: number;
  readonly driven: number;
  readonly sailed: number;
  readonly flown: number;
  readonly ridden: number;
  readonly swum: number;
  /** Everything else that is counted: `item:simit`, `spent`, `deaths`... */
  count(key: string): number;
  /** Modules may count their own things: `add('fish-caught')`. */
  add(key: string, n?: number): void;
}

declare module '../life.ts' {
  interface SaveService {
    /** Deletes a slot. */
    remove?(slot: string): Promise<void>;
    /** The slot as a file the player can keep. */
    exportFile?(slot: string): Promise<Blob | null>;
    /** Checks the file and puts it into the slot; false when it is damaged or something else. */
    importFile?(file: Blob, slot: string): Promise<boolean>;
    /** Asks for an autosave at the next calm moment: after buying, sleeping, a finished job. */
    requestAutosave?(reason: string): void;
    readonly statistics?: PlayerStatistics;
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    'save:written': { slot: string; auto: boolean };
    'save:loaded': { slot: string };
  }
}
