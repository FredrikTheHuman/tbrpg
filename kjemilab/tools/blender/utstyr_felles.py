"""Felles geometriverktøy for utstyrsmodellene.

Alt modelleres i MILLIMETER i three.js-akser (x høyre, y opp, z mot betrakteren), med undersiden i y = 0.
Hver primitiv gir en Geo med to UV-sett: uv0 (dm, til detaljteksturer, eller 0..1 på trykte folier) og
uv1 (øyer i mm som pakkes i felles AO-atlas av utstyr_eksport.py).
"""
import math
import numpy as np
import bpy  # må lastes før mathutils
from mathutils import geometry as mgeo, Vector

TAU = math.tau
_rng = np.random.default_rng(7)


def A(*x):
    return np.asarray(x, float)


# ------------------------------------------------------------------ geometri

class Geo:
    """v: Nx3, f: Mx4 (fjerde = -1 for trekant), uv/uv1: Mx4x2, isl: M, col: Nx3 (lineær multiplikator), ao: tetthet per øy."""

    def __init__(s, v, f, uv, uv1, isl, ao=None):
        s.v = np.asarray(v, float).reshape(-1, 3)
        s.f = np.asarray(f, int).reshape(-1, 4)
        s.uv = np.asarray(uv, float).reshape(-1, 4, 2)
        s.uv1 = np.asarray(uv1, float).reshape(-1, 4, 2)
        s.isl = np.asarray(isl, int).reshape(-1)
        s.col = np.ones((len(s.v), 3))
        s.ao = np.ones(s.isl.max() + 1 if len(s.isl) else 0) if ao is None else np.asarray(ao, float)
        s.vinkel = 50.0
        s.vn = None

    def kopi(s):
        g = Geo(s.v.copy(), s.f.copy(), s.uv.copy(), s.uv1.copy(), s.isl.copy(), s.ao.copy())
        g.col = s.col.copy(); g.vinkel = s.vinkel
        return g

    # -- plassering
    def flytt(s, x=0, y=0, z=0):
        s.v = s.v + A(x, y, z); return s

    def skaler(s, x=1, y=None, z=None):
        y = x if y is None else y; z = x if z is None else z
        s.v = s.v * A(x, y, z)
        return s.snu() if x * y * z < 0 else s

    def roter(s, akse, grader, om=(0, 0, 0)):
        a = math.radians(grader); c, k = math.cos(a), math.sin(a)
        M = {'x': [[1, 0, 0], [0, c, -k], [0, k, c]], 'y': [[c, 0, k], [0, 1, 0], [-k, 0, c]], 'z': [[c, -k, 0], [k, c, 0], [0, 0, 1]]}[akse]
        o = A(*om); s.v = (s.v - o) @ np.array(M).T + o; return s

    def rett(s, retning, om=(0, 0, 0)):
        """Roterer +y til å peke langs retning."""
        d = A(*retning); d = d / np.linalg.norm(d); y = A(0, 1, 0)
        k = np.cross(y, d); c = float(y @ d); o = A(*om)
        if c < -0.99999:
            return s.roter('x', 180, om)
        K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
        R = np.eye(3) + K + K @ K / (1 + c)
        s.v = (s.v - o) @ R.T + o; return s

    def snu(s):
        tri = s.f[:, 3] < 0
        q = [0, 3, 2, 1]; t = [0, 2, 1, 3]
        for n in ('f', 'uv', 'uv1'):
            a = getattr(s, n); b = a[:, q].copy(); b[tri] = a[tri][:, t]; setattr(s, n, b)
        return s

    def form(s, fn):
        """fn(p Nx3) → Nx3"""
        s.v = np.asarray(fn(s.v.copy()), float); return s

    def farg(s, fn):
        """fn(p) → Nx3 multiplikator (lineær) eller konstant."""
        c = fn(s.v) if callable(fn) else np.tile(A(*fn), (len(s.v), 1))
        s.col = s.col * c; return s

    def hard(s, vinkel):
        s.vinkel = vinkel; return s

    def aof(s, k):
        s.ao = s.ao * k; return s

    # -- uv0
    def boksuv(s, aarer=None, forskyv=True):
        """Boksprojeksjon i dm. aarer = akse som skal ligge langs v (treårer, børsteretning)."""
        n = np.abs(flatenormaler(s)); d = n.argmax(1)
        off = _rng.random(2) * 5 if forskyv else A(0, 0)
        g = {'x': 0, 'y': 1, 'z': 2}.get(aarer)
        P = s.v[np.maximum(s.f, 0)] / 100.0
        for ax in range(3):
            m = d == ax
            if not m.any():
                continue
            rest = [i for i in range(3) if i != ax]
            if g is None:
                u, v = (0, 1) if ax == 2 else ((2, 1) if ax == 1 and False else (rest[0], rest[1]))
            elif g == ax:
                u, v = rest
            else:
                v = g; u = [i for i in rest if i != g][0]
            s.uv[m, :, 0] = P[m][:, :, u] + off[0]
            s.uv[m, :, 1] = P[m][:, :, v] * (0.12 if g == ax else 1) + off[1]
        return s

    def __add__(s, o):
        return samle([s, o])


