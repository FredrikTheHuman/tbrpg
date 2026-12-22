# Oppskriftene: én funksjon per lyd, og utgaver etter tur. Hver gir bølgeformen, og lag.py mastrer og pakker.
# Dødsfallene følger tegnefilmen i js/render2.js: smellet på null, og resten når det skjer på skjermen.
from verktoy import *

GM = dict(glock=9, spilledaase=10, marimba=12, xylofon=13, pizz=45, harpe=46, pauke=47, trompet=56, trombone=57, dempet=59, fagott=70, klarinett=71, flaske=76, okarina=79, shamisen=106, koto=107, kalimba=108, bjelle=112, treblokk=115, taiko=116, tom=117, trekkspill=21, celesta=8, roerklokke=14)
def I(name, key, d=.4, vel=100, hold=None): return note(GM[name], key, hold or d, vel, d)
def D(key, d=.3, vel=110): return note('d', key, .1, vel, d) # trommesettet
def up(x, a, b, d=None): d = d or len(x) / SR; return bend(x, line(d, (0, a), (d * .6, b), (d, b)))
def semi(n): return 2 ** (n / 12)
S = {} # navn -> (styrke, [utgaver], rom)
def lyd(name, target, *takes, wet=.3, warm=1.3): S[name] = (target, takes, wet, warm)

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
    if level == 0: return mix((0, thud(300 + 30 * k, .09, .6), 1), (0, D(60 + k, .12, 60), .5), (.004, lp(noise(.06), 1600) * perc(.06, .016, .003), .9))
    if level == 1: return mix((0, thud(235 + 25 * k, .16, .8), 1), (0, D(61 + 2 * k, .2, 90), .8), (.012, lp(noise(.12), 1300) * perc(.12, .035, .006), 1.1), (.07 + .01 * k, pop(420 + 60 * k, .045), .22))
    return mix((0, I('taiko', 57 + 3 * k, .3, 110), 1), (0, splat(.16, 1300, 1), .7), (.012, lp(noise(.22), 1200) * perc(.22, .06, .008), 1), (.06, boing(.28, 330 + 40 * k, .8, .22, 15, 12), .5)) # ordentlig mageplask, og så disser det
lyd('land_a', -29, *[lambda k: lande(0, k)] * 3, wet=.15); lyd('land_b', -25, *[lambda k: lande(1, k)] * 2, wet=.25); lyd('land_c', -21, *[lambda k: lande(2, k)] * 2)
def hode(k): # noen tråkket på hodet ditt: som en badeleke
    d = [.16, .19, .22][k]; f = line(d, (0, 620), (d * .3, [900, 980, 840][k]), (d * .7, [860, 700, 960][k]), (d, 560)); g = bow(d, .01, .05)
    return mix((0, rubber(f, g, 1900) * (.8 + .2 * sine(np.full(len(f), 47.))), 1), (0, air(d, f * 2, 3) * g, .3), (0, thud(280, .08), .5), *([(d + .035, rubber(line(.06, (0, 520), (.06, 720)), bow(.06, .01, .03), 1700), .4)] if k == 1 else []))
lyd('hode', -25, *[hode] * 3, wet=.18)

# ---------- verden 1 ----------
lyd('knapp', -21, *[lambda k: mix((0, I('treblokk', 60 - 3 * k, .16, 115), .9), (0, thud(240 - 15 * k, .12, .8), .9), (0, click(1700, .012), .4), (.075, click(2300, .01), .3), (.08, I('treblokk', 72 - k, .08, 70), .25), (.085, I('marimba', 72, .34), .62), (.085, I('marimba', 79, .34), .5))] * 2)
def nokkel(k): return mix(*[(j * .05, I('koto', m, .75 - j * .04, 90 + 4 * j), .62 + .06 * j) for j, m in enumerate((69, 74, 75, 79, 81, 86))], (.25, I('glock', 74, .55), .3), *[(.02 + .05 * j, tin(.1, rnd(1500, 2100), .02), .12) for j in range(4)])
lyd('nokkel', -20, nokkel, wet=.4)
def dor(k):
    t = np.arange(N(.24)) / SR; rail = air(.24, line(.24, (0, 700), (.24, 1250)), 1.5) * bow(.24, .02, .03) * (.55 + .45 * np.abs(sine(np.full(len(t), 19.))))
    return mix((0, rail, .6), (.225, I('treblokk', 57, .2, 120), .9), (.225, thud(230, .14), .7), *[(.3 + j * .055, I('koto', m, .7), .5) for j, m in enumerate((67, 72, 76, 79))], (.465, I('glock', 84, .5), .3), (.465, I('marimba', 72, .4), .4)) # skyvedør, og så varmen innenfra
