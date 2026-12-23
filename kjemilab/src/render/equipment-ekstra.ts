/** Oppførselen til utstyret i utstyr-ekstra.glb. Feltene er de i docs/UTSTYR.md, «Tilstand grafikken leser». */
import { AdditiveBlending, Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, type IUniform, type Object3D } from 'three';
import type { RGB, VesselVisual } from '../chem/types.ts';
import { brennbart } from '../lab/catalog-ekstra.ts';
import { METALL } from './equipment-elektrode.ts';
import { lysskjaer, utstyrsglass } from './equipment-glass.ts';
import { G, glatt, klem, mot, nb, tall, type Oppforsel } from './equipment-hjelp.ts';
import { koble } from './equipment-material.ts';
import { settGlod } from './equipment-strom.ts';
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

/** state.helse 1 = frisk, 0 = brun. Boblene (state.bobler per minutt) stiger fra ankeret `boble` og tegnes av scene/effekter.ts. */
const vannplante: Oppforsel = (r) => {
  const blad = r.egetMat('plante'), frisk = blad?.color.clone(), visen = new Color('#6d5a2e'); let helse = -1;
  return (s) => { const h = klem(tall(s.helse, 1)); if (blad && h !== helse) { helse = h; blad.color.copy(visen).lerp(frisk!, h); } };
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
const STOY = /* glsl */`float hm( vec3 p ){ return fract( sin( dot( floor( p ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ); }
  float sm( vec3 p ){ vec3 f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); float v = 0.0; for ( int i = 0; i < 8; i ++ ) { vec3 o = vec3( i & 1, ( i >> 1 ) & 1, i >> 2 ), w = mix( 1.0 - f, f, o ); v += hm( p + o ) * w.x * w.y * w.z; } return v; }`;
/** Overflaten på hver sort. c = farge, ru = ruhet, h = høyde i m (gir relieff), vMt = plassen på biten i m, vMn = retningen ut fra flaten. */
const FLATE: Record<string, string> = {
  // Kremhvit med svake langsgående riller og varmere felter etter lett risting.
  'mat:cashew': /* glsl */`float a = sm( vMt * 190.0 ), b = sm( vMt * 620.0 ), e = sm( vMt * 2600.0 ); c *= mix( vec3( 1.0, 0.99, 0.95 ), vec3( 0.86, 0.72, 0.50 ), smoothstep( 0.45, 0.85, a ) * 0.65 ); c *= 0.94 + 0.08 * b + 0.05 * e;
    h = 0.00010 * b + 0.000018 * e + 0.00016 * a; ru = mix( 0.42, 0.62, b );`,
  // Tynne, mørkere årer på langs av kjernen, slik de står igjen når skinnet er av.
  'mat:peanott': /* glsl */`float v = atan( vMt.z, vMt.y - 0.0045 ), a = sm( vMt * 260.0 ), aa = abs( sm( vec3( cos( v ) * 3.4 + 5.0, sin( v ) * 3.4 + 5.0, vMt.x * 24.0 ) + 0.10 * a ) - 0.5 ), ar = ( 1.0 - smoothstep( 0.0, 0.07, aa ) ) * smoothstep( 0.35, 0.6, sm( vMt * 170.0 + 3.0 ) ), e = sm( vMt * 2400.0 );
    c *= mix( vec3( 1.0 ), vec3( 0.80, 0.62, 0.40 ), smoothstep( 0.35, 0.8, a ) * 0.6 ); c *= 1.0 - 0.14 * ar; c *= 0.95 + 0.08 * e; h = - 0.000035 * ar + 0.000014 * e + 0.00010 * a; ru = 0.46 + 0.16 * a;`,
  // Tynn, gyllen skive: små blærer, brune prikker, fettblanke felter.
  'mat:potetgull': /* glsl */`float a = sm( vMt * 150.0 + 4.0 ), b = sm( vMt * 520.0 ), d = sm( vMt * 1150.0 + 7.0 ), e = sm( vMt * 3200.0 ); c *= mix( vec3( 1.0 ), vec3( 0.90, 0.72, 0.38 ), smoothstep( 0.5, 0.9, a ) ); c *= 0.90 + 0.18 * b;
    float pr = smoothstep( 0.74, 0.90, d ) * smoothstep( 0.35, 0.7, a ); c *= mix( vec3( 1.0 ), vec3( 0.62, 0.36, 0.14 ), pr * 0.8 ); h = 0.00022 * smoothstep( 0.35, 0.85, b ) + 0.00007 * d + 0.000012 * e; ru = mix( 0.30, 0.62, smoothstep( 0.35, 0.65, sm( vMt * 330.0 + 2.0 ) ) );`,
  // Grovt rugmel: lyse melrester på toppene, mørke kliflak, og åpne porer der brødet er brukket.
  'mat:knekkebrod': /* glsl */`float a = sm( vMt * 240.0 ), b = sm( vMt * 900.0 ), e = sm( vMt * 2800.0 ), kl = smoothstep( 0.68, 0.80, sm( vec3( vMt.x, vMt.y * 1.6, vMt.z ) * 1900.0 + 5.0 ) ), side = 1.0 - smoothstep( 0.25, 0.7, abs( vMn.y ) );
    vec3 pw = vMt + 0.0011 * vec3( a, b, e ) + 0.0005 * sm( vMt * 1700.0 + 3.0 ); float por = side * max( smoothstep( 0.52, 0.74, sm( pw * vec3( 800.0, 1500.0, 800.0 ) + 9.0 ) ), 0.8 * smoothstep( 0.56, 0.76, sm( pw * vec3( 430.0, 820.0, 430.0 ) + 31.0 ) ) ), mel = smoothstep( 0.0054, 0.0068, vMt.y ) * smoothstep( 0.35, 0.85, sm( vMt * 1500.0 + 13.0 ) ) * ( 1.0 - side );
    c *= mix( vec3( 0.74, 0.66, 0.56 ), vec3( 1.02 ), smoothstep( 0.0046, 0.0068, vMt.y + 0.0012 * ( a - 0.5 ) + 0.002 * side ) ); c *= 0.80 + 0.20 * a + 0.20 * e; c = mix( c, vec3( 0.62, 0.50, 0.35 ), mel * 0.38 ); c *= mix( vec3( 1.0 ), vec3( 0.42, 0.28, 0.17 ), kl * 0.7 ); c *= 1.0 - 0.55 * por; h = 0.00016 * b + 0.00005 * e - 0.00040 * por + 0.0001 * a; ru = 0.93;`,
};
/** Bruning og kull brer seg fra undersiden og kanten, glørne ligger i sprekkene, og biten krymper og blir knudrete. Når glørne dør, blir det igjen litt grå aske. */
function matmateriale(base: MeshStandardMaterial): Matmat {
  const m = base.clone(), u = { uKull: { value: 0 }, uGlo: { value: 0 }, uTid: { value: 0 }, uKrymp: { value: 0 } }; m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.userData = { ...base.userData };
  koble(m, base.name in FLATE ? base.name : 'mat', (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vMt, vMn; uniform float uKrymp;\n${STOY}`).replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      vMt = position; vMn = normal; transformed += ( vec3( sm( position * 520.0 ), sm( position * 520.0 + 9.3 ), sm( position * 520.0 + 17.7 ) ) - 0.5 ) * 0.0017 * uKrymp; transformed.xz *= 1.0 - 0.16 * uKrymp; transformed.y *= 1.0 - 0.22 * uKrymp;`);
    // Materialet har egen kode for ruhet og normal (se detaljer()), så ruheten settes rett før metall og relieffet rett før lyset.
    s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`varying vec3 vMt, vMn; uniform float uKull, uGlo, uTid, uKrymp;\n${STOY}
      vec3 relieff( vec3 p, vec3 N, float h, float f ){ vec3 X = dFdx( p ), Y = dFdy( p ), A = cross( Y, N ), B = cross( N, X ); float d = dot( X, A ) * f; vec3 g = sign( d ) * ( dFdx( h ) * A + dFdy( h ) * B ); return normalize( abs( d ) * N - g ); }
      float mRu, mH, mKull, mBrun, mSprekk;
      void main() {`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        { vec3 c = diffuseColor.rgb; float ru = 0.5, h = 0.0; ${FLATE[base.name] ?? ''} diffuseColor.rgb = c; mRu = ru; mH = h; }
        vec3 mq = vMt + 0.0022 * ( vec3( sm( vMt * 330.0 ), sm( vMt * 330.0 + 5.3 ), sm( vMt * 330.0 + 9.1 ) ) - 0.5 );
        float nk = 0.50 * sm( mq * 250.0 ) + 0.30 * sm( mq * 640.0 + 2.0 ) + 0.20 * sm( mq * 1500.0 ), dk = uKull * 1.75 - 0.25 - nk * 0.85 - clamp( vMt.y * 38.0, 0.0, 0.45 ), kn = sm( vMt * 2400.0 );
        mBrun = smoothstep( -0.42, 0.02, dk ); mKull = smoothstep( -0.08, 0.12, dk );
        // Kullet sprekker opp. Glørne ligger som rødglødende felter under skorpa, lysest i sprekkene.
        float s1 = abs( sm( mq * 520.0 + 3.0 ) - 0.5 ); mSprekk = ( 1.0 - smoothstep( 0.0, 0.10, s1 ) ) * smoothstep( 0.35, 0.65, sm( mq * 800.0 + 17.0 ) ) * mKull;
        diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.34, 0.17, 0.07 ), mBrun ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.017, 0.0155, 0.015 ) * ( 0.45 + 1.4 * kn ), mKull );
        float aske = mKull * smoothstep( 0.72, 1.0, uKrymp ) * smoothstep( 0.42, 0.90, 0.55 * sm( mq * 700.0 + 21.0 ) + 0.25 * sm( mq * 260.0 + 4.0 ) + 0.25 * kn ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.15, 0.143, 0.135 ), aske * 0.65 );
        mH = mix( mH, 0.00016 * kn + 0.00040 * nk - 0.00022 * mSprekk, mKull );`)
      .replace('#include <metalnessmap_fragment>', 'roughnessFactor = mix( mix( mRu, 0.34, mBrun * 0.8 ), 0.97, mKull );\n#include <metalnessmap_fragment>')
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        normal = relieff( - vViewPosition, normal, mH, faceDirection );
        float pu = 0.55 + 0.9 * sm( vMt * 420.0 + vec3( 0.0, - uTid * 0.8, uTid * 0.6 ) ), felt = smoothstep( 0.40, 0.72, 0.65 * sm( vMt * 230.0 + vec3( uTid * 0.05 ) ) + 0.35 * sm( vMt * 620.0 + 13.0 ) ), skorpe = smoothstep( 0.30, 0.75, sm( vMt * 1250.0 + 8.0 ) ), gm = uGlo * mKull * felt * pu * ( 0.10 + 0.55 * skorpe + 0.75 * mSprekk );
        totalEmissiveRadiance += vec3( 1.0, 0.045 + 0.20 * min( gm, 1.0 ), 0.004 ) * gm * 1.5;`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 *= 1.0 - 0.8 * mKull;');
  }); return { mat: m, u };
}
const SORTER = ['cashewnott', 'peanott', 'potetgull', 'knekkebrod'];
const mat: Oppforsel = (r) => {
  const M = new Map<string, Matmat>(), deler = SORTER.map((n) => r.del(n)); r.object.traverse((o) => { if (!(o instanceof Mesh)) return; const n = (o.material as MeshStandardMaterial).name; if (!n.startsWith('mat')) return; let m = M.get(n); if (!m) { M.set(n, (m = matmateriale(o.material as MeshStandardMaterial))); m.mat.name = n; r.egne.push(m.mat); } o.material = m.mat; });
  let g = 0, t = 0, kull = -1;
  return (s, _a, dt, k) => {
    const sort = SORTER.includes(k.storrelse ?? '') ? k.storrelse! : 'cashewnott'; deler.forEach((d, i) => { if (d) d.visible = SORTER[i] === sort; }); t += dt;
    const rest = klem(typeof s.brenselG === 'number' ? s.brenselG / brennbart(sort) : tall(s.rest, 1)), brent = 1 - rest, mal = Math.max(s.tent || s.glor ? 0.2 : 0, brent > 1e-3 ? 0.18 + 0.82 * Math.pow(brent, 0.6) : 0); kull = kull < 0 ? mal : mot(kull, mal, dt, 1.2);
    g = mot(g, s.tent ? 0.45 : s.glor ? 1.3 : 0, dt, s.tent || s.glor ? 0.3 : 2.2); for (const m of M.values()) { m.u.uKull.value = kull; m.u.uGlo.value = g; m.u.uTid.value = t; m.u.uKrymp.value = glatt(0.15, 1, brent); }
  };
};

