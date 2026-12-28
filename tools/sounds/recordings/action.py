"""Crashes, blows, weapons, kitchen and flat."""
from cuts import *


def wide_tail(t, seed=5, s=.09, g=.5):
    x, src = t; rn = np.random.default_rng(seed); n = int(s * SR); w = np.array([rn.standard_normal(n) * np.exp(-np.linspace(0, 6, n)) for _ in (0, 1)]); w /= np.sqrt((w ** 2).sum(1))[:, None]; return np.array([x[0] + g * signal.fftconvolve(x[0], k)[: x.shape[1]] for k in w]), src


def crash():
    o = dict(where='middle', pause=.15); th = E('340533', 5, 55, gap=.15, maxlen=.7, rate=.8, tail=.6); cr = [C(i, 0, 1, 200, b=.3) for i in ('403646', '403644', '403643')]; gl = [C('336425', a, a + .8, 700, b=.4, snap=False) for a in (.9, 1.7, 2.4)]
    add('crash.light', [M(.75, (th[k], 0, 0), (cr[k % 3], .003, -6), (gl[k % 3], .05, -13), b=.3) for k in range(5)], 'mixed: sheet metal, cracking plastic, a few splinters', **o)
    ma = [C('346299', 3.5, 5.7, 40, b=.6), C('426021', 1.15, 3.2, 40, b=.6), C('20791', 1.55, 3.4, 40, b=.6), C('346300', 3.4, 5.6, 40, b=.6)]; g2 = [C('244238', .7, 2.2, 500, b=.6), C('336425', 0, 1.6, 500, b=.6), C('404923', .8, 2.2, 500, nr=8, b=.5), C('321139', 0, 1.6, 500, b=.6)]; mt = [C('414848', 0, 1.2, 50, b=.4), C('164561', .2, 1.2, 50, rate=.7, b=.4), C('52063', 0, 1.4, 50, b=.5), C('164562', .2, 1.2, 50, rate=.7, b=.4)]
    add('crash.medium', [M(1.7, (ma[k], 0, 0), (mt[k], 0, -3), (g2[k], .02, -8), b=.5) for k in range(4)], 'mixed: staged car crash, metal, glass', where='middle', pause=.3)
    hv = [C('177959', .1, 3.4, 35, b=1), C('420356', 0, 2.6, 35, b=.7), C('136629', .8, 3.9, 35, b=1), C('321143', 0, 3, 35, b=.8)]; bo = [C('244394', 0, 2, 25, 260, b=.8), C('265623', .4, 2.6, 25, 260, b=.8)]; de = [C('132929', a, a + 2.2, 500, a=.3, b=.8, snap=False) for a in (3.2, 4.4, 5.3)]
    add('crash.heavy', [M(3.0, (hv[k], 0, 0), (bo[k % 2], 0, -2), (mt[(k + 2) % 4], .01, -5), (de[k % 3], .55, -11), b=.9) for k in range(4)], 'mixed: metal and glass, a deep blow, falling pieces', where='middle', pause=.5)
    add('crash.glass', [C('321139', 0, 2, 250, b=.6), C('276938', 1.8, 3.6, 250, b=.5), C('244238', .7, 2.6, 250, b=.7), C('336425', 0, 2.2, 250, b=.7), C('273647', .2, 2, 250, nr=8, b=.6)], 'breaking panes, mirrors and bottles', where='middle', pause=.2)
    add('crash.scrape', [bed('170962', .35, 3.2, 1.0, lo=140, ch=1, k=.8, press=6, w=.4)], 'metal dragged over concrete', where='middle', is_loop=True, pause=0)


def impact():
    o = dict(where='middle', pause=.05); gr = E('249922', 6, 400, nr=12, gap=.12, maxlen=.25, lead=.03); st = E('369981', 3, 80, nr=8, gap=.3, maxlen=.5) + E('145125', 2, 150, gap=.1, maxlen=.35) + E('145124', 1, 150, gap=.1, maxlen=.35)
    add('impact.stone', [M(.45, (t, 0, 0), (gr[k % len(gr)], .006, -7), b=.2) for k, t in enumerate(st)], 'mixed: a stone or tile that strikes, grit', **o)
    add('impact.metal', E('340496', 3, 90, nr=10, gap=.12, maxlen=.6, tail=.7) + E('340490', 2, 90, nr=10, gap=.12, maxlen=.6, tail=.7) + [C('164561', .2, 1.1, 90, b=.5), C('164562', .2, 1.1, 90, b=.5)], 'blows on metal barrels and jars', **o)
    add('impact.wood', E('79391', 3, 70, nr=10, gap=.15, maxlen=.4) + E('395282', 3, 60, gap=.1, maxlen=.35), 'blows on wood', **o)
    di = E('319225', 4, 100, nr=10, gap=.12, maxlen=.3, min_snr=30, lead=.03); add('impact.dirt', [M(.4, (C('412125', 0, .7, 50, rate=r, b=.25), 0, 0), (di[k], .004, -5), b=.2) for k, r in enumerate((1, 1.14, .9, 1.25))], 'mixed: a dull fall on grass, crumbs of earth', **o)
    bt = E('422240', 6, 300, gap=.2, maxlen=.9, tail=.6); sh = [C('336425', a, a + .7, 900, b=.45, snap=False) for a in (.75, 1.4, 2.1, 2.7)]; add('impact.glass', [M(.8, (t, 0, 0), (sh[k % 4], .06, -10), b=.4) for k, t in enumerate(bt)], 'mixed: bottles smashed with a hammer, falling splinters', **o)
    add('impact.water', [C(i, 0, 1.2, 250, nr=12, rate=r, b=.35, lead=.05) for i, r in (('269007', 1.15), ('269008', 1.1), ('269009', 1.15), ('269010', 1.2), ('269004', 1.2))], 'splashes from a bucket', **o)
    add('impact.body', E('101733', 6, 70, nr=12, gap=.03, maxlen=.17, lead=.02), 'a cleaver on meat', **o)


