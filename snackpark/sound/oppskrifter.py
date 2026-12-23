# Oppskriftene: én funksjon per lyd, og utgaver etter tur. Hver gir bølgeformen, og lag.py mastrer og pakker.
# Dødsfallene følger tegnefilmen i js/render2.js: smellet på null, og resten når det skjer på skjermen.
from verktoy import *

GM = dict(glock=9, spilledaase=10, marimba=12, xylofon=13, pizz=45, harpe=46, pauke=47, trompet=56, trombone=57, dempet=59, fagott=70, klarinett=71, flaske=76, okarina=79, shamisen=106, koto=107, kalimba=108, bjelle=112, treblokk=115, taiko=116, tom=117, trekkspill=21, celesta=8, roerklokke=14)
def I(name, key, d=.4, vel=100, hold=None): return note(GM[name], key, hold or d, vel, d)
def D(key, d=.3, vel=110): return note('d', key, .1, vel, d) # trommesettet
def up(x, a, b, d=None): d = d or len(x) / SR; return bend(x, line(d, (0, a), (d * .6, b), (d, b)))
def semi(n): return 2 ** (n / 12)
S = {} # navn -> (styrke, [utgaver], rom, varme, hvor mykt anslaget er i ms, hvor tett det går)
# Styrkene ligger tett: et dødsfall skal være litt morsommere enn et hopp, ikke mye høyere.
def lyd(name, target, *takes, wet=.3, warm=1.2, soft=4., tett=1.): S[name] = (target, takes, wet, warm, soft, tett)

# ---------- hopp: én stemme for hver snacks (samme rekkefølge som i js/sprites.js) ----------
def hopp(i, k): # k: utgave
    s = semi([0, 2][k]); q = k * .01
    if i == 0: return mix((0, unit(grains(.02, 6, 1400, 3600, .006)), 1.5), (.004, up(I('pizz', 67, .24), .82 * s, 1.35 * s, .2), 1), (.05 + q, I('xylofon', 79 + 2 * k, .1), .35)) # tørr kjeks som knekker
    if i == 1: pat = lambda f: mix((0, squish(.05, f, f * 1.5, 7), .7), (0, thud(f * .55, .06, .8), .8)); return mix((0, pat(620 * s), .9), (.055 + q, pat(800 * s), .8), (.01, up(I('shamisen', 62, .3), .84 * s, 1.36 * s, .2), .75)) # klappes i form
    if i == 2: return mix(*[(j * .042, unit(up(I('kalimba', 67 + [0, 4, 9][j], .14), .94, 1.1, .12)), .7 + j * .12) for j in range(3)], *[(j * .042, pop(430 * s * semi([0, 4, 9][j]), .045), .5) for j in range(3)]) # tre kuler
    if i == 3: return mix(*[(t, tin(.09, f * s, .02), g) for t, f, g in ((0, 760, .8), (.028 + q, 980, .7), (.06, 880, .8), (.085 - q, 1180, .55))], (.004, up(I('xylofon', 74, .2), .88 * s, 1.26 * s, .16), .8), (0, grains(.1, 9, 1400, 3200, .005), .3)) # drops i boks
    if i == 4: return mix((0, glass(.18, 1250 * s, .035), 1.1), (.04 + q, glass(.22, 1560 * s, .05), 1), (.004, bubble(380 * s, 2.1, .14), .55), (.05, bp(noise(.13), 1800, 5000) * bow(.13, .01, .1), .35)) # klinkekula i flaska
    if i == 5: return mix((0, I('celesta', 76 + 2 * k, .22), .8), (.05, I('celesta', 83 + 2 * k, .26), .8), (.05, I('spilledaase', 83 + 2 * k, .2), .35), (0, bubble(420 * s, 1.7, .11), .45)) # liten stjerne
    if i == 6: d = .21; return mix((0, voice(line(d, (0, 270 * s), (d * .75, 560 * s), (d, 520 * s)), [(0, 'm', .2), (.03, 'u', 1), (.12, 'o', 1), (.18, 'i', .6), (d, 'i', 0)], .02), 1), (0, squish(.16, 420, 1100, 16), .6)) # mjuk og seig
    if i == 7: d = .2; f = line(d, (0, 520), (d, 1900 * s)); return mix((0, air(d, f, 5) * bow(d, .015, .03) * (.6 + .4 * sine(np.full(N(d), 34.))), 1), (.01, sine(line(d - .02, (0, 300 * s), (d - .02, 760 * s))) * bow(d - .02, .02, .05), .28), (d - .025, pop(820 * s, .04), .7)) # nudler: slurp
    if i == 8: return mix((0, grains(.075, 26, 700, 3400, .007, lambda u: 1 - .5 * u), 1.7), (.006, up(I('marimba', 65, .3), .86 * s, 1.35 * s, .22), .9), (.09, grains(.05, 5, 900, 2600, .005), .3)) # sprø
    if i == 9: return mix((0, bubble(330 * s, 1.9, .08), .8), (.06 + q, bubble(520 * s, 1.9, .09), .9), (0, squish(.07, 600, 1500, 8), .8), (.125 + q, splat(.06, 1600, 0), .35)) # liten fisk
    if i == 10: return mix((0, lp(noise(.07), 1100) * perc(.07, .024, .006), 1.8), (.008, up(I('okarina', 69, .3), .8 * s, 1.36 * s, .2), .85)) # mjukt brød
    d = .23; return mix((0, whistle(line(d, (0, 430 * s), (d * .6, 860 * s), (d, 800 * s)), .7), 1), (0, squish(.09, 500, 900, 6), .5), (.09 + q, I('celesta', 88, .16), .28)) # kald og myk
for i in range(12): lyd(f'hopp{i}', -26, *[lambda k, i=i: hopp(i, k)] * 2, wet=.18)

