import { describe, expect, it } from 'vitest';
import { SeededRng } from '@core/math/rng.ts';
import { measureSound, planSong, Programme, renderExcerpt, SongBuilder } from '@kit/music/index.ts';
import type { StationVoice } from '@contracts/ext/radio.ts';
import { NewsDesk } from './desk.ts';
import { bandOf, clock, segment, SEGMENTS } from './news.ts';
import { SKIES } from './pool.ts';
import { program } from './program.ts';

const scene = { hour: 8.7, weather: 'fog' as const };

describe(program.id, () => {
  it('tells the time and the weather of the game', () => {
    expect(clock(8.7)).toBe('08.40');
    expect(clock(23.999)).toBe('23.55');
    expect(bandOf(8)).toBe('morning');
    expect(bandOf(18)).toBe('rush');
    expect(bandOf(2)).toBe('night');
    const page = segment('weather', scene, new SeededRng('a'), 90);
    expect(page.lines[0]!.text.tr).toContain('08.40');
    expect(page.lines.some((l) => SKIES.fog.some((f) => l.text.tr.endsWith(f.tr)))).toBe(true);
    expect(segment('headlines', null, new SeededRng('a'), 90).lines[0]!.text.tr.startsWith('Burası')).toBe(true);
  });

  it('spreads complete lines over every segment, in order and without repeats', () => {
    for (const id of SEGMENTS) {
      for (let k = 0; k < 20; k++) {
        const { lines } = segment(id, scene, new SeededRng(`${id}${k}`), 96);
        expect(lines.length, id).toBeGreaterThanOrEqual(6);
        expect(new Set(lines.map((l) => l.text.tr)).size, id).toBe(lines.length);
        for (const [i, l] of lines.entries()) {
          expect(l.text.tr && l.text.en).toBeTruthy();
          expect(l.at).toBeGreaterThan(i ? lines[i - 1]!.at + 8 : 0);
        }
        expect(lines[lines.length - 1]!.at).toBeLessThan(96 - 6);
      }
    }
  });

  it('gives each stretch of music the next segment and leaves idents alone', () => {
    let item = { kind: 'song' as 'song' | 'jingle', title: 'x', artist: 'y', seconds: 96, elapsed: 0, lines: [] };
    const bed: StationVoice = { stop: () => {}, nowPlaying: () => item, onAir: () => item };
    const desk = new NewsDesk(bed, () => scene, 1);
    const titles = new Set<string>();
    for (let k = 0; k < 4; k++) {
      item = { ...item, seconds: 96 + k };
      expect(desk.onAir()!.lines).toBe(desk.onAir()!.lines);
      titles.add(desk.nowPlaying().title);
    }
    expect(titles.size).toBe(4);
    item = { ...item, kind: 'jingle' };
    expect(desk.onAir()).toBe(item);
  });

  it('plays three different beds as loud as the other stations', () => {
    for (const style of program.styles) expect(style.arrange(new SongBuilder(planSong(`t:${style.id}`, style.plan))).tracks.length).toBeGreaterThan(2);
    const { start } = new Programme(program, 9).item(2);
    const { left, right } = renderExcerpt(program, 9, start + 30, 6);
    const m = measureSound(left, right, 48000);
    expect(m.finite).toBe(true);
    expect(m.peak).toBeLessThanOrEqual(-1);
    expect(m.loudness).toBeGreaterThan(-18);
    expect(m.loudness).toBeLessThan(-12);
    expect(m.silence).toBe(0);
  }, 60000);
});
