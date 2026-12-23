"""Strømlære: koblingskomponenter på felles sokkel med 4 mm polskruer, motor, propell, spole, kompass og generator. Mål i mm.

Pluss og `b` sitter til høyre, minus og `a` til venstre. Trykket ligger som gjennomsiktige merker (merke:…) og tegnes i
src/render/equipment-trykk-strom.ts, så ohm, volt og størrelse kan skifte uten ny modell.
"""
import math
import numpy as np
from utstyr_felles import *
from utstyr_varme import mutter_
from utstyr_stativ import gjenge

Y0 = 15.0  # oversiden av sokkelen


def stolpe(m, x, z, farge, navn=None, y=Y0, node='kropp'):
    """Polskrue: farget krage, riflet messinghode med 4 mm hylse i toppen og hull på tvers for bar ledning."""
    def lag(p):
        p.legg(dreie([(7.6, 0), (7.6, 1.0, 0.4), (5.4, 1.2)], 28), 'nikkel')
        p.legg(dreie([(6.0, 0.8), (6.9, 1.2, 0.4), (6.9, 5.0, 0.9), (4.0, 5.6)], 30), farge)
        p.legg(dreie([(2.9, 5.0), (2.9, 8.2)], 16), 'messing')
        p.legg(dreie([(2.9, 7.6), (5.7, 7.6, 0.5), (5.7, 16.6, 0.7), (4.6, 17.3, 0.5), (2.5, 17.3), (2.05, 16.8), (2.0, 9)], 72, mod=lambda t, r, h: np.where((r > 5.4) & (8.4 < h < 16.0), r - 0.42 * (np.cos(t * 18) > 0.1), r) * 1.0), 'messing')
        p.legg(dreie([(0, 9), (2.0, 9)], 14).snu(), 'moerke')
        for s in (-1, 1):
            p.legg(dreie([(1.15, 0), (0, 0.02)], 12).rett((0, 0, s)).flytt(0, 6.9, s * 2.86), 'moerke')
    m.kopi('stolpe_' + farge, lag, (x, y, z), node)
    if navn:
        m.anker(navn, x, y + 17.3, z)


def sokkel(m, navn, W=104, D=58, stolper=(), topp=True, h=Y0):
    """Støpt sokkel på gummiføtter, trykk på oversiden (merke:<navn>_topp) og på frontkanten (merke:<navn>_front)."""
    def lag(q):
        q.legg(boks(W, h - 1.8, D, 7, 1.7, 3, 6, y=1.8), 'plast_sokkel')
        q.legg(boks(W - 6, 1.2, D - 6, 5, 0.2, 1, 4, y=1.0), 'moerke')
        for x in (-W / 2 + 11, W / 2 - 11):
            for z in (-D / 2 + 10, D / 2 - 10):
                q.legg(dreie([(0, 0), (4.4, 0), (4.9, 0.7, 0.5), (4.9, 1.9)], 14).flytt(x, 0, z), 'gummi')
    m.kopi(f'sokkel_{W}x{D}', lag, (0, 0, 0))
    if topp:
        m.folie(f'{navn}_topp', rekt(W - 6, D - 6, 0.5, 1), (0, h, 0), lambda g: g.flytt(0, 0.03, 0), 0.02, 0, mat=f'merke:{navn}_topp')
    p = Panel(m, (0, h / 2 + 0.9, D / 2), 90)
    p.folie(f'{navn}_front', rekt(W - 18, h - 5.2, 0.5, 1), y=0.03, h=0.02, b=0, mat=f'merke:{navn}_front')
    for n, x, z, f in stolper:
        stolpe(m, x, z, f, n)


def baand(m, pts, b=5.0, t=0.7, mat='messing', y=Y0, node='kropp'):
    """Flat skinne mellom punkter i (x, z), liggende på sokkelen."""
    P = [A(*p) for p in pts]
    for a, c in zip(P[:-1], P[1:]):
        d = c - a; L = np.linalg.norm(d); g = boks(L + b, t, b, b * 0.49, 0.16, 1, 5)
        m.legg(g.roter('y', -math.degrees(math.atan2(d[1], d[0]))).flytt((a[0] + c[0]) / 2, y, (a[1] + c[1]) / 2), mat, node)


def loddestift(m, x, z, h=9.0, y=Y0):
    """Messingstift med loddetinn der komponentbeinet er tvunnet rundt."""
    def lag(p):
        p.legg(dreie([(3.2, 0), (3.2, 0.8, 0.3), (1.5, 1.0), (1.5, h - 2.6), (2.1, h - 2.4, 0.2), (2.1, h - 1.6, 0.2), (1.35, h - 1.4), (1.35, h, 0.4), (0, h)], 16), 'messing')
        p.legg(dreie([(1.6, h - 4.7), (2.3, h - 3.8, 0.6), (1.7, h - 2.4, 0.5), (1.3, h - 2.1)], 14), 'loddetinn')
    m.kopi(f'loddestift_{h:g}', lag, (x, y, z))


def kabel(m, pts, mat, r=0.95, n=8):
    m.legg(ror(spline(pts, 7), r, n), mat)


def omslag(m, navn, ringer, plasser, node='kropp', mat=None, ao=1.0):
    """Trykt mantel rundt en kropp: uv 0..1 rundt (sett forfra går u mot høyre, midten foran er 0,5) og 0..1 oppover."""
    g = loft(ringer); u = g.uv - g.uv.reshape(-1, 2).min(0); hi = u.reshape(-1, 2).max(0); u = u / hi
    g.uv[..., 0] = (1.25 - u[..., 0]); g.uv[..., 1] = u[..., 1]; g.uv[..., 0] -= 0.25; g.ao[:] = ao
    R = np.asarray(ringer); omk = np.linalg.norm(np.roll(R[0], -1, 0) - R[0], axis=1).sum(); L = np.linalg.norm(R[-1] - R[0], axis=1).max()
    plasser(g); mat = mat or f'trykk:{navn}'; m.folier[mat] = (float(omk), float(L)); m.legg(g, mat, node)


def ringsett(omriss_, ys):
    """Ring per høyde. Starter bak (−z), så skjøten i trykket havner der og midten foran får u = 0,5."""
    O = omlop(np.asarray(omriss_, float)); N = np.roll(O, -1, 0)
    if not np.any((np.abs(O[:, 0]) < 1e-6) & (O[:, 1] < 0)):  # legg et punkt midt bak
        i = int(np.nonzero((O[:, 0] * N[:, 0] < 0) & (O[:, 1] < 0))[0][0]); t = O[i, 0] / (O[i, 0] - N[i, 0]); O = np.insert(O, i + 1, O[i] + t * (N[i] - O[i]), 0)
    O = np.roll(O, -int(np.argmin(np.where(O[:, 1] < 0, np.abs(O[:, 0]), 1e9))), 0)
    return [np.stack([O[:, 0] * k, np.full(len(O), y), O[:, 1] * k], 1) for y, k in ys]


# ------------------------------------------------------------------ kilder

