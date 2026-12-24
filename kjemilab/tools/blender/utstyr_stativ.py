"""Stativ, klemmer, ring, trefot og reagensrørstativ. Mål i mm."""
import math
import numpy as np
from utstyr_felles import *

STANG_R = 6.0


def vinge(b=26, h=13, t=4.2):
    """Vingeskrue (støpt), akse +y, sete i y = 0."""
    o = rundet([(-b / 2, h, 4.5, 4), (-b / 2 + 1, h * 0.25, 5, 3), (-5, 0, 3), (5, 0, 3), (b / 2 - 1, h * 0.25, 5, 3), (b / 2, h, 4.5, 4), (b * 0.27, h * 1.12, 5, 3), (4.4, h * 0.62, 5, 3), (-4.4, h * 0.62, 5, 3), (-b * 0.27, h * 1.12, 5, 3)][::-1], True)
    g = prisme(o, t, 0.9, 2, y=-t / 2, fri=True, bunn=True, ao_bunn=1).roter('x', -90)
    g.v[:, 1] = np.maximum(g.v[:, 1], -2)
    nav = dreie([(0, -1), (5.4, -1), (5.4, h * 0.55, 1), (4.6, h * 0.62, 0.6), (0, h * 0.62)], 18)
    return g, nav


def gjenge(r, l, stig=1.0, n=14):
    """Gjenget stang langs +y (konsentriske riller er nok på denne skalaen)."""
    P = [(0, 0)]; y = 0.0
    while y < l - stig:
        P += [(r * 0.84, y), (r, y + stig * 0.5)]; y += stig
    P += [(r * 0.84, y), (r * 0.7, l), (0, l)]
    return dreie(P, n)


def mutter(sw, h, b=0.5):
    r = sw / math.sqrt(3)
    return prisme(sirkel(r, 6), h, b, 1)


def stativ():
    m = Modell('stativ'); zs = -45
    # støpt fotplate med lett fall mot kantene, sokkel rundt stangen
    def ring(d, y):
        Q = rekt(210 - 2 * d, 135 - 2 * d, max(16 - d * 0.6, 3), 6); return np.stack([Q[:, 0], np.full(len(Q), y), Q[:, 1]], 1)
    g = loft([ring(1.5, 4), ring(0, 5.5), ring(0.4, 12.0), ring(1.4, 13.8), ring(3.4, 14.8), ring(7, 15.1), ring(26, 15.8)], True, True, 'boks', ao_bunn=0.1)
    m.legg(g, 'lakk_graa')
    m.legg(dreie([(21, 14.8), (19.5, 16.8, 3), (14.5, 22.5, 3), (13.2, 25.5, 1.2), (11, 25.5)], 32).flytt(0, 0, zs), 'lakk_graa')
    m.legg(mutter(17, 6.5).roter('y', 12).flytt(0, 25.4, zs), 'staal')
    m.legg(dreie([(6.3, 31.5), (6.3, 32.4), (6.0, 32.6)], 24).flytt(0, 0, zs), 'spor')
    m.legg(dreie([(STANG_R, 25), (STANG_R, 565, 0), (STANG_R - 1.1, 566.2, 0), (0, 566.2)], 24, uv='param').flytt(0, 0, zs), 'staal_borstet')
    for x in (-88, 88):
        for z in (-51, 51):
            m.legg(dreie([(0, 0), (8.5, 0), (9, 1.2, 0.8), (8, 5)], 20).flytt(x, 0, z), 'gummi')
    m.anker('stang_bunn', 0, 32, zs); m.anker('stang_topp', 0, 566, zs)
    return m


def muffe(m, node='kropp', mat='aluminium', vinkel=0, skrue_retn=(0, 0, -1)):
    """Muffe rundt stangen i origo (y 0..34), med vingeskrue bakover. Gir en C-formet kropp med V-spor."""
    # tverrsnitt i xz: C-krok som er åpen mot +x
    o = rundet([(15, -15, 3), (15, -8.5, 1.5), (3.5, -6.6, 1.5), (-6.2, -1.5, 2), (-6.2, 1.5, 2), (3.5, 6.6, 1.5), (15, 8.5, 1.5), (15, 17, 3), (-10, 17, 6), (-15, 9, 5), (-15, -9, 5), (-10, -15, 6)][::-1], True)
    s = np.sum(o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1])
    if s < 0:
        o = o[::-1]
    g = prisme(o, 30, 1.2, 2, y=0, fri=True, bunn=True, ao_bunn=1)
    m.legg(g.roter('y', vinkel), mat, node)
    # skrue mot stangen
    d = A(*skrue_retn)
    m.legg(gjenge(3, 14).rett(d).flytt(*(d * 6.2 + A(0, 15, 0))), 'staal', node)
    m.legg(dreie([(5.8, 14.6), (5.8, 16.6, 0.8), (4, 17)], 18).rett(d).flytt(0, 15, 0), mat, node)
    v, n = vinge()
    for k in (v, n):
        m.legg(k.roter('y', 25).flytt(0, 19, 0).rett(d).flytt(0, 15, 0), 'staal' if mat == 'aluminium' else mat, node)