def samle(gs):
    gs = [g for g in gs if g is not None]
    nv = np.cumsum([0] + [len(g.v) for g in gs]); ni = np.cumsum([0] + [len(g.ao) for g in gs])
    f = [np.where(g.f < 0, -1, g.f + nv[i]) for i, g in enumerate(gs)]
    r = Geo(np.concatenate([g.v for g in gs]), np.concatenate(f), np.concatenate([g.uv for g in gs]),
            np.concatenate([g.uv1 for g in gs]), np.concatenate([g.isl + ni[i] for i, g in enumerate(gs)]),
            np.concatenate([g.ao for g in gs]))
    r.col = np.concatenate([g.col for g in gs]); r.vinkel = max(g.vinkel for g in gs)
    return r


def flatenormaler(g):
    p = g.v[np.maximum(g.f, 0)]; tri = g.f[:, 3] < 0
    n = np.cross(p[:, 2] - p[:, 0], np.where(tri[:, None], p[:, 1] - p[:, 0], p[:, 3] - p[:, 1]))
    n[tri] = np.cross(p[tri, 1] - p[tri, 0], p[tri, 2] - p[tri, 0])
    # firkant: diagonalkryss gir 2·areal, trekant også
    l = np.linalg.norm(n, axis=1, keepdims=True); l[l == 0] = 1
    return n / l


# ------------------------------------------------------------------ 2D-omriss

def rundet(pts, lukket=False, q=1.0):
    """Runder hjørner. Punkt = (x, y) eller (x, y, radius[, segmenter])."""
    n = len(pts); ut = []
    for i, p in enumerate(pts):
        P = A(p[0], p[1]); r = p[2] if len(p) > 2 else 0
        if r <= 0 or (not lukket and i in (0, n - 1)):
            ut.append(P); continue
        a, b = A(*pts[i - 1][:2]) - P, A(*pts[(i + 1) % n][:2]) - P
        la, lb = np.linalg.norm(a), np.linalg.norm(b); a /= la; b /= lb
        th = math.acos(np.clip(a @ b, -1, 1)); sving = math.pi - th
        if sving < 0.02:
            ut.append(P); continue
        t = min(r / math.tan(th / 2), 0.499 * la, 0.499 * lb); r = t * math.tan(th / 2)
        k = int(p[3]) if len(p) > 3 else max(1, round(q * sving / 0.55))
        c = P + (a + b) / np.linalg.norm(a + b) * (r / math.sin(th / 2))
        s, e = P + a * t - c, P + b * t - c
        a0 = math.atan2(s[1], s[0]); d = math.atan2(e[1], e[0]) - a0
        d = (d + math.pi) % TAU - math.pi
        ut += [c + r * A(math.cos(a0 + d * j / k), math.sin(a0 + d * j / k)) for j in range(k + 1)]
    return np.array(ut)


def rekt(w, d, r=0, k=4, x=0, z=0):
    """Avrundet rektangel i (x, z), rekkefølge med økende vinkel fra +x mot +z."""
    a, b = w / 2, d / 2
    return rundet([(x + a, z + b, r, k), (x - a, z + b, r, k), (x - a, z - b, r, k), (x + a, z - b, r, k)], True)


def sirkel(r, n=24, x=0, z=0, fase=0):
    t = np.arange(n) * TAU / n + fase
    return np.stack([x + r * np.cos(t), z + r * np.sin(t)], 1)


def omlop(P):
    """Sørger for økende vinkel fra +x mot +z."""
    P = np.asarray(P, float); s = np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    return P if s > 0 else P[::-1]


