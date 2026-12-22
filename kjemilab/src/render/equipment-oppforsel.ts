/** Hvordan hver modell reagerer på tilstanden i labverdenen. Feltnavnene er de som står i lab/catalog.ts. */
import { AdditiveBlending, Color, Mesh, MeshBasicMaterial, PlaneGeometry, type MeshStandardMaterial } from 'three';
import { koble } from './equipment-material.ts';
import { brennmateriale, lysskjaer, papirmateriale } from './equipment-glass.ts';
import { Fangst, Jernspon, klemAapning, Kromatogram } from './equipment-innhold.ts';
import type { Avlesning } from '../lab/types.ts';
import { MM_VINKEL } from './equipment-trykk.ts';
import type { Kontekst, Rigg, Tilstand } from './equipment.ts';

type Oppdater = (s: Tilstand, a: Avlesning | null, dt: number, k: Kontekst) => void;
export type Oppforsel = (r: Rigg, s: Tilstand) => Oppdater;

const klem = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const tall = (x: unknown, ellers = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : ellers);
const G = Math.PI / 180;
const nb = (x: number, d: number) => x.toFixed(d).replace('.', ',').replace('-', '−');
/** Glatter mot målet med tidskonstant T. dt = 0 hopper rett dit. */
const mot = (v: number, m: number, dt: number, T: number) => (dt <= 0 ? m : v + (m - v) * (1 - Math.exp(-dt / T)));

