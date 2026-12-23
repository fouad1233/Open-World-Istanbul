/** Colour at `t` (0..1) of a row of evenly spaced colours. */
export function blend(colors: readonly string[], t: number): string {
  const at = Math.min(Math.max(t, 0), 1) * (colors.length - 1), i = Math.min(Math.floor(at), Math.max(0, colors.length - 2)), f = at - i;
  const a = parse(colors[i]!), b = parse(colors[i + 1] ?? colors[i]!);
  return `#${a.map((v, k) => Math.round(v + (b[k]! - v) * f).toString(16).padStart(2, '0')).join('')}`;
}

const parse = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
