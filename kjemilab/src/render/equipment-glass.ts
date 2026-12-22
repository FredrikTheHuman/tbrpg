/**
 * Gjennomsiktige og levende materialer på utstyret: glass, væske med vannrett overflate, melkehvit plast, tre som forkuller
 * og papir som fuktes. Alle bygger på MeshStandardMaterial, så rommets lys, skygger og miljøkart virker som ellers.
 *
 * Glass finnes i to utgaver. Det som kan stikkes ned i en beholder (termometer, glasstav, pipette …) ligger på lag 0 og ses
 * brutt gjennom beholderen. Resten ligger på glasslaget i pipelinen og bryter bildet bak seg (FELLES.uBak).
 */
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, MeshStandardMaterial, Sprite, SpriteMaterial, Vector3, type BufferAttribute, type IUniform, type Mesh } from 'three';
import type { RGB } from '../chem/types.ts';
import { koble } from './equipment-material.ts';
import { FELLES } from './vessel/omgivelse.ts';

/** Forhåndsmultiplisert: One, OneMinusSrcAlpha. */
export function legges(m: MeshStandardMaterial): MeshStandardMaterial {
  m.transparent = true; m.depthWrite = false; m.blending = 5; m.blendSrc = 201; m.blendDst = 205; m.blendSrcAlpha = 201; m.blendDstAlpha = 205; return m;
}
const uHarBak: IUniform = { get value() { return FELLES.uBak.value ? 1 : 0; }, set value(_v) {} };

const MILJO = /* glsl */`
  vec3 uMiljoRetn( vec3 dirV, float ru ) {
    #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
      return textureCubeUV( envMap, envMapRotation * inverseTransformDirection( dirV, viewMatrix ), ru ).rgb * envMapIntensity;
    #else
      return vec3( 0.0 );
    #endif
  }`;