def batteri():
    m = Modell('batteri'); sokkel(m, 'batteri', 104, 58, [('minus', -42, 6, 'plast_svart'), ('pluss', 42, 6, 'plast_roed')])
    zb = -6.0
    # AA i vugge
    nd = m.node('v1', bak='variant'); v = boks(62, 12.5, 21, 2.4, 1.0, 2, 4, y=Y0 - 0.2, z=zb); hul = dreie([(0, -26.6), (7.7, -26.6), (7.7, 26.6), (0, 26.6)], 40).rett((1, 0, 0)).flytt(0, Y0 + 10.4, zb)
    k2 = boks(53.2, 12, 15.4, 0.3, 0.1, 1, 1, y=Y0 + 10.4, z=zb); v = boolsk(boolsk(v, hul), k2); m.legg(v, 'plast_svart', nd)
    y = Y0 + 10.1
    def ligg(g):
        return g.rett((1, 0, 0)).flytt(0, y, zb)
    omslag(m, 'batteri_aa', ringsett(sirkel(7.1, 40), [(-24.2, 0.985), (-23.7, 1), (23.0, 1), (23.6, 0.975)]), lambda g: ligg(g.roter('y', -50)), nd)
    m.legg(ligg(dreie([(0, -24.7), (6.2, -24.7, 0.5), (6.9, -24.0)], 32)), 'nikkel', nd)
    m.legg(ligg(dreie([(6.8, 23.5), (6.4, 24.0, 0.4), (3.4, 24.1), (2.75, 24.4, 0.2), (2.65, 25.5, 0.5), (0, 25.6)], 32)), 'nikkel', nd)
    m.legg(ligg(dreie([(3.3, 24.2), (5.2, 24.3), (5.6, 24.2)], 28)), 'plast_svart', nd)
    a = np.linspace(0, 1, 60); r = 2.2 + 3.4 * a; P = np.stack([-24.9 - 1.6 * a, y + r * np.cos(a * TAU * 3.2), zb + r * np.sin(a * TAU * 3.2)], 1); m.legg(ror(P, 0.4, 7), 'nikkel', nd)
    m.legg(boks(0.5, 9, 9, 0.2, 0.1, 1, 1, y=y - 5, x=26.2, z=zb), 'nikkel', nd)
    for s, f in ((-1, 'ledning'), (1, 'kabel_roed')):
        m.legg(ror(spline([(s * 30, Y0 + 5, zb), (s * 34, Y0 + 3.2, zb + 1), (s * 38, Y0 + 1.6, 1), (s * 41, Y0 + 1.4, 4)], 7), 0.95, 8), f, nd)
    # 4,5 V flatbatteri (3LR12)
    nd = m.node('v4', bak='variant'); O = rekt(62, 22, 10.4, 7)
    m.legg(plate(rekt(69, 29, 4, 4), [rekt(63, 23, 10.6, 7)], 7, 0.8, 2, y=Y0 - 0.1, ao_bunn=1).flytt(0, 0, zb), 'plast_svart', nd)
    omslag(m, 'batteri_45', ringsett(O, [(Y0 + 0.4, 0.99), (Y0 + 1.2, 1), (Y0 + 60.4, 1), (Y0 + 61.2, 0.985)]), lambda g: g.flytt(0, 0, zb), nd)
    m.legg(prisme(rekt(60.4, 20.6, 9.8, 7), 1.0, 0.3, 1, y=Y0 + 60.6, bunn=False).flytt(0, 0, zb), 'kartong', nd)
    for x, l, s in ((-17, 30, -1), (17, 17, 1)):  # lang minuslask, kort plusslask, brettet over hverandre
        P = bane([(x, Y0 + 60.4, zb), (x, Y0 + 66.5, zb, 3), (x - s * 0.3 * l, Y0 + 67.0, zb, 8), (x - s * l * 0.86, Y0 + 63.4 + (4 if s > 0 else 0), zb)], q=1.6)
        m.legg(ror(P, 1, omriss=rekt(0.35, 6.4, 0.12, 1)), 'messing', nd)
    for s, f in ((-1, 'ledning'), (1, 'kabel_roed')):
        m.legg(boks(7.4, 5.2, 4.4, 1.2, 0.5, 1, 3, y=Y0 + 62.6, x=s * 17, z=zb + 1.8), f, nd)
        m.legg(ror(spline([(s * 17, Y0 + 63.5, zb + 3), (s * 24, Y0 + 60, zb + 13), (s * 35, Y0 + 36, zb + 14), (s * 38.5, Y0 + 10, 6), (s * 41, Y0 + 1.5, 6)], 9), 1.05, 8), f, nd)
    # 9 V blokk (6LR61) med trykknappkontakt
    nd = m.node('v9', bak='variant'); O = rekt(26.4, 17.4, 2.6, 4)
    m.legg(plate(rekt(33.4, 24.4, 3.4, 4), [rekt(27.2, 18.2, 2.8, 4)], 8, 0.8, 2, y=Y0 - 0.1, ao_bunn=1).flytt(0, 0, zb), 'plast_svart', nd)
    omslag(m, 'batteri_9', ringsett(O, [(Y0 + 0.4, 0.985), (Y0 + 1.1, 1), (Y0 + 45.2, 1), (Y0 + 46, 0.98)]), lambda g: g.flytt(0, 0, zb), nd)
    m.legg(prisme(rekt(25.6, 16.6, 2.3, 4), 0.8, 0.2, 1, y=Y0 + 45.6, bunn=False).flytt(0, 0, zb), 'plast_svart', nd)
    m.legg(boks(25, 5.4, 12.6, 4, 1.4, 2, 5, y=Y0 + 48.4, z=zb), 'gummi', nd)
    for x in (-6.4, 6.4):
        m.legg(dreie([(3.9, 46.2), (4.1, 47.6, 0.5), (3.3, 48.6)], 20).flytt(x, Y0, zb), 'nikkel', nd); m.legg(dreie([(2.6, 53.6), (2.6, 54.2, 0.3), (0, 54.4)], 18).flytt(x, Y0, zb), 'nikkel', nd)
    for s, f in ((-1, 'ledning'), (1, 'kabel_roed')):
        m.legg(ror(spline([(12.0, Y0 + 51, zb + s * 2), (17, Y0 + 52, zb + 4 + s), (22 if s > 0 else 2, Y0 + 38 + 4 * s, zb + 15), (s * 30, Y0 + 14, 10), (s * 40, Y0 + 1.6, 7)], 11), 0.95, 8), f, nd)
    return m


def solcelle():
    """Enkrystallinsk panel 100×70 i aluminiumsramme, vippet på en bøyle."""
    m = Modell('solcelle'); sokkel(m, 'solcelle', 112, 62, [('minus', -45, 19, 'plast_svart'), ('pluss', 45, 19, 'plast_roed')])
    p = Panel(m, (0, Y0 + 34, -7), 42)
    p.legg(plate(rekt(106, 74, 2.5, 3), [rekt(98, 66, 1, 2)], 6, 0.7, 2, y=-3.6), 'aluminium')
    p.legg(boks(100, 1.4, 68, 1, 0.1, 1, 1, y=-3.2), 'plast_hvit')
    p.folie('solcelle', rekt(98.6, 66.6, 0.5, 1), y=-0.6, h=0.4, b=0.05, mat='trykk:solcelle')
    for s in (-1, 1):
        P = bane([(s * 34, Y0 - 1, -8), (s * 34, Y0 + 26, -10, 5), (s * 34, Y0 + 33.5, -9)]); m.legg(ror(P, 2.4, 12), 'staal')
        m.legg(dreie([(5, 0), (5, 1.6, 0.5), (3, 2)], 18).flytt(s * 34, Y0, -8), 'nikkel')
        q = p.pkt(s * 34, -4.4, 0); m.legg(boks(9, 5, 9, 1.6, 0.7, 1, 3, y=-2.5).roter('x', 42).flytt(*q), 'plast_svart')
        m.legg(ror(spline([p.pkt(s * 6, -4, 10), p.pkt(s * 12, -9, 18), (s * 24, Y0 + 4, 6), (s * 40, Y0 + 1.4, 17)], 9), 0.95, 8), 'kabel_roed' if s > 0 else 'ledning')
    p.legg(boks(20, 7, 14, 1.6, 0.8, 1, 3, y=-10.4, z=10), 'plast_svart')
    return m


