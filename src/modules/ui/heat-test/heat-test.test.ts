import { describe, expect, it } from 'vitest';
import { curve } from './card.ts';
import { Readings, type Glance, type Row } from './readings.ts';
import { measured, writeReport } from './report.ts';
import { tell } from './story.ts';

const glance: Glance = { card: 9, cpu: 4, pixels: [1200, 540], level: 'medium', target: 40, calls: 300, battery: 90, charging: false, pressure: undefined, heat: 'cool' };

/** Sixty rows of ten seconds; `of` says what differs from a calm phone in this minute. */
const ride = (of: (minute: number) => Partial<Row>, n = 60): Row[] => Array.from({ length: n }, (_, i) => ({ ...glance, at: (i + 1) * 10, fps: 40, worst: 36, ...of(i / 6) }));

describe('readings', () => {
  it('makes a row every ten seconds, with the mean and the slowest twentieth', () => {
    const r = new Readings(10);
    let t = 5000;
    r.frame(t, glance);
    // Every twentieth picture takes 100 ms, the others 25.
    for (let i = 1; r.rows.length < 2; i++) r.frame((t += i % 20 ? 25 : 100), glance);
    expect(r.rows[0]!.fps).toBeCloseTo(34.8, 0);
    expect(r.rows[0]!.worst).toBeCloseTo(10, 0);
    expect(r.rows[1]!.at).toBeCloseTo(20, 0);
    expect(r.rows[0]).toMatchObject({ card: 9, cpu: 4 });
  });
  it('leaves out the time in which nobody looks', () => {
    const r = new Readings(10);
    r.frame(0, glance);
    r.frame(25, glance);
    r.pause();
    r.frame(90000, glance);
    r.frame(90025, glance);
    expect(r.seconds).toBeCloseTo(0.05);
  });
});

describe('story', () => {
  it('names the minute in which the phone began to slow down', () => {
    const s = tell(ride((m) => (m >= 5.4 ? { fps: 31, card: 14 } : {})), 600, 'phone', true);
    expect([s.verdict, s.minute]).toEqual(['slowed', 6]);
    expect(s.sentences.map((x) => x.tr)).toEqual(['Telefonun 6. dakikada yavaşlamaya başladı.', 'Saniyede ortalama 40 kareyle başladı, 31 kareyle bitirdi; hedef 40 kareydi.', 'Ekran kartı aynı iş için yüzde 56 daha uzun çalıştı; bu, ısındığına işaret eder.']);
  });
  it('says so when nothing happened, and what the battery paid', () => {
    const s = tell(ride((m) => ({ battery: 90 - m * 0.5 })), 600, 'computer', false);
    expect(s.sentences.map((x) => x.tr)).toEqual(['Bilgisayarın 10 dakika boyunca hiç yavaşlamadı.', 'Baştan sona saniyede ortalama 40 kare çizdi; hedef 40 kareydi.', 'Bu sürede pilin yüzde 5 azaldı.']);
  });
  it('tells drawing less from drawing slower, and ignores a single bad moment', () => {
    expect(tell(ride((m) => (m >= 7 ? { fps: 30, target: 30 } : {})), 600, 'phone', true)).toMatchObject({ verdict: 'eased', minute: 8 });
    expect(tell(ride((m) => (m > 5 && m < 5.3 ? { fps: 20 } : {})), 600, 'phone', true).verdict).toBe('steady');
  });
  it('knows a device that is too weak and a test that was too short', () => {
    expect(tell(ride(() => ({ fps: 22 })), 600, 'tablet', true).verdict).toBe('weak');
    expect(tell(ride(() => ({}), 8), 600, 'phone', true).verdict).toBe('short');
    expect(tell([], 600, 'phone', true).sentences).toHaveLength(3);
  });
});

it('the report is one block of plain lines', () => {
  const text = writeReport({ version: 'v', browser: 'b', system: 's', chip: 'c', api: 'WebGL2', screen: '1x1', settings: 'q', measured: measured({ level: 'medium', scale: 0.9, ms: 15.94, pictures: 30 }), length: '600 of 600 s' }, ride(() => ({ heat: 'warm 1' }), 2)), lines = text.split('\n');
  expect(lines).toHaveLength(14);
  expect(lines[8]).toBe('measured: medium at 90 %, 15.9 ms at full speed, for 30 pictures a second');
  expect([measured({ level: 'low', scale: 1, ms: 0, pictures: 60 }), measured(undefined)]).toEqual(['low at 100 %, time unknown, for 60 pictures a second', 'nothing']);
  expect(lines[12]).toBe('0:20 40.0 36.0 9.0 4.0 1200x540 medium 40 300 90 - warm1');
  expect(text.length * 5).toBeLessThan(8000);
});

it('the curve stays inside its frame', () => {
  const svg = curve(ride((m) => ({ fps: 40 - m })), 6, 'x');
  for (const [, x, y] of svg.matchAll(/[ML]([\d.]+) ([\d.]+)/g)) {
    expect(Number(x)).toBeLessThanOrEqual(480);
    expect(Number(y)).toBeLessThanOrEqual(120);
  }
});
