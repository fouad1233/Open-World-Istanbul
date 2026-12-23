/** Programs of `@kit/bridges/light-show.ts` in the order in which the switch on the bridge walks through them. */
export const PROGRAMS = ['calm', 'flag', 'rainbow', 'pulse', 'plain'] as const;
export type Program = (typeof PROGRAMS)[number];

/** What the city shows at this hour: blue and violet in the evening, the flag at nine, all colours before midnight, then quieter. */
export function programAt(hour: number): Program {
  if (hour >= 21 && hour < 22) return 'flag';
  if (hour >= 22) return 'rainbow';
  if (hour < 3) return 'pulse';
  return hour < 12 ? 'plain' : 'calm';
}

export const nextProgram = (now: Program): Program => PROGRAMS[(PROGRAMS.indexOf(now) + 1) % PROGRAMS.length]!;