def haandgenerator():
    """Sveivhjul Ø104 med reim til en liten likestrømsmotor som generator."""
    m = Modell('haandgenerator'); W, D = 176, 78; sokkel(m, 'haandgenerator', W, D, [('minus', 44, 25, 'plast_svart'), ('pluss', 74, 25, 'plast_roed')])
    hx, hy, zz = -30.0, Y0 + 62.0, 8.0; R = 52.0; tx, ty, tr = 58.0, Y0 + 30.0, 6.0
    # bæring: støpt bukk bak hjulet
    o = rundet([(hx - 24, Y0 - 0.5, 0.5), (hx + 24, Y0 - 0.5, 0.5), (hx + 20, Y0 + 8, 8), (hx + 9, hy, 9, 6), (hx + 6, hy + 10, 6, 4), (hx - 6, hy + 10, 6, 4), (hx - 9, hy, 9, 6), (hx - 20, Y0 + 8, 8)], True)
    g = prisme(np.stack([o[:, 0], -o[:, 1]], 1), 9, 1.3, 2, fri=True, ao_bunn=1).roter('x', 90); m.legg(g.flytt(0, 0, -16), 'plast_svart')
    m.legg(boks(56, 5, 22, 4, 1.4, 2, 4, y=Y0 - 0.4, x=hx, z=-12), 'plast_svart')
    for s in (-1, 1):
        m.skru((hx + s * 22, Y0 + 4.6, -10), r=2.8, h=1.7)
    m.legg(ror([(hx, hy, -18), (hx, hy, 14)], 3.0, 18), 'staal'); m.legg(mutter_(11, 4).rett((0, 0, -1)).flytt(hx, hy, -16), 'staal')
    # hjul: felg med reimspor, fem eiker
    nd = m.node('hjul', (hx, hy, zz), (0, 0, 1))
    m.legg(dreie([(R - 8, -4), (R - 0.4, -4), (R, -3), (R - 2.4, 0), (R, 3), (R - 0.4, 4), (R - 8, 4), (R - 8.6, 0), (R - 8, -4)], 72).rett((0, 0, 1)).flytt(hx, hy, zz), 'plast_groenn', nd)
    m.legg(dreie([(3.0, -5), (9.4, -5, 0.8), (9.4, 6.4, 0.8), (3.0, 6.6)], 36).rett((0, 0, 1)).flytt(hx, hy, zz), 'plast_groenn', nd)
    for i in range(5):
        a = 90 + 72 * i; e = prisme(rundet([(8, 4.6, 0.1), (24, 3.0, 9), (R - 7.6, 5.0, 0.1), (R - 7.6, -5.0, 0.1), (24, -3.0, 9), (8, -4.6, 0.1)], True), 5, 0.9, 2, y=-2.5, fri=True, ao_bunn=1).roter('x', 90).roter('z', a); m.legg(e.flytt(hx, hy, zz), 'plast_groenn', nd)
    m.legg(dreie([(0, 6), (4.2, 6), (4.2, 9, 1.2), (0, 9.4)], 24).rett((0, 0, 1)).flytt(hx, hy, zz), 'nikkel', nd)
    # sveivtapp og håndtak som står rett når hjulet går rundt
    hr = R - 15; m.legg(dreie([(0, 0), (7.4, 0), (7.4, 4.6, 1.2), (0, 4.6)], 24).rett((0, 0, 1)).flytt(hx + hr, hy, zz + 1.5), 'plast_groenn', nd)
    m.legg(ror([(hx + hr, hy, zz + 4), (hx + hr, hy, zz + 32)], 2.0, 12), 'staal', nd)
    m.legg(dreie([(2.2, 0), (6.4, 0.2, 1.2), (5.4, 9, 6), (7.0, 20, 5), (6.6, 25.5, 2.5), (3, 26.4), (0, 26.4)], 32).rett((0, 0, 1)).flytt(hx + hr, hy, zz + 6.6), 'plast_svart', nd)
    # generator med liten trinse
    m.legg(boks(34, 12, 34, 3, 1.2, 2, 4, y=Y0 - 0.3, x=tx, z=-12), 'plast_svart'); motorboks(m, tx, ty, -30, 4, 14.0, 'generator')
    m.legg(boks(4, 14, 26, 1.4, 0.6, 1, 2, y=Y0 + 10, x=tx - 15.6, z=-13), 'plast_svart'); m.legg(boks(4, 14, 26, 1.4, 0.6, 1, 2, y=Y0 + 10, x=tx + 15.6, z=-13), 'plast_svart')
    nd = m.node('trinse', (tx, ty, zz), (0, 0, 1)); m.legg(ror([(tx, ty, 2), (tx, ty, zz + 7)], 1.2, 12), 'staal', nd)
    m.legg(dreie([(1.2, -4), (tr + 1.6, -4, 0.5), (tr + 1.6, -2.6), (tr, 0, 0.8), (tr + 1.6, 2.6), (tr + 1.6, 4, 0.5), (1.2, 4)], 30).rett((0, 0, 1)).flytt(tx, ty, zz), 'messing', nd); m.legg(boks(1.2, 0.2, 5, 0.3, 0.05, 1, 1).rett((0, 0, 1)).flytt(tx, ty + 4.2, zz + 4), 'spor', nd)
    # reim: tangenter mellom de to skivene
    r1, r2 = R - 1.5, tr + 1.0; d = math.hypot(tx - hx, ty - hy); f = math.atan2(ty - hy, tx - hx); b = math.acos((r1 - r2) / d); P = []
    for t in np.linspace(f + b, f + TAU - b, 60):
        P.append((hx + r1 * math.cos(t), hy + r1 * math.sin(t), zz))
    for t in np.linspace(f - b, f + b, 14):
        P.append((tx + r2 * math.cos(t), ty + r2 * math.sin(t), zz))
    P = np.array(P); c = sirkel(1.25, 8); R_ = []
    for i in range(len(P) + 1):
        a_, b_ = P[(i - 1) % len(P)], P[(i + 1) % len(P)]; T = (b_ - a_) / np.linalg.norm(b_ - a_); N = np.cross(T, A(0, 0, 1)); R_.append(P[i % len(P)] + c[:, :1] * N + c[:, 1:] * A(0, 0, 1))
    g = loft(R_)
    m.legg(g if (flatenormaler(g)[0] @ (g.v[g.f[0][0]] - P[0])) > 0 else g.snu(), 'gummi')
    for s, x0, x1, fa in ((-1, tx - 5, 44, 'ledning'), (1, tx + 5, 74, 'kabel_roed')):
        m.legg(ror(spline([(x0, ty + 2, -32), (x0 + s * 6, ty - 8, -37), (tx + s * 21, Y0 + 5, -26), (tx + s * 20, Y0 + 1.6, 2), (x1, Y0 + 1.5, 21)], 9), 0.95, 8), fa)
    m.anker('sveiv', hx + hr, hy, zz + 34, (0, 0, 1))
    return m


# ------------------------------------------------------------------ passive komponenter

def motstand():
    """Kullfilmmotstand i demonstrasjonsstørrelse. Ringene tegnes ut fra verdien."""
    m = Modell('motstand'); sokkel(m, 'motstand', 104, 52, [('a', -42, 2, 'plast_svart'), ('b', 42, 2, 'plast_svart')])
    y, z = Y0 + 9.5, -4.0; L = 32.0
    P = rundet([(1.0, -L / 2 - 0.4), (3.6, -L / 2, 1.4, 3), (4.7, -L / 2 + 3.0, 2.0, 3), (4.7, -L / 2 + 6.4, 2.6, 2), (3.95, -L / 2 + 9.0, 2.6, 2), (3.95, L / 2 - 9.0, 2.6, 2), (4.7, L / 2 - 6.4, 2.6, 2), (4.7, L / 2 - 3.0, 2.0, 3), (3.6, L / 2, 1.4, 3), (1.0, L / 2 + 0.4)])
    s = sirkel(1, 26); g = loft([np.stack([s[:, 0] * r, np.full(26, q), s[:, 1] * r], 1) for r, q in P])
    yy = g.v[np.maximum(g.f, 0)][..., 1]; g.uv[..., 0] = 0.5; g.uv[..., 1] = (yy + L / 2) / L; g.uv = np.clip(g.uv, 0.002, 0.998)
    m.folier['trykk:motstand_ringer'] = (6.0, L); m.legg(g.rett((1, 0, 0)).flytt(0, y, z), 'trykk:motstand_ringer')
    for s in (-1, 1):
        loddestift(m, s * 26, z, 13.0); a = np.linspace(0, TAU * 1.6, 22)
        w = [(s * (26 + 0.4 - 2.0 * math.cos(t)), y - 0.5 * t / a[-1], z + 2.0 * math.sin(t)) for t in a]
        m.legg(ror(np.array([(s * 15.6, y, z), (s * 19, y + 0.1, z)] + w), 0.42, 8), 'fortinnet')
        baand(m, [(s * 26, z), (s * 38, 0)], 4.4)
    return m


def skyvemotstand():
    """Viklet konstantantråd på keramisk rør, løper på firkantstang."""
    m = Modell('skyvemotstand'); W, D = 222, 66; sokkel(m, 'skyvemotstand', W, D, [('a', -98, 20, 'plast_svart'), ('b', 98, 20, 'plast_svart')])
    y, z, R = Y0 + 27.0, -7.0, 18.0
    for s in (-1, 1):
        o = rundet([(z - 21, Y0 - 0.5, 0.3), (z + 21, Y0 - 0.5, 0.3), (z + 21, y + 4, 12, 6), (z + 8, y + 25, 6, 4), (z - 8, y + 25, 6, 4), (z - 21, y + 4, 12, 6)], True)
        g = prisme(np.stack([o[:, 0], -o[:, 1]], 1), 5, 1.0, 2, fri=True, ao_bunn=1).roter('x', 90).roter('y', 90); m.legg(g.flytt(s * 86 - 2.5, 0, 0), 'lakk_graa')
        m.legg(boks(14, 3, 40, 3, 0.8, 1, 3, y=Y0 - 0.3, x=s * 91.5, z=z), 'lakk_graa')
        m.skru((s * 88.7, y, z), (s, 0, 0), 5.0, 2.4)
        baand(m, [(s * 93, 10), (s * 98, 18)], 4)
        m.legg(dreie([(5.2, 0), (5.2, 2.2, 0.4), (3.2, 2.4)], 20).rett((s, 0, 0)).flytt(s * 88.4, y + 18.5, z), 'nikkel')
    m.legg(dreie([(10, -83), (R, -83, 0.9), (R, 83, 0.9), (10, 83)], 56).rett((1, 0, 0)).flytt(0, y, z), 'keramikk_ru')
    # viklingen, med blankslitt spor der løperen går
    g = dreie([(R, -73), (R + 1.0, -72.4), (R + 1.0, 72.4), (R, 73)], 72).rett((1, 0, 0)).flytt(0, y, z)
    def blank(p):
        a = np.degrees(np.arctan2(p[:, 2] - z, p[:, 1] - y)); k = np.exp(-(a / 7.0) ** 2)[:, None]; return 0.40 + k * A(1.0, 0.93, 0.80)
    m.legg(g.farg(blank), 'konstantan')
    for s in (-1, 1):  # klemring og avtakstråd
        m.legg(dreie([(R + 0.6, -2.4), (R + 1.7, -2.4, 0.3), (R + 1.7, 2.4, 0.3), (R + 0.6, 2.4)], 56).rett((1, 0, 0)).flytt(s * 75.4, y, z), 'nikkel')
        m.legg(boks(4.8, 7, 2.6, 0.6, 0.3, 1, 2, y=-3.5, x=s * 75.4).flytt(0, y - 9, z + R - 0.6), 'nikkel'); m.legg(ror(spline([(s * 75.4, y - 11, z + R), (s * 80, y - 20, z + R + 4), (s * 90, Y0 + 3, 14), (s * 96, Y0 + 1.6, 19)], 9), 1.1, 8), 'fortinnet')
    # stang og løper
    yr = y + 18.5; m.legg(boks(178, 6, 6, 0.8, 0.5, 1, 2, y=yr - 3, z=z), 'staal_borstet')
    m.anker('loper', 96, yr + 6, z); stolpe(m, 94.6, z, 'plast_roed', 'loper', yr + 0.6)
    m.legg(boks(11, 6.6, 9, 1.2, 0.6, 1, 2, y=yr - 4.6, x=94.6, z=z), 'nikkel')
    nd = m.node('loper', (0, yr, z), slag=0.062, bak='fri')
    m.legg(boks(24, 15, 17, 3, 1.4, 2, 4, y=yr - 6.5, z=z), 'bakelitt', nd); m.legg(dreie([(6.6, 8.2), (6.6, 10, 0.4), (4.4, 12, 1), (4.4, 15, 1.5), (9.2, 17.6, 1.8), (9.8, 21.5, 2.4), (6, 23.4, 2), (0, 23.8)], 36).flytt(0, yr, z), 'bakelitt', nd)
    for s in (-1, 1):
        m.legg(boks(1.2, 11, 9, 0.5, 0.2, 1, 1, y=yr - 14.4, x=s * 5, z=z), 'messing', nd)
    m.legg(boks(13, 2.6, 8, 1, 0.8, 1, 2, y=y + R + 0.7, z=z), 'messing', nd)
    return m