# ---------- lande ----------
def lande(level, k):
    if level == 0: return mix((0, thud(300 + 30 * k, .09, .6), 1), (0, D(60 + k, .12, 45), .35), (.004, lp(noise(.06), 1600) * perc(.06, .016, .003), .9))
    if level == 1: return mix((0, thud(265 + 25 * k, .13, .5), 1), (0, D(61 + 2 * k, .12, 45), .2), (.012, lp(noise(.12), 1300) * perc(.12, .035, .006), 1.1), (.07 + .01 * k, pop(420 + 60 * k, .045), .22))
    return mix((0, I('taiko', 65 + 3 * k, .2, 65), .4), (0, thud(270, .12, .4), .5), (0, splat(.14, 1100, 1), .6), (.012, lp(noise(.18), 1100) * perc(.18, .05, .012), .5), (.06, boing(.28, 330 + 40 * k, .8, .22, 15, 12), .5)) # ordentlig mageplask, og så disser det
lyd('land_a', -30, *[lambda k: lande(0, k)] * 3, wet=.15); lyd('land_b', -27, *[lambda k: lande(1, k)] * 2, wet=.25); lyd('land_c', -24.5, *[lambda k: lande(2, k)] * 2)
def hode(k): # noen tråkket på hodet ditt: som en badeleke
    d = [.16, .19, .22][k]; f = line(d, (0, 620), (d * .3, [900, 980, 840][k]), (d * .7, [860, 700, 960][k]), (d, 560)); g = bow(d, .01, .05)
    return mix((0, rubber(f, g, 1900) * (.8 + .2 * sine(np.full(len(f), 47.))), 1), (0, air(d, f * 2, 3) * g, .3), (0, thud(280, .08), .5), *([(d + .035, rubber(line(.06, (0, 520), (.06, 720)), bow(.06, .01, .03), 1700), .4)] if k == 1 else []))
lyd('hode', -26.5, *[hode] * 3, wet=.18)

# ---------- verden 1 ----------
lyd('knapp', -24, *[lambda k: mix((0, I('treblokk', 62 - 3 * k, .14, 85), .7), (0, thud(260 - 15 * k, .1, .4), .6), (0, click(1700, .012), .4), (.075, click(2300, .01), .3), (.08, I('treblokk', 72 - k, .08, 70), .25), (.085, I('marimba', 72, .34), .62), (.085, I('marimba', 79, .34), .5))] * 2)
def nokkel(k): return mix(*[(j * .05, I('koto', m, .75 - j * .04, 90 + 4 * j), .62 + .06 * j) for j, m in enumerate((69, 74, 75, 79, 81, 86))], (.25, I('glock', 74, .55), .3), *[(.02 + .05 * j, tin(.1, rnd(1500, 2100), .02), .12) for j in range(4)])
lyd('nokkel', -22.5, nokkel, wet=.4)
def dor(k):
    t = np.arange(N(.24)) / SR; rail = air(.24, line(.24, (0, 700), (.24, 1250)), 1.5) * bow(.24, .02, .03) * (.55 + .45 * np.abs(sine(np.full(len(t), 19.))))
    return mix((0, rail, .6), (.225, I('treblokk', 60, .16, 80), .6), (.225, thud(250, .11), .45), *[(.3 + j * .055, I('koto', m, .7), .5) for j, m in enumerate((67, 72, 76, 79))], (.465, I('glock', 84, .5), .3), (.465, I('marimba', 72, .4), .4)) # skyvedør, og så varmen innenfra
lyd('dor', -22.5, dor, wet=.4)
lyd('inn', -23.5, lambda k: mix((0, bubble(380, 2.4, .1), .8), (.055, I('marimba', 72, .32), 1), (.055, I('glock', 84, .3), .28), (.05, click(1500), .25)))
def dytt(k): # tung kake over gulvet: rykker litt
    d = .3; t = T(d); r = np.maximum(0, sine(np.full(len(t), 13. + 2 * k)) + .3) * np.interp(t, np.linspace(0, d, 9), [rnd(.5, 1) for _ in range(9)])
    return mix((0, air(d, rnd(480, 620), 1.1) * r * bow(d, .05, .09), 1), (0, sine(line(d, (0, 210), (d, 190 + 14 * k))) * r * bow(d, .05, .09), .4), (.1, grains(.12, 5, 600, 1600, .01), .2))
lyd('dytt', -31, *[dytt] * 4, wet=.15)
lyd('dunk', -25.5, lambda k: mix((0, I('taiko', 64, .24, 65), .4), (0, I('marimba', 67, .26, 80), .8), (0, thud(270, .15, .4), .6), (.01, lp(noise(.22), 1100) * perc(.22, .06, .015), .4), (.13, thud(210, .12), .35), (.21, thud(230, .1), .16)))
def heis(k): # sveiv og tau: tikker raskere, og stiger
    x, t, dt = [], 0, .1
    for j in range(8): x.append((t, I('treblokk', 62 + j, .07, 80), .5)); x.append((t, tin(.05, 900 + 40 * j, .012), .22)); t += dt; dt *= .87
    return mix(*x, (0, up(I('okarina', 62, .8), .8, 1.3, .6) * bow(.6, .08, .15), .38))
lyd('heis', -26, heis); lyd('pling', -25, lambda k: mix((0, I('glock', 79, .5), .5), (0, I('marimba', 79, .3), .6), (0, click(1400), .25), (.1, I('glock', 84, .6), .5), (.1, I('marimba', 84, .3), .5)))
def flaate(k): # knirk i tau og treverk, og et lite skvulp
    d = .34; f = line(d, (0, 250), (d * .5, 340), (d, 290)); ph = np.cumsum(line(d, (0, 34), (d, 58))) / SR; cr = rubber(f * 2, 1, 1000) * np.exp(-7 * (ph % 1)) * bow(d, .006, .08)
    return mix((0, cr, .6), (.12, whoosh(.45, 450, 1000, .35), .7), (.3, bubble(420, 1.7, .08), .4), (.42, bubble(560, 1.6, .07), .3), (0, I('treblokk', 50, .12, 80), .45))