lyd('dor', -20, dor, wet=.4)
lyd('inn', -22, lambda k: mix((0, bubble(380, 2.4, .1), .8), (.055, I('marimba', 72, .32), 1), (.055, I('glock', 84, .3), .28), (.05, click(1500), .25)))
def dytt(k): # tung kake over gulvet: rykker litt
    d = .3; t = T(d); r = np.maximum(0, sine(np.full(len(t), 13. + 2 * k)) + .3) * np.interp(t, np.linspace(0, d, 9), [rnd(.5, 1) for _ in range(9)])
    return mix((0, air(d, rnd(480, 620), 1.1) * r * bow(d, .05, .09), 1), (0, sine(line(d, (0, 210), (d, 190 + 14 * k))) * r * bow(d, .05, .09), .4), (.1, grains(.12, 5, 600, 1600, .01), .2))
lyd('dytt', -30, *[dytt] * 4, wet=.15)
lyd('dunk', -22, lambda k: mix((0, I('taiko', 55, .4, 115), 1), (0, thud(180, .24, 1), .8), (.01, lp(noise(.3), 1300) * perc(.3, .08, .01), 1), (.13, thud(210, .12), .35), (.21, thud(230, .1), .16)))
def heis(k): # sveiv og tau: tikker raskere, og stiger
    x, t, dt = [], 0, .1
    for j in range(8): x.append((t, I('treblokk', 62 + j, .07, 80), .5)); x.append((t, tin(.05, 900 + 40 * j, .012), .22)); t += dt; dt *= .87
    return mix(*x, (0, up(I('okarina', 62, .8), .8, 1.3, .6) * bow(.6, .08, .15), .38))
lyd('heis', -25, heis); lyd('pling', -23, lambda k: mix((0, I('glock', 79, .5), .5), (0, I('marimba', 79, .3), .6), (0, click(1400), .25), (.1, I('glock', 84, .6), .5), (.1, I('marimba', 84, .3), .5)))
def flaate(k): # knirk i tau og treverk, og et lite skvulp
    d = .34; f = line(d, (0, 250), (d * .5, 340), (d, 290)); ph = np.cumsum(line(d, (0, 34), (d, 58))) / SR; cr = rubber(f * 2, 1, 1000) * np.exp(-7 * (ph % 1)) * bow(d, .006, .08)
    return mix((0, cr, .6), (.12, whoosh(.45, 450, 1000, .35), .7), (.3, bubble(420, 1.7, .08), .4), (.42, bubble(560, 1.6, .07), .3), (0, I('treblokk', 50, .12, 80), .45))
lyd('flaate', -25, flaate)
def plask(k): # tykk sjokolade: et «plosj» med krone, og dråper som faller tilbake
    f = [1000, 850, 1150][k]; d = .42
    return mix((0, thud(230 - 15 * k, .2, .8), .9), (0, bubble(340 + 30 * k, 1.5, .13), .8), (0, air(.3, line(.3, (0, f), (.12, f * .55), (.3, f * .45)), 1) * perc(.3, .075, .002), 1), (.05, air(d - .05, line(d - .05, (0, 1700), (d - .05, 750)), 1.2) * perc(d - .05, .09, .03), .5), *[(rnd(.12, .4), bubble(rnd(420, 900), 1.9, rnd(.03, .06)), rnd(.15, .32)) for _ in range(6)])
