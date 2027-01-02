"""The voice of the trailer: asks a speech service for it and lays every line on its second of the film.

    python3 tools/trailer/sound/voice.py ask --takes <folder> [--lang tr] [--only storm] [--seed 7]
    python3 tools/trailer/sound/voice.py lay --takes <folder> [--lang tr]      writes voice-<lang>.wav for mix.py
    python3 tools/trailer/sound/voice.py text                                  writes voice-<lang>.md and .srt

`voice.json` holds the text; `--edit reel` takes voice-reel.json, whose parts without `say` are cut from the takes of the film. The key stands in ELEVENLABS_API_KEY; where a proxy puts it in, leave that empty.
"""
import argparse
import base64
import json
import os
import re
import urllib.request
from pathlib import Path

import numpy as np

from audio import SR, fade, load, place, save
from speech import film_voice

HERE = Path(__file__).resolve().parent
SERVICE = json.loads((HERE / 'voice.json').read_text())


def tail(edit):
    return '' if edit == 'film' else f'-{edit}'


def words(line, lang):
    """What is sent to the speaker: the text, or `say_<lang>` with the sounds of a name in IPA."""
    return line.get(f'say_{lang}', line[lang])


def start(line, lang):
    return line.get(f'at_{lang}', line['at'])


def ask(parts, takes, lang, only, seed):
    """One request per part: the lines hear each other, and the service gives the time of every letter."""
    who = SERVICE['speakers'][lang]
    for part in parts:
        if 'say' not in part or (only and part['id'] not in only):
            continue
        text = part['say'] + '\n' + '\n\n'.join(words(line, lang) for line in part['lines'])
        body = {'text': text, 'model_id': SERVICE['model'], 'language_code': lang, 'seed': seed,
                'voice_settings': {'stability': who['stability'], 'similarity_boost': who['similarity']}}
        head = {'Content-Type': 'application/json'}
        if os.environ.get('ELEVENLABS_API_KEY'):
            head['xi-api-key'] = os.environ['ELEVENLABS_API_KEY']
        url = f"{SERVICE['service']}/v1/text-to-speech/{who['id']}/with-timestamps?output_format=mp3_44100_128"
        with urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode(), head), timeout=120) as r:
            answer, cost = json.load(r), r.headers.get('character-cost')
        name = takes / f"{lang}-{part['id']}"
        name.with_suffix('.mp3').write_bytes(base64.b64decode(answer['audio_base64']))
        name.with_suffix('.json').write_text(json.dumps({'text': text, 'alignment': answer['alignment']}, ensure_ascii=False))
        print(f"{name.name}: {len(text)} characters, cost {cost}")


def cut(takes, name):
    """The lines of a take, without the silence around them: borders by letters, edges by loudness. Gives text -> (sound, lead, seconds)."""
    name = takes / name
    a = json.loads(name.with_suffix('.json').read_text())['alignment']
    text, start, end = ''.join(a['characters']), a['character_start_times_seconds'], a['character_end_times_seconds']
    x = load(name.with_suffix('.mp3'), channels=1)[:, 0]
    at, spans = re.match(r'\s*(\[[^\]]*\]\s*)?', text).end(), []
    for piece in re.split(r'(\n\n+)', text[at:]):
        if piece.strip():
            spans.append((at, at + len(piece)))
        at += len(piece)
    edge = [0.0] + [(end[i - 1] + start[j]) / 2 for (_, i), (j, _) in zip(spans, spans[1:])] + [len(x) / SR]
    hop, loud, lines = int(0.005 * SR), 0.012 * np.abs(x).max(), {}
    for (i, j), a, z in zip(spans, edge, edge[1:]):
        y = x[int(a * SR):int(z * SR)]
        speaks = np.flatnonzero([np.sqrt(np.mean(y[q:q + hop] ** 2)) > loud for q in range(0, len(y) - hop, hop)])
        lead, rest = min(speaks[0] * hop, int(0.05 * SR)), int(0.3 * SR)
        lines[text[i:j].strip()] = fade(y[speaks[0] * hop - lead:speaks[-1] * hop + rest], 0.03, 0.26), lead / SR, (speaks[-1] - speaks[0]) * hop / SR
    return lines


