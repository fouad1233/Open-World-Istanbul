"""Music, drums and sounds of the trailer, mixed to -14 LUFS with true peaks under -1 dB.

    python3 tools/trailer/sound/mix.py [--out folder] [--cut cut.json] [--voice voice.wav]

Writes music.wav (orchestra and drums), sfx.wav and mix.wav. A voice file starts with the film.
"""
import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

import events
import synth
from audio import SR, load, master, measure, place, save

HERE = Path(__file__).resolve().parent


def percussion(beats):
    """Deep drums on the beats that count and a darbuka where it drives, on the beats of the recording."""
    at = {s['name']: s for s in beats['sections']}
    bus = np.zeros((int(beats['length'] * SR), 2))
    seq = beats['beats']
    chord = next(a['t'] for a in beats['accents'] if 'breath' in a['what'])
    deep, dum, tek, ka = synth.drum(), synth.dum(), synth.tek(), synth.ka()
    for i, b in enumerate(seq[:-1]):
        t, n = b['t'], b['beat']
        step = seq[i + 1]['t'] - t
        if step > 0.8 or t >= chord - 0.2:
            continue
        section = next(s['name'] for s in beats['sections'] if s['start'] - 0.01 <= t < s['end'] - 0.01)
        if section == 'hook':
            continue
        if section == 'scale' and n == 1:
            place(bus, deep, t, 0.10)
        if section == 'made':
            late = t > (at['made']['start'] + at['made']['end']) / 2
            if n == 1:
                place(bus, deep, t, 0.24 if late else 0.18)
            if late:   # dum - tek - in eighths of the bar
                place(bus, dum if n == 1 else tek, t, 0.10 if n == 1 else 0.06, 0.25)
                if n in (2, 4):
                    place(bus, ka, t + step / 2, 0.06, -0.25)
        if section in ('play', 'limits'):
            if n in (1, 3):
                place(bus, deep, t, 0.36 if n == 1 else 0.26)
            # maqsum: D T . T | D . T .  with ka between
            first, second = {1: (dum, tek), 2: (None, tek), 3: (dum, None), 4: (tek, ka)}[n]
            for sound, when, pan in ((first, t, 0.2), (second, t + step / 2, 0.25)):
                if sound is not None:
                    place(bus, sound, when, 0.17 if sound is dum else 0.11, pan)
            for q in (0.25, 0.75):
                place(bus, ka, t + q * step, 0.045, -0.3)
    for a in beats['accents']:
        if a['what'] == 'chord stab' or a['what'].startswith(('call', 'final')):
            place(bus, deep, a['t'], 0.34)
    return bus


def ramp(length, points):
    """Gain curve from (second, dB) points."""
    t = np.arange(int(length * SR)) / SR
    return (10 ** (np.interp(t, *zip(*points)) / 20))[:, None]


def duck(voice, length, depth_db):
    """Gain that sinks by depth_db while the voice speaks: 0.3 s before it, 0.7 s back up."""
    hop = int(0.02 * SR)
    n = int(length * SR) // hop + 1
    v = np.pad(voice.mean(1), (0, n * hop))[:n * hop].reshape(n, hop)
    speaks = np.sqrt((v ** 2).mean(1)) > 0.01
    held = speaks.copy()
    for i in np.flatnonzero(speaks):
        held[max(0, i - 15):i + 25] = True
    soft = np.convolve(np.pad(held.astype(float), 12, 'edge'), np.ones(25) / 25, 'valid')
    db = -depth_db * np.interp(np.arange(int(length * SR)), np.arange(n) * hop, soft)
    return (10 ** (db / 20))[:, None]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(Path(tempfile.gettempdir()) / 'trailer-sound'))
    ap.add_argument('--cut', default=str(HERE.parent / 'cut.json'))
    ap.add_argument('--voice')
    args = ap.parse_args()
    out = Path(args.out)
    subprocess.run([sys.executable, str(HERE / 'music.py'), '--out', str(out)], check=True, capture_output=True)
    beats = json.loads((out / 'beats.json').read_text())
    length = beats['length']
    at = {s['name']: s for s in beats['sections']}
    tea, back = at['tea']['start'], at['limits']['start']

    orchestra = load(out / 'music.wav')
    orchestra = np.pad(orchestra, ((0, max(0, int(length * SR) - len(orchestra))), (0, 0)))[:int(length * SR)]
    # the tiptoe is lifted a little so that a phone speaker still carries it; the storm stays on top
    orchestra *= ramp(length, [(0, 4), (at['made']['start'], 2), (at['play']['start'] - 0.1, 0),
                               (at['play']['start'], 1), (length, 1)])
    music = orchestra + percussion(beats)
    # the dead stop: nothing of orchestra or drums rings into the calm
    music *= ramp(length, [(0, 0), (tea - 0.08, 0), (tea, -90), (back - 0.08, -90), (back - 0.06, 0), (length, 0)])

    cues, source = events.cue_list(beats, Path(args.cut))
    sfx = events.render(cues, length)
    total = music + sfx
    if args.voice:
        voice = load(args.voice)
        level = np.sqrt(np.mean(voice[np.abs(voice).max(1) > 0.02] ** 2))
        bus = np.zeros_like(total)
        place(bus, voice, 0.0, 0.16 / (level + 1e-9))
        total = music * duck(bus, length, 8) + sfx * duck(bus, length, 3) + bus
    tail = ramp(length, [(0, 0), (length - 0.6, 0), (length - 0.02, -60), (length, -90)])
    loud, peak, gain = master(total * tail, out / 'mix.wav')
    # the stems carry the same gain, so that they add up to the mix before the limiter
    for name, x in (('music', music), ('sfx', sfx)):
        save(out / f'{name}.wav', np.clip(x * tail * gain, -1, 1))
    print(f'{source}, {len(cues)} cues, voice: {args.voice or "none"}')
    print(f'mix.wav {length} s, {loud} LUFS, true peak {peak} dBTP, gain {20 * np.log10(gain):.1f} dB')
    for name in ('music', 'sfx'):
        print(name, '%.1f LUFS, %.1f dBTP' % measure(out / f'{name}.wav'))


if __name__ == '__main__':
    main()