lyd('plask', -20, *[plask] * 3)
def blub(k): # ettertanken: noe bobler opp der du var
    p = [((0, 260), (.13, 320), (.24, 290), (.55, 520)), ((0, 340), (.1, 270), (.4, 300), (.5, 430)), ((0, 240), (.2, 280), (.3, 350), (.38, 420), (.72, 620))][k]
    return mix(*[(t, bubble(f * 1.4, 1.9 if j < len(p) - 1 else 2.6, .11 if j < len(p) - 1 else .06), .9 if j < len(p) - 1 else .7) for j, (t, f) in enumerate(p)])
lyd('blub', -25, *[blub] * 3)
def seier(k):
    don = lambda v, m=52: mix((0, I('taiko', m, .6, v), 1), (0, thud(190, .2, .5), .45)); ka = lambda v: mix((0, D(37, .12, v), .5), (0, I('treblokk', 65, .12, v), .7))
    x = [(0, don(115), .9), (.28, don(105), .7), (.42, ka(100), .5), (.52, ka(110), .5), (.62, don(110), .8), (.8, ka(90), .4), (.87, ka(95), .45), (.94, don(110), .7), (1.03, don(115, 55), .7), (1.12, don(127, 48), 1.15)]
    for m, t, d in ((72, 0, .3), (72, .14, .2), (72, .28, .25), (76, .42, .3), (79, .62, .3), (81, .8, .22), (79, .94, .25), (84, 1.12, 1.5)): x += [(t, I('shamisen', m - 12, d + .1, 110), .5), (t, I('glock', m, d + .3), .42), (t, I('xylofon', m, d + .1), .45)]
    for j, m in enumerate((60, 64, 67, 72, 76, 79, 84, 88)): x.append((1.12 + j * .034, I('koto', m, 1.5 - j * .03, 100), .5))
    x += [(1.12, D(49, 1.5, 80), .28), (1.12, I('trompet', 72, .6, 90, .5), .25), (1.12, I('trompet', 76, .6, 90, .5), .22), (1.12, I('trompet', 79, .6, 90, .5), .22), (1.72, ka(100), .35), (1.86, ka(100), .35), (2., don(120), .7), (2., D(54, .3, 100), .25)]
    return mix(*x, d=2.6)
lyd('seier', -16, seier, wet=.4, warm=1.6)
def pris(k): # trommevirvel, og en fanfare som ikke er helt sikker på at dette er bra
    x = [(j * .042, I('pauke', 48, .18, 60 + 5 * j), .25 + .05 * j) for j in range(11)] + [(j * .042, D(38, .08, 40 + 6 * j), .1 + .02 * j) for j in range(11)]
    x += [(.5, I('dempet', m, .16, 110, .1), .5) for m in (67, 71, 74)]
    for m in (67, 71, 74, 79): w = I('dempet', m, .95, 110, .8); x.append((.68, bend(w, 1 - .03 * np.clip((T(.9) - .3) / .5, 0, 1) + .012 * sine(np.full(N(.9), 5.5)) * np.clip(T(.9) / .3, 0, 1)), .42))
    return mix(*x, (.68, I('pauke', 43, .7, 115), .8), (.68, D(49, .8, 70), .2), (1.42, pop(520, .06), .7), (1.52, I('bjelle', 84, .4), .35))
