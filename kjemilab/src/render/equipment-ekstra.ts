/** Oppførselen til utstyret i utstyr-ekstra.glb. Feltene er de i docs/UTSTYR.md, «Tilstand grafikken leser». */
import { AdditiveBlending, Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, type IUniform, type Object3D } from 'three';
import type { RGB, VesselVisual } from '../chem/types.ts';
import { brennbart } from '../lab/catalog-ekstra.ts';
import { METALL } from './equipment-elektrode.ts';
import { lysskjaer, utstyrsglass } from './equipment-glass.ts';
import { G, glatt, klem, mot, nb, slump, tall, type Oppforsel } from './equipment-hjelp.ts';
import { koble } from './equipment-material.ts';
import type { Rigg, Tilstand } from './equipment.ts';

// ---------------------------------------------------------------- kapillarrør

/** Stoffet i et kapillarrør, slik både røret og lupa på smeltepunktapparatet tegner det. */
export interface Prove { /** Høyden på stoffet som pulver, mm. */ mm: number; /** Andel som er smeltet, 0–1. */ smelt: number; fuktig: boolean; farge: RGB; /** Fargen på den klare smelten. */ klar: RGB }
/** Tverrsnittet innvendig er 1,06 mm². */
const TVERR = 0.0106;
/** state.mm, .smelt, .tilstand og .farge går foran. Ellers regnes alt ut av innholdet: fast stoff og smelte. */
export function kapillarprove(s: Tilstand, v?: VesselVisual | null): Prove | null {
  const F = (v?.faste ?? []).reduce((a, f) => a + f.volum, 0), V = (v?.lag ?? []).reduce((a, l) => a + l.volume, 0), mm = typeof s.mm === 'number' ? s.mm : ((F + V) / TVERR) * 10; if (mm < 0.05) return null;
  const T: Record<string, number> = { fast: 0, fuktig: 0.05, halv: 0.5, smeltet: 1 }, smelt = klem(typeof s.smelt === 'number' ? s.smelt : typeof s.tilstand === 'string' ? T[s.tilstand] ?? 0 : F + V > 0 ? V / (F + V) : 0);
  const farge: RGB = [0.86, 0.86, 0.84]; if (typeof s.farge === 'string') new Color(s.farge).toArray(farge); else if (Array.isArray(s.farge)) farge.splice(0, 3, ...(s.farge as RGB)); else if (F > 0) for (let i = 0; i < 3; i++) farge[i] = v!.faste.reduce((a, f) => a + f.farge[i] * f.volum, 0) / F;
  const l = v?.lag.at(-1); // smelten i et rør på 1 mm er nesten fargeløs om ikke stoffet er sterkt farget
  const klar: RGB = l && typeof s.farge !== 'string' ? [0, 1, 2].map((i) => 0.95 * Math.exp(-0.2 * l.sigma[i])) as RGB : farge.map((x) => 0.4 + 0.6 * Math.pow(x, 0.8)) as RGB;
  return { mm: Math.min(mm, 60), smelt, fuktig: smelt > 0.004 && smelt < 0.35, farge, klar };
}
const kapillarror: Oppforsel = (r) => {
  const fast = r.del('fast') as Mesh | undefined, smelte = r.del('smelte') as Mesh | undefined, mf = r.egetMat('stoff:fast'), ms = smelte ? utstyrsglass({ massiv: true }) : undefined; if (smelte && ms) { smelte.traverse((o) => { if (o instanceof Mesh) { o.material = ms; o.castShadow = false; o.renderOrder = 1; } }); r.egne.push(ms); }
  return (s, _a, _dt, k) => {
    const p = kapillarprove(s, k.visuell); if (fast) fast.visible = !!p && p.smelt < 0.97; if (smelte) smelte.visible = !!p && p.smelt > 0.08; if (!p) return;
    const hF = Math.max(0.05, p.mm * (1 - p.smelt)), hS = Math.max(0.05, p.mm * (1 - 0.32 * p.smelt)); if (fast) { fast.scale.set(p.fuktig ? 0.88 : 1, hF, p.fuktig ? 0.88 : 1); } if (smelte) smelte.scale.y = hS;
    if (mf) { mf.color.setRGB(...p.farge); if (p.fuktig) mf.color.multiplyScalar(0.72); mf.roughness = p.fuktig ? 0.35 : 0.9; } if (ms) ms.color.setRGB(...p.klar);
  };
};
const TOMME = [null, null, null];
const smeltepunktapparat: Oppforsel = (r) => {
  const b = r.egetMat('lys:bryter'), l = r.egetMat('lys:varme'); let v = -60 * G;
  return (s, _a, dt, k) => {
    const pa = !!s.pa, T = tall(s.T, 20), kjor = pa && !!s.kjor, i = Math.max(0, ['1', '2', '5', '10'].indexOf(String(s.fart ?? 2))), varm = pa && (kjor || T < tall(s.start, 100) - 0.5); v = mot(v, (-60 + i * 40) * G, dt, 0.06); r.drei('fart', -v); r.drei('bryter', pa ? 9 * G : -9 * G);
    r.skjerm('smeltepunkt', { tekst: nb(T, 1), enhet: '°C', pa, kjor, start: tall(s.start, 100), fart: String(s.fart ?? 2) }); r.skjerm('smeltelupe', { tekst: '', enhet: '', pa, prover: k.prover ?? (s.prover as Prove[]) ?? TOMME }); const m = r.skjermMat('smeltelupe'); if (m) m.emissiveIntensity = pa ? 1.15 : 0.7;
    lampe(b, pa, 0x18ff50, 0x1f8a3a); lampe(l, varm, 0xff2a10, 0x8a1f14);
  };
};
function lampe(m: MeshStandardMaterial | undefined, pa: boolean, lys: number, farge: number): void { if (!m) return; m.color.set(farge).multiplyScalar(pa ? 1 : 0.35); m.emissive.set(pa ? lys : 0); m.emissiveIntensity = 0.7; m.roughness = 0.25; }