def innsett(P, d):
    """Forskyver lukket omriss innover med d (gjæring på hjørnene)."""
    P = np.asarray(P, float); e = np.roll(P, -1, 0) - P; e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    n = np.stack([-e[:, 1], e[:, 0]], 1); np_ = np.roll(n, 1, 0)
    m = n + np_; m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    c = np.maximum((m * n).sum(1, keepdims=True), 0.35)
    return P + m / c * d


# ------------------------------------------------------------------ flater

def loft(ringer, bunn=False, topp=False, uv='param', ao_bunn=1.0, ao_topp=1.0, lukket=True):
    """Hud mellom ringer (samme antall punkter). Ringer går «oppover»; punktene fra +x mot +z."""
    R = np.asarray(ringer, float); m, n = R.shape[:2]
    V, F, UV, U1, I, AO = [], [], [], [], [], []
    idx = np.zeros((m, n), int); k = 0
    for j in range(m):
        if np.ptp(R[j], 0).max() < 1e-7:
            V.append(R[j, 0]); idx[j] = k; k += 1
        else:
            V.extend(R[j]); idx[j] = np.arange(n) + k; k += n
    nn = n if lukket else n - 1
    om = [np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(r, -1, 0) - r, axis=1))]) for r in R]
    omk = max(o[nn] for o in om); jmax = int(np.argmax([o[nn] for o in om])); us = om[jmax]
    steg = np.linalg.norm(np.diff(R, axis=0), axis=2).max(1); vs = np.concatenate([[0], np.cumsum(steg)])
    for j in range(m - 1):
        for i in range(nn):
            i2 = (i + 1) % n
            q = [idx[j, i], idx[j + 1, i], idx[j + 1, i2], idx[j, i2]]
            t = [(us[i], vs[j]), (us[i], vs[j + 1]), (us[i + 1], vs[j + 1]), (us[i + 1], vs[j])]
            if q[0] == q[3]:
                q, t = [q[0], q[1], q[2], -1], [((us[i] + us[i + 1]) / 2, vs[j]), t[1], t[2], (0, 0)]
            elif q[1] == q[2]:
                q, t = [q[0], q[1], q[3], -1], [t[0], ((us[i] + us[i + 1]) / 2, vs[j + 1]), t[3], (0, 0)]
            F.append(q); UV.append(t); U1.append(t); I.append(0)
    AO.append(1.0)
    for paa, j, rev, a in ((bunn, 0, False, ao_bunn), (topp, m - 1, True, ao_topp)):
        if not paa:
            continue
        P = R[j]; c = P.mean(0); e1 = P[0] - c; e1 = e1 / np.linalg.norm(e1)
        nrm = np.zeros(3)
        for i in range(n):
            nrm += np.cross(P[i] - c, P[(i + 1) % n] - c)
        nrm /= np.linalg.norm(nrm); e2 = np.cross(nrm, e1)
        L = np.stack([(P - c) @ e1, (P - c) @ e2], 1)
        for q in lokkflater(L, paa):
            q = list(q)
            if rev:
                q = q[::-1]
            t = [tuple(L[i]) for i in q]
            if len(q) == 3:
                q = q + [None]; t = t + [(0, 0)]
            F.append([idx[j, i] if i is not None else -1 for i in q]); UV.append(t); U1.append(t); I.append(len(AO))
        AO.append(a)
    g = Geo(V, F, np.array(UV) / 100.0, U1, I, AO)
    if uv == 'param':
        g.uv += _rng.random(2) * 3
    else:
        g.boksuv(None if uv == 'boks' else uv[-1])
    return g


def lokkflater(L, maate=True):
    n = len(L)
    if maate == 'fri':
        return [t for t in _tess([L])]
    ut = []; i, k = 0, n - 1
    while k - i > 2:
        ut.append((i, i + 1, k - 1, k)); i += 1; k -= 1
    if k - i == 2:
        ut.append((i, i + 1, k))
    return ut


