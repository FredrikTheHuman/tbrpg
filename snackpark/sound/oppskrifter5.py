# Oppskriftene til verden 5, «Over skyene». Pakkes for seg i himmel.mp3: BOK=himmel python3 snackpark/sound/lag.py
# Her er alt luft, ull og små stemmer. Ingenting er sterkere enn tromma på Nattmarkedet (-21,5), og ingenting smeller.
# Alt som har en tone, holder seg til C D E G A, så det passer til musikken uansett når det kommer.
# Nederst ligger instrumentene musikken er laget av: én eller to toner av hvert, som audio.js legger høyere og lavere.
import oppskrifter as gamle
from oppskrifter import I, up, semi, GM
from verktoy import *
lyd = gamle.lyd; S = gamle.S; S.clear() # bare himmelens egne
GM.update(vibrafon=11, celesta=8, stryk=48, kor=52, fele=110, floyte=73, panfloyte=75, trekkspill=21)

def F(m): return 440 * 2 ** ((m - 69) / 12)
def ull(d=.2, f=800, a=.02): return lp(noise(d), f) * perc(d, d * .3, a) # en bit sky
def sma(d, f, v, breath=.06, wide=1.15): return voice(f, v, breath, wide) # en liten stemme
def bjelle(m, d=1., fall=.35): # rund og varm: en saueklokke av tre og messing
    f = F(m); x = modes(d, [f, f * 2.003, f * 2.74, f * 3.9], [fall, fall * .5, fall * .2, fall * .1], [1, .34, .13, .05], .009)
    return mix((0, x, 1), (0, I('marimba', m, min(d, .4), 60), .35), (0, I('celesta', m, min(d, .6), 55), .3))

# ---------- alle brettene ----------
lyd('s_poff', -27, *[lambda k: mix((0, ull(.26, 760, .016), 1.3), (0, thud(240 + 15 * k, .13, .1), .28), (.03, bubble([330, 290, 370][k], 1.5, .12), .35), (.12, whoosh(.26, 420, 760, .3), .22))] * 3, soft=12, wet=.25) # rett i skya
def fnis(k): # hi-hi-hi, med hånda foran munnen
    n = [3, 4, 3][k]; p = [560, 610, 500][k]; x = []
    for j in range(n):
        f = p * semi([0, 2, 0, -3][j] + (1 if k == 2 else 0)); d = .085 + .015 * (j == n - 1)
        x.append((j * .105 + .008 * (j % 2), sma(d, line(d, (0, f * .94), (d * .4, f * 1.08), (d, f * .9)), [(0, 'm', 0), (.018, 'i', .9), (d * .6, 'i', .6), (d, 'm', 0)], .22), .9 - .13 * j))
    return lp(mix(*x), 3000)
lyd('s_fnis', -30, *[fnis] * 3, soft=9, wet=.3)
lyd('s_pust', -29, *[lambda k: mix((0, whoosh(.42, 380, 900 + 90 * k, .3), .8), (.02, lp(I('trekkspill', 60 + 3 * k, .36, 50) * bow(.36, .08, .16), 1500), .28), (0, ull(.12, 700), .6))] * 2, soft=13, wet=.2) # puffen som blåser opp hotellet
def gjesp(k): # skya strekker på seg
    d = .75; f = line(d, (0, 270 + 30 * k), (.26, 430 + 40 * k), (d, 235))
    return mix((0, sma(d, f, [(0, 'm', 0), (.12, 'u', .7), (.3, 'a', 1), (.52, 'o', .8), (d, 'm', 0)], .2, 1.5), 1), (0, whoosh(d, 420, 800, .4), .2))