export const OPPFORSEL: Record<string, Oppforsel> = {
  bunsenbrenner: (r) => { let l = 0; return (s, _a, dt) => { l = mot(l, klem(tall(s.luft, 0.6)), dt, 0.15); r.drei('luftring', -l * 70 * G); r.drei('gasskran', klem(tall(s.gass, 0.8)) * 320 * G); }; },

  varmeplate: (r) => {
    let v = 0, o = 0, rpm = 0, vist = 0, siden = 1; const lampe = r.egetMat('lys');
    return (s, _a, dt) => {
      v = mot(v, tall(s.varme) / 350, dt, 0.12); o = mot(o, tall(s.ror) / 1500, dt, 0.12); r.drei('knott_varme', (140 - v * 280) * G); r.drei('knott_ror', (140 - o * 280) * G);
      rpm = mot(rpm, tall(s.ror), dt, 0.9); siden += dt; if (siden > 0.25 || dt === 0) { vist = Math.round(rpm / 10) * 10; siden = 0; }
      const T = tall(s.T, 20); r.skjerm('varmeplate', { tekst: '', enhet: '', temp: Math.round(T), rpm: vist, varmer: tall(s.varme) > T + 1, rorer: tall(s.ror) > 0 });
      if (lampe) { const p = T > 50; lampe.color.set(p ? 0xff5a2a : 0x4a1410); lampe.emissive.set(p ? 0xff3a10 : 0); lampe.emissiveIntensity = 2.2; }
    };
  },

  rorermagnet: (r) => { const o = r.del('kropp'); let rpm = 0; return (s, _a, dt, k) => { rpm = mot(rpm, tall(s.rpm, k.rpm ?? 0), dt, 0.7); if (o) o.rotation.y = (o.rotation.y - (rpm / 60) * 2 * Math.PI * dt) % (2 * Math.PI); }; },

  vekt: (r) => {
    let sist = '', ro = 0;
    return (s, a, dt) => { const t = a?.tekst ?? nb(tall(s.vis), 2); ro = t === sist ? ro + dt : 0; sist = t; r.skjerm('vekt', { tekst: t.replace(/[^\d,.\-−]/g, '') || '----', enhet: a?.enhet ?? 'g', stabil: ro > 0.4 || dt === 0, netto: Math.abs(tall(s.tara)) > 0.004 }); };
  },

  termometer: (r) => {
    const d = r.del('soyle'), y10 = tall(d?.userData.y10), k = tall(d?.userData.k); let T = NaN;
    return (s, a, dt) => { const m = klem(tall(a?.verdi, tall(s.vis, 20)), -14, 118); T = Number.isNaN(T) ? m : mot(T, m, dt, 0.25); if (d) d.scale.y = Math.max(1, (y10 + (T + 10) * k - d.position.y) * 1000); };
  },

  phmeter: (r) => (s, a) => {
    const v = a ? a.verdi : typeof s.vis === 'number' ? s.vis : null;
    r.skjerm('phmeter', { tekst: v === null || v === undefined ? '---' : nb(v, 2), enhet: a?.enhet || 'pH', temp: nb(tall(s.T, 20), 1), klar: v !== null });
  },

  temperatursensor: (r) => (s, a) => r.skjerm('temperatursensor', { tekst: nb(a?.verdi ?? tall(s.vis, 20), 1), enhet: '°C' }),
  konduktivitetsmaler: (r) => (s, a) => { const v = a?.verdi ?? tall(s.vis), u = (a?.enhet ?? 'mS/cm') === 'mS/cm' && v < 0.2; r.skjerm('konduktivitetsmaler', { tekst: u ? nb(v * 1000, v * 1000 < 20 ? 1 : 0) : nb(v, v < 10 ? 2 : v < 100 ? 1 : 0), enhet: u ? 'µS/cm' : a?.enhet || 'mS/cm' }); },
  multimeter: (r) => {
    let v = MM_VINKEL.V;
    return (s, a, dt) => {
      const m = (s.modus as string) ?? 'V'; v = mot(v, MM_VINKEL[m] ?? 0, dt, 0.08); r.drei('velger', -v * G);
      const x = a?.verdi ?? tall(s.vis), d = m === 'V' ? 2 : m === 'mV' ? 0 : m === 'A' ? 2 : 1; r.skjerm('multimeter', { tekst: a ? a.tekst.replace(/[^\d,.\-−]/g, '') || nb(x, d) : nb(x, d), enhet: m, brok: Math.round((Math.abs(x) / ({ V: 4, mV: 2000, A: 4, mA: 400 }[m] ?? 4)) * 80) / 80 });
    };
  },
  spektrofotometer: (r) => (s, a) => { const v = a?.verdi ?? (typeof s.vis === 'number' ? s.vis : null), t = s.modus === 'transmittans'; r.skjerm('spektrofotometer', { tekst: v === null ? '---' : nb(v, t ? 1 : 3), enhet: t ? '%' : 'Abs', nm: Math.round(tall(s.nm, 525)), modus: s.modus, klar: v !== null }); },
  stoppeklokke: (r) => (s, a) => { const t = Math.max(0, tall(a?.verdi, tall(s.tid))), m = Math.floor(t / 60), S = Math.floor(t % 60); r.skjerm('stoppeklokke', { tekst: `${String(m % 100).padStart(2, '0')}:${String(S).padStart(2, '0')}`, enhet: '', hund: String(Math.floor((t * 100) % 100)).padStart(2, '0'), gar: !!s.gar }); },

  stromforsyning: (r) => {
    let u = 0, i = 0, b = 0, visU = 0; const lys = r.egetMat('lys');
    return (s, _a, dt) => {
      const pa = !!s.pa; u = mot(u, tall(s.U, 6) / 12, dt, 0.12); i = mot(i, tall(s.Imaks, 2) / 3, dt, 0.12); b = mot(b, pa ? 1 : 0, dt, 0.05);
      r.drei('knott_u', (140 - u * 280) * G); r.drei('knott_i', (140 - i * 280) * G); r.drei('bryter', (b * 20 - 6) * G);
      const I = pa ? tall(s.I) : 0, gr = I >= tall(s.Imaks, 2) - 1e-3; visU = pa ? tall(s.Uut, tall(s.U, 6)) : 0;
      r.skjerm('stromforsyning_v', { tekst: nb(visU, 1), enhet: 'V', pa }); r.skjerm('stromforsyning_a', { tekst: nb(I, 2), enhet: 'A', pa, grense: gr && pa });
      if (lys) { lys.color.set(pa ? 0xc02015 : 0x5a0f0b); lys.emissive.set(pa ? 0xff2a12 : 0); lys.emissiveIntensity = 0.9; lys.roughness = 0.25; }
    };
  },
  elektrode: (r) => {
    const m = r.egetMat('el'), b = m && beleggmateriale(m); let h = 0.05;
    return (s, _a, dt) => {
      const x = (s.sub as string) ?? 'Cu'; r.vis('strimmel', x !== 'C' && x !== 'Pt'); r.vis('stang', x === 'C'); r.vis('folie', x === 'Pt');
      const [f, ru, me] = METALL[x] ?? METALL.Cu; if (!m || !b) return; m.color.setRGB(...f); m.roughness = ru; m.metalness = me;
      // Metall som er felt ut på elektroden (gram per stoff). Det groveste laget bestemmer fargen.
      let g = 0, mest = ''; for (const [k, v] of Object.entries((s.belegg ?? {}) as Record<string, number>)) { const q = tall(v); if (q > 1e-6) { g += q; if (!mest || q > tall(s.belegg[mest])) mest = k; } }
      const n = mest.replace(/[^A-Za-z].*$/, ''), F = BELEGG[n] ?? METALL[n]?.[0] ?? [0.09, 0.07, 0.06]; b.uBeleggF.value.setRGB(F[0], F[1], F[2]); b.uBelegg.value = klem(Math.pow(g / 0.02, 0.5)); h = mot(h, tall(s.dybde, 0.05), dt, 0.3); b.uBeleggH.value = h;
    };
  },
  lyspaere: (r) => {
    const trad = r.egetMat('lys:trad'), perle = r.egetMat('lys:perle'), skjaer = lysskjaer(0.045); let l = 0; skjaer.position.set(0, 0.0434, 0); r.object.add(skjaer); r.egne.push({ dispose: skjaer.userData.kast as () => void });
    return (s, _a, dt) => { // glødetråden blir hvitere og mye sterkere med effekten
      l = mot(l, klem(tall(s.lyser), 0, 1.5), dt, 0.06); const T = 900 + 1700 * Math.pow(l, 0.35), g = klem((T - 900) / 1700);
      if (trad) { trad.color.setRGB(0.12, 0.11, 0.1); trad.emissive.setRGB(1, 0.18 + 0.42 * g, 0.02 + 0.2 * g * g); trad.emissiveIntensity = l > 0.002 ? 700 * Math.pow(l, 1.4) + 0.5 : 0; }
      if (perle) { perle.color.setRGB(0.25, 0.32, 0.5); perle.emissive.setRGB(1, 0.6, 0.3); perle.emissiveIntensity = l * 1.2; }
      skjaer.visible = l > 0.01; skjaer.material.color.setRGB(1, 0.42 + 0.34 * g, 0.10 + 0.32 * g * g).multiplyScalar(5 * Math.pow(l, 1.3));
    };
  },
  uvlampe: (r) => { const uv = r.egetMat('lys:uv'), b = r.egetMat('lys:bryter'), flekk = lysskjaer(0.1); let v = 0;
    // Det svake synlige fiolette lyset lampa kaster på benken under seg.
    const plan = new Mesh(new PlaneGeometry(0.34, 0.2), new MeshBasicMaterial({ map: flekk.material.map, blending: AdditiveBlending, depthWrite: false, transparent: true })); plan.rotation.x = -Math.PI / 2; plan.position.y = 0.0012; plan.raycast = () => {}; r.object.add(plan); r.egne.push(plan.geometry, plan.material, { dispose: flekk.userData.kast as () => void });
    return (s, _a, dt) => { const pa = !!s.pa; v = mot(v, pa ? 1 : 0, dt, 0.05); plan.visible = v > 0.01; plan.material.color.setRGB(0.20 * v, 0.06 * v, 0.95 * v); r.drei('bryter', (6 - v * 20) * G); if (uv) { uv.color.set(0x0a0612); uv.roughness = 0.08; uv.emissive.set(0x5a24ff); uv.emissiveIntensity = v * 2.6; } if (b) { b.color.set(pa ? 0x1f8a3a : 0x0c2a14); b.emissive.set(pa ? 0x18ff50 : 0); b.emissiveIntensity = 0.5; b.roughness = 0.25; } }; },
  hoffmannapparat: (r) => {
    // Gassen samles øverst i rørene og presser vannet opp i kula. 50 mL per 307 mm rør.
    const h2 = r.vaeske('vann_h2'), o2 = r.vaeske('vann_o2'), res = r.vaeske('vann_res'), bro = r.vaeske('vann_bro'), A = Math.PI * 0.72 * 0.72, topp = 0.436;
    return (s, _a, _dt, k) => {
      const a = klem(tall(s.H2mL), 0, 50), b = klem(tall(s.O2mL), 0, 50), l = k.visuell?.lag[0]; for (const v of [h2, o2, res, bro]) v?.mat.settFarge(l?.sigma ?? null, l?.turbiditet, l?.spredfarge);
      h2?.settHoyde(topp - a / A / 100); o2?.settHoyde(topp - b / A / 100); bro?.settHoyde(1); res?.settHoyde(0.45 + Math.min(0.062, Math.pow((a + b + 2) / 100, 0.6) * 0.062)); r.drei('kran_h2', s.kranH2 ? Math.PI / 2 : 0); r.drei('kran_o2', s.kranO2 ? Math.PI / 2 : 0);
    };
  },

  klemme: (r) => { const f = klemAapning(r, 'finger_h', 'finger_v', 'x', 0.0352, 0.045); let d = -1; return (_s, _a, dt, k) => { d = d < 0 ? k.holdt ?? 0.03 : mot(d, k.holdt ?? 0.03, dt, 0.12); f(d); }; },
  byretteklemme: (r) => { const f = klemAapning(r, 'arm_h', 'arm_v', 'z', 0.0131, 0.027); let d = -1; return (_s, _a, dt, k) => { d = d < 0 ? k.holdt ?? 0.012 : mot(d, k.holdt ?? 0.012, dt, 0.12); f(d); }; },

  trakt: (r) => {
    const v = r.vaeske('vaeske'), b = r.del('bunnfall'), fast = r.egetMat('pulver'), p = r.egetMat('papir'), tort = p?.color.clone(); let vaat = 0;
    return (s, _a, dt, k) => {
      r.vis('filterpapir', s.filterpapir !== false); const V = volum(k), F = faststoff(k); v?.sett(V, k.visuell); vaat = V > 0.2 ? 1 : mot(vaat, 0, dt, 40);
      if (p && tort) p.color.copy(tort).multiplyScalar(1 - 0.2 * vaat); if (b) { b.visible = F.V > 0.02; b.scale.setScalar(Math.min(1.35, Math.cbrt(F.V / 4.6) + 0.12)); } if (fast) fast.color.setRGB(...F.farge);
    };
  },
  buchnertrakt: (r) => {
    const v = r.vaeske('vaeske'), b = r.del('bunnfall'), fast = r.egetMat('pulver'), p = r.egetMat('papir'), tort = p?.color.clone();
    return (s, _a, _dt, k) => { r.vis('filterpapir', s.filterpapir !== false); const V = volum(k), F = faststoff(k); v?.sett(V, k.visuell); if (p && tort) p.color.copy(tort).multiplyScalar(V > 0.2 ? 0.8 : 1); if (b) { b.visible = F.V > 0.02; b.scale.y = klem(F.V / 33, 0.03, 3); } if (fast) fast.color.setRGB(...F.farge); };
  },
  liebigkjoler: (r) => { const v = r.vaeske('vann'); let h = 1; return (s, _a, dt) => { h = mot(h, s.vann === false ? 0 : 1, dt, 1.2); v?.settHoyde(h > 0.995 ? 9 : 0.06 + 0.244 * h); r.vis('vann', h > 0.01); }; },
  gummipropp: (r) => { const p = r.del('propp'); return (_s, _a, _dt, k) => { if (p && k.holdt) p.scale.set(k.holdt / 0.0295, 1, k.holdt / 0.0295); }; },

  spatel: (r) => { const f = new Fangst(r, 'skje'); return (_s, _a, _dt, k) => f.oppdater(k.visuell); },
  pinsett: (r) => { const f = new Fangst(r, 'spiss'); let v = 0; return (_s, _a, dt, k) => { const b = f.oppdater(k.visuell); v = mot(v, b > 0 ? 1 : 0, dt, 0.08); const d = v * (2.3 - Math.min(1.6, b * 260)); r.drei('bein_h', -d * G); r.drei('bein_v', d * G); }; },
  digeltang: (r) => { const f = new Fangst(r, 'spiss'); let v = 0; return (_s, _a, dt, k) => { const b = f.oppdater(k.visuell); v = mot(v, b > 0 ? Math.min(6, Math.atan(b / 2 / 0.078) / G) : 2, dt, 0.1); r.drei('arm_h', -v * G); r.drei('arm_v', v * G); }; },
  flammetrad: (r) => {
    const f = new Fangst(r, 'perle'), m = r.egetMat('glod'), u = m && glodmateriale(m); let T = 0;
    return (s, _a, dt, k) => { f.oppdater(k.visuell); T = mot(T, tall(s.T, tall(k.visuell?.T, 20)), dt, 0.35); if (u) u.value = klem((T - 520) / 700); };
  },
  magnet: (r) => { const j = new Jernspon(r); return (_s, _a, _dt, k) => j.oppdater(k.visuell); },
  drapeteller: (r) => { const v = r.vaeske('vaeske'); return (_s, _a, _dt, k) => v?.sett(volum(k), k.visuell); },
  sproyteflaske: (r) => { const v = r.vaeske('vaeske'); return (_s, _a, _dt, k) => v?.sett(k.visuell === undefined ? 400 : volum(k), k.visuell); },
  pipette: (r) => {
    const v = { 10: r.vaeske('vaeske10'), 25: r.vaeske('vaeske25') };
    return (_s, _a, _dt, k) => { const n = String(k.storrelse ?? '25').startsWith('10') ? 10 : 25; for (const q of [10, 25] as const) { r.vis('glass' + q, q === n); r.vis('vaeske' + q, q === n); } v[n]?.sett(volum(k), k.visuell); };
  },

  fyrstikk: (r) => brann(r, 0.0468, 0.004, 0.034), treflis: (r) => brann(r, 0.155, 0.006, 0.085),
  lighter: (r) => { let v = 0; return (s, _a, dt) => { v = mot(v, s.tent ? 1 : 0, dt, 0.05); r.drei('avtrekker', v * 14 * G); }; },
  telys: (r) => lys(r, 0.0205, 14), stearinlys: (r) => lys(r, 0.171, 60),
  alkoholbrenner: (r) => { const f = lys(r, 0.083, 90), v = r.vaeske('vaeske'); return (s, a, dt, k) => { f(s, a, dt, k); v?.sett(tall(s.brenselG, 60) / 0.79, null); }; },

  lakmuspapir: (r) => papir(r, (s, k) => ((s.variant ?? k.storrelse ?? 'blått') === 'rødt' ? '#dd929c' : '#7d92c9')), phpapir: (r) => papir(r, () => '#e3bd62'),
  kromatografipapir: (r) => { const f = new Kromatogram(r, 'kromatogram:papir', '#f4f1e8'); return (s) => f.tegn(s); }, tlcplate: (r) => { const f = new Kromatogram(r, 'kromatogram:tlc', '#f3f4f2'); return (s) => f.tegn(s); },
};