// ---------------------------------------------------------------- fotosyntese

const _m = new Matrix4();
/** Boblene slipper fra snittflaten, én om gangen, og stiger til flaten. state.bobler = antall per minutt, state.helse 1 = frisk, 0 = brun. */
const vannplante: Oppforsel = (r) => {
  const y0 = 0.0723, N = 40, mat = utstyrsglass({ massiv: true }), geo = new SphereGeometry(1, 10, 8), B = new InstancedMesh(geo, mat, N); B.count = 0; B.frustumCulled = false; B.raycast = () => {}; B.castShadow = false; B.renderOrder = 1; B.name = 'bobler'; r.object.add(B); r.egne.push(geo, mat, B);
  const blad = r.egetMat('plante'), frisk = blad?.color.clone(), visen = new Color('#6d5a2e'), L: { y: number; x: number; r: number; f: number }[] = []; let fase = 0, nr = 0, helse = -1;
  return (s, _a, dt, k) => {
    const h = klem(tall(s.helse, 1)); if (blad && h !== helse) { helse = h; blad.color.copy(visen).lerp(frisk!, h); }
    const under = k.flate != null && k.flate > y0 + 0.001, rate = under ? klem(tall(s.bobler), 0, 240) / 60 : 0; fase += Math.min(dt, 0.1) * rate;
    if (fase >= 1) { fase -= 1; nr++; if (L.length < N - 1) L.push({ y: y0 + 0.0007, x: 0, r: 0.0006 + 0.0003 * slump(nr), f: slump(nr + 77) * 6.3 }); }
    for (const b of L) b.y += dt * (0.075 + 55 * b.r); while (L.length && (!under || L[0].y > k.flate! - 0.0005)) L.shift();
    let n = 0; for (const b of L) { const u = (b.y - y0) * 130 + b.f; _m.makeScale(b.r, b.r * 0.9, b.r).setPosition(Math.sin(u) * 0.0009, b.y, Math.cos(u) * 0.0009); B.setMatrixAt(n++, _m); }
    if (rate > 0) { const g = 0.0008 * Math.cbrt(fase); _m.makeScale(g, g, g).setPosition(0, y0 + g * 0.8, 0); B.setMatrixAt(n++, _m); } B.count = n; B.instanceMatrix.needsUpdate = true;
  };
};
/** Lyskjegla fra hodet: lampeglasset, et mykt skjær på benken og en punktlyskilde i scenen. */
const plantelampe: Oppforsel = (r) => {
  const glass = r.egetMat('lys:plante'), b = r.egetMat('lys:bryter'), hode = r.del('overdel'), skjaer = lysskjaer(0.09), lys = r.anker('lys')!, plan = new Mesh(new PlaneGeometry(0.62, 0.46), new MeshBasicMaterial({ map: skjaer.material.map, blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: true }));
  // Midten av lyskjegla treffer benken 0,40 m foran hodet. Skjæret følger hodet når det svinges.
  plan.rotation.x = -Math.PI / 2; plan.position.set(0.36, 0.0013, 0); plan.raycast = () => {}; plan.material.onBeforeCompile = (p) => { p.fragmentShader = p.fragmentShader.replace('#include <map_fragment>', 'vec2 qs = ( vMapUv - vec2( 0.42, 0.5 ) ) * vec2( 2.0, 2.2 ); float ls = dot( qs, qs ); diffuseColor.a *= exp( - 3.4 * ls ) * smoothstep( 1.0, 0.55, ls );'); }; r.egne.push(plan.geometry, plan.material, { dispose: skjaer.userData.kast as () => void }); hode?.add(plan);
  const farge = new Color(1, 0.955, 0.88), P = lys.position.clone(), RT = lys.quaternion.clone(); let v = 0, sving = -1;
  return (s, _a, dt) => {
    v = mot(v, s.pa ? klem(tall(s.lysstyrke, 1), 0.05, 1) : 0, dt, 0.05); const m = s.retning === 'venstre' ? Math.PI : 0; sving = sving < 0 ? m : mot(sving, m, dt, 0.22); r.drei('overdel', sving); r.drei('dimmer', (135 - 270 * klem(tall(s.lysstyrke, 1))) * G);
    lys.position.copy(P).applyAxisAngle(OPP, sving); lys.quaternion.setFromAxisAngle(OPP, sving).multiply(RT); if (glass) { glass.color.set(0xd9dad6); glass.roughness = 0.35; glass.emissive.copy(farge); glass.emissiveIntensity = v * 9; } plan.visible = v > 0.01; plan.material.color.setRGB(farge.r, farge.g, farge.b).multiplyScalar(0.2 * v);
    lampe(b, !!s.pa, 0x40a0ff, 0x2a5f8a); const q = lys.position; r.lys = v > 0.01 ? { farge, styrke: 1.5 * v, punkt: [q.x + Math.cos(sving) * 0.03, q.y - 0.016, q.z - Math.sin(sving) * 0.03] } : null;
  };
};
const OPP = { x: 0, y: 1, z: 0 } as unknown as import('three').Vector3;

