import './seating.css';
import type { GameContext, GameModule, PlayerService } from '@contracts';
import type { SpotPlace, SpotService, WorldSpot } from '@contracts/ext/spots.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/interaction.ts';
import '@contracts/ext/seating.ts';
import { Comfort } from './comfort.ts';
import { edgeLayer } from './edge-layer.ts';
import { GroundProbe } from './ground-probe.ts';
import type { SeatEntry } from './menu.ts';
import { takeSouvenir } from './photo.ts';
import { SeatOffers } from './seat-offers.ts';
import { Sitting } from './sitting.ts';
import { sleep } from './sleep.ts';
import { Table } from './table.ts';

interface Rest {
  sitting: Sitting;
  table: Table;
  comfort: Comfort;
  arrived: boolean;
}

let ctx: GameContext;
let player: PlayerService;
let spots: SpotService;
let probe: GroundProbe;
let offers: SeatOffers;
let rest: Rest | null = null;
let entries: SeatEntry[] = [];
let entriesAge = 0;
let hinted = false;
let offs: Array<() => void> = [];

async function use(spot: WorldSpot): Promise<void> {
  if (rest || player.mode !== 'foot') return;
  const release = spots.claim(spot, player);
  if (!release) return;
  if (spot.kind === 'bed' || spot.kind === 'photo') {
    try {
      const place: SpotPlace = spots.place!(spot, { x: 0, y: 0, z: 0, yaw: 0 });
      await (spot.kind === 'bed' ? sleep(ctx, player) : takeSouvenir(ctx, player, place));
    } finally {
      release();
    }
    return;
  }
  const sitting = new Sitting(ctx, player, spots, probe, spot, release);
  rest = { sitting, table: new Table(ctx, player, spot, sitting.pose), comfort: new Comfort(ctx, player), arrived: false };
  entriesAge = Infinity;
}

function leave(): void {
  if (!rest) return;
  const { sitting, table, comfort } = rest;
  rest = null;
  table.leave();
  comfort.end();
  ctx.events.emit('seat:left', { spot: sitting.spot.kind });
}

/** One thing to do happens at once, several are offered. */
async function act(): Promise<void> {
  const now = rest;
  if (!now) return;
  let entry = entries[0];
  if (entries.length > 1) {
    const list = [...entries], dialog = ctx.services.tryGet('dialog');
    const answer = await dialog?.ask({
      text: { tr: 'Acelen yok. Ne istersin?', en: 'No hurry. What would you like?' },
      options: [...list.map(({ text, disabled }) => ({ text, disabled })), ...(list.length < 6 ? [{ text: { tr: 'Böyle iyi', en: 'I’m fine like this' } }] : [])],
    });
    entry = answer === undefined ? list[0] : list[answer];
  }
  // The dialog leaves time to get up.
  if (!entry || rest !== now) return;
  if (entry.choice.do === 'view') now.comfort.watch();
  else now.table.choose(entry.choice);
  entriesAge = Infinity;
}

function update(dt: number): void {
  offers.update(dt);
  if (!rest) return;
  const { sitting, table, comfort } = rest;
  sitting.update(dt);
  if (sitting.state === 'done') return leave();
  if (sitting.state !== 'rest') return;
  if (!rest.arrived) {
    rest.arrived = true;
    const { x, y, z } = player.position;
    ctx.events.emit('seat:taken', { spot: sitting.spot.kind, position: [x, y, z] });
    if (!hinted) ctx.events.emit('ui:help', { text: { tr: 'Kalkmak için yürümen yeter. Biraz oturursan kamera manzarayı gösterir.', en: 'Just walk to get up. Sit for a while and the camera shows you the view.' }, seconds: 6 });
    hinted = true;
  }
  table.update(dt);
  comfort.update(dt, table.busy);
  if ((entriesAge += dt) > 0.5) {
    entriesAge = 0;
    entries = table.entries(comfort.watching);
  }
}

export default {
  init(context) {
    ctx = context;
    player = ctx.services.get('player');
    spots = ctx.services.get('spots');
    probe = new GroundProbe(ctx);
    const interaction = ctx.services.get('interaction'), world = ctx.services.tryGet('world'), jobs = ctx.services.tryGet('jobs');
    offers = new SeatOffers(interaction, spots, player, use);
    offs = [
      interaction.add({
        id: 'seat-act', position: player.position, radius: 3, modes: ['activity'],
        prompt: () => (entries.length === 1 ? entries[0]!.text : { tr: 'Keyfine bak', en: 'Take it easy' }),
        enabled: () => rest?.sitting.state === 'rest' && !rest.table.busy && !rest.comfort.watching && entries.length > 0,
        use: act,
      }),
      ctx.events.on('player:mode', ({ mode }) => {
        if (!rest || mode === 'activity') return;
        rest.sitting.abandon();
        leave();
      }),
      ctx.events.on('player:damaged', () => rest?.sitting.standUp()),
      ctx.debug.value('Interaction', 'sitting', () => (rest ? `${rest.sitting.spot.kind} ${rest.sitting.state} ${rest.sitting.restSeconds.toFixed(0)} s` : '-')),
    ];
    if (world && jobs) offs.push(world.addLayer(edgeLayer(jobs, spots)));
  },

  // After the player and the inventory have had their say about the body.
  update,

  dispose() {
    rest?.sitting.abandon();
    leave();
    offers.dispose();
    for (const off of offs) off();
  },
} satisfies GameModule;