def _tess(kurver):
    """Triangulerer polygon med hull. Returnerer indekser i sammenslått punktliste, vendt som første kurve."""
    pts = np.concatenate(kurver)
    tris = mgeo.tessellate_polygon([[Vector((p[0], p[1], 0)) for p in k] for k in kurver])
    ut = []
    def ar(a, b, c):
        return (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[c][0] - pts[a][0]) * (pts[b][1] - pts[a][1])
    k0 = kurver[0]; s = np.sum(k0[:, 0] * np.roll(k0[:, 1], -1) - np.roll(k0[:, 0], -1) * k0[:, 1])
    for t in tris:
        w = ar(*t)
        if abs(w) < 1e-9:
            continue
        ut.append(tuple(t) if w * s > 0 else (t[0], t[2], t[1]))
    return ut


def _innsett_kanter(P, d, w):
    """Forskyver hver kant i en mangekant innover med d·w[i] og skjærer nabokantene mot hverandre."""
    n = len(P); L = []
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]; e = (b - a) / np.linalg.norm(b - a); L.append((a + A(-e[1], e[0]) * d * w[i], e))
    ut = []
    for i in range(n):
        (p, e), (q, f) = L[i - 1], L[i]; k = e[0] * f[1] - e[1] * f[0]
        ut.append(q if abs(k) < 1e-6 else p + e * (((q - p)[0] * f[1] - (q - p)[1] * f[0]) / k))
    return np.array(ut)


def sidehus(profil, bredde, b=2.0, k=2, laas=(-1,), uv='boks'):
    """Kabinett: sideprofil i (z, y[, runding]) ekstrudert langs x, sentrert. Sidekantene rundes med b.
    laas = kanter i profilen som ikke trekkes inn (skilleflater mot en annen kabinettdel)."""
    P = np.array([p[:2] for p in profil], float); r = [p[2] if len(p) > 2 else 0.01 for p in profil]; n = len(P)
    w = np.ones(n); w[list(laas)] = 0
    if np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]) < 0:
        P = P[::-1]; r = r[::-1]; w = np.r_[w[:-1][::-1], w[-1]]
    seg = [max(2, round(ri ** 0.5 * 1.6)) if ri > 0.1 else 1 for ri in r]
    def ring(d, x):
        Q = _innsett_kanter(P, d, w); O = rundet([(*Q[i], max(r[i] - 0.4 * d, 0.3), seg[i]) for i in range(n)], True)
        return np.stack([np.full(len(O), x), O[:, 1], O[:, 0]], 1)
    B = bredde / 2; R = [ring(b * (1 - math.sin(a)), -B + b * (1 - math.cos(a))) for a in np.linspace(0, math.pi / 2, k + 1)]
    R += [ring(b * (1 - math.cos(a)), B - b * (1 - math.sin(a))) for a in np.linspace(0, math.pi / 2, k + 1)]
    return loft(R, 'fri', 'fri', uv)


def dreie(profil, n=32, q=1.0, uv='param', mod=None, fase=0.0, ao=1.0):
    """Rotasjonsflate om y. profil = [(r, y[, runding[, segm]])] nedenfra langs yttersiden."""
    P = rundet(profil, False, q); t = np.arange(n) * TAU / n + fase
    ringer = []
    for r, y in P:
        r = max(r, 0)
        rr = np.full(n, r) if mod is None or r == 0 else mod(t, r, y)
        ringer.append(np.stack([rr * np.cos(t), np.full(n, y), rr * np.sin(t)], 1))
    g = loft(ringer, uv=uv); g.ao[:] = ao
    return g


def prisme(omriss, h, b=0.6, k=1, y=0, b2=None, uv='boks', bunn=True, topp=True, fri=False, ao_bunn=0.15):
    """Omriss i (x, z) ekstrudert y..y+h med rundede kanter: b nederst, b2 (default b) øverst."""
    b2 = b if b2 is None else b2; O = omlop(omriss)
    def ring(d, yy):
        Q = innsett(O, d) if d else O
        return np.stack([Q[:, 0], np.full(len(Q), yy), Q[:, 1]], 1)
    R = []
    if b > 0:
        R += [ring(b * (1 - math.sin(a)), y + b * (1 - math.cos(a))) for a in np.linspace(0, math.pi / 2, k + 1)]
    else:
        R.append(ring(0, y))
    if b2 > 0:
        R += [ring(b2 * (1 - math.cos(a)), y + h - b2 * (1 - math.sin(a))) for a in np.linspace(0, math.pi / 2, k + 1)]
    else:
        R.append(ring(0, y + h))
    m = 'fri' if fri else True
    return loft(R, bunn and m, topp and m, uv, ao_bunn=ao_bunn)