def led():
    """10 mm lysdiode i forniklet holder."""
    m = Modell('led'); sokkel(m, 'led', 104, 52, [('minus', -42, 2, 'plast_svart'), ('pluss', 42, 2, 'plast_roed')]); z = -4.0
    m.legg(dreie([(9.4, 0), (9.4, 6.4, 1.2), (8.4, 7.6, 0.6), (5.3, 7.7), (5.3, 4)], 40).flytt(0, Y0, z), 'plast_svart')
    m.legg(dreie([(7.8, 7.4), (7.8, 8.6, 0.5), (6.6, 9.8, 0.6), (5.25, 9.8, 0.3), (5.2, 7)], 40).flytt(0, Y0, z), 'krom')
    y = Y0 + 8.0
    m.legg(dreie([(0, 0), (3.6, 0), (3.6, 3)], 20).snu().flytt(0, y - 2, z), 'moerke')
    # ramme inne i linsa: ambolt med reflektorskål og stolpe med bondetråd
    m.legg(boks(4.4, 6.0, 0.7, 0.25, 0.1, 1, 1, y=y - 1, x=-1.4, z=z), 'fortinnet'); m.legg(dreie([(0.7, 5.0), (1.9, 5.4, 0.4), (2.2, 6.6), (1.7, 6.6), (0.9, 5.7), (0, 5.7)], 20).flytt(-0.6, y, z), 'fortinnet')
    m.legg(boks(1.7, 6.6, 0.7, 0.25, 0.1, 1, 1, y=y - 1, x=2.7, z=z), 'fortinnet'); m.legg(ror(spline([(2.6, y + 5.5, z), (1.4, y + 7.4, z), (-0.6, y + 5.9, z)], 5), 0.09, 5), 'messing', m.node('trad'))
    m.legg(boks(0.7, 0.35, 0.7, 0.05, 0.02, 1, 1, y=y + 5.7, x=-0.6, z=z), 'lys:brikke')
    m.legg(dreie([(4.9, -1), (4.95, 6.6), (4.7, 9.0, 3, 5), (3.3, 11.2, 3, 5), (0, 12.3)], 40).flytt(0, y, z), 'ledlinse')
    for s in (-1, 1):
        baand(m, [(s * 10, z), (s * 38, 0)], 4.4)
    m.anker('lys', 0, y + 7, z)
    return m


def diode():
    """Likeretterdiode i demonstrasjonsstørrelse. Ringen (katoden) sitter mot minus."""
    m = Modell('diode'); sokkel(m, 'diode', 104, 52, [('minus', -42, 2, 'plast_svart'), ('pluss', 42, 2, 'plast_roed')]); y, z = Y0 + 9.5, -4.0
    omslag(m, 'diode_kropp', ringsett(sirkel(4.6, 36), [(-10, 0.9), (-9.4, 1), (9.4, 1), (10, 0.9)]), lambda g: g.rett((1, 0, 0)).flytt(0, y, z))
    for s in (-1, 1):
        m.legg(dreie([(4.2, 0), (3.4, 0.12), (0.9, 0.14), (0, 0.14)], 28).rett((s, 0, 0)).flytt(s * 9.95, y, z), 'epoksy')
        loddestift(m, s * 24, z, 13.0); a = np.linspace(0, TAU * 1.6, 22); w = [(s * (24.4 - 2.0 * math.cos(t)), y - 0.5 * t / a[-1], z + 2.0 * math.sin(t)) for t in a]
        m.legg(ror(np.array([(s * 9.6, y, z), (s * 14, y, z)] + w), 0.62, 9), 'fortinnet'); baand(m, [(s * 24, z), (s * 38, 0)], 4.4)
    return m


def sikring():
    """Glassikring 6,3 × 32 mm i messingklips. Nodene trad/brent viser hel og røket tråd."""
    m = Modell('sikring'); sokkel(m, 'sikring', 104, 52, [('a', -42, 2, 'plast_svart'), ('b', 42, 2, 'plast_svart')]); y, z = Y0 + 11.0, -4.0
    m.legg(boks(50, 4, 17, 2.4, 0.9, 2, 4, y=Y0 - 0.2, z=z), 'bakelitt')
    m.legg(dreie([(3.1, -14), (3.1, 14)], 28).rett((1, 0, 0)).flytt(0, y, z), 'glass')
    for s in (-1, 1):
        m.legg(dreie([(3.12, 8.6), (3.42, 8.7, 0.15), (3.42, 15.4, 0.5), (0, 15.6)], 28).rett((s, 0, 0)).flytt(0, y, z), 'nikkel')
        # klips: to fjærende lepper
        for t in (-1, 1):
            P = bane([(0, Y0 + 4.2, z), (0, Y0 + 4.2, z + t * 4.0, 1.6), (0, y - 1.0, z + t * 3.9, 2), (0, y + 1.6, z + t * 3.1, 2), (0, y + 4.4, z + t * 5.0)], q=1.4); g = ror(P, 1, omriss=rekt(0.6, 6.0, 0.15, 1)); m.legg(g.flytt(s * 12.2, 0, 0), 'messing')
        m.skru((s * 12.2, Y0 + 4.3, z), r=2.0, h=0.9); baand(m, [(s * 20, z), (s * 38, 0)], 4.4); m.legg(boks(9, 0.7, 6, 0.5, 0.15, 1, 1, y=Y0 + 3.7, x=s * 18.5, z=z), 'messing'); m.legg(boks(0.7, 4.2, 6, 0.2, 0.1, 1, 1, y=Y0, x=s * 24.6, z=z), 'messing')
    x = np.linspace(-13, 13, 40); m.legg(ror(np.stack([x, y - 0.5 + 0.6 * (x / 13) ** 2 - 0.1, z + 0.25 * np.sin(x / 5)], 1), 0.14, 6), 'fortinnet', m.node('trad'))
    nd = m.node('brent')
    for s in (-1, 1):
        q = np.linspace(4.2, 13, 14); m.legg(ror(np.stack([s * q, y - 0.6 + 0.6 * (q / 13) ** 2 - 0.35 * np.exp(-(q - 4.2) / 1.2), z + 0.2 * np.sin(q / 4)], 1), 0.14, 6), 'svidd', nd); m.legg(dreie([(0, -0.5), (0.42, -0.15, 0.3), (0.42, 0.2, 0.3), (0, 0.5)], 10).flytt(s * 4.1, y - 0.95, z), 'svidd', nd)
    m.legg(dreie([(2.98, -9), (2.98, 9)], 28).rett((1, 0, 0)).flytt(0, y, z), 'sotglass', nd)
    return m


def kondensator():
    """Elektrolyttkondensator stående, tre størrelser. Striper mot minus."""
    m = Modell('kondensator'); sokkel(m, 'kondensator', 104, 58, [('minus', -42, 5, 'plast_svart'), ('pluss', 42, 5, 'plast_roed')]); z = -5.0
    for n, r, h in (('c1000', 8.0, 25.0), ('c4700', 12.5, 40.0), ('c1f', 17.5, 52.0)):
        nd = m.node(n, bak='variant'); m.legg(boks(2 * r + 6, 2.2, 2 * r + 6, r * 0.7, 0.7, 1, 5, y=Y0 - 0.2, z=z), 'plast_svart', nd); y = Y0 + 2.0
        omslag(m, f'kond_{n}', ringsett(sirkel(r, 44), [(y, 0.95), (y + 0.7, 1), (y + 2.6, 1), (y + 3.3, 0.955), (y + 4.0, 0.955), (y + 4.8, 1), (y + h - 1.0, 1), (y + h, 0.94)]), lambda g: g.flytt(0, 0, z), nd)
        m.legg(dreie([(r * 0.95, h - 0.3), (r * 0.86, h - 0.05, 0.3), (r * 0.80, h - 0.5, 0.2), (0, h - 0.45)], 40).flytt(0, y, z), 'alu_folie', nd)
        for a in (0, 120, 240):
            m.legg(boks(r * 0.62, 0.1, 0.5, 0.1, 0.02, 1, 1, y=y + h - 0.47, x=r * 0.32).roter('y', a).flytt(0, 0, z), 'spor', nd)
    for s in (-1, 1):
        baand(m, [(s * 9, z), (s * 38, 3)], 4.4)
    return m


