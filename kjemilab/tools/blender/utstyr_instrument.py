"""Vekt, termometer, pH-meter og andre måleinstrumenter. Mål i mm."""
import math
import numpy as np
from utstyr_felles import *
from utstyr_varme import nettkabel


def fot(m, x, z, h=4, r=8, mat='gummi'):
    m.legg(dreie([(0, 0), (r * 0.9, 0), (r, 1.2, 0.9), (r * 0.86, h)], 20).flytt(x, 0, z), mat)


def vekt():
    """Toppvekt 0,01 g med stålskål 150×128 og skrått panel."""
    m = Modell('vekt'); W = 204
    m.legg(sidehus([(-110, 5, 3), (-113, 17, 1), (117, 17, 1), (114, 5, 3)], W - 4, 3.0, 2, laas=(1,)), 'plast_moerk')
    m.legg(sidehus([(-114, 17.8, 1), (-113, 46, 12), (34, 51, 14), (112, 27, 10), (118, 17.8, 2)], W, 7.0, 3), 'plast_lys')
    for x in (-82, 82):
        fot(m, x, 92)
        # stilleskruer bak
        m.legg(knott(10, 6, 24, 0.7, 0.8, 1).flytt(x, 0.4, -88), 'plast_svart'); fot(m, x, -88, 2, 7)
    zc = -36
    # krage, tapp og skål
    m.legg(dreie([(30, 47), (30, 50.6, 1), (13, 50.8), (13, 47)], 36).flytt(0, 0, zc), 'plast_moerk')
    m.legg(dreie([(6, 48), (6, 59)], 16).flytt(0, 0, zc), 'staal')
    O = lambda d: rekt(152 - 2 * d, 130 - 2 * d, 12 - min(d, 6), 6)
    def r(d, y):
        q = O(d); return np.stack([q[:, 0], np.full(len(q), y), q[:, 1]], 1)
    m.legg(loft([r(1.1, 55.2), r(0.3, 55.0), r(0, 55.4), r(0, 60.4), r(0.5, 61.7), r(1.7, 62.2), r(5.5, 62.2)], False, False, 'boks'), 'staal_borstet')
    m.legg(loft([r(5.5, 62.2), r(6, 62.2)], False, True, 'boks:x'), 'staal_borstet')
    m.legg(loft([r(1.1, 55.2), r(1.2, 61)], False, True, 'boks').snu(), 'staal_borstet')
    # panel
    a = math.degrees(math.atan2(22, 74)); p = Panel(m, (0, 37.6, 78), a)
    p.folie('vekt', rekt(178, 60, 6, 4), y=-0.3, h=0.8, b=0.25, hull=[rekt(92, 32, 2, 2, -30, -6)])
    p.skjerm('vekt', 92.4, 32.4, -30, -6, y=0.05)
    for i, (x, z) in enumerate(((38, -14), (66, -14), (38, 6), (66, 6))):
        p.legg(prisme(rekt(22, 12, 5.5, 5), 1.0, 0.45, 2, bunn=False).flytt(x, 0.3, z), 'plast_graa' if i else 'plast_blaa')
    p.folie('vekt_taster', rekt(54, 36, 1, 1, 52, -4), y=1.12, h=0.02, b=0, mat='merke:vekt_taster')
    p.anker('tara', 38, 1.4, -14)
    # libelle
    m.legg(dreie([(6.5, 0), (6.5, 1.2, 0.5), (5, 1.4), (4.8, 0.6)], 24).flytt(78, 45.6, -92), 'krom')
    m.legg(dreie([(5, 0.5), (3.5, 1.1), (0, 1.35)], 24).flytt(78, 45.6, -92), 'libelle')
    nettkabel(m, 50, 24, -112)
    m.anker('skal', 0, 62.2, zc)
    return m


T0, TK, TB = 62.0, 1.75, 8.0  # y(-10 °C), mm per grad, kulens sentrum


