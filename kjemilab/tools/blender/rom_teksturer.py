"""Tegner alle egne teksturer til rommet (PIL/numpy). Kjør: python rom_teksturer.py <kildemappe> <utmappe>
kildemappe = nedlastede CC0-kart (tex/), utmappe = ferdige kart som rom.py leser."""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SRC, UT = sys.argv[1], sys.argv[2]
KUN = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None
os.makedirs(UT, exist_ok=True)
rng = np.random.default_rng(7); random.seed(7)
INTER = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
def F(vekt, px): return ImageFont.truetype(INTER % vekt, int(px))

def skriv(navn, a, q=92):
    if isinstance(a, np.ndarray): a = Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8))
    a.convert('RGB' if a.mode != 'L' else 'L').save(f'{UT}/{navn}.png')

def les(sti, px=None, graa=False):
    im = Image.open(f'{SRC}/{sti}').convert('L' if graa else 'RGB')
    if px: im = im.resize((px, px), Image.LANCZOS)
    return np.asarray(im, np.float32) / 255

def blur(a, s):
    """Periodisk gaussisk uskarphet via FFT (flisbar)."""
    h, w = a.shape[:2]
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    g = np.exp(-2 * (math.pi * s) ** 2 * (fx * fx + fy * fy))
    if a.ndim == 3: return np.stack([np.fft.irfft2(np.fft.rfft2(a[..., i]) * g, (h, w)) for i in range(a.shape[2])], -1)
    return np.fft.irfft2(np.fft.rfft2(a) * g, (h, w))

def stoy(n, s, h=None):
    a = blur(rng.standard_normal((h or n, n)), s); return (a - a.mean()) / a.std()

def fbm(n, s, okt=4, h=None):
    a = sum(stoy(n, s / 2 ** i, h) / 1.7 ** i for i in range(okt)); return a / a.std()