lyd('flaate', -26.5, flaate)
def plask(k): # tykk sjokolade: et «plosj» med krone, og dråper som faller tilbake
    f = [1000, 850, 1150][k]; d = .42
    return mix((0, thud(230 - 15 * k, .2, .8), .9), (0, bubble(340 + 30 * k, 1.5, .13), .8), (0, air(.3, line(.3, (0, f), (.12, f * .55), (.3, f * .45)), 1.4) * perc(.3, .06, .012), .55), (.05, air(d - .05, line(d - .05, (0, 1500), (d - .05, 700)), 1.6) * perc(d - .05, .08, .04), .25), *[(rnd(.12, .4), bubble(rnd(420, 900), 1.9, rnd(.03, .06)), rnd(.15, .32)) for _ in range(6)])
lyd('plask', -23, *[plask] * 3, soft=7)
def blub(k): # ettertanken: noe bobler opp der du var
    p = [((0, 260), (.13, 320), (.24, 290), (.55, 520)), ((0, 340), (.1, 270), (.4, 300), (.5, 430)), ((0, 240), (.2, 280), (.3, 350), (.38, 420), (.72, 620))][k]
    return mix(*[(t, bubble(f * 1.4, 1.9 if j < len(p) - 1 else 2.6, .11 if j < len(p) - 1 else .06), .9 if j < len(p) - 1 else .7) for j, (t, f) in enumerate(p)])
lyd('blub', -26, *[blub] * 3)
def seier(k):
    don = lambda v, m=55: mix((0, I('taiko', m, .45, v - 25), .75), (0, thud(230, .14, .3), .3)); ka = lambda v: mix((0, D(37, .12, v), .5), (0, I('treblokk', 65, .12, v), .7))
    x = [(0, don(115), .9), (.28, don(105), .7), (.42, ka(100), .5), (.52, ka(110), .5), (.62, don(110), .8), (.8, ka(90), .4), (.87, ka(95), .45), (.94, don(110), .7), (1.03, don(100, 55), .55), (1.12, don(100, 50), .8)]
    for m, t, d in ((72, 0, .3), (72, .14, .2), (72, .28, .25), (76, .42, .3), (79, .62, .3), (81, .8, .22), (79, .94, .25), (84, 1.12, 1.5)): x += [(t, I('shamisen', m - 12, d + .1, 110), .5), (t, I('glock', m, d + .3), .42), (t, I('xylofon', m, d + .1), .45)]
    for j, m in enumerate((60, 64, 67, 72, 76, 79, 84, 88)): x.append((1.12 + j * .034, I('koto', m, 1.5 - j * .03, 100), .5))
    x += [(1.12, D(49, 1.2, 50), .1), (1.12, I('klarinett', 72, .6, 80, .5), .22), (1.12, I('klarinett', 76, .6, 80, .5), .2), (1.12, I('klarinett', 79, .6, 80, .5), .2), (1.72, ka(100), .35), (1.86, ka(100), .35), (2., don(120), .7), (2., D(54, .3, 100), .25)]
    return mix(*x, d=2.6)
lyd('seier', -19.5, seier, wet=.4, warm=1.3)
def pris(k): # trommevirvel, og en fanfare som ikke er helt sikker på at dette er bra
    x = [(j * .042, I('pauke', 48, .18, 50 + 3 * j), .16 + .025 * j) for j in range(11)] + [(j * .042, D(38, .08, 35 + 4 * j), .06 + .01 * j) for j in range(11)]
    x += [(.5, I('dempet', m, .16, 110, .1), .5) for m in (67, 71, 74)]
    for m in (67, 71, 74, 79): w = I('dempet', m, .95, 110, .8); x.append((.68, bend(w, 1 - .03 * np.clip((T(.9) - .3) / .5, 0, 1) + .012 * sine(np.full(N(.9), 5.5)) * np.clip(T(.9) / .3, 0, 1)), .42))
    return mix(*x, (.68, I('pauke', 48, .6, 80), .4), (.68, D(49, .7, 50), .08), (1.42, pop(520, .06), .7), (1.52, I('bjelle', 84, .4), .35))
lyd('pris', -21.5, pris, wet=.35)
lyd('med', -24, lambda k: mix((0, pop(480, .06), .8), (.03, I('marimba', 72, .3), .8), (.12, I('marimba', 79, .4), .8), (.12, I('glock', 91, .3), .2)))
lyd('ut', -25.5, lambda k: mix((0, I('marimba', 76, .3), .8), (.11, I('marimba', 69, .3), .8), (.2, bubble(420, .55, .13), .6)))
lyd('trykk', -27, *[lambda k: mix((0, I('treblokk', 72 + 2 * k, .08, 90), .8), (0, click(1600, .01), .3), (.004, bubble(560 + 40 * k, 1.3, .045), .6))] * 2, wet=.12)
lyd('tell', -25.5, lambda k: mix((0, I('treblokk', 70, .14, 100), .7), (0, I('marimba', 72, .2), .8), (0, click(1900, .01), .25), (.012, tin(.07, 1300, .015), .12)), wet=.2)
lyd('tell_ferdig', -24, lambda k: mix((0, I('taiko', 60, .3, 70), .5), (0, thud(240, .12), .3), (.0, I('marimba', 72, .4), .6), (0, I('marimba', 84, .4), .5), (.0, tin(.35, 1050, .08), .25)))