def termometer():
    """Væsketermometer −10–110 °C, 305 mm, rød sprit, emaljestripe bak."""
    m = Modell('termometer', benk=False, ligger=True); R = 3.3; L = 305
    m.legg(dreie([(0, 0), (1.6, 0.25), (2.5, 1.6, 1.5), (2.7, 6), (2.7, 14.5, 3), (R, 19, 3), (R, L - 3.2, 3.1, 5), (0, L)], 32), 'glass')
    # emaljestripe som en smal bue inne i glasset
    t = np.linspace(math.radians(205), math.radians(335), 9); ri = 2.35
    Rr = [np.stack([ri * np.cos(t), np.full(9, y), ri * np.sin(t)], 1) for y in (24, L - 8)]
    m.legg(loft(Rr, lukket=False).snu(), 'emalje')
    m.legg(dreie([(0, 1.1), (1.4, 1.3), (2.0, 2.4, 1), (2.05, 13), (1.2, 16, 1.5), (0.75, 18)], 20), 'sprit')
    nd = m.node('soyle', (0, 17.5, 0), None, y10=T0 / 1000, k=TK / 1000)
    m.legg(dreie([(0.75, 17.5), (0.75, 18.5), (0, 18.5)], 14), 'sprit', nd)
    m.legg(dreie([(0.42, 18), (0.42, L - 12)], 10), 'kapillar')
    # trykt skala på glassets forside: x = bue
    t = np.linspace(math.radians(35), math.radians(145), 13); rs = R + 0.02; y0, y1 = 48, 280
    Rr = [np.stack([rs * np.cos(t), np.full(13, y), rs * np.sin(t)], 1) for y in (y0, y1)]
    g = loft(Rr, lukket=False); P = g.v[np.maximum(g.f, 0)]
    an = np.arctan2(P[..., 2], P[..., 0]); g.uv[..., 0] = (math.radians(145) - an) / math.radians(110); g.uv[..., 1] = (P[..., 1] - y0) / (y1 - y0)
    m.folier['merke:termometer'] = (rs * math.radians(110), y1 - y0); m.legg(g, 'merke:termometer')
    m.anker('kule', 0, 7, 0, (0, -1, 0)); m.anker('topp', 0, L, 0)
    return m


def bnc(m, x, y, z, retn=(0, 0, -1)):
    m.legg(dreie([(8, 0), (8, 1.4, 0.3), (6.4, 1.6), (6.4, 5), (5.0, 5.4), (5.0, 13, 0.4), (4.1, 13), (4.1, 6), (0, 6)], 28).rett(retn).flytt(x, y, z), 'nikkel')


def phmeter():
    """Bordmodell med stor LCD. BNC-kontakt bak til elektroden."""
    m = Modell('phmeter'); W = 168
    m.legg(sidehus([(-84, 4, 3), (-87, 15, 1), (87, 15, 1), (84, 4, 3)], W - 5, 3.0, 2, laas=(1,)), 'plast_moerk')
    m.legg(sidehus([(-88, 15.8, 1), (-84, 60, 10), (-62, 62, 10), (84, 27, 8), (88, 15.8, 2)], W, 8.0, 3), 'plast_lys')
    for x in (-62, 62):
        fot(m, x, -66); fot(m, x, 66)
    a = math.degrees(math.atan2(35, 146)); p = Panel(m, (0, 44.9, 10.2), a)
    p.folie('phmeter', rekt(146, 124, 7, 5), y=-0.3, h=0.8, b=0.25, hull=[rekt(118, 56, 3, 3, 0, -24)])
    p.skjerm('phmeter', 118.4, 56.4, 0, -24, y=0.05)
    xs = (-48, -16, 16, 48)
    for i, x in enumerate(xs):
        p.legg(prisme(rekt(24, 13, 6, 5), 0.9, 0.4, 2, bunn=False).flytt(x, 0.3, 30), 'plast_graa' if i else 'plast_blaa')
    p.folie('phmeter_taster', rekt(124, 16, 1, 1, 0, 30), y=1.02, h=0.02, b=0, mat='merke:phmeter_taster')
    bnc(m, -40, 40, -86.6); bnc(m, -8, 40, -86.6)
    m.legg(dreie([(4.5, 0), (4.5, 0.8, 0.3), (2.6, 0.9), (2.6, 0.2), (0, 0.2)], 20).rett((0, 0, -1)).flytt(24, 40, -86.6), 'plast_svart')
    nettkabel(m, 56, 34, -86)
    m.anker('kabel', -40, 40, -99, (0, 0, -1))
    return m


