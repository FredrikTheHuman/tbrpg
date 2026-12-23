"""Fagpakken (utstyr-fag.glb): det klasserommet har og laben manglet. Leirtrekant, hel propp, små fullpipetter, reagensrørklype, kolbeklemme, lang pinsett, laboratorieløft, blyant og linjal. Alt i mm."""
import math
import numpy as np
from utstyr_felles import A, TAU, Modell, bane, boks, dreie, knott, loft, plate, prisme, rekt, ror, rundet, sirkel, spline
from utstyr_glass import glassror
from utstyr_stativ import gjenge, muffe, vinge
from utstyr_verktoy import baand


def rundt(ringer, topp=True, bunn=True, uv='boks', **k):
    """Loft som alltid har flatene ut."""
    g = loft(ringer, bunn, topp, uv, **k); R = np.asarray(ringer[0]); m = R.mean(0); n = np.cross(R[1] - R[0], np.asarray(ringer[1])[0] - R[0])
    return g.snu() if n @ (R[0] - m) > 0 else g


def leirtrekant():
    """Tre leirrør på 56 mm på tvunnet glødetråd. Trådhalene hviler på trefotringen, og digelen henger mellom rørene."""
    m = Modell('leirtrekant'); D, RT, Y, RW = 21.0, 4.6, 4.6, 0.95; q = np.random.default_rng(5); hj = 2 * D
    for i in range(3):
        a0 = 120 * i; ujevn = q.uniform(-0.5, 0.5, 4)
        # Røret er presset leire: skåret av litt skrått og med ujevn vegg.
        L = 27.6; P = [(1.5, -L + 2), (1.5, -L), (RT - 0.5, -L, 0.25), (RT, -L + 0.6, 0.4), (RT + 0.12, -L * 0.4), (RT - 0.08, L * 0.3), (RT, L - 0.6, 0.4), (RT - 0.5, L, 0.25), (1.5, L), (1.5, L - 2)]
        g = dreie(P, 26, uv='boks:y', mod=lambda t, r, y, u=ujevn: r * (1 + 0.012 * np.sin(2 * t + u[0] * 9) + 0.006 * np.sin(3 * t + y / 9)) if r > 2 else np.full_like(t, r))
        def svidd(p, u=ujevn):  # sidene mot flammen og digelen er brunsvidd, endene har rust fra tråden
            s = np.exp(-((p[:, 1] - u[1] * 12) / 17) ** 2) * np.clip(p[:, 2] / RT * 0.5 + 0.5, 0, 1); e = np.clip((abs(p[:, 1]) - L + 3.5) / 3.5, 0, 1)[:, None]
            return (1 - s[:, None] * (1 - A(0.66, 0.53, 0.42))) * (1 - 0.45 * e * (1 - A(0.70, 0.48, 0.34)))
        g.farg(svidd); m.legg(g.roter('z', 90).roter('x', ujevn[2] * 30).flytt(0, Y, D).roter('y', a0), 'leire')
    # To tråder møtes i hvert hjørne og tvinnes utover.
    for i in range(3):
        a = math.radians(-30 + 120 * i); u, t = A(math.cos(a), 0, math.sin(a)), A(-math.sin(a), 0, math.cos(a)); s = np.linspace(0, 1, 46); lengde = [73.0, 71.4, 72.6][i]
        for f, side in ((0, 1), (math.pi, -1)):
            r = hj + 2.6 + (lengde - hj - 2.6) * s; v = f + math.radians(8 * i) + np.maximum(0, s - 0.16) * TAU * 3.6
            inn = A(0, Y, 0) + u * (hj - 14.5 * math.cos(math.pi / 6)) + t * side * 14.5 * 0.5
            H = np.stack([A(0, Y, 0) + u * r[k] + (t * math.cos(v[k]) + A(0, 1, 0) * math.sin(v[k])) * RW * 1.04 for k in range(len(s))])
            P = np.concatenate([[inn, inn + (H[0] - inn) * 0.55], H]); g = ror(P, RW, 9)
            m.legg(g.farg(lambda p: 0.55 + 0.45 * np.clip((np.hypot(p[:, 0], p[:, 2]) - 40) / 30, 0, 1)[:, None] * A(1.0, 0.92, 0.84)), 'gloedetraadstaal')
    m.anker('digel', 0, Y, 0); m.anker('hviler', 0, Y - 2 * RW, 0); m.anker('grep', 0, Y, D)
    return m


