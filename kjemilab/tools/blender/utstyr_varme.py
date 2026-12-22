"""Bunsenbrenner, varmeplate, rørermagnet og åpne flammer. Mål i mm."""
import math
import numpy as np
from utstyr_felles import *


def slangestuss(l=22, r=4.0, hull=2.2, n=20):
    """Stuss med mothaker, akse +y."""
    P = [(r + 1.6, 0), (r + 1.6, 2, 0.5), (r * 0.82, 2.6)]
    k = 4; s = (l - 4) / k
    for i in range(k):
        P += [(r * 1.08, 4 + i * s), (r * 0.80, 4 + (i + 0.95) * s)]
    P += [(r * 0.7, l, 0.4), (hull, l), (hull, l - 6), (0, l - 6)]
    return dreie(P, n)


def bunsenbrenner():
    """Høyde 150. Fornikla messing, lakkert støpt fot. Gass inn fra venstre, nålventil til høyre."""
    m = Modell('bunsenbrenner')
    m.legg(dreie([(36, 0.6), (38.6, 0.6, 0.8), (40, 3.2, 1.2), (39.4, 6.5, 1.6), (35, 9.2, 5), (17, 14.8, 14), (12.6, 24, 4), (12.6, 26.5, 0.6), (0, 26.5)], 48), 'lakk_graa')
    m.legg(dreie([(0, 0.6), (30, 0.6), (33, 0), (37, 0), (37.6, 0.8)][::1], 40, ao=0.15), 'gummi')
    # ventilhus
    m.legg(dreie([(11.2, 26.3), (11.2, 28, 0.5), (10.2, 28.8), (10.2, 41, 0.6), (11.4, 41.6), (11.4, 44, 0.5), (0, 44)], 32), 'nikkel')
    # gassinntak (venstre) med sekskant og stuss
    m.legg(mutter_(13, 6).rett((-1, 0, 0)).flytt(-9, 34.5, 0), 'nikkel')
    m.legg(slangestuss(24).rett((-1, 0, 0)).flytt(-15, 34.5, 0), 'nikkel')
    # nålventil (høyre)
    m.legg(dreie([(5.2, 0), (5.2, 6, 0.6), (3.2, 6.6), (3.2, 11), (0, 11)], 20).rett((1, 0, 0)).flytt(9, 34.5, 0), 'messing')
    nd = m.node('gasskran', (26, 34.5, 0), (1, 0, 0))
    m.legg(knott(8.2, 9, 22, 0.7, 1.0, 1.0).rett((1, 0, 0)).flytt(19.5, 34.5, 0), 'messing', nd)
    m.legg(dreie([(2.2, 8.6), (2.2, 9.7, 0.4), (0, 9.7)], 14).rett((1, 0, 0)).flytt(19.5, 34.5, 0), 'staal', nd)
    # brennerrør: utvendig 13, innvendig 10.4, anløpt øverst
    def anloep(p):
        y = p[:, 1]; k = np.clip((y - 96) / 54, 0, 1)
        str_ = np.interp(k, [0, 0.35, 0.6, 0.8, 1], [0, 1, 2, 3, 4]); fr = np.array([[1, 1, 1], [0.95, 0.86, 0.70], [0.80, 0.62, 0.48], [0.58, 0.50, 0.55], [0.42, 0.40, 0.42]])
        return np.stack([np.interp(str_, np.arange(5), fr[:, i]) for i in range(3)], 1)
    ys = np.linspace(62, 143, 10)
    m.legg(dreie([(6.5, 42), *[(6.5, y) for y in ys], (6.9, 145.2, 1), (7.4, 146.4, 0.6), (7.4, 149, 0.7), (6.6, 150, 0.4), (5.2, 149.6, 0.4), (5.2, 120), (5.2, 60)], 36).farg(anloep), 'nikkel')
    m.legg(dreie([(5.2, 100), (5.0, 60), (0, 60)][::-1], 20).farg((0.5, 0.5, 0.5)), 'moerke')
    # luftregulator: hylse med to hull, riflet krage
    nd = m.node('luftring', (0, 53, 0), (0, 1, 0))
    h = dreie([(9.0, 45), (9.0, 64, 0.8), (7.4, 64.8, 0.3), (6.7, 64.8), (6.7, 45), (9.0, 45)], 48)
    for a in (35, 215):
        c = dreie([(0, -6), (4.3, -6), (4.3, 6), (0, 6)], 24).rett((1, 0, 0)).flytt(8, 57.5, 0).roter('y', a); h = boolsk(h, c)
    m.legg(h, 'messing', nd)
    m.legg(dreie([(9.1, 44.6), (11.6, 44.6, 0.5), (11.6, 50.4, 0.5), (9.0, 50.4)], 120, mod=lambda t, r, y: np.where(r > 11, r + 0.35 * np.sign(np.sin(t * 30)), r) * 1.0), 'messing', nd)
    m.legg(dreie([(0, 45), (5.4, 45), (4.6, 47, 1), (2.6, 52), (1.0, 53), (0, 53)], 16), 'messing')
    m.legg(dreie([(6.4, 44), (6.4, 66)], 24).snu(), 'moerke')
    m.anker('flamme', 0, 150, 0); m.anker('luftring', 0, 57.5, 9, (0, 0, 1)); m.anker('slange', -37, 34.5, 0, (-1, 0, 0)); m.anker('gasskran', 29, 34.5, 0, (1, 0, 0))
    return m