def dry(t, keep, tau, pump=None):
    """The street of the game makes its own echo: the tail of the recorded one goes down quickly, the pump of the shotgun stays."""
    x, src = t; n = np.arange(x.shape[1]) / SR; g = np.where(n < keep, 1, np.exp(-(n - keep) / tau))
    if pump: g = np.maximum(g, np.clip((n - pump + .04) / .03, 0, 1))
    return fades(x * g, 0, .03), src


def weapon():
    o = dict(where='far'); s = lambda i, L, r=1, lo=40, b=.5: C(i, 0, L, lo, b=b, rate=r, a=.0005)
    add('weapon.pistol', [dry(s(i, .75), .05, .13) for i in ('392229', '391328', '371440', '369818')], 'pistol shots', pause=.12, **o)
    add('weapon.smg', [dry(s(i, .45, r, 90, .2), .035, .075) for i, r in (('371440', 1.1), ('391328', 1.12), ('392226', 1.15), ('392229', 1.1), ('386845', 1.12))], 'single shots, shortened and a little higher', pause=.06, **o)
    add('weapon.rifle', [dry(s(i, 1.1), .06, .2) for i in ('391180', '392226', '386845', '378563', '388273')], 'rifle shots', pause=.09, **o)
    bo = C('431825', .55, 1.9, 40, b=.7); add('weapon.shotgun', [dry(M(e - a, (C('233044', a, e, 40, b=.12, a=.0005), 0, 0), (bo, 0, -7), b=.12), .07, .2, q) for a, e, q in ((0, 1.72, 1.12), (2.0, 3.72, 1.14), (3.95, 5.05, .52), (5.35, 6.6, .58))], 'mixed: shot with the pump, a second shot outdoors', pause=.5, **o)
    th = C('244394', 0, 1.2, 40, 900, b=.6); hs = C('404436', 5.9, 7.9, 400, nr=10, b=1, a=.03, snap=False); wh = C('60013', 0, 1.2, 150, rate=.6, b=.4, snap=False); add('weapon.launcher', [M(1.7, (th, 0, 0), (C('140727', 1.65, 3, 60, b=.5), 0, -4), (hs, .04, -5), (wh, .02, -8), b=.7)], 'mixed: thump, a small mortar, the hiss of a rocket', pause=1, **o)
    add('weapon.explosion', [wide_tail(M(4.6, (C('132929', 0, 5, 25, b=1.5), 0, 0), (C('244394', 0, 3, 25, b=1), 0, -3), b=1.6), 1), wide_tail(M(4.6, (C('367622', 0, 4.8, 25, b=1.5), 0, 0), (C('265623', .4, 4.5, 25, 1200, b=1.5), 0, -2), (C('336425', 0, 2.4, 600, b=.8), .25, -16), b=1.4), 2), wide_tail(M(4.6, (C('108641', 0, 4, 25, b=1), 0, 0), (C('392997', 0, 2.2, 30, b=1), 0, -4), (C('132929', 3.2, 7.2, 400, a=.4, b=1, snap=False), .5, -13), b=1.2), 3)], 'mixed: blast, deep blow, falling rubble', pause=.6, **o)
    add('weapon.thrown', [t for i in ('402262', '402236', '402189') for t in E(i, 1, 150, gap=.03, maxlen=.3, minlen=.06)], 'a stick cuts the air', where='near', pause=.4)
    add('weapon.melee', [C(i, 0, 1, 150, b=.12, snap=False) for i in ('60013', '60007', '60006', '60030')], 'a bamboo stick cuts the air', where='near', pause=.3)
    p = lambda a, e, r=1: C('198952', a, e, 180, b=.12, rate=r); sl = lambda r: C('149177', 1.0, 1.5, 250, b=.06, rate=r, snap=False); pu = C('233044', 4.45, 5.0, 200, b=.1, rate=1.12)
    add('weapon.reload', [M(1.4, (p(1.36, 1.74), 0, -4), (p(2.52, 3.04), .4, 0), (sl(1), .85, 0), b=.1), M(1.4, (p(3.45, 3.94), 0, -3), (p(1.36, 1.74, 1.1), .45, -1), (pu, .82, -1), b=.1), M(1.45, (p(2.52, 3.04, .92), 0, -3), (p(3.45, 3.94, 1.08), .46, 0), (sl(.95), .9, 0), b=.1)], 'mixed: magazine out, magazine in, slide', where='near', pause=.8)
    add('weapon.empty', [C('159704', 2.9, 3.4, 500, nr=12, b=.06), C('94122', 0, .5, 300, b=.06, lead=.02), C('198952', 18.15, 18.36, 400, b=.06, lead=.02)], 'clicks of a trigger and a bolt', where='near', pause=.2)
    add('weapon.whizz', E('394004', 6, 200, gap=.04, maxlen=.4), 'arrows fly past', where='near', pause=.08)