def temperatursensor():
    """Stikktermometer: rustfri føler Ø4 og hode med LCD mot +z."""
    m = Modell('temperatursensor', benk=False, ligger=True)
    m.legg(dreie([(0, 0), (0.5, 0.2), (2.0, 6.5, 1), (2.0, 119)], 18), 'staal_borstet')
    m.legg(dreie([(2.0, 112), (4.4, 113, 0.6), (5.6, 121, 2), (6.4, 124), (0, 124)], 22), 'plast_moerk')
    m.legg(boks(27, 80, 13, 6, 2.6, 3, 5, y=122), 'plast_lys')
    m.legg(boks(27.4, 1.0, 13.4, 6.2, 0.3, 1, 5, y=133), 'plast_moerk')
    m.legg(dreie([(4, 0), (4, 5, 1.2), (0, 5)], 18).flytt(0, 201.4, 0), 'plast_moerk')
    p = Panel(m, (0, 168, 6.5), 90)
    p.folie('temperatursensor', rekt(22, 46, 3, 3, 0, -2), y=-0.2, h=0.6, b=0.2, hull=[rekt(18, 13, 1, 2, 0, -14)])
    p.skjerm('temperatursensor', 18.3, 13.3, 0, -14, y=0.0)
    for z, c in ((3, 'plast_blaa'), (13, 'plast_graa')):
        p.legg(dreie([(3.6, 0), (3.6, 0.9, 0.5), (0, 1.1)], 22).flytt(0, 0.3, z), c)
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 165, 0)
    return m


def phelektrode():
    """Kombinert glasselektrode Ø12, 160 mm. Kulemembran nederst, blå hette og kabel øverst."""
    m = Modell('phelektrode', benk=False, ligger=True)
    m.legg(dreie([(0, 1.5), (2.4, 2.0), (4.2, 4.2, 2.2, 4), (4.3, 8, 2), (3.4, 11.4, 1.5), (6, 14.5, 2), (6, 112)], 32), 'glass')
    m.legg(dreie([(0, 2.1), (2.2, 2.6), (3.7, 4.4, 1.8, 4), (3.8, 7.8, 1.6), (2.6, 11.4, 1.2), (2.4, 14), (2.4, 104), (0, 104)], 20), 'elektrolytt')
    m.legg(ror([(0, 6, 0), (0, 110, 0)], 0.45, 8), 'solv')
    m.legg(dreie([(0, 18), (0.95, 18.4), (0.95, 52), (0, 52.4)], 12).flytt(3.8, 0, 0), 'solvklorid')
    m.legg(ror([(3.8, 50, 0), (3.8, 110, 0)], 0.35, 8), 'solv')
    # beskyttelseskrage med tre fingre rundt membranen
    for a in (0, 120, 240):
        g = prisme(np.array([(7.2 * math.cos(t), 7.2 * math.sin(t)) for t in np.linspace(-0.5, 0.5, 6)] + [(5.9 * math.cos(t), 5.9 * math.sin(t)) for t in np.linspace(0.5, -0.5, 6)]), 17, 0.4, 1, fri=False, ao_bunn=1)
        m.legg(g.roter('y', a), 'plast_moerk')
    m.legg(dreie([(6.05, 15), (7.3, 15, 0.4), (7.3, 24, 0.6), (6.05, 24.4)], 30), 'plast_moerk')
    m.legg(dreie([(6.02, 104), (7.6, 104, 0.6), (7.6, 132, 1), (6.6, 134, 1), (6.2, 144, 2), (4.0, 148, 1.2), (3.6, 160, 0.6), (2.4, 160)], 32, mod=lambda t, r, y: r - (0.35 * (np.cos(t * 16) > 0) if 106 < y < 131.5 else 0) * np.ones_like(t)), 'plast_blaa')
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('kabel', 0, 160, 0); m.anker('grep', 0, 120, 0)
    return m


