# Oppskriftene til verden 4, «Hotell Bare Hyggelig». Pakkes for seg i hotell.mp3: BOK=hotell python3 snackpark/sound/lag.py
# Alt her er mykt: puter, trehjul, badevann og én messingklokke. Hotellet mener det godt, og det skal høres.
# Ingen er sterkere enn tromma på Nattmarkedet (-21,5), og anslagene får bruke åtte tusendels sekunder eller mer.
import oppskrifter as gamle
from oppskrifter import I, D, up, semi, GM
from verktoy import *
lyd = gamle.lyd; S = gamle.S; S.clear() # bare hotellets egne
GM.update(vibrafon=11, celesta=8, stryk=48, kor=52, kontrabass=32, nylon=24, floyte=73)

def messing(m, d=1.2, fall=.5): # klokka på skranken: varm grunntone, og litt messing oppå. To toner tett i tett gir den en liten dirring
    f = 440 * 2 ** ((m - 69) / 12)
    x = modes(d, [f, f * 2.001, f * 2.76, f * 4.07], [fall, fall * .6, fall * .2, fall * .12], [1, .42, .16, .07], .008)
    x += .16 * sine(f + 4.6, d) * perc(d, fall * .8, .008)
    return mix((0, x, 1), (0, I('glock', m, .6, 60), .2), (0, I('celesta', m, .6, 60), .25))
lyd('h_pling', -23, lambda k: mix((0, messing(76), 1), (0, I('treblokk', 79, .05, 50), .12)), wet=.4, warm=1.1, soft=7)      # en natt til. audio.js velger tonen
lyd('h_klokke', -25, lambda k: messing(76, 1.1, .42), wet=.45, warm=1.05, soft=9); lyd('h_klokke_hoy', -25, lambda k: messing(88, .8, .28), wet=.45, warm=1.05, soft=9) # klokkene i resepsjonen

def gjesp(d, f, v='a'): return voice(line(d, (0, f), (d * .35, f * 1.5), (d, f * .8)), [(0, 'm', 0), (d * .12, 'u', .7), (d * .38, v, 1), (d * .7, 'o', .8), (d, 'm', 0)], .16, 1.2)
def vakne(k): # madrassen gir et dytt, og så er noen våken. Mer eller mindre
    x = [(0, boing(.34, 250 + 30 * k, 1.5, .13, 8, 11), .7), (0, lp(noise(.12), 900) * perc(.12, .04, .012), .5)]
    if k == 0: x.append((.2, gjesp(.46, 330), .6))
    if k == 1: x += [(.22, voice(line(.12, (0, 420), (.12, 560)), [(0, 'm', 0), (.03, 'o', 1), (.12, 'u', 0)], .1), .6), (.3, bubble(520, 1.7, .07), .4)] # «å?»
    if k == 2: x += [(.2, voice(line(.3, (0, 300), (.1, 380), (.3, 310)), [(0, 'm', 0), (.05, 'm', 1), (.25, 'm', .8), (.3, 'm', 0)], .05), .75)]              # «mm»
    return mix(*x)
lyd('h_vakne', -26, *[vakne] * 3, soft=9, wet=.25)

def klapp(f=700, g=1.): return mix((0, lp(noise(.09), f * 1.7) * perc(.09, .024, .01), 1.4), (0, thud(280, .08, .1), .3)) * g # hanskehånd på noe mykt
lyd('h_hansker', -28, *[lambda k: mix((0, whoosh(.3, 420, 1000 + 150 * k, .55), .7), (.27, klapp(620), .8), *([(.4, klapp(700), .6)] if k else []))] * 2, soft=10, wet=.2)
def fikset(k): # bank, bank, og en bitteliten fanfare
    x = [(t, mix((0, I('treblokk', 60 + 2 * j, .1, 75), .8), (0, I('marimba', 60 + 3 * j, .16, 75), .5), (0, thud(270, .09, .2), .4)), .75) for j, t in enumerate((0, .13))]
    for j, m in enumerate(((79, 84), (76, 81))[k]): x += [(.31 + .11 * j, I('dempet', m - 12, [.09, .36][j], 80, [.08, .26][j]), .3), (.31 + .11 * j, messing(m, .5, .2), .5)]
    return mix(*x, (.42, I('vibrafon', (76, 72)[k], .5, 70), .35))
