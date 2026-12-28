"""Recordings for the radio: checks the licence, downloads, cuts, levels, encodes and writes the lists.

    python -I tools/music/build.py <cache folder> [seconds per download]

pieces.json is the only file edited by hand. What exists in the cache or in public/music is not made again; delete the MP3 file to cut a piece anew.
"""
import concurrent.futures
import datetime
import json
import pathlib
import re
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/music'
AGENT = 'game-music-lookup/1.0'
FREE = {'CC0 1.0': 'publicdomain/zero/1.0', 'Public Domain Mark 1.0': 'publicdomain/mark/1.0', 'CC BY 3.0': 'licenses/by/3.0', 'CC BY 4.0': 'licenses/by/4.0'}
TEXTS = {k: f'https://creativecommons.org/{v}/' for k, v in FREE.items()}
LONGEST = 270  # seconds; a longer piece needs a "to" in pieces.json
LOUDNESS = -16.0
WIDEST = 10.0  # LU; quieter passages of a wider piece drown in the noise of a car, so it is pressed gently
PEAK = -1.5  # dB, true peak
PATIENCE = sys.argv[2] if len(sys.argv) > 2 else '170'  # seconds per download; the next run goes on where this one stopped


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=60).read()


def check(p):
    """Stops when the page of the piece does not name the licence that pieces.json claims. -> day of the look."""
    if 'archive.org/details/' in p['page']:
        said = json.loads(get(p['page'].replace('/details/', '/metadata/')))['metadata'].get('licenseurl', '')
    elif p['page'].startswith('https://incompetech.com/'):
        said = next(x['license'] for x in json.loads(get('https://incompetech.com/music/royalty-free/pieces.json')) if x['title'] == p['title'])
    else:
        said = ' '.join(re.findall(r'creativecommons\.org/[^"\'<> ]+', get(p['page']).decode(errors='replace')))
    if FREE[p['licence']] not in said:
        raise SystemExit(f"{p['file']}: the page says {said!r}, not {p['licence']}")
    time.sleep(5)
    return datetime.date.today().isoformat()


def fetch(p, cache):
    raw = cache / (p['file'] + pathlib.Path(urllib.parse.urlparse(p['source']).path).suffix)
    if not raw.exists():
        part = raw.with_suffix('.part')
        # Resumes where the last try ended.
        r = subprocess.run(['curl', '-sSfL', '-A', AGENT, '-C', '-', '--retry', '2', '-m', PATIENCE, '-o', str(part), p['source']], capture_output=True, text=True)
        if r.returncode:
            print(p['file'], 'not complete:', r.stderr.strip()[-120:], flush=True)
            return None
        part.rename(raw)
    return raw


def ffmpeg(*args):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-y', '-threads', '2', *map(str, args)], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stderr[-800:])
    return r.stderr


def seconds(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)], capture_output=True, text=True).stdout)


def loudness(path):
    text = ffmpeg('-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-').split('Summary:')[1]
    return {k: float(re.search(rf'{k}:\s+(-?[\d.]+)', text)[1]) for k in ('I', 'LRA', 'Peak')}


def encode(p, raw, out, work):
    """`from`, `to` = seconds of the source; `fade` = seconds of the end when it is cut, `quiet` = begins or ends very softly, `ride` = orchestra: a slow hand on the fader, `old` = shellac."""
    floor = -62 if p.get('quiet') else -46
    trim = f'silenceremove=start_periods=1:start_threshold={floor}dB:start_silence=0.05'
    # Shellac: no music below 70 Hz or above 7 kHz, clicks and steady hiss go, the character stays.
    clean = 'highpass=70,adeclick,lowpass=7200,afftdn=nr=8:nf=-32,' if p.get('old') else ''
    ride = ',dynaudnorm=f=1000:g=31:p=0.6:m=6' if p.get('ride') else ''
    span = [*(['-ss', p['from']] if 'from' in p else []), *(['-to', p['to']] if 'to' in p else [])]
    ffmpeg(*span, '-i', raw, '-vn', '-af', f'{clean}{trim},areverse,{trim},areverse{ride}', '-ar', 44100, '-ac', 1 if p.get('old') else 2, work)
    length, m = seconds(work), loudness(work)
    if length > LONGEST:
        raise SystemExit(f"{p['file']}: {length:.0f} s; choose a \"to\" in pieces.json")
    press = f"acompressor=threshold={m['I'] - 9:.1f}dB:ratio={min(4, m['LRA'] / WIDEST * 1.6):.2f}:attack=120:release=1200:knee=6," if m['LRA'] > WIDEST else ''
    tail = p.get('fade', 6 if 'to' in p else 0.6)
    fades = f'afade=t=in:d=0.03,afade=t=out:st={length - tail:.2f}:d={tail}'
    level, ceiling = LOUDNESS - m['I'], 0.78
    for _ in range(5):
        # The limiter leaves room for what the encoder adds to the peaks.
        ffmpeg('-i', work, '-af', f'{press}{fades},volume={level:.2f}dB,aresample=176400,alimiter=limit={ceiling:.3f}:level=false:attack=3:release=80,aresample=44100',
               '-map_metadata', -1, '-c:a', 'libmp3lame', '-joint_stereo', 1, '-b:a', '64k' if p.get('old') else '96k', out)
        m = loudness(out)
        if abs(LOUDNESS - m['I']) < 0.4 and m['Peak'] < PEAK:
            break
        level += LOUDNESS - m['I']
        ceiling *= 10 ** (min(0, PEAK - 0.2 - m['Peak']) / 20)
    work.unlink()
    return m


