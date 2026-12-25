/** Capital letters made of strokes on a 4 x 6 grid (y down), so a label can be drawn in any size and direction. Accents are added by rule. */
const S = {
  A: '0 6 2 0 4 6|1 4 3 4', B: '0 3 3 3 4 2 4 1 3 0 0 0 0 6 3 6 4 5 4 4 3 3', C: '4 1 3 0 1 0 0 1 0 5 1 6 3 6 4 5', D: '0 0 0 6 2 6 4 4 4 2 2 0 0 0', E: '4 0 0 0 0 6 4 6|0 3 3 3', F: '4 0 0 0 0 6|0 3 3 3',
  G: '4 1 3 0 1 0 0 1 0 5 1 6 3 6 4 5 4 3 2 3', H: '0 0 0 6|4 0 4 6|0 3 4 3', I: '0 0 0 6', J: '3 0 3 5 2 6 1 6 0 5', K: '0 0 0 6|4 0 0 4|1 3 4 6', L: '0 0 0 6 4 6', M: '0 6 0 0 2 3 4 0 4 6', N: '0 6 0 0 4 6 4 0',
  O: '1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 1 0', P: '0 6 0 0 3 0 4 1 4 2 3 3 0 3', Q: '1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 1 0|2 4 4 6', R: '0 6 0 0 3 0 4 1 4 2 3 3 0 3|2 3 4 6', S: '4 1 3 0 1 0 0 1 0 2 1 3 3 3 4 4 4 5 3 6 1 6 0 5',
  T: '0 0 4 0|2 0 2 6', U: '0 0 0 5 1 6 3 6 4 5 4 0', V: '0 0 2 6 4 0', W: '0 0 1 6 2 2 3 6 4 0', X: '0 0 4 6|4 0 0 6', Y: '0 0 2 3 4 0|2 3 2 6', Z: '0 0 4 0 0 6 4 6',
  0: '1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 1 0', 1: '0 1 1 0 1 6', 2: '0 1 1 0 3 0 4 1 4 2 0 6 4 6', 3: '0 1 1 0 3 0 4 1 4 2 3 3 4 4 4 5 3 6 1 6 0 5|1 3 3 3', 4: '3 6 3 0 0 4 4 4', 5: '4 0 0 0 0 3 3 3 4 4 4 5 3 6 1 6 0 5',
  6: '4 1 3 0 1 0 0 1 0 5 1 6 3 6 4 5 4 4 3 3 0 3', 7: '0 0 4 0 1 6', 8: '1 3 0 2 0 1 1 0 3 0 4 1 4 2 3 3 1 3 0 4 0 5 1 6 3 6 4 5 4 4 3 3', 9: '0 5 1 6 3 6 4 5 4 1 3 0 1 0 0 1 0 2 1 3 4 3',
  // Small letters of OSM ids and units.
  w: '0 2 1 6 2 3 3 6 4 2', r: '0 2 0 6|0 3 1 2 3 2', m: '0 6 0 2 1 2 2 3 2 6|2 3 3 2 4 3 4 6', k: '0 0 0 6|3 2 0 4|1 3.5 3 6',
  '.': '0 5.6 0 6', ',': '1 5 0 7', '-': '0 3 3 3', '/': '0 6 3 0', '&': '4 6 1 1 2 0 3 1 0 4 0 5 1 6 2 6 4 4', '(': '1 -1 0 1 0 5 1 7', ')': '0 -1 1 1 1 5 0 7', ':': '0 1.6 0 2|0 5 0 5.4', '+': '0 3 4 3|2 1 2 5', '>': '0 1 3 3 0 5', '°': '0 0 1 0 1 1 0 1 0 0',
};
const parse = (s) => s.split('|').map((l) => l.split(' ').map(Number).reduce((o, v, i) => (i % 2 ? o.at(-1).push(v) : o.push([v]), o), []));
const GLYPHS = new Map(Object.entries(S).map(([c, s]) => {
  const lines = parse(s);
  return [c, { lines, width: Math.max(...lines.flat().map((p) => p[0])) }];
}));
/** Combining marks as offsets from the middle of the letter. */
const MARKS = { '\u0327': '0 6 0 7 -1 8', '\u0306': '-1.2 -2.2 0 -1.3 1.2 -2.2', '\u0307': '0 -2 0 -1.6', '\u0308': '-1 -2 -1 -1.6|1 -2 1 -1.6', '\u0302': '-1 -1.2 0 -2.2 1 -1.2', '\u0301': '0 -1.2 1 -2.2', '\u0300': '0 -1.2 -1 -2.2' };

/** Strokes of a text in font units, starting at x = 0, and its width. `raw` keeps small letters (ids). */
export function strokes(text, raw = false) {
  const lines = [];
  let x = 0, last = null;
  for (const c of (raw ? text : text.toLocaleUpperCase('tr')).normalize('NFD')) {
    if (MARKS[c]) {
      if (last) for (const l of parse(MARKS[c])) lines.push(l.map(([a, b]) => [last.x + last.width / 2 + a, b]));
      continue;
    }
    const g = GLYPHS.get(c);
    if (!g) {
      x += 3;
      continue;
    }
    last = { x, width: g.width };
    for (const l of g.lines) lines.push(l.map(([a, b]) => [x + a, b]));
    x += g.width + 2;
  }
  return { lines, width: Math.max(0, x - 2) };
}