def boks(w, h, d, r=1.0, b=0.6, k=1, kh=3, x=0, y=0, z=0, **kw):
    """Boks med runde hjørner r i grunnriss og kantrunding b. Senter i x/z, underside i y."""
    return prisme(rekt(w, d, max(r, b * 1.01), kh), h, b, k, **kw).flytt(x, y, z)


def plate(omriss, hull, h, b=0.4, k=1, y=0, uv='boks', hb=None, bunnbunn=True, ao_bunn=0.15):
    """Plate i xz med gjennomgående hull. hull = liste av omriss (samme omløpsretning som sirkel())."""
    hb = b if hb is None else hb; O = omlop(omriss); hull = [omlop(H) for H in hull]
    deler = [prisme(O, h, b, k, y, uv=uv, bunn=False, topp=False)]
    for H in hull:
        w = prisme(np.asarray(H, float), h, 0, 1, y, uv=uv, bunn=False, topp=False)
        if hb > 0:
            R = [np.stack([Q[:, 0], np.full(len(Q), yy), Q[:, 1]], 1) for Q, yy in
                 [(innsett(H, -hb), y), (np.asarray(H, float), y + hb), (np.asarray(H, float), y + h - hb), (innsett(H, -hb), y + h)]]
            w = loft(R, uv=uv)
        deler.append(w.snu())
    for yy, opp in ((y + h, True),) + (((y, False),) if bunnbunn else ()):
        K = [innsett(O, b) if b else O] + [innsett(H, -hb) if hb else np.asarray(H, float) for H in hull]
        P = np.concatenate(K); T = _tess(K); V = np.stack([P[:, 0], np.full(len(P), yy), P[:, 1]], 1)
        F, U = [], []
        for t in T:
            t = t[::-1] if opp else t
            F.append([*t, -1]); U.append([*(tuple(P[i]) for i in t), (0, 0)])
        g = Geo(V, F, np.array(U) / 100, U, [0] * len(F), [1.0 if opp else ao_bunn])
        deler.append(g if uv == 'param' else g.boksuv(None if uv == 'boks' else uv[-1]))
    return samle(deler)


def bane(pts, q=1.0, maks=None):
    """3D-bane med rundede knekker. Punkt = (x, y, z[, radius])."""
    n = len(pts); ut = []
    for i, p in enumerate(pts):
        P = A(*p[:3]); r = p[3] if len(p) > 3 else 0
        if r <= 0 or i in (0, n - 1):
            ut.append(P); continue
        a, b = A(*pts[i - 1][:3]) - P, A(*pts[i + 1][:3]) - P
        la, lb = np.linalg.norm(a), np.linalg.norm(b); a /= la; b /= lb
        th = math.acos(np.clip(a @ b, -1, 1)); sv = math.pi - th
        if sv < 0.02:
            ut.append(P); continue
        t = min(r / math.tan(th / 2), 0.499 * la, 0.499 * lb); r = t * math.tan(th / 2)
        c = P + (a + b) / np.linalg.norm(a + b) * (r / math.sin(th / 2))
        k = max(2, round(q * sv / 0.3)); s, e = P + a * t - c, P + b * t - c
        w = math.acos(np.clip(s @ e / (r * r), -1, 1))
        ut += [c + (math.sin((1 - j / k) * w) * s + math.sin(j / k * w) * e) / math.sin(w) for j in range(k + 1)]
    P = np.array(ut)
    if maks:
        Q = [P[0]]
        for a, b in zip(P[:-1], P[1:]):
            m = max(1, math.ceil(np.linalg.norm(b - a) / maks)); Q += [a + (b - a) * (j + 1) / m for j in range(m)]
        P = np.array(Q)
    return P


def spline(pts, n=24):
    """Catmull-Rom (sentripetal) gjennom punktene."""
    P = np.array([p[:3] for p in pts], float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); ut = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1:i + 3]
        d = [max(np.linalg.norm(b - a), 1e-6) ** 0.5 for a, b in ((p0, p1), (p1, p2), (p2, p3))]
        t0, t1 = 0, d[0]; t2 = t1 + d[1]; t3 = t2 + d[2]
        for t in np.linspace(t1, t2, n, endpoint=i == len(P) - 3):
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1; a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2; b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            ut.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    return np.array(ut)