lyd('s_gjesp', -29, *[gjesp] * 2, soft=13, wet=.35)
def nys(k): d = .16; return mix((0, sma(.2, line(.2, (0, 420 + 60 * k), (.2, 560 + 60 * k)), [(0, 'm', 0), (.06, 'a', .6), (.2, 'm', 0)], .15), .4), (.26, lp(air(d, line(d, (0, 1500), (d, 800)), 1.2), 2400) * perc(d, .05, .016), .8), (.26, bubble(430 + 60 * k, 1.7, .1), .5), (.28, ull(.2, 800), .7))
lyd('s_nys', -29, *[nys] * 2, soft=10, wet=.25) # a-ts! og så var den borte
def stige(k): # en trapp av lys ruller ned: hvert trinn er en tone
    return mix(*[(j * .085, mix((0, I('harpe', m, .8, 70), .6), (0, I('celesta', m, .5, 45), .3), (0, ull(.07, 900, .014), .16)), 1.05 - .075 * j) for j, m in enumerate((88, 84, 81, 79, 76, 74, 72, 69, 67))], (.77, I('harpe', 60, 1., 70), .3))
lyd('s_stige', -26.5, stige, soft=9, wet=.45)
lyd('s_hent', -28, lambda k: mix((0, whoosh(.5, 380, 850, .6), .55), *[(.08 + .11 * j, mix((0, I('harpe', m, .6, 65), .6), (0, I('okarina', m, .22, 50) * bow(.22, .04, .1), .25)), .7) for j, m in enumerate((67, 72, 76))]), soft=12, wet=.35) # en liten sky løfter deg opp
lyd('s_hvile', -27.5, lambda k: mix((0, ull(.2, 850, .016), .7), *[(.05 + .11 * j, mix((0, I('harpe', m, 1., 70), .6), (0, I('celesta', m, .7, 50), .3)), .75) for j, m in enumerate((67, 74, 79))], (.1, sma(.3, line(.3, (0, 300), (.12, 380), (.3, 330)), [(0, 'm', 0), (.08, 'm', 1), (.24, 'm', .8), (.3, 'm', 0)], .05), .25)), soft=11, wet=.4) # en ny sky å hvile på, og den synes det er hyggelig
lyd('s_vind', -31, *[lambda k: mix((0, whoosh(1.5, 330, 700 + 110 * k, .45), 1), (.2, slide(1., (0, 500 + 40 * k), (.45, 640 + 60 * k), (1., 520)) * bow(1., .35, .5), .1))] * 2, soft=16, wet=.2) # et vindkast
lyd('s_varsel', -28, *[lambda k: mix((0, I('okarina', 74 + 2 * k, .2, 55) * bow(.2, .03, .08), .5), (0, I('harpe', 74 + 2 * k, .3, 60), .4), (.13, I('okarina', 79 + 2 * k, .26, 60) * bow(.26, .03, .12), .55), (.13, I('harpe', 79 + 2 * k, .4, 65), .4))] * 2, soft=11, wet=.35)
lyd('s_dump', -27.5, *[lambda k: mix((0, ull(.2, 850, .016), 1.1), (0, thud(235 + 15 * k, .15, .15), .55), (0, I('marimba', 60 + 3 * k, .2, 55), .3))] * 2, soft=11, wet=.25)

# ---------- 21: hotellet letter ----------
def prrt(k): # luft ut av et stort hus: en fagott som ler litt. Fra liten til stor
    d = [.2, .34, .5, .78][k]; a = [330, 262, 208, 165][k]; t = T(d); w = 1 + .05 * np.sin(2 * np.pi * (5 + k) * t * (1 + t / d)); f = line(d, (0, a * .92), (d * .2, a * 1.1), (d * .7, a), (d, a * [1.25, .86, 1.15, .7][k])) * w
    flap = .62 + .38 * sine(np.full(len(t), [30., 27., 24., 21.][k])); x = rubber(f, 1, 760) * flap * bow(d, .016, .06)
    return lp(mix((0, x, 1), (0, up(I('fagott', [64, 60, 56, 52][k], d, 80, d), 1, [1.1, .97, 1.05, .9][k], d) * flap * bow(d, .02, .06), .5), (0, air(d, 900, 1.3) * bow(d, .02, .08), .13)), 2100)