// ---------------------------------------------------------------- mat som brenner

interface Matmat { mat: MeshStandardMaterial; u: { uKull: IUniform<number>; uGlo: IUniform<number>; uTid: IUniform<number>; uKrymp: IUniform<number> } }
/** Bruning og kull brer seg fra undersiden og kanten, glørne ligger i overgangen, og biten krymper og blir knudrete. */
function matmateriale(base: MeshStandardMaterial): Matmat {
  const m = base.clone(), u = { uKull: { value: 0 }, uGlo: { value: 0 }, uTid: { value: 0 }, uKrymp: { value: 0 } }; m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.userData = { ...base.userData };
  const stoy = /* glsl */`float hm( vec3 p ){ return fract( sin( dot( floor( p ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ); }
    float sm( vec3 p ){ vec3 f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); float v = 0.0; for ( int i = 0; i < 8; i ++ ) { vec3 o = vec3( i & 1, ( i >> 1 ) & 1, i >> 2 ), w = mix( 1.0 - f, f, o ); v += hm( p + o ) * w.x * w.y * w.z; } return v; }`;
  koble(m, 'mat', (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vMt; uniform float uKrymp;\n${stoy}`).replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      vMt = position; transformed += ( vec3( sm( position * 520.0 ), sm( position * 520.0 + 9.3 ), sm( position * 520.0 + 17.7 ) ) - 0.5 ) * 0.0017 * uKrymp; transformed.xz *= 1.0 - 0.16 * uKrymp; transformed.y *= 1.0 - 0.22 * uKrymp;`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vMt; uniform float uKull, uGlo, uTid;\n${stoy}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float nk = 0.62 * sm( vMt * 260.0 ) + 0.38 * sm( vMt * 900.0 ), dk = uKull * 1.75 - 0.25 - nk * 0.85 - clamp( vMt.y * 38.0, 0.0, 0.45 );
        float brunet = smoothstep( -0.42, 0.02, dk ), kull = smoothstep( -0.06, 0.10, dk );
        diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.34, 0.17, 0.07 ), brunet ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.012, 0.011, 0.011 ) * ( 0.5 + 1.3 * sm( vMt * 2400.0 ) ), kull );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.28, brunet * ( 1.0 - kull ) ); roughnessFactor = mix( roughnessFactor, 0.93, kull );')
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        float pu = 0.4 + 1.2 * sm( vMt * 700.0 + vec3( 0.0, - uTid * 0.8, uTid * 0.6 ) ), gm = uGlo * kull * smoothstep( 0.46, 0.20, nk + 0.10 * dk ) * pu; totalEmissiveRadiance += vec3( 1.0, 0.13 + 0.16 * gm, 0.015 ) * gm * 1.9;`);
  }); return { mat: m, u };
}
const SORTER = ['cashewnott', 'peanott', 'potetgull', 'knekkebrod'];
const mat: Oppforsel = (r) => {
  const M = new Map<string, Matmat>(), deler = SORTER.map((n) => r.del(n)); r.object.traverse((o) => { if (!(o instanceof Mesh)) return; const n = (o.material as MeshStandardMaterial).name; if (!n.startsWith('mat')) return; let m = M.get(n); if (!m) { M.set(n, (m = matmateriale(o.material as MeshStandardMaterial))); m.mat.name = n; r.egne.push(m.mat); } o.material = m.mat; });
  const fl = r.anker('flamme'), hoy: Record<string, number> = { cashewnott: 0.0055, peanott: 0.0085, potetgull: 0.008, knekkebrod: 0.007 }; let g = 0, t = 0, kull = -1;
  return (s, _a, dt, k) => {
    const sort = SORTER.includes(k.storrelse ?? '') ? k.storrelse! : 'cashewnott'; deler.forEach((d, i) => { if (d) d.visible = SORTER[i] === sort; }); if (fl) fl.position.y = hoy[sort]; t += dt;
    const rest = klem(typeof s.rest === 'number' ? s.rest : typeof s.brenselG === 'number' ? s.brenselG / brennbart(sort) : 1), brent = 1 - rest, mal = Math.max(s.tent || s.glor ? 0.2 : 0, brent > 1e-3 ? 0.18 + 0.82 * Math.pow(brent, 0.6) : 0); kull = kull < 0 ? mal : mot(kull, mal, dt, 1.2);
    g = mot(g, s.tent ? 0.7 : s.glor ? 1.3 : 0, dt, s.tent || s.glor ? 0.3 : 2.2); for (const m of M.values()) { m.u.uKull.value = kull; m.u.uGlo.value = g; m.u.uTid.value = t; m.u.uKrymp.value = glatt(0.15, 1, brent); }
  };
};

// ---------------------------------------------------------------- resten

const STOFF: Record<string, string> = { Cu: 'Kobber', Zn: 'Sink', C: 'Grafitt', Pt: 'Platina', Fe: 'Jern', Ag: 'Sølv', Pb: 'Bly', Ni: 'Nikkel', Mg: 'Magnesium', Al: 'Aluminium' };
const metallstrimmel: Oppforsel = (r) => { const m = r.egetMat('el'), g = new Color(1, 0.13, 0.01); return (s) => { const n = String(s.sub ?? 'Cu'), [f, ru, me] = METALL[n] ?? METALL.Cu; if (m) { m.color.setRGB(...f); m.roughness = ru; m.metalness = me; const T = tall(s.T, 20), h = glatt(520, 1100, T); m.emissive.copy(g); m.emissiveIntensity = h * h * 5; } r.trykk('merke:metallstrimmel_topp', STOFF[n] ?? n); }; };

const torkeskap: Oppforsel = (r) => { const b = r.egetMat('lys:bryter'); let d = -1, ut = 0; return (s, _a, dt) => { const pa = !!s.pa, T = tall(s.T, 20), m = s.dor ? 1 : 0; d = d < 0 ? m : mot(d, m, dt, 0.28); r.drei('dor', -d * 108 * G); r.drei('bryter', pa ? 9 * G : -9 * G); lampe(b, pa, 0x18ff50, 0x1f8a3a); ut = Math.round(T); r.skjerm('torkeskap', { tekst: String(ut), enhet: '°C', pa, mal: Math.round(tall(s.mal, 105)), varmer: pa && T < tall(s.mal, 105) - 0.5 }); }; };

/** Lokket skyves til siden og legges med knotten opp på benken bak til høyre. Silikagelen går fra oransje til grønn. */
const eksikkator: Oppforsel = (r) => {
  const l = r.del('lokk'), g = r.egetMat('torkemiddel'), torr = new Color('#e27a1c'), vaat = new Color('#24523a'); let v = -1; const p0 = l?.position.clone();
  return (s, _a, dt) => { const m = s.lokk === false ? 1 : 0; v = v < 0 ? m : mot(v, m, dt, 0.22); if (l && p0) { const h = Math.sin(Math.PI * klem(v)) * 0.05; l.position.set(p0.x + 0.115 * v, p0.y * (1 - glatt(0.35, 1, v)) + h, p0.z - 0.175 * v); } g?.color.copy(vaat).lerp(torr, klem(tall(s.torkemiddel, 1))); };
};
const analysevekt: Oppforsel = (r) => { let sist = '', ro = 0, d = -1; const D = r.del('dor') as Object3D | undefined, z0 = D?.position.z ?? 0; return (s, a, dt) => { const m = s.dor ? 1 : 0; d = d < 0 ? m : mot(d, m, dt, 0.2); if (D) D.position.z = z0 - 0.118 * d; const t = a?.tekst ?? nb(tall(s.vis), 3); ro = t === sist ? ro + dt : 0; sist = t; r.skjerm('analysevekt', { tekst: t.replace(/[^\d,.\-−]/g, '') || '-----', enhet: a?.enhet ?? 'g', stabil: !s.dor && (ro > 0.8 || dt === 0), netto: Math.abs(tall(s.tara)) > 0.0004, dor: !!s.dor }); }; };

export const EKSTRA: Record<string, Oppforsel> = { smeltepunktapparat, kapillarror, vannplante, plantelampe, mat, metallstrimmel, torkeskap, eksikkator, analysevekt };
export type { Rigg };