def normal(hoyde, styrke):
    dx = np.roll(hoyde, -1, 1) - np.roll(hoyde, 1, 1); dy = np.roll(hoyde, -1, 0) - np.roll(hoyde, 1, 0)
    n = np.dstack([-dx * styrke, dy * styrke, np.ones_like(hoyde)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * .5 + .5

def srgb(*c): return np.array(c, np.float32) / 255

def flekker(n, antall, r0, r1, h=None):
    """Tilfeldige myke korn, flisbar. Gir maske 0..1."""
    h = h or n; a = np.zeros((h, n), np.float32)
    for _ in range(antall):
        x, y, r = rng.integers(0, n), rng.integers(0, h), rng.uniform(r0, r1)
        k = int(r + 2); yy, xx = np.mgrid[-k:k + 1, -k:k + 1]
        ang = rng.uniform(0, math.pi); e = rng.uniform(.55, 1)
        u = xx * math.cos(ang) + yy * math.sin(ang); v = (-xx * math.sin(ang) + yy * math.cos(ang)) / e
        m = np.clip(r + .5 - np.hypot(u, v), 0, 1)
        iy, ix = (y + yy) % h, (x + xx) % n; a[iy, ix] = np.maximum(a[iy, ix], m)
    return a

def benk():
    # Middels grå kompaktlaminat (TopLab-type): tett spetting i lyst og mørkt med noen større korn. 1024 px = 0,40 m.
    n = 1024; c = np.ones((n, n, 3), np.float32) * srgb(149, 152, 153)
    c *= (1 + .020 * stoy(n, .8) + .016 * stoy(n, 2.5) + .012 * stoy(n, 9))[..., None]
    for ant, r0, r1, col, st in ((11000, .5, 1.4, (104, 108, 111), .6), (8200, .5, 1.6, (190, 192, 190), .6), (1500, 1.3, 3.0, (118, 122, 124), .55), (1250, 1.2, 2.9, (182, 184, 181), .55), (2600, .6, 1.6, (58, 61, 64), .6), (260, 1.4, 2.6, (70, 74, 78), .6), (420, .9, 2.0, (216, 217, 214), .6)):
        m = flekker(n, ant, r0, r1)[..., None] * st; c = c * (1 - m) + srgb(*col) * m
    skriv('benk_farge', c)
    # Bruksspor: 2048 × 745 dekker hele platen (2,2 × 0,8 m), uten gjentakelse. Ruhet er lineær: høyere = mattere.
    w, h = 2048, 745; yy, xx = np.mgrid[:h, :w].astype(np.float32); T = lambda f: les(f, graa=True)
    def to(a, vri, speil):      # to ulikt vridde utsnitt side om side, myk skjøt
        q = np.tile(a, (2, 3)); v = q[:h, :w]; r = np.rot90(q, 2 if vri else 0)[37:37 + h, 211:211 + w]; r = r[:, ::-1] if speil else r; k = np.clip((xx - w * .5) / 160 + .5, 0, 1); return v * (1 - k) + r * k
    fing = to(T('Fingerprints003/Fingerprints003_1K-JPG_Roughness.jpg'), 1, 1); rip = to(T('Scratches003/Scratches003_1K-JPG_Opacity.jpg'), 1, 0)
    stov = to(T('SurfaceImperfections013/SurfaceImperfections013_1K-JPG_Opacity.jpg'), 0, 1); tork = to(T('SurfaceImperfections001/SurfaceImperfections001_1K-JPG_Opacity.jpg'), 1, 1)
    def felt(s, okt): return np.asarray(Image.fromarray(fbm(512, s, okt).astype(np.float32)).resize((w, w), Image.BICUBIC), np.float32)[:h]
    big = felt(60, 4)
    # tørket med klut: buer med streker, sentrum omtrent der albuen til den som tørket var
    klut = np.zeros((h, w), np.float32)
    for i in range(26):
        cx, cy = rng.uniform(-.05, 1.05) * w, h + rng.uniform(40, 420) if i % 4 else -rng.uniform(80, 400); R = rng.uniform(330, 820); b = rng.uniform(60, 130)
        r = np.hypot(xx - cx, yy - cy); v = np.arctan2(xx - cx, (cy - yy) if cy > 0 else (yy - cy)); s1 = blur(rng.standard_normal((8, 2048)), 1.6)[0]; s1 = s1 / s1.std() + .8 * np.interp(np.arange(2048), np.arange(0, 2048, 8), rng.standard_normal(256))
        a0 = rng.uniform(-.55, .3); a1 = a0 + rng.uniform(.35, .9); mk = np.clip((b - np.abs(r - R)) / 18, 0, 1) * np.clip((v - a0) / .12, 0, 1) * np.clip((a1 - v) / .12, 0, 1); klut += mk * (s1[np.clip(r, 0, 2047).astype(int)] * .5 + rng.uniform(-.7, .7))
    ring = Image.new('L', (w, h), 0); d = ImageDraw.Draw(ring)   # merker etter våte glass
    for _ in range(22):
        x, y, R = random.uniform(0, w), random.uniform(0, h), random.uniform(28, 74) * .5; a0 = random.uniform(0, 360); d.arc([x - R, y - R, x + R, y + R], a0, a0 + random.uniform(110, 350), fill=random.randint(60, 190), width=random.choice([1, 2, 2, 3]))
    ring = np.asarray(ring.filter(ImageFilter.GaussianBlur(.9)), np.float32) / 255
    drypp = np.zeros((h, w), np.float32)      # inntørkede dråper: lys kant
    for _ in range(70):
        x, y, R = random.uniform(0, w), random.uniform(0, h), random.uniform(1.5, 7); q = np.hypot(xx - x, yy - y); drypp = np.maximum(drypp, np.exp(-((q - R) / 1.1) ** 2) * random.uniform(.2, .8) + (q < R) * .15)
    r = .255 + .034 * big + .040 * klut + .20 * (fing - fing.mean()) + .26 * rip + .13 * stov + .13 * (tork - tork.mean()) + .17 * ring + .15 * drypp
    skriv('benk_ruhet', np.clip(r, .15, .7))
    # Misfarging i tre farger: slitt sone midt på, svake kjemikalieflekker, en svimerke og grå skygge der det tørkes minst
    f = np.ones((h, w, 3), np.float32); f *= (.905 - .034 * np.clip(big, -1.3, 2.2) - .05 * ring + .10 * rip + .07 * stov + .04 * drypp + .012 * klut)[..., None]
    kantd = np.minimum(np.minimum(xx, w - xx), np.minimum(yy, h - yy)); f *= (1 - .035 * np.exp(-kantd / 60))[..., None]
    ujevn = felt(9, 3)
    for x, y, R, col, st in ((.205, .30, 26, (.62, .52, .40), .22), (.70, .22, 17, (.55, .70, .88), .30), (.83, .62, 21, (.80, .72, .50), .24), (.36, .80, 11, (.62, .50, .60), .26), (.565, .13, 34, (.86, .82, .70), .22), (.09, .70, 30, (.80, .82, .84), .3), (.47, .55, 9, (.58, .48, .38), .16), (.93, .28, 15, (.45, .42, .40), .22)):
        q = np.hypot((xx - x * w) * rng.uniform(.8, 1.2), yy - y * h) + ujevn * R * .22; mk = (np.clip((R - q) / 5, 0, 1) * .6 + np.exp(-((q - R * .95) / 3) ** 2) * .5)[..., None] * st * .7; f = f * (1 - mk) + f * np.array(col, np.float32) * mk
    skriv('benk_slitasje', np.clip(f, 0, 1))
    skriv('benk_normal', normal(blur(rng.standard_normal((n, n)), 1.6) + .8 * stoy(n, 5) * .12, .10))

def gulv():
    # Homogen vinyl, 1024 px = 1,0 m
    n = 1024; c = np.ones((n, n, 3), np.float32) * srgb(108, 114, 117)
    c *= (1 + .02 * fbm(n, 60, 4))[..., None]
    for ant, r0, r1, col, st in ((9000, .8, 2.6, (88, 95, 99), .6), (7000, .8, 2.4, (134, 139, 139), .55), (1500, .7, 1.8, (58, 64, 70), .5), (900, .7, 1.8, (176, 176, 170), .55)):
        m = flekker(n, ant, r0, r1)[..., None] * st; c = c * (1 - m) + srgb(*col) * m
    skriv('gulv_farge', c)
    s = les('SurfaceImperfections003/SurfaceImperfections003_1K-JPG_Opacity.jpg', 1024, True); sm = les('Smear003/Smear003_1K-JPG_Roughness.jpg', 1024, True)
    skriv('gulv_ruhet', np.clip(.34 + .18 * s + .16 * (sm - sm.mean()) + .02 * fbm(n, 30), .2, .8))

def himling():
    # 2 × 2 plater à 600 mm, 1024 px = 1,2 m. Mineralull med fine groper, hvit T-profil.
    n = 1024; c = np.ones((n, n, 3), np.float32) * srgb(236, 235, 230)
    grop = flekker(n, 15000, .5, 1.5) * .5 + np.clip(fbm(n, 2.2, 3) - 1.2, 0, 1) * .4
    c *= (1 - .16 * grop)[..., None]
    for iy in (0, 1):
        for ix in (0, 1): c[iy * 512:iy * 512 + 512, ix * 512:ix * 512 + 512] *= rng.uniform(.975, 1.0)
    h = -grop * .5
    yy, xx = np.mgrid[:n, :n]; d = np.minimum(np.abs((xx % 512) - 0), 512 - (xx % 512)); e = np.minimum(np.abs((yy % 512) - 0), 512 - (yy % 512)); k = np.minimum(d, e)
    prof = k < 10; c[prof] = srgb(240, 240, 237); h[prof] = 1.5
    kant = (k >= 10) & (k < 13); c[kant] *= .62
    skriv('himling_farge', c); skriv('himling_normal', normal(blur(h, .7), .9))

def vegg():
    # Malt glassfiberstrie, 512 px = 0,16 m
    n = 512; yy, xx = np.mgrid[:n, :n] / n
    p = 26; a = np.sin(2 * math.pi * p * xx) * .5 + .5; b = np.sin(2 * math.pi * p * yy) * .5 + .5
    sj = ((np.floor(xx * p) + np.floor(yy * p)) % 2)
    h = np.where(sj > .5, a ** .7, b ** .7) + .22 * stoy(n, 1.5) + .3 * stoy(n, 7)
    skriv('vegg_normal', normal(blur(h, 1.5), .75))
    n = 1024; f = fbm(n, 130, 5)
    skriv('vegg_farge', np.clip(np.ones((n, n, 3)) * srgb(233, 232, 226) * (1 + .010 * f)[..., None], 0, 1))

def fliser():
    # Hvite blanke fliser 148 × 148 med 3 mm fuge: 4 × 4 på 1024 px = 0,604 m
    n = 1024; c = np.ones((n, n, 3), np.float32); h = np.ones((n, n), np.float32); r = np.full((n, n), .10, np.float32); s = 256
    yy, xx = np.mgrid[:s, :s]; e = np.minimum(np.minimum(xx, s - 1 - xx), np.minimum(yy, s - 1 - yy)).astype(np.float32)
    kant = np.clip((e - 2.6) / 5, 0, 1); fuge = e < 2.6
    for iy in range(4):
        for ix in range(4):
            q = np.s_[iy * s:iy * s + s, ix * s:ix * s + s]; t = rng.uniform(-.012, .012)
            c[q] = srgb(236, 237, 233) * (1 + t); c[q][fuge] = srgb(188, 186, 178)
            h[q] = np.sqrt(kant) * 3 + (xx / s - .5) * rng.uniform(-1.4, 1.4) + (yy / s - .5) * rng.uniform(-1.4, 1.4); r[q][fuge] = .85
    skriv('flis_farge', c); skriv('flis_normal', normal(blur(h + .5 * fbm(n, 40, 2), .8), .55)); skriv('flis_ruhet', r)

def tre():
    # Lys bjørk/eik: skannet finer, lysnet og varmet litt.
    a = les('white_maple_veneer_Diffuse.jpg'); m = a.mean((0, 1)); a = (a / m) ** 1.15 * srgb(205, 172, 128)
    skriv('tre_farge', np.clip(a, 0, 1)); r = les('white_maple_veneer_Rough.jpg', graa=True); skriv('tre_ruhet', np.clip(.42 + (r - r.mean()) * .8, .2, .8))
    Image.open(f'{SRC}/white_maple_veneer_nor_gl.jpg').save(f'{UT}/tre_normal.png')
    b = les('white_maple_veneer_Diffuse.jpg'); g = b.mean(2, keepdims=True); b = g + (b - g) * .8; b = (b / b.mean((0, 1))) ** 1.05 * srgb(199, 173, 139); skriv('front_farge', np.clip(b, 0, 1))

def stal():
    n = 512; r = blur(rng.standard_normal((n, n)), .6); s = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((n, n))) * np.exp(-(np.fft.rfftfreq(n)[None] * 260) ** 2), (n, n)); s /= s.std()
    skriv('stal_ruhet', np.clip(.30 + .05 * s + .03 * fbm(n, 40) + .01 * r, .12, .6))

