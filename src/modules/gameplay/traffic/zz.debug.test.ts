import { it } from 'vitest';
import { openCity, StreetCorner, toLocal, overlap } from './bench.ts';
it('debug', async () => {
  const clock = { t: 0 }, roads = await openCity(() => clock.t);
  for (const [name, lat, lon] of [['Taksim', 41.0369, 28.985], ['Levent', 41.0782, 29.0118], ['Kadikoy', 40.9906, 29.0263]] as const) {
    clock.t = 0;
    const c = new StreetCorner(roads, toLocal(lat, lon), 18.2, 7), kinds: Record<string, number> = {}, seen = new Set<string>(), shown: string[] = [], stuck = new Map<string, number>();
    let tick = 0;
    c.run(600, 1 / 30, () => {
      clock.t = c.sim.time;
      if (tick++ % 15) return;
      const l = [...c.sim.agents];
      for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
        const a = l[i], b = l[k], key = a.id + '/' + b.id;
        if (seen.has(key) || Math.abs(a.fx - b.fx) + Math.abs(a.fz - b.fz) > 22 || Math.abs(a.y - b.y) > 3 || !overlap(a, b)) continue;
        seen.add(key);
        const rel = a.arc === b.arc ? 'same' : a.arc.id === (b.arc.id ^ 1) ? 'oncoming' : a.arc.to === b.arc.to ? 'sameNode' : a.arc.to === b.arc.from || b.arc.to === a.arc.from ? 'follow' : 'other';
        const cat = `${rel} ${a.turn ? 'T' : '-'}${b.turn ? 'T' : '-'} ${a.body.slim || b.body.slim ? 'slim' : a.body.length > 7 || b.body.length > 7 ? 'bus' : 'car'}`;
        kinds[cat] = (kinds[cat] ?? 0) + 1;
        if (shown.length < 9 && !cat.includes('slim')) shown.push(`${cat}: ` + [a, b].map((q) => `[${q.id} arc${q.arc.id} ${q.arc.edge.class} L${q.arc.length.toFixed(0)} lw${q.arc.laneWidth.toFixed(1)} s${q.s.toFixed(0)} u${q.u.toFixed(1)} lane${q.lane}/${q.arc.lanes} v${q.v.toFixed(1)} ${q.reason} turn${q.turn ? q.turn.from + '>' + q.turn.to + '@' + q.p.toFixed(1) + '/' + q.turn.length.toFixed(1) + ' an' + q.turn.angle.toFixed(1) : ''} claims${q.claims.map((x) => x.turn.node )}]`).join(' '));
      }
      for (const a of l) if (a.stuck > 20 && a.stuck < 20.6) {
        const k = `${a.reason} ${a.arc.edge.class} L${a.arc.length < 26 ? 'short' : 'long'} ${a.turn ? 'turn' : ''} next${a.plan.length} ${a.halt ? 'halt' : ''}`;
        stuck.set(k, (stuck.get(k) ?? 0) + 1);
        if (a.reason !== 'leader') shown.push(`t${c.sim.time.toFixed(0)} STUCK ${a.id} ${k} arc${a.arc.id} s${a.s.toFixed(0)}/${a.arc.length.toFixed(0)} cut${a.arc.cutOut.toFixed(1)} line${(a.arc.length - a.arc.cutOut - a.s).toFixed(1)} len${a.body.length} u${a.u.toFixed(1)} w${a.waited.toFixed(0)} plan ${a.plan} inside ${a.plan[0] !== undefined ? [...c.sim.inside(a.arc.to)].map((o) => `${o.id}:${o.reason}:${o.v.toFixed(1)}:${o.turn ? 'T' : o.arc.id}:${o.claims.map((x) => x.turn.from + '>' + x.turn.to)}`) : ''}`);
      }
    });
    console.log(name, JSON.stringify(kinds), JSON.stringify([...stuck]), '\n' + shown.slice(0, 22).join('\n'));
  }
}, 600000);