def propp():
    """Hel gummipropp. Skaleres til åpningen den står i (Ø 29,5 mm i høyden y = 14)."""
    m = Modell('propp'); nd = m.node('propp')
    m.legg(dreie([(0, 0.35), (12.4, 0.2, 0.5), (13.2, 0.4, 0.9), (16.4, 26, 1.1), (15.4, 26.6, 0.6), (0, 26.35)], 40), 'gummi_roed', nd)
    m.anker('topp', 0, 26.5, 0); m.anker('grep', 0, 22, 0)
    return m


def pipette_liten():
    """Fullpipette 1 og 5 mL med Peleus-ballong. Bare én størrelse vises."""
    m = Modell('pipette_liten', benk=False, ligger=True); L = 400.0
    for v, ro, (rb, y0, y1), ys, vegg, mk in (('1', 2.5, (4.0, 196, 222), 300, 1.45, 'merkeblaa'), ('5', 2.9, (5.55, 172, 238), 318, 1.1, 'merkehvit')):
        nd = m.node('glass' + v); I = glassror(m, [(0.9, 0), (1.3, 3), (ro - 0.2, 22, 6), (ro, y0, 5), (rb, y0 + 7, 5), (rb, y1 - 7, 5), (ro, y1, 5), (ro, 386), (3.3, 390, 3), (3.3, L)], vegg, 24, node=nd)
        m.legg(dreie([(ro + 0.06, ys), (ro + 0.06, ys + 0.4)], 24), 'merkestrek', nd); m.legg(dreie([(ro + 0.06, ys + 12), (ro + 0.06, ys + 16)], 24), mk, nd)
        nd = m.node('vaeske' + v); m.legg(dreie([(0, 0.4)] + [(max(r - 0.1, 0.12), y) for r, y in I if y < ys - 1] + [(ro - vegg - 0.1, ys), (0, ys)], 16), 'vaeske', nd)
    m.legg(dreie([(2.9, 388), (5.4, 388, 0.8), (5.0, 402, 1), (5.4, 406, 1.5), (4.6, 412, 2), (12, 420, 6), (24.5, 432, 14, 6), (24.5, 458, 14, 6), (12, 472, 6), (5.0, 478, 2), (5.2, 482, 1), (4.2, 494, 1), (2.6, 494), (2.4, 490)], 40), 'gummi_roed')
    m.legg(ror(bane([(4, 404, 0), (15, 404, 0), (19, 407, 0)]), 3.6, 14), 'gummi_roed'); m.legg(dreie([(3.4, -2), (3.8, 0, 0.6), (3.2, 7), (0, 7)], 16).rett((1, 0.6, 0)).flytt(18, 406.4, 0), 'gummi_roed')
    for y in (408, 480):
        m.legg(dreie([(0, -6.4), (4, -6.4, 1), (4, 6.4, 1), (0, 6.4)], 16).rett((0, 0, 1)).flytt(0, y, 0), 'gummi_roed')
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 345, 0)
    return m