lyd('pris', -18, pris, wet=.35)
lyd('med', -22, lambda k: mix((0, pop(480, .06), .8), (.03, I('marimba', 72, .3), .8), (.12, I('marimba', 79, .4), .8), (.12, I('glock', 91, .3), .2)))
lyd('ut', -24, lambda k: mix((0, I('marimba', 76, .3), .8), (.11, I('marimba', 69, .3), .8), (.2, bubble(420, .55, .13), .6)))
lyd('trykk', -26, *[lambda k: mix((0, I('treblokk', 72 + 2 * k, .08, 90), .8), (0, click(1600, .01), .3), (.004, bubble(560 + 40 * k, 1.3, .045), .6))] * 2, wet=.12)
lyd('tell', -24, lambda k: mix((0, I('treblokk', 70, .14, 100), .7), (0, I('marimba', 72, .2), .8), (0, click(1900, .01), .25), (.012, tin(.07, 1300, .015), .12)), wet=.2)
lyd('tell_ferdig', -21, lambda k: mix((0, I('taiko', 55, .4, 110), .9), (0, thud(210, .16), .5), (.0, I('marimba', 72, .4), .6), (0, I('marimba', 84, .4), .5), (.0, tin(.35, 1050, .08), .25)))

# ---------- verden 2: feller ----------
lyd('varsel', -25, *[lambda k: mix((0, I('treblokk', 77 + 2 * k, .09, 105), .9), (0, D(75, .08, 90), .5), (.085, I('treblokk', 77 + 2 * k, .1, 120), 1), (.085, D(75, .08, 110), .6))] * 2, wet=.3) # to treklosser, som i japansk teater
lyd('klikk', -26, *[lambda k: mix((0, whoosh(.07, 1200, 2800, .8) * .8, .7), (.03, tin(.16, 1150 + 170 * k, .035), .8), (.03, click(2400), .5))] * 2, wet=.2)
lyd('smell', -21, *[lambda k: mix((0, thud(200 - 20 * k, .24, 1), 1), (0, I('taiko', 55 - 2 * k, .35, 120), .9), (0, I('treblokk', 48 + 4 * k, .12, 120), .6), *[(.05 + .045 * j + rnd(0, .02), tin(.09, rnd(1100, 1900), .02), .2 - .04 * j) for j in range(4)])] * 2) # og skjeene skrangler
lyd('sprett', -21, *[lambda k: mix((0, boing(.5, 270 + 40 * k, 1.9, .24), 1), (0, thud(260, .08), .5), (.0, up(I('pizz', 55 + 4 * k, .4), .8, 1.5, .3), .5))] * 2, wet=.22)
def doraflykt(k): # små tresko som stikker av, og fnis
    x, t = [], 0
    for j in range(11): x.append((t, I('treblokk', 65 + 5 * (j % 2) + k, .07, 100 - 4 * j), .7 - .03 * j)); t += .062 - .0022 * j
    for j in range(4): f = (640 + 70 * k) * (1 - .05 * j); x.append((.14 + j * .115, voice(line(.075, (0, f), (.03, f * 1.18), (.075, f * .95)), [(0, 'i', 0), (.012, 'i', 1), (.05, 'e' if k else 'i', .8), (.075, 'i', 0)], .12), .62))
    return mix(*x)
lyd('doraflykt', -22, *[doraflykt] * 2)
lyd('lykt', -21, lambda k: mix((0, grains(.05, 9, 1500, 3500, .005), .3), (.03, whoosh(.3, 500, 1300, .25), .5), *[(.08 + j * .075, I('kalimba', m, .7), .7) for j, m in enumerate((72, 76, 79, 84))], *[(.08 + j * .075, I('harpe', m, .8), .35) for j, m in enumerate((72, 76, 79, 84))], (.31, I('glock', 84, .6), .25)), wet=.4)
def nyring(k): # en and ingen ba om
    return mix(*[(j * .05, I('harpe', m, .3), .3) for j, m in enumerate((72, 76, 79))], (.02, pop(420, .07), .5), (.17, quack(1.05 + .1 * k), 1), (.36, quack(1.25 + .1 * k, .13 + .05 * (1 - k)), 1), *([(.54, quack(1.5, .08), .7)] if k else []))