# ---------- verden 2: feller ----------
lyd('varsel', -26.5, *[lambda k: mix((0, I('treblokk', 72 + 2 * k, .09, 80), .9), (0, I('marimba', 84 + 2 * k, .12, 70), .4), (.085, I('treblokk', 72 + 2 * k, .1, 90), 1), (.085, I('marimba', 84 + 2 * k, .14, 80), .45))] * 2, wet=.3) # to treklosser, som i japansk teater
lyd('klikk', -27.5, *[lambda k: mix((0, whoosh(.07, 1200, 2800, .8) * .8, .7), (.03, tin(.16, 1150 + 170 * k, .035), .8), (.03, click(2400), .5))] * 2, wet=.2)
lyd('smell', -24.5, *[lambda k: mix((0, thud(250 - 20 * k, .16, .4), .7), (0, I('taiko', 65 - 2 * k, .22, 65), .4), (0, I('marimba', 64 + 4 * k, .24, 85), .9), *[(.05 + .045 * j + rnd(0, .02), tin(.09, rnd(1100, 1900), .02), .2 - .04 * j) for j in range(4)])] * 2) # og skjeene skrangler
lyd('sprett', -23.5, *[lambda k: mix((0, boing(.42, 330 + 40 * k, 1.9, .22), 1), (0, thud(300, .08), .25), (.0, up(I('pizz', 55 + 4 * k, .4), .8, 1.5, .3), .5))] * 2, wet=.22)
def doraflykt(k): # små tresko som stikker av, og fnis
    x, t = [], 0
    for j in range(11): x.append((t, I('treblokk', 65 + 5 * (j % 2) + k, .07, 100 - 4 * j), .7 - .03 * j)); t += .062 - .0022 * j
    for j in range(4): f = (640 + 70 * k) * (1 - .05 * j); x.append((.14 + j * .115, voice(line(.075, (0, f), (.03, f * 1.18), (.075, f * .95)), [(0, 'i', 0), (.012, 'i', 1), (.05, 'e' if k else 'i', .8), (.075, 'i', 0)], .12), .62))
    return mix(*x)
lyd('doraflykt', -24.5, *[doraflykt] * 2)
lyd('lykt', -23, lambda k: mix((0, grains(.05, 9, 1500, 3500, .005), .3), (.03, whoosh(.3, 500, 1300, .25), .5), *[(.08 + j * .075, I('kalimba', m, .7), .7) for j, m in enumerate((72, 76, 79, 84))], *[(.08 + j * .075, I('harpe', m, .8), .35) for j, m in enumerate((72, 76, 79, 84))], (.31, I('glock', 84, .6), .25)), wet=.4)
def nyring(k): # en and ingen ba om
    return mix(*[(j * .05, I('harpe', m, .3), .3) for j, m in enumerate((72, 76, 79))], (.02, pop(420, .07), .5), (.17, quack(1.05 + .1 * k), 1), (.36, quack(1.25 + .1 * k, .13 + .05 * (1 - k)), 1), *([(.54, quack(1.5, .08), .7)] if k else []))
lyd('nyring', -24, *[nyring] * 2)
def ringsprakk(k): # pang, luft ut, og et fornærmet kvakk
    pang = mix((0, bp(noise(.05), 500, 2800) * perc(.05, .011, .003), .8), (0, pop(520, .08), 1), (0, thud(320, .1, .4), .5))
    return mix((0, pang, 1), (.05, raspberry(.42, 520 + 60 * k, 260, .2, 6 + 2 * k), .6), (.5 - .04 * k, quack(.95 + .4 * k, .2 - .06 * k), .85))
lyd('ringsprakk', -23, *[ringsprakk] * 2)

# ---------- verden 2: å dø ----------
def stikk(): return mix((0, I('xylofon', 86, .1, 80), .45), (0, click(1900), .3), (.004, pop(620, .06), .9))
def pigg(k):
    if k == 0: return mix((0, stikk(), 1), (.045, raspberry(.8, 560, 210, .22, 9), .8), (.9, bubble(330, .6, .06), .5))             # ballongen
    if k == 1: return mix((0, stikk(), 1), (.03, twang(.6, 320), 1), (.36, I('celesta', 91, .3), .12))     # sitter fast og dirrer
    if k == 2: return mix((0, stikk(), 1), (.03, voice(line(.24, (0, 420), (.07, 760), (.24, 560)), [(0, 'a', 0), (.02, 'a', 1), (.13, 'a', 1), (.2, 'i', .8), (.24, 'i', 0)], .1), .9), (.26, slide(.46, (0, 900), (.12, 1080), (.46, 330)), .5), (.74, thud(240, .12), .9), (.75, squish(.07), .3)) # opp, og ned igjen
    return mix((0, stikk(), 1), *[(.09 + j * .075, up(I('pizz', 79 - 3 * j, .1), 1.1, .92, .09), .6 - .04 * j) for j in range(5)], (.52, bubble(480, 2.2, .09), .7))
lyd('pigg', -23, *[pigg] * 4, soft=6, tett=.84)
def bonk(k): # treklubbe i en mjuk mochi
    return mix((0, I('marimba', 65 + 3 * k, .26, 90), 1), (0, I('treblokk', 60 + 3 * k, .12, 75), .4), (0, thud(255, .13, .4), .5), (.012, squish(.13, 420, 800, 8), .35), (.05, bubble(300 + 40 * k, 1.8, .1), .5))
def hammer(k):
    if k == 0: # trekkspill
        c = lambda ms, d, a, b: unit(sum(bend(I('trekkspill', m, d + .1, 110), line(d, (0, a), (d, b))) for m in ms)) * bow(d, .03, .05)
        return mix((0, bonk(0), 1), (.4, c((67, 71, 74), .17, .92, 1.06), .55), (.6, c((65, 68, 72), .22, 1.05, .8), .5))
    if k == 1: # flat som en tallerken som ruller seg til ro
        x, t, dt = [], .3, .13
        while dt > .021: x.append((t, modes(.12, [920, 1390, 2210], .03), .32 * (dt / .15) ** .25)); t += dt; dt *= .84
        return mix((0, bonk(1), 1), *x)
    if k == 2: # løsner som et ark
        f = line(.62, (0, 640), (.1, 760), (.21, 560), (.32, 690), (.43, 480), (.62, 400)); return mix((0, bonk(2), 1), (.38, whistle(f, .8), .45), (.36, whoosh(.2, 600, 1500), .35), (.56, whoosh(.2, 500, 1200), .3), (1.0, bubble(420, 1.5, .06), .4))
    x = [(0, bonk(1), 1)] # små fugler rundt hodet
    for j in range(5): f = [1500, 1750, 1420, 1690, 1560][j]; x.append((.36 + .13 * j, slide(.075, (0, f), (.035, f * 1.28), (.075, f * 1.02)), .36 - .03 * j))
    return mix(*x)
