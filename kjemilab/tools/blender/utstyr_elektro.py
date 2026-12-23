"""Strømforsyning, elektroder, saltbro, lyspære, Hofmann-apparat og UV-lampe. Mål i mm."""
import math
import numpy as np
from utstyr_felles import *
from utstyr_varme import nettkabel, mutter_
from utstyr_instrument import fot, bosse
from utstyr_stativ import vinge


def polklemme(p, x, z, mat, l=17):
    """Polklemme med skruhette og 4 mm hull, ut av panelet."""
    p.legg(mutter_(12, 2.4, 0.4).flytt(x, 0, z), 'nikkel')
    p.legg(dreie([(3.0, 2), (3.0, 6)], 16).flytt(x, 0, z), 'nikkel')
    p.legg(dreie([(5.4, 5), (7.4, 5.4, 0.5), (7.4, l - 1.5, 0.8), (6.2, l, 0.5), (3.1, l), (2.9, l - 1)], 60, mod=lambda t, r, y: np.where(r > 7, r - 0.55 * (np.cos(t * 15) > 0.2), r) * 1.0).flytt(x, 0, z), mat)
    p.legg(dreie([(2.95, l - 0.6), (2.95, l - 0.2, 0.2), (2.05, l - 0.2), (2.0, l - 5)], 18).flytt(x, 0, z), 'nikkel')
    p.legg(dreie([(0, l - 5), (2.05, l - 5)], 14).snu().flytt(x, 0, z), 'moerke')


def stromforsyning():
    """Regulert 0–12 V / 3 A. Stålkabinett 172×128×215 med lys front."""
    m = Modell('stromforsyning'); W, H, D = 172, 122, 205; y0 = 7
    m.legg(boks(W, H, D, 6, 2.0, 2, 4, y=y0), 'lakk_blaa')
    for x in (-68, 68):
        for z in (-84, 84):
            fot(m, x, z, 7.4, 9)
    # luftespalter på sider og topp
    for s in (-1, 1):
        for r_ in range(2):
            for i in range(9):
                m.legg(boks(0.3, 24, 2.6, 0.14, 0.1, 1, 1, y=48 + r_ * 32, x=s * (W / 2 + 0.03), z=-64 + i * 7), 'spor')
        for z in (-88, 88):
            m.skru((s * (W / 2), 24, z), (s, 0, 0), 3.4, 1.6); m.skru((s * (W / 2), 112, z), (s, 0, 0), 3.4, 1.6)
    # bærehåndtak
    m.legg(ror(bane([(-52, y0 + H - 1, 6), (-52, y0 + H + 18, 6, 12), (52, y0 + H + 18, 6, 12), (52, y0 + H - 1, 6)]), 4.6, 14), 'krom')
    for x in (-52, 52):
        m.legg(dreie([(8, 0), (8, 1.6, 0.6), (5, 2)], 24).flytt(x, y0 + H, 6), 'plast_svart')
    # front
    p = Panel(m, (0, y0 + H / 2, D / 2), 90)
    p.legg(plate(rekt(W - 2, H - 2, 5.5, 4), [rekt(W - 12, H - 12, 3, 4)], 4, 0.8, 2, y=-0.5), 'plast_moerk')
    p.folie('stromforsyning', rekt(W - 11, H - 11, 3, 4), y=-0.2, h=1.2, b=0.2, hull=[rekt(48, 20, 1.5, 2, -40, -36), rekt(48, 20, 1.5, 2, 18, -36)])
    p.skjerm('stromforsyning_v', 48.4, 20.4, -40, -36, y=0.2, type='led'); p.skjerm('stromforsyning_a', 48.4, 20.4, 18, -36, y=0.2, type='led')
    for x, n in ((-46, 'knott_u'), (4, 'knott_i')):
        nd = m.node(n, p.pkt(x, 1, 2), p.retn())
        p.legg(knott(12.5, 16, 24, 0.7, 1.6, 0.94, skjort=2.4).flytt(x, 1, 2), 'plast_svart', nd); p.legg(boks(1.5, 0.4, 8.5, 0.6, 0.1, 1, 2, y=16.7, x=x, z=2 - 6.6), 'plast_hvit', nd)
        p.legg(dreie([(8.8, 0), (8.8, 0.4, 0.2), (0, 0.4)], 30).flytt(x, 16.7, 2), 'aluminium', nd)
    # vippebryter
    p.legg(plate(rekt(17, 25, 2.5, 3), [rekt(12.4, 20.4, 0.8, 2)], 2.2, 0.6, 2, y=0.8).flytt(60, 0, -34), 'plast_svart')
    nd = m.node('bryter', p.pkt(60, 1.2, -34), p.retn(1, 0, 0)); v = sidehus([(-10, -2), (-10, 2.2, 0.6), (0, 3.4, 8), (10, 5.6, 0.6), (10, -2)], 12, 0.5, 1, laas=(-1,)); p.legg(v.flytt(60, 1, -34), 'lys:bryter', nd)
    p.anker('bryter', 60, 6, -34)
    for x, c, n in ((-46, 'plast_svart', 'minus'), (-14, 'plast_groenn', None), (18, 'plast_roed', 'pluss')):
        polklemme(p, x, 38, c)
        if n:
            p.anker(n, x, 12, 38)
    nettkabel(m, 50, 32, -D / 2)
    return m


