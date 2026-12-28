"""Steps, bodies, water, animals."""
from cuts import *


def steps():
    near = dict(where='near', pause=.22); W = 'steps of one person, single, taken from a walk'; U = 'steps of one person, single, taken from a run'
    add('step.concrete', E('431902', 6, 90, whine=1, lead=0.025, nr=14, gap=.12, maxlen=.32), W, **near)
    add('step.concrete.run', E('418545', 7, 70, lead=0.025, gap=.08, maxlen=.32), U, **near)
    add('step.asphalt', E('272380', 6, 110, lead=0.025, nr=14, gap=.1, maxlen=.3, min_snr=24), W, **near)
    add('step.asphalt.run', E('316922', 5, 80, lead=0.025, gap=.1, maxlen=.34) + E('316924', 2, 80, lead=0.025, gap=.1, maxlen=.34), U, **near)
    add('step.cobble', E('321543', 7, 100, lead=0.025, nr=14, gap=.11, maxlen=.34, t=(0, 14), min_snr=36), W, **near)
    add('step.cobble.run', E('257700', 7, 70, lead=0.025, nr=6, gap=.1, maxlen=.3), U, **near)
    add('step.rock', E('249922', 7, 150, lead=0.05, nr=12, gap=.12, maxlen=.4), 'fast walk on stones', **near)
    add('step.grass', E('48248', 6, 180, minlen=.12, lead=0.03, nr=14, gap=.15, maxlen=.4, min_snr=28), 'wet grass, walk', **near)
    add('step.grass.run', E('426315', 6, 160, lead=0.03, nr=12, gap=.12, maxlen=.4, min_snr=24, minlen=.12), U, **near)
    add('step.dirt', E('353799', 6, 60, lead=0.05, gap=.12, maxlen=.5), 'dry earth, shoe', **near)
    add('step.dirt.run', E('319225', 7, 90, lead=0.05, nr=10, gap=.12, maxlen=.4, min_snr=30), U, **near)
    add('step.sand', E('321841', 5, 170, minlen=.2, lead=0.09, nr=14, gap=.14, maxlen=.45) + E('321848', 3, 170, lead=0.09, nr=14, gap=.14, maxlen=.45, minlen=.2), 'loose sand and dusty ground', **near)
    add('step.rail', E('398778', 6, 130, lead=0.06, nr=12, gap=.14, maxlen=.5, minlen=.2), 'gravel, walk', **near); OUT['step.rail'] = [dict(t, n=k + 1) for k, t in enumerate(t for t in OUT['step.rail'] if t['x'].shape[1] > .2 * SR)]
    add('step.rail.run', E('401346', 7, 130, lead=0.06, nr=10, gap=.1, maxlen=.42, minlen=.15), 'gravel, run', **near)
    add('step.wood', E('405114', 5, 50, lead=0.025, gap=.12, maxlen=.45), 'sneakers on a wooden floor', **near)
    add('step.wood.run', E('389658', 6, 60, lead=0.025, nr=10, gap=.1, maxlen=.34, min_snr=36), U, **near)
    one = lambda r: E('421134', 1, 60, lead=.025, gap=.2, maxlen=.6, rate=r); two_ = lambda r: E('421147', 1, 60, lead=.025, gap=.3, maxlen=.6, rate=r); add('step.metal', one(1) + two_(1) + one(1.07) + two_(.94) + one(.93) + two_(1.06), 'metal floor, two steps in three pitches each', **near)
    add('step.metal.run', E('219303', 7, 80, lead=0.025, gap=.05, maxlen=.4, drop=9, t=(8, 22)), U, **near)
    add('step.water', E('328168', 8, 180, lead=0.05, nr=12, gap=.14, maxlen=.5, minlen=.15), 'puddles, walk', **near)
    add('step.snow', E('231852', 7, 150, lead=0.09, nr=12, gap=.16, maxlen=.55, minlen=.2), 'snow, walk', **near)
    add('step.snow.run', E('421022', 7, 150, lead=0.09, nr=12, gap=.1, maxlen=.35, min_snr=26), U, **near)
    add('step.tile', E('366111', 5, 80, lead=0.025, nr=12, gap=.12, maxlen=.35), 'indoor floor', loud=-37, **near)
    add('step.tile.run', E('170505', 7, 80, lead=0.025, nr=8, gap=.12, maxlen=.36), 'sneakers on tiles, fast', loud=-36, **near)
    add('step.carpet', E('205749', 6, 45, lead=0.025, nr=8, gap=.12, maxlen=.45, min_snr=55), 'carpet on stairs', loud=-43, **near)


