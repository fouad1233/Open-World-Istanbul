import type { GameContext, LandmarkBuilder, LandmarkSite, LocalText, Vec3 } from '@contracts';
import { deckLine, gantry, MARTYRS_BRIDGE, suspensionBridge } from '@kit/bridges/index.ts';
import { BRIDGE_LINE } from './parts/axis.ts';
import { continentSign, furnishDeck, LOOKOUT, lookout } from './parts/deck-parts.ts';
import { lightStrips } from './parts/light-strips.ts';
import { nextProgram, type Program, programAt } from './parts/light-hours.ts';

/**
 * First Bosphorus Bridge (1973): main span 1,074 m, towers 165 m, side spans 231 and 255 m, road 67 m above the water.
 * Origin: sea level below the middle of the main span; the model is not turned, x is east and z is south, because the deck comes from the map.
 */
const deck = deckLine(BRIDGE_LINE, 33.4);
/** Tower on the Ortaköy shore, measured on the footprints in the map. */
const FIRST = 220.5, TOWERS = [FIRST, FIRST + 1074] as const, FEET = 4;
/** The cables enter the hillsides below the road; the numbers keep the blocks under the road surface. */
const ANCHORAGE = [48.2, 43.6] as const;

const NAMES: Record<Program, LocalText> = {
  calm: { tr: 'mavi ve mor', en: 'blue and violet' },
  flag: { tr: 'kırmızı beyaz', en: 'red and white' },
  rainbow: { tr: 'gökkuşağı', en: 'rainbow' },
  pulse: { tr: 'kalp atışı', en: 'heartbeat' },
  plain: { tr: 'sade sarı', en: 'plain warm white' },
};

/** Where the lifts stop, in the frame of the model: in front of the leg at the shore, and on the lookout beside it. Right of the way = view to the old city. */
const liftStops = TOWERS.map((s) => {
  const yaw = deck.yaw(s), foot = deck.at(s, 12.4), top = deck.at(s, 20, LOOKOUT.floor + 0.02);
  return { bottom: [foot[0], FEET + 0.3, foot[2]] as Vec3, top, down: yaw + Math.PI / 2, out: yaw - Math.PI / 2 };
});
const switchAt = deck.at(FIRST + 5.4, 19.6, LOOKOUT.floor);

export default {
  build(b) {
    const ends = [0, TOWERS[1] + 252] as const;
    suspensionBridge(b, deck, {
      ...MARTYRS_BRIDGE, start: FIRST, feet: [FEET, FEET], anchorage: ANCHORAGE, ground: (_x, z) => (z < 0 ? 41 : 40),
      ends: [FIRST - ends[0], ends[1] - TOWERS[1]],
      // The piers of the side spans come with the road of the map.
      sidePiers: { step: 0 }, furniture: false,
      // From near `live` brings strips whose colours run.
      ...(b.lod === 0 ? { glow: [] } : {}),
    });
    furnishDeck(b, deck, { from: ends[0], to: ends[1], towers: TOWERS });
    for (const s of TOWERS) lookout(b, deck, s);

    continentSign(b, deck, { s: 1395, side: 1, tr: "ASYA'YA HOŞ GELDİNİZ", en: 'WELCOME TO ASIA' });
    continentSign(b, deck, { s: 120, side: -1, tr: "AVRUPA'YA HOŞ GELDİNİZ", en: 'WELCOME TO EUROPE' });
    if (b.lod < 2) {
      gantry(b, deck, { s: 30, width: 27, signs: [{ text: '15 TEMMUZ ŞEHİTLER KÖPRÜSÜ', x: 6.8, w: 9.6, h: 1.5 }, { text: '80', x: 1.2, kind: 'lane' }] });
      gantry(b, deck, { s: 1522, width: 27, back: true, signs: [{ text: '15 TEMMUZ ŞEHİTLER KÖPRÜSÜ', x: 6.8, w: 9.6, h: 1.5 }, { text: '80', x: 1.2, kind: 'lane' }] });
      liftLobbies(b);
    }
    // The four corners of each lookout, and places along the walkway for people who stop for a photograph.
    let n = 0;
    for (const s of TOWERS) for (const k of [-1, 1]) for (const d of [-4, 1.5]) b.anchor(`photo.${++n}`, deck.at(s + d, k * 20.5, LOOKOUT.floor), deck.yaw(s) - (k * Math.PI) / 2);
    for (let i = 0; i < 6; i++) b.anchor(`lean.${i + 1}`, deck.at(FIRST + 150 + i * 155, 16.15, -0.14), deck.yaw(FIRST + 150 + i * 155) - Math.PI / 2);
  },
  live: (ctx, site) => bridgeLife(ctx, site),
} satisfies LandmarkBuilder;