def konduktivitetsmaler():
    """Pennemåler: hode med LCD og målecelle med to grafittpinner."""
    m = Modell('konduktivitetsmaler', benk=False, ligger=True)
    m.legg(dreie([(6.2, 46), (6.2, 2, 1), (7.2, 0, 0.6), (8.0, 0, 0.6), (8.0, 46)], 28).snu(), 'plast_moerk')
    m.legg(dreie([(0, 14), (6.3, 14)], 24), 'plast_hvit')
    for x in (-3, 3):
        m.legg(dreie([(0, 3), (1.1, 3.2, 0.5), (1.1, 15)], 12).flytt(x, 0, 0), 'grafitt')
    m.legg(dreie([(8.0, 40), (9.6, 41, 0.8), (9.6, 48), (0, 48)], 28), 'plast_blaa')
    def snitt(w, d, y):
        q = rekt(w, d, min(w, d) * 0.42, 5); return np.stack([q[:, 0], np.full(len(q), y), q[:, 1]], 1)
    m.legg(loft([snitt(20, 18, 47), snitt(22, 20, 49), snitt(31, 21, 66), snitt(35, 22, 84), snitt(35, 22, 150), snitt(33, 20.5, 172), snitt(30, 18, 178.5), snitt(24, 12, 181)], True, True, 'boks', ao_bunn=1), 'plast_lys')
    p = Panel(m, (0, 122, 11.0), 90)
    p.folie('konduktivitetsmaler', rekt(28, 66, 5, 4, 0, -8), y=-0.4, h=0.9, b=0.25, hull=[rekt(23, 16, 1.2, 2, 0, -24)])
    p.skjerm('konduktivitetsmaler', 23.3, 16.3, 0, -24, y=0.0)
    for x, c in ((-6.5, 'plast_blaa'), (6.5, 'plast_graa')):
        p.legg(prisme(rekt(9, 6, 2.9, 4), 0.9, 0.4, 2, bunn=False).flytt(x, 0.4, 6), c)
    m.legg(dreie([(3.6, 0), (3.6, 4, 0.6), (2.4, 5), (2.2, 11), (0, 11)], 16).flytt(0, 180, 0), 'gummi')
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('kabel', 0, 191, 0); m.anker('grep', 0, 120, 0)
    return m


def bosse(p, x, z, mat, m, r=6.6, y=0.0):
    """4 mm sikkerhetsbøssing i panel."""
    p = Panel(p.m, p.pkt(0, y, 0), p.h, p.node, p.yrot)
    p.legg(dreie([(r, 0), (r, 1.4, 0.5), (r - 1.6, 1.6, 0.3), (r - 1.9, 0.4)], 28).flytt(x, 0, z), mat)
    p.legg(dreie([(0, 0.35), (r - 1.8, 0.35)], 28).snu().flytt(x, 0, z), 'moerke')
    p.legg(dreie([(3.1, 0.3), (3.1, 1.0, 0.2), (2.1, 1.1), (2.05, 0.4)], 20).flytt(x, 0, z), 'messing')