def body():
    cloth = E('208689', 5, 300, whine=1, nr=12, gap=.1, maxlen=.4, minlen=.12); add('body.cloth', cloth, 'a jacket', pause=.4)
    sc = E('418545', 3, 70, gap=.08, maxlen=.32); th = [C('207824', 0, .7, 45, rate=r) for r in (1, 1.12, .92)]
    add('body.jump', [M(.4, (cloth[k], 0, 0), (sc[k], .02, 1)) for k in range(3)], 'mixed: jacket and the push of a shoe', pause=.4)
    add('body.land', [M(.5, (th[k], .004, 0), (sc[k], 0, 0), (sc[(k + 1) % 3], .035, -3), (cloth[k], .02, -9)) for k in range(3)], 'mixed: dull thud, two shoes, jacket', pause=.4)
    add('body.fall', [C(i, 0, 3, 45, a=.001, b=.2) for i in ('346692', '346693', '346694', '346695')], 'a body falls on a floor', pause=.8)
    add('body.punch', E('120569', 6, 70, nr=12, gap=.12, maxlen=.3), 'a hand hits', pause=.18)
    big = [C('406664', 0, 2.4, 60, nr=10, rate=r, b=.4) for r in (.72, .8)] + [C('406665', 0, 2.4, 60, nr=10, rate=.74, b=.4)]; b2 = [C(i, 0, 2, 80, nr=12, rate=.8, b=.4) for i in ('269004', '269007', '269010')]
    add('body.splash', [M(2.0, (big[k], 0, 0), (b2[k], .05, -5), b=.5) for k in range(3)], 'mixed: a head dives into a tub, a bucket; slowed to the size of a man', pause=.8)
    add('body.swim', [C(i, 0, 1.5, 150, nr=8, b=.25, snap=False, a=.03) for i in ('316593', '316589', '316594', '316580', '316596')], 'a paddle in a lake', pause=.5)
    fl = [C(i, 0, 1.5, 40, rate=r, b=.2) for i, r in (('244976', .8), ('244977', .72), ('244979', .85))]; add('body.parachute', [M(1.5, (fl[0], 0, -2), (fl[1], .28, 1), (fl[2], .62, -5), b=.4)], 'mixed: a cloth that beats in the wind', pause=2)


def water():
    add('water.splash', E('50623', 6, 150, nr=12, gap=.3, maxlen=.9, minlen=.15), 'small things fall into water', where='near', pause=.25)
    add('water.drip', E('386440', 4, 350, nr=14, gap=.15, maxlen=.4, tail=.7) + E('386437', 2, 350, nr=14, gap=.15, maxlen=.4, tail=.7), 'drops', pause=.3)
    add('water.quay', [bed('aporee_63530_73112', 148, 13, lo=70, k=.4, press=9)], 'small waves at a concrete quay in Datça', where='middle', is_loop=True, pause=0)
    add('ambience.surf', [bed('aporee_70563_82275', 306, 16, lo=60, k=.25, press=0)], 'waves on an empty beach in Antalya', where='middle', is_loop=True, pause=0, loud=-22)
    add('water.fountain', [bed2('156969', 1, 14, 9, lo=120, k=.8)], 'a fountain', where='near', is_loop=True, pause=0)


