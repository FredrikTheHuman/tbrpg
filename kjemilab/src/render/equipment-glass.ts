/**
 * Gjennomsiktige og levende materialer på utstyret: glass, væske med vannrett overflate, melkehvit plast, tre som forkuller
 * og papir som fuktes. Alle bygger på MeshStandardMaterial, så rommets lys, skygger og miljøkart virker som ellers.
 *
 * Glass finnes i to utgaver. Det som kan stikkes ned i en beholder (termometer, glasstav, pipette …) ligger på lag 0 og ses
 * brutt gjennom beholderen. Resten ligger på glasslaget i pipelinen og bryter bildet bak seg (FELLES.uBak).
 */
import { AdditiveBlending, Color, DataTexture, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Sprite, SpriteMaterial, Vector3, Vector4, type BufferAttribute, type IUniform } from 'three';
import type { RGB } from '../chem/types.ts';
import { koble } from './equipment-material.ts';
import { FELLES } from './vessel/omgivelse.ts';

/** Forhåndsmultiplisert: One, OneMinusSrcAlpha. */
export function legges(m: MeshStandardMaterial): MeshStandardMaterial {
  m.transparent = true; m.depthWrite = false; m.blending = 5; m.blendSrc = 201; m.blendDst = 205; m.blendSrcAlpha = 201; m.blendDstAlpha = 205; return m;
}
const uHarBak: IUniform = { get value() { return FELLES.uBak.value ? 1 : 0; }, set value(_v) {} };