for i in range(4): lyd(f's_prrt{i + 1}', [-28, -27, -26, -25][i], lambda k, i=i: prrt(i), soft=10, wet=.2, warm=1.05)
lyd('s_plopp', -25, *[lambda k: mix((0, bubble([300, 340, 270][k], 2.1, .13), 1), (0, thud(270, .07, .2), .3), (.012, sma(.1, line(.1, (0, 300), (.1, 520 + 40 * k)), [(0, 'u', 0), (.02, 'o', .8), (.1, 'u', 0)], .02), .35))] * 3, soft=8, wet=.25, warm=1.1) # en bak i et hull
def krasj(k): # huset i fjellet, med puter imellom. Så sier det uff, og et bilde faller ned
    return mix((0, ull(.34, 800, .018), 1.3), (0, thud(232, .22, .15), .6), (.02, I('taiko', 62, .3, 55), .25), (.16, sma(.3, line(.3, (0, 330), (.08, 360), (.3, 215)), [(0, 'u', 0), (.05, 'u', 1), (.16, 'm', .6), (.3, 'm', 0)], .16, 1.4), .5), (.5 + .05 * k, I('treblokk', 60 + 2 * k, .1, 60), .3), (.6 + .05 * k, I('treblokk', 65 + 2 * k, .08, 50), .18))
lyd('s_krasj', -25, *[krasj] * 2, soft=13, wet=.3)
def gjess(k): # «hmf!», og bort
    p = [1.5, 1.7, 1.36][k]; h = lambda d, q: lp(voice(line(d, (0, 300 * q), (d * .3, 350 * q), (d, 270 * q)), [(0, 'o', 0), (.02, 'e', .9), (d * .6, 'a', .7), (d, 'o', 0)], .1, 1.5), 2300)
    return mix((0, h(.13, p), .8), (.17, h(.2, p * 1.12), .9), *[(.42 + .09 * j, ull(.08, 700, .02), .5 - .1 * j) for j in range(3)])
lyd('s_gjess', -28, *[gjess] * 3, soft=11, wet=.3)
def stille(k): # hotellet trekker pusten, helt til det ikke går mer
    d = 1.25; return mix((0, air(d, line(d, (0, 420), (d, 1250)), 1.3) * bow(d, .3, .05) * np.linspace(.4, 1, N(d)), .8), (.1, sma(1.1, line(1.1, (0, 230), (1.1, 420)), [(0, 'm', 0), (.3, 'u', .5), (.9, 'u', .8), (1.1, 'u', 0)], .4, 1.6), .28), (d - .02, bubble(420, 1.3, .06), .4))
lyd('s_stille', -28.5, stille, soft=16, wet=.2)
lyd('s_lokk', -25.5, lambda k: mix((0, ull(.36, 1000, .018), 2.4), (0, thud(262, .24, .2), 1.), (.04, I('marimba', 60, .24, 60), .4), *[(.4 + t, bubble(F(m), 1.6, .1), .6) for t, m in ((0, 60), (.13, 64), (.24, 62), (.33, 67), (.4, 69), (.46, 72))]), soft=9, wet=.3) # stopp der. Og så spretter alle korkene
lyd('s_landet', -27, lambda k: mix((0, ull(.5, 850, .03), 1.2), (0, thud(240, .26, .1), .45), (.12, sma(.5, line(.5, (0, 330), (.15, 380), (.5, 230)), [(0, 'm', 0), (.08, 'a', .7), (.3, 'o', .5), (.5, 'm', 0)], .5, 1.6), .3), *[(.5 + .16 * j, I('celesta', m, .9, 55), .4) for j, m in enumerate((79, 84, 88))]), soft=12, wet=.4) # ned på en sky, helt stille, og bare stjerner
def siv(k): d = .5; return mix((0, lp(air(d, line(d, (0, 700), (d, 560 + 60 * k)), 1.3), 1500) * bow(d, .1, .3), 1), (.05, rubber(line(.3, (0, 250 + 25 * k), (.3, 215)), bow(.3, .06, .16), 700) * (.6 + .4 * sine(np.full(N(.3), 24.))), .28))
lyd('s_siv', -35, *[siv] * 2, soft=16, wet=.1) # et åpent hull