def ldr():
    """Fotomotstand (CdS) vippet mot lyset."""
    m = Modell('ldr'); sokkel(m, 'ldr', 104, 52, [('a', -42, 2, 'plast_svart'), ('b', 42, 2, 'plast_svart')]); z = -4.0
    p = Panel(m, (0, Y0 + 15, z), 32)
    p.legg(dreie([(0, -1.6), (8.0, -1.6, 0.6), (8.3, -0.9), (8.3, 1.0, 0.5), (7.7, 1.4)], 40), 'keramikk_ru')
    p.folie('ldr_flate', sirkel(7.75, 40), y=1.0, h=0.4, b=0.05, mat='trykk:ldr_flate')
    p.legg(dreie([(8.3, 0.2), (8.2, 1.3, 0.4), (7.2, 2.0, 1.5), (0, 2.25)], 40), 'glass'); p.anker('lys', 0, 3, 0)
    for s in (-1, 1):
        a = p.pkt(s * 4.4, -1.6, 0); b = p.pkt(s * 4.6, -6, 0); m.legg(ror(bane([a, (*b, 2), (s * 12, Y0 + 5.5, z, 3), (s * 17, Y0 + 5.2, z)]), 0.42, 8), 'fortinnet'); loddestift(m, s * 18, z, 7.4); baand(m, [(s * 18, z), (s * 38, 0)], 4.4)
    return m


def foelerhode(m, y, W, D, H, sx, fb):
    """Isolert hode på en føler: to polskruer på toppen."""
    m.legg(boks(W, H, D, 5, 1.6, 2, 5, y=y), 'plast_svart')
    for s, k in ((-1, 'a'), (1, 'b')):
        stolpe(m, s * sx, 0, 'plast_svart' if s < 0 else fb, k, y + H)


def termistor():
    """NTC-perle i spissen av et tynt stålrør, med to polskruer på hodet. Kan stå i væske."""
    m = Modell('termistor', benk=False, ligger=True)
    m.legg(dreie([(0, 0), (1.5, 0.3, 1.0, 4), (2.0, 2.6, 1.6, 3), (1.9, 6.4), (1.6, 6.8)], 20), 'epoksy')
    m.legg(dreie([(1.5, 5.8), (2.05, 6.2, 0.3), (2.05, 112), (1.0, 112)], 20), 'staal')
    m.legg(dreie([(2.2, 106), (3.6, 107, 0.8), (4.6, 120, 1), (2, 121)], 24), 'gummi')
    foelerhode(m, 118, 38, 18, 20, 9.5, 'plast_svart')
    p = Panel(m, (0, 128, 9), 90); p.folie('termistor_front', rekt(30, 15, 0.5, 1), y=0.03, h=0.02, b=0, mat='merke:termistor_front')
    m.anker('spiss', 0, 0, 0, (0, -1, 0))
    return m


# ------------------------------------------------------------------ brytere

def bryter():
    """Knivbryter: kobberblad på hengsel, fjærende kjeft, isolert håndtak."""
    m = Modell('bryter'); sokkel(m, 'bryter', 118, 54, [('a', -49, 2, 'plast_svart'), ('b', 49, 2, 'plast_svart')]); z, y, hx, kx = -4.0, Y0 + 12.0, -25.0, 9.0
    for x in (hx, kx):
        m.legg(boks(17, 3.4, 16, 2, 0.7, 1, 3, y=Y0 - 0.2, x=x, z=z), 'bakelitt')
    for t in (-1, 1):
        o = rundet([(-5.4, 0, 0.3), (5.4, 0, 0.3), (5.0, 11, 4.6, 6), (-5.0, 11, 4.6, 6)], True); g = prisme(np.stack([o[:, 0], -o[:, 1]], 1), 1.1, 0.25, 1, fri=True, ao_bunn=1).roter('x', 90); m.legg(g.flytt(hx, Y0 + 3.2, z + t * 1.7 - 0.55), 'messing')
        P = bane([(kx, Y0 + 3.2, z + t * 1.5), (kx, y - 2, z + t * 1.45, 4), (kx, y + 2.0, z + t * 0.95, 3), (kx, y + 6.6, z + t * 2.6)], q=1.4); m.legg(ror(P, 1, omriss=rekt(0.7, 9.0, 0.2, 1)), 'messing')
    m.legg(boks(11, 1.0, 9, 0.8, 0.2, 1, 1, y=Y0 + 3.0, x=hx, z=z), 'messing'); m.legg(boks(11, 1.0, 9, 0.8, 0.2, 1, 1, y=Y0 + 3.0, x=kx, z=z), 'messing')
    m.legg(ror([(hx, y, z - 4.4), (hx, y, z + 4.4)], 1.7, 14), 'staal'); m.legg(mutter_(6.4, 2.2, 0.3).rett((0, 0, 1)).flytt(hx, y, z + 2.4), 'staal')
    baand(m, [(-45, 0), (hx - 4, z)], 5.4); baand(m, [(kx + 5, z), (45, 0)], 5.4)
    nd = m.node('blad', (hx, y, z), (0, 0, 1), bak='fri')
    o = rundet([(-5.6, -4.8, 4.7, 5), (kx - hx + 11, -4.6, 0.8), (kx - hx + 11, 4.6, 0.8), (-5.6, 4.8, 4.7, 5)], True); g = prisme(o, 1.5, 0.25, 1, y=-0.75, fri=True, ao_bunn=1).roter('x', 90); m.legg(g.flytt(hx, y, z), 'kobber', nd)
    m.legg(dreie([(0, 8.5), (3.4, 8.5), (5.2, 10, 1.2), (4.5, 17, 6), (5.6, 28, 5), (4.8, 33.4, 3), (0, 34.6)], 30).rett((1, 0, 0)).skaler(1, 1, 0.9).flytt(kx, y, z * 1.0 - 0 * z), 'plast_roed', nd)
    m.anker('hendel', kx + 26, y, z)
    return m


def trykknapp():
    m = Modell('trykknapp'); sokkel(m, 'trykknapp', 104, 58, [('a', -42, 4, 'plast_svart'), ('b', 42, 4, 'plast_svart')]); z = -5.0
    m.legg(dreie([(18, 0), (18, 5.4, 1.4), (15.6, 7.4, 0.8), (12.2, 7.6), (12.2, 0)], 48).flytt(0, Y0 - 0.2, z), 'plast_svart')
    m.legg(dreie([(14.4, 7.0), (14.4, 8.4, 0.5), (12.8, 9.4, 0.6), (11.8, 9.2), (11.8, 4)], 48).flytt(0, Y0, z), 'krom')
    nd = m.node('knapp', (0, Y0, z), slag=0.0034); m.legg(dreie([(11.4, 2), (11.4, 12.2, 1.6, 4), (8.6, 13.6, 6, 4), (0, 14.4)], 48).flytt(0, Y0, z), 'plast_roed', nd); m.anker('knapp', 0, Y0 + 14.4, z)
    for s in (-1, 1):
        baand(m, [(s * 15, z), (s * 38, 2)], 5)
    return m