lyd('h_fikset', -24.5, *[fikset] * 2, soft=11, wet=.35)

def rulle(k): # små trehjul på blankt gulv, og ett av dem piper litt
    d = .5; t = T(d); r = .6 + .4 * np.abs(sine(np.full(len(t), 6.5 + k * .8)))
    return mix((0, lp(air(d, line(d, (0, 420), (d * .5, 520 + 40 * k), (d, 430)), 1.1), 1300) * r * bow(d, .12, .16), 1), (0, sine(np.full(len(t), 214. + 8 * k)) * r * bow(d, .12, .16), .22), *([(.16, rubber(line(.16, (0, 760), (.08, 830), (.16, 780)), bow(.16, .05, .07), 1100), .1)] if k == 1 else []))
lyd('h_rulle', -32, *[rulle] * 3, soft=12, wet=.15)
lyd('h_parkert', -26, lambda k: mix((0, I('treblokk', 62, .1, 65), .6), (.07, I('treblokk', 67, .1, 65), .6), (.07, thud(250, .12, .2), .5), (.16, voice(line(.34, (0, 400), (.34, 270)), [(0, 'm', 0), (.06, 'a', .7), (.2, 'o', .6), (.34, 'm', 0)], .5, 1.6), .45)), soft=9) # på plass, og et sukk
def teer(k): # fire bittesmå føtter
    return mix(*[(j * .066, mix((0, I('pizz', [76, 79, 74, 77][j % 4] + k, .09, 65), .7), (0, klapp(900), .35)), .8 - .03 * j) for j in range(8)])
lyd('h_teer', -28, *[teer] * 2, soft=8, wet=.2)
lyd('h_vindu', -24, lambda k: mix((0, whoosh(.55, 380, 1100, .45), .8), *[(.12 + .06 * j, messing(m, .6, .22), .3) for j, m in enumerate((79, 84, 88, 91))], (.5, lp(noise(.4), 850) * perc(.4, .1, .03), 1.), (.5, thud(240, .16, .2), .4), (.62, voice(line(.2, (0, 520), (.2, 700)), [(0, 'u', 0), (.03, 'i', 1), (.2, 'i', 0)], .1), .3)), soft=10, wet=.35) # ut i snøen: puff
lyd('h_plask', -24.5, *[lambda k: mix((0, air(.36, line(.36, (0, 900), (.12, 560), (.36, 430)), 1.2) * perc(.36, .1, .02), .7), (0, bubble(310 + 40 * k, 1.5, .15), .8), *[(.13 + .085 * j + rnd(0, .02), bubble([430, 520, 390, 600, 480][(j + k) % 5], 1.6, .08), .42 - .05 * j) for j in range(5)])] * 2, soft=10, wet=.3) # varmt badevann