def multimeter():
    """Håndholdt multimeter på støtta si. Dreiebryter, LCD og fire bøssinger."""
    m = Modell('multimeter'); W, L, D, a = 82, 158, 34, 60.0; ra = math.radians(a)
    p = Panel(m, (0, (D - 4) * math.cos(ra) + L / 2 * math.sin(ra), 6), a)
    # hylster (gummi) og kropp
    def kropp(d, y0, y1, w, l, r, b):
        return boks(w, y1 - y0, l, r, b, 3, 6, y=y0)
    p.legg(kropp(0, -D + 4, 0.4, W, L, 13, 3.2), 'plast_gul'); p.legg(plate(rekt(W - 0.6, L - 0.6, 12.7, 6), [rekt(W - 11, L - 11, 8.6, 6)], 4.4, 1.2, 2, y=-2.4), 'plast_gul')
    p.legg(kropp(0, -6, 1.0, W - 10, L - 10, 9, 0.8), 'plast_moerk')
    for s in (-1, 1):
        for i in range(7):
            p.legg(boks(1.6, 12, 3.2, 0.7, 0.5, 1, 2, y=-20, x=s * (W / 2 - 0.1), z=18 + i * 5.4), 'plast_gul')
    p.folie('multimeter', rekt(W - 14, L - 14, 7, 5), y=0.8, h=1.6, b=0.25, hull=[rekt(56, 25, 2, 2, 0, -50)])
    p.skjerm('multimeter', 56.3, 25.3, 0, -50, y=1.05)
    nd = m.node('velger', p.pkt(0, 2.4, 10), p.retn())
    p.legg(dreie([(20.5, 0), (20.5, 3.2, 1), (18.8, 4.2, 0.6), (0, 4.4)], 48).flytt(0, 2.4, 10), 'plast_svart', nd)
    p.legg(prisme(rundet([(4.6, 17.5, 4), (-4.6, 17.5, 4), (-3.6, -13, 2), (0, -18.6, 1), (3.6, -13, 2)], True), 7.4, 1.4, 3, y=4, bunn=False).flytt(0, 2.4, 10), 'plast_svart', nd)
    p.legg(boks(1.3, 0.3, 8, 0.6, 0.1, y=11.3, x=0, z=-9.5).flytt(0, 2.4, 10), 'plast_hvit', nd)
    xs = (-25.5, -8.5, 8.5, 25.5)
    for x, c in zip(xs, ('plast_roed', 'plast_roed', 'plast_svart', 'plast_roed')):
        bosse(p, x, 60, c, m, y=2.3)
    for x, c in ((-22, 'plast_graa'), (0, 'plast_graa'), (22, 'plast_gul')):
        p.legg(prisme(rekt(14, 6.4, 3.1, 4), 1.0, 0.4, 2, bunn=False).flytt(x, 2.4, -30.5), c)
    p.anker('minus', 8.5, 3.6, 60); p.anker('pluss', 25.5, 3.6, 60); p.anker('pluss_ma', -8.5, 3.6, 60); p.anker('pluss_a', -25.5, 3.6, 60); p.anker('velger', 0, 12, 10)
    # støtte
    t = p.pkt(0, -D + 5.5, -28); b0 = A(0, 1.2, t[2] - 30)
    for s in (-1, 1):
        P = bane([(s * 20, t[1], t[2]), (s * 22, b0[1] + 1, b0[2], 5), (0, b0[1] + 1, b0[2])]); m.legg(ror(P, 2.0, 10), 'staal')
    return m