lyd('nyring', -21, *[nyring] * 2)
def ringsprakk(k): # pang, luft ut, og et fornærmet kvakk
    pang = mix((0, bp(noise(.05), 500, 4500) * perc(.05, .011, .0004), 2.6), (0, thud(300, .1, 1), .8))
    return mix((0, pang, 1), (.05, raspberry(.42, 520 + 60 * k, 260, .2, 6 + 2 * k), .6), (.5 - .04 * k, quack(.95 + .4 * k, .2 - .06 * k), .85))
lyd('ringsprakk', -19, *[ringsprakk] * 2)

# ---------- verden 2: å dø ----------
def stikk(): return mix((0, tin(.12, 1500, .025), .7), (0, click(2300), .7), (.006, pop(620, .05), .9))
def pigg(k):
    if k == 0: return mix((0, stikk(), 1), (.045, raspberry(.8, 560, 210, .22, 9), .8), (.9, bubble(330, .6, .06), .5))             # ballongen
    if k == 1: return mix((0, stikk(), 1), (.03, twang(.6, 320), 1), (.36, I('celesta', 91, .3), .12))     # sitter fast og dirrer
    if k == 2: return mix((0, stikk(), 1), (.03, voice(line(.24, (0, 420), (.07, 760), (.24, 560)), [(0, 'a', 0), (.02, 'a', 1), (.13, 'a', 1), (.2, 'i', .8), (.24, 'i', 0)], .1), .9), (.26, slide(.46, (0, 900), (.12, 1080), (.46, 330)), .5), (.74, thud(240, .12), .9), (.75, squish(.07), .3)) # opp, og ned igjen
    return mix((0, stikk(), 1), *[(.09 + j * .075, up(I('pizz', 79 - 3 * j, .1), 1.1, .92, .09), .6 - .04 * j) for j in range(5)], (.52, bubble(480, 2.2, .09), .7))
lyd('pigg', -19, *[pigg] * 4)
def bonk(k): # treklubbe i noe mykt
    return mix((0, I('treblokk', 52 + 3 * k, .2, 127), 1), (0, I('taiko', 54, .3, 120), .8), (0, thud(210, .2, 1), .9), (.005, splat(.2, 1200, 2), .75))
def hammer(k):
    if k == 0: # trekkspill
        c = lambda ms, d, a, b: unit(sum(bend(I('trekkspill', m, d + .1, 110), line(d, (0, a), (d, b))) for m in ms)) * bow(d, .03, .05)
        return mix((0, bonk(0), 1), (.4, c((67, 71, 74), .17, .92, 1.06), .55), (.6, c((65, 68, 72), .22, 1.05, .8), .5))
    if k == 1: # flat som en tallerken som ruller seg til ro
        x, t, dt = [], .3, .15
        while dt > .021: x.append((t, modes(.12, [920, 1390, 2210, 3050], .03), .5 * (dt / .15) ** .25)); t += dt; dt *= .84
        return mix((0, bonk(1), 1), *x)
    if k == 2: # løsner som et ark
        f = line(.62, (0, 640), (.1, 760), (.21, 560), (.32, 690), (.43, 480), (.62, 400)); return mix((0, bonk(2), 1), (.38, whistle(f, .8), .45), (.36, whoosh(.2, 600, 1500), .35), (.56, whoosh(.2, 500, 1200), .3), (1.0, lp(noise(.05), 1500) * perc(.05, .015, .004), .8))
    x = [(0, bonk(1), 1)] # små fugler rundt hodet
    for j in range(5): f = [1500, 1750, 1420, 1690, 1560][j]; x.append((.36 + .13 * j, slide(.075, (0, f), (.035, f * 1.28), (.075, f * 1.02)), .36 - .03 * j))
    return mix(*x)