def home():
    n = dict(where='near'); lo = dict(where='near', is_loop=True, pause=0)
    add('home.fry', [bed('194806', .5, 7, 1.5, lo=180, ch=1, k=.7, press=9)], 'frying in oil', **lo); add('home.boil', [bed('370217', 2, 7, 1.5, lo=70, ch=1, k=.7)], 'boiling water in a pot', **lo)
    add('home.tap', [bed('406066', 2, 6, 1.2, lo=120, ch=1, k=.8)], 'kitchen tap', **lo); add('home.shower', [bed2('365657', .2, 3.4, 5, 1.1, lo=120, k=.8)], 'shower', **lo); add('home.fridge', [bed('200979', 3, 6, 1.5, lo=40, ch=1, k=.9)], 'refrigerator', **lo)
    add('home.oven-ping', [C('135873', .75, 3.4, 600, nr=8, b=1.2)], 'bell of an old kitchen timer', pause=2, **n)
    add('home.garbage-bag', E('278122', 3, 200, nr=12, gap=.5, maxlen=1.5, minlen=.3) + E('278121', 2, 200, nr=12, gap=.5, maxlen=1.5, minlen=.3), 'crumpled plastic bag', pause=.8, **n)
    li = E('254982', 6, 90, nr=10, gap=.12, maxlen=.5, minlen=.12); add('home.bin', [M(.9, (li[k], 0, 0), (li[(k + 1) % len(li)], .17 + .02 * k, -6), (li[(k + 2) % len(li)], .3 + .02 * k, -12), b=.4) for k in range(3)], 'mixed: lid of a metal bin falls and wobbles', pause=.6, **n)
    add('home.door-open', [C('266151', 0, 1.9, 70, b=.1, snap=False), C('365478', 0, 1.6, 80, nr=10, b=.3), C('368094', .3, 2.4, 90, nr=12, b=.3, snap=False)], 'wooden doors open, the third creaks', pause=.8, **n)
    add('home.door-close', [C('266151', 7.45, 9.1, 60, b=.1), C('426734', 0, 1.7, 60, b=.4), C('96471', 0, 1.4, 60, b=.4), C('395920', .5, 2.2, 70, nr=8, b=.4)], 'wooden doors close', pause=.8, **n)
    add('home.switch', E('206007', 4, 300, gap=.09, maxlen=.16) + E('249931', 2, 400, nr=14, gap=.05, maxlen=.12), 'light switches', pause=.2, **n)
    add('home.pour', [C('420867', 0, 3.3, 150, b=.3, snap=False, a=.03), C('382911', .1, 3, 200, nr=8, b=.3, snap=False, a=.03), C('423493', .2, 3, 250, nr=8, b=.5, snap=False, a=.05)], 'water poured into a glass and a cup', pause=2, **n)
    add('home.tea-spoon', [C('394057', a, e, 500, nr=8, b=.35) for a, e in ((1.5, 3.4), (3.45, 5.5), (6.55, 7.9))] + [C('366205', .7, 2.8, 500, nr=10, b=.4)], 'a spoon stirs in a glass', pause=2, **n)
    add('home.eat', E('400925', 3, 150, nr=12, gap=.22, maxlen=1.1, minlen=.25) + E('400926', 2, 150, nr=12, gap=.22, maxlen=1.1, minlen=.25), 'bites and chewing', pause=.8, **n)
    add('home.drink', E('418853', 4, 100, gap=.7, maxlen=1.5, minlen=.4) + [C('320139', .1, 1.5, 150, nr=8, b=.3, snap=False, a=.03)], 'gulps and a sip', pause=.8, **n)
