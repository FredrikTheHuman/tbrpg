import { describe, expect, it } from 'vitest';
import { besselJ, Bolgefelt, FELTKANT, moder, type Bevegelse, type Lag } from '../src/render/vessel/skvulp.ts';

const vann = (R: number, h: number): Lag => ({ R, h, nu: 0.01, sig: 72.8, rho: 1 });
const ro: Bevegelse = { ax: 0, ay: 0, az: 0, bx: 0, bz: 0 };
const BEGER = vann(3.36, 5), GLASSKAR = vann(9.7, 5.7), ROR = vann(0.7, 5);
const lag = (l: Lag[], xi = 24) => { const b = new Bolgefelt(32, xi); b.settKar(l); return b; };
/** Slipp løs etter et dytt og mål periode og demping på bølgen ved veggen, slik man ville gjort med en film. */
function mal(l: Lag[], s: number, flate: 'over' | 'under' = 'over') {
  const b = lag(l), dt = 1 / 400, y: number[] = [];
  if (flate === 'over') b.dytt(8, 0); else for (let i = 0; i < 40; i++) b.steg(dt, { ...ro, ax: 120 });
  for (let t = 0; t < s; t += dt) { b.steg(dt, ro); y.push(b.mode(1, 1, flate).q); }
  const null0: number[] = [], topp: [number, number][] = [];
  for (let i = 1; i < y.length - 1; i++) { if (y[i - 1] < 0 && y[i] >= 0) null0.push((i - y[i] / (y[i] - y[i - 1])) * dt); if (y[i] > y[i - 1] && y[i] >= y[i + 1] && y[i] > 0) topp.push([i * dt, y[i]]); }
  const T = (null0[null0.length - 1] - null0[0]) / (null0.length - 1), [a, z] = [topp[0], topp[topp.length - 1]];
  return { f: 1 / T, y: Math.log(a[1] / z[1]) / (z[0] - a[0]), topper: topp.length };
}

describe('moder i et rundt kar', () => {
  it('Besselfunksjonene stemmer med tabell', () => {
    const J = besselJ(3, 2.5); expect(J[0]).toBeCloseTo(-0.0483838, 6); expect(J[1]).toBeCloseTo(0.4970941, 6); expect(J[3]).toBeCloseTo(0.2166004, 6);
  });
  it('egenverdiene er røttene i J′_m = 0', () => {
    const M = moder(24), x = (m: number, n: number) => M.find((q) => q.m === m && q.n === n)!.xi;
    for (const [m, n, v] of [[1, 1, 1.8412], [2, 1, 3.0542], [0, 1, 3.8317], [3, 1, 4.2012], [1, 2, 5.3314], [2, 2, 6.7061], [0, 2, 7.0156], [1, 3, 8.5363]]) expect(x(m, n)).toBeCloseTo(v, 3);
    // Weyl: antall moder i en skive ≈ ξ²/4, der cos og sin telles hver for seg.
    expect(M.reduce((a, m) => a + (m.m ? 2 : 1), 0) / (24 * 24 / 4)).toBeGreaterThan(0.9);
  });
});

