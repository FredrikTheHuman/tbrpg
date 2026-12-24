"""Trakter, kjøler, destillasjonshode, propp, pipetter, glasstav og sprøyteflaske. Mål i mm."""
import math
import numpy as np
from utstyr_felles import *
from utstyr_varme import slangestuss


def rorprofil(ytre, vegg):
    """Lukket glassprofil av ytterprofil med jevn vegg: ytre opp, indre ned."""
    P = rundet(ytre); T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    N = np.stack([T[:, 1], -T[:, 0]], 1); I = P - N * vegg; I[:, 0] = np.maximum(I[:, 0], 0.2)
    return P, I


def glassror(m, ytre, vegg, n=32, mat='glass', node='kropp', pos=(0, 0, 0), snu=None):
    """Tynnvegget glass: ytre og indre hud med avrundede ender."""
    P, I = rorprofil(ytre, vegg)
    Q = [tuple(p) for p in P] + [tuple((P[-1] + I[-1]) / 2 + (P[-1] - P[-2]) / np.linalg.norm(P[-1] - P[-2]) * vegg * 0.4)] + [tuple(p) for p in I[::-1]] + [tuple((P[0] + I[0]) / 2 + (P[0] - P[1]) / np.linalg.norm(P[1] - P[0]) * vegg * 0.4), tuple(P[0])]
    g = dreie(Q, n)
    if snu:
        snu(g)
    m.legg(g.flytt(*pos), mat, node); return I


def trakt():
    """60°-trakt Ø75, stilk Ø8, foldet filterpapir (Ø110) i egen node."""
    m = Modell('trakt', benk=False); t60 = math.tan(math.radians(30)); yk = 62.0; r0 = 4.0; R = 37.2; yt = 119.0
    yb = yk + (R - r0) / t60  # kanten der kjeglen slutter
    glassror(m, [(3.4, 0.4), (4.0, 14), (4.0, yk - 3), (r0 + 0.6, yk + 1.5, 6), (R, yb, 2), (R + 0.6, yt)], 1.35, 48)
    # filterpapir: kjegle med trelags halvdel og svakt bølget kant
    nd = m.node('filterpapir', (0, yk + 1, 0)); n = 56; t = np.arange(n) * TAU / n; H = 52.0
    def kj(h, d, bolge=0.0):
        r = (h * t60) - d; b = 1 + bolge * (0.010 * np.sin(t * 5 + 1) + 0.008 * np.sin(t * 9)); r = np.maximum(r, 0.05) * b
        return np.stack([r * np.cos(t), np.full(n, yk + 1.5 + h) + bolge * (0.7 * np.sin(t * 3) + 0.5 * np.sin(t * 7 + 2)), r * np.sin(t)], 1)
    hs = np.linspace(0, 1, 9) ** 0.9 * H; trelag = 0.35 * (np.cos(t) > 0)
    ytre = [kj(h, -0.9 + 0.55, h / H) for h in hs]; indre = [kj(h, -0.9 + 0.95 + trelag, h / H) for h in hs[::-1]]
    m.legg(loft(ytre + indre), 'papir', nd)
    m.legg(ror(np.array([[r * math.cos(0.02), yk + 1.5 + h, r * math.sin(0.02)] for h, r in [(h, h * t60 - 0.25) for h in np.linspace(3, H, 8)]]), 0.22, 6), 'papir', nd)
    # innhold: kjegle med spissen i origo, skaleres jevnt
    for navn, mat in (('vaeske', 'vaeske'), ('bunnfall', 'pulver')):
        nd = m.node(navn, (0, yk + 3.4, 0)); hk = 50.0 if navn == 'vaeske' else 30.0
        m.legg(dreie([(0, yk + 3.4), (hk * t60, yk + 3.4 + hk), (0, yk + 3.4 + hk)] if navn == 'vaeske' else [(0, yk + 3.4), (hk * t60, yk + 3.4 + hk), (hk * t60 * 0.55, yk + 3.4 + hk * 0.62, 6), (0, yk + 3.4 + hk * 0.5)], 40), mat, nd)
    m.anker('munn', 0, yt, 0); m.anker('stilk', 0, 0, 0, (0, -1, 0))
    return m