GRUNNSTOFF = """1 H Hydrogen 1,008 1 1 i|2 He Helium 4,003 18 1 e|3 Li Litium 6,94 1 2 a|4 Be Beryllium 9,012 2 2 j|5 B Bor 10,81 13 2 h|6 C Karbon 12,01 14 2 i|7 N Nitrogen 14,01 15 2 i|8 O Oksygen 16,00 16 2 i|9 F Fluor 19,00 17 2 g|10 Ne Neon 20,18 18 2 e|11 Na Natrium 22,99 1 3 a|12 Mg Magnesium 24,31 2 3 j|13 Al Aluminium 26,98 13 3 m|14 Si Silisium 28,09 14 3 h|15 P Fosfor 30,97 15 3 i|16 S Svovel 32,06 16 3 i|17 Cl Klor 35,45 17 3 g|18 Ar Argon 39,95 18 3 e|19 K Kalium 39,10 1 4 a|20 Ca Kalsium 40,08 2 4 j|21 Sc Scandium 44,96 3 4 t|22 Ti Titan 47,87 4 4 t|23 V Vanadium 50,94 5 4 t|24 Cr Krom 52,00 6 4 t|25 Mn Mangan 54,94 7 4 t|26 Fe Jern 55,85 8 4 t|27 Co Kobolt 58,93 9 4 t|28 Ni Nikkel 58,69 10 4 t|29 Cu Kobber 63,55 11 4 t|30 Zn Sink 65,38 12 4 t|31 Ga Gallium 69,72 13 4 m|32 Ge Germanium 72,63 14 4 h|33 As Arsen 74,92 15 4 h|34 Se Selen 78,97 16 4 i|35 Br Brom 79,90 17 4 g|36 Kr Krypton 83,80 18 4 e|37 Rb Rubidium 85,47 1 5 a|38 Sr Strontium 87,62 2 5 j|39 Y Yttrium 88,91 3 5 t|40 Zr Zirkonium 91,22 4 5 t|41 Nb Niob 92,91 5 5 t|42 Mo Molybden 95,95 6 5 t|43 Tc Technetium (97) 7 5 t|44 Ru Ruthenium 101,1 8 5 t|45 Rh Rhodium 102,9 9 5 t|46 Pd Palladium 106,4 10 5 t|47 Ag Sølv 107,9 11 5 t|48 Cd Kadmium 112,4 12 5 t|49 In Indium 114,8 13 5 m|50 Sn Tinn 118,7 14 5 m|51 Sb Antimon 121,8 15 5 h|52 Te Tellur 127,6 16 5 h|53 I Jod 126,9 17 5 g|54 Xe Xenon 131,3 18 5 e|55 Cs Cesium 132,9 1 6 a|56 Ba Barium 137,3 2 6 j|72 Hf Hafnium 178,5 4 6 t|73 Ta Tantal 180,9 5 6 t|74 W Wolfram 183,8 6 6 t|75 Re Rhenium 186,2 7 6 t|76 Os Osmium 190,2 8 6 t|77 Ir Iridium 192,2 9 6 t|78 Pt Platina 195,1 10 6 t|79 Au Gull 197,0 11 6 t|80 Hg Kvikksølv 200,6 12 6 t|81 Tl Thallium 204,4 13 6 m|82 Pb Bly 207,2 14 6 m|83 Bi Vismut 209,0 15 6 m|84 Po Polonium (209) 16 6 m|85 At Astat (210) 17 6 g|86 Rn Radon (222) 18 6 e|87 Fr Francium (223) 1 7 a|88 Ra Radium (226) 2 7 j|104 Rf Rutherfordium (267) 4 7 t|105 Db Dubnium (268) 5 7 t|106 Sg Seaborgium (269) 6 7 t|107 Bh Bohrium (270) 7 7 t|108 Hs Hassium (269) 8 7 t|109 Mt Meitnerium (278) 9 7 u|110 Ds Darmstadtium (281) 10 7 u|111 Rg Røntgenium (282) 11 7 u|112 Cn Copernicium (285) 12 7 t|113 Nh Nihonium (286) 13 7 u|114 Fl Flerovium (289) 14 7 u|115 Mc Moscovium (290) 15 7 u|116 Lv Livermorium (293) 16 7 u|117 Ts Tennessin (294) 17 7 u|118 Og Oganesson (294) 18 7 u"""
LAN = "57 La Lantan 138,9|58 Ce Cerium 140,1|59 Pr Praseodym 140,9|60 Nd Neodym 144,2|61 Pm Promethium (145)|62 Sm Samarium 150,4|63 Eu Europium 152,0|64 Gd Gadolinium 157,3|65 Tb Terbium 158,9|66 Dy Dysprosium 162,5|67 Ho Holmium 164,9|68 Er Erbium 167,3|69 Tm Thulium 168,9|70 Yb Ytterbium 173,0|71 Lu Lutetium 175,0"
AKT = "89 Ac Actinium (227)|90 Th Thorium 232,0|91 Pa Protactinium 231,0|92 U Uran 238,0|93 Np Neptunium (237)|94 Pu Plutonium (244)|95 Am Americium (243)|96 Cm Curium (247)|97 Bk Berkelium (247)|98 Cf Californium (251)|99 Es Einsteinium (252)|100 Fm Fermium (257)|101 Md Mendelevium (258)|102 No Nobelium (259)|103 Lr Lawrencium (262)"
GR = {'a': ('Alkalimetaller', '#f2a48c'), 'j': ('Jordalkalimetaller', '#f6cf8f'), 't': ('Overgangsmetaller', '#f3e3a0'), 'm': ('Andre metaller', '#c9d9c4'),
      'h': ('Halvmetaller', '#a9d3c2'), 'i': ('Ikke-metaller', '#a9cbe6'), 'g': ('Halogener', '#b9b6de'), 'e': ('Edelgasser', '#dab7d6'), 'l': ('Lantanoider', '#eebfd0'), 'k': ('Aktinoider', '#e3b1b1'), 'u': ('Ukjente egenskaper', '#dcdcdc')}

