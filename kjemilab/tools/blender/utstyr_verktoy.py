"""Småverktøy, papirer, lys, flis, magnet og verneutstyr. Mål i mm. Holdte ting står med spissen i y = 0."""
import math
import numpy as np
from utstyr_felles import *


def baand(P, bredder, tykk, runding=0.3, tverr=(1, 0, 0)):
    """Flat stang langs banen P med varierende bredde (i retning tverr) og tykkelse."""
    P = np.asarray(P, float); T, _, _ = rammer(P); b = np.broadcast_to(np.asarray(bredder, float), (len(P),)); t = np.broadcast_to(np.asarray(tykk, float), (len(P),)); R = []
    for i in range(len(P)):
        u = A(*tverr) - T[i] * (A(*tverr) @ T[i]); u /= np.linalg.norm(u); w = np.cross(u, T[i])
        k = min(runding, t[i] * 0.45, b[i] * 0.45); q = rundet([(b[i] / 2, t[i] / 2, k, 2), (-b[i] / 2, t[i] / 2, k, 2), (-b[i] / 2, -t[i] / 2, k, 2), (b[i] / 2, -t[i] / 2, k, 2)], True)
        R.append(P[i] + q[:, :1] * u + q[:, 1:] * w)
    return loft(R, True, True, 'boks', ao_bunn=1)


def spatel():
    """Dobbel spatel i rustfritt stål: skje nederst, flatt blad øverst."""
    m = Modell('spatel', benk=False, ligger=True); ys = np.r_[np.linspace(0, 34, 15), np.linspace(40, 140, 7), np.linspace(146, 182, 8)]
    k = np.clip(ys / 34, 0, 1); br = np.where(ys < 34, 11.0 * np.sqrt(np.clip(1 - ((ys - 15) / 15.6) ** 2, 0.012, 1)), 4.4); br = np.where((ys >= 24) & (ys < 34), np.interp(ys, [24, 34], [9.0, 4.4]), br); br = np.where(ys > 141, np.interp(ys, [141, 152, 178, 182], [4.4, 9.5, 9.5, 5]), br)
    t = np.where(ys < 34, np.interp(ys, [0, 26, 34], [0.6, 0.7, 2.6]), np.where(ys > 141, np.interp(ys, [141, 156, 182], [2.6, 0.8, 0.6]), 2.8)); z = np.where(ys < 34, -2.4 * np.sin(np.clip(k, 0, 1) * math.pi), 0)
    g = baand(np.stack([0 * ys, ys, z], 1), br, t, 0.5)
    b = np.clip(1 - np.abs(g.v[:, 1] - 14) / 15, 0, 1); g.v[:, 2] += 2.4 * b * (g.v[:, 0] / 5.5) ** 2; m.legg(g, 'staal')
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 120, 0)
    return m


def pinsett():
    """Spiss pinsett 130 mm. Beina (noder) klemmes sammen om toppen."""
    m = Modell('pinsett', benk=False, ligger=True); L = 130
    for s, n in ((1, 'h'), (-1, 'v')):
        nd = m.node(f'bein_{n}', (0, L - 4, 0), (0, 0, 1)); ys = np.linspace(0, L, 22); x = s * (0.7 + 6.4 * np.sin(np.clip(ys / 118, 0, 1) ** 0.8 * math.pi) * 0.85 + np.interp(ys, [0, 50, 120, 130], [2.1, 1.0, 0.4, 0.0]))
        g = baand(np.stack([x, ys, 0 * ys], 1), np.interp(ys, [0, 14, 60, 100, 130], [1.0, 2.4, 9.5, 9.5, 7.5]), np.interp(ys, [0, 20, 130], [0.7, 1.1, 1.2]), 0.35, (0, 0, 1)); m.legg(g, 'staal_borstet', nd)
        for i in range(8):
            m.legg(boks(0.35, 0.8, 7.4, 0.15, 0.1, 1, 1, y=60 + i * 2.6, x=s * (0.95 + np.interp(60 + i * 2.6, ys, np.abs(x)))), 'staal', nd)
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 72, 0)
    return m


