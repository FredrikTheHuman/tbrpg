# Verktøyene lag.py bygger lydene med: ekte instrumenter fra en lydbank, og små håndlagde lyder (bobler, klask, stemmer).
# Trengs bare for å lage lydene på nytt. Spillet bruker ferdige lyder.mp3.
import os, struct, subprocess, tempfile
import numpy as np
from scipy.signal import butter, sosfilt, stft, istft, fftconvolve

SR = 44100
BANK = os.environ.get('LYDBANK', '/usr/share/sounds/sf2/FluidR3_GM.sf2')
rng = np.random.default_rng(1)
def seed(n):
    global rng; rng = np.random.default_rng(n)
def rnd(a=0., b=1.): return float(rng.uniform(a, b))
def N(d): return max(1, int(d * SR))
def T(d): return np.arange(N(d)) / SR

# ---------- ekte instrumenter ----------
# Oppskriftene kjøres to ganger: først for å se hvilke toner som trengs, så med de ferdige opptakene.
want, have = {}, {}
GAP = 3.2
def note(prog, key, hold=.4, vel=100, dur=None):
    """prog: General MIDI fra 0, eller 'd' for trommesettet. Klippet slik at tonen starter på første punktum."""
    k = (prog, key, round(hold, 2), vel)
    if k not in have: want[k] = 1; return np.zeros(N(dur or hold + .3))
    x = have[k]
    return cut(x, dur) if dur else x.copy()
def render():
    keys = list(want); ev = []
    for i, (p, key, hold, vel) in enumerate(keys):
        t = i * GAP + .1; ch = 9 if p == 'd' else 0
        if p != 'd': ev.append((t - .05, bytes([0xC0, p])))
        ev += [(t, bytes([0x90 | ch, key, vel])), (t + hold, bytes([0x80 | ch, key, 0]))]
    ev.sort(key=lambda e: e[0]); body, last = b'', 0
    for t, m in ev:
        tick = round(t * 960); d = tick - last; last = tick; v = [d & 127]
        while d > 127: d >>= 7; v.insert(0, d & 127 | 128)
        body += bytes(v) + m
    body += b'\x83\x00\xff\x2f\x00'
    with tempfile.TemporaryDirectory() as tmp:
        with open(tmp + '/a.mid', 'wb') as f: f.write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(body)) + body)
        subprocess.run(['fluidsynth', '-niq', '-R', '0', '-C', '0', '-g', '0.7', '-r', str(SR), '-O', 'float', '-T', 'raw', '-F', tmp + '/a.raw', BANK, tmp + '/a.mid'], check=True, capture_output=True)
        x = np.fromfile(tmp + '/a.raw', dtype='<f4').reshape(-1, 2).mean(1)
    for i, k in enumerate(keys):
        a = x[N(i * GAP + .08):N((i + 1) * GAP)]; top = np.abs(a).max()
        if top < 1e-4: raise SystemExit(f'lydbanken har ingen lyd for {k}')
        have[k] = a[max(0, int(np.argmax(np.abs(a) > top * .04)) - 20):] / top

# ---------- former og blanding ----------
def cut(x, d, out=.03):
    x = x[:N(d)].copy(); n = min(len(x), N(out)); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)); return x
def perc(d, fall, a=.002): # rask start, naturlig fall
    t = T(d); return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / fall) * np.clip((d - t) / .012, 0, 1)
def bow(d, a=.02, r=.05): t = T(d); return np.sin(np.clip(t / a, 0, 1) * np.pi / 2) * np.sin(np.clip((d - t) / r, 0, 1) * np.pi / 2)
def line(d, *pts): # kurve gjennom (tid, verdi), jevn i toneskala
    t, v = zip(*pts); return np.exp(np.interp(T(d), t, np.log(v)))
TEMPO = 1.
def tempo(v): # under 1: det som kommer etter det første slaget, kommer litt tettere
    global TEMPO; TEMPO = v
