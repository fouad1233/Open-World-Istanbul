"""Takes the hiss of the microphone out of the recordings and rounds what is sharp:

    python tools/sounds/recordings/soften.py <folder of recordings> <folder for the soft ones>

The hiss is what is there all the time. Its share is measured in every narrow band and pulled down there, slowly and by a few dB only: more, or
faster, and the rest begins to gurgle. Below 700 Hz nothing is touched, because there the steady part is the murmur of the city itself.
Prints the noise floor before and after, and `gurgle`: how much more uneven the quiet parts have become (1 = not at all, above 2 one hears it).
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile
from scipy.signal import butter, istft, sosfilt, stft

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from stems import k_weighted

# id -> (dB of hiss, treble from Hz on, by dB, calm = loud moments by half)
BEDS = {
    'people.crowd': (10, 5000, -2, True), 'people.market': (8, 5000, -2, True), 'people.cafe': (8, 0, 0, True), 'ambience.traffic': (8, 4000, -2, True),
    'people.construction': (6, 3000, -4, True), 'weather.wind': (8, 2500, -4, False), 'water.quay': (6, 2500, -5, True), 'ambience.surf': (3, 3000, -3, False),
    'water.fountain': (0, 3500, -4, False), 'weather.rain': (0, 4000, -3, False), 'ambience.awning-rain': (0, 4000, -3, False), 'ambience.generator': (4, 2500, -5, False),
    'animal.cicadas': (0, 4000, -4, False), 'animal.crickets': (4, 4000, -4, False),
}
# Single sounds of the city that are sharp at the ear. What the player does himself, weapons and crashes stay as they are.
SHARP = ('animal.gull', 'animal.gull-laugh', 'animal.crow', 'animal.sparrow', 'animal.cat', 'animal.dog', 'home.tea-spoon', 'home.bin', 'ambience.market-cry', 'ambience.cheer', 'ambience.children', 'ambience.football',
         'rail.tram-bell', 'rail.door-chime', 'rail.squeal', 'vehicle.bicycle-bell', 'vehicle.bus-door', 'vehicle.reverse-beep', 'horn.ferry')
# Metal rings where the ear is most tender.
METAL = {'rail.tram-bell': (1800, -9), 'home.tea-spoon': (2500, -6), 'vehicle.bicycle-bell': (2500, -5), 'rail.squeal': (2000, -7)}
N, HOP = 2048, 512


def smooth(x, up, down):
    """Follows a value upwards within `up` and downwards within `down` frames."""
    out, y = np.empty_like(x), x[:, 0]
    for i in range(x.shape[1]):
        k = np.where(x[:, i] > y, 1 / up, 1 / down)
        y = y + (x[:, i] - y) * k
        out[:, i] = y
    return out


def spectrum(x, rate, loop):
    pad = rate if loop else N
    wide = np.concatenate([x[-pad:], x, x[:pad]]) if loop and len(x) >= pad else np.pad(x, ((pad, pad), (0, 0)))
    f, _, s = stft(wide, rate, nperseg=N, noverlap=N - HOP, axis=0)
    return f, s, pad


def dehiss(x, rate, amount, loop):
    f, s, pad = spectrum(x, rate, loop)
    p = (np.abs(s) ** 2).mean(axis=1)
    calm = smooth(p, 4, 4)
    inside = calm[:, pad // HOP:-(pad // HOP)]
    # The mean of steady noise lies above its quiet moments.
    noise = np.percentile(inside, 15, axis=1, keepdims=True) * 1.5
    noise = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 4, mode='edge'), np.ones(9) / 9, 'valid'), 0, noise)
    gain = np.sqrt(np.clip(1 - noise / np.maximum(calm, 1e-20), 0, 1))
    gain = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 3, mode='edge'), np.ones(7) / 7, 'valid'), 0, gain)
    floor = 10 ** (-amount * np.clip(np.log2(np.maximum(f, 1) / 700) / np.log2(2000 / 700), 0, 1) / 20)[:, None]
    gain = floor + (1 - floor) * smooth(gain, 3, 14)
    y = istft(s * gain[:, None, :], rate, nperseg=N, noverlap=N - HOP, freq_axis=0, time_axis=2)[1].T
    return y[pad:pad + len(x)]


def shelf(x, rate, hz, db, loop):
    """Everything above `hz` by `db`, without a step in time: a loop is turned round itself."""
    f = np.fft.rfftfreq(len(x), 1 / rate)
    g = 10 ** (db / 20 / (1 + (hz / np.maximum(f, 1)) ** 3))
    if loop:
        return np.fft.irfft(np.fft.rfft(x, axis=0) * g[:, None], len(x), axis=0)
    wide = np.pad(x, ((0, rate // 5), (0, 0)))
    f = np.fft.rfftfreq(len(wide), 1 / rate)
    return np.fft.irfft(np.fft.rfft(wide, axis=0) * (10 ** (db / 20 / (1 + (hz / np.maximum(f, 1)) ** 3)))[:, None], len(wide), axis=0)[:len(x)]


def no_rumble(x, rate, loop):
    sos = butter(3, 60, 'high', fs=rate, output='sos')
    return sosfilt(sos, np.concatenate([x, x]) if loop else x, axis=0)[-len(x):]


def even(x, rate, loop):
    """What rises more than 3 dB over the middle of a bed is let through by half."""
    n = int(rate * 0.15)
    wide = np.concatenate([x[-n * 4:], x, x[:n * 4]]) if loop else x
    e = np.sqrt(np.convolve((wide ** 2).mean(axis=1), np.hanning(n) / np.hanning(n).sum(), 'same')) + 1e-9
    limit = np.median(e) * 10 ** (3 / 20)
    g = np.where(e > limit, np.sqrt(limit / e), 1)[:, None]
    return (wide * g)[n * 4:n * 4 + len(x)] if loop else wide * g


def quiet_parts(x, rate, loop):
    f, s, _ = spectrum(x, rate, loop)
    p = (np.abs(s) ** 2).mean(axis=1)[(f >= 2000) & (f < 11000)]
    total = p.sum(axis=0)
    p = p[:, total <= np.percentile(total[total > 0], 35)] + 1e-20
    kurtosis = (((p - p.mean(axis=1, keepdims=True)) ** 4).mean(axis=1) / p.var(axis=1) ** 2).mean()
    return 10 * np.log10(np.percentile(total[total > 0], 10)), kurtosis


def loudest(x, rate):
    """dB of the loudest 100 ms, weighted like the ear."""
    c, n = np.r_[0, np.cumsum((k_weighted(x, rate) ** 2).mean(axis=1))], min(len(x), int(rate * 0.1))
    return 10 * np.log10(((c[n:] - c[:-n]) / n).max() + 1e-14)


def main():
    source, target = map(Path, sys.argv[1:3])
    target.mkdir(parents=True, exist_ok=True)
    notes = json.load(open(source / 'sources.json' if (source / 'sources.json').exists() else source.parent / 'sources.json'))
    sheet = {n['file']: n for n in notes}
    for path in sorted(source.glob('*.wav')):
        x, rate = soundfile.read(path, always_2d=True)
        sound = path.stem.rsplit('-', 1)[0]
        bed, sharp = BEDS.get(sound), sound in SHARP
        y = x
        if bed or sharp:
            hiss, hz, db, calm = bed or (8, *METAL.get(sound, (3500, -3.5)), False)
            before = quiet_parts(x, rate, bool(bed))
            if hiss:
                y = dehiss(y, rate, hiss, bool(bed))
            if hz:
                y = shelf(y, rate, hz, db, bool(bed))
            if bed:
                y = no_rumble(y, rate, True)
            if calm:
                y = even(y, rate, True)
            if sharp:
                # The very first edge: four milliseconds are not heard as slower, only as softer.
                n = int(rate * 0.004)
                y[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None]
                # The pack tool makes all sounds of a family equally loud again: without this the sharp take would get its edge back.
                if path.name in sheet:
                    sheet[path.name]['level'] = round(sheet[path.name]['level'] + loudest(y, rate) - loudest(x, rate), 1)
            after = quiet_parts(y, rate, bool(bed))
            if bed:
                print(f'{path.stem:26} floor {before[0]:6.1f} -> {after[0]:6.1f} dB   gurgle {after[1] / before[1]:.2f}')
        soundfile.write(target / path.name, y, rate, subtype='PCM_24')
    json.dump(notes, open(target / 'sources.json', 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
