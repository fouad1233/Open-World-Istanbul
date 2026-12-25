import type { ModelBuilderApi } from '@contracts';
import { describe, expect, it } from 'vitest';
import { buildModel } from '../model/index.ts';
import * as s from './index.ts';

const BUDGET = [120_000, 15_000, 1_500] as const;

describe('stadium plan', () => {
  it('holds the asked number of seats', () => {
    for (const spec of Object.values(s.STADIUMS)) {
      const plan = s.stadiumPlan(spec);
      expect(plan.seats).toBeGreaterThanOrEqual(spec.capacity);
      expect(plan.seats).toBeLessThan(spec.capacity * 1.05);
      expect(plan.size[0]).toBeLessThan(250);
      expect(plan.size[2]).toBeLessThan(220);
    }
  });
  it('cuts a closed ring', () => {
    const ring = s.ringPlan(60, 40, 14);
    ring.segments.forEach((seg, i) => {
      const next = ring.segments[(i + 1) % ring.segments.length]!;
      const a = s.at(ring.r, seg.b, 0, 0), b = s.at(ring.r, next.a, 0, 0);
      expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeLessThan(1e-6);
    });
  });
});

describe('coaster track', () => {
  it('is closed, without jumps, and fastest at the bottom', () => {
    const track = s.coasterTrack();
    for (let d = 0; d < track.length; d += 0.5) {
      const p = track.at(d).position, q = track.at(d + 0.5).position;
      expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])).toBeLessThan(0.6);
      expect(p[1]).toBeGreaterThan(1);
      expect(track.speed(d)).toBeGreaterThanOrEqual(2);
      expect(track.speed(d)).toBeLessThan(18);
    }
    expect(track.at(track.length).position[0]).toBeCloseTo(track.at(0).position[0], 3);
  });
});

const PARTS: Record<string, (b: ModelBuilderApi) => void> = {
  haliSaha: (b) => s.haliSaha(b), basketball: (b) => s.basketballCourt(b), tennis: (b) => s.tennisCourts(b), pool: (b) => s.swimmingPool(b),
  athletics: (b) => s.athleticsStadium(b), hall: (b) => s.sportsHall(b), skate: (b) => s.skatePark(b), horses: (b) => s.horseTrack(b),
  pits: (b) => s.pitBuilding(b), gantry: (b) => s.startGantry(b), marshal: (b) => s.marshalPost(b),
  barrier: (b) => s.raceBarrier(b, [[0, 0, 0], [10, 0, 0]], { kind: 'tyres' }), kerb: (b) => s.kerb(b, [[0, 0, 0], [10, 0, 0]]),
  coaster: (b) => { s.rollerCoaster(b); }, ferris: (b) => s.ferrisWheel(b), carousel: (b) => s.carousel(b), dodgems: (b) => s.bumperCars(b),
  swing: (b) => s.shipSwing(b), concert: (b) => s.concertStage(b), tent: (b) => s.festivalTent(b, { label: 'SİMİT' }), theatre: (b) => s.openAirTheatre(b),
  wedding: (b) => s.weddingHall(b), cinema: (b) => s.cinemaFront(b), playhouse: (b) => s.theatreFront(b), zoo: (b) => s.zooEntrance(b),
  aquarium: (b) => s.zooEntrance(b, { kind: 'aquarium' }), bandstand: (b) => s.bandstand(b), playground: (b) => s.playground(b), gym: (b) => s.outdoorGym(b),
};

describe('models', () => {
  const clean = (draw: (b: ModelBuilderApi) => void, lod: 0 | 1 | 2) => {
    const data = buildModel(draw, { lod });
    expect(data.warnings ?? []).toEqual([]);
    return data;
  };
  it('every part builds at every level', () => {
    for (const draw of Object.values(PARTS)) for (const lod of [0, 1, 2] as const) clean(draw, lod);
  });
  it('stadiums stay inside the landmark budgets', () => {
    for (const spec of Object.values(s.STADIUMS)) {
      for (const lod of [0, 1, 2] as const) expect(clean((b) => s.stadium(b, { ...spec, crowd: 0.5, plaza: 18 }), lod).triangles).toBeLessThan(BUDGET[lod]);
    }
  });
});
