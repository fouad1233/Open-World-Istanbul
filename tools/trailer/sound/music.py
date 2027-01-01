"""Cuts "In the Hall of the Mountain King" to the length of the trailer and writes beats.json.

    python3 tools/trailer/sound/music.py [--out folder]
"""
import argparse
import json
import tempfile
from pathlib import Path

import numpy as np

from analyse import PIECE, beats
from audio import SR, load, save

HERE = Path(__file__).resolve().parent
BURST = 3.2   # the hit of the hook; before it there are only the keys
TEA = 10.5
LENGTH = 96.0
XF = 0.05
# seconds of the recording in its last bars, where chords count and not the beat
CALL_FROM = 138.555   # just before the first of the closing blows
STABS = (139.78, 142.70, 144.35)
BREATH, CHORD = 146.40, 149.02
# (section, first beat, beat after the last); every first beat is 6 + 16 n, so a phrase follows a phrase
PARTS = [('hook', 6, 38), ('made', 70, 86), ('made', 134, 150), ('made', 182, 198), ('play', 198, 246),
         ('limits', 246, 278), ('call', 310, None)]


def edit():
    b = beats()
    t = BURST
    parts = []
    for name, first, end in PARTS:
        if name == 'limits':
            t += TEA
        a = float(b[first]) if end is not None else CALL_FROM
        z = float(b[end]) if end is not None else 151.6
        parts.append({'section': name, 'at': t, 'from': a, 'to': z, 'first': first if end is not None else int(np.searchsorted(b, a - 0.01)),
                      'beats': [float(v) for v in b[first:end] if a - 0.01 <= v < 150.5]})
        t += z - a
    return parts


def render(parts):
    src = load(PIECE)
    bus = np.zeros((int(LENGTH * SR), 2))
    for i, p in enumerate(parts):
        joined_head = i > 0 and abs(parts[i - 1]['at'] + parts[i - 1]['to'] - parts[i - 1]['from'] - p['at']) < 1e-3
        follower = parts[i + 1] if i + 1 < len(parts) else None
        joined_tail = follower is not None and abs(p['at'] + p['to'] - p['from'] - follower['at']) < 1e-3
        # joins lie just before the downbeat, so that its attack stays whole
        lead = XF + 0.01 if joined_head else 0.02
        tail = -0.01 if joined_tail else 0.0
        a = int(round((p['from'] - lead) * SR))
        z = min(len(src), int(round((p['to'] + tail) * SR)))
        x = src[a:z].copy()
        for n, view in ((int((XF if joined_head else 0.015) * SR), x),
                        (int((XF if joined_tail else 0.06) * SR), x[::-1])):
            view[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None]
        s = int(round((p['at'] - lead) * SR))
        bus[s:s + len(x)] += x[:len(bus) - s]
    return bus


def beat_list(parts):
    out = []
    for p in parts:
        for k, v in enumerate(p['beats']):
            n = p['first'] + k
            out.append({'t': round(p['at'] + v - p['from'], 3), 'section': p['section'],
                        'beat': (n - 6) % 4 + 1, 'phrase': (n - 6) % 16 == 0, 'source': n})
    return out


def sections(parts):
    first = {}
    for p in parts:
        first.setdefault(p['section'], p['at'])
    bar = [b['t'] for b in beat_list(parts) if b['beat'] == 1]
    starts = [('hook', 0.0), ('scale', bar[2]), ('made', first['made']), ('play', first['play']),
              ('tea', first['limits'] - TEA), ('limits', first['limits']), ('call', first['call'])]
    ends = [s for _, s in starts[1:]] + [LENGTH]
    return [{'name': n, 'start': round(s, 3), 'end': round(e, 3)} for (n, s), e in zip(starts, ends)]


def accents(parts, marks):
    """Cut points with a strength 0..1: the named hits, then every phrase (0.6) and bar (0.35)."""
    at = {s['name']: s for s in marks}
    bars = [b for b in beat_list(parts) if b['beat'] == 1]
    match = min((b['t'] for b in bars), key=lambda t: abs(t - 16.7))
    call = at['call']['start']
    named = {BURST: (1.0, 'hook: the page bursts open'), at['scale']['start']: (0.7, 'the road network starts'),
             match: (0.9, 'match cut: lines become Galata'), at['made']['start']: (0.85, 'Ortakoy, made by AI'),
             at['play']['start']: (1.0, 'storm: SUR'), at['tea']['start']: (0.95, 'dead stop: tea'),
             at['limits']['start']: (1.0, 'everything comes back'), call: (0.9, 'call: the widest view')}
    # the general pause and the final chord of the recording
    last = parts[-1]
    film = lambda second: last['at'] + second - last['from']
    for v in STABS:
        named[film(v)] = (0.75, 'chord stab')
    named[film(BREATH)] = (0.5, 'the orchestra holds its breath')
    named[film(CHORD)] = (1.0, 'final chord: the title lands')
    out = [{'t': round(t, 3), 'strength': s, 'what': w} for t, (s, w) in named.items()]
    for b in bars:
        if b['t'] < call and all(abs(b['t'] - t) > 0.6 for t in named):
            out.append({'t': b['t'], 'strength': 0.6 if b['phrase'] else 0.35,
                        'what': 'phrase' if b['phrase'] else 'bar'})
    return sorted(out, key=lambda a: a['t'])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(Path(tempfile.gettempdir()) / 'trailer-sound'))
    out = Path(ap.parse_args().out)
    out.mkdir(parents=True, exist_ok=True)
    parts = edit()
    save(out / 'music.wav', render(parts))
    marks = sections(parts)
    seq = beat_list(parts)
    data = {'piece': 'mountain-king', 'length': LENGTH, 'fps': 30, 'sections': marks,
            'accents': accents(parts, marks), 'bars': [b['t'] for b in seq if b['beat'] == 1],
            'beats': seq,
            'edit': [{'at': round(p['at'], 3), 'from': round(p['from'], 3), 'to': round(p['to'], 3)} for p in parts]}
    text = json.dumps(data, indent=1, ensure_ascii=False)
    for target in (HERE / 'beats.json', out / 'beats.json'):
        target.write_text(text + '\n')
    for s in marks:
        print(f"{s['name']:7} {s['start']:6.2f} - {s['end']:6.2f}")
    for a in data['accents']:
        if a['strength'] >= 0.7:
            print(f"accent {a['t']:6.2f} {a['strength']} {a['what']}")


if __name__ == '__main__':
    main()