def elektrode():
    """Elektrodeformene, én node hver: bare én vises, etter storrelse og sub. 120 mm lange, så det er plass til stativklemme
    (rundt y = 93) og krokodilleklemme over den. `fot` er isolasjonen når elektroden står opp ned i et oppsamlingsrør."""
    m = Modell('elektrode', benk=False, ligger=True); L = 120.0
    def bulk(W, n, t=0.5):  # litt bøyd og bulkete, som klippet av plate
        R = []
        for y in np.linspace(0, L, n):
            dz = 0.35 * math.sin(y / 19) + 0.2 * math.sin(y / 7.3 + 1)
            q = rundet([(W, t, 0.18, 1), (-W, t, 0.18, 1), (-W, -t, 0.18, 1), (W, -t, 0.18, 1)], True); R.append(np.stack([q[:, 0], np.full(len(q), y), q[:, 1] + dz], 1))
        return loft(R, True, True, 'boks:y', ao_bunn=1)
    m.legg(bulk(7.5, 44), 'el', m.node('strimmel', bak='fri')); m.legg(bulk(20, 34), 'el', m.node('plate', bak='fri'))
    nd = m.node('stang', bak='fri'); m.legg(dreie([(0, 0), (3, 0, 0.6), (3, L, 0.6), (0, L)], 24), 'el', nd)
    nd = m.node('folie', bak='fri'); m.legg(boks(10, 26, 0.35, 0.12, 0.05, 1, 1, y=0), 'el', nd); P = np.stack([np.zeros(24), np.linspace(24, L, 24), np.linspace(0.4, 0, 24)], 1); m.legg(ror(P, 0.5, 8), 'el', nd)
    m.legg(dreie([(0, 34), (2.4, 34.4, 1), (2.4, 78, 1), (0, 78.4)], 16), 'glass', nd)
    # spiker: spissen ned, riller under hodet
    nd = m.node('spiker', bak='fri'); P = [(0, 0), (0.35, 0.5), (2.0, 7.0, 1.0)]
    for i in range(6):
        P += [(2.0, L - 14 + i * 1.6), (1.86, L - 13.5 + i * 1.6), (1.86, L - 12.9 + i * 1.6)]
    m.legg(dreie(P + [(2.0, L - 3.6), (2.3, L - 2.0, 0.6), (4.1, L - 1.2, 0.3), (4.1, L - 0.3, 0.3), (0, L)], 20), 'el', nd)
    nd = m.node('blyant', bak='fri'); m.legg(dreie([(0, 0), (0.95, 0.1, 0.1), (1.0, L, 0.1), (0, L)], 14), 'el', nd)
    P = np.array([(0.5 * math.sin(y / 17) - 0.3, y, 0.4 * math.sin(y / 23 + 1) - 0.3) for y in np.linspace(0, L, 44)]); m.legg(ror(P, 0.5, 9), 'el', m.node('trad', bak='fri'))
    m.legg(dreie([(1.0, 82), (4.6, 82.4, 1), (5.4, 88, 2), (5.4, L - 0.5, 1.5), (0, L)], 24), 'isolasjon', m.node('fot', bak='fri'))
    m.anker('bunn', 0, 0, 0, (0, -1, 0)); m.anker('klemme', 0, 114, 0)
    return m


