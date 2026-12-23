"""Ekstrapakken (utstyr-ekstra.glb): smeltepunkt, fotosyntese, energi i mat, dryppebrett, tørking, analysevekt og TLC-lokk. Alt i mm."""
import math
import numpy as np
from mathutils import Vector, geometry as mgeo
from utstyr_felles import A, TAU, Geo, Modell, Panel, bane, boks, dreie, innsett, knott, loft, plate, prisme, rekt, ror, samle, sidehus, sirkel, spline
from utstyr_instrument import fot
from utstyr_strom import sokkel
from utstyr_varme import nettkabel

_r = np.random.default_rng(41)


def stoy(P, f, fro=0):
    """Glatt støy −1..1 i punktene P (Nx3): sum av skrå bølger. f = bølgetall per mm."""
    q = np.random.default_rng(100 + fro); s = np.zeros(len(P))
    for _ in range(7):
        d = q.normal(size=3); d /= np.linalg.norm(d); s += np.sin(P @ d * f * (0.7 + 0.8 * q.random()) + q.random() * TAU)
    return s / 3.2


def ring(om, y):
    return np.stack([om[:, 0], np.full(len(om), y), om[:, 1]], 1)


def spredte(q, B, H, tett, seg=30):
    """Punkter i rektangelet B × H med ujevn, men aldri klumpet avstand. tett(u, v) → minste avstand i mm. Kantene er med."""
    ut = [(x, y) for y in (0, H) for x in np.linspace(0, B, max(3, round(B / tett(0, y))))] + [(x, y) for x in (0, B) for y in np.linspace(0, H, max(3, round(H / tett(x, 0))))[1:-1]]
    rute = {}; R = 6.0
    def plass(x, y):
        d = tett(x, y); i, j = int(x // R), int(y // R)
        return all(math.hypot(x - a, y - b) >= d for k in (-1, 0, 1) for l in (-1, 0, 1) for a, b in rute.get((i + k, j + l), ()))
    for x, y in ut:
        rute.setdefault((int(x // R), int(y // R)), []).append((x, y))
    for _ in range(int(B * H * seg / 10)):
        x, y = q.random() * B, q.random() * H
        if plass(x, y):
            ut.append((x, y)); rute.setdefault((int(x // R), int(y // R)), []).append((x, y))
    return np.array(ut)


def folie(P, form, kast=None, vinkel=32):
    """Krøllet folie: punktene P (Nx2, mm på det flate arket) trekantes, og form(P) → Nx3 bøyer arket. De små brettene ligger i materialet (krollet i equipment-material.ts)."""
    D = mgeo.delaunay_2d_cdt([Vector(p) for p in P], [], [], 0, 1e-6); fra = [o[0] for o in D[3]]; V = np.asarray(form(P), float); F = np.array([[fra[i] for i in t] for t in D[2] if len(t) == 3])
    if kast is not None:
        F = F[~kast(P[F].mean(1))]
    a, c = P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]; F = np.where((a[:, 0] * c[:, 1] > a[:, 1] * c[:, 0])[:, None], F, F[:, ::-1])
    b = V[F]; ar = np.linalg.norm(np.cross(b[:, 1] - b[:, 0], b[:, 2] - b[:, 0]), axis=1); F = F[ar > 1e-4]
    bruk = np.unique(F); om = np.full(len(P), -1); om[bruk] = np.arange(len(bruk)); f = np.concatenate([om[F], np.full((len(F), 1), -1)], 1); uv = np.concatenate([P[F], np.zeros((len(F), 1, 2))], 1)
    return Geo(V[bruk], f, uv / 100, uv, np.zeros(len(F), int)).hard(vinkel)


# ------------------------------------------------------------------ smeltepunkt

def smeltepunktapparat():
    """Digitalt apparat 150×205×132: varmeblokk med tre hull på toppen, lupe skrått mot øyet, display og dreiebryter for fart."""
    m = Modell('smeltepunktapparat'); W = 150
    m.legg(sidehus([(-98, 5, 3), (-100, 14.5, 1), (103, 14.5, 1), (101, 5, 3)], W - 5, 3, 2, laas=(1,)), 'plast_moerk')
    m.legg(sidehus([(-101, 15.3, 1), (-101, 126, 13), (-14, 129, 9), (101, 40, 9), (104, 15.3, 2)], W, 6, 3), 'plast_lys')
    for x in (-58, 58):
        fot(m, x, 86); fot(m, x, -84)
    # varmeblokk: stålring, svart topp og tre hull
    zt = -52; yt = 127.3
    m.legg(dreie([(21, yt - 2), (21, yt + 3.4, 1.0), (18.6, yt + 4.4, 0.6), (18.4, yt + 2.2)], 44).flytt(0, 0, zt), 'staal_borstet')
    m.legg(plate(sirkel(18.5, 40), [sirkel(1.9, 14, x) for x in (-8, 0, 8)], 2.2, 0.2, y=yt + 0.6, ao_bunn=1).flytt(0, 0, zt), 'svartstaal')
    for i, x in enumerate((-8, 0, 8)):
        m.legg(dreie([(1.0, yt - 6), (1.9, yt + 1)], 14).snu().flytt(x, 0, zt), 'spor')
        m.anker(f'ror{i + 1}', x, 60, zt)
    # luftespalter på siden
    for s in (-1, 1):
        for i in range(7):
            m.legg(boks(0.5, 26, 2.4, 1.0, 0.1, 1, 2, x=s * 75.0, y=62, z=-82 + i * 7), 'spor')
    a = math.degrees(math.atan2(89, 115)); p = Panel(m, (0, 84.6, 43.5), a)
    H = [rekt(62.4, 28.4, 2, 3, -29, 35), sirkel(24, 40, 0, -27)]
    p.folie('smeltepunkt', rekt(136, 126, 6, 4), y=-0.3, h=0.8, b=0.25, hull=H)
    # lupe: svart hylse med gummiring, belyst kammer bak og bul linse foran
    p.legg(dreie([(24.4, -1), (26.6, -0.2, 0.4), (26.6, 14, 0.8), (25.2, 15), (22.4, 15, 0.5), (21.6, 13), (21.2, 0)], 52).flytt(0, 0, -27), 'plast_svart')
    p.legg(dreie([(26.7, 9.5), (28.2, 10.2, 0.5), (28.2, 15.2, 1.2), (25.6, 16.8, 0.9), (22.6, 15.6)], 52).flytt(0, 0, -27), 'gummi')
    p.legg(dreie([(21.4, 7.6), (20, 9.6), (15, 11.6), (8, 12.8), (0, 13.2)], 48).flytt(0, 0, -27), 'glass')
    p.folie('smeltelupe', sirkel(21.3, 48, 0, -27), y=0.6, h=0.05, b=0.02, mat='led:smeltelupe'); p.anker('lupe', 0, 16, -27)
    p.skjerm('smeltepunkt', 62.8, 28.8, -29, 35, y=0.05)
    # dreiebryter for fart, startknapp og varsellampe
    nd = m.node('fart', p.pkt(36, 0.5, 34), p.retn()); g = knott(11.5, 13, 20, 0.7, 1.2, 0.95); g.roter('x', a).flytt(*p.pkt(36, 0.5, 34)); m.legg(g, 'plast_svart', nd)
    g = boks(1.5, 0.5, 8, 0.6, 0.12, 1, 2, y=13.0, z=-6.4).roter('x', a).flytt(*p.pkt(36, 0.5, 34)); m.legg(g, 'plast_hvit', nd)
    nd = m.node('bryter', p.pkt(50, 1, -40), p.retn(1, 0, 0)); p.legg(plate(rekt(20, 14, 2, 2), [rekt(16, 10, 0.8, 2)], 1.8, 0.5, y=0.3).flytt(50, 0, -40), 'plast_svart')
    v = sidehus([(-4.9, -2), (-4.9, 1.8, 0.5), (0, 2.6, 6), (4.9, 4.2, 0.5), (4.9, -2)], 15.4, 0.5, 1).flytt(50, 0.3, -40); p.plasser(v); m.legg(v, 'lys:bryter', nd)
    p.legg(dreie([(3.0, 0), (3.0, 1.6, 0.4), (2.4, 2.0), (0, 2.6)], 20).flytt(-50, 0.3, -40), 'lys:varme')
    p.anker('start', 50, 5, -40)
    nettkabel(m, 44, 32, -100)
    return m


def kapillarror():
    """Tynnvegget glassrør 1,5 × 100 mm, smeltet igjen nederst. Stoffet er to deler på 1 mm som strekkes i høyden."""
    m = Modell('kapillarror', benk=False, ligger=True); R, r = 0.75, 0.58
    m.legg(dreie([(0, 0), (R * 0.75, 0.12, 0.3), (R, 0.7, 0.5), (R, 100), (r, 100), (r, 1.0, 0.4), (0, 0.7)], 14), 'glass')
    for n, k in (('fast', 0.97), ('smelte', 1.0)):
        nd = m.node(n, (0, 0.72, 0)); m.legg(dreie([(0, 0.72), (r * k, 0.78, 0.05), (r * k, 1.72, 0.05), (0, 1.72)], 12), f'stoff:{n}', nd)
    m.anker('bunn', 0, 0.72, 0, (0, -1, 0)); m.anker('grep', 0, 80, 0)
    return m


# ------------------------------------------------------------------ fotosyntese

def vannplante():
    """Skudd av hornblad (Ceratophyllum demersum), 72 mm, med snittflaten opp så boblene stiger fritt. Kransene får plass i et rør med 14 mm lysning."""
    m = Modell('vannplante', benk=False, ligger=True); q = np.random.default_rng(5)
    akse = spline([(0.5, 1.5, 0.2), (-0.5, 14, -0.4), (0.7, 30, 0.5), (-0.4, 50, 0.3), (0.2, 63, -0.2), (0, 72, 0)], 8)
    m.legg(ror(akse, np.linspace(0.30, 0.66, len(akse)), 8).farg(lambda p: np.stack([0.80 + 0.35 * (p[:, 1] / 72), 0.70 + 0.12 * (p[:, 1] / 72), np.full(len(p), 0.6)], 1)), 'plante')
    m.legg(dreie([(0.66, 71.9), (0.5, 72.15), (0, 72.0)], 9), 'plante_snitt')
    def paa(y):
        i = np.searchsorted(akse[:, 1], y); return akse[min(i, len(akse) - 1)]
    def bue(a, b, c, n):  # kvadratisk Bézier
        t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c
    def inne(p, r=6.2):
        d = math.hypot(p[0], p[2]); return p if d <= r else p * A(r / d, 1, r / d)
    y, blad = 2.0, []
    while y < 66:
        # Tett kvast i skuddspissen (nederst), lengre mellom kransene mot snittet. Bladene er stive og gafler seg én eller to ganger.
        t = y / 72; L = (5.4 + 5.6 * min(1, t * 3.2)) * (1 - 0.10 * t); n = 10 if t < 0.8 else 8; fase = q.random() * TAU
        for k in range(n):
            f = fase + k * TAU / n + q.normal() * 0.10; ut = A(math.cos(f), 0, math.sin(f)); side = np.cross(ut, (0, 1, 0)); c = paa(y); l = L * q.uniform(0.84, 1.10); ned = (0.50 if t > 0.12 else 0.95) * l * q.uniform(0.7, 1.25)
            lys = (0.78 + 0.22 * q.random()) * (0.84 + 0.30 * max(0, 1 - 3 * t)); tone = A(lys * q.uniform(0.86, 1.02), lys, lys * 0.80)
            sk = lambda pp, tone=tone, c=c: tone * np.clip(0.60 + 0.40 * np.hypot(pp[:, 0] - c[0], pp[:, 2] - c[2]) / 5.0, 0, 1)[:, None]
            gaffel = inne(c + ut * 0.52 * l * 0.9 - A(0, ned * 0.10, 0), 5.0); blad.append(ror(bue(c + ut * 0.4, c + ut * 0.30 * l + A(0, 0.07 * l, 0), gaffel, 3), [0.25, 0.24, 0.20], 3, False).farg(sk))
            for s in (-1, 1):
                e = inne(gaffel + ut * 0.30 * l + side * s * l * q.uniform(0.10, 0.20) - A(0, ned * q.uniform(0.75, 1.15), 0)); e2 = inne(gaffel + ut * 0.34 * l + side * s * l * 0.05 + A(0, -ned * 0.10, 0)); w = bue(gaffel, e2, e, 4)
                blad.append(ror(w, [0.20, 0.18, 0.14, 0.04], 3, False).farg(sk))
                if q.random() < 0.55 and t > 0.12:  # andre gaffel
                    g = inne(w[2] + side * -s * l * 0.10 + ut * 0.12 * l - A(0, ned * 0.62, 0)); blad.append(ror(bue(w[2], 0.5 * (w[2] + g) + ut * 0.3, g, 3), [0.14, 0.11, 0.04], 3, False).farg(sk))
        y += (1.6 + 2.9 * min(1, t * 2.0)) * q.uniform(0.85, 1.15)
    m.legg(blad, 'plante')
    m.anker('boble', 0, 72.3, 0); m.anker('bunn', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 66, 0)
    return m


def foliehylse():
    """Et ark aluminiumsfolie rullet vel én gang rundt et reagensrør på 16 mm, klemt inntil og knepet sammen under bunnen. Kanten øverst er revet."""
    m = Modell('foliehylse', benk=False, ligger=True); q = np.random.default_rng(9); H = 138.0; O = 8.6 * TAU; LAPP = 9.0
    # buelengden fra midt under bunnen og opp langs siden → radius og høyde
    prof = np.array([(0, 0.0, 0.2), (3.4, 3.4, 0.25), (6.8, 6.5, 1.4), (10.2, 8.1, 4.2), (13.4, 8.62, 7.2), (13.4 + H - 7.2, 8.62, H)]); S = prof[-1, 0]
    grovt = lambda u, v: 2.1 + 0.9 * math.sin(u * 0.31 + 1.7 * math.sin(v * 0.07)) * math.sin(v * 0.23 + 1.3 * math.sin(u * 0.19)) + (0.5 if v > 13 else 1.4)
    P = spredte(q, O + LAPP, S, grovt)
    bulk = stoy(np.c_[P[:, 0], P[:, 1] * 0.55, 0 * P[:, 0]], 0.55, 21) * 0.16 + q.normal(size=len(P)) * 0.06
    def form(P):
        u, v = P.T; r = np.interp(v, prof[:, 0], prof[:, 1]); y = np.interp(v, prof[:, 0], prof[:, 2]); t = np.clip((v - 9) / 6, 0, 1); a = u / 8.6
        ytre = np.clip((u - O + 3) / 3, 0, 1); indre = np.clip((LAPP + 2 - u) / 2, 0, 1)
        d = np.clip(8.62 + bulk * 1.5, 8.24, 9.25) - 8.62; d = np.where(indre > 0, np.minimum(d, -0.12), d); d = np.where(ytre > 0, np.maximum(d, 0.10) + 0.16 * ytre, d)
        kant = np.clip((v - S + 16) / 16, 0, 1) ** 2; y = y + kant * (1.7 * np.sin(a * 2 + 1) + 1.0 * np.sin(a * 5) + 0.7 * np.sin(a * 11 + 2) + bulk * 2.0); r = r * (1 - 0.02 * kant) + d * t + (1 - t) * np.abs(bulk) * 1.2 * np.clip(v / 4, 0, 1)
        return np.stack([r * np.cos(a), np.maximum(y, 0), r * np.sin(a)], 1)
    ut = folie(P, form); inn = folie(P, form, lambda c: c[:, 1] < S - 34).snu(); inn.v *= A(0.984, 1, 0.984)
    if (np.cross(ut.v[ut.f[:, 1]] - ut.v[ut.f[:, 0]], ut.v[ut.f[:, 2]] - ut.v[ut.f[:, 0]]) * ut.v[ut.f[:, 0]] * A(1, 0, 1)).sum() < 0:
        ut.snu(); inn.snu()
    m.legg(ut, 'alu_folie:krollet'); m.legg(inn, 'alu_folie:krollet')
    m.anker('bunn', 0, 0.8, 0, (0, -1, 0)); m.anker('grep', 0, H * 0.7, 0)
    return m


def plantelampe():
    """LED-arbeidslampe på tung fot. Svanehalsen og hodet er én del som dreies om foten; lyset går mot +x og 27° ned."""
    m = Modell('plantelampe'); v = math.radians(27); d = A(math.cos(v), -math.sin(v), 0)
    m.legg(dreie([(0, 1.4), (60, 1.4), (61, 0.6, 0.3), (64, 0.6, 0.6), (65, 3, 1.4), (65, 13, 3.2), (60, 16.2, 2), (0, 16.8)], 72), 'pulverlakk_moerk')
    m.legg(dreie([(0, 0), (61, 0), (61, 0.9)], 60), 'gummi')
    m.folie('plantelampe', rekt(54, 14, 2, 3), (0, 16.35, 43), lambda g: g.roter('x', 2), 0.35, 0.1)
    nd = m.node('dimmer', (30, 16.4, 22), (0, 1, 0)); m.legg(knott(9.5, 11, 18, 0.6, 1.2, 0.95).flytt(30, 16.4, 22), 'plast_svart', nd); m.legg(boks(1.3, 0.5, 6, 0.5, 0.1, 1, 2, x=30, y=26.9, z=17.2), 'plast_hvit', nd)
    m.legg(dreie([(8.4, 16.2), (8.4, 17.4, 0.5), (6.6, 17.8), (6.6, 16.8), (0, 16.8)], 30).flytt(-30, 0, 22), 'krom')
    nb = m.node('bryter', (-30, 16.8, 22)); m.legg(dreie([(6.2, 16.6), (6.2, 19.6, 0.8), (0, 20)], 28).flytt(-30, 0, 22), 'lys:bryter', nb)
    o = m.node('overdel', (0, 0, 0), (0, 1, 0)); C = A(34, 205, 0); bak = C - d * 26
    m.legg(dreie([(15, 16.4), (15, 21, 1.6), (9, 23, 1.2), (7.6, 34, 1), (5, 35)], 36).flytt(-18, 0, -14), 'plast_svart', o)
    P = spline([(-18, 24, -14), (-24, 74, -13), (-42, 134, -9), (-44, 186, -4), (-24, 220, 0), tuple(bak - d * 14), tuple(bak)], 18)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = round(s[-1] / 3.3); f = (np.arange(n)[:, None] + A(0, 0.16, 0.5, 0.84)).ravel() * s[-1] / n  # spiralslange: 3,3 mm mellom rillene
    m.legg(ror(np.stack([np.interp(f, s, P[:, i]) for i in range(3)], 1), np.tile(A(4.12, 4.46, 4.54, 4.46), n), 10), 'krom', o)
    def hode(g):
        return g.rett(d).flytt(*C)
    m.legg(hode(dreie([(9, -34), (11, -33, 0.8), (12, -20, 1), (12, -14)], 32)), 'plast_svart', o)
    m.legg(hode(dreie([(12, -16), (46, -15, 3), (54, -10, 3), (57, -2, 1), (57, 3.4, 1.0), (53.4, 4.2, 0.6), (52.6, 1.6)], 72)), 'pulverlakk_moerk', o)
    for i in range(18):  # kjøleribber bak
        a = i * TAU / 18; m.legg(hode(boks(36, 7, 1.7, 0.6, 0.3, 1, 2, x=0, y=-3.5).roter('z', 16).flytt(31.5, -17.4, 0).roter('y', math.degrees(a))), 'pulverlakk_moerk', o)
    m.legg(hode(dreie([(53, 1.2), (50.5, 2.0)] + [(r, y) for i in range(7) for r, y in ((49 - i * 6.2, 2.0 + i * 0.12), (45.6 - i * 6.2, 2.7 + i * 0.12))] + [(5.6, 2.9), (0, 3.4)], 56).hard(12)), 'lys:plante', o)
    m.anker('lys', *(C + d * 4), d); m.anker('bryter', -30, 20, 22); m.anker('dimmer', 30, 27, 22)
    nettkabel(m, 14, 9, -62)
    return m


# ------------------------------------------------------------------ energi i mat

def matholder():
    """Synål i kork, som står i en liten skål presset av aluminiumsfolie. Skåla tar imot aske og fett."""
    m = Modell('matholder'); q = np.random.default_rng(17)
    # flatt folieark: d er avstanden fra midten på arket. Bunnen er plan til 28,5 mm, veggen skrår opp, og kanten er brettet ut.
    prof = np.array([(0, 0, 1.0), (28.0, 28.0, 1.0), (29.4, 29.2, 1.5), (36.0, 32.6, 7.2), (37.4, 34.0, 7.5), (38.4, 34.8, 6.9)]); D = prof[-1, 0]
    P = [A(D + D * math.cos(a), D + D * math.sin(a)) for a in np.arange(120) * TAU / 120] + [p for p in spredte(q, 2 * D, 2 * D, lambda x, y: 1.7 + 0.8 * (0.5 + 0.5 * math.sin(x * 0.4 + 2 * math.sin(y * 0.3)))) if 11 < math.hypot(p[0] - D, p[1] - D) < D - 1.2]
    P = np.array(P); bulk = stoy(np.c_[P, 0 * P[:, 0]], 0.5, 23) * 0.18 + q.normal(size=len(P)) * 0.05
    def form(P, dy=0.0):
        x, z = (P - D).T; d = np.hypot(x, z); a = np.arctan2(z, x); r = np.interp(d, prof[:, 0], prof[:, 1]); y = np.interp(d, prof[:, 0], prof[:, 2]); v = np.clip((d - 28.5) / 6, 0, 1)
        fold = 0.55 * np.sin(a * 15 + 0.8 * np.sin(a * 4)) + 0.35 * np.sin(a * 26 + 1) + 0.2 * np.sin(a * 41 + 2)  # legg i veggen
        r = r + fold * 0.8 * v + bulk * 0.5 * v; y = y + bulk * (0.9 + 0.8 * v) + 0.35 * v * np.sin(a * 3 + 1); return np.stack([r * np.cos(a), np.maximum(y, 0.12) + dy, r * np.sin(a)], 1)
    ut = folie(P, form, lambda c: np.hypot(*(c - D).T) < 12.5)
    if ut.v[ut.f[:, 0]].size and np.cross(ut.v[ut.f[:, 1]] - ut.v[ut.f[:, 0]], ut.v[ut.f[:, 2]] - ut.v[ut.f[:, 0]])[:, 1].sum() < 0:
        ut.snu()
    under = folie(P, lambda P: form(P, -0.10), lambda c: np.hypot(*(c - D).T) < 27)
    if np.cross(under.v[under.f[:, 1]] - under.v[under.f[:, 0]], under.v[under.f[:, 2]] - under.v[under.f[:, 0]])[:, 1].sum() > 0:
        under.snu()
    m.legg(ut, 'alu_folie:krollet'); m.legg(under, 'alu_folie:krollet')
    yb = 1.0; kork = dreie([(0, yb), (14.4, yb), (15.1, yb + 0.7, 0.5)] + [(15.1 - 2.2 * i / 10, yb + 0.7 + 23.4 * i / 10) for i in range(1, 10)] + [(12.9, yb + 24.1, 0.8), (12.1, yb + 24.8, 0.5)] + [(r, yb + 24.8) for r in (9, 5, 1.4)] + [(0, yb + 24.8)], 48)
    n = kork.v * [1, 0, 1]; kork.v = kork.v + n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1) * (stoy(kork.v, 0.9)[:, None] * 0.07); m.legg(kork, 'kork')
    m.legg(dreie([(1.35, yb + 24.85), (0.5, yb + 24.2)], 12).snu(), 'spor')  # stikkhullet
    m.legg(dreie([(0.45, 24), (0.45, 56.5, 0.5), (0.26, 60.5), (0, 63.2)], 12), 'staal')
    m.anker('naal', 0, 57.2, 0); m.anker('flamme', 0, 64, 0); m.anker('grep', 0, 14, 0)
    return m


def _slabb(om, h, runding, topp, bunn=None, n=13, fro=0):
    """Flatt legeme med omriss i (x, z). topp(P Nx2) → høyde. Ringer innover gjør at flaten kan bules og bobles."""
    om = np.asarray(om, float); c = om.mean(0); R = []
    f = np.linspace(0, 1, n)[1:]
    def lag(k, y): return ring(c + (om - c) * k, 0) + A(0, 1, 0) * np.asarray(y).reshape(-1, 1)
    b = bunn or (lambda q: np.zeros(len(q)))
    for k in (0.02, 0.35, 0.68, 0.9):
        q = c + (om - c) * k; R.append(lag(k, b(q)))
    for a in np.linspace(0.15, 1.0, 4):
        k = 0.9 + 0.1 * math.sin(a * math.pi / 2); q = c + (om - c) * k; lo, hi = b(q), topp(q); R.append(lag(k, lo + (hi - lo) * (1 - math.cos(a * math.pi / 2)) * 0.5))
    for a in np.linspace(0.35, 1.0, 3):
        k = 1 - runding * (1 - math.cos(a * math.pi / 2)); q = c + (om - c) * k; lo, hi = b(q), topp(q); R.append(lag(k, lo + (hi - lo) * (0.5 + 0.5 * math.sin(a * math.pi / 2))))
    for k in (1 - runding) * (1 - f[:-1]):
        q = c + (om - c) * k; R.append(lag(k, topp(q)))
    q = c + (om - c) * 0.01; R.append(lag(0.01, topp(q)))
    return loft(R, True, True, 'boks')


def mat():
    """Mat som kan brennes, én variant per node, alle liggende med undersiden i y = 0 og nåla opp i midten."""
    m = Modell('mat')
    # halv cashewnøtt 22 × 12 × 5,5 mm: nyreformet, flat snittside ned
    nd = m.node('cashewnott', bak='variant'); s = 0.5 - 0.5 * np.cos(np.linspace(0.06, math.pi - 0.06, 27)); t = -1.9 + 3.8 * s; P = np.stack([8.0 * np.sin(t) * 1.02, np.zeros(27), 7.0 - 8.0 * np.cos(t)], 1)
    r = 5.0 * np.sin(np.pi * s) ** 0.44 * (1.06 - 0.22 * s)
    g = ror(P, r, 20); g.v[:, 1] = np.where(g.v[:, 1] < 0, g.v[:, 1] * 0.04, g.v[:, 1] * 1.12); g.v[:, 1] += 0.2 + 0.12 * stoy(g.v, 0.8, 1) * (g.v[:, 1] > 0.5); g.v[:, 2] -= 2.0
    m.legg(g.farg(lambda p: (0.9 + 0.1 * stoy(p, 0.7, 2))[:, None] * np.where((p[:, 1] < 0.5)[:, None], A(0.93, 0.86, 0.72), A(1, 1, 1))), 'mat:cashew', nd)
    # peanøttkjerne 15 × 9,2 mm, skilt i to halvdeler av en fure. Spiren er en liten spiss i den ene enden
    nd = m.node('peanott', bak='variant'); Q = []; K = 32; th = np.arange(K) * TAU / K
    snitt = [(-7.55, 0.5), (-7.4, 1.5), (-7.0, 2.6), (-6.3, 3.5), (-5.2, 4.2), (-3.6, 4.65), (-1.6, 4.75), (0.6, 4.65), (2.6, 4.45), (4.3, 4.1), (5.6, 3.5), (6.5, 2.75), (7.1, 1.95), (7.55, 1.25), (7.95, 0.75), (8.2, 0.3)]
    for x, w in snitt:
        fure = 1 - (0.05 + 0.05 * min(1, w / 4)) * np.exp(-(np.sin(th) / 0.10) ** 2); Q.append(np.stack([np.full(K, x), w * 0.96 * np.sin(th) * fure + 0.22 * max(0, x - 5), w * np.cos(th) * fure], 1))
    g = loft(Q, True, True); g.v[:, 1] += 4.5; g.v += (0.07 * stoy(g.v, 1.1, 4) * np.clip(1 - np.abs(g.v[:, 0]) / 8, 0, 1))[:, None] * A(0, 1, 1); g.v[:, 1] = np.maximum(g.v[:, 1], 0.05)
    m.legg(g.farg(lambda p: np.clip(0.96 + 0.09 * stoy(p, 0.8, 5) - 0.30 * np.exp(-((np.abs(p[:, 1] - 4.5) / 0.45) ** 2)) - 0.16 * np.clip((p[:, 0] - 5.5) / 2.5, 0, 1), 0.4, 1)[:, None] ** A(0.8, 1.1, 1.4)), 'mat:peanott', nd)
    # potetgullflak 48 × 38 mm, tynt og salformet, med blærer og brunere kant
    nd = m.node('potetgull', bak='variant'); th = np.arange(84) * TAU / 84; om = np.stack([(24 + 1.1 * np.sin(3 * th + 1) + 0.6 * np.sin(7 * th) + 0.35 * np.sin(13 * th + 1)) * np.cos(th), (19 + 1.2 * np.sin(2 * th) + 0.5 * np.sin(9 * th + 2) + 0.3 * np.sin(16 * th)) * np.sin(th)], 1)
    B = [(_r.uniform(-19, 19), _r.uniform(-15, 15), _r.uniform(1.5, 3.8), _r.uniform(0.35, 1.0) * (1 if _r.random() < 0.75 else -0.7)) for _ in range(38)]
    def sal(q):
        d = np.hypot(q[:, 0] / 24, q[:, 1] / 19); z = 0.0125 * q[:, 0] ** 2 - 0.0115 * q[:, 1] ** 2 + 5.2 + 0.5 * np.sin(q[:, 0] * 0.32 + 1) * np.cos(q[:, 1] * 0.41) + 0.55 * np.sin(np.arctan2(q[:, 1], q[:, 0]) * 7 + 1) * np.clip(d - 0.55, 0, 1) ** 1.5 * 2
        for x, y, r, h in B:
            u = np.hypot(q[:, 0] - x, q[:, 1] - y) / r; z = z + h * np.clip(1 - u * u, 0, 1) ** 1.5
        return z
    g = _slabb(om, 0.9, 0.02, lambda q: sal(q) + 0.85, sal, n=22); b0 = g.v[:, 1].min(); g.v[:, 1] -= b0
    m.legg(g.farg(lambda p: np.clip(1.03 - 0.50 * np.clip((np.hypot(p[:, 0] / 24, p[:, 2] / 19) - 0.72 + 0.10 * stoy(p, 0.22, 11)) / 0.28, 0, 1) ** 1.6 + 0.07 * stoy(p, 0.28, 6), 0.3, 1.0)[:, None] ** A(0.7, 1.15, 1.7)), 'mat:potetgull', nd)
    # knekkebrødbit 34 × 27 × 7 mm med rader av groper, brukket på to sider, og noen frø
    nd = m.node('knekkebrod', bak='variant'); kant = []
    for a, b, brukt in (((17, 13.5), (-17, 13.5), 1), ((-17, 13.5), (-17, -13.5), 1), ((-17, -13.5), (17, -13.5), 0), ((17, -13.5), (17, 13.5), 0)):
        for i in range(24):
            f = i / 24; p = A(*a) * (1 - f) + A(*b) * f; c = (0.7 * math.sin(f * 21) + 0.6 * math.sin(f * 47 + 2) + 0.35 * math.sin(f * 90 + 1)) * math.sin(math.pi * f) if brukt else 0; kant.append(p + (A(0, c) if a[1] == b[1] else A(c, 0)))
    def grop(q, s=1):
        rad = np.floor(q[:, 1] / 5.4 + 50); u = (q[:, 0] + (rad % 2) * 2.7) / 5.4; v = q[:, 1] / 5.4; d = np.hypot((u % 1) - 0.5, (v % 1) - 0.5); return (1.7 + 0.5 * np.sin(np.floor(u) * 3.1 + rad * 5.7)) * np.exp(-(d / 0.25) ** 2) * s
    pl = lambda q: np.stack([q[:, 0], q[:, 1], 0 * q[:, 0]], 1)
    g = _slabb(kant, 7, 0.035, lambda q: 6.6 - grop(q) + 0.28 * stoy(pl(q), 1.1, 7) + 0.35 * stoy(pl(q), 0.35, 12), lambda q: 0.2 + 0.2 * stoy(pl(q), 1.2, 8) + grop(q, 0.3), n=24)
    m.legg(g.farg(lambda p: np.clip(0.80 + 0.05 * (p[:, 1] - 3) + 0.10 * stoy(p, 0.6, 9), 0.4, 1)[:, None] ** A(0.9, 1.1, 1.3)), 'mat:knekkebrod', nd)
    for i in range(14):
        x, z = _r.uniform(-14.5, 14.5), _r.uniform(-11, 11); f = dreie([(0, -0.55), (0.55, -0.35), (0.6, 0, 0.3), (0, 0.45)], 8).skaler(1.9 if i % 3 else 1.1, 1, 1).roter('y', _r.random() * 180).flytt(x, 6.35 - float(grop(np.array([[x, z]]))[0]), z); m.legg(f, 'mat:fro', nd)
    m.anker('feste', 0, 0, 0, (0, -1, 0)); m.anker('flamme', 0, 3.5, 0); m.anker('grep', 0, 4, 0)
    return m


# ------------------------------------------------------------------ dryppebrett og metallstrimmel

BRONN = [(x, z) for z in (-26, 0, 26) for x in (-39, -13, 13, 39)]


def dryppebrett():
    """Hvitt glassert porselen 112 × 86 × 14 mm med 4 × 3 brønner à 1,2 mL. Brønnene fylles av egne beholdere (dryppbronn)."""
    m = Modell('dryppebrett'); R, D, H = 11.0, 7.0, 13.0
    m.legg(plate(rekt(112, 86, 8, 7), [sirkel(R + 0.95, 28, x, z) for x, z in BRONN], H, 1.6, 3, hb=0, ao_bunn=0.3), 'porselen')
    k = (R * R + D * D) / (2 * D); prof = [(k * math.sin(a), H - D + k * (1 - math.cos(a))) for a in np.linspace(0, math.asin(R / k), 7)]
    for i, (x, z) in enumerate(BRONN):
        m.legg(dreie(prof[:-1] + [(R - 0.02, H - 0.05, 0.2), (R + 0.2, H + 0.5, 0.3), (R + 0.95, H + 0.55, 0.4), (R + 1.5, H - 0.05)], 32).snu().flytt(x, 0, z), 'porselen')
        m.anker(f'bronn{i + 1}', x, H - D - 0.55, z)
    m.folie('dryppebrett', rekt(108, 82, 5, 3), (0, H + 0.02, 0), None, 0.01, 0, mat='merke:dryppebrett', hull=[sirkel(R + 1.6, 32, x, z) for x, z in BRONN])
    for x in (-46, 46):
        for z in (-34, 34):
            m.legg(dreie([(0, 0), (4, 0), (4.4, 0.4, 0.3), (4.6, 1.2)], 14).flytt(x, -0.02, z), 'bisk')
    m.anker('topp', 0, H, 0)
    return m


def metallstrimmel():
    """Utskiftbar metallstrimmel 100 × 15 × 1 mm spent fast mellom to polskruer på vanlig koblingssokkel."""
    m = Modell('metallstrimmel'); sokkel(m, 'metallstrimmel', 126, 58, (('a', -46, 0, 'plast_svart'), ('b', 46, 0, 'plast_svart')), topp=True)
    for x in (-46, 46):
        m.legg(boks(20, 1.0, 21, 2.5, 0.3, 1, 3, x=x, y=15), 'plast_moerk')
        m.legg(boks(4.4, 1.2, 19, 1, 0.3, 1, 2, x=x - math.copysign(12.5, x), y=17.0), 'messing')
        for z in (-8.2, 8.2):
            m.skru((x - math.copysign(12.5, x), 18.1, z), r=1.9, h=1.2)
    nd = m.node('strimmel', (0, 16, 0)); m.legg(boks(100, 1, 15, 0.9, 0.2, 1, 2, y=16.02, uv='boks:x'), 'el', nd)
    m.anker('strimmel', 0, 17, 0)
    return m


# ------------------------------------------------------------------ tørking

def torkeskap():
    """Lite tørkeskap 300 × 250 × 330 utvendig, 212 × 176 × 200 innvendig, med vindu i døra, to rister og digital styring under."""
    m = Modell('torkeskap'); W, H, D = 300, 326, 250; Y0, Y1, B = 96, 298, 212; zf = D / 2 - 26
    # mantelen er en plate med hull, ført bakover, og ryggen er en egen plate
    m.legg(plate(rekt(W, H - 8, 9, 5), [rekt(B, Y1 - Y0, 5, 4, 0, (H + 8) / 2 - (Y0 + Y1) / 2)], D - 26, 5, 3, hb=1.6).roter('x', 90).flytt(0, (H + 8) / 2, -D / 2), 'pulverlakk_lys')
    m.legg(boks(W - 14, H - 22, 3, 4, 1, 1, 4, y=15, z=-D / 2 + 0.2), 'pulverlakk_lys')
    zb = zf - 174; T = [boks(B - 1, 1, 175, 2, 0.2, 1, 2, y=Y0, z=zf - 88), boks(B - 1, 1, 175, 2, 0.2, 1, 2, y=Y1 - 1.2, z=zf - 88), boks(B - 1, Y1 - Y0 - 2, 1, 0.4, 0.2, 1, 1, y=Y0 + 1, z=zb)]
    T += [boks(1, Y1 - Y0 - 2, 175, 0.4, 0.2, 1, 1, x=s * (B / 2 - 0.8), y=Y0 + 1, z=zf - 88) for s in (-1, 1)]; m.legg(T, 'staal_borstet')
    # viftegitter bak og føler
    m.legg([boks(70, 2, 1.2, 0.8, 0.2, 1, 2, y=Y0 + 86 + i * 6, z=zb + 0.8) for i in range(8)], 'spor'); m.legg(ror([(70, Y1 - 40, zb), (70, Y1 - 40, zb + 26)], 2, 10), 'staal')
    for y in (Y0 + 22, Y0 + 104):  # rister på skinner
        for s in (-1, 1):
            m.legg(boks(4, 3, 160, 0.8, 0.4, 1, 2, x=s * (B / 2 - 3), y=y - 3.4, z=zf - 88), 'staal')
        m.legg([ror(bane([(-102, y, zf - 14, 6), (102, y, zf - 14, 6), (102, y, zf - 164, 6), (-102, y, zf - 164, 6), (-102, y, zf - 15)]), 1.7, 8)] + [ror([(x, y + 0.6, zf - 14), (x, y + 0.6, zf - 164)], 1.1, 6) for x in range(-92, 93, 11)], 'krom')
    for x in (-124, 124):
        for z in (-108, 78):
            fot(m, x, z, 9, 12)
    # styrepanel
    p = Panel(m, (0, 49, zf), 90)
    p.folie('torkeskap', rekt(276, 60, 5, 4), y=-0.2, h=0.8, b=0.25, hull=[rekt(74, 30, 2, 2, -40, -4)]); p.skjerm('torkeskap', 74.4, 30.4, -40, -4, y=0.05, type='led')
    for i, x in enumerate((20, 40, 60)):
        p.legg(prisme(rekt(15, 11, 3, 4), 1.2, 0.5, 2, bunn=False).flytt(x, 0.4, -4), 'plast_blaa' if i == 2 else 'plast_graa')
    p.legg(plate(rekt(26, 34, 3, 3), [rekt(18, 26, 1, 2)], 2.4, 0.6, y=0.3).flytt(112, 0, -2), 'plast_svart'); nd = m.node('bryter', p.pkt(112, 1, -2), (1, 0, 0))
    v = sidehus([(-12.6, -2), (-12.6, 2.4, 0.6), (0, 3.2, 9), (12.6, 6.0, 0.6), (12.6, -2)], 17, 0.6, 1).flytt(112, 0.6, -2); p.plasser(v); m.legg(v, 'lys:bryter', nd)
    # dør med dobbelt glass, hengslet til venstre
    x0 = -W / 2 + 4; nd = m.node('dor', (x0, 0, zf + 3), (0, 1, 0), bak='fri'); dw, dh = W - 6, 220; ym = Y0 - 8 + dh / 2; om = rekt(dw, dh, 8, 5); hul = rekt(164, 134, 8, 5)
    def staa(g):
        return g.roter('x', 90).flytt(0, ym, 0)
    m.legg(staa(plate(om, [hul], 26, 3.5, 3, ao_bunn=1)).flytt(0, 0, zf + 2.5), 'pulverlakk_lys', nd)
    m.legg(staa(plate(rekt(B + 22, Y1 - Y0 + 14, 9, 4), [rekt(B + 8, Y1 - Y0, 6, 4)], 3, 1.2, 2, ao_bunn=1)).flytt(0, Y0 + (Y1 - Y0) / 2 - ym, zf + 0.3), 'silikon', nd)
    m.legg(staa(plate(rekt(171, 141, 10, 5), [rekt(158, 128, 7, 5)], 2.2, 0.8, 2, ao_bunn=1)).flytt(0, 0, zf + 27.4), 'plast_moerk', nd)
    for z in (6, 24):
        m.legg(staa(prisme(rekt(163, 133, 8, 4), 3, 0.2)).flytt(0, 0, zf + z), 'glass', nd)
    for s in (-1, 1):
        m.legg(dreie([(5.4, 0), (5.4, 14, 0.8), (4.4, 15)], 20).rett((0, 0, 1)).flytt(118, ym + s * 48, zf + 27), 'krom', nd)
    m.legg(ror([(118, ym - 62, zf + 46), (118, ym + 62, zf + 46)], 6, 18), 'staal_borstet', nd)
    for s in (-1, 1):  # hengsler
        m.legg(dreie([(0, 0), (5, 0, 0.6), (5, 26, 0.6), (0, 26)], 18).flytt(x0 - 1, ym + s * 82 - 13, zf + 3), 'staal')
    for i, y in enumerate((Y0 + 22, Y0 + 104)):
        m.anker(f'hylle{i + 1}', 0, y + 1.8, zf - 88)
    m.anker('dor', 118, ym, zf + 52, (0, 0, 1)); m.anker('foler', 70, Y1 - 40, zb + 26, (0, 0, 1))
    m.legg(dreie([(13, H - 0.6), (13, H + 9, 1.2), (10, H + 10), (9, H + 2)], 28).flytt(-70, 0, -60), 'krom')  # avtrekksstuss
    nettkabel(m, 90, 40, -D / 2)
    return m


def eksikkator():
    """Eksikator i tykt glass, Ø 184 mm over flensen, med porselensplate, silikagel under og lokk med knott."""
    m = Modell('eksikkator'); n = 72; yf = 104.0
    m.legg(dreie([(0, 7), (52, 5, 2), (54, 0, 1.5), (62, 0, 2), (64, 6, 3), (63, 34, 14), (57, 48, 6), (58, 54, 6), (76, 64, 10), (79, 94, 4), (92, 99, 1.6), (92, yf, 0.8), (75, yf, 0.8), (74, 68, 9), (54, 56, 5), (52.6, 48, 5), (58, 34, 12), (58, 13, 6), (0, 12)], n), 'glass')
    m.legg(dreie([(76, yf + 0.05), (91, yf + 0.05)], n).snu(), 'slip')
    # porselensplate med hull, hviler på innsnevringen
    hull = [sirkel(5, 14)] + [sirkel(4, 12, 26 * math.cos(a), 26 * math.sin(a)) for a in np.arange(6) * TAU / 6] + [sirkel(4, 12, 49 * math.cos(a), 49 * math.sin(a)) for a in (np.arange(12) + 0.5) * TAU / 12]
    m.legg(plate(sirkel(66, 60), hull, 5, 1.0, 2, y=65.5, hb=0.5, ao_bunn=1), 'porselen')
    # silikagel: et lag kuler på en seng
    q = np.random.default_rng(3); pts = []
    for i in range(-11, 12):
        for j in range(-12, 13):
            x, z = (i + (j % 2) * 0.5) * 5.3, j * 4.6
            if math.hypot(x, z) < 54:
                pts.append((x + q.normal() * 0.45, 26.6 + q.normal() * 0.7, z + q.normal() * 0.45, q.uniform(2.3, 3.0)))
    kule = dreie([(0, -1), (0.8, -0.6), (0.98, 0.2), (0.6, 0.8), (0, 1)], 6)
    m.legg([kule.kopi().skaler(r).flytt(x, y, z).farg(lambda p, f=q.uniform(0.72, 1.0): np.full((len(p), 3), f)) for x, y, z, r in pts], 'torkemiddel'); m.legg(dreie([(55.4, 25.4), (0, 26.0)], 40).farg((0.5, 0.5, 0.5)), 'torkemiddel')
    n1, rader = 62, []  # siden av laget: kuler i forskjøvne rader som ett sammenhengende, bulkete skall
    for y in np.linspace(12.6, 28.2, 16):
        t = np.arange(n1 * 3) * TAU / (n1 * 3); u = t / TAU * n1; v = (y - 12.6) / 4.6; b = np.zeros(len(t)); v0 = np.floor(v)
        for r in (v0 - 1, v0, v0 + 1):
            du = (u + (r % 2) * 0.5 + 0.5) % 1 - 0.5; b = np.maximum(b, 1 - (du / 0.60) ** 2 - ((v - r - 0.5) / 0.60) ** 2)
        R = 54.4 + 2.9 * np.sqrt(np.clip(b, 0, 1)); R = R - 0.5 * max(0, y - 25) ** 1.5; rader.append(np.stack([R * np.cos(t), np.full(len(t), y), R * np.sin(t)], 1))
    m.legg(loft(rader).farg(lambda p: np.clip(0.35 + 0.62 * (np.hypot(p[:, 0], p[:, 2]) - 54.4) / 2.9, 0.3, 1)[:, None] * np.ones(3)), 'torkemiddel')
    nd = m.node('lokk', (0, yf, 0))
    m.legg(dreie([(75, yf + 0.3), (92, yf + 0.3, 0.6), (92, yf + 5, 1.4), (81, yf + 9, 4), (74, yf + 26, 14), (52, yf + 48, 20), (18, yf + 58, 8), (9, yf + 61, 3), (8, yf + 66, 3), (15, yf + 74, 5), (14, yf + 84, 6), (0, yf + 86)], n), 'glass', nd)
    m.legg(dreie([(75, yf + 0.3), (70, yf + 24, 14), (50, yf + 43, 19), (0, yf + 53)], n).snu(), 'glass', nd)
    m.legg(dreie([(75.5, yf + 0.25), (91.5, yf + 0.25)], n), 'slip', nd)
    m.anker('plate', 0, 70.5, 0); m.anker('lokk', 0, yf + 80, 0)
    return m


def analysevekt():
    """Analysevekt 0,001 g, 210 × 310 × 288: vindskjold med glass i aluminiumsramme, skyvedør på høyre side, rund stålskål og LCD."""
    m = Modell('analysevekt'); W = 206; z0, z1 = -112.0, 58.0; yb, yt = 62.0, 282.0
    m.legg(sidehus([(-146, 5, 3), (-149, 18, 1), (153, 18, 1), (150, 5, 3)], W - 5, 3, 2, laas=(1,)), 'plast_moerk')
    m.legg(sidehus([(-150, 18.8, 1), (-150, 60, 8), (62, 60, 8), (146, 30, 10), (154, 18.8, 2)], W, 6, 3), 'plast_hvit')
    for x in (-84, 84):
        fot(m, x, 126); m.legg(knott(11, 7, 24, 0.7, 0.8, 1).flytt(x, 0.4, -126), 'plast_svart'); fot(m, x, -126, 2, 7)
    # tårn bak og bunnplate i kammeret
    m.legg(boks(192, yt - 60, 34, 6, 3, 2, 4, y=60, z=-131), 'plast_hvit'); m.legg(boks(186, 2, z1 - z0 - 6, 3, 0.5, 1, 3, y=59.6, z=(z0 + z1) / 2), 'staal_borstet')
    # ramme
    for s in (-1, 1):
        m.legg(boks(7, yt - yb, 7, 1.6, 0.8, 1, 3, x=s * 92, y=yb - 1, z=z1 - 3.5), 'aluminium')
        for y in (yb - 1, yt - 7):
            m.legg(boks(5, 6, z1 - z0 - 4, 1, 0.6, 1, 2, x=s * 93, y=y, z=(z0 + z1) / 2 - 2), 'aluminium')
    for y in (yb - 1, yt - 7):
        m.legg(boks(178, 6, 5, 1, 0.6, 1, 2, y=y, z=z1 - 3), 'aluminium')
    m.legg(boks(178, yt - yb - 12, 3, 0.4, 0.2, 1, 1, y=yb + 5, z=z1 - 3), 'glass'); m.legg(boks(3, yt - yb - 12, z1 - z0 - 10, 0.4, 0.2, 1, 1, x=-93, y=yb + 5, z=(z0 + z1) / 2), 'glass')
    m.legg(boks(184, 3, z1 - z0 - 4, 0.6, 0.2, 1, 2, y=yt - 3.4, z=(z0 + z1) / 2), 'glass')
    # høyre side er skyvedør med håndtak
    nd = m.node('dor', (93, yb, 0)); m.legg(boks(3, yt - yb - 13, z1 - z0 - 12, 0.4, 0.2, 1, 1, x=93.4, y=yb + 5.5, z=(z0 + z1) / 2), 'glass', nd)
    m.legg(boks(9, 46, 9, 3, 1.4, 2, 4, x=98.6, y=yb + 84, z=z1 - 18), 'plast_moerk', nd); m.legg(boks(4.2, yt - yb - 14, 3.4, 0.8, 0.4, 1, 2, x=93.4, y=yb + 6, z=z1 - 10), 'aluminium', nd)
    # skål med krage
    zc = -28; m.legg(dreie([(52, 61.4), (52, 66, 1), (49.6, 66.6, 0.4), (49, 62)], 60).flytt(0, 0, zc), 'staal_borstet'); m.legg(dreie([(6, 60), (6, 74)], 18).flytt(0, 0, zc), 'staal')
    m.legg(dreie([(0, 74), (43.4, 74), (44, 74.5, 0.3), (44, 76.2, 0.6), (43.2, 76.6, 0.2), (42, 75.9, 0.3), (0, 75.8)], 64).flytt(0, 0, zc), 'staal_borstet')
    a = math.degrees(math.atan2(30, 84)); p = Panel(m, (0, 45.6, 103.4), a)
    p.folie('analysevekt', rekt(186, 70, 6, 4), y=-0.3, h=0.8, b=0.25, hull=[rekt(98, 34, 2, 2, -30, -8)]); p.skjerm('analysevekt', 98.4, 34.4, -30, -8, y=0.05)
    for i, (x, z) in enumerate(((44, -17), (72, -17), (44, 2), (72, 2))):
        p.legg(prisme(rekt(23, 12, 5.5, 5), 1.0, 0.45, 2, bunn=False).flytt(x, 0.3, z), 'plast_graa' if i else 'plast_blaa')
    p.folie('analysevekt_taster', rekt(54, 34, 1, 1, 58, -7.5), y=1.32, h=0.02, b=0, mat='merke:analysevekt_taster'); p.anker('tara', 44, 1.4, -17)
    yl = 63.2; m.legg(dreie([(5.9, -7), (5.9, 0.6, 0.6), (4.7, 0.8), (4.5, 0.1)], 28).flytt(-76, yl, 40), 'krom'); m.legg(dreie([(4.7, 0.0), (3.4, 0.55), (0, 0.8)], 24).flytt(-76, yl, 40), 'libelle')
    nettkabel(m, 60, 34, -148); m.anker('skal', 0, 75.8, zc); m.anker('dor', 104, yb + 107, z1 - 18, (1, 0, 0))
    return m


def tlclokk():
    """Slipt glasslokk med knott til TLC-kammeret. Origo er undersiden av lokket, som ligger på glasskanten."""
    m = Modell('tlclokk', benk=False)
    m.legg(dreie([(0, -4), (28.4, -4, 1), (28.8, -0.2, 0.4), (34.2, 0, 0.6), (34.6, 3.4, 1.2), (30, 5.2, 1.4), (9, 6.4, 2), (6, 8.4, 1.5), (6.4, 11, 2), (10, 14, 3), (9.6, 19, 3.4), (0, 20.6)], 60), 'glass')
    m.legg(dreie([(28.9, -0.25), (34.1, -0.05)], 60), 'slip'); m.anker('knott', 0, 20.6, 0)
    return m


ALLE = [smeltepunktapparat, kapillarror, vannplante, foliehylse, plantelampe, matholder, mat, dryppebrett, metallstrimmel, torkeskap, eksikkator, analysevekt, tlclokk]