lyd('h_stol', -26, lambda k: mix((0, rulle(0), .6), (.36, thud(240, .14, .2), .6), (.38, lp(noise(.2), 800) * perc(.2, .06, .02), 1.), (.46, voice(line(.24, (0, 300), (.24, 230)), [(0, 'm', 0), (.04, 'o', .8), (.24, 'm', 0)], .35, 1.4), .5), (.74, messing(79, .5, .18), .3), (.85, messing(84, .6, .24), .32)), soft=10) # lenestolen er på plass, og den er stolt
def pute(m, g=1.): return mix((0, lp(noise(.16), 760) * perc(.16, .045, .014), 1.3), (0, I('marimba', m, .22, 50), .4), (0, bubble(300, .8, .09), .3)) * g
lyd('h_puter', -25.5, *[lambda k: mix(*[(j * .085 + rnd(0, .02), pute([67, 72, 69, 76, 74, 79, 84][j] - 5 * k), .8 - .04 * j) for j in range(7)])] * 2, soft=10, wet=.25)
lyd('h_felle', -26.5, *[lambda k: mix((0, whoosh(.12, 500, 1000, .6), .5), (.06, I('treblokk', 57 + 3 * k, .12, 65), .5), (.06, thud(250, .1, .2), .4), (.12, slide(.26, (0, 760 + 60 * k), (.26, 400)), .28))] * 2, soft=9, wet=.35) # flupp
def suge(k): # en støvsuger som nynner. Lengden er slik at neste tar over uten hull
    d = .8; t = T(d); w = 1 + .02 * np.sin(2 * np.pi * 5 * t)
    return mix((0, air(d, line(d, (0, 560), (d * .5, 720 + 40 * k), (d, 580)), 1.4) * bow(d, .18, .24), .55), (0, sum(sine(294. * w * q) / q ** 1.6 for q in (1, 2, 3)) * bow(d, .18, .24), .3), (.1, voice(line(.6, (0, 392 + 50 * k), (.3, 440), (.6, 392)), [(0, 'm', 0), (.15, 'm', 1), (.45, 'm', 1), (.6, 'm', 0)], .02), .28))
lyd('h_suge', -29, *[suge] * 2, soft=14, wet=.15)
lyd('h_press', -26, lambda k: mix((0, squish(.18, 620, 420, 8), .4), (0, lp(noise(.22), 800) * perc(.22, .06, .02), .9), (.12, lp(air(.42, line(.42, (0, 1500), (.42, 900)), 1.2), 2400) * bow(.42, .04, .3), .3), (.4, I('marimba', 72, .25, 55), .3)), soft=10) # puff, og litt damp

def pip(k): # badeanda. Rund i kantene
    d = [.17, .2, .15][k]; f = line(d, (0, 640), (d * .35, [860, 800, 930][k]), (d * .7, [820, 880, 860][k]), (d, 610)); g = bow(d, .022, .06)
    return mix((0, lp(rubber(f, g, 1300), 2600), 1), (0, air(d, f * 1.6, 2.5) * g, .14))
lyd('h_pip', -25.5, *[pip] * 3, soft=10, wet=.35)
def langt_pip(k): d = .8; f = line(d, (0, 700), (.1, 900), (.34, 850), (.46, 960), (d, 620)); return lp(rubber(f * (1 + .012 * np.sin(2 * np.pi * 6 * T(d))), bow(d, .03, .22), 1300), 2400) # nå kommer jeg!
lyd('h_pip_langt', -25.5, langt_pip, soft=10, wet=.4)
lyd('h_floyte', -26, lambda k: mix((0, slide(.12, (0, 1150), (.12, 1240)), .8), (.16, slide(.3, (0, 1180), (.1, 1300), (.3, 1240)) * (.75 + .25 * sine(np.full(N(.3), 17.))), 1)), soft=12, wet=.4) # en veldig liten fløyte
lyd('h_spyl', -25.5, *[lambda k: mix((0, lp(air(.42, line(.42, (0, 760), (.12, 1250 + 100 * k), (.42, 620)), 1.6), 2600) * bow(.42, .05, .16), .8), *[(.06 + .065 * j, bubble(rnd(380, 720), 1.5, .07), .4) for j in range(5)], (.4, bubble(360, .55, .14), .6))] * 2, soft=11, wet=.25) # rett ut av nebbet, og ned i sluket
lyd('h_skilt', -25, lambda k: mix((0, whoosh(.16, 500, 1000, .7), .4), (.13, I('treblokk', 64, .12, 70), .7), (.13, thud(260, .1, .2), .4), *[(.26 + .1 * j, messing(m, .7, .26), .5) for j, m in enumerate((72, 79, 84))]), soft=9, wet=.35) # nå får dere lov
lyd('h_vralt', -28, *[lambda k: mix((0, thud(235 + 20 * k, .14, .3), .7), (0, squish(.12, 520, 760, 6), .5), (.03, lp(rubber(line(.09, (0, 520 + 60 * k), (.09, 640 + 60 * k)), bow(.09, .02, .04), 1200), 2200), .22))] * 2, soft=10, wet=.25) # våte andeføtter