lyd('hammer', -22.5, *[hammer] * 4, soft=8, tett=.84)
def press(): return mix((0, thud(250, .13, .3), .6), (0, squish(.16, 700, 380, 8), .6), (.01, bubble(430, .6, .12), .6)) # noe mykt blir flatt
def klem(k):
    if k == 0: return mix((0, press(), 1), (.03, rubber(line(.32, (0, 330), (.26, 880), (.32, 940)), bow(.32, .03, .02), 1500), .55), (.36, pop(420, .08), 1.2), (.4, boing(.34, 300, 1.7), .5)) # presses, og plopper ut
    if k == 1: return mix((0, press(), 1), (.02, raspberry(.4, 330, 230, .1, 5), .8), (.5, voice(line(.16, (0, 520), (.16, 360)), [(0, 'u', 0), (.02, 'u', 1), (.16, 'm', 0)], .15), .7)) # all lufta ut
    return mix((0, press(), 1), (0, I('treblokk', 58, .12, 75), .35), (0, grains(.1, 8, 600, 2000, .009), .3), *[(.2 + j * .1, rubber(line(.075, (0, 560 + 90 * j), (.04, 900 + 100 * j), (.075, 640 + 90 * j)), bow(.075, .01, .03), 1900), .55) for j in range(3)], (.56, pop(640, .06), .8))
lyd('klem', -22.5, *[klem] * 3, soft=8, tett=.84)
def riskule(k): # sitter fast i risen og ruller videre
    x = [(0, thud(240, .15, .3), .5), (0, squish(.2, 900, 450, 14), .7), (0, I('marimba', 64, .26, 80), .6), (.03, bubble(340, 1.6, .1), .5)]
    if k == 0: x += [(.22 + .17 * j, voice(line(.1, (0, 470 - 25 * j), (.1, 400 - 25 * j)), [(0, 'm', 0), (.02, 'm', 1), (.05, 'a', .8), (.1, 'm', 0)], .05), .75 - .12 * j) for j in range(4)]     # «mmf» for hver runde
    if k == 1: x += [(.17 + .125 * j - .006 * j * j, I('marimba', 74 - 2 * j, .16), .6 - .06 * j) for j in range(6)]
    if k == 2: x += [(.2, twang(.3, 230), .4), (.42, pop(300, .1), 1), (.5, voice(line(.2, (0, 700), (.2, 420)), [(0, 'i', 0), (.02, 'i', 1), (.1, 'a', .9), (.2, 'o', 0)], .1), .6)] # klistret seg fast, og løsnet
    return mix(*x)
lyd('riskule', -22.5, *[riskule] * 3, soft=8, tett=.84)
def pinner(k):
    klakk = mix((0, D(75, .08, 75), .4), (0, I('treblokk', 74, .1, 85), .9)); nam = lambda p=1.: voice(line(.12, (0, 330 * p), (.12, 290 * p)), [(0, 'm', 0), (.02, 'm', .8), (.05, 'a', 1), (.09, 'm', .6), (.12, 'm', 0)], .05)
    x = [(0, klakk, .9), (.075, bend(klakk, 1.12), 1), (.085, squish(.05, 700, 1300, 5), .5), (.13, slide(.4, (0, 420), (.15, 640), (.4, 1500)), .5)]
    if k == 0: x += [(.6, nam(), .9), (.75, nam(1.08), .9)]
    if k == 1: x += [(.58, bubble(420, .5, .13), 1), (.61, thud(230, .1), .4), (.76, voice(line(.24, (0, 300), (.1, 420), (.24, 330)), [(0, 'm', 0), (.04, 'm', 1), (.24, 'm', 0)], .03), .7)] # svelg, og «mm»
    if k == 2: x += [(.57, grains(.07, 10, 800, 2400, .007), .5), (.69, grains(.07, 9, 700, 2200, .007), .45), (.82, bubble(400, .55, .1), .7)]
    return mix(*x)
lyd('pinner', -23, *[pinner] * 3, soft=5, tett=.84)
def istapp(k): # is, tenner som klaprer, og så knuser det på et halvt sekund
    kl = lambda m: mix((0, I('treblokk', m, .05, 90), .8), (0, click(2000, .008), .4))
    x = [(0, thud(290, .1, .3), .4), (0, shatter(.14, 3, 1150), .8), (.04, grains(.12, 9, 1300, 2800, .005), .18), (.5, shatter(.28, 6, 1100 + 90 * k), .6)]
    if k < 2: x += [(.16 + .043 * j, kl(74 + (j % 2) * 3), .5) for j in range(7)]
    if k == 1: x += [(.72, I('celesta', 88, .3), .3), (.8, I('celesta', 83, .4), .3)]
    if k == 2: d = .32; f = line(d, (0, 420), (d, 520)); x += [(.14, voice(f, [(0, 'u', 0), (.03, 'u', 1), (d - .03, 'y', 1), (d, 'y', 0)], .1) * (.5 + .5 * sine(np.full(len(f), 21.))), .8)] # «brrr»
    return mix(*x)
lyd('istapp', -23, *[istapp] * 3, soft=5)
def ert(k): # én ert. Mer skulle det ikke til
    tok = mix((0, I('treblokk', 69 + 2 * k, .1, 85), .7), (0, pop(700, .06), 1), (0, click(1800), .2))
    if k == 0: return mix((0, tok, 1), (.07, slide(.72, (0, 1450), (.12, 1600), (.72, 300)), .5), (.8, thud(300, .09), .35), (.81, bubble(380, 1.5, .07), .35))
    if k == 1: return mix((0, tok, 1), *[(t, boing(.17, f, .7, .15, 18, 14), .75 - j * .1) for j, (t, f) in enumerate(((.05, 620), (.24, 520), (.4, 430), (.53, 350)))])
    s = rubber(line(.5, (0, 980), (.2, 720), (.27, 830), (.5, 520)), bow(.5, .03, .08), 1700) * (.65 + .35 * np.abs(sine(line(.5, (0, 16), (.5, 9)))))
    return mix((0, tok, 1), (.04, whoosh(.14, 700, 1700, .8), .5), (.175, splat(.16, 1300, 1), .9), (.175, thud(280, .12, 1), .7), (.34, s, .38)) # rett i ruta, og sakte ned