# ---------- 22: tordenhikke ----------
def hikk(k): # munnen er lukket, det sier «ik!» likevel, og magen spretter
    p = [430, 480, 400, 455][k]; d = .13; v = sma(d, line(d, (0, p * .8), (d * .45, p * 1.75), (d, p * 1.45)), [(0, 'm', 0), (.02, 'i', 1), (.08, 'i', .8), (d, 'm', 0)], .1)
    return mix((0, lp(v, 2600), .95), (.03, boing(.3, 300 + 20 * k, 1.6, .16, 8, 12), .5), (0, thud(245, .1, .1), .25), *([(.32, bubble(520, .7, .08), .3)] if k % 2 else [(.3, lp(noise(.24), 380) * bow(.24, .05, .16), .5)])) # og en bitteliten torden
lyd('s_hikk', -26, *[hikk] * 4, soft=8, wet=.25)
def dobbel(k): d = .2; p = [330, 365][k]; return mix((0, lp(sma(d, line(d, (0, p * .8), (d * .4, p * 1.9), (d, p * 1.4)), [(0, 'm', 0), (.025, 'i', 1), (.13, 'e', .9), (d, 'm', 0)], .1, 1.4), 2400), 1), (.09, lp(sma(.13, line(.13, (0, p * 1.5), (.13, p * 2.3)), [(0, 'm', 0), (.02, 'i', .9), (.13, 'm', 0)], .1), 2400), .5), (.04, boing(.5, 240, 2., .2, 7, 12), .7), (0, thud(232, .16, .2), .45), (.34, lp(noise(.4), 420) * bow(.4, .08, .26), .7))
lyd('s_hikk2', -25, *[dobbel] * 2, soft=10, wet=.35)
def storhikk(k): # hele den store skya
    d = .34; return mix((0, lp(sma(d, line(d, (0, 215), (d * .5, 400), (d, 330)), [(0, 'm', 0), (.05, 'i', .8), (.2, 'e', 1), (d, 'm', 0)], .2, 1.7), 1900), 1), (.05, boing(.85, 215, 2.3, .22, 5, 11), .7), (0, thud(225, .26, .1), .5), (.1, whoosh(.9, 380, 950, .35), .45), *[(.4 + .09 * j, I('harpe', m, .5, 60), .22) for j, m in enumerate((67, 72, 76, 79))])
lyd('s_hikkstor', -24, storhikk, soft=13, wet=.4)
lyd('s_gulp', -33, *[lambda k: mix(*[(j * .16, sma(.12, line(.12, (0, 240 + 34 * j + 18 * k), (.12, 290 + 44 * j + 18 * k)), [(0, 'm', 0), (.04, 'm', 1), (.12, 'm', 0)], .04), .6 + .15 * j) for j in range(3)])] * 2, soft=12, wet=.15) # kinnene vokser
lyd('s_smitte', -27, *[lambda k: mix((0, bubble(560 + 50 * k, .55, .12), .8), (.12, bubble(320 + 40 * k, 1.9, .14), .95), (.25, sma(.13, line(.13, (0, 380), (.13, 520 + 60 * k)), [(0, 'm', 0), (.03, 'o', .9), (.13, 'm', 0)], .05), .5))] * 2, soft=8, wet=.3) # over til deg. «Å?»
def bo(k): # «bø», sagt så snilt det går. Og så er det over
    d = .42; return mix((0, sma(d, line(d, (0, 330), (.06, 460), (.24, 400), (d, 300)), [(0, 'm', 0), (.04, 'y', 1), (.26, 'y', .8), (d, 'u', 0)], .22, 1.7), 1), (0, bubble(300, 1.6, .08), .35), (.05, slide(.5, (0, 620), (.2, 820), (.5, 560)), .12), (.52, sma(.32, line(.32, (0, 420), (.32, 260)), [(0, 'm', 0), (.06, 'a', .7), (.2, 'o', .5), (.32, 'm', 0)], .5, 1.6), .32))