def fjaer(r, l, vind, t=0.55, n=7):
    a = np.linspace(0, vind * TAU, int(vind * 14)); P = np.stack([r * np.cos(a), l * a / a[-1], r * np.sin(a)], 1)
    return ror(P, t, n)


def byretteklemme():
    """Dobbel byretteklemme: to fjærbelastede kjefter med gummiruller, holder byrette Ø13 på hver side av stangen."""
    m = Modell('byretteklemme', benk=False); X, Z, Y = 62.0, 38.5, 17.0
    muffe(m)
    # bro fra muffa fram til tverrskinnen
    m.legg(boks(26, 22, 16, 3, 1.2, 2, y=6, z=21), 'aluminium')
    o = rundet([(-X - 15, 21, 5, 3), (-X + 10, 21, 8, 3), (-24, 24, 10, 3), (24, 24, 10, 3), (X - 10, 21, 8, 3), (X + 15, 21, 5, 3), (X + 15, 28.5, 3, 2), (X - 12, 29, 6, 2), (30, 32, 8, 3), (-30, 32, 8, 3), (-X + 12, 29, 6, 2), (-X - 15, 28.5, 3, 2)], True)
    if np.sum(o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]) < 0:
        o = o[::-1]
    m.legg(prisme(o, 14, 1.0, 2, y=10, fri=True, ao_bunn=1), 'aluminium')
    for z0, y0 in ((32.2, 13.2), (32.2, 20.8)):
        for x in (-7, 7):
            m.skru((x, y0, 31.6), (0, 0, 1), 2.4, 1.6)
    def rulle(x, z, node='kropp'):
        m.legg(dreie([(0, -12), (2.2, -12), (3.5, -10.5, 1), (3.5, 10.5, 1), (2.2, 12), (0, 12)], 16).flytt(x, Y, z), 'gummi', node)
        m.legg(dreie([(1.4, -13.4), (1.4, 13.4, 0.4), (0, 13.4)], 10).flytt(x, Y, z), 'staal', node)
    for s, n in ((1, 'h'), (-1, 'v')):
        for dx in (-7, 7):
            rulle(s * X + dx, Z - 7.2)
            for yy in (-13.5, 11.5):
                m.legg(boks(8, 2, 13, 2.5, 0.4, y=Y + yy, x=s * X + dx, z=Z - 10), 'aluminium')
        # bevegelig arm med vippe
        px, pz = s * (X - 27), 38.0
        nd = m.node(f'arm_{n}', (px, Y, pz), (0, 1, 0))
        P = [(px - s * 17, pz + 13.5), (px - s * 7, pz + 6), (px, pz + 1.5), (px + s * 11, pz + 6), (px + s * 19, pz + 14.2), (s * X + s * 7, pz + 15.0)]
        B = spline([(x, 0, z) for x, z in P], 7); T, N, Bn = rammer(B)
        R = []
        br = np.interp(np.linspace(0, 1, len(B)), [0, 0.2, 0.4, 0.75, 1], [9, 10, 11, 9, 8])
        ov = rundet([(-1, -1, 0.35, 2), (1, -1, 0.35, 2), (1, 1, 0.35, 2), (-1, 1, 0.35, 2)], True)
        for i in range(len(B)):
            d = np.cross(T[i], A(0, 1, 0)); R.append(B[i] + ov[:, :1] * A(0, 1, 0) * br[i] + ov[:, 1:] * d * 1.5 + A(0, Y, 0))
        g = loft(R, True, True, 'boks')
        if np.cross(R[0][1] - R[0][0], R[1][0] - R[0][0]) @ (R[0][0] - B[0] - A(0, Y, 0)) > 0:
            g.snu()
        m.legg(g, 'aluminium', nd)
        rulle(s * X, Z + 10.1, nd)
        for yy in (-13.2, 11.4):
            m.legg(boks(9, 1.8, 9, 3, 0.4, y=Y + yy, x=s * X, z=Z + 11.4), 'aluminium', nd)
        m.legg(fjaer(4.2, 15, 7).flytt(px, Y - 7.5, pz - 2.5), 'staal')
        m.legg(dreie([(0, -14), (2.6, -14), (2.6, -12.6), (2, -12.4), (2, 12.4), (3.4, 12.4), (3.4, 14, 0.8), (0, 14)], 14).flytt(px, Y, pz - 2.5), 'staal')
        for yy in (-12.4, 10.4):
            m.legg(boks(11, 2, 14, 4, 0.4, y=Y + yy, x=px, z=pz - 5), 'aluminium')
    m.anker('stang', 0, 0, 0); m.anker('holder', X, Y, Z); m.anker('holder2', -X, Y, Z)
    return m