export const MILJO = /* glsl */`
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

export interface Vaeskemat { mat: MeshStandardMaterial; /** 1 = bunnen farges av filtermaterialet under, så bare flaten og grumset tegnes. */ flate: IUniform<number>; sigma: IUniform<Vector3>; settFarge(sigma: RGB | null, grums?: number, spred?: RGB): void; /** Et vannrett rør mellom to kammer: fargen går mykt fra `v` til fargen i midten og over til `h`. bredde = halve lengden, m. */ settEnder(v: Loesning | null, h?: Loesning | null, bredde?: number): void; niva: IUniform<number> }
/** Fargen til en løsning: absorpsjon og grums per cm, og fargen på grumset. */
export interface Loesning { sigma: RGB; turbiditet: number; spredfarge: RGB }
/** Væske med Beer–Lambert langs omtrentlig veilengde og vannrett overflate i verdenshøyden `niva`. radius i m. */
export function vaeskemateriale(radius: number): Vaeskemat {
  const m = legges(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, side: DoubleSide }));
  const u = { uSigma: { value: new Vector3() }, uGrums: { value: 0 }, uSpred: { value: new Color(1, 1, 1) }, uNiva: { value: 1e3 }, uVei: { value: radius * 200 }, uFlate: { value: 0 }, uEndeV: { value: new Vector4() }, uEndeH: { value: new Vector4() }, uEndeB: { value: 0 } };
  koble(m, 'vaeske', (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHoyde, vLangs;').replace('#include <project_vertex>', '#include <project_vertex>\nvHoyde = ( modelMatrix * vec4( transformed, 1.0 ) ).y; vLangs = transformed.x;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec4 uEndeV, uEndeH; uniform float uEndeB; varying float vLangs; uniform vec3 uSigma, uSpred; uniform float uGrums, uNiva, uVei, uFlate; varying float vHoyde;\n${MILJO}\nvoid main() {\nif ( vHoyde > uNiva ) discard;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif ( ! gl_FrontFacing ) normal = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) * ( cameraPosition.y > uNiva ? 1.0 : -1.0 );')
      .replace('#include <opaque_fragment>', /* glsl */`
        vec3 vR = normalize( vViewPosition ); float nv = saturate( abs( dot( normal, vR ) ) );
        float L = uVei * ( gl_FrontFacing ? max( nv, 0.12 ) : 0.8 );
        vec4 lf = vec4( uSigma, uGrums ); if ( uEndeB > 0.0 ) lf = mix( lf, vLangs < 0.0 ? uEndeV : uEndeH, smoothstep( 0.1, 0.9, abs( vLangs ) / uEndeB ) );
        vec3 tr = exp( - lf.rgb * L ); float gr = 1.0 - exp( - lf.a * L ), mn = min( tr.r, min( tr.g, tr.b ) ), mx = max( tr.r, max( tr.g, tr.b ) );
        float a = clamp( 1.0 - 0.96 * mn, 0.04, 1.0 );
        vec3 bakF = uMiljoRetn( refract( - vR, normal, 0.75 ), 0.45 ) * 0.6 + totalDiffuse * 0.5;
        vec3 c = bakF * max( ( tr - mn ) / max( 1.0 - mn, 1e-3 ), tr * 0.35 );
        // Klar væske ses på mørke kanter (brytningen snur bildet) og på menisken.
        float men = gl_FrontFacing ? smoothstep( 0.0024, 0.0004, uNiva - vHoyde ) : 0.0, kl = gl_FrontFacing ? max( 0.42 * pow( 1.0 - nv, 2.5 ), 0.5 * men ) : 0.0, a1 = max( a, kl );
        c = ( c * a + bakF * tr * 0.30 * ( a1 - a ) ) / a1; a = a1;
        c = mix( c, totalDiffuse * uSpred, gr ); a = mix( a, 1.0, gr );
        if ( uFlate > 0.5 ) { // vannrett speil over filteret: bare refleksjonen, menisken og det grumsete
          vec3 t = normalize( ( vec4( vR, 0.0 ) * viewMatrix ).xyz ); float dyp = ( uNiva - vHoyde ) * 100.0 / max( 0.35, sqrt( 1.0 - ( 1.0 - t.y * t.y ) * 0.56 ) ); gr = 1.0 - exp( - uGrums * dyp );
          a = gr; c = totalDiffuse * uSpred; float mk = smoothstep( 0.0016, 0.0002, uNiva - vHoyde ); c = mix( c, vec3( 0.0 ), mk * 0.4 * ( 1.0 - gr ) ); a = max( a, mk * 0.22 );
        }
        // Inne i glass er det nesten ingen refleksjon fra sidene, bare fra den frie overflaten.
        gl_FragColor = vec4( totalSpecular * ( gl_FrontFacing ? 0.05 : 1.0 ) + c * a, a );`);
  });
  return {
    mat: m, niva: u.uNiva, flate: u.uFlate, sigma: u.uSigma,
    settFarge(sigma, grums = 0, spred) { sigma ? u.uSigma.value.set(...sigma) : u.uSigma.value.set(0.004, 0.0015, 0.001); u.uGrums.value = grums; if (spred) u.uSpred.value.setRGB(...spred); },
    settEnder(v, h, bredde = 0) { u.uEndeB.value = v && h ? bredde : 0; if (v) u.uEndeV.value.set(...v.sigma, v.turbiditet); if (h) u.uEndeH.value.set(...h.sigma, h.turbiditet); },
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
  const t = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; const s = new Sprite(new SpriteMaterial({ map: t, blending: AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, fog: false })); s.scale.setScalar(radius * 2);
  // Skjæret flyttes litt mot kameraet, så det ikke skjærer gjennom sokkelen lampa står i.
  s.material.onBeforeCompile = (p) => { p.vertexShader = p.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', `mvPosition.xyz *= 1.0 - min( 0.4, ${(radius * 0.8).toFixed(4)} / - mvPosition.z );\n\tgl_Position = projectionMatrix * mvPosition;`);
    p.fragmentShader = p.fragmentShader.replace('#include <map_fragment>', 'float lt = length( vMapUv - 0.5 ) * 2.0; diffuseColor.a *= lt < 1.0 ? ( 1.0 - lt ) * ( 1.0 - lt ) / ( 1.0 + 60.0 * lt * lt ) : 0.0;'); }; s.material.customProgramCacheKey = () => 'skjaer' + radius;
  s.raycast = () => {}; s.renderOrder = 4; s.userData.kast = () => { t.dispose(); s.material.dispose(); }; return s;
}

/**
 * Et lysende vindu som vender ned mot benken (UV-lampa), slik det ses i den matte platen: en bred, myk stripe. Speilbildet i room.ts tar for få prøver
 * til en så sterk og smal kilde og ville blitt prikkete. h er høyden over benken, b halve bredden og dybden av vinduet, m. Styrken settes i material.color.
 */
export function benkglans(h: number, b: [number, number]): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const g = new PlaneGeometry(1.2, 1.2); g.rotateX(-Math.PI / 2); const m = new Mesh(g, new MeshBasicMaterial({ blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false })); m.position.y = 0.0013; m.raycast = () => {};
  m.material.onBeforeCompile = (p) => {
    p.uniforms.uBenkG = FELLES.uBenk; p.uniforms.uVindu = { value: new Vector3(h, b[0], b[1]) };
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp, vGs; varying vec2 vGv;').replace('#include <project_vertex>', '#include <project_vertex>\nvec3 gv = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vGp = transformed; vGv = gv.xz; vGs = ( cameraPosition - gv ) * mat3( modelMatrix );');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp, vGs; varying vec2 vGv; uniform vec4 uBenkG; uniform vec3 uVindu;').replace('#include <map_fragment>', /* glsl */`
      vec3 gV = normalize( vGs ), gr = vec3( - gV.x, max( gV.y, 0.03 ), - gV.z ); float gL = uVindu.x / gr.y, ga = 0.16 * gL; vec2 gd = normalize( gr.xz + 1e-5 );
      vec2 gs = sqrt( pow( ga * gd.yx, vec2( 2.0 ) ) + pow( ga * gd / max( gr.y, 0.12 ), vec2( 2.0 ) ) ) + 0.004, gq = vGp.xz + gr.xz * gL, gi = 0.5 * ( tanh( 1.2 * ( gq + uVindu.yz ) / gs ) - tanh( 1.2 * ( gq - uVindu.yz ) / gs ) );
      diffuseColor.rgb *= gi.x * gi.y * ( 0.04 + 0.96 * pow( 1.0 - gV.y, 5.0 ) ) * step( uBenkG.x, vGv.x ) * step( vGv.x, uBenkG.y ) * step( uBenkG.z, vGv.y ) * step( vGv.y, uBenkG.w ) * smoothstep( 0.6, 0.45, max( abs( vGp.x ), abs( vGp.z ) ) );`);
  }; m.material.customProgramCacheKey = () => 'benkglans'; return m;
}

export interface Filtermat { sigma: Vector3; flekk: Vector3; /** Bunnfallet som sitter igjen på papiret: farge og dekning. */ belegg: Vector4; niva: IUniform<number>; front: IUniform<number>; vaat: IUniform<number>; /** Så høyt er papiret fuktet på forhånd. */ fukt: IUniform<number> }
/**
 * Filterpapir og bunnfall i trakten. Under væskeflaten ses det gjennom løsningen (Beer–Lambert ned og opp igjen), og papiret suger
 * til seg løsningen et stykke over flaten, blir mørkere og beholder fargen. Bunnfallet legger seg ujevnt opp til fronten. niva og front er høyder i verden, m.
 */
export function filtermateriale(ms: MeshStandardMaterial[]): Filtermat {
  const u = { uFs: { value: new Vector3() }, uFf: { value: new Vector3() }, uFn: { value: -1 }, uFr: { value: -1 }, uFv: { value: 0 }, uFw: { value: -1 }, uFb: { value: new Vector4() } };
  for (const m of ms) koble(m, 'filter', (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFil;').replace('#include <project_vertex>', '#include <project_vertex>\nvFil = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`varying vec3 vFil; uniform vec3 uFs, uFf; uniform vec4 uFb; uniform float uFn, uFr, uFv, uFw; float filv;
      float hf( vec3 p ){ return fract( sin( dot( floor( p ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ); }
      float sf( vec3 p ){ vec3 f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); float v = 0.0; for ( int i = 0; i < 8; i ++ ) { vec3 o = vec3( i & 1, ( i >> 1 ) & 1, i >> 2 ), w = mix( 1.0 - f, f, o ); v += hf( p + o ) * w.x * w.y * w.z; } return v; }
      void main() {`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float st = ( sf( vFil * 330.0 ) - 0.5 ) * 0.0036 + ( sf( vFil * 900.0 ) - 0.5 ) * 0.0016 + ( sf( vFil * 2600.0 ) - 0.5 ) * 0.0006; filv = ( 1.0 - smoothstep( max( uFr, uFw ) - 0.0012, max( uFr, uFw ) + 0.0008, vFil.y + st ) ) * uFv;
        float fl = 1.0 - smoothstep( uFr - 0.0012, uFr + 0.0008, vFil.y + st ), kantf = fl * smoothstep( uFr - 0.004, uFr - 0.0006, vFil.y + st );
        diffuseColor.rgb *= exp( - uFf * ( 0.28 + 0.22 * kantf ) * fl );
        if ( uFb.a > 0.001 ) diffuseColor.rgb = mix( diffuseColor.rgb, uFb.rgb * ( 0.86 + 0.28 * sf( vFil * 2600.0 ) ), fl * clamp( 1.0 - pow( max( 1.0 - uFb.a, 0.004 ), ( 0.35 + 1.3 * sf( vFil * 520.0 ) ) * mix( 0.12, 1.0, smoothstep( 0.0, 0.022, uFr - vFil.y ) ) ), 0.0, 0.98 ) );
        diffuseColor.rgb *= mix( 1.0, 0.74, filv );
        if ( vFil.y < uFn && inverseTransformDirection( normalize( vNormal ), viewMatrix ).y > 0.0 ) { vec3 dv = normalize( cameraPosition - vFil ); float d = ( uFn - vFil.y ) * 100.0; diffuseColor.rgb *= exp( - uFs * d * ( 1.12 + 1.0 / sqrt( 1.0 - ( 1.0 - dv.y * dv.y ) * 0.5625 ) ) ); }`)
      .replace('#include <metalnessmap_fragment>', 'roughnessFactor = mix( roughnessFactor, 0.38, filv );\n#include <metalnessmap_fragment>');
  });
  return { sigma: u.uFs.value, flekk: u.uFf.value, belegg: u.uFb.value, niva: u.uFn, front: u.uFr, vaat: u.uFv, fukt: u.uFw };
}
