"""The city: beds, weather, rails, signals, horns, the call to prayer."""
from cuts import *

A = 'aporee_'


def dense(p, q, g=-2):
    """Two stretches on top of each other, the second with its ears exchanged: more people, and nobody can be followed."""
    a, b = p[0], q[0][::-1]; b = b * 10 ** ((loud100(a) - loud100(b) + g) / 20); return tame(a + b, 5), p[1] + [dict(r, gain=g) for r in q[1]]


def beds():
    b = dict(is_loop=True, pause=0)
    add('ambience.traffic', [bed(A + '58331_66914', 80, 12, lo=45, hi=6000, k=.6, press=8)], 'the city from a hotel window in Kadıköy', where='far', loud=-27, **b)
    add('people.crowd', [dense(bed(A + '58333_66916', 14, 13, lo=110, k=.7, press=6), bed(A + '67564_78214', 146, 13, lo=110, k=.7, press=6))], 'two streets with people in Kadıköy, one on the other', where='middle', **b)
    add('people.market', [dense(bed(A + '67584_78236', 191, 13, lo=110, k=.6, press=7), bed(A + '67584_78236', 108, 13, lo=110, k=.6, press=7), -3)], 'covered market lane at Beyazıt with criers, two stretches one on the other', where='middle', **b)
    base, src = dense(bed(A + '70593_82323', 13, 13, lo=130, k=.8, press=6), bed(A + '70593_82323', 123, 13, lo=130, k=.8, press=6)); cups = [C('394057', 1.6, 2.3, 700, b=.2), C('394057', 3.2, 3.9, 700, b=.2), C('394057', 6.6, 7.6, 700, b=.3), C('406722', 1, 2.2, 500, b=.3), C('406717', .3, 1.2, 500, b=.3), C('322393', 3.9, 5, 500, b=.3), C('366205', .8, 1.6, 700, b=.3)]
    y = base * 10 ** ((-20 - loud100(base)) / 20); used = []
    for (t, s), at, g, p in zip(cups, (1.1, 3.9, 6.6, 8.6, 10.4, 11.6, 5.2), (-5, -8, -7, -6, -9, -10, -9), (.3, .75, .55, .2, .8, .4, .65)):
        z = put([(t * 10 ** ((g - 20 - loud100(t)) / 20), at, 0)], 13)[0]; z = lp(z, 5200); y = y + np.array([z * np.cos(p * np.pi / 2), z * np.sin(p * np.pi / 2)]); used += [dict(r, gain=g, at_in_mix=at) for r in s]
    add('people.cafe', [(y, src + used)], 'mixed: a terrace restaurant in Antalya with tea spoons and cups', where='middle', **b)
    h, h2, saw = C('209801', 1, 15.6, 80, snap=False, a=.5, b=.5), C('209800', 1, 15, 80, snap=False, a=.5, b=.5), C('209742', .3, 10.6, 90, snap=False, a=2, b=2)
    hits = [(C('362433', 0, 4.6, 150, snap=False, b=.3), .8, 1), (C('362433', 10.3, 13, 150, snap=False, b=.3), 7.2, -2)]
    y = put([(h[0], 0, 0), (h2[0], 1.2, -3), (lp(saw[0], 7000) / np.abs(saw[0]).max() * np.abs(h[0]).max(), 2.5, -11)] + [(k[0] * 10 ** ((loud100(h[0]) - loud100(k[0])) / 20), t, g) for k, t, g in hits], 14.4)
    add('people.construction', [(ride(tame(loop(y, 12, 1.4), 9), .5), h[1] + h2[1] + saw[1] + [r for k, _, _ in hits for r in k[1]])], 'mixed: hammering and a saw on a building site', where='far', **b)
    add('ambience.church-bell', [C('341866', 9.2, 15.6, 150, b=2.5), C('341866', 9.2, 15.6, 150, b=2.5, rate=.93)], 'single strokes', where='far', loud=-24, pause=2)
    add('ambience.children', [C('84359', a, a + 2.9, 300, nr=6, a=.4, b=.6, snap=False) for a in (1.5, 8)] + [C('61504', 3.3, 6.2, 300, nr=6, a=.4, b=.6, snap=False)], 'children play far away', where='middle', loud=-26, pause=6)
    add('ambience.football', [C(A + '22882_26577', a, a + 4.8, 150, ch=2, a=.5, b=1.2, snap=False) for a in (163.5, 36)], 'a full stadium in Istanbul', where='far', loud=-23, pause=8)
    add('ambience.cheer', [C('400590', 0, 3.2, 150, a=.05, b=1.2, snap=False), C('400587', .5, 3.7, 150, a=.1, b=1.2, snap=False), C('397435', 1, 4.2, 150, a=.1, b=1.5, snap=False)], 'a small crowd cheers', where='middle', loud=-20, pause=4)
    add('ambience.generator', [bed('406110', 1, 3, .8, lo=50, ch=1, press=0)], 'a generator', where='middle', loud=-27, **b)
    add('ambience.market-cry', [C(A + '37486_42923', a, e, 250, nr=10, a=.03, b=.3, snap=False) for a, e in ((1.0, 3.9), (3.4, 6.6), (14, 17.4), (17.6, 21))], 'a street seller of water melons with a loudspeaker, Bursa', where='middle', loud=-22, pause=5)