// ---------------------------------------------------------------- resten

const STOFF: Record<string, string> = { Cu: 'Kobber', Zn: 'Sink', C: 'Grafitt', Pt: 'Platina', Fe: 'Jern', Ag: 'Sølv', Pb: 'Bly', Ni: 'Nikkel', Mg: 'Magnesium', Al: 'Aluminium' };
const metallstrimmel: Oppforsel = (r) => { const m = r.egetMat('el'); return (s) => { const n = String(s.sub ?? 'Cu'), [f, ru, me] = METALL[n] ?? METALL.Cu; if (m) { m.color.setRGB(...f); m.roughness = ru; m.metalness = me; m.color.multiplyScalar(1 - 0.75 * settGlod(m, tall(s.T, 20))); /* glohett metall får oksidhinne */ } r.trykk('merke:metallstrimmel_topp', STOFF[n] ?? n); }; };

const torkeskap: Oppforsel = (r) => { const b = r.egetMat('lys:bryter'); let d = -1, ut = 0; return (s, _a, dt) => { const pa = !!s.pa, T = tall(s.T, 20), m = s.dor ? 1 : 0; d = d < 0 ? m : mot(d, m, dt, 0.28); r.drei('dor', -d * 108 * G); r.drei('bryter', pa ? 9 * G : -9 * G); lampe(b, pa, 0x18ff50, 0x1f8a3a); ut = Math.round(T); r.skjerm('torkeskap', { tekst: String(ut), enhet: '°C', pa, mal: Math.round(tall(s.mal, 105)), varmer: pa && T < tall(s.mal, 105) - 0.5 }); }; };