def mix(*parts, d=None): # (tid, lyd, styrke)
    parts = [(t if t < .15 else .15 + (t - .15) * TEMPO, x, g) for t, x, g in parts]
    n = N(d) if d else max(N(t) + len(x) for t, x, _ in parts); out = np.zeros(n)
    for t, x, g in parts:
        i = N(t) if t else 0; x = x[:max(0, n - i)]; out[i:i + len(x)] += x * g
    return out
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def lp(x, f, o=2): return filt(x, 'lowpass', f, o)
def hp(x, f, o=2): return filt(x, 'highpass', f, o)
def bp(x, a, b, o=2): return filt(x, 'bandpass', [a, b], o)
def unit(x): return x / (np.abs(x).max() + 1e-9)
def bend(x, rate): # spill av med skiftende fart, som å dra i en plate. rate: tall eller kurve
    if np.isscalar(rate): return np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    p = np.cumsum(rate) - rate[0]; return np.where(p < len(x) - 1, np.interp(p, np.arange(len(x)), x), 0)
def drive(x, k): return np.tanh(x * k) / np.tanh(k)

# ---------- håndlagde lyder ----------
def sine(f, d=None): f = np.full(N(d), f) if np.isscalar(f) else f; return np.sin(2 * np.pi * np.cumsum(f) / SR)
def noise(d): return rng.standard_normal(N(d)) * .3
def air(d, f, q=2.): # støy gjennom et smalt filter som flytter seg etter kurven f
    f = np.full(N(d), f) if np.isscalar(f) else f; n = len(f)
    F, t, Z = stft(rng.standard_normal(n + 1024), SR, nperseg=512, noverlap=384); c = np.interp(t * SR, np.arange(n), f)
    Z *= 1 / (1 + (q * (F[:, None] / c - c / np.maximum(F[:, None], 1))) ** 2); return unit(istft(Z, SR, nperseg=512, noverlap=384)[1][:n])
def modes(d, fs, falls, amps=None, a=.002): # noe hardt som slås på: glass, metall, porselen, tre
    t = T(d); x = np.zeros(len(t))
    for i, f in enumerate(fs): x += (amps[i] if amps is not None else 1 / (1 + i * .5)) * np.sin(2 * np.pi * f * t + i) * np.exp(-t / (falls[i] if np.ndim(falls) else falls / (1 + i * .35)))
    return unit(x * np.minimum(1, t / a)) * np.clip((d - t) / .01, 0, 1)
def glass(d=.3, f=1500, fall=.07): return modes(d, [f, f * 1.51, f * 2.32, f * 2.92, f * 3.7], fall)
def tin(d=.25, f=700, fall=.05): return modes(d, [f, f * 1.34, f * 1.83, f * 2.41, f * 3.17, f * 4.3], fall)
def bubble(f=400, up=1.9, d=.07): # luftboble: tonen stiger når den når toppen
    t = T(d); x = sine(f * (1 + (up - 1) * (t / d) ** 1.4)); return (x + .22 * x * np.abs(x)) * perc(d, d / 2.6, .003)
def pop(f=500, d=.06): return mix((0, bubble(f, 1.7, d), 1), (0, bp(noise(.012), 900, 3200) * perc(.012, .004, .001), .45))
def click(f=2200, d=.014): return unit(bp(noise(d), f * .6, f * 1.4)) * perc(d, d / 4, .001) * .6
def grains(d, n, lo, hi, size=.008, shape=None): # knas: mange bittesmå brudd
    out = np.zeros(N(d) + N(.05))
    for _ in range(n):
        t = rnd() ** 1.3 * d; f = np.exp(rnd(np.log(lo), np.log(hi))); s = rnd(.4, 1.6) * size; g = rnd(.3, 1) * (shape(t / d) if shape else 1)
        x = bp(noise(s), f * .75, f * 1.35) * perc(s, s / 3, .0004); i = N(t); out[i:i + len(x)] += unit(x) * g
    return unit(out)
def thud(f=190, d=.22, slap=.5): # dunk som også høres på en liten høyttaler: overtonene ligger over 300 Hz
    t = T(d); x = sine(f * (1.15 + .5 * np.exp(-t / .025))); x = drive(x + .25 * x * np.abs(x) + .2 * x * x, 2.2) * perc(d, d / 5.5, .005)
    return mix((0, x, .8), (0, modes(d, [f * 2, f * 3, f * 4.5], .045, [1, .4, .15], .004), .5), (0, lp(noise(.05), 1400) * perc(.05, .014, .003), .8 * slap))