def digeltang():
    """Digeltang 230 mm med bøyde kjefter, nagle og fingerringer. Arm-nodene dreier om naglen."""
    m = Modell('digeltang', benk=False, ligger=True); yn = 78.0
    for s, n in ((1, 'h'), (-1, 'v')):
        nd = m.node(f'arm_{n}', (0, yn, 0), (0, 0, 1)); dz = s * 1.6
        P = spline([(-s * 1.2, 0, dz * 0.2), (-s * 6, 7, dz * 0.4), (-s * 14, 22, dz * 0.7), (-s * 12.5, 42, dz), (-s * 4.5, 62, dz), (0, yn, dz), (s * 7, 100, dz), (s * 12, 150, dz), (s * 13.5, 184, dz * 0.6), (s * 16, 199, dz * 0.4)], 7); u = np.linspace(0, 1, len(P))
        m.legg(baand(P, np.interp(u, [0, 0.1, 0.5, 0.62, 0.75, 1], [3, 4.4, 5.4, 9, 5.4, 4.8]), np.interp(u, [0, 0.4, 0.62, 1], [2.6, 3.6, 3.0, 4.2]), 1.2), 'krom', nd)
        t = np.linspace(0, TAU, 33); c = sirkel(2.2, 10); cx, cy, rx, ry = s * 24, 210, 12.5, 17
        ringer = [np.stack([cx + (rx + c[:, 0]) * math.cos(a), cy + (ry + c[:, 0]) * math.sin(a), dz * 0.4 + c[:, 1]], 1) for a in t]; m.legg(loft(ringer), 'krom', nd)
        for i in range(5):
            m.legg(boks(1.0, 0.7, 3.4, 0.2, 0.15, 1, 1, y=1.5 + i * 1.5, x=-s * (0.2 + i * 0.95) * 0.9), 'staal', nd)
    m.legg(dreie([(0, -4.6), (3.4, -4.6, 1), (3.9, -3.2), (3.9, 3.2), (3.4, 4.6, 1), (0, 4.6)], 20).rett((0, 0, 1)).flytt(0, yn, 0), 'staal')
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 205, 0)
    return m


def flammetrad():
    """Platinatråd med øye, smeltet inn i glasskaft. Spissen er øverst: holdes opp i flammen."""
    m = Modell('flammetrad', benk=False, ligger=True)
    m.legg(dreie([(0, 0), (2.6, 0, 2.5, 4), (2.6, 104, 1), (1.3, 113, 2), (0.6, 116), (0, 116)], 20), 'glass_massiv')
    a = np.linspace(-math.pi / 2, math.pi * 1.42, 22); P = np.r_[[(0, 104, 0), (0.1, 130, 0), (-0.1, 160, 0), (0, 172, 0)], np.stack([1.7 * np.cos(a), 175.4 + 1.7 * np.sin(a), 0.25 * (a + 1.57) / 6], 1)]
    m.legg(ror(P, 0.27, 7), 'glod:platina'); m.anker('spiss', 0, 177, 0); m.anker('grep', 0, 40, 0)
    return m


def fyrstikk():
    m = Modell('fyrstikk', benk=False, ligger=True); g = prisme(rekt(2.1, 2.1, 0.25, 1), 43, 0.1, 1, uv='boks:y'); V = []
    ys = np.linspace(0, 43, 16); m.legg(loft([np.insert(rekt(2.1, 2.1, 0.25, 1), 1, y, 1) for y in ys], True, True, 'boks:y'), 'brann:tre')
    m.legg(dreie([(0, 40.2), (1.35, 40.6, 0.4), (1.62, 43.4, 1.2, 4), (1.2, 46.2, 1), (0, 46.8)], 14), 'brann:hode')
    m.anker('flamme', 0, 46.5, 0); m.anker('grep', 0, 4, 0)
    return m