def buchnertrakt():
    """Porselen Ø80 med hullplate, stilk med skråkuttet tut og gummikonus."""
    m = Modell('buchnertrakt', benk=False)
    m.legg(dreie([(5.2, 1), (7.0, 0.4, 0.6), (7.6, 30, 0), (7.8, 58, 5), (14, 68, 8), (35, 76.5, 6), (38.5, 82, 4), (39.6, 117, 1), (41.4, 118.6, 0.9), (41.2, 120, 0.8), (37.0, 120, 0.8), (36.2, 84, 1.2), (0, 83.5)], 48), 'porselen')
    m.legg(dreie([(0, 26), (4.6, 26), (5.2, 1)], 24), 'moerke')
    hull = [(0, 0)] + [(8 * math.cos(a), 8 * math.sin(a)) for a in np.arange(6) * TAU / 6] + [(16 * math.cos(a), 16 * math.sin(a)) for a in np.arange(12) * TAU / 12] + [(24.5 * math.cos(a), 24.5 * math.sin(a)) for a in np.arange(18) * TAU / 18]
    for x, z in hull:
        m.legg(dreie([(0, 0), (1.15, 0)], 8).snu().flytt(x, 83.75, z), 'moerke')
    m.legg(dreie([(7.8, 34), (13.5, 34, 1), (18.5, 58, 1), (7.9, 58)], 40), 'gummi_graa')
    nd = m.node('filterpapir', (0, 84, 0)); m.legg(dreie([(33.6, 83.9), (33.6, 84.35), (0, 84.35)], 48, uv='boks'), 'papir', nd)
    nd = m.node('vaeske', (0, 84.4, 0)); m.legg(dreie([(36.0, 84.4), (36.6, 119), (0, 119)], 40), 'vaeske', nd)
    nd = m.node('bunnfall', (0, 84.4, 0)); m.legg(dreie([(33, 84.4), (32.2, 94.4, 1), (0, 94.8)], 40), 'pulver', nd)
    m.anker('munn', 0, 120, 0); m.anker('stilk', 0, 0, 0, (0, -1, 0))
    return m


def liebigkjoler():
    """Rett kjøler, 360 mm. Slipphylse øverst, dryppspiss nederst, oliven til vannet nederst mot -x og øverst mot +x."""
    m = Modell('liebigkjoler', benk=False, ligger=True); n = 36
    # innerrør: hylse NS14, gjennom kappen, slipp og dryppspiss
    glassror(m, [(2.6, 0), (4.6, 10, 3), (4.9, 40), (6.4, 46, 3), (6.4, 316, 0), (7.6, 322, 4), (8.9, 327, 3), (9.3, 356), (9.9, 360)], 1.2, n)
    m.legg(dreie([(6.0, 24), (6.6, 25), (7.25, 44), (6.6, 45.5)], n), 'slip'); m.legg(dreie([(7.35, 330), (8.1, 357)], n).snu(), 'slip')
    # kappe
    glassror(m, [(6.6, 58), (11, 60.5, 4), (14.6, 69, 5), (14.6, 293, 5), (11, 301.5, 4), (6.6, 304)], 1.3, n)
    for y, s in ((82, -1), (280, 1)):
        g = dreie([(4.6, 0), (4.0, 3, 3), (3.8, 12), (4.8, 16, 2), (3.9, 20, 2), (4.9, 24, 2), (3.7, 28, 1), (2.6, 28.4), (2.4, 0)], 22); m.legg(g.rett((s, 0, 0)).flytt(s * 14.2, y, 0), 'glass')
    nd = m.node('vann'); m.legg(dreie([(6.7, 60), (13.0, 70, 4), (13.0, 292, 4), (6.7, 302)], 28), 'vaeske', nd)
    m.anker('inn', 0, 360, 0); m.anker('ut', 0, 0, 0, (0, -1, 0)); m.anker('vann_inn', -42.6, 82, 0, (-1, 0, 0)); m.anker('vann_ut', 42.6, 280, 0, (1, 0, 0))
    return m