lyd('hammer', -18, *[hammer] * 4)
def klem(k):
    if k == 0: return mix((0, thud(210, .2, 1), 1), (0, splat(.16, 1100, 2), .7), (.03, rubber(line(.32, (0, 330), (.26, 880), (.32, 940)), bow(.32, .03, .02), 1500), .55), (.36, pop(420, .08), 1.2), (.4, boing(.34, 300, 1.7), .5)) # presses, og plopper ut
    if k == 1: return mix((0, thud(200, .2, 1), 1), (0, splat(.16, 900, 2), .7), (.02, raspberry(.4, 330, 230, .1, 5), .8), (.5, voice(line(.16, (0, 520), (.16, 360)), [(0, 'u', 0), (.02, 'u', 1), (.16, 'm', 0)], .15), .7)) # all lufta ut
    return mix((0, thud(205, .2, 1), 1), (0, I('treblokk', 50, .16, 120), .6), (0, grains(.1, 12, 600, 2600, .009), .7), *[(.2 + j * .1, rubber(line(.075, (0, 560 + 90 * j), (.04, 900 + 100 * j), (.075, 640 + 90 * j)), bow(.075, .01, .03), 1900), .55) for j in range(3)], (.56, pop(640, .06), .8))
lyd('klem', -18, *[klem] * 3)
def riskule(k): # sitter fast i risen og ruller videre
    x = [(0, thud(195, .24, 1), 1), (0, squish(.2, 900, 450, 22), .9), (0, splat(.2, 1000, 3), .6)]
    if k == 0: x += [(.22 + .17 * j, voice(line(.1, (0, 470 - 25 * j), (.1, 400 - 25 * j)), [(0, 'm', 0), (.02, 'm', 1), (.05, 'a', .8), (.1, 'm', 0)], .05), .75 - .12 * j) for j in range(4)]     # «mmf» for hver runde
    if k == 1: x += [(.17 + .125 * j - .006 * j * j, I('marimba', 74 - 2 * j, .16), .6 - .06 * j) for j in range(6)]
    if k == 2: x += [(.2, twang(.3, 230), .4), (.42, pop(300, .1), 1), (.5, voice(line(.2, (0, 700), (.2, 420)), [(0, 'i', 0), (.02, 'i', 1), (.1, 'a', .9), (.2, 'o', 0)], .1), .6)] # klistret seg fast, og løsnet
    return mix(*x)
lyd('riskule', -18, *[riskule] * 3)
def pinner(k):
    klakk = mix((0, D(75, .08, 120), .8), (0, I('treblokk', 79, .1, 120), .9)); nam = lambda p=1.: voice(line(.12, (0, 330 * p), (.12, 290 * p)), [(0, 'm', 0), (.02, 'm', .8), (.05, 'a', 1), (.09, 'm', .6), (.12, 'm', 0)], .05)
    x = [(0, klakk, .9), (.075, bend(klakk, 1.12), 1), (.085, squish(.05, 700, 1300, 5), .5), (.13, slide(.4, (0, 420), (.15, 640), (.4, 1500)), .5)]
    if k == 0: x += [(.6, nam(), .9), (.75, nam(1.08), .9)]
    if k == 1: x += [(.58, bubble(420, .5, .13), 1), (.61, thud(230, .1), .4), (.82, voice(line(.26, (0, 300), (.1, 420), (.26, 330)), [(0, 'm', 0), (.04, 'm', 1), (.26, 'm', 0)], .03), .7)] # svelg, og «mm»
    if k == 2: x += [(.57, grains(.07, 14, 800, 3000, .007), .8), (.7, grains(.07, 12, 700, 2600, .007), .7), (.83, grains(.06, 10, 600, 2200, .007), .6), (.96, bubble(380, .55, .1), .6)]
    return mix(*x)