def reagensrorklype():
    """Treklype med fjær, 185 mm. Kjeven (origo) griper om røret, skaftet går mot +z. Halvdelene dreier om fjæra."""
    m = Modell('reagensrorklype'); H, ZP, ZE = 17.0, 62.0, 172.0
    for s, n in ((1, 'h'), (-1, 'v')):
        nd = m.node(f'arm_{n}', (s * 4.6, H / 2, ZP), (0, 1, 0))
        # Sett ovenfra: hakk til røret, anlegg foran, buk rundt fjæra og et skaft som skrår utover.
        inne = [(0.4, -13.5, 0.8, 2), (0.4, -6.4, 0.6, 2)] + [(8.35 * math.sin(a), -8.35 * math.cos(a)) for a in np.linspace(math.radians(41), math.radians(139), 9)] + [(0.4, 6.4, 0.6, 2), (0.4, 30, 2, 2), (1.6, ZP - 9, 3, 2), (1.6, ZP - 3.4, 0.6, 2), (3.4, ZP, 1.2, 2), (1.6, ZP + 3.4, 0.6, 2), (3.2, ZP + 30, 20, 3), (6.2, ZE, 1.4, 2)]
        ute = [(14.4, ZE, 2.2, 3), (12.2, ZP + 34, 30, 4), (10.4, ZP + 6, 14, 3), (10.4, ZP - 14, 14, 3), (13.6, 10, 9, 4), (13.0, -9, 6, 4), (7.5, -13.5, 3, 3)]
        O = rundet([(s * p[0], *p[1:]) for p in inne + ute], True)
        if np.sum(O[:, 0] * np.roll(O[:, 1], -1) - np.roll(O[:, 0], -1) * O[:, 1]) < 0:
            O = O[::-1]
        g = prisme(O, H, 1.1, 2, uv='boks:z')
        def brukt(p):  # svidd foran, mørkere der fingrene holder
            f = np.exp(-((p[:, 2] + 6) / 10) ** 2) * 0.5; t = np.clip((p[:, 2] - 95) / 50, 0, 1) * 0.16
            return 1 - (f + t)[:, None] * (1 - A(0.52, 0.40, 0.30))
        m.legg(g.farg(brukt), 'bok', nd)
        # Fjærbeinet ligger i et spor rundt halvdelen.
        for yy in (H / 2 - 5.6, H / 2 + 5.6):
            m.legg(ror(bane([(s * 2.6, yy, ZP + 1), (s * 11.3, yy, ZP + 9, 1.2), (s * 11.6, yy, ZP + 13, 0.8), (s * 11.3, H / 2 + (yy - H / 2) * 0.2, ZP + 13.4)], maks=3), 0.75, 8), 'staal', nd)
    a = np.linspace(0, 7 * TAU, 7 * 16); m.legg(ror(np.stack([2.9 * np.cos(a), H / 2 - 5.6 + 11.2 * a / a[-1], ZP + 2.9 * np.sin(a)], 1), 0.75, 8), 'staal')
    m.anker('kjeft', 0, H / 2, 0); m.anker('grep', 0, H / 2, 128)
    return m