def destillasjonsbro():
    """Destillasjonshode 75°: NS29-kjerne ned, NS14-hylse opp med skruadapter til termometer, kjerne ut i sidearmen."""
    m = Modell('destillasjonsbro', benk=False); n = 36; y0 = 30.0
    glassror(m, [(12.4, 0), (14.4, 27), (15.6, y0 + 1, 2), (12.2, y0 + 8, 5), (11.2, 84, 6), (8.4, 92, 4), (8.6, 100), (9.7, 116), (10.4, 119)], 1.4, n)
    m.legg(dreie([(12.6, 1.5), (14.75, 28.5)], n), 'slip')
    a = math.radians(-15); d = A(math.cos(a), math.sin(a), 0); o = A(9.5, 72, 0); L = 78.0
    g = dreie([(8.4, -1), (7.4, 4, 3), (7.0, L - 16), (9.4, L - 7, 3), (9.6, L - 1, 1), (7.6, L + 0.5, 1), (6.3, L + 26), (5.0, L + 26), (6.0, L), (5.7, 0)], 30); m.legg(g.rett(d).flytt(*o), 'glass')
    m.legg(dreie([(6.45, 25.5), (7.75, 1.2)][::-1], 30).snu().roter('z', 0).rett(d).flytt(*(o + d * L)), 'slip')
    # adapter: slip, skruhette, pakning
    m.legg(dreie([(6.8, 99), (8.4, 119, 0.5), (9.8, 120, 0.6), (9.8, 123)], n), 'slip')
    m.legg(dreie([(9.6, 122), (12.6, 122, 0.8), (12.2, 139, 1.6), (4.2, 139.5, 0.6), (4.0, 137)], 48, mod=lambda t, r, y: np.where(r > 11, r - 0.5 * (np.cos(t * 24) > 0.1), r) * 1.0), 'plast_roed')
    k = o + d * L
    m.anker('kolbe', 0, y0, 0, (0, -1, 0)); m.anker('kjoler', *k, d); m.anker('termometer', 0, 139.5, 0)
    return m


def gummipropp():
    """Rød gummipropp med bøyd glassrør Ø6. Proppen (node) skaleres i bredden etter åpningen."""
    m = Modell('gummipropp', benk=False); nd = m.node('propp', (0, 0, 0))
    m.legg(dreie([(0, 0), (13.2, 0, 0.8), (16.6, 26, 0.9), (4.2, 26, 0.6), (3.1, 25)], 40), 'gummi_roed', nd)
    B = bane([(0, -9, 0), (0, 62, 0, 13), (50, 62, 0)], q=1.6, maks=14)
    m.legg(ror(B, 3.0, 18, lukk=False), 'glass'); m.legg(ror(B, 2.05, 14, lukk=False).snu(), 'glass')
    for p, r in ((B[0], (0, -1, 0)), (B[-1], (1, 0, 0))):
        m.legg(dreie([(2.05, 0), (2.5, 0.35, 0.2), (3.0, 0)][::-1], 18).rett(r).flytt(*p), 'glass')
    m.anker('bunn', 0, 0, 0, (0, -1, 0)); m.anker('ror_ut', 50, 62, 0, (1, 0, 0))
    return m


def glasstav():
    m = Modell('glasstav', benk=False, ligger=True)
    m.legg(dreie([(0, 0), (3, 0, 2.9, 5), (3, 100), (3, 200, 2.9, 5), (0, 200)], 20), 'glass_massiv')
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 150, 0)
    return m


def drapeteller():
    """Pasteurpipette i LDPE, 3 mL, 155 mm."""
    m = Modell('drapeteller', benk=False, ligger=True)
    m.legg(dreie([(0, 0.2), (1.0, 0, 0.3), (1.7, 42), (3.7, 52, 5), (3.9, 112), (4.4, 116, 2), (6.9, 122, 4), (7.1, 140, 5), (5.4, 152, 4), (0, 155)], 26), 'ldpe')
    nd = m.node('vaeske', (0, 0, 0)); m.legg(dreie([(0, 0.6), (0.55, 0.6), (1.2, 42), (3.2, 52.5, 5), (3.4, 111), (0, 112)], 18), 'vaeske', nd)
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 134, 0)
    return m