def rammer(P):
    """Parallelltransporterte rammer (T, N, B) med T×B = N."""
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    a = A(0, 0, 1) if abs(T[0][2]) < 0.9 else A(1, 0, 0)
    N = [np.cross(T[0], np.cross(a, T[0]))]; N[0] /= np.linalg.norm(N[0])
    for i in range(1, len(P)):
        v = N[-1] - T[i] * (N[-1] @ T[i]); N.append(v / np.linalg.norm(v))
    N = np.array(N); return T, N, np.cross(N, T)


def ror(P, r, n=10, lukk=True, omriss=None, uv='param', ao=1.0):
    """Sveip langs bane. r = tall eller liste per punkt. omriss = Nx2 tverrsnitt i stedet for sirkel."""
    P = np.asarray(P, float); T, N, B = rammer(P); r = np.broadcast_to(np.asarray(r, float), (len(P),))
    O = sirkel(1, n) if omriss is None else np.asarray(omriss, float)
    R = [P[i] + r[i] * (O[:, :1] * N[i] + O[:, 1:] * B[i]) for i in range(len(P))]
    g = loft(R, lukk, lukk, uv); g.ao[:] = ao
    return g


def skrue(r=3, h=2, slag='kryss', n=16, senk=0.0):
    """Skruehode med spor, akse +y, sete i y = 0."""
    t = 0.45 * r
    g = dreie([(r, -senk), (r, h * 0.45, h * 0.4), (r * 0.72, h), (0, h)], n)
    b = r * 0.17
    if slag == 'kryss':
        o = [(t * 1.2, b), (b, b), (b, t * 1.2), (-b, t * 1.2), (-b, b), (-t * 1.2, b), (-t * 1.2, -b), (-b, -b), (-b, -t * 1.2), (b, -t * 1.2), (b, -b), (t * 1.2, -b)]
        s = prisme(np.array(o), 0.05, 0, y=h - 0.02, fri=True, bunn=False)
    else:
        s = boks(2 * r * 0.98, 0.05, 2 * b, 0.05, 0.02, y=h - 0.02)
    return g, s


# ------------------------------------------------------------------ boolsk (Blender)

def boolsk(a, b, op='DIFFERENCE'):
    """a op b med Blenders eksakte løser. UV-sett, øyer og vertexfarge følger med."""
    import bpy
    def lag(g, navn, base):
        ob = til_blender(g, navn); at = ob.data.attributes.new('isl', 'INT', 'FACE')
        at.data.foreach_set('value', (g.isl + base).astype(np.int32)); return ob
    oa, ob = lag(a, 'A', 0), lag(b, 'B', len(a.ao))
    m = oa.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.object = ob; m.solver = 'EXACT'
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(oa.evaluated_get(dg))
    g = fra_blender(me); g.ao = np.concatenate([a.ao, b.ao]); g.vinkel = a.vinkel
    for o in (oa, ob):
        d = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(d)
    bpy.data.meshes.remove(me)
    return g