def treflis():
    m = Modell('treflis', benk=False, ligger=True); ys = np.linspace(0, 155, 40); q = rekt(4.6, 1.7, 0.2, 1)
    R = []
    for i, y in enumerate(ys):
        k = 1 + 0.03 * math.sin(i * 1.7); R.append(np.stack([q[:, 0] * k, np.full(len(q), y) + (0.9 * q[:, 0] * 0.25 if i == len(ys) - 1 else 0), q[:, 1] * k + 0.25 * math.sin(y / 40)], 1))
    m.legg(loft(R, True, True, 'boks:y'), 'brann:tre'); m.anker('flamme', 0, 155, 0); m.anker('grep', 0, 10, 0)
    return m


def lighter():
    """Langskaftet tenner: rødt håndtak, avtrekker, metallrør øverst."""
    m = Modell('lighter', benk=False, ligger=True)
    def sn(w, d, y, x=0):
        q = rekt(w, d, min(w, d) * 0.45, 5, x); return np.stack([q[:, 0], np.full(len(q), y), q[:, 1]], 1)
    m.legg(loft([sn(15, 12, 0.6), sn(19, 15, 2.2), sn(21, 16, 8), sn(20, 15.5, 40, 0.5), sn(18, 15, 66), sn(20, 15.5, 86), sn(17, 14.5, 104), sn(12, 12, 116), sn(9.5, 9.5, 121)], True, True, 'boks', ao_bunn=1), 'plast_roed')
    m.legg(boks(2.4, 44, 11.5, 1, 0.5, 1, 2, y=10, x=0).roter('y', 0).flytt(9.6, 0, 0), 'plast_svart')
    nd = m.node('avtrekker', (-9, 84, 0), (0, 0, 1)); m.legg(boks(7, 16, 8.4, 2.6, 1.6, 2, 4, y=70, x=-10), 'plast_svart', nd)
    m.legg(boks(0.8, 24, 9, 0.3, 0.2, 1, 1, y=16, x=-10.35), 'vindu')
    m.legg(dreie([(4.4, 119), (4.4, 122, 0.4), (3.6, 122.6), (3.6, 200, 0.4), (3.1, 200.6, 0.3), (2.9, 199), (2.9, 194), (0, 194)], 26), 'krom')
    for a in range(0, 360, 60):
        m.legg(boks(1.2, 5, 0.3, 0.14, 0.05, 1, 2, y=191.5, z=3.62).roter('y', a), 'spor')
    m.anker('flamme', 0, 200.5, 0); m.anker('grep', 0, 45, 0); m.anker('slange', 0, 200.6, 0)
    return m


def veke(m, y0, y1, r, mat='brann:veke'):
    P = spline([(0, y0, 0), (0.05 * r, (y0 + y1) / 2, 0), (0.5 * r, y1, 0.2 * r)], 5); m.legg(ror(P, r, 9), mat)


def telys():
    m = Modell('telys'); n = 40
    m.legg(dreie([(0, 0.7), (15.5, 0.6), (16.6, 0, 0.5), (18.4, 0.3, 0.8), (18.9, 2), (19.1, 15.6), (19.7, 16.2, 0.3), (19.5, 16.6, 0.2), (18.85, 16.2), (18.6, 2)], n, mod=lambda t, r, y: r + (0.10 * np.sin(t * 20) if 2.5 < y < 15 else 0) * np.ones_like(t)), 'alu_folie')
    m.legg(dreie([(18.6, 8), (18.6, 14.0, 0.5), (15, 13.3, 2), (6, 12.7), (0, 12.6)], n), 'voks')
    nd = m.node('smeltet', (0, 13, 0)); m.legg(dreie([(15.5, 13.42), (0, 13.42)], n), 'smeltevoks', nd)
    m.legg(dreie([(5, 12.8), (4.6, 13.7, 0.4), (1.2, 13.9), (0, 13.9)], 20), 'alu_folie'); veke(m, 13.5, 20.5, 0.75)
    m.anker('flamme', 0.3, 20.2, 0)
    return m