def klemme():
    """Stativklemme: muffe + klemmestang + to korkfôrede fingre med vingeskrue. Kjeften peker mot +z, 104 mm foran stanga: Et begerglass på 250 mL under den står da med hele bunnen på fotplata."""
    m = Modell('klemme', benk=False); Y = 15.0; L = 104.0
    muffe(m)
    # fremre muffehalvdel som holder klemmestangen
    m.legg(boks(28, 26, 20, 4, 1.4, 2, y=2, z=21, ), 'aluminium')
    m.legg(ror([(0, Y, 10), (0, Y, L - 62)], 5.0, 20), 'staal_borstet')
    v, n = vinge()
    for k in (v, n):
        m.legg(k.roter('y', 70).flytt(0, 14, 0).rett((-1, 0, 0)).flytt(-4, 15, 22), 'staal')
    m.legg(gjenge(3, 14).rett((-1, 0, 0)).flytt(-6, 15, 22), 'staal')
    # hode
    m.legg(boks(26, 20, 26, 6, 1.6, 2, y=Y - 10, z=L - 54), 'aluminium')
    m.legg(dreie([(7.4, 0), (7.4, 9, 1.2), (5.2, 10)], 20).rett((0, 0, -1)).flytt(0, Y, L - 66), 'aluminium')
    for s, nn in ((1, 'h'), (-1, 'v')):
        px, pz = s * 9.0, L - 48; nd = m.node(f'finger_{nn}', (px, Y, pz), (0, 1, 0))
        m.legg(dreie([(0, -12.5), (3, -12.5, 0.6), (3, 12.5, 0.6), (0, 12.5)], 14).flytt(px, Y, pz), 'staal', nd)
        P = [(px, pz), (s * 17, pz + 9), (s * 23.5, pz + 24), (s * 23, L - 4), (s * 19.5, L + 12)]
        B = spline([(x, 0, z) for x, z in P], 7); T, _, _ = rammer(B); R, K = [], []
        br = np.interp(np.linspace(0, 1, len(B)), [0, 0.25, 0.5, 0.95, 1], [8.5, 7.5, 7, 9, 7.5])
        ov = rundet([(-1, -1, 0.5, 2), (1, -1, 0.5, 2), (1, 1, 0.5, 2), (-1, 1, 0.5, 2)], True)
        for i in range(len(B)):
            d = np.cross(T[i], A(0, 1, 0)); R.append(B[i] + ov[:, :1] * A(0, 1, 0) * br[i] + ov[:, 1:] * d * 2.4 + A(0, Y, 0))
        g = loft(R, True, True, 'boks')
        if np.cross(R[0][1] - R[0][0], R[1][0] - R[0][0]) @ (R[0][0] - B[0] - A(0, Y, 0)) > 0:
            g.snu()
        m.legg(g, 'aluminium', nd)
        # korkfôr på innsiden
        i0 = 13; R = []
        for i in range(i0, len(B)):
            d = np.cross(T[i], A(0, 1, 0)); d = d if d @ A(-s, 0, 0) > 0 else -d
            R.append(B[i] + d * 3.9 + ov[:, :1] * A(0, 1, 0) * (br[i] - 0.4) + ov[:, 1:] * d * 1.6 + A(0, Y, 0))
        g = loft(R, True, True, 'boks')
        if np.cross(R[0][1] - R[0][0], R[1][0] - R[0][0]) @ (R[0][0] - (B[i0] + A(0, Y, 0))) > 0:
            g.snu()
        m.legg(g, 'kork', nd)
    # strammeskrue på tvers
    m.legg(ror([(-26, Y, L - 31), (30, Y, L - 31)], 2.4, 12), 'staal')
    v, n = vinge(22, 11)
    for k in (v, n):
        m.legg(k.rett((1, 0, 0)).flytt(24.5, Y, L - 31), 'staal')
    m.anker('stang', 0, 0, 0); m.anker('kjeft', 0, Y, L, (0, 1, 0))
    return m