def til_blender(g, navn='m', normaler=None, mm=1.0):
    """three-akser → Blender-akser (x, -z, y)."""
    import bpy
    me = bpy.data.meshes.new(navn); v = np.stack([g.v[:, 0], -g.v[:, 2], g.v[:, 1]], 1) * mm
    F = [tuple(int(i) for i in f if i >= 0) for f in g.f]
    me.from_pydata(v.tolist(), [], F)
    mask = (g.f >= 0).reshape(-1)
    for navn_, uv in (('uv0', g.uv), ('uv1', g.uv1)):
        l = me.uv_layers.new(name=navn_); l.data.foreach_set('uv', uv.reshape(-1, 2)[mask].astype(np.float32).ravel())
    c = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.hstack([g.col, np.ones((len(g.col), 1))]).astype(np.float32).ravel())
    if normaler is not None:
        n = normaler.reshape(-1, 3)[mask]; me.shade_smooth()
        me.normals_split_custom_set(np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1).tolist())
    ob = bpy.data.objects.new(navn, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def fra_blender(me):
    me.calc_loop_triangles()
    nv = len(me.vertices); v = np.zeros(nv * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    nt = len(me.loop_triangles); tv = np.zeros(nt * 3, int); tl = np.zeros(nt * 3, int); tp = np.zeros(nt, int)
    me.loop_triangles.foreach_get('vertices', tv); me.loop_triangles.foreach_get('loops', tl); me.loop_triangles.foreach_get('polygon_index', tp)
    def lag(n):
        if n not in me.uv_layers:
            return np.zeros((nt, 4, 2))
        a = np.zeros(len(me.loops) * 2); me.uv_layers[n].data.foreach_get('uv', a)
        a = a.reshape(-1, 2)[tl].reshape(-1, 3, 2); return np.concatenate([a, np.zeros((nt, 1, 2))], 1)
    f = np.concatenate([tv.reshape(-1, 3), np.full((nt, 1), -1)], 1)
    isl = np.zeros(nt, int)
    if 'isl' in me.attributes:
        a = np.zeros(len(me.polygons), np.int32); me.attributes['isl'].data.foreach_get('value', a); isl = a[tp]
    g = Geo(v, f, lag('uv0'), lag('uv1'), isl)
    if 'col' in me.attributes:
        c = np.zeros(nv * 4, np.float32); me.attributes['col'].data.foreach_get('color', c); g.col = c.reshape(-1, 4)[:, :3].astype(float)
    return g


# ------------------------------------------------------------------ normaler

def hjornenormaler(g):
    """Arealvektede normaler per hjørne, med skarpe kanter over g.vinkel. Gir fasede kanter uten gradient på flatene."""
    fn = flatenormaler(g); M = len(g.f); p = g.v[np.maximum(g.f, 0)]; tri = g.f[:, 3] < 0
    ar = np.linalg.norm(np.cross(p[:, 2] - p[:, 0], np.where(tri[:, None], p[:, 1] - p[:, 0], p[:, 3] - p[:, 1])), axis=1) / 2
    ut = np.repeat(fn[:, None], 4, 1); vekt = np.zeros((M, 4))
    for k in range(4):
        pk = p[:, k]; nx = np.where(tri & (k == 2), 0, (k + 1) % 4); pv = np.where(tri & (k == 0), 2, (k - 1) % 4)
        a = p[np.arange(M), nx] - pk; b = p[np.arange(M), pv] - pk
        c = (a * b).sum(1) / np.maximum(np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1), 1e-12)
        vekt[:, k] = np.arccos(np.clip(c, -1, 1)) * ar
    fi, ki = np.nonzero(g.f >= 0); vi = g.f[fi, ki]; o = np.argsort(vi, kind='stable'); fi, ki, vi = fi[o], ki[o], vi[o]
    st = np.flatnonzero(np.r_[True, vi[1:] != vi[:-1]]); en = np.r_[st[1:], len(vi)]; cosv = math.cos(math.radians(g.vinkel))
    for a, b in zip(st, en):
        F, K = fi[a:b], ki[a:b]; N = fn[F]; W = vekt[F, K]
        S = ((N @ N.T) > cosv) * W; n = S @ N; l = np.linalg.norm(n, axis=1, keepdims=True); l[l < 1e-12] = 1
        ut[F, K] = n / l
    return ut


# ------------------------------------------------------------------ modell

class Panel:
    """Lokalt plan på et kabinett: x mot høyre, z nedover panelet, y ut av flaten."""

    def __init__(s, m, pos, helling=0, node='kropp', yrot=0):
        s.m, s.pos, s.h, s.node, s.yrot = m, A(*pos), helling, node, yrot

    def plasser(s, g):
        g.roter('x', s.h)
        if s.yrot:
            g.roter('y', s.yrot)
        return g.flytt(*s.pos)

    def pkt(s, x, y, z):
        a, b = math.radians(s.h), math.radians(s.yrot); y, z = y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a)
        x, z = x * math.cos(b) + z * math.sin(b), -x * math.sin(b) + z * math.cos(b); return A(x, y, z) + s.pos

    def retn(s, x=0, y=1, z=0):
        return s.pkt(x, y, z) - s.pos

    def legg(s, g, mat, node=None):
        gs = g if isinstance(g, (list, tuple)) else [g]
        return s.m.legg([s.plasser(k) for k in gs], mat, node or s.node)

    def folie(s, navn, omriss, y=0, h=0.3, b=0.12, hull=None, mat=None):
        return s.m.folie(navn, omriss, s.pos, lambda g: (g.flytt(0, y, 0).roter('x', s.h), s.yrot and g.roter('y', s.yrot)), h, b, s.node, hull, mat)

    def skjerm(s, navn, w, h, x=0, z=0, y=0.1, type='lcd', r=0.5):
        s.m.folie(navn, rekt(w, h, r, 2, x, z), s.pos, lambda g: (g.flytt(0, y, 0).roter('x', s.h), s.yrot and g.roter('y', s.yrot)), 0.05, 0.02, s.node, None, f'{type}:{navn}')
        s.anker('display', x, y, z)

    def anker(s, navn, x, y, z, retning=(0, 1, 0)):
        s.m.anker(navn, *s.pkt(x, y, z), s.retn(*retning))

    def skru(s, x, z, y=0, **k):
        s.m.skru(s.pkt(x, y, z), s.retn(), **k)


