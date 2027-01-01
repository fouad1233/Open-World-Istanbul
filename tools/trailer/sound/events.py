"""Every cued sound: recordings of public/sounds where they fit, synth.py for the rest.

A cue is {"t": seconds of the film, "name": ..., optional "gain", "pan", "seconds"}. cut.json may list
cues under "events"; each name it uses replaces all default cues of that name.
"""
import json
import re

import numpy as np

import synth
from audio import ROOT, SR, fade, filt, load, place

SOUNDS = ROOT / 'public/sounds'
SAMPLES = ROOT / 'src/modules/engine/audio/samples'

# name -> (recording id, take, seconds or None for the whole take, level as peak, loop)
RECORDED = {
    'ferry': ('horn.ferry', 0, None, 0.55, False),
    'gulls': ('animal.gull-laugh', 0, None, 0.22, False),
    'gull': ('animal.gull', 1, None, 0.2, False),
    'tram': ('rail.tram-bell', 0, None, 0.3, False),
    'siren': ('siren.police', 0, 3.0, 0.16, True),
    'rain': ('weather.rain', 0, 3.0, 0.22, True),
    'sea': ('ambience.surf', 0, 4.4, 0.2, True),
    'quay': ('water.quay', 0, 4.4, 0.16, True),
    'wind': ('ambience.tower-wind', 0, 2.5, 0.3, True),
    'tea': ('home.tea-spoon', 0, None, 0.16, False),
    'cat': ('animal.cat', 1, None, 0.14, False),
    'purr': ('animal.cat-purr', 0, 3.0, 0.07, False),
    'horn': ('horn.car', 0, None, 0.3, False),
    'skid': ('tyre.skid', 0, None, 0.25, False),
    'engine': ('v8', 2, 2.4, 0.3, True),
    'motorcycle': ('moto', 1, 2.0, 0.24, True),
    'helicopter': ('rotor', 0, 2.8, 0.34, True),
    'boat': ('outboard', 1, 2.0, 0.26, True),
    'plane': ('propeller', 1, 2.4, 0.28, True),
    'crowd': ('people.crowd', 0, 2.5, 0.16, True),
    'market': ('people.market', 0, 1.5, 0.2, True),
    'cafe': ('people.cafe', 0, 3.0, 0.14, True),
    'bite': ('home.eat', 0, None, 0.16, False),
    'wings': ('animal.pigeon-wings', 0, None, 0.2, False),
    'canopy': ('body.parachute', 0, None, 0.3, False),
    'pour': ('home.pour', 0, 1.4, 0.12, False),
    'v10': ('v10', 2, 2.4, 0.28, True),
    'gear': ('vehicle.gear-race', 0, None, 0.2, False),
    'thunder': ('weather.thunder', 0, 3.0, 0.3, False),
}
MADE = {'key': 0.22, 'enter': 0.4, 'whoosh': 0.24, 'boom': 0.62, 'riser': 0.2, 'jet': 0.5}
ALIASES = {'keys': 'key', 'click': 'key', 'key_click': 'key', 'ferry horn': 'ferry', 'ferry_horn': 'ferry',
           'tram bell': 'tram', 'tram_bell': 'tram', 'tea glass': 'tea', 'tea_glass': 'tea', 'glass': 'tea',
           'moto': 'motorcycle', 'outboard': 'boat', 'propeller': 'plane', 'police': 'siren', 'surf': 'sea'}


def _catalogue():
    out = {}
    packs = (SAMPLES / 'pack.ts').read_text() + (ROOT / 'src/modules/gameplay/ambience/sounds/pack.ts').read_text()
    for line in packs.splitlines():
        m = re.match(r"\s*'([\w.\-]+)': \{ file: '([\w.\-]+)'.*takes: \[(.*)\] \},", line)
        if m:
            takes = [(float(a), float(b)) for a, b in re.findall(r'\[([\d.]+), ([\d.]+)\]', m[3])]
            out[m[1]] = (m[2], takes)
    for line in (SAMPLES / 'takes.ts').read_text().splitlines():
        m = re.match(r"\s*'?([\w.\-]+)'?: (\{ file: '(\w+)', takes: )?\[(.*)", line)
        if m:
            takes = [(float(a), float(b)) for a, b in re.findall(r'at: ([\d.]+), length: ([\d.]+)', m[4])]
            if takes:
                out.setdefault(m[1], (m[3] or m[1], takes))
    return out


