/** A layer of the wall that repeats upwards. */
export interface Course {
  h: number;
  mat: string;
  /** Patches of the wall take one of these colours. */
  tints: readonly string[];
  /** Texture scale; above 1 = smaller stones. */
  uv?: number;
}

/** How a wall is built. */
export interface Masonry {
  courses: readonly Course[];
  /** What shows where the facing has fallen off, and on the broken crest. */
  core: Course;
  /** One surface for the skyline. */
  far: Course;
  /** Trim of arches. */
  arch: Course;
  /** Unevenness of the face in metres. */
  bump: number;
  /** Colours of single blocks that stand proud of the face. */
  blocks: readonly string[];
  /** Blocks per square metre. */
  density: number;
}

const BRICK = ['#9b634b', '#925a43', '#a26c53', '#8b5641'], BYZANTINE_STONE = ['#a79c85', '#9e937c', '#aea38d', '#968b76', '#a59778', '#a29a88'];
const rubble = (tint: string, uv = 0.62): Course => ({ h: 1, mat: 'rubble-wall', tints: [tint], uv });
const brick: Course = { h: 0.5, mat: 'brick-old', tints: BRICK, uv: 1.05 };

/** Masonry of the fortifications and ruins of Istanbul. */
export const MASONRY = {
  /** Theodosian land walls: small squared limestone, bands of five rows of brick through the whole core. */
  theodosian: {
    courses: [{ h: 2.55, mat: 'limestone', tints: BYZANTINE_STONE, uv: 1.4 }, brick],
    core: rubble('#8d8069'), far: { h: 1, mat: 'brick-byzantine', tints: ['#ab9479'] }, arch: { ...brick, tints: BRICK.slice(0, 2) }, bump: 0.05, blocks: BYZANTINE_STONE, density: 0.16,
  },
  /** Walls restored in the 1980s: the same pattern, clean and even. */
  restored: {
    courses: [{ h: 2.4, mat: 'limestone', tints: ['#bfb59f', '#b9ae98', '#c4baa5'], uv: 1.4 }, { h: 0.45, mat: 'brick', tints: ['#a87059', '#a06a54'] }],
    core: rubble('#a09279'), far: { h: 1, mat: 'brick-byzantine', tints: ['#c0a68a'] }, arch: { h: 1, mat: 'brick', tints: ['#a96148'] }, bump: 0.012, blocks: ['#d3cab6', '#c4b9a1'], density: 0.05,
  },
  /** Sea walls: patched with whatever was at hand, dark and wet at the foot. */
  sea: {
    courses: [{ h: 1.5, mat: 'limestone', tints: ['#9b907b', '#8f8571', '#a69b84', '#877d6a'], uv: 1.1 }, { h: 1.3, mat: 'rubble-wall', tints: ['#94876f', '#8a7e68', '#9d9079'], uv: 0.6 }, { ...brick, h: 0.38 }],
    core: rubble('#7f735f'), far: { h: 1, mat: 'limestone', tints: ['#9b8f7a'] }, arch: brick, bump: 0.08, blocks: ['#b5a98f', '#d6cfbf', '#8d8371'], density: 0.22,
  },
  /** Rumeli Hisarı and Anadolu Hisarı: grey rubble in thin courses with bits of brick between. */
  ottoman: {
    courses: [{ h: 1.6, mat: 'rubble-wall', tints: ['#b3a892', '#a39985', '#bcb29e', '#978e7c'], uv: 0.55 }, { h: 1.1, mat: 'limestone', tints: ['#b5ac98', '#a69d8a', '#bfb6a3'], uv: 1.3 }],
    core: rubble('#8f8571'), far: { h: 1, mat: 'rubble-wall', tints: ['#aba08b'], uv: 0.55 }, arch: { ...brick, tints: ['#a96f55'] }, bump: 0.05, blocks: ['#c4bba8', '#a89f8c', '#b07a5e'], density: 0.14,
  },
  /** Genoese walls of Galata and Galata Tower: roughly squared grey-brown stone without brick bands. */
  genoese: {
    courses: [{ h: 2.2, mat: 'limestone', tints: ['#a1947d', '#988b75', '#a99c85', '#92866f'], uv: 1.3 }, { h: 1.4, mat: 'rubble-wall', tints: ['#a3957e', '#93866f', '#ad9f87'], uv: 0.55 }],
    core: rubble('#857963'), far: { h: 1, mat: 'limestone', tints: ['#a09279'] }, arch: { ...brick, tints: ['#9a6048'] }, bump: 0.045, blocks: ['#b8ab94', '#94886f', '#a5977f'], density: 0.12,
  },
  /** Golden Gate: large blocks of white marble, weathered to grey and honey. */
  marble: {
    courses: [{ h: 1.6, mat: 'limestone-pale', tints: ['#d9d3c4', '#cbc4b3', '#e0dacb', '#bfb8a8', '#d6c8ab'], uv: 0.5 }],
    core: rubble('#a59a85'), far: { h: 1, mat: 'limestone-pale', tints: ['#d2cbbb'], uv: 0.5 }, arch: { h: 1, mat: 'limestone-pale', tints: ['#dcd6c8'], uv: 0.6 }, bump: 0.025, blocks: ['#e3ddcf', '#c4bdad'], density: 0.05,
  },
  /** Aqueduct of Valens: big hewn blocks below; the second tier is drawn with `theodosian`. */
  hewn: {
    courses: [{ h: 2.4, mat: 'limestone', tints: ['#a89d86', '#9e937c', '#b0a58e', '#978c75'], uv: 0.62 }],
    core: rubble('#8a7e68'), far: { h: 1, mat: 'limestone', tints: ['#a89c84'], uv: 0.62 }, arch: { h: 1, mat: 'limestone', tints: ['#a1957d'], uv: 0.7 }, bump: 0.07, blocks: ['#bbb098', '#978c75'], density: 0.12,
  },
  /** Bare core: walls that lost their facing. */
  core: {
    courses: [{ h: 1.2, mat: 'rubble-wall', tints: ['#9b8e77', '#867a65', '#a89b83', '#7a705d'], uv: 0.5 }, { h: 0.8, mat: 'rubble-wall', tints: ['#8f836d', '#a3957c'], uv: 0.6 }],
    core: rubble('#7f745f'), far: { h: 1, mat: 'rubble-wall', tints: ['#918570'] }, arch: brick, bump: 0.16, blocks: ['#a89b83', '#c0b59d'], density: 0.3,
  },
} as const satisfies Record<string, Masonry>;

/** Name of a way of building, or your own. */
export type MasonryKind = keyof typeof MASONRY | Masonry;

export const masonry = (kind: MasonryKind): Masonry => (typeof kind === 'string' ? MASONRY[kind] : kind);