def splat(d=.26, f=1500, wet=5): # klask, og så småtteri som lander
    x = [(0, air(d, line(d, (0, f), (d * .3, f * .45), (d, f * .35)), 1.1) * perc(d, .04, .006), .55), (0, thud(240, .13, .3), .6)]
    for i in range(wet): x.append((rnd(.035, d), bubble(rnd(450, 1100), rnd(1.3, 2.2), rnd(.025, .05)), rnd(.12, .3)))
    return mix(*x)
def squish(d=.2, a=500, b=1500, n=26): # seigt og vått
    e = np.interp(T(d), np.linspace(0, d, 14), [rnd(.35, 1) for _ in range(14)])
    return mix((0, air(d, line(d, (0, a), (d, b)), 3) * e * bow(d, .01, .05), .8), (0, grains(d * .8, n, min(a, b), max(a, b) * 1.6, .006), .35))
VOW = dict(a=(850, 1350, 2700), o=(560, 980, 2600), u=(400, 860, 2500), i=(400, 2300, 3100), e=(560, 1950, 2800), y=(420, 1700, 2500), m=(330, 1100, 2300), k=(900, 1550, 2700))
def voice(f, vowels, breath=.05, wide=1., size=1.): # bitteliten stemme. vowels: [(tid, vokal, styrke)]
    n = len(f); t = np.arange(n) / SR; tv = [v[0] for v in vowels]
    f = f * (1 + .006 * np.sin(2 * np.pi * 6.3 * t) + .006 * np.interp(t, np.linspace(0, t[-1] + 1e-3, 24), rng.standard_normal(24)))
    F = [np.interp(t, tv, [VOW[v[1]][i] * size for v in vowels]) for i in range(3)]; g = np.interp(t, tv, [v[2] for v in vowels])
    def shape(q): return sum(w / (1 + ((q - c) / (b * wide)) ** 2) for w, c, b in zip((1, .62, .3), F, (90, 130, 200)))
    ph = 2 * np.pi * np.cumsum(f) / SR; x = np.zeros(n)
    for k in range(1, int(5500 / f.min()) + 1): q = k * f; x += np.sin(ph * k + k * k * .7) * shape(q) / k ** .55 * np.clip((5600 - q) / 800, 0, 1)
    return (unit(x) + breath * air(n / SR, F[1], 1.5)) * g
def rubber(f, g, nasal=1700): # gummi og ballong: skarpt inni, men rundet av
    ph = 2 * np.pi * np.cumsum(f) / SR; x = sum(np.sin(ph * k) / k ** .8 / (1 + ((k * f - nasal) / 900) ** 2) for k in range(1, 12)); return unit(x) * g
def quack(p=1., d=.15):
    f = line(d, (0, 300 * p), (d * .25, 345 * p), (d, 235 * p)); x = voice(f, [(0, 'k', 0), (.012, 'k', 1), (d * .6, 'a', .8), (d, 'o', 0)], .12, 1.2)
    return drive(x * (.72 + .28 * np.sign(sine(f / 2))), 1.6)
def raspberry(d, a, b, wob=.12, n=7): # luft som slipper ut mellom gummileppene
    t = T(d); f = line(d, (0, a), (d, b)) * (1 + wob * np.sin(2 * np.pi * n * t / d * (1 + t / d)))
    x = rubber(f, 1, 1100) * (.6 + .4 * sine(np.full(len(t), 31.))); return mix((0, x * bow(d, .008, .09), 1), (0, air(d, 1300, 1.5) * bow(d, .02, .1), .12))
def boing(d=.5, f=260, up=1.5, depth=.2, r0=11, r1=17): # fjær
    t = T(d); r = np.interp(t, [0, d], [r0, r1]); w = np.sin(2 * np.pi * np.cumsum(r) / SR); e = np.exp(-t / (d * .4))
    c = f * (1 + (up - 1) * t / d) * (1 + depth * w * e); x = sine(c) + .5 * sine(c * 2.01) * (.5 + .5 * w) + .32 * sine(c * 3.02) * e + .2 * sine(c * 5.1) * e * e
    return unit(x) * perc(d, d * .33, .002)