def stearinlys():
    """Hvitt stearinlys Ø21 × 150 i lav porselensstake."""
    m = Modell('stearinlys')
    m.legg(dreie([(0, 1), (24, 0.8), (26, 0, 0.6), (30, 0, 1), (38, 5, 5), (43, 8.6, 1.2), (42.6, 9.8, 0.6), (36, 7.6, 4), (22, 5.6, 6), (15.5, 9, 4), (14.6, 21, 1.4), (13.4, 22.4, 0.8), (11.6, 22, 0.6), (11.2, 14)], 48), 'porselen')
    t = np.arange(40) * TAU / 40
    def topp(tt, r, y):
        return r * (1 + (0.02 * np.sin(tt * 3 + 1) + 0.014 * np.sin(tt * 5)) * np.clip((y - 150) / 10, 0, 1))
    m.legg(dreie([(10.6, 14), (10.5, 60), (10.4, 110), (10.4, 163, 1.6), (9.2, 164.2, 0.8), (7.2, 162.2, 2), (3, 161.4), (0, 161.3)], 40, mod=topp), 'voks')
    # rennende stearin
    for a, l in ((0.7, 34), (2.6, 18)):
        P = [(10.5 * math.cos(a), 163.4 - q, 10.5 * math.sin(a)) for q in np.linspace(0, l, 9)]; m.legg(ror(P, [1.0, 1.1, 1.0, 0.9, 0.85, 0.9, 1.1, 1.4, 0.8], 9), 'voks')
    nd = m.node('smeltet', (0, 161, 0)); m.legg(dreie([(7.8, 162.4), (0, 162.4)], 32), 'smeltevoks', nd)
    veke(m, 160.5, 171, 0.85); m.anker('flamme', 0.4, 170.5, 0)
    return m


def alkoholbrenner():
    """Spritbrenner i glass med metallhylse, veke og kappe som ligger ved siden av."""
    m = Modell('alkoholbrenner'); P = [(0, 2.4), (24, 2.0), (27, 0, 1.5), (31, 0.4, 2), (36, 8, 8, 5), (35, 26, 16, 5), (17, 49, 9, 4), (13.6, 54, 2), (13.6, 62)]
    m.legg(dreie(P + [(11.8, 62), (11.8, 53, 2), (15.4, 48, 9, 4), (33, 26, 15, 5), (34, 9, 6, 5), (28, 3.8, 3), (0, 4)], 44), 'glass')
    nd = m.node('vaeske', (0, 0, 0)); m.legg(dreie([(0, 4.2), (28, 4.0, 3), (33.8, 9, 6, 5), (32.8, 26, 15, 5), (15.2, 48, 9, 4), (0, 52)], 36), 'vaeske', nd)
    m.legg(dreie([(14.8, 56), (15.4, 56, 0.4), (15.4, 65, 0.8), (6.6, 66.4, 1), (6.2, 74, 0.6), (4.2, 74.4), (4.0, 70)], 40, mod=lambda t, r, y: np.where((r > 15) and (57 < y < 64), r - 0.35 * (np.cos(t * 28) > 0), r) * np.ones_like(t)), 'nikkel')
    m.legg(dreie([(0, 72), (3.8, 72), (3.9, 80, 1.6), (2.6, 82.4, 1), (0, 82.8)], 18), 'brann:veke')
    a = np.linspace(0, 1, 26); V = np.stack([6 * np.sin(a * 9) * a, 70 - 62 * a, 6 * np.cos(a * 7) * a - 6 * a], 1); m.legg(ror(V, 3.0, 9), 'veke')
    m.anker('flamme', 0, 81, 0)
    return m


