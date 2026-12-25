import { drivable, head, walkable, type Net } from './arcs.ts';

/** Number of the part of every node, and how many nodes that part has. */
export interface Parts { part: Uint32Array; size: Uint32Array }

function sizes(part: Uint32Array, parts: number): Parts {
  const n = new Uint32Array(parts), size = new Uint32Array(part.length);
  for (const p of part) n[p]++;
  for (let i = 0; i < part.length; i++) size[i] = n[part[i]];
  return { part, size };
}

/** On foot every street goes both ways: plain flood fill. */
export function footParts(g: Net): Parts {
  const part = new Uint32Array(g.nodes.count).fill(0xffffffff), stack: number[] = [];
  let parts = 0;
  for (let n = 0; n < part.length; n++) {
    if (part[n] !== 0xffffffff) continue;
    part[n] = parts;
    stack.push(n);
    while (stack.length) {
      const v = stack.pop()!;
      for (let k = g.touchStart[v]; k < g.touchStart[v + 1]; k++) {
        const w = head(g, g.touch[k]);
        if (part[w] === 0xffffffff && walkable(g, g.touch[k])) part[w] = parts, stack.push(w);
      }
    }
    parts++;
  }
  return sizes(part, parts);
}

/** Strongly connected parts (Tarjan without recursion): inside one part every place can be reached by car, and left again. */
export function carParts(g: Net): Parts {
  const count = g.nodes.count, none = 0xffffffff, part = new Uint32Array(count).fill(none), order = new Uint32Array(count), low = new Uint32Array(count);
  const next = g.touchStart.slice(0, count), open: number[] = [], path: number[] = [];
  let time = 0, parts = 0;
  for (let root = 0; root < count; root++) {
    if (order[root]) continue;
    path.push(root);
    while (path.length) {
      const v = path[path.length - 1];
      if (!order[v]) order[v] = low[v] = ++time, open.push(v);
      let deeper = false;
      while (next[v] < g.touchStart[v + 1]) {
        const arc = g.touch[next[v]++];
        if (!drivable(g, arc)) continue;
        const w = head(g, arc);
        if (!order[w]) { path.push(w); deeper = true; break; }
        if (part[w] === none) low[v] = Math.min(low[v], order[w]);
      }
      if (deeper) continue;
      path.pop();
      if (path.length) { const u = path[path.length - 1]; low[u] = Math.min(low[u], low[v]); }
      if (low[v] !== order[v]) continue;
      for (let w = -1; w !== v; ) part[w = open.pop()!] = parts;
      parts++;
    }
  }
  return sizes(part, parts);
}