def vendebryter():
    """Dreiearm fra felleskontakten til a (bak) eller b (foran)."""
    m = Modell('vendebryter'); sokkel(m, 'vendebryter', 118, 76, [('felles', -49, 0, 'plast_groenn'), ('a', 49, -20, 'plast_svart'), ('b', 49, 20, 'plast_svart')]); px, L, v = -22.0, 40.0, math.radians(24)
    baand(m, [(-45, 0), (px, 0)], 6); y = Y0 + 4.2
    m.legg(dreie([(6.6, 0), (6.6, 3.4, 0.5), (4, 3.6)], 28).flytt(px, Y0, 0), 'messing')
    for s in (-1, 1):
        cx, cz = px + L * math.cos(v), s * L * math.sin(v); m.legg(dreie([(6.2, 0), (6.2, 1.8, 0.4), (5.4, 2.6, 0.8), (4.6, 3.9, 2, 4), (0, 4.4)], 30).flytt(cx, Y0, cz), 'messing'); baand(m, [(cx, cz), (45, s * 20)], 5)
        m.legg(dreie([(2.6, 0), (2.6, 7, 0.8), (0, 7.4)], 16).flytt(px + (L - 1) * math.cos(v * 1.42), Y0, s * L * math.sin(v * 1.42)), 'nikkel')
    nd = m.node('arm', (px, y, 0), (0, 1, 0), vinkel=v, bak='fri')
    P = bane([(px - 9, y, 0), (px + 16, y + 0.2, 0, 14), (px + 31, y + 2.0, 0, 10), (px + L, y + 0.5, 0, 5), (px + L + 6, y + 2.2, 0)], q=1.6)
    m.legg(ror(P, 1, omriss=rekt(9.0, 0.9, 0.3, 2) if abs(rammer(P)[1][0][1]) < 0.5 else rekt(0.9, 9.0, 0.3, 2)), 'messing', nd)
    m.legg(dreie([(0, 0), (4.8, 0.6), (4.8, 1.6, 0.4), (3.2, 2), (3.2, 5.2, 0.5), (0, 5.6)], 24).flytt(px, y, 0), 'nikkel', nd); m.legg(mutter_(8.4, 3.2, 0.4).flytt(px, y + 1.6, 0), 'messing', nd)
    m.legg(dreie([(2.6, 1.4), (3.6, 4, 1), (3.4, 9, 3), (6.8, 14.5, 3), (7.2, 19, 3), (4.5, 22, 2.5), (0, 22.6)], 36).flytt(px + 27, y, 0), 'plast_svart', nd)
    m.anker('hendel', px + 27, y + 18, 0)
    return m


# ------------------------------------------------------------------ motor, propell, summer

def motorboks(m, x, y, z0, z1, r, navn):
    """Likestrømsmotor i stålboks langs z. Aksel og nav hører til den som bruker den."""
    n = 48; L = z1 - z0
    omslag(m, navn, ringsett(sirkel(r, n), [(0, 0.955), (0.8, 1), (L - 1.6, 1), (L - 0.4, 0.95)]), lambda g: g.rett((0, 0, 1)).roter('z', 0, (0, 0, 0)).flytt(x, y, z0))
    def l(g, mat):
        m.legg(g.rett((0, 0, 1)).flytt(x, y, z1), mat)
    l(dreie([(r * 0.95, -0.4), (r * 0.80, 0.1, 0.4), (r * 0.42, 0.15), (r * 0.36, 0.9, 0.5), (r * 0.34, 3.0, 0.5), (2.2, 3.1), (1.4, 2.6)], n), 'staal'); l(dreie([(3.4, 3.0), (3.4, 4.0, 0.4), (1.3, 4.1)], 24), 'messing')
    for a in (30, 150, 270):
        c, s = math.cos(math.radians(a)) * r * 0.62, math.sin(math.radians(a)) * r * 0.62; m.legg(dreie([(2.0, 0.02), (0, 0.03)], 14).rett((0, 0, 1)).flytt(x + c, y + s, z1 + 0.13), 'moerke')
    m.legg(dreie([(r * 0.96, -0.6), (r * 0.93, 1.6, 0.6), (r * 0.5, 2.0), (r * 0.36, 3.6, 0.6), (0, 3.8)], n).rett((0, 0, -1)).flytt(x, y, z0), 'plast_svart')
    for s in (-1, 1):
        m.legg(boks(3.0, 0.5, 6.4, 0.6, 0.15, 1, 2, y=-0.25).flytt(x + s * 5, y + 2.0, z0 - 3.6), 'messing')


def elmotor():
    """Likestrømsmotor 1,5–6 V i vugge, akselen peker mot betrakteren (+z). + rpm er mot klokka sett forfra."""
    m = Modell('elmotor'); sokkel(m, 'elmotor', 104, 62, [('minus', -42, 14, 'plast_svart'), ('pluss', 42, 14, 'plast_roed')]); y, r = Y0 + 37.0, 16.0
    v = boks(38, 27, 34, 4, 1.4, 2, 4, y=Y0 - 0.3, z=-6); h = dreie([(0, -40), (r + 0.25, -40), (r + 0.25, 40), (0, 40)], 56).rett((0, 0, 1)).flytt(0, y, -6); m.legg(boolsk(v, h), 'plast_svart')
    motorboks(m, 0, y, -28, 14, r, 'elmotor')
    # stålbøyle over motoren
    t = np.linspace(math.radians(-24), math.radians(204), 30); R = []
    for a in t:
        R.append(np.array([((r + d) * math.cos(a), y + (r + d) * math.sin(a), -6 + z) for d, z in ((0.1, -5), (0.9, -5), (0.9, 5), (0.1, 5))]))
    g = loft(R, True, True); m.legg(g if flatenormaler(g)[1] @ A(math.cos(t[0]), math.sin(t[0]), 0) > 0 else g.snu(), 'nikkel')
    for s in (-1, 1):
        m.legg(boks(1.0, 5, 10, 0.4, 0.2, 1, 1, y=y - 11.4, x=s * (r - 0.2), z=-6), 'nikkel'); m.skru((s * 19.1, Y0 + 14, -6), (s, 0, 0), 2.6, 1.6)
        m.legg(ror(spline([(s * 5, y + 2, -34.2), (s * 9, y - 2, -38.5), (s * 22, y - 18, -33), (s * 27, Y0 + 5, -18), (s * 34, Y0 + 1.6, 2), (s * 40, Y0 + 1.5, 11)], 9), 0.95, 8), 'kabel_roed' if s > 0 else 'ledning')
    nd = m.node('aksel', (0, y, 14), (0, 0, 1)); m.legg(ror([(0, y, 12), (0, y, 46)], 1.15, 14), 'staal', nd)
    m.legg(dreie([(1.2, 0), (4.3, 0, 0.5), (4.3, 9, 0.8), (3.0, 10.4, 0.5), (3.0, 16), (1.2, 16)], 28).rett((0, 0, 1)).flytt(0, y, 23), 'plast_hvit', nd); m.legg(boks(1.6, 0.3, 8, 0.4, 0.05, 1, 1).flytt(0, y + 4.2, 27.6), 'plast_roed', nd); m.legg(dreie([(1.0, 0), (1.0, 0.4), (0, 0.4)], 10).rett((1, 0, 0)).flytt(4.1, y, 27.6), 'staal', nd)
    m.anker('aksel', 0, y, 41, (0, 0, 1))
    return m


PR = 46.0  # propellens radius


def propell():
    """Trebladet propell i xy-planet med navet i origo og akselretning +z. Kjøretiden legger den flatt når den er løs."""
    m = Modell('propell', benk=False); y = 0.0; nd = m.node('rotor', (0, y, 0), (0, 0, 1)); blad = []
    rs = np.array([4.5, 8, 13, 19, 26, 33, 39, 43, 45.2, PR]); kord = np.interp(rs, [4.5, 13, 24, 34, 42, 45, PR], [7, 13, 18.5, 18.5, 13.5, 7.5, 1.2]); pitch = np.interp(rs, [4.5, PR], [48, 17]); tykk = np.interp(rs, [4.5, 20, PR], [2.6, 1.5, 0.7]); fei = np.interp(rs, [4.5, 30, PR], [0, 1.0, -3.0])
    q = np.array([(0.5, 0.0), (0.42, 0.16), (0.22, 0.42), (-0.08, 0.5), (-0.34, 0.26), (-0.5, 0.0), (-0.34, -0.12), (0, -0.2), (0.3, -0.14)])
    for r, c, p, s in zip(rs, kord, pitch, fei):
        blad.append([round(r / 1000, 4), round(-s / r, 4), round(c * math.cos(math.radians(p)) / r / 2, 4)])
    for i in range(3):
        R = []
        for r, c, p, t, s in zip(rs, kord, pitch, tykk, fei):
            a = math.radians(p); u = q[:, 0] * c + s; w = q[:, 1] * t; R.append(np.stack([u * math.cos(a) - w * math.sin(a), np.full(len(q), r), u * math.sin(a) + w * math.cos(a)], 1))
        g = loft(R, True, True); g = g if flatenormaler(g)[0] @ (g.v[g.f[0][0]] - A(0, g.v[g.f[0][0]][1], 0)) > 0 else g.snu(); m.legg(g.roter('z', 120 * i).flytt(0, y, 0), 'plast_propell', nd)
    nav = m.node('nav', (0, y, 0), (0, 0, 1))
    m.legg(dreie([(1.3, -6), (6.4, -6, 0.7), (6.4, 4, 2.4, 5), (4.6, 7.2, 3, 5), (0, 8.4)], 36).rett((0, 0, 1)).flytt(0, y, 0), 'plast_propell', nav); m.legg(dreie([(1.9, 8.3), (1.9, 8.9, 0.4), (0, 9)], 14).rett((0, 0, 1)).flytt(0, y, 0), 'staal', nav)
    m.noder['rotor']['ekstra']['blad'] = blad; m.anker('nav', 0, y, 0, (0, 0, 1))
    return m