def strimmel(navn, b, l, t, mat, folie=False, benk=False):
    """Papirstrimmel med svak krumning. uv0 0..1 når folie."""
    m = Modell(navn, benk=benk, ligger=True); ys = np.linspace(0, l, 22); R = []
    for y in ys:
        q = np.array([(b / 2, t / 2), (-b / 2, t / 2), (-b / 2, -t / 2), (b / 2, -t / 2)]); k = 0.9 * math.sin(y / l * 2.6) if t < 0.5 else 0
        R.append(np.stack([q[:, 0], np.full(4, y), q[:, 1] + k], 1))
    g = loft(R, True, True, 'boks', ao_bunn=1)
    if folie:
        P = g.v[np.maximum(g.f, 0)]; g.uv[..., 0] = np.where(P[..., 2] < -1e9, 0, (P[..., 0] + b / 2) / b); g.uv[..., 1] = P[..., 1] / l; m.folier[mat] = (b, l)
    m.legg(g.hard(30), mat); return m


def lakmuspapir():
    m = strimmel('lakmuspapir', 7, 60, 0.22, 'indikatorpapir'); m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 50, 0); return m


def phpapir():
    m = strimmel('phpapir', 7, 65, 0.22, 'indikatorpapir'); m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 55, 0); return m


def kromatografipapir():
    m = strimmel('kromatografipapir', 25, 120, 0.25, 'kromatogram:papir', True); m.anker('bunn', 0, 0, 0, (0, -1, 0)); m.anker('topp', 0, 120, 0); m.anker('spiss', 0, 0, 0, (0, -1, 0)); return m


def tlcplate():
    """Aluminiumsplate 40×80 med silikagel."""
    m = strimmel('tlcplate', 40, 80, 0.6, 'kromatogram:tlc', True); g = boks(40.05, 80.05, 0.35, 0.1, 0.03, 1, 1, y=-0.02, z=-0.24); m.legg(g, 'alu_folie')
    m.anker('bunn', 0, 0, 0, (0, -1, 0)); m.anker('topp', 0, 80, 0); m.anker('spiss', 0, 0, 0, (0, -1, 0)); return m


def magnet():
    """Stavmagnet 100×16×11, rød nord og hvit sør."""
    m = Modell('magnet'); W, D, H = 100, 16, 11
    for s, c in ((-1, 'lakk_roed'), (1, 'lakk_hvit')):
        g = boks(W / 2 + 0.01, H, D, 1.2, 0.7, 2, 3, x=s * W / 4); m.legg(g, c)
    m.legg(plate(rekt(100, 16, 1, 1), [], 0.02, 0, y=H + 0.02), 'merke:magnet') if False else m.folie('magnet', rekt(96, 13, 0.5, 1), (0, H + 0.01, 0), h=0.02, b=0, mat='merke:magnet')
    m.anker('nord', -W / 2, H / 2, 0, (-1, 0, 0)); m.anker('sor', W / 2, H / 2, 0, (1, 0, 0)); m.anker('grep', 0, H, 0); m.anker('spiss', -W / 2, H / 2, 0, (-1, 0, 0))
    return m