lyd('s_bo', -26, bo, soft=10, wet=.45)
lyd('s_knas', -28.5, *[lambda k: mix(*[(rnd(0, .16) if j else 0, mix((0, I('celesta', m + 12 * (j % 2), .3, 55), .5), (0, glass(.12, F(m + 12), .03), .22)), .8 - .08 * j) for j, m in enumerate((76, 72, 79, 69, 74, 67))], (0, ull(.12, 1200, .012), .5))] * 2, soft=8, wet=.35) # sukkerglass
lyd('s_bjelle', -25.5, lambda k: mix((0, bjelle(76, 1.2, .42), 1), (.09, bjelle(76, .8, .3), .28)), soft=9, wet=.45, warm=1.05)

# ---------- 23: nordlys ----------
def band(m, d=1.25): # hoppet ditt, i din tone
    ch = I('kor', m, d, 60, d * .6) * bow(d, .12, .7)
    return mix((0, I('koto', m, d, 55), .5), (0, lp(ch, 2200), .42), (.02, I('vibrafon', m, d, 55), .45), (0, whoosh(.35, 500, 1000, .4), .1))
lyd('s_band', -29.5, lambda k: band(72), soft=13, wet=.45, warm=1.05); lyd('s_band_hoy', -29.5, lambda k: band(84), soft=13, wet=.45, warm=1.05)
lyd('s_stjerne', -26.5, lambda k: mix((0, I('glock', 84, .9, 60), .5), (0, I('celesta', 72, .7, 60), .6), (.09, I('celesta', 79, .8, 60), .55), (.18, I('glock', 88, .8, 50), .3), (.08, sma(.26, line(.26, (0, 520), (.1, 700), (.26, 600)), [(0, 'm', 0), (.06, 'o', .8), (.18, 'u', .6), (.26, 'm', 0)], .1), .16)), soft=9, wet=.5, warm=1.05) # en stjerne slår opp øynene
lyd('s_bilde', -25, lambda k: mix(*[(j * .1, mix((0, I('harpe', m, 1.1, 70), .5), (0, I('celesta', m, .8, 60), .4)), .7) for j, m in enumerate((67, 72, 74, 76, 79, 84))], (.5, lp(sum(I('stryk', m, 1.3, 60, 1.)[:N(1.3)] for m in (60, 67, 76)), 1800) * bow(1.3, .3, .8), .16), (.62, I('glock', 88, .9, 55), .25)), soft=10, wet=.5)
def himmel(k): # alle hoppene kommer tilbake på én gang
    d = 2.8; ch = lp(unit(sum(I('stryk', m, d, 65, d * .7)[:N(d)] for m in (60, 67, 72, 76))) + .7 * unit(sum(I('kor', m, d, 60, d * .7)[:N(d)] for m in (67, 74, 79))), 2300) * bow(d, 1., 1.2)
    return mix((0, ch, .62), *[(.25 + .15 * j + .02 * (j % 3), mix((0, I('harpe', m, .8, 55), .5), (0, I('celesta', m, .6, 45), .3)), .25 + .02 * min(j, 8)) for j, m in enumerate((60, 67, 72, 69, 74, 76, 79, 74, 81, 84, 79, 88))])
lyd('s_himmel', -25, himmel, soft=16, wet=.5, warm=1.05)

# ---------- 24: jeg dør! ----------
lyd('s_inn', -28, *[lambda k: mix((0, whoosh(.24, 1000, 420 + 50 * k, .5), .6), (.02, bubble(620 + 60 * k, .5, .16), .7), *[(.05 + .05 * j, I('celesta', m, .3, 45), .22) for j, m in enumerate(((84, 81, 76), (88, 84, 79))[k])])] * 2, soft=9, wet=.35) # inn i stjernene
def ut(k): # «wiii!»
    d = [.42, .36, .46][k]; p = [470, 540, 420][k]; v = sma(d, line(d, (0, p), (d * .4, p * 1.65), (d, p * 1.2)), [(0, 'u', 0), (.05, 'u', .9), (.12, 'i', 1), (d * .7, 'i', .8), (d, 'i', 0)], .1, 1.4)
    return mix((0, bubble(280, 2.3, .11), .9), (0, thud(262, .09, .2), .4), (.03, whoosh(.36, 480, 1100, .3), .35), (.05, lp(v, 2500), .5))