lyd('h_skvulp', -30, *[lambda k: mix((0, lp(air(.16, line(.16, (0, 900), (.16, 520)), 1.3), 1800) * bow(.16, .02, .1), .5), (.01, bubble([420, 500, 380][k], 1.6, .09), .7), (.1, bubble([360, 410, 470][k], 1.5, .08), .5))] * 3, soft=9, wet=.25) # noen plasker, og har lov til det
lyd('h_armer', -28.5, *[lambda k: mix((0, whoosh(.8, 340, 720 + 60 * k, .5), .7), (.08, lp(sum(I('stryk', m, .9, 60, .5)[:N(.8)] for m in ([55, 62], [57, 64])[k]) * bow(.8, .25, .35), 1300), .5))] * 2, soft=14, wet=.35) # to tunge gardiner

def reprise(k): # et lydbånd som spoles tilbake: tonene kommer baklengs, og så går det i gang
    y = mix(*[(j * .07, I('vibrafon', m, .3, 80), .7) for j, m in enumerate(((84, 81, 79, 76, 74, 72), (88, 84, 81, 79, 76, 72))[k])])[::-1]; y = y[N(.12):N(.62)]
    r = line(len(y) / SR, (0, .85), (len(y) / SR * .6, 1.5), (len(y) / SR, 1.05)); z = bend(y, r); z = z[:N(.42)]; n = len(z) / SR
    return mix((0, z * bow(n, .05, .04), 1), (0, lp(air(n, line(n, (0, 600), (n, 1200)), 2), 2000) * bow(n, .06, .06), .12), (n - .02, I('treblokk', 64, .08, 60), .35), (n - .02, I('vibrafon', 72, .5, 60), .4))
lyd('h_reprise', -26, *[reprise] * 2, soft=9, wet=.3)
def klem(k): # to gardiner, en dyp pute, og et hus som er glad i deg
    d = 1.2; ch = sum(I('stryk', m, d + .1, 75, d * .7)[:N(d)] for m in (55, 60, 64, 69)); ch = unit(ch) * bow(d, .22, .5)
    return mix((0, whoosh(.45, 350, 700, .6), .5), (.2, lp(ch, 1800), .7), (.3, pute(60), .7), (.42, voice(line(.55, (0, 270), (.2, 350), (.55, 280)), [(0, 'm', 0), (.1, 'm', 1), (.45, 'm', .9), (.55, 'm', 0)], .04), .55), (.95, messing(79, .7, .25), .22), (1.08, messing(84, .8, .3), .24))
lyd('h_klem', -24, klem, soft=14, wet=.4)

lyd('h_varsel', -27.5, *[lambda k: mix((0, I('marimba', 72 + 2 * k, .2, 65), .8), (.11, I('marimba', 76 + 3 * k, .28, 70), .9), (0, bubble(420, 1.4, .08), .2))] * 2, soft=8, wet=.35) # «hei hei!», sier lysekrona
lyd('h_dump', -26, *[lambda k: mix((0, thud(235 + 15 * k, .16, .2), .7), (0, lp(noise(.16), 900) * perc(.16, .045, .014), .9), (0, I('marimba', 60 + 4 * k, .25, 65), .5), (.07, I('celesta', 84 + 3 * k, .25, 45), .16))] * 2, soft=9, wet=.3)
lyd('h_tone', -27, lambda k: mix((0, I('marimba', 72, .5, 75), .8), (0, I('vibrafon', 72, .7, 60), .4)), soft=8, wet=.35, warm=1.) # én tone, til den lille melodien i heisen