const volum = (k: Kontekst): number => (k.visuell?.lag ?? []).reduce((a, l) => a + l.volume, 0);
/** Samlet volum og farge på det faste. */
function faststoff(k: Kontekst): { V: number; farge: [number, number, number] } {
  let V = 0; const c: [number, number, number] = [0, 0, 0]; for (const f of k.visuell?.faste ?? []) { V += f.volum; for (let i = 0; i < 3; i++) c[i] += f.farge[i] * f.volum; }
  return { V, farge: V > 0 ? [c[0] / V, c[1] / V, c[2] / V] : [0.8, 0.8, 0.8] };
}
/** Flis og fyrstikk: brent lengde følger rest (1 → 0), glo der flammen eller glørne er. */
function brann(r: Rigg, topp: number, sone: number, maks: number): Oppdater {
  const mats = ['tre', 'hode'].map((n) => { const ms = r.medMat('brann:' + n); if (!ms.length) return null; const b = brennmateriale(ms[0].material as MeshStandardMaterial, topp, sone, true); ms.forEach((m) => { m.material = b.mat; }); r.egne.push(b.mat); return b; }); let g = 0, t = 0;
  return (s, _a, dt) => {
    const rest = klem(tall(s.rest, 1)), paa = !!(s.tent || s.glor); t += dt; g = mot(g, s.glor && !s.tent ? 1.25 : s.tent ? 0.55 : 0, dt, s.tent || s.glor ? 0.15 : 0.9);
    const L = paa || rest < 1 ? 0.003 + (1 - rest) * maks : 0; for (const b of mats) if (b) { b.u.uBrent.value = L; b.u.uGlo.value = g; b.u.uTid.value = t; }
  };
}
/** Lys og spritbrenner: veka er svart etter at den har brent, smelten kommer når det har brent en stund, og voksen skinner svakt. */
function lys(r: Rigg, topp: number, fullt: number): Oppdater {
  const ms = r.medMat('brann:veke'), b = ms.length ? brennmateriale(ms[0].material as MeshStandardMaterial, topp, 0.0016, false) : null, voks = r.egetMat('voks'); if (b) { ms.forEach((m) => { m.material = b.mat; }); r.egne.push(b.mat); }
  const u = voks && glodmateriale(voks, 'voks', topp); let varm = 0, t = 0, brent = false;
  return (s, _a, dt) => { t += dt; brent ||= !!s.tent || tall(s.brenselG, fullt) < fullt - 1e-3; varm = mot(varm, s.tent ? 1 : 0, dt, s.tent ? 12 : 25); if (dt <= 0 && s.tent) varm = 1; r.vis('smeltet', varm > 0.15); if (b) { b.u.uBrent.value = brent ? topp > 0.08 && topp < 0.09 ? 0.004 : 0.006 : 0; b.u.uGlo.value = s.tent ? 0.7 : 0; b.u.uTid.value = t; } if (u) u.value = s.tent ? 0.93 + 0.07 * Math.sin(t * 11) * Math.sin(t * 7.3) : 0; };
}
function papir(r: Rigg, torr: (s: Tilstand, k: Kontekst) => string): Oppdater {
  const ms = r.medMat('indikatorpapir'), p = papirmateriale(ms[0].material as MeshStandardMaterial), c = new Color(); ms.forEach((m) => { m.material = p.mat; }); r.egne.push(p.mat); let h = -1;
  return (s, _a, dt, k) => { p.settTorr(c.set(torr(s, k))); const vaat = typeof s.farge === 'string'; if (!vaat) h = -0.004; else h = h < 0 && dt > 0 ? 0.006 : mot(h, 0.021, dt, 1.5); if (vaat) c.set(s.farge as string); p.settVaat(c, h); };
}