def kolbeklemme():
    """Lang trefingret kolbeklemme: to vinylkledde fingre på den ene siden og én på den andre. Kjeften er 220 mm foran stanga."""
    m = Modell('kolbeklemme', benk=False); Y = 15.0; L = 220.0; ZH = 158.0
    muffe(m); m.legg(boks(28, 26, 20, 4, 1.4, 2, y=2, z=21), 'aluminium')
    m.legg(ror([(0, Y, 10), (0, Y, ZH - 8)], 5.0, 20), 'staal_borstet')
    for k in vinge():
        m.legg(k.roter('y', 70).flytt(0, 14, 0).rett((-1, 0, 0)).flytt(-4, 15, 22), 'staal')
    m.legg(gjenge(3, 14).rett((-1, 0, 0)).flytt(-6, 15, 22), 'staal')
    # hode med to stillskruer, som på en vanlig dobbeltjustert klemme
    m.legg(boks(30, 24, 30, 7, 1.8, 2, y=Y - 12, z=ZH + 2), 'aluminium'); m.legg(dreie([(8.2, 0), (8.2, 12, 1.4), (5.3, 13.5)], 24).rett((0, 0, -1)).flytt(0, Y, ZH - 12), 'aluminium')
    def finger(P, r, nd, y=0.0):
        """Stålstang innerst, vinyltrekk ytterst."""
        B = spline([(x, Y + yy + y, z) for x, yy, z in P], 9); n = len(B); i0 = int(n * 0.46); u = np.linspace(0, 1, n)
        m.legg(ror(B[:i0 + 3], np.interp(u[:i0 + 3], [0, 0.2, 1], [r, r * 0.92, r * 0.92]), 14), 'staal_borstet', nd)
        rr = np.full(n - i0, r + 1.5); rr[0] = r + 0.7; rr[-1] = r * 0.55; rr[-2] = r + 0.9; m.legg(ror(B[i0:], rr, 16), 'vinyl', nd)
    for s, n in ((1, 'h'), (-1, 'v')):
        px, pz = s * 10.5, ZH + 6; nd = m.node(f'finger_{n}', (px, Y, pz), (0, 1, 0))
        m.legg(dreie([(0, -14.5), (3.2, -14.5, 0.7), (3.2, 14.5, 0.7), (0, 14.5)], 14).flytt(px, Y, pz), 'staal', nd); m.legg(boks(11, 15, 15, 3.5, 1.2, 2, y=Y - 7.5, x=px, z=pz + 4), 'aluminium', nd)
        if s > 0:  # to fingre, en over og en under
            for d in (-1, 1):
                finger([(px, d * 3.5, pz + 8), (17.5, d * 8, pz + 20), (25.6, d * 13, L - 20), (25.8, d * 13.5, L - 2), (20.4, d * 13.5, L + 16)], 3.0, nd)
        else:
            finger([(px, 0, pz + 8), (-18, 0, pz + 20), (-25.6, 0, L - 20), (-25.8, 0, L - 2), (-20.4, 0, L + 16)], 3.4, nd)
        # stillskrue på hver side av hodet
        for k in vinge(24, 12):
            m.legg(k.roter('y', 20 * s).rett((s, 0, 0)).flytt(s * 23.5, Y, pz - 9), 'staal')
        m.legg(gjenge(2.6, 12).rett((s, 0, 0)).flytt(s * 13, Y, pz - 9), 'staal')
    m.anker('stang', 0, 0, 0); m.anker('kjeft', 0, Y, L)
    return m


def pinsett_lang():
    """Rett pinsett 250 mm med butte, riflede tupper. De nederste 15 cm er så slanke at de går ned i et reagensrør på 14 mm."""
    m = Modell('pinsett_lang', benk=False, ligger=True); L = 250.0
    for s, n in ((1, 'h'), (-1, 'v')):
        nd = m.node(f'bein_{n}', (0, L - 5, 0), (0, 0, 1)); ys = np.linspace(0, L, 32); x = s * (0.75 + 4.2 * np.sin(np.clip((ys - 40) / 200, 0, 1) ** 0.85 * math.pi) * 0.8 + np.interp(ys, [0, 60, 180, 236, 250], [2.0, 1.5, 0.8, 0.3, 0.0]))
        m.legg(baand(np.stack([x, ys, 0 * ys], 1), np.interp(ys, [0, 3, 60, 130, 155, 190, 238, 250], [2.6, 3.4, 4.2, 5.8, 7.0, 10.5, 10, 8]), np.interp(ys, [0, 20, 250], [0.9, 1.3, 1.5]), 0.45, (0, 0, 1)), 'staal_borstet', nd)
        ix = lambda y: np.interp(y, ys, np.abs(x))
        for i in range(12):  # rifler til grepet
            m.legg(boks(0.4, 0.9, 7.6, 0.15, 0.1, 1, 1, y=172 + i * 2.8, x=s * (1.0 + ix(172 + i * 2.8))), 'staal', nd)
        for i in range(9):  # tenner på innsiden av tuppen
            m.legg(boks(0.35, 0.6, 2.6, 0.12, 0.1, 1, 1, y=1.0 + i * 1.3, x=s * (ix(1.0 + i * 1.3) - 0.55)), 'staal', nd)
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 165, 0)
    return m