def twang(d=.55, f=190): # linjal over bordkanten: tonen stiger mens den dør ut
    t = T(d); r = 17 * (1 + 1.6 * t / d); ph = np.cumsum(r) / SR; x = drive(sine(line(d, (0, f), (d, f * 1.8))) * 1.2, 2) + .4 * sine(line(d, (0, f * 2.76), (d, f * 4.4)))
    return unit(x) * (np.abs(np.cos(np.pi * ph)) ** 1.5 * .85 + .15) * perc(d, d * .35)
def whistle(f, g=1.): # lotusfløyte: en ekte panfløyte dratt opp og ned
    k = 76; base = 440 * 2 ** ((k - 69) / 12); x = note(75, k, 1.6, 90); x = x[N(.07):] if len(x) > N(.5) else x
    t = np.arange(len(f)) / SR; return unit(bend(x, f * (1 + .012 * np.sin(2 * np.pi * 7 * t)) / base)) * bow(len(f) / SR, .012, .05) * g
def slide(d, *pts): return whistle(line(d, *pts))
def shatter(d=.35, n=9, f=1700): # is og glass i småbiter
    x = [(0, bp(noise(.05), 1200, 3600) * perc(.05, .014, .002), .7)]
    for i in range(n): x.append((rnd(0, 1) ** 2 * d * .7 if i else 0, glass(.16, rnd(.8, 1.9) * f, rnd(.018, .05)), rnd(.25, .6)))
    return mix(*x)
def whoosh(d, a, b, at=.5): t = T(d); return air(d, line(d, (0, a), (d * at, b), (d, a)), 1.3) * np.sin(np.pi * (t / d) ** (np.log(.5) / np.log(at))) ** 2

# ---------- rom og mastring ----------
def _room():
    r = np.random.default_rng(5); t = T(.13); x = lp(r.standard_normal(len(t)), 4200) * np.exp(-t / .026) * np.minimum(1, t / .006) * .16
    for ms, g in ((7.3, .4), (11.9, .3), (17.1, .26), (23.9, .18), (31.7, .12)): x[N(ms / 1000)] += g
    return x
ROOM = _room()
def _k(x): # styrken slik en liten høyttaler og et øre får den med seg
    x = hp(x, 380); y = hp(x, 1500, 1); return x + .55 * y
def loud(x, win=.1): # sterkeste tidels sekund, i dB
    y = _k(np.concatenate([x, np.zeros(N(win))])) ** 2; c = np.concatenate([[0], np.cumsum(y)]); w = N(win); return 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-12)
def soften(x, ms): # anslaget får bruke noen tusendels sekunder på å komme, uansett hvor i lyden det er: et dytt i stedet for et smekk
    n = 16; k = max(1, len(x) // n); e = np.abs(x[:k * n]).reshape(k, n).max(1); e = np.maximum(e, np.roll(np.append(e, 0), -1)[:k]); step = 1 - np.exp(-n / SR * 1000 / ms); g = np.ones(k); y = 0.
    for i in range(k): y = min(e[i], y + (e[i] - y) * step + e.max() * .004); g[i] = y / (e[i] + 1e-9)
    return x * np.interp(np.arange(len(x)), np.arange(k) * n + n / 2, g)
def master(x, target, wet=.35, warm=1.3, soft=4., floor=-35, peak=.6):
    x = unit(x); x = mix((0, x, 1), (0, fftconvolve(x, ROOM), wet)) if wet else x
    x = hp(x, 210); x = x - .75 * lp(x, 400, 1); x = drive(unit(soften(x, soft)), warm); x = x - .6 * hp(x, 4200, 1); x = unit(soften(x, soft))
    i = int(np.argmax(np.abs(x) > .035)); x = x[max(0, i - 24):]; x[:24] *= np.linspace(0, 1, 24)
    e = np.sqrt(np.convolve(x * x, np.ones(441) / 441, 'same')); last = np.nonzero(e > e.max() * 10 ** (floor / 20))[0][-1]; x = x[:last + 1]; n = min(len(x) // 3, N(.05)); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    for _ in range(4): # rolig begrenser: heller litt tettere enn for svakt
        x = x * 10 ** ((target - loud(x)) / 20); top = np.abs(x).max()
        if top <= peak: break
        knee = peak * .6; a = np.abs(x); x = np.sign(x) * np.where(a > knee, knee + (peak - knee) * np.tanh((a - knee) / (peak - knee)), a)
    return x
