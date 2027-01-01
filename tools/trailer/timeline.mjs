/** cut.json in whole pictures: nothing here knows files or ffmpeg. */

/**
 * The parts of the film one after the other. `start`, `frames` in pictures of the film, `first` = the picture of the clip it begins with.
 * A part lasts until the next one; `until` of a part that is shown in several quick looks is not needed, every look is a part.
 */
export function partsOf({ seconds, fps, parts }) {
  const at = (t) => Math.round(t * fps);
  return parts.map((p, i) => {
    const start = at(p.at), end = at(parts[i + 1]?.at ?? seconds);
    if (end <= start) throw new Error(`cut.json: ${p.clip ?? p.piece} at ${p.at} has no length`);
    return { ...p, start, frames: end - start, first: at(p.from ?? 0) };
  });
}

/** What lies over a part: `wait` pictures until it begins in this part, `first` = the picture of its file with which it begins here, `show` = how many. `until` ends it with a cut. */
export async function layersOf(part, over, fps, lengthOf) {
  const out = [];
  for (const l of over) {
    const start = Math.round(l.at * fps), end = Math.min(start + (await lengthOf(l)), l.until ? Math.round(l.until * fps) : Infinity);
    if (end <= part.start || start >= part.start + part.frames) continue;
    out.push({ ...l, wait: Math.max(0, start - part.start), first: Math.max(0, part.start - start), show: end - Math.max(start, part.start) });
  }
  return out;
}