lyd('s_ut', -26, *[ut] * 3, soft=9, wet=.3)
def knagg(k): # tre mot tre, og ei dør som retter på skjerfet
    return mix((0, I('treblokk', 60 + 2 * k, .14, 65), .6), (0, thud(262, .1, .15), .35), (.09, I('marimba', 72, .24, 65), .5), (.17, I('marimba', (76, 79)[k], .34, 65), .55), (.2, sma(.18, line(.18, (0, 330), (.09, 430 + 40 * k), (.18, 390)), [(0, 'm', 0), (.04, 'm', 1), (.14, 'm', .8), (.18, 'm', 0)], .05), .4))
lyd('s_knagg', -26.5, *[knagg] * 2, soft=9, wet=.3)
lyd('s_snur', -29, lambda k: mix((0, I('treblokk', 62, .08, 55), .5), (0, thud(275, .07, .15), .3), (.1, I('treblokk', 67, .1, 60), .55), (.13, bubble(420, 1.4, .1), .4)), soft=9, wet=.25) # døra ser den andre veien
lyd('s_hengt', -24.5, lambda k: mix((0, I('treblokk', 60, .12, 70), .6), (0, thud(250, .11, .2), .4), (.22, I('treblokk', 64, .12, 70), .6), (.22, thud(262, .11, .2), .4), (.42, whoosh(.4, 380, 620, .5), .3), *[(.6 + .1 * j, mix((0, I('harpe', m, 1., 75), .55), (0, I('vibrafon', m, .9, 65), .4)), .75) for j, m in enumerate((60, 67, 72, 76, 79))], (.98, sma(.42, line(.42, (0, 330), (.14, 440), (.42, 390)), [(0, 'm', 0), (.08, 'a', .8), (.24, 'a', .6), (.42, 'm', 0)], .3, 1.5), .3)), soft=10, wet=.4) # den passer
lyd('s_trampe', -30, *[lambda k: mix(*[(.19 * j, mix((0, I('treblokk', 57 + 2 * k, .08, 50), .5), (0, thud(275, .07, .2), .6), (0, ull(.05, 1000, .01), .4)), .7 + .1 * j) for j in range(3)])] * 2, soft=9, wet=.2) # døra venter. Synlig

# ---------- 25: fem minutter til ----------
def ringer(m, d=.89): # en vekkerklokke av tre og sukker. Den skjelver på én tone om gangen, og til sammen blir de en melodi
    n = int(d / .074); return mix(*[(j * .074, mix((0, I('celesta', m, .07, 62), .5), (0, I('marimba', m + 12 * (j % 2), .06, 55), .4), (0, modes(.072, [F(m), F(m) * 2.01], [.022, .014], [1, .25], .009), .7)), .62 + .38 * np.sin(np.pi * (j + .5) / n)) for j in range(n)], (0, I('vibrafon', m, d + .15, 50), .16))
lyd('s_ringer', -27.5, lambda k: ringer(76), soft=8, wet=.12, warm=1.05)
def hand(k): # noe stort og mykt er på vei ned: tøy som rører seg, og en som brummer i søvne
    d = .8; return mix((0, whoosh(d, 520, 330, .6), .6), (.05, sma(.6, line(.6, (0, 260 + 20 * k), (.25, 300 + 20 * k), (.6, 215)), [(0, 'm', 0), (.12, 'm', 1), (.45, 'm', .9), (.6, 'm', 0)], .1, 1.4), .75), (.02, I('okarina', 74, .24, 45) * bow(.24, .06, .1), .16), (.26, I('okarina', 69, .34, 45) * bow(.34, .06, .16), .18))