lyd('ert', -23, *[ert] * 3, soft=5, tett=.84)
def rap(d, a, b, p='o'): f = line(d, (0, a), (d * .3, a * 1.12), (d, b)); return drive(voice(f, [(0, 'm', 0), (.02, p, 1), (d * .6, 'a', .9), (d, 'o', 0)], .08, 1.5, .8) * (.82 + .18 * sine(f / 2 + 7)), 1.2)
def spist(k): # tygge, svelge, rape
    ch = lambda p: mix((0, I('marimba', 60 + p, .12, 80), .6), (0, thud(280, .09, .3), .5), (0, grains(.07, 10, 700, 2200, .008), .55))
    x = [(0, ch(0), 1), (.13, ch(3), .85)]
    if k == 0: x += [(.26, ch(1), .7), (.4, bubble(430, .45, .12), .9), (.57, rap(.32, 170, 128), .5)]
    if k == 1: x += [(.3, bubble(400, .5, .12), .9), (.57, voice(line(.36, (0, 260), (.14, 370), (.36, 250)), [(0, 'm', 0), (.04, 'm', 1), (.3, 'm', .8), (.36, 'm', 0)], .03), .9)] # «mmm»
    if k == 2: x += [(.3, bubble(430, .45, .12), .9), (.55, rap(.13, 200, 165, 'e'), .5), (.74, I('roerklokke', 76, .3), .28), (.74, I('glock', 76, .3), .25), (.92, I('roerklokke', 72, .36), .28), (.92, I('glock', 72, .3), .25)] # lite rap, og så ringer det på
    if k == 3: x += [(.25, ch(4), .7), (.36, ch(1), .6), (.47, ch(5), .5), (.6, bubble(420, .45, .13), 1), (.82, pop(560, .07), .9)] # spytter ut lua
    return mix(*x)
lyd('spist', -22.5, *[spist] * 4, soft=6, tett=.84)

def gisp(d, a, b, v='a'): return voice(line(d, (0, a), (d * .3, a * 1.2), (d, b)), [(0, 'i', 0), (.015, v, 1), (d * .7, v, .8), (d, 'u', 0)], .12)
def bad(k): # sjokoladen i kjøkkenet er dypere
    if k == 0: return mix((0, plask(0), 1), (.36, blub(1), .5), (.98, bubble(560, 2.6, .06), .45))
    if k == 1: return mix((0, gisp(.1, 620, 760), .7), (.09, plask(1), 1), *[(.42 + .1 * j, bubble(520 - 40 * j, .62, .1), .6 - .05 * j) for j in range(5)]) # sluket
    return mix((0, plask(2), 1), (.42, voice(line(.42, (0, 330), (.42, 460)), [(0, 'u', 0), (.04, 'u', 1), (.38, 'o', .8), (.42, 'o', 0)], .03) * (.45 + .55 * np.abs(sine(np.full(N(.42), 9.)))), .6), *[(.44 + .11 * j, bubble(300 + 50 * j, 2, .09), .45) for j in range(4)]) # snakker videre under vann
lyd('bad', -23, *[bad] * 3, soft=8, tett=.84)
def flo(k): # kommer nedenfra
    x = [(0, plask(k), .75), (0, whoosh(.45, 420, 1000, .35), .5)]
    if k == 0: x += [(.42 + .13 * j, bubble(430 + 30 * j, .6, .12), .6) for j in range(4)]
    if k == 1: x += [(.4, gisp(.12, 560, 640), .6), (.5, plask(0), .4), (.78, blub(1), .4)]
    if k == 2: x += [(.45, slide(.34, (0, 420), (.34, 980)), .3), (.8, pop(720, .06), .7)]
    return mix(*x)
lyd('flo', -23, *[flo] * 3, soft=8, tett=.84)
def gulv(k): # kjeks som gir etter, en liten tenkepause, og så ned
    kn = mix((0, grains(.11, 16, 700, 2500, .009, lambda u: 1.2 - u), .7), (0, I('treblokk', 58, .1, 75), .45))
    if k == 0: return mix((0, kn, 1), (.13, I('xylofon', 84, .08), .4), (.21, I('xylofon', 84, .08), .4), (.3, slide(.42, (0, 1250), (.42, 360)), .5), (.74, plask(1), .55))
    if k == 1: return mix((0, kn, 1), (.14, gisp(.4, 640, 330, 'o'), .75), (.56, plask(0), .6), (.95, bubble(520, 2.4, .06), .4))
    return mix((0, kn, 1), (.09, grains(.07, 8, 700, 2500, .008), .7), *[(.17 + j * .075, I('treblokk', 67 - 3 * j, .09, 100), .55 - .04 * j) for j in range(5)], (.58, plask(2), .6)) # trapp ned
lyd('gulv', -23, *[gulv] * 3, soft=6, tett=.84)