def periodesystem():
    W, H = 2048, 1400; im = Image.new('RGB', (W, H), '#fbfaf6'); d = ImageDraw.Draw(im)
    cw, ch, x0, y0 = 107, 128, 61, 170
    d.text((61, 40), 'Grunnstoffenes periodesystem', font=F('Bold', 66), fill='#16304a')
    def celle(cx, cy, nr, sym, navn, m, g):
        d.rounded_rectangle([cx + 2, cy + 2, cx + cw - 3, cy + ch - 3], 5, fill=GR[g][1], outline='#5b6670', width=2)
        d.text((cx + 9, cy + 7), nr, font=F('SemiBold', 21), fill='#1c2a36')
        flyt = sym in ('Br', 'Hg'); gass = sym in 'H He N O F Ne Cl Ar Kr Xe Rn'.split()
        d.text((cx + cw / 2, cy + 62), sym, font=F('Bold', 50), fill='#1c5fae' if flyt else '#b3261e' if gass else '#14202b', anchor='mm')
        f = 17
        while d.textlength(navn, font=F('Medium', f)) > cw - 12: f -= 1
        d.text((cx + cw / 2, cy + 97), navn, font=F('Medium', f), fill='#1c2a36', anchor='mm'); d.text((cx + cw / 2, cy + 115), m, font=F('Regular', 16), fill='#33424f', anchor='mm')
    for s in range(1, 19): d.text((x0 + (s - .5) * cw, {1: 156, 2: 156 + ch, 13: 156 + ch, 14: 156 + ch, 15: 156 + ch, 16: 156 + ch, 17: 156 + ch, 18: 156}.get(s, 156 + 3 * ch)), str(s), font=F('SemiBold', 22), fill='#5b6670', anchor='mm')
    for p in range(1, 8): d.text((36, y0 + (p - .5) * ch), str(p), font=F('SemiBold', 24), fill='#5b6670', anchor='mm')
    n = 0
    for e in GRUNNSTOFF.split('|'):
        nr, sym, navn, m, s, p, g = e.split(' '); celle(x0 + (int(s) - 1) * cw, y0 + (int(p) - 1) * ch, nr, sym, navn, m, g); n += 1
    for rad, txt, g, sy in ((6, '57–71', 'l', LAN), (7, '89–103', 'k', AKT)):
        cx, cy = x0 + 2 * cw, y0 + (rad - 1) * ch; d.rounded_rectangle([cx + 2, cy + 2, cx + cw - 3, cy + ch - 3], 5, fill=GR[g][1], outline='#5b6670', width=2); d.text((cx + cw / 2, cy + ch / 2), txt, font=F('SemiBold', 24), fill='#1c2a36', anchor='mm')
        for i, e in enumerate(sy.split('|')): nr, sym, navn, m = e.split(' '); celle(x0 + (i + 2.5) * cw, y0 + 7 * ch + 34 + (rad - 6) * ch - 12, nr, sym, navn, m, g); n += 1
    assert n == 118, n
    for i, (navn, col) in enumerate(GR.values()):
        x, y = x0 + 2.15 * cw + (i % 3) * 340, y0 + 6 + (i // 3) * 37; d.rounded_rectangle([x, y, x + 36, y + 25], 4, fill=col, outline='#5b6670', width=2); d.text((x + 46, y + 13), navn, font=F('Medium', 21), fill='#1c2a36', anchor='lm')
    d.text((x0 + 2.15 * cw, y0 + 172), 'Symbolfarge ved 20 °C:   fast stoff   ', font=F('Medium', 21), fill='#14202b', anchor='lm')
    d.text((x0 + 2.15 * cw + 392, y0 + 172), 'væske', font=F('SemiBold', 21), fill='#1c5fae', anchor='lm'); d.text((x0 + 2.15 * cw + 480, y0 + 172), 'gass', font=F('SemiBold', 21), fill='#b3261e', anchor='lm')
    # svak bretting/falming så plakaten ikke er dataren
    a = np.asarray(im, np.float32) / 255; yy, xx = np.mgrid[:H, :W]
    a = a * (1 - .03 * np.exp(-((xx - W / 2) / 3) ** 2)[..., None]) * srgb(253, 252, 247)
    skriv('periodesystem', a)

def ghs(d, cx, cy, r, sym):
    d.polygon([(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)], fill='#d3202b'); q = r * .80; d.polygon([(cx, cy - q), (cx + q, cy), (cx, cy + q), (cx - q, cy)], fill='white'); k = '#111'; s = r / 20
    if sym == '!': d.rectangle([cx - 1.6 * s, cy - 9 * s, cx + 1.6 * s, cy + 3 * s], fill=k); d.ellipse([cx - 1.9 * s, cy + 5 * s, cx + 1.9 * s, cy + 9 * s], fill=k)
    elif sym == 'flamme': d.polygon([(cx - 6 * s, cy + 6 * s), (cx - 6 * s, cy - 1 * s), (cx - 2 * s, cy - 3 * s), (cx, cy - 11 * s), (cx + 3 * s, cy - 3 * s), (cx + 6 * s, cy - 1 * s), (cx + 6 * s, cy + 6 * s)], fill=k); d.ellipse([cx - 2.4 * s, cy, cx + 2.4 * s, cy + 6 * s], fill='white')
    elif sym == 'ets': d.line([cx - 9 * s, cy + 5 * s, cx + 9 * s, cy + 5 * s], fill=k, width=max(1, int(2 * s))); d.line([cx - 7 * s, cy - 7 * s, cx - 1 * s, cy - 4 * s], fill=k, width=max(1, int(2.4 * s))); d.line([cx + 7 * s, cy - 7 * s, cx + 1 * s, cy - 4 * s], fill=k, width=max(1, int(2.4 * s))); d.line([cx - 3 * s, cy - 2 * s, cx - 3 * s, cy + 3 * s], fill=k, width=1); d.line([cx + 3 * s, cy - 2 * s, cx + 3 * s, cy + 3 * s], fill=k, width=1)
    elif sym == 'miljo': d.polygon([(cx - 1 * s, cy + 6 * s), (cx + 8 * s, cy + 2 * s), (cx + 3 * s, cy - 1 * s)], fill=k); d.line([cx - 4 * s, cy + 6 * s, cx - 4 * s, cy - 8 * s], fill=k, width=max(1, int(2 * s))); d.line([cx - 4 * s, cy - 3 * s, cx - 8 * s, cy - 6 * s], fill=k, width=max(1, int(1.5 * s)))
    elif sym == 'ox': d.ellipse([cx - 4.5 * s, cy, cx + 4.5 * s, cy + 9 * s], outline=k, width=max(1, int(2 * s))); d.polygon([(cx - 4 * s, cy), (cx, cy - 10 * s), (cx + 4 * s, cy)], fill=k)

ETIKETTER = [('Kobber(II)sulfat', 'CuSO₄ · 5H₂O', '249,7 g/mol', '!m'), ('Natriumklorid', 'NaCl', '58,44 g/mol', ''), ('Saltsyre 1 M', 'HCl(aq)', '36,46 g/mol', 'e!'), ('Natriumhydroksid', 'NaOH', '40,00 g/mol', 'e'),
    ('Kaliumpermanganat', 'KMnO₄', '158,0 g/mol', 'o!m'), ('Etanol 96 %', 'C₂H₅OH', '46,07 g/mol', 'f!'), ('Jern(III)klorid', 'FeCl₃ · 6H₂O', '270,3 g/mol', 'e!'), ('Kaliumjodid', 'KI', '166,0 g/mol', ''),
    ('Bly(II)nitrat', 'Pb(NO₃)₂', '331,2 g/mol', 'o!m'), ('Sølvnitrat 0,1 M', 'AgNO₃(aq)', '169,9 g/mol', 'em'), ('Magnesium', 'Mg, bånd', '24,31 g/mol', 'f'), ('Sinkpulver', 'Zn', '65,38 g/mol', 'fm'),
    ('Ammoniakk 25 %', 'NH₃(aq)', '17,03 g/mol', 'e!m'), ('Svovelsyre 1 M', 'H₂SO₄(aq)', '98,08 g/mol', 'e'), ('Eddiksyre', 'CH₃COOH', '60,05 g/mol', 'fe'), ('Kalsiumkarbonat', 'CaCO₃', '100,1 g/mol', ''),
    ('Fenolftalein', '1 % i etanol', 'indikator', 'f'), ('Bromtymolblått', '0,1 %', 'indikator', ''), ('Hydrogenperoksid', 'H₂O₂ 30 %', '34,01 g/mol', 'oe!'), ('Natriumkarbonat', 'Na₂CO₃', '106,0 g/mol', '!'),
    ('Glukose', 'C₆H₁₂O₆', '180,2 g/mol', ''), ('Stivelse', '(C₆H₁₀O₅)ₙ', 'løselig', ''), ('Koboltklorid', 'CoCl₂ · 6H₂O', '237,9 g/mol', '!m'), ('Propanon', 'CH₃COCH₃', '58,08 g/mol', 'f!')]

def etiketter():
    # 4 × 6 etiketter à 256 × 170, i fire utgaver så hyllene ikke ser masseproduserte ut
    W, H = 1024, 1020; im = Image.new('RGB', (W, H), 'white'); K = {'!': '!', 'm': 'miljo', 'e': 'ets', 'f': 'flamme', 'o': 'ox'}; SER = '/usr/share/fonts/truetype/liberation/LiberationSerif-%s.ttf'; HAND = f'{SRC}/hand.ttf'
    def T(d, x, y, t, fil, px, maks, fill, anker='lm'):
        f = ImageFont.truetype(fil, px)
        while d.textlength(t, font=f) > maks: px -= 1; f = ImageFont.truetype(fil, px)
        d.text((x, y), t, font=f, fill=fill, anchor=anker)
    for i, (navn, formel, mm, sy) in enumerate(ETIKETTER):
        stil = 'ABDACBADBACADBCAABDCBADC'[i]; L = Image.new('RGB', (512, 340), {'A': '#fbfbf8', 'B': '#f4f5f4', 'C': '#e6dfca', 'D': '#efe6cf'}[stil]); d = ImageDraw.Draw(L)
        if stil == 'A':
            d.rectangle([0, 0, 512, 44], fill='#2b5f82' if 'e' not in sy else '#8f3531'); d.text((18, 22), 'KJEMILAGER', font=F('SemiBold', 22), fill='white', anchor='lm'); d.text((494, 22), f'{i + 101}', font=F('SemiBold', 22), fill='white', anchor='rm')
            T(d, 18, 88, navn, INTER % 'Bold', 52, 480, '#12181d'); d.text((18, 146), formel, font=F('Medium', 40), fill='#12181d', anchor='lm'); d.text((18, 190), mm, font=F('Regular', 28), fill='#39444d', anchor='lm')
            for y in (232, 252, 272, 292, 312): d.line([18, y, random.randint(200, 300), y], fill='#9aa4ab', width=5)
            for j, s in enumerate(sy): ghs(d, 494 - 54 - j * 82, 262, 52, K[s])
        elif stil == 'B':
            col = ('#3f6d4e', '#4d5a66', '#8a6a2c', '#2f5670')[i % 4]; d.rectangle([0, 0, 84, 340], fill=col); v = Image.new('RGB', (340, 84), col); ImageDraw.Draw(v).text((170, 42), 'p.a.  500', font=F('Bold', 40), fill='#f2f2ee', anchor='mm'); L.paste(v.rotate(90, expand=True), (0, 0))
            T(d, 104, 60, navn, INTER % 'Bold', 48, 390, '#15191c'); d.text((104, 118), formel, font=F('Medium', 36), fill='#15191c', anchor='lm'); d.line([104, 150, 492, 150], fill=col, width=4)
            for y in (176, 194, 212): d.line([104, y, random.randint(330, 480), y], fill='#a5abaf', width=4)
            for j, s in enumerate(sy): ghs(d, 150 + j * 86, 276, 44, K[s])
            for k in range(26): d.line([384 + k * 4, 240, 384 + k * 4, 316], fill='#1c1c1c', width=random.choice([1, 1, 2, 3]))
        elif stil == 'C':       # maskeringstape og tusj
            a = np.asarray(L, np.float32) * (1 + .012 * np.repeat(rng.standard_normal((340, 1)), 512, 1) + .012 * stoy(512, 3, 340))[..., None]; L = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(L)
            T(d, 26, 110, navn, HAND, 92, 460, '#1d2a4a'); T(d, 30, 206, formel, HAND, 72, 440, '#1d2a4a'); T(d, 30, 286, f'{random.randint(2, 28)}/{random.randint(1, 12)}  {random.choice(["KL", "TS", "MB", "AH"])}', HAND, 58, 300, '#26304a')
        else:                   # eldre, trykt etikett
            d.rectangle([10, 10, 501, 329], outline='#4a3a28', width=5); d.rectangle([20, 20, 491, 319], outline='#4a3a28', width=2); T(d, 256, 96, navn, SER % 'Bold', 62, 440, '#2b2118', 'mm'); T(d, 256, 168, formel, SER % 'Regular', 48, 420, '#2b2118', 'mm'); d.line([120, 206, 392, 206], fill='#4a3a28', width=2); T(d, 256, 238, mm, SER % 'Italic', 32, 400, '#3a2d20', 'mm')
            a = np.asarray(L, np.float32); L = Image.fromarray(np.clip(a * (1 - .09 * np.clip(fbm(512, 60, 4, 340), 0, 2)[..., None] * np.array([.6, .9, 1.4])), 0, 255).astype(np.uint8)); d = ImageDraw.Draw(L)
            for j, s in enumerate(sy[:2]): ghs(d, 80 + j * 352, 270, 40, K[s])
        im.paste(L.resize((256, 170), Image.LANCZOS), ((i % 4) * 256, (i // 4) * 170))
    skriv('etiketter', im)

def skilt():
    # Atlas 1024 × 1024 med skilt etter ISO 7010-stil (grønn = førstehjelp/rømning, blå = påbud, rød = brann)
    im = Image.new('RGB', (1024, 1024), '#eeeeea'); d = ImageDraw.Draw(im); G, B, R = '#00843d', '#0a5aa8', '#c1121f'
    def rute(x, y, w, h, c): d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
    def person(cx, cy, s, c='white'): d.ellipse([cx - 11 * s, cy - 50 * s, cx + 11 * s, cy - 28 * s], fill=c); d.rounded_rectangle([cx - 15 * s, cy - 25 * s, cx + 15 * s, cy + 18 * s], 6 * s, fill=c); d.rectangle([cx - 13 * s, cy + 14 * s, cx - 2 * s, cy + 52 * s], fill=c); d.rectangle([cx + 2 * s, cy + 14 * s, cx + 13 * s, cy + 52 * s], fill=c)
    # 0,0: nøddusj (256×320)
    rute(0, 0, 256, 320, G); d.rectangle([14, 14, 241, 241], outline='white', width=5); person(128, 158, 1.15); d.rounded_rectangle([92, 34, 164, 48], 5, fill='white')
    for i in range(5): d.line([98 + i * 15, 56, 92 + i * 18, 92], fill='white', width=5)
    d.text((128, 281), 'NØDDUSJ', font=F('Bold', 42), fill='white', anchor='mm')
    # 256,0: øyeskyll
    rute(256, 0, 256, 320, G); d.rectangle([270, 14, 497, 241], outline='white', width=5); d.ellipse([306, 88, 462, 186], fill='white'); d.ellipse([356, 108, 412, 164], fill=G); d.ellipse([372, 124, 396, 148], fill='white')
    for i in range(4): d.line([318 + i * 44, 214, 330 + i * 36, 186], fill='white', width=6)
    d.text((384, 281), 'ØYESKYLL', font=F('Bold', 40), fill='white', anchor='mm')
    # 512,0: nødutgang (512×200)
    rute(512, 0, 512, 200, G); d.rectangle([530, 18, 690, 182], fill='white'); d.rectangle([610, 34, 676, 182], fill=G)
    d.ellipse([594, 40, 616, 62], fill=G); d.line([600, 66, 584, 116, 606, 134, 590, 172], fill=G, width=13, joint='curve'); d.line([586, 118, 560, 150], fill=G, width=13); d.line([600, 72, 626, 92], fill=G, width=10); d.line([598, 74, 570, 92], fill=G, width=10)
    d.line([740, 100, 870, 100], fill='white', width=22); d.polygon([(860, 56), (930, 100), (860, 144)], fill='white'); d.text((980, 100), '', font=F('Bold', 40), fill='white')
    # 512,200: påbud briller (256×320)
    rute(512, 200, 256, 320, '#f6f6f3'); d.ellipse([532, 216, 748, 432], fill=B); d.ellipse([582, 262, 698, 400], fill='white'); d.rounded_rectangle([570, 300, 636, 340], 14, fill='#111'); d.rounded_rectangle([644, 300, 710, 340], 14, fill='#111'); d.rectangle([630, 308, 650, 318], fill='#111')
    d.text((640, 462), 'Bruk', font=F('SemiBold', 30), fill='#123', anchor='mm'); d.text((640, 496), 'vernebriller', font=F('SemiBold', 30), fill='#123', anchor='mm')
    # 768,200: brannslukker (256×320)
    rute(768, 200, 256, 320, R); d.rounded_rectangle([850, 280, 906, 420], 20, fill='white'); d.rectangle([866, 256, 890, 284], fill='white'); d.line([888, 262, 930, 300, 926, 360], fill='white', width=9); d.polygon([(976, 420), (952, 420), (964, 330), (982, 372), (996, 350), (1000, 420)], fill='white'); d.text((896, 472), 'Brannslukker', font=F('Bold', 32), fill='white', anchor='mm')
    # 0,320: avtrekk (512×128)
    rute(0, 320, 512, 128, '#fbfbf8'); d.text((24, 384), 'AVTREKK', font=F('Bold', 50), fill='#16304a', anchor='lm'); d.text((490, 366), 'Hold luka lukket', font=F('Medium', 22), fill='#394', anchor='rm'); d.text((490, 398), 'Maks åpning 50 cm', font=F('Medium', 22), fill='#333', anchor='rm')
    # 0,448: labregler (512×576)
    rute(0, 448, 512, 576, '#fcfbf5'); rute(0, 448, 512, 84, '#16304a'); d.text((256, 490), 'LABREGLER', font=F('Bold', 48), fill='white', anchor='mm')
    for i, t in enumerate(['Bruk alltid vernebriller og frakk', 'Langt hår skal være satt opp', 'Ingen mat eller drikke på laben', 'Les merkingen før du åpner flasken', 'Syre i vann, aldri motsatt', 'Hell aldri rester tilbake', 'Avfall i riktig dunk', 'Meld fra om søl og skader', 'Vask hendene når du er ferdig']):
        y = 566 + i * 50; d.ellipse([24, y - 15, 54, y + 15], fill='#c1121f'); d.text((39, y), str(i + 1), font=F('Bold', 20), fill='white', anchor='mm'); d.text((70, y), t, font=F('Medium', 24), fill='#1c2a36', anchor='lm')
    # 512,520: pH-skala-plakat (512×504)
    rute(512, 520, 512, 504, '#fbfaf6'); d.text((768, 556), 'pH-skalaen', font=F('Bold', 44), fill='#16304a', anchor='mm')
    pH = ['#d7191c', '#e23b1f', '#ec6a22', '#f29a2e', '#f6c343', '#eadd4d', '#bcd252', '#5fae57', '#2f9a78', '#25889b', '#2a6fb0', '#3557a6', '#45429a', '#4f3590', '#4a2380']
    ex = ['Saltsyre 1 M', 'Magesaft', 'Sitronsaft', 'Eddik, cola', 'Tomat', 'Kaffe', 'Melk', 'Rent vann', 'Sjøvann', 'Natron', 'Såpe', 'Ammoniakk', 'Kalkvann', 'Klorin', 'NaOH 1 M']
    for i in range(15): y = 590 + i * 28; d.rectangle([540, y, 640, y + 27], fill=pH[i]); d.text((590, y + 13), str(i), font=F('Bold', 20), fill='white' if i not in (4, 5, 6) else '#222', anchor='mm'); d.text((660, y + 13), ex[i], font=F('Medium', 21), fill='#1c2a36', anchor='lm')
    skriv('skilt', im)

def tavle():
    # Hvit tavle 2,4 × 1,2 m, håndskrift med tusj. Skriften hentes fra en OFL-skrift hvis den er lastet ned.
    W, H = 2048, 1024; im = Image.new('RGB', (W * 1, H), '#f4f5f4'); d = ImageDraw.Draw(im)
    sti = f'{SRC}/hand.ttf'; f = (lambda s: ImageFont.truetype(sti, s)) if os.path.exists(sti) else (lambda s: F('MediumItalic', int(s * .8)))
    bl, ro, sv, gr = '#1b3f9c', '#b7202a', '#22262b', '#1b7a3d'
    d.text((90, 56), 'Titrering av saltsyre', font=f(118), fill=bl); d.line([90, 184, 850, 178], fill=bl, width=5)
    d.text((100, 226), 'HCl + NaOH → NaCl + H₂O' if False else 'HCl + NaOH', font=f(94), fill=sv); x = 100 + d.textlength('HCl + NaOH', font=f(94)) + 30
    d.line([x, 286, x + 100, 284], fill=sv, width=6); d.line([x + 76, 266, x + 102, 284, x + 78, 304], fill=sv, width=6); d.text((x + 130, 226), 'NaCl + H O', font=f(94), fill=sv); x2 = x + 130 + d.textlength('NaCl + H', font=f(94)); d.text((x2 - 2, 286), '2', font=f(52), fill=sv)
    d.text((100, 380), 'c = n / V', font=f(96), fill=ro); d.text((560, 380), 'n(HCl) = n(NaOH)', font=f(96), fill=sv)
    d.text((100, 520), 'indikator: BTB', font=f(84), fill=gr); d.text((100, 620), 'gul', font=f(84), fill='#b98d00'); d.text((250, 620), '- grønn -', font=f(84), fill=gr); d.text((560, 620), 'blå', font=f(84), fill=bl)
    d.text((100, 800), 'Husk: vernebriller!  Rapport til torsdag', font=f(90), fill=ro)
    ox, oy = 1330, 800; d.line([ox, 330, ox, oy, 1960, oy], fill=sv, width=6); d.text((ox - 90, 316), 'pH', font=f(72), fill=sv); d.text((1800, oy + 10), 'mL NaOH', font=f(66), fill=sv)
    P = []
    for i in range(200): t = i / 199; P.append((ox + 10 + t * 560, oy - 60 - 330 / (1 + math.exp(-(t - .58) * 34)) - t * 40 + 2 * math.sin(t * 40)))
    d.line(P, fill=bl, width=7, joint='curve'); d.line([ox + 10, oy - 246, ox + 336, oy - 246], fill=ro, width=3); d.text((ox + 350, oy - 300), 'ekvivalens-', font=f(58), fill=ro); d.text((ox + 350, oy - 246), 'punkt', font=f(58), fill=ro)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(.7)), np.float32) / 255
    s = les('Smear003/Smear003_1K-JPG_Roughness.jpg', graa=True); s = np.asarray(Image.fromarray((s * 255).astype(np.uint8)).resize((W, W), Image.BICUBIC), np.float32)[:H] / 255
    g = fbm(1024, 60, 4, 512); g = np.asarray(Image.fromarray((np.clip(g * .2 + .5, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255
    a = a * (1 - .05 * np.clip(g - .4, 0, 1) - .03 * (s - s.mean()))[..., None]; skriv('tavle', a)

def oppslag():
    # 4 × 2 ark (A4) til oppslagstavla: timeplan, resultatark, grafer, elevtegninger av molekyler
    W, H = 1024, 724; im = Image.new('RGB', (W, H), 'white'); hand = lambda s: ImageFont.truetype(f'{SRC}/hand.ttf', s) if os.path.exists(f'{SRC}/hand.ttf') else F('Regular', int(s * .8))
    for i in range(8):
        x, y = (i % 4) * 256, (i // 4) * 362; d = ImageDraw.Draw(im); d.rectangle([x, y, x + 255, y + 361], fill=['#fdfdfb', '#fbf9ef', '#f3f8fd', '#fdf6d8', '#fdfdfb', '#f7fbf3', '#fdfdfb', '#fff3ee'][i]); t = ['Romplan 2. etg.', 'Kjemi 1 – uke 47', 'Forsøk: elektrolyse', 'Ryddeuke!', 'Prøveresultater', 'Løselighet', 'Etansyre', 'Labgruppe C'][i]
        d.text((x + 20, y + 20), t, font=hand(36) if i in (3, 7) else F('Bold', 22), fill='#1c2a36')
        if i in (0, 4, 7):
            for r in range(11): d.line([x + 20, y + 70 + r * 24, x + 236, y + 70 + r * 24], fill='#8a949c', width=1)
            for k in range(5): d.line([x + 20 + k * 54, y + 70, x + 20 + k * 54, y + 310], fill='#8a949c', width=1)
            for r in range(10):
                for k in range(4):
                    if random.random() < .7: d.rectangle([x + 26 + k * 54, y + 79 + r * 24, x + 26 + k * 54 + random.randint(14, 38), y + 84 + r * 24], fill=random.choice(['#5b6670', '#5b6670', '#2f6fb0', '#b5432e']))
        elif i in (1, 2, 3):
            for r in range(16): d.line([x + 20, y + 74 + r * 17, x + random.randint(150, 236), y + 74 + r * 17], fill='#66717a', width=3)
            if i == 2: d.rectangle([x + 60, y + 190, x + 200, y + 330], fill='#dfe9f2'); d.line([x + 95, y + 210, x + 95, y + 310], fill='#333', width=7); d.line([x + 165, y + 210, x + 165, y + 310], fill='#b0662e', width=7); d.arc([x + 90, y + 195, x + 170, y + 235], 180, 360, fill='#222', width=3)
        elif i == 5:
            d.line([x + 40, y + 80, x + 40, y + 320, x + 236, y + 320], fill='#222', width=3)
            for q, c in ((1.8, '#b5432e'), (1.2, '#2f6fb0'), (.7, '#2f8f4e')): d.line([(x + 40 + k * 19, y + 310 - 200 * (k / 10) ** (1 / q) * q / 2) for k in range(11)], fill=c, width=3)
        else:
            P = {'C1': (90, 190), 'C2': (150, 160), 'O1': (150, 105), 'O2': (205, 190)}
            for a, b in (('C1', 'C2'), ('C2', 'O1'), ('C2', 'O2')): d.line([x + P[a][0], y + P[a][1], x + P[b][0], y + P[b][1]], fill='#333', width=5)
            for k, (u, v) in P.items(): d.ellipse([x + u - 17, y + v - 17, x + u + 17, y + v + 17], fill='#444' if k[0] == 'C' else '#c4312b')
            d.text((x + 60, y + 260), 'CH₃COOH', font=F('SemiBold', 26), fill='#1c2a36')
    skriv('oppslag', im)

def klokke():
    # Urskive, 512 × 512; viserne tegnes levende i room.ts
    n = 1024; im = Image.new('RGB', (n, n), '#f3f2ec'); d = ImageDraw.Draw(im); c = n / 2
    for i in range(60):
        a = i * math.pi / 30; r0, r1, b = (.415, .47, 15) if i % 5 == 0 else (.448, .47, 5); d.line([c + n * r0 * math.sin(a), c - n * r0 * math.cos(a), c + n * r1 * math.sin(a), c - n * r1 * math.cos(a)], fill='#16181a', width=b)
    for i in range(1, 13): a = i * math.pi / 6; d.text((c + n * .345 * math.sin(a), c - n * .345 * math.cos(a)), str(i), font=F('SemiBold', 104), fill='#16181a', anchor='mm')
    skriv('klokke', im.resize((512, 512), Image.LANCZOS))

def lerret():
    # Tett mørkleggingsstoff til rullegardin
    n = 256; yy, xx = np.mgrid[:n, :n]; h = np.sin(xx * math.pi / 2) * .5 + np.sin(yy * math.pi / 2) * .5 + .3 * stoy(n, 1)
    skriv('stoff_normal', normal(h, .35))

for f in (benk, gulv, himling, vegg, fliser, tre, stal, periodesystem, etiketter, skilt, tavle, oppslag, klokke, lerret):
    if KUN is None or f.__name__ in KUN: f(); print(f.__name__, flush=True)
