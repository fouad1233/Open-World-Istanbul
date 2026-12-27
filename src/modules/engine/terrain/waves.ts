/** Numbers that the shader of the ground and `meadow.ts` share: where the noise is read and what it does to growing ground. */

/** Metres per picture of noise, and how far it is turned. Fields 600 m, slopes 60 m, patches 8 m, tufts 1.2 m. */
export const WAVES = { region: [2600, 0.1], field: [270, 0.35], patch: [34, 0.6], tuft: [4.9, 0.85] } as const;
/** Shares of the waves in brightness (region, field, patch), straw (the same) and bare soil (patch, tuft), and between which sums straw and soil come. */
export const PATCH = { tone: [0.25, 0.35, 0.4], dry: [0.25, 0.4, 0.35], dryFrom: [0.48, 0.78], worn: [0.6, 0.4], wornFrom: [0.66, 0.84] } as const;
