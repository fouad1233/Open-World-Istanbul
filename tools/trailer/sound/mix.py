"""Music, drums and sounds of the trailer, mixed to -14 LUFS with true peaks under -1 dB.

    python3 tools/trailer/sound/mix.py [--out folder] [--voice voice.wav] [--edit film|reel]

`--edit reel`: the upright film, with reel.json and voice-reel.json instead of cut.json and voice.json.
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
import kanun
import synth
from audio import ROOT, SR, fade, filt, load, master, measure, place, save
from speech import reverb

HERE = Path(__file__).resolve().parent
VOICE = 0.85   # the words come at -20 dB
CALM = ROOT / 'public/music/morning-mood.mp3'   # the same suite, the same orchestra: flute and oboe, ten seconds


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
        if section in ('claim', 'made'):
            late = section == 'claim' or t > (at['made']['start'] + at['made']['end']) / 2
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


def spoken(x, hop):
    """Loudness (dB) per hop in the band that carries words."""
    y = filt(x.mean(1), 250, 4500)
    n = len(y) // hop + 1
    return 20 * np.log10(np.sqrt((np.pad(y, (0, n * hop - len(y))).reshape(n, hop) ** 2).mean(1)) + 1e-7)


def duck(voice, bed, parts=(), under=9, least=4, most=9):
    """Gain for the bed: for a line it sinks as far as it must to stay `under` dB below the voice.

    Slow on purpose: half a second down, more than a second up, and it stays down between lines that follow each other.
    A part of voice.json may say `most`: in the storm the music keeps its force and the voice is louder instead.
    """
    hop = int(0.02 * SR)
    v, b = spoken(voice, hop), spoken(bed, hop)
    speaks = np.flatnonzero(v > -46)
    depth = np.zeros(len(v))
    for line in np.split(speaks, np.flatnonzero(np.diff(speaks) > 80) + 1):
        a, z = line[0], line[-1] + 1
        loud = lambda x: 10 * np.log10(np.mean(10 ** (x / 10)))
        deep = next((p['most'] for p in parts if 'most' in p and p['lines'][0]['at'] - 0.5 < a * 0.02 < p['lines'][-1]['until']), most)
        need = np.clip(loud(b[a:z]) - loud(v[a:z][v[a:z] > -46]) + under, least, deep)
        down, up = np.arange(a) - a, np.arange(len(v) - z)
        ease = lambda k: np.cos(np.clip(k, 0, 1) * np.pi / 2) ** 2
        depth = np.maximum(depth, need * np.concatenate([ease((-down - 5) / 25), np.ones(z - a), ease((up - 8) / 60)]))
    return (10 ** (-np.interp(np.arange(len(voice)), np.arange(len(depth)) * hop, depth) / 20))[:, None]


def die_away(x, at, hall=2.0, wet=-7):
    """The sound ends at `at`, but its last second rings on in a hall instead of breaking off."""
    t = np.arange(len(x)) / SR - at
    last = x * (np.clip((t + 0.9) / 0.5, 0, 1) * (t < 0))[:, None]
    a, z = int((at - 1) * SR), int((at + hall * 1.4) * SR)
    part = last[max(0, a):int(at * SR)].mean(1)
    rings = reverb(part, hall, wet) - reverb(part, hall, -200)
    out = x * (np.cos(np.clip((t + 0.1) / 0.5, 0, 1) * np.pi / 2) ** 2)[:, None]
    place(out, rings, max(0, a) / SR)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(Path(tempfile.gettempdir()) / 'trailer-sound'))
    ap.add_argument('--edit', default='film')
    ap.add_argument('--voice')
    args = ap.parse_args()
    out, film = Path(args.out), args.edit == 'film'
    cut, book = HERE.parent / ('cut.json' if film else f'{args.edit}.json'), HERE / ('voice.json' if film else f'voice-{args.edit}.json')
    subprocess.run([sys.executable, str(HERE / 'music.py'), '--out', str(out), '--edit', args.edit], check=True, capture_output=True)
    beats = json.loads((out / 'beats.json').read_text())
    length = beats['length']
    at = {s['name']: s for s in beats['sections']}
    tea, back = at['tea']['start'], at['limits']['start']

    orchestra = load(out / 'music.wav')
    orchestra = np.pad(orchestra, ((0, max(0, int(length * SR) - len(orchestra))), (0, 0)))[:int(length * SR)]
    # the tiptoe is lifted a little so that a phone speaker still carries it; the storm stays on top
    orchestra *= ramp(length, [(0, 4), (at['made']['start'], 2 if film else 4), (at['play']['start'] - 0.1, 0),
                               (at['play']['start'], 1), (length, 1)])
    music = orchestra + percussion(beats)
    # the dead stop: orchestra and drums leave only their echo in the calm
    t = np.arange(len(music)) / SR
    before, after = music * (t < tea + 1)[:, None], music * (t >= back - 0.5)[:, None]
    music = die_away(before, tea, 2.2) + after * np.clip((t - back + 0.12) / 0.1, 0, 1)[:, None]
    # a phone held upright plays it from a small speaker: more of it there, else the second between two lines is a hole
    place(music, fade(load(CALM, length=back - tea - 0.2), 0.6, 1.5 if film else 0.9), tea + 0.3, 0.8 if film else 1.15)

    cues = events.cue_list(cut)
    glides, cues = [c for c in cues if c['name'] == 'glide'], [c for c in cues if c['name'] != 'glide']
    storm, rest = [c for c in cues if c['t'] < tea - 0.01], [c for c in cues if c['t'] >= tea - 0.01]
    sfx = events.render(rest, length)
    if film:
        # so do the quick looks at the beginning, before the page is typed
        dark = next(c['t'] for c in storm if c['name'] == 'key') - 0.45
        sfx += die_away(events.render([c for c in storm if c['t'] < dark], length), dark, 1.4)
        storm = [c for c in storm if c['t'] >= dark]
    sfx += die_away(events.render(storm, length), tea, 2.2)
    sfx += kanun.play(glides, music, music + sfx)
    total = music + sfx
    if args.voice:
        voice = load(args.voice) * VOICE
        bus = np.zeros_like(total)
        place(bus, voice, 0.0)
        parts = json.loads(book.read_text())['parts']
        total = total * duck(bus, total, parts) + bus
    # soft at the end; shorter where the film may be played in a loop
    k = 2.2 if film else 0.6
    tail = ramp(length, [(0, 0), (length - k, 0), (length - 0.7 * k, -5), (length - 0.4 * k, -14), (length - 0.18 * k, -30), (length - 0.02, -70), (length, -90)])
    loud, peak, gain = master(total * tail, out / 'mix.wav')
    # the stems carry the same gain, so that they add up to the mix before the limiter
    for name, x in (('music', music), ('sfx', sfx)):
        save(out / f'{name}.wav', np.clip(x * tail * gain, -1, 1))
    print(f'{len(cues)} cues and {len(glides)} glides of {cut.name}, voice: {args.voice or "none"}')
    print(f'mix.wav {length} s, {loud} LUFS, true peak {peak} dBTP, gain {20 * np.log10(gain):.1f} dB')
    for name in ('music', 'sfx'):
        print(name, '%.1f LUFS, %.1f dBTP' % measure(out / f'{name}.wav'))


if __name__ == '__main__':
    main()