def spektrofotometer():
    """Enkeltstråle-instrument, 260×220×118. Prøverom til venstre med åpent lokk, tastatur og LCD til høyre."""
    m = Modell('spektrofotometer'); W = 262
    m.legg(sidehus([(-105, 5, 3), (-108, 17, 1), (112, 17, 1), (109, 5, 3)], W - 6, 3.0, 2, laas=(1,)), 'plast_moerk')
    for x in (-105, 105):
        fot(m, x, -80, 5.5, 9); fot(m, x, 84, 5.5, 9)
    ov = sidehus([(-109, 17.8, 1), (-108, 104, 12), (28, 104, 16), (108, 46, 12), (113, 17.8, 2)], W, 8.0, 3)
    kx, kz = -72.0, -8.0
    hul = boks(66, 40, 74, 7, 0.4, y=78, x=kx, z=kz); hul.ao[:] = 1
    ov = boolsk(ov, hul); m.legg(ov, 'plast_lys')
    # prøverom: svart kasse med kyvetteholder
    m.legg(plate(rekt(68, 76, 7.5, 3), [rekt(13.4, 13.4, 0.8, 2)], 2, 0.2, y=86).flytt(kx, 0, kz), 'plast_svart')
    m.legg(plate(rekt(66.3, 74.3, 7, 3), [rekt(63, 71, 6, 3)], 17.0, 0.4, y=88, ao_bunn=1).flytt(kx, 0, kz), 'plast_svart')
    s = prisme(rekt(13.4, 13.4, 0.8, 2), 32, 0, y=55, topp=False, ao_bunn=1); m.legg(s.snu().flytt(kx, 0, kz), 'plast_svart')
    m.legg(plate(rekt(24, 24, 3, 3), [rekt(13.4, 13.4, 0.8, 2)], 5, 0.5, y=87.6).flytt(kx, 0, kz), 'aluminium')
    for dx, dz in ((-9, -9), (9, 9)):
        m.skru((kx + dx, 92.4, kz + dz), (0, 1, 0), 1.6, 0.9)
    # lokk på hengsel, slått opp
    lz = kz - 40; g = boks(70, 8, 80, 8, 2.2, 3, 5, y=0, z=40)
    m.legg(g.roter('x', -104).flytt(kx, 105, lz), 'plast_moerk')
    m.legg(ror([(kx - 30, 105.5, lz), (kx + 30, 105.5, lz)], 2.6, 14), 'staal')
    # panel
    a = math.degrees(math.atan2(58, 80)); p = Panel(m, (38, 76.0, 69.0), a)
    p.folie('spektrofotometer', rekt(168, 82, 7, 4), y=-0.5, h=1.1, b=0.3, hull=[rekt(84, 42, 2, 2, -34, -12)])
    p.skjerm('spektrofotometer', 84.4, 42.4, -34, -12, y=0.0)
    for i in range(3):
        for j in range(4):
            p.legg(prisme(rekt(14, 10, 3, 3), 1.2, 0.5, 2, bunn=False).flytt(30 + i * 18, 0.5, -28 + j * 14.5), 'plast_graa' if (i, j) != (2, 3) else 'plast_blaa')
    p.folie('spektro_taster', rekt(54, 58, 1, 1, 48, -6), y=1.74, h=0.02, b=0, mat='merke:spektro_taster')
    nettkabel(m, 80, 36, -107)
    m.anker('kyvette', kx, 92.6, kz)
    return m


def stoppeklokke():
    """Laboratorieklokke på støtte: stor LCD, tre knapper."""
    m = Modell('stoppeklokke'); a = 62.0; W, L, D = 78, 72, 15; ra = math.radians(a)
    p = Panel(m, (0, D * math.cos(ra) + L / 2 * math.sin(ra) + 0.2, 8), a)
    p.legg(boks(W, D, L, 10, 3.0, 3, 5, y=-D), 'plast_lys'); p.legg(boks(W + 0.6, 1.2, L + 0.6, 10.3, 0.4, 1, 5, y=-D * 0.6), 'plast_moerk')
    p.folie('stoppeklokke', rekt(W - 9, L - 9, 6, 4), y=-0.3, h=0.7, b=0.2, hull=[rekt(60, 27, 2, 2, 0, -13)])
    p.skjerm('stoppeklokke', 60.3, 27.3, 0, -13, y=0.0)
    for i, (x, c) in enumerate(((-21, 'plast_roed'), (0, 'plast_graa'), (21, 'plast_blaa'))):
        nd = m.node(f'knapp{i}', p.pkt(x, 0, 16), p.retn()); p.legg(prisme(rekt(17, 11, 4.5, 4), 2.4, 0.9, 3, bunn=False).flytt(x, 0.2, 16), c, nd)
    t = p.pkt(0, -D + 1, -14); P = bane([(-22, t[1], t[2]), (-24, 1.6, t[2] - 20, 4), (24, 1.6, t[2] - 20, 4), (22, t[1], t[2])]); m.legg(ror(P, 1.6, 10), 'staal')
    return m


ALLE = [vekt, termometer, phmeter, temperatursensor, phelektrode, konduktivitetsmaler, multimeter, spektrofotometer, stoppeklokke]