def main():
    cache = pathlib.Path(sys.argv[1])
    cache.mkdir(parents=True, exist_ok=True)
    pieces = json.loads((pathlib.Path(__file__).parent / 'pieces.json').read_text())
    record = OUT / 'pieces.json'
    known = {k['file']: k for k in json.loads(record.read_text())}
    one = threading.Lock()  # one look at a page at a time, one writer of the record

    def make(p):
        raw = fetch(p, cache)
        if not raw:
            return
        old, out = known.get(p['file'], {}), OUT / f"{p['file']}.mp3"
        with one:
            day = old['accessed'] if old.get('page') == p['page'] else check(p)
        m = encode(p, raw, out, cache / f"{p['file']}.work.wav")
        with one:
            known[p['file']] = {'page': p['page'], 'accessed': day, 'seconds': round(seconds(out), 2), 'loudness': m['I'], 'range': m['LRA'], 'peak': m['Peak']}
            print(p['file'], known[p['file']], flush=True)
            save(record, pieces, known)

    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        list(pool.map(make, [p for p in pieces if p['file'] not in known or not (OUT / f"{p['file']}.mp3").exists()]))
    for f in OUT.glob('*.mp3'):
        if f.stem not in {p['file'] for p in pieces}:
            f.unlink()
    write_lists(save(record, pieces, known))


def save(record, pieces, known):
    facts = ('accessed', 'seconds', 'loudness', 'range', 'peak')
    rows = [{k: p[k] for k in ('file', 'on', 'title', 'artist', 'year', 'page', 'licence') if k in p} | {k: known[p['file']][k] for k in facts} for p in pieces if p['file'] in known]
    record.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + '\n')
    return rows


def between(path, name, text):
    """Replaces what stands between the two comments `name` in a document."""
    start, end = f'<!-- {name}: written by tools/music/build.py -->', f'<!-- end of {name} -->'
    old = path.read_text()
    path.write_text(old[:old.index(start)] + start + '\n\n' + text + '\n' + old[old.index(end):])


def write_lists(rows):
    quote = lambda s: "'" + s.replace("'", "\\'") + "'"
    entry = lambda r: f"{{ file: {quote(r['file'])}, title: {quote(r['title'])}, artist: {quote(r['artist'])}, seconds: {r['seconds']} }}"
    head = "/** Written by tools/music/build.py; sources and licences: public/music/README.md. */\nimport type { Recording } from '@kit/music/index.ts';\n"
    lists = {}
    for r in rows:
        for place in r['on']:
            lists.setdefault(place, []).append(r)
    block = lambda name, of: f'\nexport const {name}: readonly Recording[] = [\n' + ''.join(f'  {entry(r)},\n' for r in of) + '];\n'
    for folder in (ROOT / 'src/content/radio').iterdir():
        if folder.is_dir():
            sign, night = (lists.get(f'{folder.name}:{part}', []) for part in ('sign', 'night'))
            text = head + block('records', lists.get(folder.name, [])) + f'\nexport const sign: Recording = {entry(sign[0])};\n' + (block('night', night) if night else '')
            (folder / 'records.ts').write_text(text)
    places = {name[6:]: of for name, of in sorted(lists.items()) if name.startswith('place:')}
    (ROOT / 'src/kit/music/place-records.ts').write_text(head.replace('@kit/music/index.ts', './programme.ts') + '\nexport const PLACE_RECORDS = {\n' + ''.join(
        f"  {quote(n) if '-' in n else n}: [\n" + ''.join(f'    {entry(r)},\n' for r in of) + '  ],\n' for n, of in places.items()) + '} satisfies Record<string, readonly Recording[]>;\n')
    table = '\n'.join(f"| `{r['file']}.mp3` | {r['title']} | {r['artist']} | {', '.join(r['on'])} | {r['page']} | {r['licence']} | {r['accessed']} |" for r in rows)
    between(OUT / 'README.md', 'pieces', f'| File | Title | Artist | Plays on | Source | Licence | Looked at |\n| --- | --- | --- | --- | --- | --- | --- |\n{table}\n')
    # One line per piece, whatever is cut from it.
    works = {(r['title'], r['artist']): r for r in rows if 'year' not in r}
    names = '\n'.join(f"| {r['title']} | {r['artist']} | {r['licence']} | [{re.sub(r'^https?://(www.)?', '', r['page']).rstrip('/')}]({r['page']}) |" for r in sorted(works.values(), key=lambda r: (r['artist'].lower(), r['title'].lower())))
    between(ROOT / 'docs/LICENSES.md', 'music', f'| Title | Artist | Licence | Address |\n| --- | --- | --- | --- |\n{names}\n')


main()
