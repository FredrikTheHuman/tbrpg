/** Hvordan hver modell reagerer på tilstanden i labverdenen. Feltnavnene er de som står i lab/catalog.ts. */
import { AdditiveBlending, Color, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';
import { sortlegeme } from './effects/felles.ts';
import { erMesh, koble } from './equipment-material.ts';
import { benkglans, brennmateriale, filtermateriale, lysskjaer, papirmateriale, utstyrsglass } from './equipment-glass.ts';
import { Fangst, Jernspon, klemAapning, Kromatogram } from './equipment-innhold.ts';
import { MM_VINKEL } from './equipment-trykk.ts';
import { G, klem, mot, nb, ringmerke, storrelsestall, tall, type Oppdater, type Oppforsel } from './equipment-hjelp.ts';
import { elektrode } from './equipment-elektrode.ts';
import { Glimt, STROM } from './equipment-strom.ts';
import { EKSTRA } from './equipment-ekstra.ts';
import { FAG } from './equipment-fag.ts';
import type { Kontekst, Rigg, Tilstand } from './equipment.ts';

export const OPPFORSEL: Record<string, Oppforsel> = {
  ...STROM, ...EKSTRA, ...FAG,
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
    return (s, a, dt, k) => { const fin = String(k.storrelse) === '0.001', t = a?.tekst ?? nb(tall(s.vis), fin ? 3 : 2); ro = t === sist ? ro + dt : 0; sist = t; r.trykk('trykk:vekt', fin ? '0.001' : ''); r.skjerm('vekt', { tekst: t.replace(/[^\d,.\-−]/g, '') || '----', enhet: a?.enhet ?? 'g', stabil: ro > 0.4 || dt === 0, netto: Math.abs(tall(s.tara)) > (fin ? 0.0004 : 0.004) }); };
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
    let v = MM_VINKEL.V; const pl = r.anker('pluss'), P0 = pl?.position.clone();
    return (s, a, dt) => {
      const m = s.modus === 'Ω' ? 'ohm' : (s.modus as string) ?? 'V'; v = mot(v, MM_VINKEL[m] ?? MM_VINKEL.av, dt, 0.08); r.drei('velger', -v * G);
      const fl = r.anker(m === 'A' ? 'pluss_a' : m === 'mA' ? 'pluss_ma' : ''); if (pl && P0) pl.position.copy(fl?.position ?? P0); // den røde pluggen flyttes til riktig inngang
      const x = a?.verdi ?? tall(s.vis), d = m === 'V' || m === 'A' ? 2 : m === 'mV' ? 0 : 1, over = /o\.?l/i.test(a?.tekst ?? ''), e = a?.enhet || (m === 'ohm' ? 'Ω' : m), full = { V: 4, mV: 2000, A: 4, mA: 400, Ω: 400, kΩ: 4, MΩ: 4 }[e] ?? 4;
      r.skjerm('multimeter', { tekst: over ? '0L' : a ? a.tekst.replace(/[^\d,.\-−]/g, '') || nb(x, d) : nb(x, d), enhet: e, brok: over ? 1 : Math.min(1, Math.round((Math.abs(x) / full) * 80) / 80) });
    };
  },
  spektrofotometer: (r) => (s, a) => { const v = a?.verdi ?? (typeof s.vis === 'number' ? s.vis : null), t = s.modus === 'transmittans'; r.skjerm('spektrofotometer', { tekst: v === null ? '---' : nb(v, t ? 1 : 3), enhet: t ? '%' : 'Abs', nm: Math.round(tall(s.nm, 525)), modus: s.modus, klar: v !== null }); },
  stoppeklokke: (r) => (s, a) => { const t = Math.max(0, tall(a?.verdi, tall(s.tid))), m = Math.floor(t / 60), S = Math.floor(t % 60); r.skjerm('stoppeklokke', { tekst: `${String(m % 100).padStart(2, '0')}:${String(S).padStart(2, '0')}`, enhet: '', hund: String(Math.floor((t * 100) % 100)).padStart(2, '0'), gar: !!s.gar }); },

  stromforsyning: (r) => {
    let u = 0, i = 0, b = 0, visU = 0; const lys = r.egetMat('lys');
    return (s, _a, dt) => {
      const pa = !!s.pa; u = mot(u, tall(s.U, 6) / 15, dt, 0.12); i = mot(i, tall(s.Imaks, 2) / 3, dt, 0.12); b = mot(b, pa ? 1 : 0, dt, 0.05);
      r.drei('knott_u', (140 - u * 280) * G); r.drei('knott_i', (140 - i * 280) * G); r.drei('bryter', (b * 20 - 6) * G);
      const I = pa ? tall(s.I) : 0, gr = I >= tall(s.Imaks, 2) - 1e-3; visU = pa ? tall(s.Uut, tall(s.U, 6)) : 0;
      r.skjerm('stromforsyning_v', { tekst: nb(visU, 1), enhet: 'V', pa }); r.skjerm('stromforsyning_a', { tekst: nb(I, 2), enhet: 'A', pa, grense: gr && pa });
      if (lys) { lys.color.set(pa ? 0xc02015 : 0x5a0f0b); lys.emissive.set(pa ? 0xff2a12 : 0); lys.emissiveIntensity = 0.9; lys.roughness = 0.25; }
    };
  },
  elektrode,
  lyspaere: (r) => {
    const trad = r.egetMat('lys:trad')!, perle = r.egetMat('lys:perle'), skjaer = lysskjaer(0.045), glimt = new Glimt(r, 0, 0.0434, 0, 0.05, [9, 9.5, 11], 0.12), uBrudd = { value: 0 }, F: [number, number, number] = [0, 0, 0], farge = new Color(); let T = 20, rok: boolean | null = null;
    skjaer.position.set(0, 0.0434, 0); r.object.add(skjaer); r.egne.push({ dispose: skjaer.userData.kast as () => void });
    koble(trad, 'brudd', (s) => { s.uniforms.uBrudd = uBrudd; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvX = position.x;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vX; uniform float uBrudd;\nvoid main() { if ( abs( vX - 0.0007 ) < uBrudd ) discard;'); });
    // Fordampet wolfram legger seg som et mørkt speil inni kolben når tråden ryker.
    const sot = new Mesh(new SphereGeometry(0.0066, 24, 12, 0, Math.PI * 2, 0, 1.5), new MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.25, metalness: 0.3, transparent: true, opacity: 0.42, depthWrite: false })); sot.position.y = 0.0436; sot.renderOrder = 1; sot.visible = false; sot.raycast = () => {}; r.object.add(sot); r.egne.push(sot.geometry, sot.material);
    return (s, _a, dt, k) => { // fargen følger temperaturen til glødetråden, og lyset vokser omtrent med T^10
      const R = !!s.rok; if (R && rok === false && dt > 0) glimt.tenn(); rok = R; glimt.oppdater(dt); sot.visible = R; uBrudd.value = R ? 0.0011 : 0;
      const lyser = klem(tall(s.lyser), 0, 1.7), mal = R ? 20 : typeof s.T === 'number' && s.T > 100 ? s.T : lyser > 0 ? 2300 * Math.pow(lyser, 0.13) : 20; T = mot(T, mal, dt, 0.05); const l = R ? 0 : Math.min(1.7, Math.pow((T + 273) / 2600, 10)); sortlegeme(T + 273, F); farge.setRGB(...F);
      trad.color.setRGB(0.12, 0.11, 0.1); trad.emissive.copy(farge); trad.emissiveIntensity = T > 550 ? 900 * l + 6 * klem((T - 550) / 900) ** 2 : 0;
      if (perle) { perle.color.setRGB(0.25, 0.32, 0.5); perle.emissive.copy(farge); perle.emissiveIntensity = l * 1.2; }
      skjaer.visible = l > 0.002; skjaer.material.color.copy(farge).multiplyScalar(5 * Math.pow(l, 0.75)); r.lys = l > 0.01 ? { farge, styrke: l, punkt: [0, 0.0434, 0] } : null;
      const V = storrelsestall(k.storrelse ?? s.storrelse, 2.5); r.trykk('merke:lyspaere_front', V > 8 ? '12 V   0,42 A' : V > 4 ? '6 V   0,25 A' : '2,5 V   0,1 A');
    };
  },
  uvlampe: (r) => { const uv = r.egetMat('lys:uv'), b = r.egetMat('lys:bryter'), flekk = lysskjaer(0.1), skinn = new Color(); let v = 0;
    // Det svake synlige fiolette lyset lampa kaster på benken under seg.
    const plan = new Mesh(new PlaneGeometry(0.34, 0.2), new MeshBasicMaterial({ map: flekk.material.map, blending: AdditiveBlending, depthWrite: false, transparent: true })); plan.rotation.x = -Math.PI / 2; plan.position.y = 0.0012; plan.raycast = () => {};
    plan.material.onBeforeCompile = (p) => { p.fragmentShader = p.fragmentShader.replace('#include <map_fragment>', 'vec2 qs = abs( vMapUv - 0.5 ) * 2.0; diffuseColor.a *= smoothstep( 1.0, 0.25, qs.x ) * smoothstep( 1.0, 0.1, qs.y );'); }; plan.material.customProgramCacheKey = () => 'uvskjaer'; r.object.add(plan); r.egne.push(plan.geometry, plan.material, { dispose: flekk.userData.kast as () => void });
    const glans = benkglans(0.076, [0.088, 0.021]); r.object.add(glans); r.egne.push(glans.geometry, glans.material); for (const m of r.medMat('lys:uv')) m.userData.speil = false;
    return (s, _a, dt) => { const pa = !!s.pa; v = mot(v, pa ? 1 : 0, dt, 0.05); plan.visible = glans.visible = v > 0.01; const kort = String(s.nm) === '254'; r.trykk('trykk:uvlampe', kort ? '254' : '365'); plan.material.color.setRGB(kort ? 0.012 * v : 0.024 * v, kort ? 0.04 * v : 0.004 * v, kort ? 0.12 * v : 0.14 * v); r.lys = v > 0.01 ? { farge: skinn.setRGB(kort ? 0.12 : 0.22, kort ? 0.35 : 0.05, 1), styrke: 0.08 * v, punkt: [0, 0.07, 0] } : null; r.drei('bryter', (6 - v * 20) * G); if (uv) { uv.color.set(0x0a0612); uv.roughness = 0.08; uv.emissive.set(kort ? 0x4f86ff : 0x5a24ff); uv.emissiveIntensity = v * (kort ? 1.7 : 2.6); glans.material.color.copy(uv.emissive).multiplyScalar(uv.emissiveIntensity); } if (b) { b.color.set(pa ? 0x1f8a3a : 0x0c2a14); b.emissive.set(pa ? 0x18ff50 : 0); b.emissiveIntensity = 0.5; b.roughness = 0.25; } }; },
  hoffmannapparat: (r) => {
    // Gassen samles øverst i rørene og presser vannet opp i kula. 50 mL per 307 mm rør.
    const h2 = r.vaeske('vann_h2'), o2 = r.vaeske('vann_o2'), res = r.vaeske('vann_res'), bro = r.vaeske('vann_bro'), A = Math.PI * 0.72 * 0.72, topp = 0.436;
    return (s, _a, _dt, k) => {
      const g = s.rorgass as { pluss?: Record<string, number>; minus?: Record<string, number> } | undefined, sum = (r?: Record<string, number>) => Object.values(r ?? {}).reduce((q, x) => q + x, 0); // byttes polene, samles hydrogenet i det andre røret
      const a = klem(g ? sum(g.minus) : tall(s.H2mL), 0, 50), b = klem(g ? sum(g.pluss) : tall(s.O2mL), 0, 50), l = k.visuell?.lag[0], mi = k.armer?.venstre.lag[0] ?? l, pl = k.armer?.hoyre.lag[0] ?? l;
      // Rundt minuspolen blir løsningen basisk, rundt plusspolen sur, og i midten er den som før.
      for (const [v, q] of [[h2, mi], [o2, pl], [res, l], [bro, l]] as const) v?.mat.settFarge(q?.sigma ?? null, q?.turbiditet, q?.spredfarge); bro?.mat.settEnder(mi ?? null, pl, 0.037);
      h2?.settHoyde(topp - a / A / 100); o2?.settHoyde(topp - b / A / 100); bro?.settHoyde(1); res?.settHoyde(0.45 + Math.min(0.062, Math.pow((a + b + 2) / 100, 0.6) * 0.062)); r.drei('kran_h2', s.kranH2 ? Math.PI / 2 : 0); r.drei('kran_o2', s.kranO2 ? Math.PI / 2 : 0);
    };
  },

  klemme: (r) => { const f = klemAapning(r, 'finger_h', 'finger_v', 'x', 0.0352, 0.045); let d = -1; return (_s, _a, dt, k) => { d = d < 0 ? k.holdt ?? 0.03 : mot(d, k.holdt ?? 0.03, dt, 0.12); f(d); }; },
  byretteklemme: (r) => { const f = klemAapning(r, 'arm_h', 'arm_v', 'z', 0.0131, 0.027); let d = -1; return (_s, _a, dt, k) => { d = d < 0 ? k.holdt ?? 0.012 : mot(d, k.holdt ?? 0.012, dt, 0.12); f(d); }; },

  trakt: (r) => { stilk(r, 0.0615); return filtrering(r, (b, V) => b.scale.setScalar(Math.min(1.35, Math.cbrt(V / 4.6) + 0.12)), 0.009); },
  buchnertrakt: (r) => filtrering(r, (b, V) => { b.scale.y = klem(V / 33, 0.03, 3); }, 0.002),
  liebigkjoler: (r) => { const v = r.vaeske('vann'); let h = 1; return (s, _a, dt) => { h = mot(h, s.vann === false ? 0 : 1, dt, 1.2); v?.settHoyde(h > 0.995 ? 9 : 0.06 + 0.244 * h); r.vis('vann', h > 0.01); }; },
  /** Saltbroen kan være et U-rør med gelé (modellen) eller en strimmel fuktet filterpapir som henger over kantene. */
  saltbro: (r) => {
    if (r.k.storrelse !== 'papir') return () => {}; const L: Mesh[] = []; r.object.traverse((o) => { if (erMesh(o)) L.push(o); }); const m = L[0]; if (!m) return () => {}; for (const o of L.slice(1)) o.visible = false;
    const n = 48, B = 5, geo = new PlaneGeometry(1, 1, n, B), P = geo.getAttribute('position'), R = 0.012, H = 0.0905, X = 0.05, rett = H - R, bue = (Math.PI / 2) * R, topp = 2 * (X - R), S = 2 * rett + 2 * bue + topp, W = 0.007;
    for (let i = 0; i < P.count; i++) {
      let s = (P.getX(i) + 0.5) * S, x = 0, y = 0; const w = P.getY(i) * 2, f = 0.0006 * Math.sin(s * 160 + w * 1.7); // papiret bølger litt
      if (s < rett) { x = -X + f; y = s; } else if ((s -= rett) < bue) { const a = s / R; x = -X + R - R * Math.cos(a); y = rett + R * Math.sin(a); } else if ((s -= bue) < topp) { x = -X + R + s; y = H - 0.0035 * Math.sin((s / topp) * Math.PI); } else if ((s -= topp) < bue) { const a = s / R; x = X - R + R * Math.sin(a); y = rett + R * Math.cos(a); } else { x = X + f; y = rett - (s - bue); }
      P.setXYZ(i, x, y, w * W);
    }
    geo.computeVertexNormals(); const mat = new MeshStandardMaterial({ color: 0xdedbd2, roughness: 0.55, side: DoubleSide }); m.geometry = geo; m.material = mat; m.layers.set(0); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(1); m.castShadow = m.receiveShadow = true; m.visible = true; r.egne.push(geo, mat); return () => {};
  },
  gummipropp: (r) => { const p = r.del('propp'); return (_s, _a, _dt, k) => { if (p && k.holdt) p.scale.set(k.holdt / 0.0295, 1, k.holdt / 0.0295); }; },

  spatel: (r) => { const f = new Fangst(r, 'skje'); return (_s, _a, _dt, k) => f.oppdater(k.visuell); },
  pinsett: (r) => { const f = new Fangst(r, 'spiss'); let v = 0; return (s, _a, dt, k) => { const b = f.oppdater(k.visuell); f.boy(tall(s.boyd, 0)); v = mot(v, b > 0 ? 1 : 0, dt, 0.08); const d = v * (2.3 - Math.min(1.6, b * 260)); r.drei('bein_h', -d * G); r.drei('bein_v', d * G); }; },
  digeltang: (r) => { const f = new Fangst(r, 'spiss'); let v = 0; return (s, _a, dt, k) => { const b = f.oppdater(k.visuell); f.boy(tall(s.boyd, 0)); v = mot(v, b > 0 ? Math.min(6, Math.atan(b / 2 / 0.078) / G) : 2, dt, 0.1); r.drei('arm_h', -v * G); r.drei('arm_v', v * G); }; },
  flammetrad: (r) => {
    const f = new Fangst(r, 'perle'), m = r.egetMat('glod'), u = m && glodmateriale(m); let T = 0;
    return (s, _a, dt, k) => { f.oppdater(k.visuell); T = mot(T, tall(s.T, tall(k.visuell?.T, 20)), dt, 0.35); if (u) u.value = klem((T - 520) / 700); };
  },
  magnet: (r) => { const j = new Jernspon(r); return (_s, _a, _dt, k) => j.oppdater(k.visuell); },
  drapeteller: (r) => { const v = r.vaeske('vaeske'); return (_s, _a, _dt, k) => v?.sett(volum(k), k.visuell); },
  sproyteflaske: (r) => { const v = r.vaeske('vaeske'); return (_s, _a, _dt, k) => v?.sett(k.visuell === undefined ? 400 : volum(k), k.visuell); },
  pipette: (r) => { ringmerke(r);
    const v = { 10: r.vaeske('vaeske10'), 25: r.vaeske('vaeske25') };
    return (_s, _a, _dt, k) => { const n = String(k.storrelse ?? '25').startsWith('1') ? 10 : 25; for (const q of [10, 25] as const) { r.vis('glass' + q, q === n); r.vis('vaeske' + q, q === n); } v[n]?.sett(volum(k), k.visuell); };
  },

  fyrstikk: (r) => brann(r, 0.0468, 0.004, 0.034), treflis: (r) => brann(r, 0.155, 0.006, 0.085),
  lighter: (r) => { let v = 0; return (s, _a, dt) => { v = mot(v, s.tent || s.gass ? 1 : 0, dt, 0.05); r.drei('avtrekker', v * 14 * G); }; },
  telys: (r) => lys(r, 0.0205, 14), stearinlys: (r) => lys(r, 0.171, 60),
  alkoholbrenner: (r) => { const f = lys(r, 0.083, 90), v = r.vaeske('vaeske'); return (s, a, dt, k) => { f(s, a, dt, k); v?.sett(tall(s.brenselG, 60) / 0.79, null); }; },

  lakmuspapir: (r) => papir(r, (s, k) => ((s.variant ?? k.storrelse ?? 'blått') === 'rødt' ? '#dd929c' : '#7d92c9')), phpapir: (r) => papir(r, () => '#e3bd62'),
  kromatografipapir: (r) => { const f = new Kromatogram(r, 'kromatogram:papir', '#f4f1e8'); return (s) => f.tegn(s); }, tlcplate: (r) => { const f = new Kromatogram(r, 'kromatogram:tlc', '#f3f4f2', '#4be06a'); let u = 0; return (s, _a, dt, k) => { u = mot(u, k.uv ?? 0, dt, 0.08); f.tegn(s, u); }; },
};

/** Stilken står nede i kolben og må ligge på samme lag som annet som stikkes ned i glass, mens kjeglen bryter bakgrunnen. Glasset deles i høyden y (m). */
function stilk(r: Rigg, y: number): void {
  const ms: Mesh<BufferGeometry, MeshStandardMaterial>[] = []; r.object.traverse((o) => { if (o instanceof Mesh && (o.material as MeshStandardMaterial).name.startsWith('glass')) ms.push(o); }); if (!ms.length) return;
  const klipp = (m: MeshStandardMaterial, over: boolean) => koble(m, 'klipp' + over, (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vKl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKl = position.y;'); s.fragmentShader = s.fragmentShader.replace('void main() {', `varying float vKl;\nvoid main() { if ( vKl ${over ? '<' : '>'} ${y.toFixed(4)} ) discard;`); });
  const over = utstyrsglass({ bryt: true }), ned = utstyrsglass(); over.name = ned.name = 'glass'; klipp(over, true); klipp(ned, false); r.egne.push(over, ned);
  for (const m of ms) { m.material = over; const n = new Mesh(m.geometry, ned); n.name = 'stilk'; n.raycast = () => {}; n.renderOrder = 1; m.add(n); }
}
/** Filterpapir, væske og bunnfall i en trakt. Papiret blir vått opp til litt over flaten, og flekken tar farge av løsningen og blir igjen. */
function filtrering(r: Rigg, form: (b: Object3D, V: number) => void, sug: number): Oppdater {
  const v = r.vaeske('vaeske'), b = r.del('bunnfall'), fast = r.egetMat('pulver'), p = r.egetMat('papir'), f = filtermateriale([p, fast].filter((m): m is MeshStandardMaterial => !!m)), y = new Vector3(), ren = new Vector3(0.004, 0.0015, 0.001); let vaat = 0, h = -1, gult = 0, mest = 0;
  return (s, _a, dt, k) => {
    const papir = s.filterpapir !== false, V = volum(k), F = faststoff(k), R = papir ? (s.filterrest as { farge: number[]; dekning: number; mL: number } | undefined) : undefined;
    if (!R) mest = 0; else if (R.mL > mest) { mest = R.mL; h = Math.max(h, (v?.sett(mest) ?? 0) + 0.6 * sug); }
    const n = v?.sett(V, k.visuell) ?? 0, y0 = y.setFromMatrixPosition(r.object.matrixWorld).y, lag = k.visuell?.lag.at(-1); r.vis('filterpapir', papir); if (v) v.mat.flate.value = papir ? 1 : 0;
    if (!papir) { vaat = 0; h = -1; f.flekk.set(0, 0, 0); }
    if (V > 0.2) { const mal = n + sug; h = h < 0 ? n : Math.max(h, mot(h, mal, dt, 2.5)); vaat = 1; f.sigma.set(...(lag?.sigma ?? ren.toArray())); f.flekk.lerp(f.sigma, gult ? 1 - Math.exp(-dt / 5) : 1); gult = 1; } else vaat = mot(vaat, 0, dt, 90);
    f.niva.value = V > 0.05 && papir ? y0 + n : -1; f.front.value = h < 0 ? -1 : y0 + h; f.vaat.value = vaat;
    f.belegg.w = mot(f.belegg.w, R?.dekning ?? 0, papir ? dt : 1e3, 1.5); if (R) f.belegg.set(R.farge[0], R.farge[1], R.farge[2], f.belegg.w);
    if (b) { b.visible = F.V > 0.02; form(b, F.V); } if (fast) fast.color.setRGB(...F.farge);
  };
}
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