describe('frekvens og demping', () => {
  const teori = (l: Lag) => { const k = 1.8412 / l.R; return Math.sqrt((981 * k + 72.8 * k ** 3) * Math.tanh(k * l.h)) / 2 / Math.PI; };
  for (const [navn, l, s] of [['250 mL begerglass', BEGER, 3], ['glasskar', GLASSKAR, 6], ['reagensrør', ROR, 0.7]] as const)
    it(`${navn}: perioden følger ω² = (gk + σk³/ρ)·tanh(kh)`, () => { expect(mal([l], s).f / teori(l)).toBeCloseTo(1, 2); });
  it('lite rør: rask og kortvarig. Bredt kar: langsom og lang', () => {
    const b = mal([BEGER], 3), k = mal([GLASSKAR], 6), r = mal([ROR], 0.7);
    expect(b.f).toBeGreaterThan(3); expect(b.f).toBeLessThan(4); expect(k.f).toBeLessThan(2.1); expect(r.f).toBeGreaterThan(8);
    // Halveringstid: over 5 s i karet, 1–5 s i begeret, under et halvt sekund i røret.
    const T = (y: number) => Math.LN2 / y; expect(T(k.y)).toBeGreaterThan(5); expect(T(b.y)).toBeGreaterThan(1); expect(T(b.y)).toBeLessThan(5); expect(T(r.y)).toBeLessThan(0.5);
  });
  it('dempingen i vann er minst det laminære grenselaget krever og høyst fire ganger så stor', () => {
    // Dyp sylinder, bare veggen: γ = √(νω/2)/(2R)·(1 + (m/ξ)²)/(1 − (m/ξ)²) (Case og Parkinson 1957)
    const w = teori(BEGER) * 2 * Math.PI, q = 1 / 1.8412 ** 2, g = (Math.sqrt(0.01 * w / 2) / (2 * BEGER.R)) * ((1 + q) / (1 - q)), m = lag([BEGER]).mode(1, 1).y;
    expect(m / g).toBeGreaterThan(0.95); expect(m / g).toBeLessThan(4);
  });
  it('olje demper raskere enn vann, og glyserol er i ro nesten med en gang', () => {
    const olje = mal([{ ...BEGER, nu: 0.7, rho: 0.92, sig: 35 }], 0.8); expect(olje.y).toBeGreaterThan(mal([BEGER], 3).y * 3);
const g = lag([{ ...BEGER, nu: 11, rho: 1.26, sig: 50 }]), v = lag([BEGER]), rest = (x: Bolgefelt) => { x.dytt(20, 0); for (let i = 0; i < 40; i++) x.steg(0.01, ro); let m = 0; for (let i = 0; i < 30; i++) { x.steg(0.01, ro); m = Math.max(m, Math.abs(x.mode(1, 1).q)); } return m; }; expect(rest(g)).toBeLessThan(rest(v) * 0.05);
  });
  it('grenseflaten mellom olje og vann gynger langsommere enn overflaten', () => {
    const to: Lag[] = [vann(3.36, 2.5), { R: 3.36, h: 2.5, nu: 0.05, sig: 30, rho: 0.75 }], b = lag(to), i = b.mode(1, 1, 'under').w, o = b.mode(1, 1).w, k = 1.8412 / 3.36;
    const w = Math.sqrt((981 * k * 0.25 + 35 * k ** 3) / (1 / Math.tanh(k * 2.5) + 0.75 / Math.tanh(k * 2.5)));
    expect(i / w).toBeCloseTo(1, 2); expect(o / i).toBeGreaterThan(2.3); expect(mal(to, 4, 'under').f).toBeCloseTo(w / 2 / Math.PI, 1);
  });
});