def hanske(speil=1):
    """Nitrilhanske som ligger flatt: smeltet av kapsler (voxel-remesh), flatet og rynket."""
    rng = np.random.default_rng(4 if speil > 0 else 9)
    def kaps(a, b, ra, rb, fl=0.34, n=16):
        a, b = A(*a), A(*b); d = (b - a) / np.linalg.norm(b - a); k = 6; P = [a - d * ra * math.cos(q) for q in np.linspace(0, math.pi / 2, 5)][:-1] + [a + (b - a) * i / k for i in range(k + 1)] + [b + d * rb * math.sin(q) for q in np.linspace(0, math.pi / 2, 5)][1:]
        r = [max(ra * math.sin(q), 0.6) for q in np.linspace(0, math.pi / 2, 5)][:-1] + [ra + (rb - ra) * i / k for i in range(k + 1)] + [max(rb * math.cos(q), 0.6) for q in np.linspace(0, math.pi / 2, 5)][1:]
        return ror(P, r, n)
    # håndflate og mansjett: tette tverrstilte kapsler med jevnt skiftende bredde
    zz = np.linspace(-12, 104, 14); hb = np.interp(zz, [-12, 10, 45, 70, 104], [45, 46, 41, 38, 40])
    deler = [*[kaps((-h + 20, 0, z), (h - 20, 0, z), 20, 20) for z, h in zip(zz, hb)],
             kaps((-33, 0, -20), (-45, 0, -82), 10.5, 8), kaps((-11, 0, -28), (-15, 0, -104), 11, 8.4), kaps((11, 0, -28), (13, 0, -98), 11, 8.4), kaps((33, 0, -18), (42, 0, -72), 10.5, 8), kaps((34, 0, 26), (66, 0, -22), 13, 9)]
    obs = [til_blender(g, 'h') for g in deler]
    bpy.ops.object.select_all(action='DESELECT') if bpy.context.mode == 'OBJECT' else None
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = obs[0]
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = 2.6; s = o.modifiers.new('s', 'SMOOTH'); s.factor = 0.6; s.iterations = 6
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = 0.22
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); g = fra_blender(me); dd = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(dd); bpy.data.meshes.remove(me)
    v = g.v; ry = v[:, 1] * 0.17; x, z = v[:, 0], v[:, 2]
    r1 = 0.9 * np.sin(x / 5.5 + z / 21) * np.sin(z / 9 + 1) + 0.7 * np.sin(z / 4.3 + np.sin(x / 13) * 2) * np.clip((z - 60) / 40, 0, 1) + 0.5 * np.sin(x / 3.1 - z / 7)
    v[:, 1] = np.where(ry > 0, ry + (r1 + 0.6) * np.clip(ry / 1.5, 0, 1), ry); v[:, 1] -= v[:, 1].min(); v[:, 0] *= speil
    if speil < 0:
        g.snu()
    zk = 92.0; v[:, 2] = np.minimum(v[:, 2], zk)  # mansjetten er rett avskåret
    g.uv[:] = 0; P = g.v[np.maximum(g.f, 0)]; g.uv[..., 0] = P[..., 0] / 100; g.uv[..., 1] = P[..., 2] / 100; opp = flatenormaler(g)[:, 1] > 0
    g.uv1[..., 0] = P[..., 0]; g.uv1[..., 1] = P[..., 2]; g.isl = np.where(opp, 0, 1); g.ao = np.array([1.0, 0.1]); g.vinkel = 80
    return g


def mansjett(g, zk=92.0):
    """Rullekant og mørk åpning i enden av hansken."""
    e = g.v[np.abs(g.v[:, 2] - zk) < 0.01]; x0, x1 = e[:, 0].min(), e[:, 0].max(); y0, y1 = np.percentile(e[:, 1], 3), np.percentile(e[:, 1], 97)
    t = np.linspace(0, TAU, 40, endpoint=False); t = t - 0.42 * np.sin(2 * t); c, k = np.cos(t), np.sin(t); r = np.c_[(x0 + x1) / 2 + (x1 - x0) / 2 * c, (y0 + y1) / 2 + max(2.4, (y1 - y0) / 2) * k, np.full(40, zk)]; P = np.r_[r, r[:1]]
    kant = ror(P, 0.95, 7, lukk=False); m = r.copy(); m[:, 2] += 0.35; c = m.mean(0); flate = loft([m, np.repeat(c[None], len(m), 0) + (m - c) * 0.02], bunn=False, topp=False)
    if flatenormaler(flate)[:, 2].mean() < 0:
        flate.snu()
    return kant, flate