lyd('pinner', -19, *[pinner] * 3)
def istapp(k): # is, tenner som klaprer, og så knuser det på et halvt sekund
    kl = lambda m: mix((0, I('treblokk', m, .05, 90), .8), (0, click(2000, .008), .4))
    x = [(0, thud(260, .12, 1), .7), (0, shatter(.14, 3, 1500), .8), (.04, grains(.12, 14, 1500, 3800, .005), .35), (.5, shatter(.34, 9, 1450 + 120 * k), .9)]
    if k < 2: x += [(.16 + .043 * j, kl(74 + (j % 2) * 3), .5) for j in range(7)]
    if k == 1: x += [(.72, I('celesta', 88, .3), .3), (.8, I('celesta', 83, .4), .3)]
    if k == 2: d = .32; f = line(d, (0, 420), (d, 520)); x += [(.14, voice(f, [(0, 'u', 0), (.03, 'u', 1), (d - .03, 'y', 1), (d, 'y', 0)], .1) * (.5 + .5 * sine(np.full(len(f), 21.))), .8)] # «brrr»
    return mix(*x)
lyd('istapp', -19, *[istapp] * 3)
def ert(k): # én ert. Mer skulle det ikke til
    tok = mix((0, I('treblokk', 69 + 2 * k, .12, 127), 1), (0, pop(700, .05), .8), (0, click(2000), .5))
    if k == 0: return mix((0, tok, 1), (.07, slide(.72, (0, 1450), (.12, 1600), (.72, 300)), .5), (.82, thud(260, .1), .55), (.83, lp(noise(.1), 1500) * perc(.1, .03, .004), .6))
    if k == 1: return mix((0, tok, 1), *[(t, boing(.17, f, .7, .15, 18, 14), .75 - j * .1) for j, (t, f) in enumerate(((.05, 620), (.24, 520), (.4, 430), (.53, 350)))])
    s = rubber(line(.5, (0, 980), (.2, 720), (.27, 830), (.5, 520)), bow(.5, .03, .08), 1700) * (.65 + .35 * np.abs(sine(line(.5, (0, 16), (.5, 9)))))
    return mix((0, tok, 1), (.04, whoosh(.14, 700, 1700, .8), .5), (.175, splat(.16, 1300, 1), .9), (.175, thud(280, .12, 1), .7), (.34, s, .38)) # rett i ruta, og sakte ned
lyd('ert', -19, *[ert] * 3)
def rap(d, a, b, p='o'): f = line(d, (0, a), (d * .3, a * 1.12), (d, b)); return drive(voice(f, [(0, 'm', 0), (.02, p, 1), (d * .6, 'a', .9), (d, 'o', 0)], .12, 1.5, .8) * (.7 + .3 * np.sign(sine(f / 2 + 7))), 1.8)
def spist(k): # tygge, svelge, rape
    ch = lambda p: mix((0, I('treblokk', 48 + p, .12, 127), .8), (0, thud(230, .12, 1), .8), (0, grains(.07, 12, 700, 2800, .008), .7))
    x = [(0, ch(0), 1), (.13, ch(3), .85)]
    if k == 0: x += [(.26, ch(1), .7), (.4, bubble(430, .45, .12), .9), (.57, rap(.42, 135, 96), .85)]
    if k == 1: x += [(.3, bubble(400, .5, .12), .9), (.57, voice(line(.36, (0, 260), (.14, 370), (.36, 250)), [(0, 'm', 0), (.04, 'm', 1), (.3, 'm', .8), (.36, 'm', 0)], .03), .9)] # «mmm»
    if k == 2: x += [(.3, bubble(430, .45, .12), .9), (.55, rap(.13, 175, 140, 'e'), .8), (.76, I('roerklokke', 76, .4), .34), (.76, I('glock', 76, .35), .3), (.95, I('roerklokke', 72, .5), .34), (.95, I('glock', 72, .4), .3)] # lite rap, og så ringer det på
    if k == 3: x += [(.25, ch(4), .7), (.36, ch(1), .6), (.47, ch(5), .5), (.6, bubble(420, .45, .13), 1), (.82, pop(560, .07), .9)] # spytter ut lua
    return mix(*x)
lyd('spist', -18, *[spist] * 4)