def laboratorieloft():
    """Sakseløft med plate 150 × 150 mm, 60–250 mm høyt. Modellert i høyden 150; armer, aksler, ruller og plate flyttes av equipment-fag.ts."""
    m = Modell('laboratorieloft'); W, L, Z, H, YB = 150.0, 132.0, 52.0, 150.0, 11.0; v0 = math.asin((H - 2 * YB) / 2 / L); hw = L / 2 * math.cos(v0)
    def platen(y, opp):
        g = [prisme(rekt(W, W, 7, 5), 3.2, 0.9, 2, y=y, ao_bunn=0.3 if opp else 0.12, uv='boks')]
        for z in (-Z - 7.5, Z + 7.5):  # opphøyde skinner som rullene går langs
            g.append(boks(W - 14, 9, 2.4, 1.0, 0.5, 1, 2, y=y + (-9 if opp else 3.2), z=z))
        return g
    m.legg(platen(2.2, False), 'aluminium')
    for x in (-1, 1):
        for z in (-1, 1):
            m.legg(dreie([(0, 0), (7, 0), (7.6, 0.8, 0.4), (7, 2.4)], 18).flytt(x * 62, 0, z * 62), 'gummi')
    nd = m.node('topp', (0, H, 0), None, bak='fri'); m.legg(platen(H - 3.2, True), 'aluminium', nd)
    # Armene i et kryss ligger ved siden av hverandre i z og dreier om midten.
    for trinn, yk in (('nede', YB + (H / 2 - YB) / 2), ('oppe', H / 2 + (H / 2 - YB) / 2)):
        for navn, dz, fv in (('arm_a', 0.0, 1), ('arm_b', 3.6, -1)):
            nd = m.node(f'{navn}_{trinn}', (0, yk, 0), None, bak='fri')
            for s in (-1, 1):
                O = rundet([(-L / 2 - 6, -6, 6, 6), (L / 2 + 6, -6, 6, 6), (L / 2 + 6, 6, 6, 6), (-L / 2 - 6, 6, 6, 6)], True); g = prisme(O, 2.6, 0.5, 1, uv='boks', ao_bunn=1).roter('x', 90); g.v[:, 2] += s * (Z - dz) - (g.v[:, 2].min() + g.v[:, 2].max()) / 2
                m.legg(g.roter('z', fv * math.degrees(v0)).flytt(0, yk, 0), 'staal_borstet', nd); m.legg(dreie([(0, 0), (4.2, 0), (4.0, 1.3, 0.7), (0, 1.9)], 16).rett((0, 0, s)).flytt(0, yk, s * (Z - dz + 1.3)), 'staal', nd)
        for navn, s in (('v', -1), ('h', 1)):
            yr = YB if trinn == 'nede' else H - YB; nd = m.node(f'rull_{navn}_{trinn}', (s * hw, yr, 0), None, bak='fri'); m.legg(dreie([(0, -Z - 4.6), (3.0, -Z - 4.6, 0.6), (3.0, Z + 4.6, 0.6), (0, Z + 4.6)], 14).rett((0, 0, 1)).flytt(s * hw, yr, 0), 'staal', nd)
            for z in (-1, 1):
                m.legg(dreie([(3.0, 0), (4.6, 0, 0.4), (4.6, 3.0, 0.4), (3.0, 3.0)], 18).rett((0, 0, z)).flytt(s * hw, yr, z * (Z + 1.6)), 'ptfe', nd)
    for navn, s in (('aksel_v', -1), ('aksel_h', 1)):
        nd = m.node(navn, (s * hw, H / 2, 0), None, bak='fri'); m.legg(dreie([(0, -Z - 4), (4.0, -Z - 4, 0.8), (4.0, Z + 4, 0.8), (0, Z + 4)], 18).rett((0, 0, 1)).flytt(s * hw, H / 2, 0), 'staal', nd)
        m.legg(boks(15, 15, 17, 3, 0.9, 2, x=s * hw, y=H / 2 - 7.5), 'messing', nd)
    # Spindelen skrus gjennom begge akslene og følger den høyre.
    nd = m.node('spindel', (hw, H / 2, 0), (1, 0, 0), bak='fri'); D = [(gjenge(3.8, 152, 1.6, 16).rett((-1, 0, 0)).flytt(20, 0, 0), 'staal'), (dreie([(0, 0), (6.6, 0), (6.6, 5, 0.8), (3.9, 6), (3.9, 10)], 20).rett((1, 0, 0)).flytt(9, 0, 0), 'staal'),
        (knott(15.5, 15, riller=18, dyp=1.2, topp=1.6).rett((1, 0, 0)).flytt(18, 0, 0), 'plast_svart'), (dreie([(0, 15), (4.6, 15), (4.2, 15.9, 0.5), (0, 16.1)], 18).rett((1, 0, 0)).flytt(18, 0, 0), 'staal')]
    for g, mat in D:
        m.legg(g.flytt(hw, H / 2, 0), mat, nd)
    m.anker('topp', 0, H, 0); m.anker('under', 0, 0, 0); m.anker('grep', 0, 12, 60)
    return m