export interface Glassvalg { farge?: Color; ruhet?: number; matt?: number; /** Massiv stav: snur bildet som en linse. */ massiv?: boolean; /** Bryt bildet bak (bare på glasslaget). */ bryt?: boolean }
export function utstyrsglass(o: Glassvalg = {}): MeshStandardMaterial {
  const m = legges(new MeshStandardMaterial({ color: 0xffffff, roughness: o.ruhet ?? 0.02, metalness: 0, side: DoubleSide }));
  const u: Record<string, IUniform> = { uTint: { value: o.farge ?? new Color(0.84, 0.93, 0.89) }, uMatt: { value: o.matt ?? 0 } };
  if (o.bryt) Object.assign(u, { uBak: FELLES.uBak, uHarBak });
  koble(m, `glass${o.massiv ? 'M' : ''}${o.bryt ? 'B' : ''}`, (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 uTint; uniform float uMatt;\n${o.bryt ? 'uniform sampler2D uBak; uniform float uHarBak;\n' : ''}${MILJO}\nvoid main() {`)
      .replace('#include <opaque_fragment>', /* glsl */`
        vec3 vR = normalize( vViewPosition ); float nv = saturate( abs( dot( normal, vR ) ) ), kant = pow( 1.0 - nv, 3.0 );
        vec3 sp = totalSpecular * ( gl_FrontFacing ? 1.0 : 0.45 ); sp *= mix( 0.35, 1.0, smoothstep( 0.02, 0.22, nv ) ) / ( 1.0 + 0.35 * max( sp.r, max( sp.g, sp.b ) ) );
        ${o.massiv ? /* glsl */`
          if ( ! gl_FrontFacing ) discard;
          vec3 d = refract( - vR, normal, 0.667 ); d = normalize( d - 1.15 * normal * dot( d, normal ) * ( 1.0 - nv ) );
          // Midt på staven bøyes strålen lite og en ser nesten rett gjennom; mot kanten kommer lyset fra siden.
          vec3 inn = mix( totalDiffuse, uMiljoRetn( d, 0.2 ), 0.6 ) * uTint * mix( 0.95, 0.12, smoothstep( 0.35, 0.95, 1.0 - nv ) ); float a = mix( 0.12, 0.92, smoothstep( 0.1, 0.75, 1.0 - nv ) );
          gl_FragColor = vec4( sp + inn * a, a );` : /* glsl */`
          float a = mix( 0.02 + 0.55 * kant, 0.62, uMatt );
          vec3 inn = totalDiffuse * uTint * mix( 0.22, 0.95, uMatt );
          ${o.bryt ? /* glsl */`
          if ( uHarBak > 0.5 && gl_FrontFacing ) {
            vec2 st = vec2( textureSize( uBak, 0 ) ), uv = gl_FragCoord.xy / st; float k = smoothstep( 0.30, 1.0, 1.0 - nv );
            uv -= normal.xy * k * k * vec2( projectionMatrix[0][0], projectionMatrix[1][1] ) * 0.006 / vViewPosition.z;
            vec3 b = textureLod( uBak, uv, uMatt * 5.0 ).rgb; b /= 1.0 + 0.15 * k * max( b.r, max( b.g, b.b ) ); b *= mix( vec3( 0.985, 0.995, 0.99 ), uTint * uTint * 0.42, k * k );
            a = max( mix( smoothstep( 0.0, 0.35, k ), 1.0, step( 0.01, uMatt ) ), 0.03 ); inn = mix( b, totalDiffuse, uMatt * 0.45 );
          }` : ''}
          gl_FragColor = vec4( sp + inn * a, a );`}`);
  });
  if (o.bryt) koble(m, 'proj', (s) => { s.fragmentShader = s.fragmentShader.replace('uniform vec3 uTint;', 'uniform mat4 projectionMatrix; uniform vec3 uTint;'); });
  return m;
}

export interface Vaeskemat { mat: MeshStandardMaterial; settFarge(sigma: RGB | null, grums?: number, spred?: RGB): void; niva: IUniform<number> }
/** Væske med Beer–Lambert langs omtrentlig veilengde og vannrett overflate i verdenshøyden `niva`. radius i m. */
export function vaeskemateriale(radius: number): Vaeskemat {
  const m = legges(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, side: DoubleSide }));
  const u = { uSigma: { value: new Vector3() }, uGrums: { value: 0 }, uSpred: { value: new Color(1, 1, 1) }, uNiva: { value: 1e3 }, uVei: { value: radius * 200 } };
  koble(m, 'vaeske', (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHoyde;').replace('#include <project_vertex>', '#include <project_vertex>\nvHoyde = ( modelMatrix * vec4( transformed, 1.0 ) ).y;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 uSigma, uSpred; uniform float uGrums, uNiva, uVei; varying float vHoyde;\n${MILJO}\nvoid main() {\nif ( vHoyde > uNiva ) discard;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif ( ! gl_FrontFacing ) normal = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) * ( cameraPosition.y > uNiva ? 1.0 : -1.0 );')
      .replace('#include <opaque_fragment>', /* glsl */`
        vec3 vR = normalize( vViewPosition ); float nv = saturate( abs( dot( normal, vR ) ) );
        float L = uVei * ( gl_FrontFacing ? max( nv, 0.12 ) : 0.8 );
        vec3 tr = exp( - uSigma * L ); float gr = 1.0 - exp( - uGrums * L ), mn = min( tr.r, min( tr.g, tr.b ) ), mx = max( tr.r, max( tr.g, tr.b ) );
        float a = clamp( 1.0 - 0.96 * mn, 0.04, 1.0 );
        vec3 bakF = uMiljoRetn( refract( - vR, normal, 0.75 ), 0.45 ) * 0.6 + totalDiffuse * 0.5;
        vec3 c = bakF * max( ( tr - mn ) / max( 1.0 - mn, 1e-3 ), tr * 0.35 );
        // Klar væske ses på mørke kanter (brytningen snur bildet) og på menisken.
        float men = gl_FrontFacing ? smoothstep( 0.0024, 0.0004, uNiva - vHoyde ) : 0.0, kl = gl_FrontFacing ? max( 0.42 * pow( 1.0 - nv, 2.5 ), 0.5 * men ) : 0.0, a1 = max( a, kl );
        c = ( c * a + bakF * tr * 0.30 * ( a1 - a ) ) / a1; a = a1;
        c = mix( c, totalDiffuse * uSpred, gr ); a = mix( a, 1.0, gr );
        // Inne i glass er det nesten ingen refleksjon fra sidene, bare fra den frie overflaten.
        gl_FragColor = vec4( totalSpecular * ( gl_FrontFacing ? 0.05 : 1.0 ) + c * a, a );`);
  });
  return {
    mat: m, niva: u.uNiva,
    settFarge(sigma, grums = 0, spred) { sigma ? u.uSigma.value.set(...sigma) : u.uSigma.value.set(0.004, 0.0015, 0.001); u.uGrums.value = grums; if (spred) u.uSpred.value.setRGB(...spred); },
  };
}

/** Volum under høyden y for en omdreiningsform, i mL, og den omvendte: høyde (lokal m) for et volum. */
export function hoydeFor(mesh: Mesh): (mL: number) => number {
  const p = mesh.geometry.getAttribute('position') as BufferAttribute; let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const pr = new Map<number, number>(); for (let i = 0; i < p.count; i++) { const y = Math.round(p.getY(i) * 1e5) / 1e5; pr.set(y, Math.max(pr.get(y) ?? 0, Math.hypot(p.getX(i), p.getZ(i)))); }
  const ys = [...pr.keys()].sort((a, b) => a - b), N = 160, V = new Float64Array(N + 1); let j = 0;
  const r = (y: number) => { while (j < ys.length - 2 && ys[j + 1] < y) j++; const a = ys[j], b = ys[j + 1] ?? a, t = b > a ? (y - a) / (b - a) : 0; return pr.get(a)! + (pr.get(b)! - pr.get(a)!) * Math.min(1, Math.max(0, t)); };
  for (let i = 1; i <= N; i++) { const y = y0 + ((y1 - y0) * (i - 0.5)) / N, R = r(y); V[i] = V[i - 1] + Math.PI * R * R * ((y1 - y0) / N) * 1e6; }
  return (mL) => { if (mL <= 0) return y0 - 1e-4; let i = 0; while (i < N && V[i + 1] < mL) i++; if (i >= N) return y1; const t = (mL - V[i]) / Math.max(1e-9, V[i + 1] - V[i]); return y0 + ((y1 - y0) * (i + t)) / N; };
}

/** Melkehvit polyetylen: innholdet skimtes gjennom. */
export function ldpe(base: MeshStandardMaterial): MeshStandardMaterial {
  const m = legges(new MeshStandardMaterial({ color: base.color, roughness: base.roughness, metalness: 0, side: DoubleSide }));
  koble(m, 'ldpe', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
    float nv = saturate( abs( dot( normal, normalize( vViewPosition ) ) ) ), a = gl_FrontFacing ? mix( 0.42, 0.9, pow( 1.0 - nv, 1.6 ) ) : 0.3;
    gl_FragColor = vec4( totalDiffuse * a * 0.72 + totalSpecular * ( gl_FrontFacing ? 1.0 : 0.3 ), a );`); });
  return m;
}

