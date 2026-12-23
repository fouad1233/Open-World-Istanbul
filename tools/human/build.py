"""python build.py [--only a,b] [--model a,b] [--pack]

Builds every part (cached one by one in OWI_HUMAN_CACHE) and packs them into public/characters.
--only: finish these parts again; --model: model them again as well; --pack: only pack what is cached; --list: names.
"""
from __future__ import annotations

import argparse
import time

import pack
import parts


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument('--only', default='')
    a.add_argument('--model', default='')
    a.add_argument('--pack', action='store_true')
    a.add_argument('--no-pack', action='store_true')
    a.add_argument('--list', action='store_true')
    o = a.parse_args()
    if o.list:
        print(' '.join(['skin', *[s.name for s in parts.SPECS]]))
        return
    model, only = set(filter(None, o.model.split(','))), set(filter(None, o.only.split(',')))
    only |= model
    done = {}
    for s in parts.SPECS:
        t = time.time()
        if s.name in model:
            parts.piece(s, True)
        if only and s.name not in only and o.no_pack:
            continue
        done[s.name] = parts.cached('part', s.name, lambda: parts.finish(s), s.name in only)
        if s.name in only or time.time() - t > 1:
            p = done[s.name][0]
            print(s.name, [len(l) for l in p.levels], len(p.source), 'vertices', round(time.time() - t, 1), 's', flush=True)
    if o.no_pack and only and 'skin' not in only:
        return
    skins = parts.cached('part', 'skin', parts.skins, 'skin' in only)
    if not o.no_pack:
        pack.write(done, skins)


if __name__ == '__main__':
    main()
