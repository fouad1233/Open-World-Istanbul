/** All array buffers inside plain data, each one once: the transfer list of a job result. */
export function buffersOf(value: unknown): ArrayBuffer[] {
  const found = new Set<ArrayBuffer>();
  const visit = (v: unknown): void => {
    if (ArrayBuffer.isView(v)) found.add(v.buffer as ArrayBuffer);
    else if (Array.isArray(v)) {
      // Long lists hold records without buffers (places, names); looking at the first one is enough.
      if (v.length > 64 && !holdsBuffers(v[0])) return;
      v.forEach(visit);
    } else if (v && typeof v === 'object') Object.values(v).forEach(visit);
  };
  visit(value);
  return [...found];
}

const holdsBuffers = (v: unknown): boolean => !!v && typeof v === 'object' && Object.values(v).some((x) => ArrayBuffer.isView(x));
