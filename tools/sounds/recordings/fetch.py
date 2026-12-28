"""Downloads the originals named in `origins.json` into <work>/src, one after the other with a pause: python fetch.py <work>. Can be repeated."""
import json
import os
import sys
import time
from pathlib import Path

import requests

folder = Path(sys.argv[1]) / 'src'; folder.mkdir(parents=True, exist_ok=True)
session = requests.Session(); session.headers['User-Agent'] = 'game-sound-lookup/1.0'
for name, origin in json.loads((Path(__file__).parent / 'origins.json').read_text()).items():
    url, target = origin['fetch']['url'], folder / f"{name}.{origin['fetch']['type']}"
    if target.exists(): continue
    # Of one talk of 70 minutes a few minutes are enough.
    part = {'Range': f"bytes={origin['fetch']['bytes']}"} if 'bytes' in origin['fetch'] else {}
    for _ in range(4):
        answer = session.get(url, headers=part, timeout=120)
        if answer.status_code != 429: break
        time.sleep(min(600, int(answer.headers.get('Retry-After', 60))))
    if not answer.ok: print(answer.status_code, name, url); continue
    target.write_bytes(answer.content); time.sleep(1)
print(len(os.listdir(folder)), 'files')