/** Glazed porch of the lift on the inner side of each right-hand leg, its door above, and the cabinet that switches the lights. */
function liftLobbies(b: Parameters<LandmarkBuilder['build']>[0]): void {
  for (const s of TOWERS) {
    const p = deck.at(s, 14);
    b.at({ x: p[0], y: FEET, z: p[2], ry: deck.yaw(s) + Math.PI / 2 }, () => {
      b.mat('concrete', '#b1ada3').box(3.4, 0.3, 3, { y: -0.05 }).mat('metal-painted', '#4c5a63').box(3.2, 0.25, 2.4, { y: 3 });
      for (const x of [-1.5, 1.5]) b.box(0.12, 2.8, 2.2, { x, y: 0.25 });
      b.mat('glass').box(2.9, 2.75, 0.04, { y: 0.25, z: -0.2 });
      b.sign('KÖPRÜYE ASANSÖR', 2.8, 0.36, { y: 2.6, z: -1.22, background: '#1f3f77', color: '#ffffff', glow: 0.8 });
    });
    deck.inside(b, s, () => {
      b.mat('metal-painted', '#55646c').box(0.12, 2.3, 1.7, { x: 18.75, y: LOOKOUT.floor });
      b.at({ x: 18.84, y: LOOKOUT.floor, ry: -Math.PI / 2 }, () => b.sign('SAHİLE İNİŞ', 1.5, 0.3, { y: 2.45, z: -0.03, background: '#1f3f77', color: '#ffffff', glow: 0.8 }));
    });
  }
  deck.inside(b, FIRST + 5.4, () => {
    b.mat('metal-painted', '#6f7b80').box(0.55, 1.35, 0.7, { x: 19.2, y: LOOKOUT.floor, bevel: 0.03 }).collideBox(0.55, 1.35, 0.7, { x: 19.2, y: LOOKOUT.floor });
    b.at({ x: 19.49, y: LOOKOUT.floor + 1, ry: -Math.PI / 2 }, () => b.sign('IŞIKLAR', 0.5, 0.18, { background: '#101418', color: '#58c8ff', glow: 1.2 }));
  });
}

/** Lifts inside the towers, as they were used until 1978, and the running lights with a switch for the curious. */
function bridgeLife(ctx: GameContext, site: LandmarkSite): { update(): void; dispose(): void } {
  const { services } = ctx, env = services.tryGet('environment'), interaction = services.tryGet('interaction');
  const release: Array<() => void> = [];
  let own: Program | null = null, shown: Program | null = null, stop: (() => void) | null = null, gone = false;
  let start: ((name: Program) => () => void) | null = null;
  // The strips need the renderer, and this file is also read by workers.
  void runningLights(ctx, site).then((lights) => {
    if (gone) return lights.dispose();
    start = lights.start;
    release.push(lights.dispose);
  }).catch((error: unknown) => ctx.log(site.id).error('the light show did not load:', error));

  const point = (local: Vec3) => { const [x, y, z] = site.toWorld(local); return { x, y, z }; };
  const ride = (to: Vec3, yaw: number) => async (): Promise<void> => {
    await services.tryGet('player')?.teleport(site.toWorld(to), site.yaw + yaw);
  };
  if (interaction) {
    for (const [i, t] of liftStops.entries()) {
      release.push(
        interaction.add({ id: `${site.id}.lift.${i}.up`, position: point(t.bottom), radius: 3, prompt: { tr: 'Asansörle köprüye çık', en: 'Take the lift up to the bridge' }, detail: { tr: 'Yukarısı eser, şapkana sahip çık.', en: 'It is windy up there, hold on to your hat.' }, use: ride(t.top, t.out) }),
        interaction.add({ id: `${site.id}.lift.${i}.down`, position: point(t.top), radius: 2, prompt: { tr: 'Asansörle sahile in', en: 'Take the lift down to the shore' }, use: ride(t.bottom, t.down) }),
      );
    }
    release.push(interaction.add({
      id: `${site.id}.lights`, position: point([switchAt[0], switchAt[1] + 1, switchAt[2]]), radius: 1.6, priority: 1,
      prompt: { tr: 'Köprünün ışıklarını değiştir', en: 'Change the lights of the bridge' },
      detail: () => { const n = NAMES[shown ?? 'calm']; return { tr: `Şimdi: ${n.tr}`, en: `Now: ${n.en}` }; },
      use: () => { own = nextProgram(shown ?? 'calm'); },
    }));
  }
  return {
    update: () => {
      const want = own ?? programAt(env?.timeOfDay ?? 20);
      if (!start || want === shown) return;
      stop?.();
      stop = start(want);
      shown = want;
    },
    dispose: () => {
      gone = true;
      stop?.();
      for (const f of release) f();
    },
  };
}

/** Puts the light strips into the scene as a mesh of their own; `start` gives them a program. */
async function runningLights(ctx: GameContext, site: LandmarkSite): Promise<{ start(name: Program): () => void; dispose(): void }> {
  const [{ lightShow }, { createModel }, { buildModel }] = await Promise.all([import('@kit/bridges/light-show.ts'), import('@kit/render/index.ts'), import('@kit/model/index.ts')]);
  const model = createModel(buildModel((b) => lightStrips(b, deck, FIRST, FEET), { lod: 0, seed: site.id }));
  model.root.position.set(...site.position);
  model.root.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  ctx.services.get('render').scene.add(model.root);
  return { start: (name) => lightShow(model.root, name).dispose, dispose: model.dispose };
}