describe('drivkraft', () => {
  it('jevn akselerasjon gir flaten helningen −a/g', () => {
    const b = lag([BEGER]); for (let i = 0; i < 3000; i++) b.steg(0.01, { ...ro, ax: 98.1 }); b.skriv(0, 4, 5);
    expect(b.ved(0.8, 0) / (0.8 * 3.36)).toBeCloseTo(-0.1, 2); expect(b.ved(-0.5, 0) / (-0.5 * 3.36)).toBeCloseTo(-0.1, 2); expect(b.ved(0, 0.8)).toBeCloseTo(0, 1);
  });
  it('stopper glasset brått, henger væsken etter, går for langt og kommer tilbake', () => {
    const b = lag([BEGER]), v = 30; b.dytt(-v, 0); // glasset mister farten mot +x: væsken fortsetter
    const y: number[] = []; for (let i = 0; i < 120; i++) { b.steg(1 / 120, ro); y.push(b.mode(1, 1).q); }
    expect(Math.max(...y.slice(0, 20))).toBeGreaterThan(0.3); expect(Math.min(...y.slice(15, 45))).toBeLessThan(-0.25);
  });
  it('svinging i sirkel gir en bølge som går rundt, og væsken begynner å rotere', () => {
    const b = lag([vann(3.9, 3)]), w = 2 * Math.PI * 2.1, a = 1.2 * w * w, vinkel: number[] = [];
    for (let i = 0; i < 600; i++) { const t = i / 100; b.steg(0.01, { ...ro, ax: -a * Math.cos(w * t), az: -a * Math.sin(w * t) }); if (i > 300) { const m = b.mode(1, 1); vinkel.push(Math.atan2(m.qs, m.q)); } }
    let d = 0; for (let i = 1; i < vinkel.length; i++) { let x = vinkel[i] - vinkel[i - 1]; if (x > Math.PI) x -= 2 * Math.PI; if (x < -Math.PI) x += 2 * Math.PI; d += x; }
    expect(d / (vinkel.length - 1) / 0.01 / w).toBeCloseTo(1, 1); expect(b.spinn).toBeGreaterThan(0.3); expect(b.krone.a).toBeGreaterThan(0.4);
  });
  it('en dråpe gir en ring som går utover og treffer veggen', () => {
    const b = new Bolgefelt(64, 36); b.settKar([BEGER]); b.treff(0, 0, 0.05, 150, 0.35); const front: number[] = []; let maks = 0;
    for (let i = 0; i < 24; i++) { b.steg(1 / 120, ro); b.skriv(0, 4, 5); let s = 0, v = 0; for (let r = 0; r < 1; r += 0.02) { const e = b.ved(r, 0) ** 2; s += e * r * r; v += e * r; maks = Math.max(maks, Math.abs(b.ved(r, 0))); } front.push(s / v); }
    expect(front[14]).toBeGreaterThan(front[3] + 0.15); expect(maks).toBeGreaterThan(0.03); expect(maks).toBeLessThan(0.8);
  });
  it('dør helt ut og går til ro', () => { const b = lag([ROR]); b.dytt(10, 0); for (let i = 0; i < 1200; i++) b.steg(0.01, ro); expect(b.aktiv).toBe(false); });
});

describe('feltet', () => {
  const volum = (b: Bolgefelt) => { let s = 0, n = 0; const N = b.N; for (let i = 0; i < N * N; i++) { const x = (((i % N) + 0.5) / N * 2 - 1) * FELTKANT, z = ((Math.floor(i / N) + 0.5) / N * 2 - 1) * FELTKANT; if (Math.hypot(x, z) < 1) { s += b.felt[i * 4]; n++; } } return s / n; };
  it('volumet er bevart også ved kraftig skvulp og virvel', () => {
    const b = new Bolgefelt(64, 24); b.settKar([BEGER]); b.dytt(60, 20);
    for (let i = 0; i < 90; i++) { b.steg(1 / 60, ro, { virvel: 2, spinn: 12 }); b.skriv(0.3, 4, 5); expect(Math.abs(volum(b))).toBeLessThan(0.02); }
    expect(b.topp[0]).toBeLessThan(4); expect(b.bunn[0]).toBeGreaterThan(-5);
  });
  it('bratte topper, flate daler', () => { const b = new Bolgefelt(64, 24); b.settKar([BEGER]); b.dytt(45, 0); let hi = 0, lo = 0; for (let i = 0; i < 60; i++) { b.steg(1 / 120, ro); b.skriv(0, 9, 5); hi = Math.max(hi, b.topp[0]); lo = Math.min(lo, b.bunn[0]); } expect(hi / -lo).toBeGreaterThan(1.1); });
  it('er uavhengig av bildefrekvensen', () => {
    const kjor = (fps: number) => { const b = lag([BEGER]); b.dytt(10, 4); for (let i = 0; i < fps; i++) b.steg(1 / fps, ro); return b.mode(1, 1).q; };
    expect(kjor(30)).toBeCloseTo(kjor(144), 1);
  });
  it('bølgen etterlater fukt på veggen, som siger ned og tørker', () => {
    const b = lag([BEGER]); b.dytt(40, 0); for (let i = 0; i < 200; i++) { b.steg(1 / 60, ro); b.skriv(0, 4, 5); b.stegFilm(1 / 60, (_f, e) => 5 + e); }
    expect(b.film[0]).toBeGreaterThan(5.4); expect(b.film[1]).toBeGreaterThan(0.3); expect(b.filmAktiv).toBe(true);
    for (let i = 0; i < 1400; i++) { b.steg(1 / 60, ro); b.stegFilm(1 / 60, (_f, e) => 5 + e); } expect(b.filmAktiv).toBe(false);
  });
});