# ---------- etterpå: noen ganger kommer det en kommentar ----------
def dempet(m, d, a=1., b=.94, wah=6): x = bend(I('dempet', m, d + .15, 115, d), line(d, (0, a), (d * .5, a), (d, b))); t = np.arange(len(x)) / SR; m1 = .5 - .5 * np.cos(2 * np.pi * t / d); return (lp(x, 900) * (1 - m1) + x * m1) * bow(len(x) / SR, .015, .05)
TAIL = [
    lambda: mix((0, dempet(65, .2), .9), (.24, dempet(60, .36, 1, .88), 1)),                                                                            # wah-wah
    lambda: mix((0, lp(bend(D(58, .7, 110), .78), 2800), 1)),                                                                                                                  # vibraslap
    lambda: mix((0, voice(line(.15, (0, 480), (.15, 520)), [(0, 'o', 0), (.02, 'o', 1), (.15, 'o', 0)], .06), .9), (.19, voice(line(.3, (0, 520), (.3, 340)), [(0, 'e', 0), (.02, 'e', 1), (.2, 'i', .8), (.3, 'i', 0)], .06), 1)), # «å nei»
    lambda: mix((0, D(48, .14, 100), .7), (.11, D(45, .16, 105), .7), (.28, D(38, .2, 105), .5), (.28, lp(D(49, .45, 70), 4200), .45)),                             # ba-dam-tss
    lambda: mix((0, D(39, .14, 100), .9), (.34, D(39, .14, 85), .8), (.6, D(39, .14, 65), .6)),                                                          # én som klapper
    lambda: mix((0, bend(I('fagott', 55, .2, 105, .15), line(.17, (0, 1), (.17, .97))), .9), (.2, bend(I('fagott', 48, .4, 105, .3), line(.34, (0, 1), (.34, .93))), 1)),
    lambda: mix(*[(j * .045, I('harpe', m, .5), .5) for j, m in enumerate((72, 74, 77, 79, 81, 84, 86, 89))], (.36, I('celesta', 89, .4), .4)),           # en liten engel
    lambda: mix((0, bend(D(79, .3, 110), 1.7), .9), (.17, bend(D(78, .3, 110), 1.7), .9)),                                                                                     # gnikketromme
]
lyd('etter', -26, *[lambda k: TAIL[k]()] * 8, wet=.35)
def trist(k): # sjelden: hele trombonen
    x = [(j * .27, bend(I('trombone', m, .32, 105, .24), np.full(N(.26), 1.)), .8) for j, m in enumerate((62, 61, 60))]
    d = .75; return mix(*x, (.81, bend(I('trombone', 59, .95, 110, .8), line(d, (0, 1), (.2, 1), (d, .93)) * (1 + .03 * sine(np.full(N(d), 6.5)))) * bow(d, .01, .2), 1))
lyd('trist', -25, trist, wet=.35)
def milepael(k): # rundt tall: en hyllest ingen ønsket seg
    x = [(t, I('trompet', m, d, 110, d * .8), .5) for t, m, d in ((0, 67, .1), (.11, 67, .1), (.22, 67, .1), (.33, 72, .7))] + [(.33, I('trompet', 76, .7, 105, .55), .4), (.33, I('trompet', 67, .7, 105, .55), .35), (.33, D(49, .7, 50), .08), (.33, I('pauke', 52, .5, 75), .35)]
    return mix(*x, *[(j * .11, D(38, .1, 80), .22) for j in range(3)], (.92, raspberry(.34, 420, 260, .15, 5), .55))
lyd('milepael', -23, milepael, wet=.35)

# ---------- verden 3: nattmarkedet. Rolig og varmt: tre, koto, små bjeller og myke trommer ----------
def don(m=62, g=1.): return mix((0, I('taiko', m, .5, 70), .8), (0, I('marimba', m, .4, 75), .5), (0, thud(250, .12, .2), .3)) * g # stor tromme et stykke unna
def nam(k): # tygger, og sier «mm»
    x = [(t, mix((0, I('marimba', 67 + 2 * j, .1, 65), .4), (0, grains(.06, 8, 700, 2000, .008), .5)), .8 - .15 * j) for j, t in enumerate((0, .11))]
    f = [330, 520, 400][k]; return mix(*x, (.24, voice(line(.2, (0, f), (.08, f * 1.25), (.2, f * 1.05)), [(0, 'm', 0), (.04, 'm', 1), (.2, 'm', 0)], .03), .8))
for k, n in enumerate(('stor', 'liten', 'te')): lyd('nam_' + n, -25, lambda _, k=k: nam(k), soft=6)
def stor(k): # blåses opp, og setter seg tungt
    return mix((0, whoosh(.34, 350, 800, .7), .25), (0, bend(I('okarina', 60, .8, 80), line(.36, (0, 1.25), (.36, .8))) * bow(.36, .04, .06), .6), *[(j * .075, bubble(330 - 25 * j, 1.5, .11), .5) for j in range(4)], (.36, boing(.3, 340, .85, .14, 12, 9), .5), (.36, I('marimba', 64, .3, 80), .6))