def saltbro():
    """U-rør Ø10 med KNO3 i agar og bomullspropper."""
    m = Modell('saltbro'); a, h = 50, 92
    P = bane([(-a, 0, 0), (-a, h - 5, 0, 24), (a, h - 5, 0, 24), (a, 0, 0)], q=1.4, maks=18)
    m.legg(ror(P, 5.0, 20, lukk=False), 'glass'); m.legg(ror(P[1:-1], 3.9, 16), 'gele')
    for s in (-1, 1):
        m.legg(dreie([(0, -1.2), (2.6, -0.8), (3.9, 1.2, 1.2), (3.95, 9), (0, 9.4)], 16).flytt(s * a, 0.8, 0), 'bomull')
        m.legg(dreie([(3.9, 0.3), (4.5, 0, 0.3), (5.0, 0.4, 0.3), (5.0, 1.5)], 20).flytt(s * a, 0, 0), 'glass')
    m.anker('venstre', -a, 0, 0, (0, -1, 0)); m.anker('hoyre', a, 0, 0, (0, -1, 0))
    return m


def lyspaere():
    """2,5 V glødepære i E10-sokkel på bakelittplate med to skruklemmer."""
    m = Modell('lyspaere')
    m.legg(boks(78, 13, 44, 5, 1.4, 2, 4, y=1.5), 'bakelitt')
    for x in (-32, 32):
        for z in (-15, 15):
            m.legg(dreie([(0, 0), (4, 0), (4.2, 1.7)], 14).flytt(x, 0, z), 'gummi')
    m.legg(dreie([(11.5, 14.4), (11.5, 17, 1), (8.6, 18.5, 0.8), (8.6, 14.4)], 30), 'bakelitt')
    P = [(6.6, 14.4)]
    for i in range(5):
        P += [(6.3, 16 + i * 2.2), (7.0, 17.1 + i * 2.2)]
    m.legg(dreie(P + [(6.4, 27.2), (6.0, 27.2)], 28), 'messing')
    P = [(4.6, 25)]
    for i in range(3):
        P += [(4.6, 26 + i * 1.6), (5.1, 26.8 + i * 1.6)]
    m.legg(dreie(P + [(4.7, 31), (5.4, 31.6, 0.4), (5.2, 33.2), (4.6, 33.4)], 26), 'nikkel')
    m.legg(dreie([(4.5, 32.6), (4.7, 35, 1.5), (7.4, 41.5, 4, 5), (7.0, 47, 4, 5), (3.0, 50.6, 2), (0, 51.3)], 32), 'glass')
    m.legg(dreie([(0, 32), (1.7, 32), (1.3, 37, 1), (0, 38)], 14), 'glass')
    for s in (-1, 1):
        m.legg(ror(bane([(s * 0.7, 34, 0), (s * 1.0, 39, 0, 2), (s * 3.2, 43.2, 0)]), 0.22, 6), 'nikkel')
    m.legg(dreie([(0, 38.4), (0.8, 38.8), (0.8, 39.8), (0, 40.2)], 10), 'lys:perle')
    a = np.linspace(0, 1, 90); P = np.stack([-3.2 + 6.4 * a, 43.2 + 0.7 * np.sin(a * math.pi) + 0.30 * np.sin(a * TAU * 16), 0.30 * np.cos(a * TAU * 16)], 1)
    m.legg(ror(P, 0.075, 5), 'lys:trad')
    for s, n in ((-1, 'minus'), (1, 'pluss')):
        m.legg(dreie([(5.2, 0), (5.2, 1.2, 0.3), (2.2, 1.4), (2.2, 6)], 18).flytt(s * 28, 14.4, 0), 'messing')
        m.legg(dreie([(2.4, 6), (5.6, 6.2, 0.5), (5.6, 12, 0.6), (4.4, 13), (0, 13)], 60, mod=lambda t, r, y: np.where(r > 5.5, r - 0.45 * (np.cos(t * 18) > 0), r) * 1.0).flytt(s * 28, 14.4, 0), 'messing')
        m.legg(ror(bane([(s * 28, 15.2, -3), (s * 20, 15.0, -6, 4), (s * 11, 15.4, -2)]), 0.7, 7), 'kobber')
        m.anker(n, s * 28, 20, 0, (0, 1, 0))
    p = Panel(m, (0, 8, 22), 90); p.folie('lyspaere_front', rekt(40, 7, 0.5, 1), y=0.03, h=0.02, b=0, mat='merke:lyspaere_front')
    m.anker('lys', 0, 43.2, 0)
    return m


