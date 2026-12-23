import type { ModuleLayer, ModuleManifest } from '@contracts';

export interface ModulePlan {
  /** Start order: providers before consumers. */
  order: ModuleManifest[];
  skipped: Array<{ id: string; reason: string }>;
}

export interface PlanOptions {
  /** Start only these modules and what they require. */
  only?: readonly string[];
  disable?: readonly string[];
}

const LAYER_RANK: Record<ModuleLayer, number> = { engine: 0, gameplay: 1, ui: 2 };

/** Resolves `requires` and `optional` into a start order. Never throws: problems end up in `skipped`. */
export function planModules(manifests: readonly ModuleManifest[], opts: PlanOptions = {}): ModulePlan {
  const skipped: ModulePlan['skipped'] = [];
  const active = new Map<string, ModuleManifest>();
  for (const m of manifests) {
    if (m.enabled === false || opts.disable?.includes(m.id)) skipped.push({ id: m.id, reason: 'disabled' });
    else if (active.has(m.id)) skipped.push({ id: m.id, reason: 'duplicate id' });
    else active.set(m.id, m);
  }

  const providers = (): Map<string, string> => {
    const map = new Map<string, string>();
    for (const m of active.values()) for (const s of m.provides ?? []) if (!map.has(s)) map.set(s, m.id);
    return map;
  };

  if (opts.only?.length) {
    const provider = providers();
    const keep = new Set<string>();
    const visit = (id: string): void => {
      const m = active.get(id);
      if (!m || keep.has(id)) return;
      keep.add(id);
      for (const s of m.requires ?? []) {
        const p = provider.get(s);
        if (p) visit(p);
      }
    };
    opts.only.forEach(visit);
    for (const id of [...active.keys()]) if (!keep.has(id)) active.delete(id);
  }

  // A module whose hard requirement has no provider cannot run; removing it may orphan others.
  for (let changed = true; changed; ) {
    changed = false;
    const provider = providers();
    for (const m of [...active.values()]) {
      const missing = (m.requires ?? []).filter((s) => !provider.has(s));
      if (missing.length) {
        active.delete(m.id);
        skipped.push({ id: m.id, reason: `missing service: ${missing.join(', ')}` });
        changed = true;
      }
    }
  }

  const provider = providers();
  const hard = new Map<string, Set<string>>();
  const soft = new Map<string, Set<string>>();
  for (const m of active.values()) {
    const from = (names: readonly string[] | undefined) =>
      new Set((names ?? []).map((s) => provider.get(s)).filter((p): p is string => p !== undefined && p !== m.id));
    hard.set(m.id, from(m.requires));
    soft.set(m.id, from(m.optional));
  }

  const rank = (m: ModuleManifest): number => LAYER_RANK[m.layer] * 1e6 + (m.order ?? 100);
  const waiting = [...active.values()].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
  const done = new Set<string>();
  const order: ModuleManifest[] = [];
  while (waiting.length) {
    const ready = (sets: ReadonlyArray<Map<string, Set<string>>>) =>
      waiting.findIndex((m) => sets.every((s) => [...s.get(m.id)!].every((d) => done.has(d))));
    let i = ready([hard, soft]);
    if (i < 0) i = ready([hard]);
    if (i < 0) {
      for (const m of waiting) skipped.push({ id: m.id, reason: `dependency cycle: ${[...hard.get(m.id)!].filter((d) => !done.has(d)).join(', ')}` });
      break;
    }
    const [m] = waiting.splice(i, 1);
    done.add(m!.id);
    order.push(m!);
  }
  return { order, skipped };
}