export interface Brennmat { mat: MeshStandardMaterial; u: { uBrent: IUniform<number>; uGlo: IUniform<number>; uTid: IUniform<number> } }
/** Tre, veke og fyrstikkhode som forkuller fra toppen. `topp` og `sone` i m. uBrent = brent lengde. */
export function brennmateriale(base: MeshStandardMaterial, topp: number, sone: number, krymp: boolean): Brennmat {
  const m = base.clone(), u = { uBrent: { value: 0 }, uGlo: { value: 0 }, uTid: { value: 0 }, uTopp: { value: topp }, uSone: { value: sone } };
  m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.userData = { ...base.userData };
  koble(m, 'brann' + (krymp ? 'K' : ''), (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLok; uniform float uBrent, uTopp, uSone;')
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        vLok = position; ${krymp ? 'float kb = smoothstep( uTopp - uBrent - uSone, uTopp - uBrent + uSone * 0.5, position.y ) * step( 1e-5, uBrent ); transformed.xz *= 1.0 - 0.42 * kb; float bo = max( 0.0, position.y - ( uTopp - uBrent ) ); transformed.x += bo * bo * 9.0; transformed.z += bo * bo * 4.0;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`varying vec3 vLok; uniform float uBrent, uTopp, uSone, uGlo, uTid;
      float hk( vec3 p ){ return fract( sin( dot( floor( p ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ); }
      float sk( vec3 p ){ vec3 f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); float v = 0.0; for ( int i = 0; i < 8; i ++ ) { vec3 o = vec3( i & 1, ( i >> 1 ) & 1, i >> 2 ), w = mix( 1.0 - f, f, o ); v += hk( p + o ) * w.x * w.y * w.z; } return v; }
      void main() {`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float ujevn = ( sk( vLok * 900.0 ) - 0.5 ) * uSone * 0.9, dB = vLok.y - ( uTopp - uBrent ) + ujevn, paa = step( 1e-5, uBrent );
        float brun = smoothstep( - uSone * 1.6, - uSone * 0.2, dB ) * paa, svart = smoothstep( - uSone * 0.55, uSone * 0.1, dB ) * paa;
        diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.36, 0.19, 0.09 ), brun ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.013, 0.012, 0.012 ) * ( 0.6 + sk( vLok * 2600.0 ) ), svart );`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        // Flisa gløder i overgangen til kullet, veka helt ytterst.
        float gl = uGlo * svart * ${krymp ? '( 1.0 - smoothstep( uSone * 0.35, uSone * 1.3, dB ) )' : '1.6 * smoothstep( uTopp - 0.0026, uTopp - 0.0004, vLok.y )'} * ( 0.45 + 1.1 * sk( vLok * 1500.0 + vec3( 0.0, - uTid * 0.7, uTid ) ) );
        totalEmissiveRadiance += vec3( 1.0, 0.17 + 0.16 * gl, 0.02 ) * gl * 7.0;`);
  });
  return { mat: m, u };
}

export interface Papirmat { mat: MeshStandardMaterial; settTorr(c: Color): void; settVaat(c: Color, hoyde: number): void }
/** Indikatorpapir: tørr farge, og fuktig farge opp til en ujevn front. */
export function papirmateriale(base: MeshStandardMaterial): Papirmat {
  const m = base.clone(), u = { uTorr: { value: new Color(1, 1, 1) }, uVaat: { value: new Color(1, 1, 1) }, uFront: { value: -1 } };
  m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.userData = { ...base.userData };
  koble(m, 'fukt', (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLok;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLok = position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vLok; uniform vec3 uTorr, uVaat; uniform float uFront; float vaat;\nvoid main() {')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float fr = uFront + 0.0005 * sin( vLok.x * 900.0 + 1.0 ) + 0.0002 * sin( vLok.x * 2300.0 ); vaat = 1.0 - smoothstep( fr - 0.0016, fr + 0.0003, vLok.y );
        float ring = smoothstep( fr - 0.0035, fr - 0.0008, vLok.y ) * vaat;
        diffuseColor.rgb *= mix( uTorr, uVaat * ( 0.82 - 0.16 * ring ), vaat );`)
      .replace('#include <metalnessmap_fragment>', 'roughnessFactor = mix( roughnessFactor, 0.42, vaat );\n#include <metalnessmap_fragment>');
  });
  return { mat: m, settTorr: (c) => u.uTorr.value.copy(c), settVaat(c, h) { u.uVaat.value.copy(c); u.uFront.value = h; } };
}

/** Blendingen rundt en liten, svært sterk lyskilde. Radius i m; styrken settes i material.color. */
export function lysskjaer(radius: number): Sprite {
  const l = document.createElement('canvas'); l.width = l.height = 128; const c = l.getContext('2d')!, g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 12; i++) { const t = i / 12, v = Math.pow(1 - t, 2) / (1 + 60 * t * t); g.addColorStop(t, `rgba(255,255,255,${v.toFixed(4)})`); } c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(l), s = new Sprite(new SpriteMaterial({ map: t, blending: AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, fog: false })); s.scale.setScalar(radius * 2); s.raycast = () => {}; s.renderOrder = 4; s.userData.kast = () => { t.dispose(); s.material.dispose(); }; return s;
}
