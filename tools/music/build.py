"""Real recordings for the radio: checks the licence, downloads, cuts, levels, encodes and writes the lists.

    python -I tools/music/build.py <cache folder> [seconds per download]

pieces.json is the only file edited by hand. Files that exist in the cache or in public/music are not made again.
"""
import concurrent.futures
import datetime
import html
import json
import pathlib
import re
import subprocess
import sys
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/music'
FREE = ('publicdomain/zero/1.0', 'publicdomain/mark/1.0')
LONGEST = 235  # seconds; longer pieces fade out here
LOUDNESS = -16.0
PATIENCE = sys.argv[2] if len(sys.argv) > 2 else '170'  # seconds per download; the next run goes on where this one stopped


def get(url, timeout=60):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'radio-build/1.0'}), timeout=timeout).read()


def locate(p):
    """-> page, licence, address of the sound file. Stops when the page does not say CC0 or Public Domain Mark."""
    if 'archive' in p:
        meta = json.loads(get('https://archive.org/metadata/' + urllib.parse.quote(p['archive'])))
        licence = meta['metadata'].get('licenseurl', '')
        files = [f for f in meta['files'] if re.search(p['match'], f['name'], re.I)]
        best = sorted(files, key=lambda f: (f.get('source') != 'original', not f['name'].endswith(('flac', 'wav'))))[0]
        source = 'https://archive.org/download/' + urllib.parse.quote(p['archive'] + '/' + best['name'])
        page = 'https://archive.org/details/' + p['archive']
    else:
        page = 'https://opengameart.org/content/' + p['page']
        text = get(page).decode()
        names = re.findall(r"license-name'>([^<]+)", text)
        licence = 'publicdomain/zero/1.0' if names == ['CC0'] else str(names)
        source = next(u for u in re.findall(r'href="(https://opengameart.org/sites/default/files/[^"]+)"', text) if re.search(p['match'], u))
        source = html.unescape(source)
    kind = next((f for f in FREE if f in licence), None)
    if not kind:
        raise SystemExit(f"{p['file']}: licence is {licence!r}, not free")
    return page, 'CC0 1.0' if 'zero' in kind else 'Public Domain Mark 1.0', source


def fetch(p, cache):
    print(p['file'], flush=True)
    note = cache / (p['file'] + '.json')
    if not note.exists():
        note.write_text(json.dumps(locate(p)))
    page, licence, source = json.loads(note.read_text())
    raw = cache / (p['file'] + pathlib.Path(urllib.parse.urlparse(source).path).suffix)
    if not raw.exists():
        part = raw.with_suffix('.part')
        # Resumes where the last try ended.
        r = subprocess.run(['curl', '-sSfL', '-C', '-', '--retry', '2', '-m', PATIENCE, '-o', str(part), source], capture_output=True, text=True)
        if r.returncode:
            print(p['file'], 'not complete:', r.stderr.strip()[-120:], flush=True)
            return None
        part.rename(raw)
    return p, raw, page, licence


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
    trim = 'silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.05'
    # Shellac: no music below 70 Hz or above 7 kHz, clicks and steady hiss go, the character stays.
    clean = 'highpass=70,adeclick,lowpass=7200,afftdn=nr=8:nf=-32,' if p.get('old') else ''
    ffmpeg('-i', raw, '-vn', '-af', f'{clean}{trim},areverse,{trim},areverse', '-ar', 44100, '-ac', 1 if p.get('old') else 2, work)
    length = min(seconds(work), LONGEST)
    tail = 5 if length == LONGEST else 0.6
    level = LOUDNESS - loudness(work)['I']
    # The limiter leaves room for what the encoder adds to the peaks.
    fades = f'afade=t=in:d=0.05,afade=t=out:st={length - tail:.2f}:d={tail}'
    for _ in range(3):
        ffmpeg('-i', work, '-t', length, '-af', f'{fades},volume={level:.2f}dB,aresample=176400,alimiter=limit=0.78:level=false:attack=3:release=80,aresample=44100',
               '-map_metadata', -1, '-c:a', 'libmp3lame', '-b:a', '64k' if p.get('old') else '96k', out)
        off = LOUDNESS - loudness(out)['I']
        if abs(off) < 0.4:
            break
        level += off
    work.unlink()


def make(p, raw, page, licence, cache, known):
    out = OUT / f"{p['file']}.mp3"
    encode(p, raw, out, cache / 'work.wav')
    m = loudness(out)
    known[p['file']] = {'file': p['file'], 'station': p['station'], 'title': p['title'], 'artist': p['artist'], 'year': p.get('year', ''),
                        'seconds': round(seconds(out), 2), 'loudness': m['I'], 'range': m['LRA'], 'peak': m['Peak'],
                        'page': page, 'licence': licence, 'accessed': datetime.date.today().isoformat()}
    print(p['file'], known[p['file']]['seconds'], m, flush=True)


def main():
    cache = pathlib.Path(sys.argv[1])
    cache.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    pieces = json.loads((pathlib.Path(__file__).parent / 'pieces.json').read_text())
    record = OUT / 'pieces.json'
    known = {k['file']: k for k in json.loads(record.read_text())} if record.exists() else {}
    todo = []
    for p in pieces:
        if (OUT / f"{p['file']}.mp3").exists() and p['file'] in known:
            known[p['file']] |= {k: p[k] for k in ('station', 'title', 'artist')}
        else:
            todo.append(p)
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        for found in pool.map(lambda p: fetch(p, cache), todo):
            if found:
                make(*found, cache, known)
                record.write_text(json.dumps(list(known.values()), ensure_ascii=False, indent=1) + '\n')
    wanted = {p['file'] for p in pieces}
    rows = [known[p['file']] for p in pieces if p['file'] in known]
    for f in OUT.glob('*.mp3'):
        if f.stem not in wanted:
            f.unlink()
    record.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + '\n')
    write_lists(rows)


def write_lists(rows):
    quote = lambda s: "'" + s.replace("'", "\\'") + "'"
    for station in sorted({r['station'] for r in rows}):
        lines = [f"  {{ file: {quote(r['file'])}, title: {quote(r['title'])}, artist: {quote(r['artist'])}, seconds: {r['seconds']} }}," for r in rows if r['station'] == station]
        (ROOT / f'src/content/radio/{station}/records.ts').write_text(
            "/** Written by tools/music/build.py; sources and licences: public/music/README.md. */\nimport type { Recording } from '@kit/music/index.ts';\n\n"
            'export const records: readonly Recording[] = [\n' + '\n'.join(lines) + '\n];\n')
    table = '\n'.join(f"| `{r['file']}.mp3` | {r['title']} | {r['artist']} | {r['year'] or '-'} | {r['page']} | {r['licence']} | {r['accessed']} |" for r in rows)
    (OUT / 'README.md').write_text(
        '# music — real recordings for the radio\n\nEvery piece is CC0 or carries the Public Domain Mark on its own page; the 1916-1921 records are also past the 100 years of US protection. '
        'The files are streamed while a station plays them, never loaded at the start. `bank.bin` holds single notes of real instruments (see `tools/music`).\n\n'
        '```mermaid\nflowchart LR\n  P[tools/music/pieces.json] --> B[tools/music/build.py<br/>licence, cut, -16 LUFS] --> M[*.mp3] --> S[station player<br/>one audio element]\n'
        '  B --> R[content/radio/id/records.ts] --> S\n```\n\n'
        f'| File | Title | Artist | Year | Source | Licence | Accessed |\n| --- | --- | --- | --- | --- | --- | --- |\n{table}\n')


main()