def pipette():
    """Helpipette 10 og 25 mL med Peleus-ballong. Bare én størrelse vises."""
    m = Modell('pipette', benk=False, ligger=True); L = 400.0
    for v, (rb, y0, y1) in (('10', (6.6, 158, 236)), ('25', (9.6, 150, 246))):
        nd = m.node('glass' + v); I = glassror(m, [(1.0, 0), (1.5, 3), (3.1, 24, 6), (3.4, y0, 6), (rb, y0 + 9, 6), (rb, y1 - 9, 6), (3.4, y1, 6), (3.4, L)], 0.95, 26, node=nd)
        m.legg(dreie([(3.46, 318), (3.46, 318.4)], 26), 'merkestrek', nd); m.legg(dreie([(3.46, 330), (3.46, 334)], 26), 'merkeblaa' if v == '10' else 'merkegul', nd)
        nd = m.node('vaeske' + v); m.legg(dreie([(0, 0.4)] + [(max(r - 0.12, 0.2), y) for r, y in I if y < 317] + [(2.4, 318), (0, 318)], 18), 'vaeske', nd)
    # Peleus-ballong med tre ventiler
    m.legg(dreie([(2.9, 388), (5.4, 388, 0.8), (5.0, 402, 1), (5.4, 406, 1.5), (4.6, 412, 2), (12, 420, 6), (24.5, 432, 14, 6), (24.5, 458, 14, 6), (12, 472, 6), (5.0, 478, 2), (5.2, 482, 1), (4.2, 494, 1), (2.6, 494), (2.4, 490)], 40), 'gummi_roed')
    m.legg(ror(bane([(4, 404, 0), (15, 404, 0), (19, 407, 0)]), 3.6, 14), 'gummi_roed'); m.legg(dreie([(3.4, -2), (3.8, 0, 0.6), (3.2, 7), (0, 7)], 16).rett((1, 0.6, 0)).flytt(18, 406.4, 0), 'gummi_roed')
    for y, x in ((408, 0), (480, 0)):
        m.legg(dreie([(0, -6.4), (4, -6.4, 1), (4, 6.4, 1), (0, 6.4)], 16).rett((0, 0, 1)).flytt(x, y, 0), 'gummi_roed')
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 345, 0)
    return m


def sproyteflaske():
    """500 mL sprøyteflaske i LDPE med blå hette og bøyd tut."""
    m = Modell('sproyteflaske'); R = 36.0
    m.legg(dreie([(0, 2.4), (22, 2.0), (26, 0, 1.5), (31, 0, 1), (R, 4.5, 5, 4), (R, 128, 14, 6), (17.5, 150, 8, 4), (16.6, 153), (16.6, 162), (0, 162)], 48), 'ldpe')
    nd = m.node('vaeske', (0, 0, 0)); m.legg(dreie([(0, 3.4), (30, 3.2, 3), (R - 1.2, 6, 4, 4), (R - 1.2, 127, 14, 6), (17, 148, 7, 4), (0, 150)], 40), 'vaeske', nd)
    m.legg(ror(bane([(0, 6, 0), (0, 158, 0)]), 2.6, 12), 'ldpe')
    def mod(t, r, y):
        return np.where((r > 18) and (152 < y < 170), r - 0.7 * (np.cos(t * 30) > 0), r) * np.ones_like(t)
    m.legg(dreie([(17.4, 151), (19.6, 151, 0.6), (19.2, 170, 2), (12, 173, 3), (6.4, 176, 3), (5.2, 186, 1), (0, 186)], 90, mod=mod), 'plast_blaa')
    B = bane([(0, 180, 0), (0, 206, 0, 13), (-64, 188, 0, 6), (-78, 176, 0)], q=1.4, maks=12); r = np.interp(np.linspace(0, 1, len(B)), [0, 0.7, 1], [2.9, 2.6, 1.1])
    m.legg(ror(B, r, 14), 'ldpe')
    d = B[-1] - B[-2]; m.anker('spiss', *B[-1], d)
    # etikett på framsiden
    t = np.linspace(math.radians(38), math.radians(142), 17); y0, y1 = 42, 108; Rr = [np.stack([(R + 0.12) * np.cos(t), np.full(17, y), (R + 0.12) * np.sin(t)], 1) for y in (y0, y1)]
    g = loft(Rr, lukket=False); P = g.v[np.maximum(g.f, 0)]; an = np.arctan2(P[..., 2], P[..., 0]); g.uv[..., 0] = (math.radians(142) - an) / math.radians(104); g.uv[..., 1] = (P[..., 1] - y0) / (y1 - y0)
    m.folier['trykk:sproyteflaske'] = (R * math.radians(104), y1 - y0); m.legg(g, 'trykk:sproyteflaske')
    m.anker('grep', 0, 70, 0)
    return m


ALLE = [trakt, buchnertrakt, liebigkjoler, destillasjonsbro, gummipropp, glasstav, drapeteller, pipette, sproyteflaske]