def knott(r, h, riller=0, dyp=0.8, topp=1.4, konisk=0.94, n=None, skjort=0):
    """Betjeningsknott, akse +y. riller = antall grep-riller."""
    n = n or (max(48, riller * 5) if riller else 40); t = np.arange(n) * TAU / n
    def mod(t_, rr, y):
        return np.full(n, rr) if not riller or y < skjort + 0.3 or rr < r * 0.8 else rr - dyp * np.clip(np.cos(t_ * riller) * 1.6 - 0.35, 0, 1)
    P = [(0, 0), (r + (1.8 if skjort else 0), 0)]
    if skjort:
        P += [(r + 1.8, skjort, 0.8), (r + 0.1, skjort + 0.6, 0.4)]
    P += [(r, h * 0.3), (r * konisk, h - topp), (r * konisk - topp * 0.35, h - topp * 0.3), (r * konisk - topp, h), (r * 0.5, h - 0.15), (0, h - 0.2)]
    return dreie(P[1:] if not skjort else P[1:], n, mod=mod)


KOPIER = {}


class Modell:
    def __init__(s, navn, benk=True, ligger=False):
        s.navn, s.benk, s.ligger = navn, benk, ligger
        s.noder = {}; s.ankere = {}; s.folier = {}; s.kopier = []
        s.node('kropp')

    def kopi(s, nokkel, lag, pos, node='kropp'):
        """Del som går igjen i mange modeller (polskrue, loddestift). Lagres én gang i GLB-en og flettes inn i `node` når den lastes."""
        if nokkel not in KOPIER:
            KOPIER[nokkel] = Modell(nokkel); lag(KOPIER[nokkel])
        s.kopier.append((nokkel, A(*pos), node))

    def node(s, navn, pivot=(0, 0, 0), akse=None, **ekstra):
        s.noder[navn] = dict(pivot=A(*pivot), akse=akse, deler=[], ekstra=ekstra); return navn

    def legg(s, geo, mat, node='kropp'):
        if isinstance(geo, (list, tuple)):
            geo = samle(geo)
        s.noder[node]['deler'].append((geo, mat)); return geo

    def skru(s, pos, retning=(0, 1, 0), r=3, h=2, slag='kryss', mat='staal', node='kropp', vri=None):
        a, b = skrue(r, h, slag); v = _rng.random() * 180 if vri is None else vri
        for g, m in ((a, mat), (b, 'spor')):
            s.legg(g.roter('y', v).rett(retning).flytt(*pos), m, node)

    def anker(s, navn, x, y, z, retning=(0, 1, 0)):
        d = A(*retning); s.ankere[navn] = (A(x, y, z), d / np.linalg.norm(d))

    def folie(s, navn, omriss, pos=(0, 0, 0), vend=None, h=0.25, b=0.1, node='kropp', hull=None, mat=None):
        """Trykt folie/plate: omriss i lokale (x, z)-mm, toppflaten får uv 0..1 over omrissets boks. vend(geo) plasserer den."""
        O = np.asarray(omriss, float); lo, hi = O.min(0), O.max(0)
        g = plate(O, hull or [], h, b, bunnbunn=False)
        P = g.v[np.maximum(g.f, 0)]
        g.uv[..., 0] = (P[..., 0] - lo[0]) / (hi[0] - lo[0]); g.uv[..., 1] = (hi[1] - P[..., 2]) / (hi[1] - lo[1])
        if vend:
            vend(g)
        g.flytt(*pos); mat = mat or f'trykk:{navn}'; s.folier[mat] = (float(hi[0] - lo[0]), float(hi[1] - lo[1]))
        return s.legg(g, mat, node)