def animals():
    g = dict(where='far', pause=1.2); K = 'aporee_58331_66914'
    add('animal.gull', E(K, 5, 420, nr=14, gap=.12, maxlen=.9, t=(21, 28), minlen=.12) + E('i342118', 4, 420, nr=14, gap=.12, maxlen=.9, minlen=.2), 'single calls, Kadıköy and Spain', **g)
    add('animal.gull-laugh', [C(K, 39.8, 44.4, 420, nr=14, b=.4), C('166703', .1, 4.7, 420, nr=12, b=.4), C('i1908374', .4, 4.9, 420, nr=14, b=.3), C('i1126155', 1.0, 5.4, 420, nr=14, b=.3)], 'long calls, the first from Kadıköy', where='far', pause=6)
    def coo(i, n, t=(0, 60), k=2, lo=170, hi=1600):
        x = quiet(band(raw(i, 1, *t), lo, hi, 3), 15); ev = events(x, gap=.22, lo=lo, hi=hi, maxlen=1.4, over=9, drop=16); o = []
        for j in sorted(range(0, len(ev) - k + 1), key=lambda j: -sum(e[3] for e in ev[j:j + k])):
            s, e = ev[j][0] - .03, ev[j + k - 1][1] + .05
            if s > 0 and all(abs(s - q[1][0]['at'] + t[0]) > 2.5 for q in o) and e - s < 4: o.append((fades(x[:, int(s * SR):int(e * SR)], .03, .12), [ref(i, t[0] + s, t[0] + e)]))
            if len(o) == n: break
        return o
    add('animal.pigeon', coo('i40508', 2) + coo('i299294', 2) + coo('i80891', 1), 'street pigeons coo', where='near', pause=3)
    add('animal.dove', coo('i2109858', 4, k=1, lo=300, hi=2500), 'laughing dove (kumru) in Turkey', where='middle', pause=4, loud=-28)
    add('animal.pigeon-wings', [C('207387', 0, 2.2, 250, nr=12, b=.5), C('129355', 0, 1.8, 250, nr=10, b=.4), C('231270', 4.2, 6.2, 250, nr=8, b=.7, a=.03)], 'pigeons fly up; the third is a flock in Istanbul', where='near', pause=1.5)
    add('animal.sparrow', [C('i1749676', a, b, 1500, nr=15, b=.06, snap=False, a=.02) for a, b in ((.05, 1.6), (2.0, 3.4), (4.3, 5.7))] + [C('i677176', a, b, 1300, nr=15, b=.06, snap=False, a=.02) for a, b in ((1.4, 3.1), (5.7, 6.9))], 'house sparrows, three of them from Turkey', where='near', pause=1)
    cr = lambda i, a, b: C(i, a, b, 350, nr=14, b=.12)
    add('animal.crow', E('i1084684', 2, 350, nr=14, gap=.42, maxlen=1.8) + E('i92156', 1, 350, nr=14, gap=.6, maxlen=2) + E('i857439', 1, 350, nr=14, gap=.02, maxlen=1.2) + E('i315291', 2, 350, nr=14, gap=.12, maxlen=1.2), 'hooded crow, two takes from Greece', where='far', pause=2)
    add('animal.cat', E('97892', 2, 250, nr=12, gap=.2, maxlen=1.4) + E('418153', 2, 250, nr=8, gap=.2, maxlen=1.6) + E('414042', 3, 250, nr=12, gap=.12, maxlen=1.1), 'three cats', where='near', pause=2)
    add('animal.cat-purr', [bed('395918', 2, 5, 1.2, lo=22, hi=5000, nr=6, ch=1)], 'purring', where='near', is_loop=True, pause=0)
    d = lambda i, n, **o: E(i, n, 180, nr=10, gap=.42, maxlen=1.7, tail=.25, **o)
    add('animal.dog', d('411664', 2) + d('393828', 2) + d('344955', 1) + d('274471', 2), 'four dogs, near', where='middle', pause=1)
    add('animal.dog-far', [C('166489', 0, 5.2, 200, nr=8, b=.4, snap=False), C('166489', 7.2, 12.4, 200, nr=8, b=.4, snap=False), C('433697', 0, 5.5, 200, nr=10, b=.5, snap=False)], 'street dogs far away, two takes from Anatolia', where='far', pause=8, loud=-27)
    add('animal.crickets', [bed2('i841552', 9, 17.5, 7.5, 1.2, lo=1600, k=.8, nr=6)], 'tree crickets on a summer night in Greece', where='middle', is_loop=True, pause=0)
    add('animal.cicadas', [bed('aporee_37507_42951', 32, 9, 2, lo=1500, k=.8, nr=0)], 'cicadas by day in Çıralı', where='middle', is_loop=True, pause=0)
