/** Techno: a deep kick on every beat, a rumble under it, one squelching line that slowly opens, long builds and drops. */
import { degreePitch, drums, fill, type Note, type SongStyle } from '@kit/music/index.ts';

interface Step {
  deg: number;
  accent: boolean;
  slide: boolean;
  octave: number;
}

export const techno: SongStyle = {
  id: 'techno',
  weight: 1,
  plan: {
    bpm: [128, 134], meters: { '4/4': 1 }, makams: { kurdi: 3, hicaz: 2, nikriz: 1 }, tonic: [52, 57],
    forms: ['I8 V16 K8 C16 N8 V8 B8 C16 O8', 'I8 V8 N8 C16 B8 V8 K8 C24 O8'],
  },
  arrange(song) {
    const { plan } = song;
    const kick = song.track('kick', { instrument: 'drums', gain: -5 });
    const tops = song.track('tops', { instrument: 'drums', gain: -9, pan: 0.18, reverb: 0.06 });
    const clap = song.track('clap', { instrument: 'drums', gain: -8, reverb: 0.28 });
    const fx = song.track('fx', { instrument: 'drums', gain: -8, reverb: 0.45 });
    const rumble = song.track('rumble', { instrument: 'subBass', gain: -8, duck: 0.85 });
    const acid = song.track('acid', { instrument: 'acid', gain: -9, reverb: 0.1, echo: 0.22, duck: 0.35, inserts: [{ type: 'highpass', hz: 130 }] });
    const stab = song.track('stab', { instrument: 'synthStab', gain: -12, reverb: 0.35, echo: 0.5, duck: 0.4 });
    const pad = song.track('pad', { instrument: 'stringPad', gain: -11, reverb: 0.55, duck: 0.6 });

    const dice = song.dice('acid');
    const roll = (): Step | null => (dice.chance(0.28) ? null : {
      deg: Number(dice.weighted({ 0: 5, 7: 1.6, 1: 1.6, 4: 1, 6: 0.8, '-1': 0.8, 2: 0.5 })), accent: dice.chance(0.25), slide: dice.chance(0.22), octave: dice.chance(0.14) ? 12 : 0,
    });
    const line: Array<Step | null> = Array.from({ length: 16 }, roll);
    line[0] = { deg: 0, accent: true, slide: false, octave: 0 };
    const root = plan.tonic - 12;
    const chordOn = song.dice('stab').pick([[0, 2, 4], [0, 3, 4], [0, 4, 8]]);
    const stabSteps = song.dice('stabsteps').pick([[3, 11], [6, 14], [2, 9]]);

    let bars = 0;
    for (const s of plan.sections) {
      const drop = s.kind === 'chorus';
      const hole = s.kind === 'break';
      const half = s.kind === 'bridge';
      const at = (bar: number, step: number): number => song.time(s, bar * 16 + step);
      if (!hole) {
        const from = half ? s.bars / 2 : 0;
        drums(song, kick, s, { kickDeep: 'X...X...X...X...' }, { from, loose: 0.001 });
        drums(song, tops, s, { hat: s.kind === 'intro' ? '..x...x...x...x.' : 'o.x.o.x.o.x.o.xo' }, { loud: 0.6 + 0.4 * s.energy, loose: 0.001 });
        if (s.kind !== 'intro' && s.kind !== 'outro') drums(song, clap, s, { clap: '....x.......x...' }, { from, loose: 0.001 });
        if (drop || s.kind === 'inter') drums(song, tops, s, { hatOpen: '..x...x...x...x.', ride: drop && s.turn ? 'x...x...x...x...' : '................' }, { loud: 0.85 });
      }
      for (let bar = 0; bar < s.bars; bar++, bars++) {
        // Every eight bars two steps of the line are rewritten: the loop never stands still.
        if (bars && bars % 8 === 0) for (let k = 0; k < 2; k++) line[dice.int(1, 15)] = roll();
        const progress = (bar + 1) / s.bars;
        if (!hole && !(half && bar < s.bars / 2)) {
          for (let beat = 0; beat < 4; beat++) for (const [k, v] of [0.45, 0.8, 0.6].entries()) rumble.notes.push({ t: at(bar, beat * 4 + k + 1), d: song.step * 0.8, p: plan.tonic - 24, v });
        }
        if (s.kind !== 'intro' || bar >= s.bars / 2) {
          // Harder hits open the filter further: that is how the line grows through a build.
          const open = drop ? 0.82 : s.kind === 'intro' || s.kind === 'outro' ? 0.4 : half || hole ? 0.3 + 0.55 * progress : 0.5 + 0.2 * progress;
          let before = root;
          for (const [i, step] of line.entries()) {
            if (!step) continue;
            const p = root + degreePitch(plan.makam, step.deg, true) + step.octave;
            const note: Note = { t: at(bar, i), d: song.step * (step.slide ? 1.3 : 0.6), p, v: Math.min(1, open + (step.accent ? 0.18 : 0)) };
            if (step.slide) Object.assign(note, { from: before - p, glide: 0.06, legato: true });
            acid.notes.push(note);
            before = p;
          }
        }
        if ((drop || (s.kind === 'verse' && s.turn > 0)) && bar % 2 === 0) {
          for (const step of stabSteps) for (const d of chordOn) stab.notes.push({ t: at(bar, step), d: song.step * 0.7, p: plan.tonic + degreePitch(plan.makam, d, true), v: drop ? 0.85 : 0.6 });
        }
        if ((hole || half) && bar % 4 === 0) for (const d of [0, 4, 9]) pad.notes.push({ t: at(bar, 0), d: song.step * 63, p: plan.tonic + degreePitch(plan.makam, d, true), v: 0.6 + 0.2 * progress });
      }
      if (hole || half) {
        fx.notes.push({ t: at(s.bars, 0) - 2.7, d: 2.7, p: 0, v: 0.9, hit: 'riser' });
        for (let k = 0; k < 16; k++) clap.notes.push({ t: at(s.bars - 1, k), d: 0.05, p: 0, v: 0.25 + k * 0.045, hit: 'snare' });
      }
      if (drop) fx.notes.push({ t: at(0, 0), d: 1, p: 0, v: 0.8, hit: 'crash' }, { t: at(0, 0), d: 1.5, p: 0, v: 0.7, hit: 'boom' });
      else if (s.kind === 'verse') fill(song, fx, s, 'clap', false);
    }
    song.room = { seconds: 2.2, tone: 0.5 };
    song.echo = { seconds: song.step * 3, feedback: 0.42, tone: 2600 };
    return song.finish();
  },
};