lyd('s_hand', -27, *[hand] * 2, soft=14, wet=.3)
lyd('s_av', -25.5, lambda k: mix((0, whoosh(.8, 420, 1050, .45), 1.), (.62, ull(.2, 900, .016), .5), *[(.78 + .11 * j, mix((0, I('pizz', m, .2, 65), .6), (0, bubble(F(m), 1.3, .07), .35)), .8) for j, m in enumerate((72, 76, 79, 84))]), soft=11, wet=.3) # av med dyna! Fire tær
def klapp(g=1.): return mix((0, ull(.12, 850, .014), 1.2), (0, thud(262, .09, .1), .4)) * g
lyd('s_bom', -26.5, *[lambda k: mix((0, ull(.3, 760, .018), 1.3), (0, thud(232, .18, .1), .5), *[(t, klapp(), g) for t, g in ((.5, .32), (.68, .3), (.95 + .06 * k, .26))], (.3, sma(.22, line(.22, (0, 300), (.22, 350 + 30 * k)), [(0, 'm', 0), (.05, 'm', 1), (.22, 'm', 0)], .05, 1.3), .4))] * 2, soft=12, wet=.25) # bom. Hvor er den?
def snorkinn(d, p): t = T(d); return lp(rubber(line(d, (0, p), (d, p * 1.2)), bow(d, .2, .12), 520) * (.6 + .4 * sine(np.full(len(t), 23.))), 1000)
def slumre(k): # klapp på hodet, en tone som gir seg, og så er alt som før
    return mix((0, klapp(), 1.), *[(.16 + .13 * j, I('celesta', m, .4, 55), .5 - .08 * j) for j, m in enumerate((76, 72, 69))], (.62, snorkinn(.7, 190), .9), (1.36, slide(.5, (0, 760), (.5, 460)) * bow(.5, .08, .3), .22), (1.34, lp(air(.6, line(.6, (0, 700), (.6, 430)), 1.3), 1300) * bow(.6, .12, .4), .55))
lyd('s_slumre', -26, slumre, soft=11, wet=.3)
lyd('s_snork', -31.5, *[lambda k: mix((0, snorkinn(.95, 185 + 14 * k), .7), (0, lp(air(.95, 520, 1.3), 1000) * bow(.95, .3, .2), .35), (1.15, lp(air(.95, line(.95, (0, 700), (.95, 420)), 1.4), 1300) * bow(.95, .2, .6), .5), (1.18, slide(.8, (0, 620 + 50 * k), (.25, 780 + 60 * k), (.8, 480)) * bow(.8, .12, .4), .13))] * 2, soft=16, wet=.25)
lyd('s_flat', -28, *[lambda k: mix((0, ull(.18, 900, .014), 1.), (.03, squish(.16, 620, 380, 6), .4), (.12, rubber(line(.3, (0, 480 + 60 * k), (.3, 250)), bow(.3, .03, .16), 900), .35))] * 2, soft=11, wet=.2) # pannekake
lyd('s_drag', -32, *[lambda k: lp(air(.5, line(.5, (0, 560), (.28, 860 + 90 * k), (.5, 600)), 1.1), 1500) * bow(.5, .14, .22)] * 2, soft=14, wet=.1) # dyna glir
lyd('s_trille', -32, *[lambda k: mix((0, lp(air(.46, 520 + 50 * k, 1.2), 1200) * bow(.46, .1, .16) * (.65 + .35 * np.abs(sine(np.full(N(.46), 7.)))), .8), (.04, I('treblokk', 64, .06, 45), .28), (.27, I('treblokk', 60, .06, 45), .28))] * 2, soft=12, wet=.15) # vekkerklokka på hjul, tikk takk
def takk(m, d=1.5): # et lite hopp, et hjerte, og en tone som blir igjen i lufta
    return mix((0, bjelle(m, d, .5), .7), (0, I('harpe', m, d, 70), .45), (.03, lp(I('kor', m, d - .1, 60, d * .6) * bow(d - .1, .2, .8), 2300), .32), (0, thud(262, .09, .1), .2))