HR, HX = 7.2, 42.0  # indre radius på målerørene, avstand fra midten


def hoffmannapparat():
    """Hofmanns apparat: to 50 mL målerør med kraner, stigerør med kule, platinaelektroder nederst."""
    m = Modell('hoffmannapparat'); yb, yt = 118.0, 446.0
    m.legg(boks(170, 13, 120, 10, 2, 2, 5, y=4), 'lakk_graa')
    for x in (-70, 70):
        for z in (-46, 46):
            fot(m, x, z, 4.4, 8)
    zs = -36
    m.legg(dreie([(13, 16.6), (12, 24, 2), (8, 26, 1), (6, 26)], 28).flytt(0, 0, zs), 'lakk_graa'); m.legg(dreie([(6, 20), (6, 470, 0), (5, 471), (0, 471)], 20).flytt(0, 0, zs), 'staal_borstet')
    # holdere rundt stigerøret
    for y in (190, 380):
        m.legg(boks(20, 18, 24, 5, 1.4, 2, y=y, z=zs + 2), 'aluminium'); m.legg(ror([(0, y + 9, zs + 8), (0, y + 9, -9)], 4, 14), 'staal')
        m.legg(plate(sirkel(9.6, 28), [sirkel(6.8, 28)], 12, 0.6, 1, y=y + 3, ao_bunn=1), 'gummi_graa'); m.legg(plate(sirkel(11, 28), [sirkel(9.4, 28)], 9, 0.5, 1, y=y + 4.5, ao_bunn=1), 'aluminium')
        v, n = vinge(20, 10)
        for k in (v, n):
            m.legg(k.rett((0, 0, -1)).flytt(0, y + 9, zs - 10), 'staal')
    # glass
    for s in (-1, 1):
        m.legg(dreie([(8.0, 74), (9.6, 74, 0.4), (9.6, 92, 1), (HR + 1.1, 97, 3), (HR + 1.1, yt - 8, 0), (HR + 0.6, yt - 3, 2), (3.4, yt + 4, 3), (3.2, yt + 12)], 30).flytt(s * HX, 0, 0), 'glass')
        # kran
        m.legg(dreie([(0, -11), (5.4, -11, 0.4), (6.2, 11, 0.4), (0, 11)], 24).rett((0, 0, 1)).flytt(s * HX, yt + 16, 0), 'glass')
        nd = m.node('kran_' + ('o2' if s > 0 else 'h2'), (s * HX, yt + 16, 0), (0, 0, 1))
        m.legg(dreie([(0, -13), (4.2, -13), (4.9, 12), (6.6, 12.4, 0.4), (6.6, 15, 0.6), (0, 15)], 22).rett((0, 0, 1)).flytt(s * HX, yt + 16, 0), 'ptfe', nd)
        m.legg(boks(5, 6, 26, 2.3, 1.2, 2, 3, y=-3).roter('x', 90).roter('z', 90 if False else 0).flytt(s * HX, yt + 16, 18), 'ptfe', nd)
        m.legg(dreie([(3.4, yt + 21), (3.0, yt + 26, 2), (2.6, yt + 40, 0), (1.4, yt + 40)], 20).flytt(s * HX, 0, 0), 'glass')
        # propp, elektrode
        m.legg(dreie([(0, 66), (8.6, 66, 0.8), (8.1, 84, 0.6), (0, 84)], 26).flytt(s * HX, 0, 0), 'gummi_roed')
        m.legg(ror([(s * HX, 52, 0), (s * HX, 96, 0)], 0.9, 10), 'nikkel')
        m.legg(boks(9, 30, 0.3, 0.12, 0.05, 1, 1, y=94, x=s * HX), 'platina')
        m.legg(dreie([(0, 46), (4.6, 46, 0.6), (4.6, 56, 0.6), (2, 57)], 22).flytt(s * HX, 0, 0), 'plast_roed' if s > 0 else 'plast_svart')
        # vann (klippes i skyggeleggeren)
        m.legg(dreie([(0, 84.2), (8.2, 84.4), (HR + 0.3, 96, 3), (HR, 99), (HR, yt - 10), (0, yt - 9)], 22).flytt(s * HX, 0, 0), 'vaeske', m.node('vann_' + ('o2' if s > 0 else 'h2')))
        # skala 0 øverst
        r = HR + 1.14; t = np.linspace(math.radians(50), math.radians(130), 9); y0, y1 = 118, 440; Rr = [np.stack([r * np.cos(t), np.full(9, y), r * np.sin(t)], 1) for y in (y0, y1)]
        g = loft(Rr, lukket=False); P = g.v[np.maximum(g.f, 0)]; an = np.arctan2(P[..., 2], P[..., 0]); g.uv[..., 0] = (math.radians(130) - an) / math.radians(80); g.uv[..., 1] = (P[..., 1] - y0) / (y1 - y0)
        m.folier['merke:hoffmann'] = (r * math.radians(80), y1 - y0); m.legg(g.flytt(s * HX, 0, 0), 'merke:hoffmann')
    m.legg(ror(bane([(-HX + 7, yb, 0), (HX - 7, yb, 0)]), 5.2, 18, lukk=False), 'glass'); m.legg(ror([(-HX + 5, yb, 0), (HX - 5, yb, 0)], 4.1, 14, lukk=False), 'vaeske', m.node('vann_bro'))
    m.legg(dreie([(5.2, yb + 2), (5.6, yb + 8), (5.6, 440, 3), (14, 452, 8, 4), (30, 476, 18, 6), (28, 502, 16, 6), (13, 517, 6, 4), (12, 530), (13.6, 531, 0.5)], 36), 'glass')
    m.legg(dreie([(0, yb), (4.4, yb), (4.4, 441, 3), (13, 453.5, 7, 4), (28.6, 476.5, 17, 6), (26.8, 501, 15, 6), (12, 516)], 26), 'vaeske', m.node('vann_res'))
    m.anker('pluss', HX, 50, 0, (0, -1, 0)); m.anker('minus', -HX, 50, 0, (0, -1, 0)); m.anker('ror_h2', -HX, yt + 40, 0); m.anker('ror_o2', HX, yt + 40, 0)
    return m


