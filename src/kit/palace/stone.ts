import type { ModelBuilderApi, Vec2 } from '@contracts';

/** A material with its tint. */
export interface Stone { mat: string; tint: string }

/** The stones of one building. */
export interface Masonry {
  wall: Stone;
  /** Mouldings, surrounds, balustrades. */
  trim: Stone;
  /** Shafts of the columns. */
  shaft: Stone;
  /** Window frames. */
  joinery: string;
}

const stone = (mat: string, tint: string): Stone => ({ mat, tint });
const TRIM = stone('limestone-smooth', '#efe8da');

/** Stones of the buildings this kit was measured against. */
export const MASONRY = {
  /** Dolmabahçe: Marmara marble and pale sandstone. */
  dolmabahce: { wall: stone('limestone-pale', '#e6ddca'), trim: TRIM, shaft: stone('marble', '#eee8dc'), joinery: '#6a5140' },
  /** Çırağan: warm stone, shafts of porphyry and green marble. */
  ciragan: { wall: stone('limestone-pale', '#e8d9b8'), trim: stone('limestone-smooth', '#f3ead6'), shaft: stone('marble-red', '#a8685a'), joinery: '#5f4636' },
  beylerbeyi: { wall: stone('limestone-pale', '#e9dfcb'), trim: TRIM, shaft: stone('marble', '#eae2d4'), joinery: '#efe9dc' },
  /** Küçüksu and Ihlamur: white carved marble. */
  marble: { wall: stone('limestone-smooth', '#ebe5d8'), trim: stone('marble', '#f4f0e7'), shaft: stone('marble', '#efeae0'), joinery: '#7a5f48' },
  /** Banks of Karaköy: grey-beige limestone. */
  karakoy: { wall: stone('limestone', '#c9beA6'), trim: stone('limestone-smooth', '#d8cdb7'), shaft: stone('granite', '#a59b90'), joinery: '#4a3a2e' },
  /** First national style: honey-coloured stone and white marble. */
  national: { wall: stone('limestone', '#d6c7a6'), trim: stone('limestone-smooth', '#ebe2cd'), shaft: stone('marble', '#e9e3d6'), joinery: '#54402f' },
  embassy: { wall: stone('plaster', '#d9b48c'), trim: stone('limestone-smooth', '#f0e8d8'), shaft: stone('limestone-smooth', '#f0e8d8'), joinery: '#f3eee4' },
  hotel: { wall: stone('stucco-white', '#ebdfc6'), trim: stone('limestone-smooth', '#f6f0e2'), shaft: stone('limestone-smooth', '#f6f0e2'), joinery: '#6b4a34' },
  museum: { wall: stone('limestone', '#d8ccb2'), trim: stone('limestone-smooth', '#e8dec9'), shaft: stone('limestone-smooth', '#e8dec9'), joinery: '#54483c' },
  /** Gate of the Ministry of War, today the university. */
  beyazit: { wall: stone('limestone', '#d8c49c'), trim: stone('marble', '#efe9db'), shaft: stone('marble', '#e6dfd0'), joinery: '#3f5a47' },
} as const satisfies Record<string, Masonry>;

/** Sets the material and its tint. */
export const lay = (b: ModelBuilderApi, s: Stone): ModelBuilderApi => b.mat(s.mat, s.tint);

/** Turned body from relative `[radius, height]` points. */
export function turned(b: ModelBuilderApi, profile: readonly Vec2[], r: number, h: number, segments: number, y = 0, half = false): void {
  b.lathe(profile.map(([x, v]): Vec2 => [x * r, y + v * h]), { segments, caps: false, ...(half ? { start: 0, sweep: Math.PI } : {}) });
}

/** Path around the front and both sides of something that stands before a wall on z = 0. */
export const threeSides = (x: number, half: number, out: number): Vec2[] => [[x + half, 0], [x + half, -out], [x - half, -out], [x - half, 0]];