def summer():
    m = Modell('summer'); sokkel(m, 'summer', 104, 58, [('minus', -42, 5, 'plast_svart'), ('pluss', 42, 5, 'plast_roed')]); z = -5.0
    m.legg(dreie([(15.6, 0), (15.6, 1, 0.3), (15, 1.2), (15, 14.6, 1.4, 4), (6, 15.2), (3.4, 14.4, 1), (3.0, 11)], 56).flytt(0, Y0, z), 'plast_svart'); m.legg(dreie([(0, 11), (3.1, 11)], 24).snu().flytt(0, Y0, z), 'membran')
    m.folie('summer_merke', sirkel(14, 40), (0, Y0 + 15.25, z), None, 0.02, 0, mat='merke:summer_merke', hull=[sirkel(4, 24)])
    for s in (-1, 1):
        o = rekt(13, 9, 4, 5, s * 19, 0); m.legg(plate(o, [sirkel(1.9, 16, s * 20.5, 0)], 2.4, 0.5, 1, y=Y0 - 0.1).flytt(0, 0, z), 'plast_svart'); m.skru((s * 20.5, Y0 + 2.2, z), r=2.6, h=1.4)
        kabel(m, [(s * 13, Y0 + 2.4, z + 7.5), (s * 21, Y0 + 1.6, z + 12), (s * 32, Y0 + 1.5, 6), (s * 40, Y0 + 1.5, 4)], 'kabel_roed' if s > 0 else 'ledning')
    return m


# ------------------------------------------------------------------ magnetisme

def spole():
    """Spole med plastsnelle og jernkjerne som stikker ut til høyre. To viklinger: 200 (tykk tråd) og 600 (tynn)."""
    m = Modell('spole'); sokkel(m, 'spole', 116, 78, [('a', -46, 28, 'plast_svart'), ('b', 46, 28, 'plast_svart')]); y, z = Y0 + 32.0, -9.0
    for s in (-1, 1):
        o = rundet([(z - 29, Y0 - 0.4, 0.5), (z + 29, Y0 - 0.4, 0.5), (z + 29, y + 28, 6, 5), (z - 29, y + 28, 6, 5)], True); H = sirkel(8.3, 28, z, -y)
        g = plate(np.stack([o[:, 0], -o[:, 1]], 1), [H], 4, 0.8, 1, ao_bunn=1).roter('x', 90).roter('y', 90); m.legg(g.flytt(s * 31 - 2, 0, 0), 'plast_moerk')
        m.legg(plate(rekt(20, 18, 2, 3), [sirkel(1.9, 14, s * 3.5, 0)], 3, 0.6, 1, y=Y0 - 0.2).flytt(s * 41, 0, z), 'plast_moerk'); m.skru((s * 44.5, Y0 + 2.7, z), r=3, h=1.7)
    for n, r, mat in (('v200', 17.5, 'lakktraad_grov'), ('v600', 24.0, 'lakktraad')):
        nd = m.node(n, bak='variant'); rr = dreie([(9.2, -29), (r, -28.9, 0.8), (r + 0.25, 0), (r, 28.9, 0.8), (9.2, 29)], 64); m.legg(rr.rett((1, 0, 0)).flytt(0, y, z), mat, nd); w = 0.75 if n == 'v200' else 0.4
        for s in (-1, 1):
            m.legg(ror(spline([(s * 27.6, y - r * 0.55, z + r * 0.83), (s * 27.2, y - r * 0.9, z + r + 2), (s * 31, Y0 + 6, z + 29), (s * 38, Y0 + 2, 24), (s * 44, Y0 + 1.5, 26.5)], 9), w, 8), 'lakktraad_glatt', nd)
    nd = m.node('kjerne'); m.legg(dreie([(0, -42), (7.6, -42, 0.8), (7.6, 72, 0.8), (0, 72)], 40).rett((1, 0, 0)).flytt(0, y, z), 'jernkjerne', nd); m.legg(dreie([(7.4, -36), (11, -36, 0.5), (11, -33.4, 0.5), (7.4, -33.4)], 36).rett((1, 0, 0)).flytt(0, y, z), 'staal', nd)
    m.legg(dreie([(8.4, 32.9), (8.25, 0), (8.4, -32.9)], 28).snu().rett((1, 0, 0)).flytt(0, y, z), 'plast_moerk')
    p = Panel(m, (0, y + 17, z + 29.03), 90)
    for s in (-1, 1):
        m.folie(f'spole_flens', rekt(26, 10, 0.5, 1), (s * 33.05, y + 20.5, z), lambda g, s=s: g.roter('x', 90).roter('y', 90 * s), 0.02, 0, mat='merke:spole_flens')
    m.anker('kjerne', 72, y, z, (1, 0, 0))
    return m


def kompass():
    """Skolekompass Ø56 i messinghus."""
    m = Modell('kompass')
    m.legg(dreie([(0, 0), (25, 0), (27.4, 0.6, 0.8), (28, 3, 1), (28, 11.4, 1.0), (27, 12.8, 0.8), (25.6, 13, 0.4), (25.2, 12.2), (25.2, 3)], 72), 'messing')
    m.folie('kompass', sirkel(25.3, 64), (0, 3.0, 0), None, 0.3, 0.02, mat='trykk:kompass')
    m.legg(dreie([(1.7, 3.3), (0.9, 4.2, 0.4), (0.32, 7.6), (0, 8.4)], 16), 'messing')
    nd = m.node('naal', (0, 7.8, 0), (0, 1, 0))
    for s, mat in ((-1, 'naal_roed'), (1, 'naal_staal')):  # nordenden peker mot −z
        o = np.array([(2.9, 0), (0, 21.5), (-2.9, 0)]) * [1, s]; V = [(p[0], h, p[1]) for h in (7.65, 8.0) for p in o] + [(0, 8.35, 0), (0, 8.35, s * 19)]
        g = prisme(omlop(rundet([(3.0, 0), (0.25, s * 21.4), (-0.25, s * 21.4), (-3.0, 0)], True)), 0.45, 0.1, 1, y=7.6, ao_bunn=1); m.legg(g, mat, nd)
    m.legg(dreie([(2.5, 7.4), (2.5, 8.6, 0.4), (1.4, 9.4, 0.4), (0, 9.7)], 24), 'messing', nd)
    m.legg(dreie([(25.2, 11.6), (24, 12.1, 2), (0, 12.5)], 64), 'glass'); m.anker('naal', 0, 8, 0)
    return m


def binders():
    """Lav skål. Bindersene er ett nett (noden klips) som kjøretiden strør i skåla og henger på elektromagneten."""
    m = Modell('binders')
    m.legg(dreie([(0, 1.0), (30, 1.0), (32, 0), (36, 0), (37.6, 1.2, 1), (45, 15.5, 6), (47.4, 19.4, 0.6), (47.0, 20.4, 0.6), (45.6, 20, 0.6), (43.2, 15.6, 6), (36.2, 3.2, 3), (0, 2.6)], 64), 'porselen')
    nd = m.node('klips', bak='fri'); r = 0.5
    P = bane([(-1.0, -11.0, 0), (-1.0 - 0.0, 9.0, 0, 0.1), (-1.0, 12.6, 0, 2.55), (4.0, 12.6, 0.1, 2.55), (4.0, -13.2, 0.3, 3.2), (-2.6, -13.2, 0.9, 3.2), (-2.6, 16.4, 0.8, 3.9), (5.4 - 0.2, 16.4, 0.4, 3.9), (5.2, -9.0, 0.0)], q=0.75)
    P[:, 0] -= 1.2; P[:, 1] -= 1.5; m.legg(ror(P, r, 6), 'binders', nd); m.anker('topp', 0, 16, 0)
    return m


# ------------------------------------------------------------------ varme

def varmespiral():
    """Dyppkoker: kanthaltråd mellom to stenger i et isolert hode med polskruer."""
    m = Modell('varmespiral', benk=False, ligger=True); R = 11.0; n = 6.5; a = np.linspace(0, 1, int(n * 20))
    P = np.stack([-R * np.cos(a * TAU * n), 4 + 24 * a, R * np.sin(a * TAU * n)], 1)
    P = np.vstack([[(-13.5, 5.5, -1.6), (-12.6, 4.2, -0.8)], P, [(12.6, 28.6, -0.6), (13.5, 30, -1.6)]]); m.legg(ror(P, 0.8, 8), 'gloedetraad')
    for s, y0 in ((-1, 1.6), (1, 26.0)):
        m.legg(dreie([(0, y0), (1.9, y0 + 0.2, 0.5), (1.9, 122)], 18).flytt(s * 13.5, 0, -2.8), 'nikkel'); m.legg(dreie([(2.0, 0), (3.3, 0.3, 0.4), (3.3, 6.7, 0.4), (2.0, 7)], 18).flytt(s * 13.5, y0 + 1.0, -2.8), 'nikkel'); m.legg(dreie([(0.9, 0), (0.9, 1), (0, 1.1)], 10).rett((s, 0, 0)).flytt(s * 16.4, y0 + 4.4, -2.8), 'spor')
        m.legg(dreie([(2.0, 112), (3.4, 113, 0.6), (4.4, 121), (2, 122)], 20).flytt(s * 13.5, 0, -2.8), 'gummi')
    m.legg(boks(33, 3.4, 9, 3, 0.8, 1, 4, y=62, z=-2.8), 'plast_hvit')
    foelerhode(m, 120, 56, 24, 20, 16, 'plast_roed')
    p = Panel(m, (0, 130, 12), 90); p.folie('varmespiral_front', rekt(48, 14, 0.5, 1), y=0.03, h=0.02, b=0, mat='merke:varmespiral_front')
    m.anker('spiral', 0, 16, 0, (0, -1, 0))
    return m