def mutter_(sw, h, b=0.6):
    return prisme(sirkel(sw / math.sqrt(3), 6), h, b, 1, ao_bunn=1)


def nettkabel(m, x, y, z, retn=-1, mat='ledning'):
    """Strekkavlaster og kabel som går bakover og ned på benken."""
    d = (0, 0, retn)
    m.legg(dreie([(0, 0), (6.2, 0), (6.2, 3, 0.6), (4.6, 3.6), (4.2, 15, 0.8), (3.2, 15)], 18).rett(d).flytt(x, y, z), 'gummi')
    P = spline([(x, y, z + retn * 12), (x, y - 1, z + retn * 24), (x + 4, max(y - 22, 8), z + retn * 48), (x + 14, 3.4, z + retn * 82), (x + 40, 3.3, z + retn * 118)], 7)
    m.legg(ror(P, 3.2, 10), mat)


def varmeplate():
    """Magnetrører med keramisk varmeplate 180×180. Skrått frontpanel med to knotter og LED-display."""
    m = Modell('varmeplate'); W = 196
    # bunnkasse og overdel med skyggefuge
    m.legg(sidehus([(-132, 7, 3), (-134, 18, 0), (141, 18, 0), (139, 7, 3)], W - 6, 2.5, 2, laas=(1,)), 'pulverlakk_moerk')
    m.legg(sidehus([(-136, 19.2, 1), (-136, 66, 7), (58, 66, 9), (143, 32, 7), (144, 19.2, 1)], W, 5.0, 3), 'pulverlakk_lys')
    for x in (-78, 78):
        for z in (-112, 116):
            m.legg(dreie([(0, 0), (9, 0), (10, 1.4, 1), (8.4, 7.5)], 20).flytt(x, 0, z), 'gummi')
    # krage og keramisk plate
    zc = -40
    m.legg(boks(150, 13, 150, 12, 1.5, 1, y=65.8, z=zc), 'pulverlakk_moerk')
    m.legg(boks(168, 3, 168, 14, 0.8, 1, y=74, z=zc), 'staal_borstet')
    m.legg(prisme(rekt(180, 180, 12, 6), 6.2, 1.6, 3, y=77.2, topp=False, ao_bunn=1).flytt(0, 0, zc), 'keramikk')
    m.folie('varmeplate_topp', innsett(rekt(180, 180, 12, 6), 1.6), (0, 83.4 - 0.01, zc), h=0.01, b=0, mat='keramikk:varmeplate_topp')
    # luftespalter bak på sidene
    for s in (-1, 1):
        for i in range(7):
            m.legg(boks(0.3, 22, 2.2, 0.15, 0.1, kh=1, y=28, x=s * (W / 2 + 0.02), z=-100 + i * 6), 'spor')
    # frontpanel
    a = math.degrees(math.atan2(34, 85)); p = Panel(m, (0, 49.6, 101.6), a)
    p.folie('varmeplate', rekt(176, 72, 5, 4), y=-0.2, h=0.7, b=0.25, hull=[rekt(50, 26, 2, 2, 0, -8)])
    p.skjerm('varmeplate', 50.4, 26.4, 0, -8, y=0.05, type='led')
    for x, n, an in ((-58, 'knott_varme', 'bryter_varme'), (58, 'knott_ror', 'bryter_ror')):
        nd = m.node(n, p.pkt(x, 0.5, -2), p.retn())
        p.legg(knott(17.5, 17, 28, 0.9, 2.2, 0.93, skjort=3).flytt(x, 0.6, -2), 'plast_moerk', nd)
        p.legg(boks(1.8, 0.5, 11, 0.8, 0.15, y=17.35, x=x, z=-2 - 9.5), 'plast_hvit', nd)
        p.legg(dreie([(12.4, 0), (12.4, 0.35, 0.2), (0, 0.35)], 36).flytt(x, 17.2, -2), 'aluminium', nd)
        p.anker(an, x, 18, -2)
    p.legg(dreie([(1.7, 0), (1.7, 0.8, 0.6), (0, 1.1)], 12).flytt(-30, 0.4, 14), 'lys:varm')
    nettkabel(m, -60, 36, -135)
    m.anker('topp', 0, 83.4, zc)
    return m


def rorermagnet():
    m = Modell('rorermagnet'); R, L = 3.5, 25.0
    P = [(0, -L / 2), (R * 0.95, -L / 2, 2.6, 4), (R, -2.6), (R + 0.55, -1.7, 0.6), (R + 0.55, 1.7, 0.6), (R, 2.6), (R * 0.95, L / 2, 2.6, 4), (0, L / 2)]
    m.legg(dreie(P, 24).rett((1, 0, 0)).flytt(0, R + 0.55, 0), 'ptfe')
    return m


ALLE = [bunsenbrenner, varmeplate, rorermagnet]