def blyant():
    """Sekskantet blyant, 176 mm, spisset for hånd i en vanlig spisser."""
    m = Modell('blyant', benk=False, ligger=True); n = 48; t = np.arange(n) * TAU / n; L, R = 176.0, 3.75
    hexr = R * math.cos(math.pi / 6) / np.cos((t + math.pi / 6) % (TAU / 6) - math.pi / 6); hexr = np.minimum(hexr, R * 0.965); st = math.tan(math.radians(10.5))
    def ring(r, y):
        return np.stack([r * np.cos(t), np.broadcast_to(y, n), r * np.sin(t)], 1)
    m.legg(rundt([ring(np.full(n, r), y) for r, y in ((0.24, 0.0), (0.24 + 2.7 * st, 2.9), (0.26 + 5.4 * st, 5.6))], topp=False, uv='param'), 'grafitt')
    y1 = (hexr - 0.26) / st + 0.2; r0 = 0.26 + 5.4 * st
    k = np.linspace(0, 1, 7); m.legg(rundt([ring(r0 + (hexr - r0) * u, 5.6 + (y1 - 5.6) * u) for u in k], topp=False, bunn=False, uv='param').farg(lambda p: 1 - 0.18 * np.clip(1 - (p[:, 1] - 5) / 4, 0, 1)[:, None] * A(1, 1, 1)), 'blyanttre')
    m.legg(rundt([ring(hexr + 0.02, y1 - 0.05)] + [ring(hexr + 0.05, y1 * (1 - u) + (L - 14) * u) for u in (0.12, 0.5, 1)], topp=False, bunn=False, uv='param'), 'blyantlakk')
    m.legg(rundt([ring(hexr + 0.06, L - 14), ring(hexr + 0.06, L - 11.6)], topp=False, bunn=False, uv='param'), 'blyantring')
    m.legg(rundt([ring(hexr + 0.05, L - 11.6), ring(hexr + 0.05, L - 0.9), ring(hexr * 0.93, L - 0.1), ring(np.full(n, 1.5), L)], bunn=False, uv='param'), 'blyantlakk')
    m.legg(dreie([(1.05, L - 0.4), (1.05, L + 0.06), (0, L + 0.06)], 16), 'grafitt')
    m.anker('spiss', 0, 0, 0, (0, -1, 0)); m.anker('grep', 0, 34, 0)
    return m


def linjal():
    """Stållinjal 300 × 25 × 1 mm med mm-deling langs begge kanter. Nullpunktet er den venstre enden."""
    m = Modell('linjal'); B, D = 315.0, 25.0; hull = sirkel(3.0, 20, B / 2 - 7.5, 0)
    m.legg(plate(rekt(B, D, 1.6, 3), [hull], 1.0, 0.18, 1, uv='boks:x', ao_bunn=0.4), 'staal_borstet'); m.folie('linjal', rekt(B - 0.8, D - 0.8, 1.3, 3), (0, 0.97, 0), h=0.05, b=0.01, hull=[hull], mat='merke:linjal')
    m.anker('null', -150, 1, -D / 2); m.anker('grep', 40, 1, 0)
    return m


ALLE = [leirtrekant, propp, pipette_liten, reagensrorklype, kolbeklemme, pinsett_lang, laboratorieloft, blyant, linjal]
