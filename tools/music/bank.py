"""Single notes of real instruments for src/kit/music: cuts the chromatic recordings of the University of Iowa
("may be downloaded and used for any projects, without restrictions") into public/music/bank.bin.

    python tools/music/bank.py <cache folder>        needs numpy and ffmpeg

bank.bin: u32 length of the header, JSON header {instrument: [{key, offset, bytes, samples, rate}]}, then IMA ADPCM
blocks of 1024 bytes. `key` = measured pitch as a MIDI number.
"""
import concurrent.futures
import json
import pathlib
import re
import subprocess
import sys
import urllib.parse

import numpy as np

SITE = 'https://theremin.music.uiowa.edu/sound files/MIS/'
OUT = pathlib.Path(__file__).resolve().parents[2] / 'public/music/bank.bin'
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
name = lambda k: f'{NAMES[k % 12]}{k // 12 - 1}'
G = 'Piano_Other/guitar/Guitar.mf.'
B = 'Strings/doublebass/Bass.pizz.mf.'
C = 'Woodwinds/Bbclarinet/BbClar.mf.'
V = 'Strings/violin/Violin.arco.ff.'
W = 'Percussion/Vibraphone/Vibraphone.sustain.mf.'
# instrument: files, wanted keys, seconds per note, sample rate
PLAN = {
    'piano': ([f'Piano_Other/piano/Piano.mf.{name(k)}.aiff' for k in range(29, 97, 4)], range(29, 97, 4), 4.5, 32000),
    'nylonGuitar': ([G + f + '.mono.aif' for f in ('sulE.E2B2', 'sulA.A2B2', 'sulA.C3B3', 'sulD.D3B3', 'sulG.G3B3', 'sulG.C4B4', 'sulB.C4B4', 'sul_E.E4B4', 'sul_E.C5B5')], range(40, 82, 3), 3.4, 32000),
    'uprightBass': ([B + f + '.aiff' for f in ('sulE.E1B1', 'sulA.A1B1', 'sulA.C2B2', 'sulD.D2B2', 'sulD.C3B3', 'sulG.C3B3')], range(28, 58, 3), 2.6, 22050),
    'clarinet': ([C + f + '.aiff' for f in ('D3B3', 'C4B4', 'C5B5', 'C6B6')], range(51, 90, 3), 2.3, 32000),
    'violin': ([V + f + '.aiff' for f in ('sulG.G3B3', 'sulD.D4B4', 'sulA.A4B4', 'sulA.C5Db6', 'sulE.E5B5', 'sulE.C6Gb7')], range(55, 95, 3), 2.3, 32000),
    'vibraphone': ([W + f + '.aif' for f in ('C3B3', 'C4B4', 'C5B5')], range(48, 84, 4), 4, 32000),
}


def load(cache, path, rate):
    raw = cache / path.replace('/', '_')
    if not raw.exists():
        part = raw.with_suffix('.part')
        subprocess.run(['curl', '-sSfL', '-C', '-', '--retry', '3', '-m', '100', '-o', str(part), SITE.replace(' ', '%20') + urllib.parse.quote(path)], check=True)
        part.rename(raw)
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(raw), '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(pcm, np.float32).copy()


def pitch(x, rate, low, high):
    """Fundamental in the expected range (MIDI numbers) by normalised autocorrelation."""
    n = min(len(x), int(rate * 0.5))
    x = x[:n] * np.hanning(n)
    f = np.fft.rfft(x, 4 * n)
    r = np.fft.irfft(np.abs(f) ** 2)[:n]
    a, b = int(rate / (440 * 2 ** ((high - 69) / 12))), int(rate / (440 * 2 ** ((low - 69) / 12))) + 2
    k = a + int(np.argmax(r[a:b]))
    k = max(k, 1)
    d = r[k - 1] - 2 * r[k] + r[k + 1]
    k += 0.5 * (r[k - 1] - r[k + 1]) / d if d else 0
    return 69 + 12 * np.log2(rate / k / 440)


def notes(x, rate):
    """Cuts at every attack: the level rises fourfold within 40 ms. Long notes may still ring when the next one starts."""
    hop = rate // 100
    env = np.sqrt(np.mean(x[:len(x) // hop * hop].reshape(-1, hop) ** 2, 1))
    top = env.max()
    on = []
    for i in range(4, len(env)):
        if env[i] > top * 0.05 and env[i] > 4 * env[max(0, i - 12):i - 3].min() and (not on or i - on[-1] > 60):
            on.append(i)
    for a, b in zip(on, [*on[1:], len(env)]):
        quiet = np.flatnonzero(env[a + 30:b] < top * 0.003)
        end = a + 30 + quiet[0] if len(quiet) else b - 8
        yield x[max(0, a - 5) * hop:end * hop]


def span(path):
    """The lowest and highest note a file name promises."""
    found = re.findall(r'([A-G]b?)(\d)', path.rsplit('/', 1)[1].split('.mono')[0].split('.aif')[0].rsplit('.', 1)[1])
    keys = [NAMES.index(n) + 12 * (int(o) + 1) for n, o in found]
    return keys[0] - 1, keys[-1] + 1


def adpcm(x, rate):
    pcm = (np.clip(x, -1, 1) * 32000).astype('<i2').tobytes()
    wav = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', '-', '-c:a', 'adpcm_ima_wav', '-block_size', '1024', '-f', 'wav', '-'],
                         input=pcm, capture_output=True, check=True).stdout
    at = wav.index(b'data') + 8
    return wav[at:at + (len(wav) - at) // 1024 * 1024]


def main():
    cache = pathlib.Path(sys.argv[1])
    cache.mkdir(parents=True, exist_ok=True)
    header, body = {}, b''
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda a: load(cache, *a), [(f, p[3]) for p in PLAN.values() for f in p[0]]))
    for instrument, (files, keys, length, rate) in PLAN.items():
        best = {}
        for f in files:
            x = load(cache, f, rate)
            for note in ([x[np.argmax(np.abs(x) > np.abs(x).max() * 0.02):]] if instrument == 'piano' else notes(x, rate)):
                k = pitch(note[int(rate * 0.08):], rate, *span(f))
                want = min(keys, key=lambda w: abs(w - k))
                if abs(want - k) < 0.8 and (want not in best or abs(want - k) < abs(want - best[want][0]) - 0.3) and len(note) > rate * 0.5:
                    best[want] = (k, note)
        header[instrument] = []
        for _, (k, x) in sorted(best.items()):
            x = x[:int(length * rate)] / np.abs(x).max() * 0.9
            fade = int(rate * 0.06)
            x[-fade:] *= np.linspace(1, 0, fade)
            data = adpcm(x, rate)
            header[instrument].append({'key': round(float(k), 3), 'offset': len(body), 'bytes': len(data), 'samples': len(x), 'rate': rate})
            body += data
        print(instrument, len(best), 'of', len(keys), [round(float(b[0]), 2) for _, b in sorted(best.items())], flush=True)
    text = json.dumps(header, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    OUT.write_bytes(len(text).to_bytes(4, 'little') + text + body)
    print(OUT.stat().st_size / 1e6, 'MB')


main()