def tighten(x, most):
    """Shortens every pause inside a line to `most` seconds."""
    hop, keep = int(0.005 * SR), int(most * SR / 2)
    quiet = np.array([np.sqrt(np.mean(x[q:q + hop] ** 2)) < 0.03 * np.abs(x).max() for q in range(0, len(x) - hop, hop)])
    edges = np.flatnonzero(np.diff(np.concatenate([[0], quiet.astype(int), [0]])))
    for a, z in reversed([(a * hop, z * hop) for a, z in edges.reshape(-1, 2) if a and z < len(quiet)]):
        if z - a > 2 * keep:
            x = np.concatenate([fade(x[:a + keep], 0, 0.01), fade(x[z - keep:], 0.01, 0)])
    return x


def lay(parts, takes, lang, edit):
    length = json.loads((HERE / f'beats{tail(edit)}.json').read_text())['length']
    bus, late = np.zeros((int(length * SR), 2)), 0
    for part in parts:
        spoken = cut(takes, f"{lang}-{part['id']}")
        for line in part['lines']:
            if words(line, lang) not in spoken:
                raise SystemExit(f"{lang}-{part['id']} does not say \"{words(line, lang)}\": ask again")
            y, lead, size = spoken[words(line, lang)]
            if f'pause_{lang}' in line:
                was, y = len(y), tighten(y, line[f'pause_{lang}'])
                size -= (was - len(y)) / SR
            at = start(line, lang)
            place(bus, film_voice(y, part.get('db', 0), part.get('hall', (1.1, -15)), part.get('hiss', -11)), at - lead)
            over = at + size - line['until']
            late += over > 0
            print(f"{at:6.2f} - {at + size:6.2f}{'  TOO LONG by %.2f' % over if over > 0 else '':18}  {line[lang]}")
    save(takes / f'voice-{lang}{tail(edit)}.wav', bus)
    return late


def text(parts, edit):
    def stamp(t):
        ms = round(t * 1000)
        return f'00:{ms // 60000:02}:{ms // 1000 % 60:02},{ms % 1000:03}'
    for lang, title in (('tr', 'Turkish'), ('en', 'English')):
        rows = [line for part in parts for line in part['lines']]
        md = [f'# Voice, {title}', '', f'Written by `voice.py text` from `voice{tail(edit)}.json`; seconds of the film.', '',
              '| Start | End | Text |', '| --- | --- | --- |']
        md += [f"| {start(r, lang):.2f} | {r['until']:.2f} | {r[lang]} |" for r in rows]
        (HERE / f'voice-{lang}{tail(edit)}.md').write_text('\n'.join(md) + '\n')
        srt = [f"{n}\n{stamp(start(r, lang))} --> {stamp(r['until'])}\n{r[lang]}\n" for n, r in enumerate(rows, 1)]
        (HERE / f'voice-{lang}{tail(edit)}.srt').write_text('\n'.join(srt))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('what', choices=('ask', 'lay', 'text'))
    ap.add_argument('--takes', type=Path)
    ap.add_argument('--lang', default='tr')
    ap.add_argument('--edit', default='film')
    ap.add_argument('--only', nargs='*')
    ap.add_argument('--seed', type=int, default=7)
    a = ap.parse_args()
    book = json.loads((HERE / f'voice{tail(a.edit)}.json').read_text())['parts']
    if a.what == 'text':
        text(book, a.edit)
    elif a.what == 'ask':
        a.takes.mkdir(parents=True, exist_ok=True)
        ask(book, a.takes, a.lang, a.only, a.seed)
    else:
        raise SystemExit(f'{n} lines too long' if (n := lay(book, a.takes, a.lang, a.edit)) else 0)