def uvlampe():
    """UV-lampe 365 nm på bein: filtervinduet vender ned, prøven legges under."""
    m = Modell('uvlampe'); H = 78
    m.legg(boks(226, 42, 74, 9, 3.2, 3, 4, y=H), 'pulverlakk_moerk')
    m.legg(boks(226.6, 1.0, 74.6, 9.2, 0.3, 1, 4, y=H + 15), 'spor')
    m.legg(plate(rekt(200, 58, 3, 2), [rekt(176, 42, 2, 2)], 2.4, 0.5, y=H - 2.2, ao_bunn=1), 'plast_svart')
    m.legg(boks(178, 1, 44, 2, 0.1, 1, 2, y=H - 1.4), 'lys:uv')
    for s in (-1, 1):
        P = bane([(s * 108, H + 10, 26), (s * 112, 3.2, 40, 10), (s * 112, 3.2, -40, 10), (s * 108, H + 10, -26)]); m.legg(ror(P, 3.2, 12), 'staal')
        for z in (-24, 24):
            m.legg(dreie([(4.2, -5), (4.2, 5)], 14).rett((1, 0, 0)).flytt(s * 112, 3.4, z), 'gummi')
    p = Panel(m, (0, H + 42, 0), 0); p.folie('uvlampe', rekt(150, 46, 4, 3), y=-0.2, h=0.6, b=0.2)
    p.legg(plate(rekt(24, 16, 2, 2), [rekt(20, 11.6, 0.8, 2)], 2, 0.5, y=0.3).flytt(56, 0, 0), 'plast_svart'); nd = m.node('bryter', (56, H + 43, 0), (0, 0, 1))
    v = sidehus([(-9.6, -2), (-9.6, 2.0, 0.6), (0, 3.0, 8), (9.6, 5.0, 0.6), (9.6, -2)], 11, 0.5, 1).roter('y', 90); m.legg(v.flytt(56, H + 42.6, 0), 'lys:bryter', nd)
    nettkabel(m, -80, H + 18, -37)
    m.anker('lys', 0, H - 2, 0, (0, -1, 0)); m.anker('bryter', 56, H + 47, 0)
    return m