def gisp(d, a, b, v='a'): return voice(line(d, (0, a), (d * .3, a * 1.2), (d, b)), [(0, 'i', 0), (.015, v, 1), (d * .7, v, .8), (d, 'u', 0)], .12)
def bad(k): # sjokoladen i kjøkkenet er dypere
    if k == 0: return mix((0, plask(0), 1), (.36, blub(1), .5), (.98, bubble(560, 2.6, .06), .45))
    if k == 1: return mix((0, gisp(.1, 620, 760), .7), (.09, plask(1), 1), *[(.42 + .1 * j, bubble(520 - 40 * j, .62, .1), .6 - .05 * j) for j in range(5)]) # sluket
    return mix((0, plask(2), 1), (.42, voice(line(.42, (0, 330), (.42, 460)), [(0, 'u', 0), (.04, 'u', 1), (.38, 'o', .8), (.42, 'o', 0)], .03) * (.45 + .55 * np.abs(sine(np.full(N(.42), 9.)))), .6), *[(.44 + .11 * j, bubble(300 + 50 * j, 2, .09), .45) for j in range(4)]) # snakker videre under vann
lyd('bad', -19, *[bad] * 3)
def flo(k): # kommer nedenfra
    x = [(0, plask(k), .75), (0, whoosh(.5, 420, 1150, .28), 1)]
    if k == 0: x += [(.42 + .13 * j, bubble(430 + 30 * j, .6, .12), .6) for j in range(4)]
    if k == 1: x += [(.4, gisp(.12, 560, 640), .6), (.5, plask(0), .4), (.78, blub(1), .4)]
    if k == 2: x += [(.45, slide(.34, (0, 420), (.34, 980)), .3), (.8, pop(720, .06), .7)]
    return mix(*x)
lyd('flo', -19, *[flo] * 3)
def gulv(k): # kjeks som gir etter, en liten tenkepause, og så ned
    kn = mix((0, grains(.11, 26, 700, 3300, .009, lambda u: 1.2 - u), 1), (0, I('treblokk', 50, .12, 110), .5))
    if k == 0: return mix((0, kn, 1), (.13, I('xylofon', 84, .08), .4), (.21, I('xylofon', 84, .08), .4), (.3, slide(.42, (0, 1250), (.42, 360)), .5), (.74, plask(1), .55))
    if k == 1: return mix((0, kn, 1), (.14, gisp(.4, 640, 330, 'o'), .75), (.56, plask(0), .6), (.95, bubble(520, 2.4, .06), .4))
    return mix((0, kn, 1), (.09, grains(.07, 8, 700, 2500, .008), .7), *[(.17 + j * .075, I('treblokk', 67 - 3 * j, .09, 100), .55 - .04 * j) for j in range(5)], (.58, plask(2), .6)) # trapp ned
lyd('gulv', -19, *[gulv] * 3)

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
lyd('etter', -22, *[lambda k: TAIL[k]()] * 8, wet=.35)
def trist(k): # sjelden: hele trombonen
    x = [(j * .27, bend(I('trombone', m, .32, 105, .24), np.full(N(.26), 1.)), .8) for j, m in enumerate((62, 61, 60))]
    d = .75; return mix(*x, (.81, bend(I('trombone', 59, .95, 110, .8), line(d, (0, 1), (.2, 1), (d, .93)) * (1 + .03 * sine(np.full(N(d), 6.5)))) * bow(d, .01, .2), 1))
lyd('trist', -21, trist, wet=.35)
def milepael(k): # rundt tall: en hyllest ingen ønsket seg
    x = [(t, I('trompet', m, d, 110, d * .8), .5) for t, m, d in ((0, 67, .1), (.11, 67, .1), (.22, 67, .1), (.33, 72, .7))] + [(.33, I('trompet', 76, .7, 105, .55), .4), (.33, I('trompet', 67, .7, 105, .55), .35), (.33, D(49, .8, 80), .25), (.33, I('pauke', 48, .6, 115), .7)]
    return mix(*x, *[(j * .11, D(38, .1, 80), .22) for j in range(3)], (.92, raspberry(.34, 420, 260, .15, 5), .55))
lyd('milepael', -19, milepael, wet=.35)