def weather():
    b = dict(is_loop=True, pause=0, where='near'); r = bed2('50059', .3, 5.2, 8, 1.2, lo=120, k=.8); d = bed2('243971', 2, 15, 8, 1.2, lo=200, k=.6); add('weather.rain', [(r[0] / r[0].std() + .55 * d[0] / d[0].std(), r[1] + d[1])], 'mixed: steady rain and drops on asphalt', **b)
    add('weather.rain-roof', [bed2('73260', .1, 1.3, 5.6, .9, lo=60, k=.7)], 'rain on the roof of a car', **b)
    add('ambience.awning-rain', [bed2('415236', .2, 1.9, 7, 1.1, lo=80, k=.8)], 'rain on a metal roof', loud=-27, **b)
    add('weather.wind', [bed(A + '51715_59066', 62, 15, 3, lo=70, k=.35, press=0)], 'gusts in a pine wood', **b)
    add('ambience.tower-wind', [bed2('361414', .5, 5, 11, 2, lo=90, k=.5, press=0)], 'wind howls round a building', loud=-27, **b)
    T = A + '46349_52651'; th = lambda a, e, g=0: C(T, a, e, 28, 3500, nr=14, ch=2, a=.15, b=2.5, snap=False)
    def near(i, a, e):
        x, s = C(i, a, e, 28, b=1.5, a=.004); rn = np.random.default_rng(5); w = np.array([rn.standard_normal(int(.09 * SR)) * np.exp(-np.linspace(0, 6, int(.09 * SR))) for _ in (0, 1)]); w /= np.sqrt((w ** 2).sum(1))[:, None]; y = np.array([x[0] + .5 * signal.fftconvolve(x[0], k)[: x.shape[1]] for k in w]); return y, s
    add('weather.thunder', [near('432163', 0, 8.5), near('50053', 1.6, 9), th(1047, 1055), th(1424, 1432)], 'two near ones, two far ones from Çıralı', where='far', pause=6)


def city():
    bell = C('66952', 0, 2.6, 250, b=1.6); add('rail.tram-bell', [M(2.6, (bell, 0, 0), (bell, .3, -1), b=1.2), M(2.8, (bell, 0, 0), (bell, .24, -1), (bell, .62, 0), b=1.2)], 'a struck gong (boxing bell), doubled and tripled as the driver steps on it', where='middle', pause=2)
    add('rail.door-chime', [C('346572', .32, 3, 1500, nr=16, b=.1)], 'door signal of a train (three beeps)', where='near', pause=3)
    add('rail.squeal', [bed('187313', 1.5, 6, 1.5, lo=1300, ch=1, k=.8, press=8)], 'a metro brakes in a bend', where='middle', is_loop=True, pause=0)
    add('vehicle.bus-door', [C('349139', .9, 3.6, 100, nr=8, b=.3), C('349140', .7, 3.4, 100, nr=8, b=.3), C('349137', 7.6, 9.9, 100, nr=8, b=.3)], 'sliding doors moved by compressed air', where='near', pause=2)
    x, s = C('420716', .1, 5.9, 45, 6000, b=.6, a=.01); x, e, c = hold(x, 1.2, 4.2); add('horn.ferry', [(x, s)], 'horn of a ship, close', where='far', pause=1, loud=-12, extra=dict(hold=[1.2, round(e, 5)]))
    add('vehicle.bicycle-bell', E('210270', 2, 700, nr=8, gap=.4, maxlen=1.3) + E('330956', 2, 700, gap=.4, maxlen=1.3) + E('417076', 1, 700, gap=.5, maxlen=1.4), 'three bells', where='middle', pause=1)
    add('vehicle.alarm', [cycle('150981', .55, .66, 4, 250)], 'horn alarm of a car', where='middle', is_loop=True, pause=0); add('vehicle.indicator', [cycle('378104', .3, .7425, 1, 500, nr=12, slack=.02)], 'indicator inside a car', where='near', is_loop=True, pause=0)
    add('vehicle.reverse-beep', [cycle('197166', .02, .63, 2, 500, slack=.03)], 'beeper of a lorry', where='middle', is_loop=True, pause=0)


def tv():
    x = raw('GerisiHikayeBolum4', 1, 150, 24); y = scramble(quiet(band(x, 180), 8)); y = loop(ride(y[:, :int(16 * SR)], .8), 13, 1); y = round_(y, lambda v: band(v, 240, 1000, 4)); rn = np.random.default_rng(3); n = int(.35 * SR); w = rn.standard_normal(n) * np.exp(-np.linspace(0, 7, n)); w /= np.sqrt((w ** 2).sum()); L = y.shape[1]; y = y + .9 * np.fft.irfft(np.fft.rfft(y, axis=1) * np.fft.rfft(w, L), L, axis=1)
    add('home.tv', [(y, [ref('GerisiHikayeBolum4', 150, 174)])], 'Turkish talk from the next room, its syllables in another order: voice and rhythm of speech without a word', where='near', is_loop=True, pause=0)


def horns():
    x, s = C('403981', .55, 3.1, 60, b=.25, a=.004); x, e, _ = hold(x, .6, 1.7); add('horn.bus', [(x, s)], 'horn of a bus', where='middle', pause=.5, loud=-15, extra=dict(hold=[.6, round(e, 5)]))
    d = '411526'; add('vehicle.door-open', [C(d, a, e, 60, b=.15) for a, e in ((.08, .85), (2.88, 3.95), (5.6, 6.65))], 'door of a car opens', where='near', pause=.6); add('vehicle.door-heavy', [C('361823', 1.8, 2.3, 45, b=.2, rate=.9), C('50698', 0, 1.2, 45, b=.3, rate=.9)], 'door of a lorry and of a car, a little lower', where='near', pause=.6)


def adhan():
    x = raw('aporee_58326_66903', 1, 0, 108); y = quiet(dewhine(band(x, 220, 5500, 3)), 10, q=8); n = int(101.5 * SR); add('ambience.adhan', [(fades(y[:, int(2.2 * SR):n], .8, 3), [ref('aporee_58326_66903', 2.2, 101.5)])], 'the whole evening call from one mosque, recorded from the marina of Kalkan', where='far', loud=-20, pause=600)