lyd('s_takk', -24.5, lambda k: takk(72), soft=10, wet=.5, warm=1.05); lyd('s_takk_hoy', -24.5, lambda k: takk(84), soft=10, wet=.5, warm=1.05)
lyd('s_ferdig', -26, lambda k: mix(*[(t, mix((0, I('celesta', m, d, 65), .6), (0, I('marimba', m, min(d, .3), 55), .4), (0, modes(d, [F(m), F(m) * 2.01], [d * .3, d * .15], [1, .2], .009), .4)), .8) for t, m, d in ((0, 79, .14), (.09, 84, .14), (.18, 79, .14), (.27, 84, .14), (.45, 88, 1.2), (.45, 76, 1.2))]), soft=9, wet=.4) # nå har den ringt nok
def vaken(k): # den største gjespen som finnes, og så er noen satt seg opp i senga
    d = 1.5; f = line(d, (0, 215), (.55, 390), (.9, 340), (d, 205)); return mix((0, sma(d, f, [(0, 'm', 0), (.2, 'u', .6), (.55, 'a', 1), (1., 'o', .8), (d, 'm', 0)], .22, 1.7), 1), (0, whoosh(d, 380, 760, .4), .2), (1.5, ull(.24, 800, .02), .8), (1.62, I('harpe', 72, .9, 55), .22), (1.76, I('harpe', 79, .9, 55), .22))
lyd('s_vaken', -26, vaken, soft=14, wet=.4)
lyd('s_hjerte', -27, lambda k: mix((0, thud(262, .1, .1), .4), (0, bubble(330, 1.6, .1), .5), (.1, I('fagott', 60, .26, 60) * bow(.26, .03, .1), .3), (.12, I('harpe', 67, .8, 65), .5), (.24, I('harpe', 72, 1., 65), .55)), soft=10, wet=.4) # døra gjør det først
lyd('s_glo', -29.5, lambda k: mix((0, lp(sum(I('kor', m, 1.6, 55, 1.)[:N(1.6)] for m in (67, 72, 76)), 1900) * bow(1.6, .6, .8), .6), *[(.2 + .16 * j, I('celesta', m, .5, 40), .2) for j, m in enumerate((79, 84, 81, 88))]), soft=16, wet=.45) # en solstråle på kinnet
def opp(k): # sola letter
    d = 2.85; ch = lp(unit(sum(I('stryk', m, d, 75, d * .8)[:N(d)] for m in (60, 64, 67, 72, 76))) + .7 * unit(sum(I('kor', m, d, 65, d * .8)[:N(d)] for m in (67, 72, 79))), 2600) * bow(d, .8, .9)
    return mix((0, ch, .7), *[(.1 + .1 * j, I('harpe', m, 1., 70), .3 + .012 * j) for j, m in enumerate((60, 64, 67, 72, 74, 76, 79, 84, 86, 88))], (1.12, I('glock', 84, 1.2, 60), .25))
lyd('s_opp', -23, opp, soft=16, wet=.5, warm=1.1)

# ---------- instrumentene i musikken ----------
def koto(m): lyd(f'm_koto{m}', -27, lambda k: I('koto', m, 1.5, 70), soft=7, wet=.4, warm=1.)
for m in (60, 70, 80): koto(m)
def ren(name, m, d, a, r, soft=12, cut=2600, vel=70): lyd(f'm_{name}{m}', -27, lambda k: lp(I(name, m, d, vel, d - .05), cut) * bow(d, a, r), soft=soft, wet=.35, warm=1.)
for m in (50, 60): ren('fagott', m, 1.5, .03, .25, cut=2000)
for m in (67, 77): ren('fele', m, 2.4, .05, .3, cut=3000, vel=65)
for m in (58, 68): ren('stryk', m, 2.9, .6, 1., soft=16, cut=2000)
lyd('m_glock84', -27, lambda k: mix((0, I('glock', 84, 1.2, 55), .6), (0, I('celesta', 84, .9, 50), .5)), soft=8, wet=.5, warm=1.)
lyd('m_tromme60', -27, lambda k: mix((0, I('taiko', 62, .4, 50), .6), (0, thud(225, .22, .05), .4), (0, ull(.1, 700, .014), .3)), soft=11, wet=.3, warm=1.)
lyd('m_vind', -30, *[lambda k: whoosh(2.95, 300, [620, 760][k], [.42, .55][k])] * 2, soft=16, wet=.1, warm=1.)