/** Avsetning på den delen av elektroden som står i væsken, ru og matt. */
function beleggmateriale(m: MeshStandardMaterial): { uBelegg: { value: number }; uBeleggH: { value: number }; uBeleggF: { value: Color } } {
  const u = { uBelegg: { value: 0 }, uBeleggH: { value: 0.05 }, uBeleggF: { value: new Color() } };
  koble(m, 'belegg', (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLok;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLok = position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vLok; uniform float uBelegg, uBeleggH; uniform vec3 uBeleggF; float bel;
      float hb( vec2 p ){ return fract( sin( dot( floor( p ), vec2( 12.99, 78.23 ) ) ) * 43758.5 ); } float sb( vec2 p ){ vec2 f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( hb( p ), hb( p + vec2( 1, 0 ) ), f.x ), mix( hb( p + vec2( 0, 1 ) ), hb( p + 1.0 ), f.x ), f.y ); }
      void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bs = sb( vLok.xy * 900.0 ) * 0.5 + sb( vLok.xy * 2600.0 + vLok.z * 500.0 ) * 0.5; bel = ( 1.0 - smoothstep( uBeleggH - 0.0012, uBeleggH + 0.0006, vLok.y + bs * 0.001 ) ) * smoothstep( bs * 0.75, bs * 0.75 + 0.25, uBelegg );
        diffuseColor.rgb = mix( diffuseColor.rgb, uBeleggF * ( 0.55 + 0.6 * bs ), bel );`)
      .replace('#include <metalnessmap_fragment>', 'roughnessFactor = mix( roughnessFactor, 0.78, bel );\n#include <metalnessmap_fragment>\nmetalnessFactor = mix( metalnessFactor, 0.35, bel );');
  });
  return u;
}
/** Rødglød fra tuppen av platinatråden, eller varmt lys som siver gjennom voksen rundt flammen. */
function glodmateriale(m: MeshStandardMaterial, type: 'traad' | 'voks' = 'traad', topp = 0.177): { value: number } {
  const u = { value: 0 };
  koble(m, 'glod' + type + topp, (s) => {
    s.uniforms.uGlod = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLok;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLok = position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vLok; uniform float uGlod;\nvoid main() {').replace('#include <emissivemap_fragment>', type === 'voks'
      ? `#include <emissivemap_fragment>\nfloat dv = max( 0.0, ${(topp - 0.007).toFixed(4)} - vLok.y ); totalEmissiveRadiance += vec3( 1.0, 0.50, 0.17 ) * uGlod * ( 0.55 * exp( - dv * 130.0 ) + 0.10 * exp( - dv * 28.0 ) );`
      : `#include <emissivemap_fragment>\nfloat dg = uGlod * smoothstep( 0.045, 0.012, ${topp.toFixed(3)} - vLok.y ); totalEmissiveRadiance += vec3( 1.0, 0.10 + 0.5 * dg * dg, 0.01 + 0.18 * dg * dg * dg ) * dg * dg * 7.0;`);
  });
  return u;
}
/** Nyutfelt metall er mørkere og mattere enn blankt. */
const BELEGG: Record<string, [number, number, number]> = { Cu: [0.42, 0.13, 0.065], Ag: [0.52, 0.52, 0.50], Zn: [0.17, 0.18, 0.19], Pb: [0.13, 0.14, 0.16], Ni: [0.30, 0.28, 0.25], Fe: [0.14, 0.13, 0.12] };

/** F0 (lineær), ruhet og metallisk for elektrodene, litt anløpt som på skolen. */
export const METALL: Record<string, [[number, number, number], number, number]> = {
  Cu: [[0.82, 0.47, 0.31], 0.32, 1], Zn: [[0.56, 0.59, 0.62], 0.42, 1], C: [[0.028, 0.029, 0.031], 0.48, 0.2], Pt: [[0.66, 0.62, 0.57], 0.26, 1], Fe: [[0.44, 0.42, 0.40], 0.40, 1],
  Ag: [[0.90, 0.88, 0.84], 0.24, 1], Pb: [[0.30, 0.31, 0.34], 0.55, 1], Ni: [[0.60, 0.55, 0.48], 0.28, 1], Mg: [[0.55, 0.55, 0.54], 0.48, 1], Al: [[0.80, 0.81, 0.82], 0.34, 1],
};