def recorded(catalogue, name, seconds=None):
    ident, take, length, level, loop = RECORDED[name]
    file, takes = catalogue[ident]
    at, size = takes[min(take, len(takes) - 1)]
    x = load(SOUNDS / f'{file}.mp3', at=at, length=size)
    size = seconds or length or len(x) / SR
    # what runs on is heard for its time and then dies away under the next sound, never on the cut itself
    tail = min(0.9, max(0.3, 0.6 * size)) if loop else 0.0
    want = int((size + tail) * SR)
    if loop and len(x) < want:
        cross = min(int(0.15 * SR), len(x) // 4)
        out = x
        ramp = np.linspace(0, 1, cross)[:, None]
        while len(out) < want:
            head = x.copy()
            head[:cross] = head[:cross] * np.sqrt(ramp) + out[-cross:] * np.sqrt(1 - ramp)
            out = np.concatenate([out[:-cross], head])
        x = out
    x = filt(x[:want], 60)
    return fade(x / (np.abs(x).max() + 1e-9) * level, min(0.3, 0.3 * size) if loop else 0.02,
                tail + 0.15 * size if loop else min(0.8, len(x) / SR / 2))


def render(cues, length):
    bus = np.zeros((int(length * SR), 2))
    catalogue = _catalogue()
    keys = 0
    for c in cues:
        name = ALIASES.get(c['name'], c['name'])
        t, gain, pan, seconds = c['t'], c.get('gain', 1.0), c.get('pan', 0.0), c.get('seconds')
        if name in RECORDED:
            place(bus, recorded(catalogue, name, seconds), t, gain, pan)
        elif name in ('key', 'enter'):
            keys += 1
            place(bus, synth.key(keys, name == 'enter'), t, gain * MADE[name], pan)
        elif name == 'boom':
            place(bus, synth.boom(seconds or 2.6), t, gain * MADE[name], pan)
        elif name == 'whoosh':
            # t is the cut: the loudest point of the whoosh lies on it
            size = seconds or 0.6
            place(bus, synth.whoosh(size), t - 0.6 * size, gain * MADE[name], pan)
        elif name == 'jet':
            # t is the moment it is next to us
            size = seconds or 2.4
            place(bus, synth.jet(size), t - size / 3, gain * MADE[name], pan)
        elif name == 'riser':
            size = seconds or 2.0
            place(bus, synth.riser(size), t - size, gain * MADE[name], pan)
        else:
            print(f'unknown sound "{name}" at {t}: skipped')
    return bus


def defaults(beats):
    at = {s['name']: s for s in beats['sections']}
    cues = []

    def add(name, t, **more):
        cues.append({'name': name, 't': round(float(t), 3), **more})

    # the address is typed: eight letters, a little uneven, then Enter and a breath
    for i, t in enumerate((0.55, 0.72, 0.93, 1.07, 1.28, 1.45, 1.59, 1.8)):
        add('key', t, pan=(i % 3 - 1) * 0.15)
    add('enter', 2.35)
    burst = next(a['t'] for a in beats['accents'] if a['strength'] == 1.0)
    add('boom', burst)
    add('whoosh', burst, seconds=0.7)
    add('sea', burst, seconds=4.5, gain=0.7)
    add('gulls', burst + 0.2)
    add('ferry', burst + 0.9, seconds=3.4, gain=0.8)
    for a in beats['accents']:
        t, s = a['t'], a['strength']
        if s >= 0.7 and t != burst and a['t'] < at['call']['start'] + 1 and 'tea' not in a['what']:
            add('whoosh', t, gain=s)
        if a['what'].startswith('match') or a['what'].startswith('call') or a['what'].startswith('final'):
            add('boom', t, gain=0.9)
    for name, size in (('scale', 1.2), ('made', 1.8), ('play', 2.6), ('limits', 1.4), ('call', 2.2)):
        add('riser', at[name]['start'], seconds=size)
    add('boom', at['play']['start'])
    add('boom', at['limits']['start'])
    bars = beats['bars']

    def bar(section, i):
        inside = [b for b in bars if at[section]['start'] - 0.01 <= b < at[section]['end'] - 0.3]
        return inside[min(i, len(inside) - 1)]

    add('tram', bar('made', 5))
    add('gull', bar('made', 2), pan=0.3)
    add('rain', bar('made', 7), seconds=2.6)
    # one thing to hear per word of the ride
    for i, name in enumerate(('engine', 'siren', 'helicopter', 'wind', 'motorcycle', 'boat', 'plane')):
        t = at['play']['start'] + i * (at['play']['end'] - at['play']['start']) / 7
        t = min(bars, key=lambda b: abs(b - t))
        add(name, t, seconds=2.5, pan=(-0.3, 0.3, 0.0)[i % 3])
        add('whoosh', t, gain=0.6, seconds=0.45)
    add('skid', bar('play', 1), pan=-0.2)
    tea = at['tea']['start']
    add('sea', tea, seconds=4.2)
    add('quay', tea, seconds=4.2, gain=0.6)
    add('gulls', tea + 0.5, gain=0.7, pan=-0.35, seconds=3.5)
    add('tea', tea + 1.3, pan=0.2)
    add('cat', tea + 2.6, pan=-0.2)
    chord = next(a['t'] for a in beats['accents'] if a['what'].startswith('final'))
    add('ferry', chord + 1.4, seconds=beats['length'] - chord - 1.5)
    add('gulls', chord + 1.8, gain=0.4, seconds=beats['length'] - chord - 1.9)
    return cues


def cue_list(beats, cut):
    cues = defaults(beats)
    if cut is None or not cut.exists():
        return cues, 'defaults'
    data = json.loads(cut.read_text())
    listed = data if isinstance(data, list) else data.get('events') or data.get('sounds') or []
    own = []
    for e in listed:
        t = e.get('t', e.get('time', e.get('at')))
        name = e.get('name', e.get('sound'))
        if name is not None and isinstance(t, (int, float)):
            own.append({**e, 't': t, 'name': ALIASES.get(name, name)})
    used = {c['name'] for c in own}
    return [c for c in cues if c['name'] not in used] + own, f'{len(own)} cues of {cut.name}'