def stativring():
    m = Modell('stativring', benk=False); Y = 15.0; R = 41.0; zc = 104.0
    muffe(m, mat='svartstaal')
    m.legg(boks(20, 20, 16, 4, 1.4, 2, y=5, z=19), 'svartstaal')
    m.legg(ror([(0, Y, 18), (0, Y, zc - R - 2)], 4.0, 16), 'svartstaal')
    t = np.linspace(0, TAU, 49)[:-1]; P = np.stack([R * np.cos(t), np.full(48, Y), zc + R * np.sin(t)], 1)
    c = sirkel(4.0, 14); ringer = [np.stack([(R + c[:, 0]) * math.cos(a), Y + c[:, 1], zc + (R + c[:, 0]) * math.sin(a)], 1) for a in np.linspace(0, TAU, 49)]
    m.legg(loft(ringer).snu(), 'svartstaal')
    m.legg(dreie([(0, 0), (5.6, 0), (4.4, 5, 1), (4, 6)], 16).rett((0, 0, -1)).flytt(0, Y, zc - R - 1), 'svartstaal')
    m.anker('stang', 0, 0, 0); m.anker('senter', 0, Y + 4, zc)
    return m


def trefot():
    """Trefot i stål (h 210) med trådnett og keramisk skive."""
    m = Modell('trefot'); H = 210.0; R = 58.0
    c = rundet([(-3.2, -2.4, 0.8, 2), (3.2, -2.4, 0.8, 2), (3.2, 2.4, 0.8, 2), (-3.2, 2.4, 0.8, 2)], True)
    ringer = [np.stack([(R + c[:, 0]) * math.cos(a), H - 3.4 + c[:, 1], (R + c[:, 0]) * math.sin(a)], 1) for a in np.linspace(0, TAU, 61)]
    m.legg(loft(ringer, uv='boks').snu().farg(lambda p: _brent(p, H)), 'svartstaal')
    for i in range(3):
        a = math.radians(90 + 120 * i); ca, sa = math.cos(a), math.sin(a)
        P = bane([(ca * r, y, sa * r, k) for r, y, k in ((R - 2.5, H - 6.5, 0), (R + 1.5, H - 12, 4), (R + 19, 9, 5), (R + 25, 3.9, 3), (R + 31, 3.9, 0))], maks=22)
        m.legg(ror(P, 3.9, 14).farg(lambda p: _brent(p, H)), 'svartstaal')
        m.legg(dreie([(6.5, 0), (5.2, 3.2, 1.2), (4, 4.5)], 14).roter('z', 180).flytt(ca * (R - 1.5), H - 5, sa * (R - 1.5)).farg(lambda p: _brent(p, H)), 'svartstaal')
    # trådnett 125×125 med brettet kant, svakt bulket
    n = 21; s = 125.0; x = np.linspace(-s / 2, s / 2, n); X, Z = np.meshgrid(x, x)
    bul = lambda X, Z: 0.9 * np.sin(X / 23 + 1) * np.cos(Z / 31) * np.clip((np.maximum(abs(X), abs(Z)) - 40) / 22, 0, 1)
    def flate(y0, vend):
        V = np.stack([X, H + y0 + bul(X, Z), Z], -1).reshape(-1, 3); F, U = [], []
        for j in range(n - 1):
            for i in range(n - 1):
                q = [j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1]
                F.append(q); U.append([(V[k][0], V[k][2]) for k in q])
        g = Geo(V, F, np.array(U) / 100, U, [0] * len(F)); return g.snu() if vend else g
    def soot(p):
        d = np.hypot(p[:, 0], p[:, 2]); k = np.clip(1.15 - 0.55 * np.exp(-((d - 47) / 14) ** 2), 0, 1); return np.stack([k, k * 0.98, k * 0.95], 1)
    m.legg(flate(0.6, False).farg(soot), 'nett'); m.legg(flate(0.2, True).farg(lambda p: soot(p) * 0.5), 'nett')
    # brettet kant: dobbelt lag nett som ligger på undersiden og oversiden av randen
    for i in range(4):
        xs = np.linspace(-s / 2, s / 2, n); V, F, U = [], [], []
        for j, xx in enumerate(xs):
            yb = H + bul(np.array(xx), np.array(s / 2))
            for k, (zz, yy) in enumerate(((s / 2 - 6, 0.75), (s / 2 - 5, 1.15), (s / 2 - 0.5, 1.2), (s / 2 + 0.3, 0.6), (s / 2 - 0.5, -0.4), (s / 2 - 6, -0.5))):
                V.append((xx, yb + yy, zz)); U.append((xx + 0.6, zz * 1.06 + 0.5 * k))
        for j in range(n - 1):
            for k in range(5):
                F.append([j * 6 + k, j * 6 + k + 1, (j + 1) * 6 + k + 1, (j + 1) * 6 + k])
        uu = np.array([[U[q] for q in f] for f in F]); m.legg(Geo(V, F, uu / 100, uu, [0] * len(F)).roter('y', i * 90).farg((0.8, 0.79, 0.77)), 'nett')
    # presset keramisk skive (fiber), brunsvidd i midten
    def kf(p):
        d = np.hypot(p[:, 0] - 3, p[:, 2] + 2); k = np.exp(-(d / 17) ** 2) * (p[:, 1] < H + 0.5) + 0.22 * np.exp(-((d - 26) / 13) ** 2)
        k = np.clip(k, 0, 1)[:, None]; return 1 - k * (1 - A(0.42, 0.32, 0.25))
    P = [(0, H - 0.9), (14, H - 0.9), (28, H - 0.8), (40, H - 0.6), (43.5, H + 0.5), (40, H + 1.7), (28, H + 1.95), (14, H + 2.0), (0, H + 2.0)]
    g = dreie(P, 40, uv='boks'); g.v[:, 1] += 0.25 * np.sin(g.v[:, 0] / 7) * np.sin(g.v[:, 2] / 9)
    m.legg(g.farg(kf), 'fiberkeramikk')
    m.anker('topp', 0, H + 2.2, 0); m.anker('under', 0, 0, 0)
    return m