/** Lokket skyves til siden og legges med knotten opp på benken bak til høyre. Silikagelen går fra oransje til grønn. */
const eksikkator: Oppforsel = (r) => {
  const l = r.del('lokk'), g = r.egetMat('torkemiddel'), torr = new Color('#e27a1c'), vaat = new Color('#24523a'); let v = -1; const p0 = l?.position.clone();
  return (s, _a, dt) => { const m = s.lokk === false ? 1 : 0; v = v < 0 ? m : mot(v, m, dt, 0.22); if (l && p0) { const h = Math.sin(Math.PI * klem(v)) * 0.05; l.position.set(p0.x + 0.115 * v, p0.y * (1 - glatt(0.35, 1, v)) + h, p0.z - 0.175 * v); } g?.color.copy(vaat).lerp(torr, klem(tall(s.torkemiddel, 1))); };
};
const analysevekt: Oppforsel = (r) => { let sist = '', ro = 0, d = -1; const D = r.del('dor') as Object3D | undefined, z0 = D?.position.z ?? 0; return (s, a, dt) => { const m = s.dor ? 1 : 0; d = d < 0 ? m : mot(d, m, dt, 0.2); if (D) D.position.z = z0 - 0.118 * d; const t = a?.tekst ?? nb(tall(s.vis), 3); ro = t === sist ? ro + dt : 0; sist = t; r.skjerm('analysevekt', { tekst: t.replace(/[^\d,.\-−]/g, '') || '-----', enhet: a?.enhet ?? 'g', stabil: !s.dor && (ro > 0.8 || dt === 0), netto: Math.abs(tall(s.tara)) > 0.0004, dor: !!s.dor }); }; };

export const EKSTRA: Record<string, Oppforsel> = { smeltepunktapparat, kapillarror, vannplante, plantelampe, mat, metallstrimmel, torkeskap, eksikkator, analysevekt };
export type { Rigg };