lyd('stor', -24, stor, soft=8)
lyd('liten', -25, lambda k: mix(*[(j * .045, I('celesta', m, .2), .6) for j, m in enumerate((74, 78, 81, 86))], (0, bend(I('okarina', 74, .6, 70), line(.2, (0, .8), (.2, 1.5))) * bow(.2, .02, .05), .35), (.2, pop(820, .05), .6)), soft=5)
lyd('vanlig', -26, lambda k: mix((0, pop(560, .07), .7), (.05, I('marimba', 72, .3), .6), (.13, I('marimba', 67, .3), .6)), soft=5)
lyd('knekk', -25, lambda k: mix((0, grains(.14, 14, 600, 2100, .01, lambda u: 1.2 - u), .7), (0, I('treblokk', 62, .1, 75), .5), (.07, I('treblokk', 57, .12, 70), .5), (.1, thud(270, .12, .3), .5), (.22, bubble(380, .6, .12), .4)), soft=5)
lyd('lykta', -24, lambda k: mix((0, whoosh(.3, 450, 1000, .3), .3), *[(.03 + j * .085, I('kalimba', m, .6), .7) for j, m in enumerate((74, 79, 83))], *[(.03 + j * .085, I('harpe', m, .7), .3) for j, m in enumerate((74, 79, 83))]), wet=.4, soft=5)
lyd('bytte', -25.5, lambda k: mix((0, I('celesta', 79, .3), .7), (.1, I('celesta', 86, .35), .7), (.2, I('celesta', 81, .45), .7), (0, bubble(440, 1.8, .09), .3)), wet=.35)
lyd('krok', -26, *[lambda k: mix((0, I('treblokk', 69 + 2 * k, .1, 75), .7), (0, tin(.12, 900, .025), .12), (.05, rubber(line(.24, (0, 420), (.12, 520 + 40 * k), (.24, 440)), bow(.24, .04, .1), 900), .22))] * 2, soft=5) # hånda rundt kroken, og tauet som gir seg
lyd('ombord', -25.5, *[lambda k: mix((0, I('treblokk', 60 + 3 * k, .1, 75), .6), (.02, bubble(400 + 50 * k, 1.7, .08), .6), (.07, I('marimba', 72 + 2 * k, .25), .6))] * 2, soft=5)
lyd('avgang', -23.5, lambda k: mix((0, I('okarina', 67, .16, 85), .6), (0, I('okarina', 71, .16, 85), .4), (.2, I('okarina', 67, .4, 85, .3), .6), (.2, I('okarina', 74, .4, 85, .3), .45), (0, I('bjelle', 84, .3, 60), .12), (.2, don(), .5)), wet=.4, soft=8) # tu-tuut
lyd('bytt', -23.5, lambda k: mix(*[(j * .07, I('marimba', m, .3, 90), .8) for j, m in enumerate((79, 74, 81, 76))], (.28, I('marimba', 83, .4, 90), .8), (.28, I('glock', 83, .5), .3), (0, D(82, .1, 60), .15), (.14, D(82, .1, 60), .15)), wet=.3) # nå har du fått en annen jobb
lyd('ball_hopp', -25, *[lambda k: mix((0, boing(.36, 310 + 30 * k, 1.5, .14, 9, 12), .8), (0, bubble(300 + 20 * k, 2, .14), .6))] * 2, soft=8)
lyd('ball_dunk', -26, *[lambda k: mix((0, thud(290 + 20 * k, .12, .3), .7), (0, I('marimba', 64 + 3 * k, .25, 80), .6), (.03, squish(.1, 600, 400, 6), .25))] * 2, soft=7)
lyd('ball_bom', -25, *[lambda k: mix((0, don(63 + 2 * k), .8), (.01, squish(.16, 700, 400, 8), .3), (.07, bubble(320, 1.6, .1), .3))] * 2, soft=8)
lyd('ball_velt', -23.5, lambda k: mix((0, slide(.5, (0, 780), (.12, 860), (.5, 340)), .45), *[(.12 + j * .1, I('marimba', 79 - 3 * j, .2, 80 - 5 * j), .6) for j in range(5)], (.62, squish(.18, 700, 400, 9), .4), (.62, thud(270, .13, .2), .4), (.76, pop(480, .07), .4)), soft=7)
lyd('ball_plask', -24.5, lambda k: mix((0, plask(1), .8), (.2, bubble(360, 1.7, .1), .5)), soft=9)
lyd('ball_framme', -22.5, lambda k: mix(*[(j * .09, I('koto', m, .9, 90), .6) for j, m in enumerate((67, 71, 74, 79))], *[(j * .09, I('kalimba', m, .5), .3) for j, m in enumerate((67, 71, 74, 79))], (.36, I('glock', 83, .6), .25), (.36, don(), .5)), wet=.4)
lyd('telle', -25.5, lambda k: mix((0, I('treblokk', 69, .12, 80), .8), (0, I('marimba', 74, .2, 75), .4)), wet=.35) # audio.js legger tonen høyere for hver
lyd('naa', -22.5, lambda k: mix((0, I('glock', 86, .6), .35), (0, I('marimba', 86, .4, 95), .7), (0, I('koto', 74, .8, 95), .5), (0, voice(line(.2, (0, 560), (.06, 760), (.2, 640)), [(0, 'a', 0), (.03, 'a', 1), (.11, 'i', .9), (.2, 'i', 0)], .08), .6)), wet=.35, soft=3) # «hai!»
lyd('trommeslag', -21.5, *[lambda k: mix((0, don(60 + 2 * k), 1), (.005, D(82, .2, 60), .12), *[(.03 + j * .05, I('koto', m, .9, 85), .4) for j, m in enumerate((67, 74, 79))])] * 2, wet=.45, soft=6)
lyd('glipp', -25, lambda k: mix((0, I('marimba', 69, .25, 80), .8), (.15, I('marimba', 65, .35, 75), .8), (.3, bubble(400, .55, .16), .6)), soft=5) # ikke helt i takt. En gang til!
def nedtelling(k): # rolig virvel som vokser, og en gnist som løper opp
    x = [(j * .095 - j * j * .0014, I('taiko', 64, .25, 42 + 3 * j), .22 + .035 * j) for j in range(13)]
    return mix(*x, *[(.35 + j * .07, I('koto', m, .8, 60 + 4 * j), .2 + .03 * j) for j, m in enumerate((62, 64, 67, 69, 71, 74, 76, 79, 81))], (1.02, I('glock', 86, .7), .25))
lyd('nedtelling', -22.5, nedtelling, wet=.45, soft=6)
lyd('rakett', -26, *[lambda k: mix((0, slide(.5, (0, 420 + 40 * k), (.5, 1150 + 90 * k)), .5), (0, air(.5, line(.5, (0, 700), (.5, 1700)), 2) * bow(.5, .06, .16), .18))] * 3, wet=.4, soft=8)
def stjerner(k): # et mykt puff langt oppe, og så glitrer det nedover. Toner som passer sammen uansett hvor mange som smeller
    p = [(91, 86, 83, 79, 86, 81, 76, 79), (88, 91, 86, 83, 79, 83, 74, 79), (86, 83, 91, 79, 81, 76, 79, 74)][k]
    return mix((0, thud(260, .16, .2), .35), (.004, lp(noise(.4), 1000) * perc(.4, .1, .02), .45), *[(.05 + j * .06 + rnd(0, .03), I('glock' if j % 2 else 'celesta', m, .7 - j * .04, 85 - 5 * j), .5 - .045 * j) for j, m in enumerate(p)], (.1, grains(.45, 12, 1600, 3200, .006, lambda u: 1 - u), .12))
lyd('stjerner', -23, *[stjerner] * 3, wet=.5, soft=7)