def _brent(p, H):
    """Anløpt øverst, litt rust nederst."""
    k = np.clip((p[:, 1] - H + 60) / 60, 0, 1)[:, None]; r = np.clip(1 - p[:, 1] / 24, 0, 1)[:, None] * 0.7
    return (1 + k * (A(1.9, 1.5, 1.25) - 1)) * (1 + r * (A(2.6, 1.7, 1.1) - 1)) * 0.38


def reagensrorstativ():
    """Bøk, seks hull Ø19 med tørkepinner bak. Rør Ø16 hviler i forsenkninger i bunnbordet."""
    m = Modell('reagensrorstativ'); W, D, dx, zh = 232.0, 68.0, 35.0, 9.0
    xs = [(i - 2.5) * dx for i in range(6)]
    # bunnbord med forsenkninger: dreide skåler satt inn i hull
    hull = [sirkel(9.2, 24, x, zh) for x in xs]
    m.legg(plate(rekt(W, D, 2.2, 3), hull, 13, 1.1, 2, uv='boks:x', hb=0.5, bunnbunn=True), 'bok')
    for x in xs:
        m.legg(dreie([(0, 7.0), (4, 7.2), (7.2, 8.6), (9.3, 11.2)], 24, uv='boks:x').snu().flytt(x, 0, zh).farg((0.8, 0.76, 0.72)), 'bok')
    # gavler
    for s in (-1, 1):
        O = rundet([(D / 2, 0.01, 0.5), (D / 2, 58, 9, 5), (D / 2 - 6, 74, 8, 4), (-D / 2 + 6, 74, 8, 4), (-D / 2, 58, 9, 5), (-D / 2, 0.01, 0.5)], True)
        g = prisme(O, 12, 1.0, 2, fri=False, ao_bunn=1).roter('x', -90)
        g = g.roter('y', 90).flytt(0, 13, 0)
        g.v[:, 0] += -g.v[:, 0].min() - 6; m.legg(g.boksuv('y').flytt(s * (W / 2 - 7), 0, 0), 'bok')
        for z in (-16, 16):
            m.skru((s * (W / 2 - 1.05), 81.5 - 1, z), (s, 0, 0), 3.4, 0.9, 'spor', 'messing')
    # toppbord
    hull = [sirkel(9.6, 28, x, zh) for x in xs]
    m.legg(plate(rekt(W - 26.2, D - 10, 1.5, 2), hull, 11, 0.9, 2, y=75, uv='boks:x', hb=0.8, ao_bunn=1), 'bok')
    # tørkepinner
    for i, x in enumerate(xs):
        m.legg(dreie([(4.0, 85), (4.0, 158, 0), (3.6, 161.5, 2.2, 3), (0, 163.5)], 14, uv='boks:y').flytt(x, 0, -19), 'bok')
    for i, x in enumerate(xs):
        m.anker(f'hull{i + 1}', x, 7.2, zh)
    return m


ALLE = [stativ, byretteklemme, klemme, stativring, trefot, reagensrorstativ]
