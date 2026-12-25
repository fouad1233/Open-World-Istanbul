import type { GameContext, GameModule, Unsubscribe } from '@contracts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/transit.ts';
import '@contracts/ext/trains.ts';
import { Anglers } from './anglers.ts';
import { Passage } from './passage.ts';
import { Port } from './port.ts';
import type { RouteFile } from './sea/course.ts';
import routes from './data/routes.json' with { type: 'json' };

let ctx: GameContext;
let port: Port, passage: Passage, anglers: Anglers;
let offs: Unsubscribe[] = [];
let wait = 0, cost = 0;

const busy = (hour: number): number => (hour < 6 ? 0.2 : hour < 10 ? 1.2 : hour < 16 ? 0.9 : hour < 21 ? 1.3 : 0.6);

/** For tests and pictures. */
export const portOf = (): Port => port;

export default {
  init(context) {
    ctx = context;
    const file = routes as unknown as RouteFile;
    port = new Port(ctx, file);
    passage = new Passage(ctx, port);
    // Nobody anchors where the ferries go.
    const lanes = new Set<string>();
    for (const l of file.lines) for (const g of l.legs) for (let i = 0; i < g.length; i += 2) lanes.add(`${Math.round(g[i]! / 60)}/${Math.round(g[i + 1]! / 60)}`);
    for (const g of [file.strait.south, file.strait.north]) for (let i = 0; i < g.length; i += 2) lanes.add(`${Math.round(g[i]! / 60)}/${Math.round(g[i + 1]! / 60)}`);
    anglers = new Anglers(ctx, (x, z) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => lanes.has(`${Math.round(x / 60) + a}/${Math.round(z / 60) + b}`))));
    ctx.services.tryGet('transit')?.register(port);
    const { events, debug } = ctx;
    offs = [
      events.on('vehicle:entered', ({ vehicle, who, seat }) => {
        if (who.kind === 'player' && vehicle.def.kind === 'boat' && vehicle.def.seats.find((s) => s.id === seat)?.role === 'driver') port.take(vehicle);
      }),
      debug.value('Ferries', 'ships / near', () => `${port.harbour.sailors.length} / ${port.vessels.size}`),
      debug.value('Ferries', 'people, anglers', () => `${passage.count}, ${anglers.count}`),
      debug.value('Ferries', 'ms per frame', () => cost.toFixed(2)),
      debug.value('Ferries', 'player', () => { const s = passage.ship; return s ? `${s.voyage.name} ${(s.voyage.v * 1.944).toFixed(1)} kn, ${s.voyage.late.toFixed(0)} s late` : 'ashore'; }),
    ];
  },

  fixedUpdate(dt) {
    const t = performance.now();
    port.fixedUpdate(dt);
    cost += (performance.now() - t) * 0.05;
  },

  update(dt) {
    const t = performance.now(), { services } = ctx, player = services.tryGet('player'), eye = services.tryGet('render')?.camera.position ?? player?.position, at = player?.position ?? eye;
    if (player) passage.update(dt, player);
    if (at && (wait -= dt) <= 0) {
      wait = 0.4;
      port.gather(at);
      passage.furnish(at, busy(services.tryGet('environment')?.timeOfDay ?? 12));
      anglers.update(at);
    }
    if (eye) port.draw(eye);
    cost += (performance.now() - t - cost) * 0.05;
  },

  dispose() {
    for (const off of offs) off();
    passage.dispose();
    anglers.dispose();
    port.dispose();
  },
} satisfies GameModule;