def krokodille():
    """Krokodilleklemme 45 mm med gummihylse. Kjeften peker mot +y, ledningen går inn i y = 0. Origo i gripepunktet er ankeret «grip»."""
    m = Modell('krokodille', benk=False)
    for s, n in ((1, 'h'), (-1, 'v')):
        nd = m.node(f'kjeve_{n}', (0, 21, 0), (0, 0, 1)); a = np.linspace(0.12, math.pi - 0.12, 9); R = []
        for y, w, h, x0 in ((17, 3.0, 2.6, 0.5), (22, 3.6, 3.3, 0.3), (30, 3.0, 2.9, 0.25), (38, 2.3, 2.2, 0.25), (43, 1.7, 1.7, 0.2), (45, 1.2, 1.1, 0.2)):
            y_ = np.stack([s * (x0 + h * np.sin(a)), np.full(9, y), w * np.cos(a)], 1); i = np.stack([s * (x0 + (h - 0.45) * np.sin(a)), np.full(9, y), (w - 0.45) * np.cos(a)], 1)[::-1]; R.append(np.r_[y_, i] if s > 0 else np.r_[y_, i][::-1])
        m.legg(loft(R, True, True, 'boks'), 'nikkel', nd)
        for k in range(8):
            for z in (-1, 1):
                w = np.interp(27 + k * 2.2, [22, 30, 38, 43], [3.3, 2.7, 2.0, 1.5]); m.legg(boks(1.0, 1.3, 0.45, 0.1, 0.1, 1, 1, y=26.4 + k * 2.2 + (0.9 if s > 0 else 0), x=s * 0.1, z=z * w), 'nikkel', nd)
        m.legg(boks(1.4, 15, 5.6, 0.6, 0.4, 1, 2, y=4, x=s * 4.6).roter('z', s * 6), 'isolasjon', nd)
    m.legg(ror([(0, 21, -3.9), (0, 21, 3.9)], 1.2, 10), 'nikkel')
    def snitt(w, d, y):
        q = rekt(w, d, min(w, d) * 0.45, 4); return np.stack([q[:, 0], np.full(len(q), y), q[:, 1]], 1)
    m.legg(loft([snitt(4.4, 4.4, -7), snitt(5.0, 5.0, -6), snitt(5.4, 5.4, 0), snitt(8.6, 7.6, 5), snitt(9.6, 8.4, 14), snitt(8.4, 8.6, 21), snitt(7.8, 8.2, 27)], True, True, 'boks', ao_bunn=1), 'isolasjon')
    m.anker('grip', 0, 38, 0); m.anker('kabel', 0, -7, 0, (0, -1, 0))
    return m


def banan():
    """4 mm sikkerhetsplugg. y = 0 er panelflaten, pluggen går 18 mm inn og ledningen ut i +y."""
    m = Modell('banan', benk=False)
    m.legg(dreie([(1.2, -18), (1.9, -17.4, 0.3), (2.0, -1), (4.2, -1), (4.2, 0)], 18), 'nikkel')
    m.legg(dreie([(3.9, 0.2), (5.4, 0.2, 0.5), (5.6, 9, 1), (6.2, 11, 1), (5.7, 14, 1), (4.7, 26, 2), (3.0, 30, 1), (2.6, 41, 0.5), (0, 41)], 26, mod=lambda t, r, y: np.where((12.5 < y < 25), r - 0.3 * (np.cos(t * 12) > 0.3), r) * np.ones_like(t)), 'isolasjon')
    m.anker('kabel', 0, 41, 0)
    return m


ALLE = [krokodille, banan, stromforsyning, elektrode, saltbro, lyspaere, hoffmannapparat, uvlampe]
