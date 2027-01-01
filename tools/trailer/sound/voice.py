"""The voice of the trailer: asks a speech service for it and lays every line on its second of the film.

    python3 tools/trailer/sound/voice.py ask --takes <folder> [--lang tr] [--only storm] [--seed 7]
    python3 tools/trailer/sound/voice.py lay --takes <folder> [--lang tr]      writes voice-<lang>.wav for mix.py
    python3 tools/trailer/sound/voice.py text                                  writes voice-<lang>.md and .srt

`voice.json` holds the text. The key stands in ELEVENLABS_API_KEY; where a proxy puts it in, leave that empty.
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
BOOK = json.loads((HERE / 'voice.json').read_text())
BEATS = json.loads((HERE / 'beats.json').read_text())


def words(line, lang):
    """What is sent to the speaker: the text, or `say_<lang>` with the sounds of a name in IPA."""
    return line.get(f'say_{lang}', line[lang])


def start(line, lang):
    return line.get(f'at_{lang}', line['at'])


def ask(takes, lang, only, seed):
    """One request per part: the lines hear each other, and the service gives the time of every letter."""
    who = BOOK['speakers'][lang]
    for part in BOOK['parts']:
        if only and part['id'] not in only:
            continue
        text = part['say'] + '\n' + '\n\n'.join(words(line, lang) for line in part['lines'])
        body = {'text': text, 'model_id': BOOK['model'], 'language_code': lang, 'seed': seed,
                'voice_settings': {'stability': who['stability'], 'similarity_boost': who['similarity']}}
        head = {'Content-Type': 'application/json'}
        if os.environ.get('ELEVENLABS_API_KEY'):
            head['xi-api-key'] = os.environ['ELEVENLABS_API_KEY']
        url = f"{BOOK['service']}/v1/text-to-speech/{who['id']}/with-timestamps?output_format=mp3_44100_128"
        with urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode(), head), timeout=120) as r:
            answer, cost = json.load(r), r.headers.get('character-cost')
        name = takes / f"{lang}-{part['id']}"
        name.with_suffix('.mp3').write_bytes(base64.b64decode(answer['audio_base64']))
        name.with_suffix('.json').write_text(json.dumps({'text': text, 'alignment': answer['alignment']}, ensure_ascii=False))
        print(f"{name.name}: {len(text)} characters, cost {cost}")


def cut(takes, lang, part):
    """The lines of a take, without the silence around them: borders by letters, edges by loudness."""
    name = takes / f"{lang}-{part['id']}"
    told = json.loads(name.with_suffix('.json').read_text())
    a = told['alignment']
    text, start, end = ''.join(a['characters']), a['character_start_times_seconds'], a['character_end_times_seconds']
    x = load(name.with_suffix('.mp3'), channels=1)[:, 0]
    at, spans = re.match(r'\s*(\[[^\]]*\]\s*)?', text).end(), []
    for piece in re.split(r'(\n\n+)', text[at:]):
        if piece.strip():
            spans.append((at, at + len(piece)))
        at += len(piece)
    if [text[i:j].strip() for i, j in spans] != [words(line, lang) for line in part['lines']]:
        raise SystemExit(f'{name.name} says another text than voice.json: ask again')
    edge = [0.0] + [(end[i - 1] + start[j]) / 2 for (_, i), (j, _) in zip(spans, spans[1:])] + [len(x) / SR]
    hop, loud = int(0.005 * SR), 0.012 * np.abs(x).max()
    for a, z in zip(edge, edge[1:]):
        y = x[int(a * SR):int(z * SR)]
        speaks = np.flatnonzero([np.sqrt(np.mean(y[q:q + hop] ** 2)) > loud for q in range(0, len(y) - hop, hop)])
        lead, rest = min(speaks[0] * hop, int(0.05 * SR)), int(0.3 * SR)
        yield fade(y[speaks[0] * hop - lead:speaks[-1] * hop + rest], 0.03, 0.26), lead / SR, (speaks[-1] - speaks[0]) * hop / SR


def lay(takes, lang):
    bus, late = np.zeros((int(BEATS['length'] * SR), 2)), 0
    for part in BOOK['parts']:
        for line, (y, lead, size) in zip(part['lines'], cut(takes, lang, part)):
            place(bus, film_voice(y, part.get('db', 0), part.get('hall', (1.1, -15))), start(line, lang) - lead)
            at = start(line, lang)
            over = at + size - line['until']
            late += over > 0
            print(f"{at:6.2f} - {at + size:6.2f}{'  TOO LONG by %.2f' % over if over > 0 else '':18}  {line[lang]}")
    save(takes / f'voice-{lang}.wav', bus)
    return late


def text():
    def stamp(t):
        ms = round(t * 1000)
        return f'00:{ms // 60000:02}:{ms // 1000 % 60:02},{ms % 1000:03}'
    for lang, title in (('tr', 'Turkish'), ('en', 'English')):
        rows = [line for part in BOOK['parts'] for line in part['lines']]
        md = [f'# Voice, {title}', '', 'Written by `voice.py text` from `voice.json`; seconds of the film.', '',
              '| Start | End | Text |', '| --- | --- | --- |']
        md += [f"| {start(r, lang):.2f} | {r['until']:.2f} | {r[lang]} |" for r in rows]
        (HERE / f'voice-{lang}.md').write_text('\n'.join(md) + '\n')
        srt = [f"{n}\n{stamp(start(r, lang))} --> {stamp(r['until'])}\n{r[lang]}\n" for n, r in enumerate(rows, 1)]
        (HERE / f'voice-{lang}.srt').write_text('\n'.join(srt))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('what', choices=('ask', 'lay', 'text'))
    ap.add_argument('--takes', type=Path)
    ap.add_argument('--lang', default='tr')
    ap.add_argument('--only', nargs='*')
    ap.add_argument('--seed', type=int, default=7)
    a = ap.parse_args()
    if a.what == 'text':
        text()
    elif a.what == 'ask':
        a.takes.mkdir(parents=True, exist_ok=True)
        ask(a.takes, a.lang, a.only, a.seed)
    else:
        raise SystemExit(f'{n} lines too long' if (n := lay(a.takes, a.lang)) else 0)