# ------------------------------------------------------------------ plugg

def stabelplugg():
    """4 mm plugg som kan stables: y = 0 er toppen av polskruen, ledningen går ut til siden (+x), og det er en ny hylse øverst."""
    m = Modell('stabelplugg', benk=False)
    m.legg(dreie([(1.1, -17), (1.8, -16.4, 0.3), (1.95, -15), (1.95, 0.2)], 18), 'nikkel')
    for i in range(4):  # fjærlameller
        a = i * 90 + 45; g = ror(bane([(1.8, -14.6, 0), (2.25, -9, 0, 9), (1.8, -3, 0)]), 1, omriss=rekt(0.3, 1.5, 0.1, 1)); m.legg(g.roter('y', a), 'nikkel')
    m.legg(dreie([(2.2, 0.1), (5.0, 0.1, 0.7), (5.4, 6, 1), (5.4, 19, 1), (4.7, 21, 0.8), (2.6, 21), (2.3, 20.2), (2.1, 6)], 30, mod=lambda t, r, y: np.where((8.2 < y < 18) & (r > 5), r - 0.28 * (np.cos(t * 9) > 0.2), r) * 1.0), 'isolasjon')
    m.legg(dreie([(2.05, 20.4), (2.0, 7)], 16), 'messing'); m.legg(dreie([(0, 7.0), (2.0, 7.0)], 14).snu(), 'moerke')
    m.legg(dreie([(4.2, 0), (3.9, 6, 2), (3.0, 9, 1), (2.7, 17, 0.8), (1.6, 17.2)], 22, mod=lambda t, r, y: r - (0.35 if (y > 9.5 and int(y * 0.8) % 2) else 0) + 0 * t).rett((1, 0.18, 0)).flytt(2.2, 9.5, 0), 'isolasjon')
    d = A(1, 0.18, 0); d /= np.linalg.norm(d); e = A(2.2, 9.5, 0) + d * 16.5
    m.anker('kabel', *e, d); m.anker('topp', 0, 21, 0)
    return m


# ------------------------------------------------------------------ til fri elektrokjemi

def _stoy(p, f, s):
    """Glatt støy −1..1 av punkter (n, 3)."""
    q = p * f + s; return (np.sin(q[..., 0] + 1.7 * np.sin(q[..., 1] * 0.9 + s)) + np.sin(q[..., 1] * 1.1 + 1.3 * np.sin(q[..., 2] * 1.05 + 2 * s)) + np.sin(q[..., 2] * 0.95 + 1.5 * np.sin(q[..., 0] * 1.2 - s))) / 3


def frukt():
    """Sitron, appelsin, eple og potet, én node hver. Elektrodene stikkes ned ved x = ±18, der overflaten er 55 mm over benken."""
    m = Modell('frukt'); n = 40
    def kropp(navn, prof, n, akse, form=None):
        g = dreie(prof, n)
        if akse == 'x':
            g = g.rett((1, 0, 0))
        if form:
            g.form(form)
        g.v[:, 1] -= g.v[:, 1].min(); m.folier[f'trykk:{navn}'] = (180.0, 120.0); uv = g.uv.reshape(-1, 2); g.uv = (g.uv - uv.min(0)) / np.maximum(1e-9, uv.max(0) - uv.min(0)); g.ao[:] = 1.0
        m.legg(g, f'trykk:{navn}', m.node(navn, **({} if navn == 'sitron' else {'bak': 'variant'}))); return g
    t = np.linspace(-1, 1, 30)
    # sitron: ellipsoide med spiss i den ene enden og stilkfeste i den andre
    pr = [(max(0.0, 29.0 * math.sqrt(max(0, 1 - q * q)) ** 0.92 + 0.0), q * 38) for q in t]; pr = [(0, -40.5), (3.4, -40.2), (5.6, -38.6), (8.0, -36.6)] + [p for p in pr if -34.5 < p[1] < 33] + [(9.2, 36.4), (6.4, 39.4), (4.2, 43.2), (2.2, 45.0), (0, 45.6)]
    kropp('sitron', pr, n, 'x', lambda p: p * (1 + 0.012 * _stoy(p, 0.09, 1.0))[..., None])
    m.legg(dreie([(0, 0), (2.6, 0), (2.9, 0.8, 0.5), (1.6, 1.4), (0, 1.2)], 14).rett((-1, 0, 0)).flytt(-39.6, 28.9, 0), 'stilk', 'sitron')
    pr = [(36.0 * math.sqrt(max(0, 1 - q * q)), 31 * q) for q in np.sin(t * math.pi / 2)]; pr[-1] = (0, 29.8); pr[-2] = (pr[-2][0], 30.6); kropp('appelsin', pr, n, 'y', lambda p: p * (1 + 0.008 * _stoy(p, 0.07, 3.0))[..., None])
    m.legg(dreie([(0, 61.2), (2.7, 61.0), (3.0, 61.9, 0.5), (1.4, 62.6), (0, 62.3)], 12), 'stilk', 'appelsin')
    v = np.linspace(-math.pi / 2, math.pi / 2, 34); pr = [(max(0, 36.5 * math.cos(a) ** 0.86 * (1 + 0.07 * math.sin(a))), 29.5 * math.sin(a) - 13 * math.exp(-(36.5 * math.cos(a) / 9.5) ** 1.5) * (1 if a > 0 else 0) + (5.5 * math.exp(-(36.5 * math.cos(a) / 9) ** 2) if a < 0 else 0)) for a in v]
    def eple(p):
        a = np.arctan2(p[..., 2], p[..., 0]); k = 1 + 0.022 * np.cos(5 * a + 0.4) * np.clip(-p[..., 1] / 30, 0, 1) + 0.014 * _stoy(p, 0.05, 5.0); q = p.copy(); q[..., 0] *= k; q[..., 2] *= k; return q
    kropp('eple', pr, n, 'y', eple); m.legg(ror(spline([(0, 42, 0), (0.6, 50, 0.4), (2.6, 60, 1.0), (5.2, 65.5, 1.4)], 5), 1.05, 8), 'stilk', 'eple')
    pr = [(28.0 * math.sqrt(max(0, 1 - abs(q) ** 2.5)), 45 * q) for q in np.sin(t * math.pi / 2)]
    kropp('potet', pr, n, 'x', lambda p: np.stack([p[..., 0], p[..., 1] * (1 + 0.075 * _stoy(p, 0.055, 2.2)) + 1.6 * np.sin(p[..., 0] / 21), p[..., 2] * (1.12 + 0.09 * _stoy(p, 0.05, 7.0))], -1))
    for x, k in ((-18, 'hull1'), (18, 'hull2')):
        m.anker(k, x, 55, 0)
    return m


def elektrodeholder():
    """Lokk til begerglass med to gjennomføringer. Elektroden klemmes med fingerskrue."""
    m = Modell('elektrodeholder', benk=False); R = 52.0
    hull = [rekt(18.5, 6.4, 1.2, 2, s * 14.5, 0) for s in (-1, 1)] + [sirkel(4.0, 18, 0, 30)]
    m.legg(plate(sirkel(R, 72), hull, 6.0, 0.9, 2, y=0), 'plast_moerk')
    for s, f in ((-1, 'plast_svart'), (1, 'plast_roed')):
        x = s * 14.5; m.legg(plate(rekt(25, 17, 2.4, 3, x, -1), [rekt(17.4, 3.0, 0.6, 2, x, 0)], 13, 0.9, 2, y=5.8), f)
        m.legg(ror([(x, 13, 6.4), (x, 13, 16)], 1.9, 12), 'messing')
        m.legg(dreie([(0, 0), (5.6, 0, 0.6), (5.6, 6.4, 0.8), (0, 6.6)], 54, mod=lambda t, r, h: np.where((r > 5.4), r - 0.42 * (np.cos(t * 18) > 0.1), r) * 1.0).rett((0, 0, 1)).flytt(x, 13, 12), 'messing')
        m.anker('a' if s < 0 else 'b', x, 6, 0)
    m.folie('elektrodeholder', rekt(60, 12, 1, 2), (0, 6.0, 30), None, 0.02, 0, mat='merke:elektrodeholder', hull=[sirkel(5.0, 18)])
    m.anker('bunn', 0, 0, 0, (0, -1, 0))
    return m


ALLE = [stabelplugg, batteri, solcelle, haandgenerator, motstand, skyvemotstand, led, diode, sikring, kondensator, ldr, termistor, bryter, trykknapp, vendebryter, elmotor, propell, summer, spole, kompass, binders, varmespiral, frukt, elektrodeholder]
