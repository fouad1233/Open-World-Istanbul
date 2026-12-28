"""Cuts the recordings for the game.

    python fetch.py <work>                 downloads the originals into <work>/src (1 GB, once)
    python build.py <work> [family ...]    cuts all families or only the named ones; the others stay as they were cut last time

Writes <work>/ready (for `pack.mjs --real`), <work>/aside (cut, but not in the game) and <work>/sheet.png (a picture of every take).
"""
import json
import os
import pickle
import shutil
import sys

os.environ['OWI_RECORDINGS'] = WORK = os.path.abspath(sys.argv[1])
import soundfile

import action
import city
import life
from cuts import ORIGINS, OUT
from measure import cell, db, frames, grid
from shape import SR, np, seam

FAMILIES = {f.__name__: f for f in (life.steps, city.beds, city.tv, life.animals, city.weather, life.water, city.city, city.horns, action.crash, action.impact, life.body, action.weapon, action.home, city.adhan)}
# Waiting for a decision of the owner: a gong instead of the bell of the tram, a seller whose words nobody has checked, the call to prayer.
ASIDE = {'rail.tram-bell', 'ambience.market-cry', 'ambience.adhan'}
BRIGHT = {'weather.rain', 'weather.rain-roof', 'water.fountain', 'water.quay', 'home.shower', 'animal.crickets', 'animal.cicadas', 'people.cafe', 'people.market', 'people.crowd'}
DULL = {'home.fridge', 'home.boil', 'home.tv', 'animal.cat-purr', 'animal.pigeon', 'animal.dove', 'horn.ferry', 'horn.bus', 'body.fall', 'body.parachute'}
PLAIN = {'rail.squeal', 'people.construction', 'animal.dog-far', 'animal.crow', 'animal.cat'}


def quality(id, channels):
    """Sample rate and kbit/s: as much as this sound needs."""
    if id == 'ambience.adhan': return dict(rate=16000, kbps=24)
    if id in BRIGHT: return dict(rate=32000, kbps=56)
    if id in DULL: return dict(rate=24000, kbps=32)
    if channels == 2 or id in PLAIN or id.startswith(('home.', 'ambience.')): return dict(rate=24000, kbps=40)
    return dict(rate=32000, kbps=48)


def faults(name, x, looped, sudden):
    """What a careful ear would complain about."""
    m = x.mean(0)
    if looped:
        jump = np.abs(x[:, 0] - x[:, -1]).max() / (np.abs(np.diff(x)).max() + 1e-9)
        return [f'{name}: seam {seam(x)[0]} dB, jump {jump:.1f}'] if jump > 1 or seam(x)[0] > 5 else []
    e = db(frames(m, SR, .002, .0005)); late = np.argmax(e > e.max() - 20) * .5; end = db(np.sqrt((m[-240:] ** 2).mean())) - e.max()
    return [f'{name}: starts after {late:.0f} ms'] * bool(sudden and late > 12) + [f'{name}: cut off at {end:.0f} dB'] * bool(end > -40)


def main():
    os.makedirs(f'{WORK}/cut', exist_ok=True)
    for name in sys.argv[2:] or FAMILIES:
        OUT.clear(); FAMILIES[name]()
        with open(f'{WORK}/cut/{name}.pkl', 'wb') as f: pickle.dump(dict(OUT), f)
    sheets, pictures, complaints = {'ready': [], 'aside': []}, [], []
    for folder in sheets: shutil.rmtree(f'{WORK}/{folder}', ignore_errors=True); os.makedirs(f'{WORK}/{folder}')
    for name in FAMILIES:
        with open(f'{WORK}/cut/{name}.pkl', 'rb') as f: family = pickle.load(f)
        for id, takes in family.items():
            folder = 'aside' if id in ASIDE else 'ready'
            for k, t in enumerate(takes, 1):
                x, file = np.atleast_2d(t['x']), f'{id}-{k}.wav'; soundfile.write(f'{WORK}/{folder}/{file}', x.T, SR, subtype='PCM_24')
                complaints += faults(file, x, t['loop'], id.startswith(('step.', 'impact.', 'crash.', 'weapon.pistol', 'weapon.smg', 'weapon.rifle', 'weapon.shotgun', 'body.punch', 'home.switch')))
                used = {}
                for s in t['sources']: used.setdefault(s['id'], []).append({a: b for a, b in s.items() if a != 'id'})
                sheets[folder].append(dict(file=file, id=id, seconds=round(x.shape[1] / SR, 2), channels=len(x), level=t['level'], heard=t['where'], pause=t['pause'], loop=t['loop'], what=t['note'], encode=quality(id, len(x)), **({'hold': t['hold']} if 'hold' in t else {}), sources=[dict({a: b for a, b in ORIGINS[i].items() if a != 'fetch'}, cut=c) for i, c in used.items()]))
                pictures.append(cell(x.mean(0), SR, 104, 62, f"{id.split('.', 1)[1][:15]}-{k}", hi=14000))
    for folder, rows in sheets.items():
        with open(f'{WORK}/{folder}/sources.json', 'w') as f: json.dump(rows, f, indent=1, ensure_ascii=False)
        print(folder, len(rows), 'files,', len({r['id'] for r in rows}), 'sounds,', round(sum(r['seconds'] for r in rows)), 's')
    grid(pictures, 20, f'{WORK}/sheet.png'); print('\n'.join(complaints) or 'nothing to complain about')


main()