def verneskjold():
    """Vernebriller i klar polykarbonat og et par nitrilhansker."""
    m = Modell('verneskjold')
    # hansker, den ene delvis oppå den andre
    a = hanske(1); ka = [k.roter('y', 24).flytt(52, 0, 12) for k in mansjett(a)]; a.roter('y', 24).flytt(52, 0, 12); m.legg(a, 'nitril'); b = hanske(-1)
    kb = [k.roter('y', -8).flytt(88, 0, 20) for k in mansjett(b)]; b.roter('y', -8).flytt(88, 0, 20)
    from mathutils.bvhtree import BVHTree
    T = BVHTree.FromPolygons([tuple(p) for p in a.v], [tuple(int(i) for i in f if i >= 0) for f in a.f])
    grid = {}
    for i, p in enumerate(b.v):  # den øverste hansken legger seg over den nederste
        hh = [T.ray_cast(Vector((p[0] + dx, 60, p[2] + dz)), Vector((0, -1, 0)))[0] for dx, dz in ((0, 0), (9, 0), (-9, 0), (0, 9), (0, -9), (6, 6), (-6, -6))]
        grid[i] = np.mean([q[1] if q is not None else 0 for q in hh])
    b.v[:, 1] += np.array([grid[i] for i in range(len(b.v))]) * 0.96; m.legg(b, 'nitril')
    zb = b.v[np.argsort(-b.v[:, 2])[:40], 1].min(); m.legg(ka[0], 'nitril'); m.legg(ka[1], 'moerke')
    for k, mt in zip(kb, ('nitril', 'moerke')):
        k.v[:, 1] += max(0.0, zb); m.legg(k, mt)
    # briller: buet linse som ramme, med stenger
    n = 33; t = np.linspace(-1, 1, n); ang = t * 1.15; Rb = 74.0; ox, oz, y0 = -62, -34, 3.0
    def front(h, d):
        r = Rb - d; return np.stack([ox + r * np.sin(ang), np.full(n, y0) + h, oz + r * np.cos(ang) * 0.92], 1)
    ned = 6 * np.exp(-(t / 0.13) ** 2) + 3.0 * np.abs(t) ** 3 * 0; opp = 46 - 7 * np.abs(t) ** 4
    L1 = [front(ned + (opp - ned) * k - 0, 3 * (k - 0.5) ** 2 * 4 - 3) for k in np.linspace(0, 1, 9)]; L2 = [front(ned + (opp - ned) * k, 3 * (k - 0.5) ** 2 * 4 - 3 + 2.2) for k in np.linspace(1, 0, 9)]
    m.legg(loft([np.array(q) for q in L1], lukket=False).snu(), 'polykarbonat'); m.legg(loft([np.array(q) for q in L2], lukket=False).snu(), 'polykarbonat')
    kant = np.r_[L1[-1] + A(0, 0.6, -1.2), (L1[0] + A(0, 0, -1.0))[::-1]]; kant = np.r_[kant, kant[:1]]; m.legg(ror(spline(kant[::2], 3), 1.5, 8, lukk=False), 'polykarbonat_kant')
    for s in (-1, 1):
        e = L1[4][-1 if s > 0 else 0]; P = spline([(e[0], y0 + 34, e[2] + 1), (e[0] + s * 3, y0 + 34, e[2] - 16), (e[0] - s * 2, y0 + 34, e[2] - 60), (e[0] - s * 8, y0 + 31, e[2] - 88), (e[0] - s * 12, y0 + 16, e[2] - 108)], 7)
        m.legg(baand(P, np.interp(np.linspace(0, 1, len(P)), [0, 0.15, 0.7, 1], [18, 11, 7, 8]), 2.6, 1.0, (0, 1, 0)), 'plast_blaa'); m.skru((e[0] + s * 1.6, y0 + 34, e[2] - 5), (s, 0, 0.2), 1.8, 0.8)
    return m


ALLE = [spatel, pinsett, digeltang, flammetrad, fyrstikk, treflis, lighter, telys, stearinlys, alkoholbrenner, lakmuspapir, phpapir, kromatografipapir, tlcplate, magnet, verneskjold]
