/** Oppførselen til strømlærekomponentene i utstyr-strom.glb. Feltene er de i docs/UTSTYR.md, «Tilstand grafikken leser». */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type IUniform, type Object3D, type Sprite } from 'three';
import { sortlegeme } from './effects/felles.ts';
import { lysskjaer } from './equipment-glass.ts';
import { G, glatt, klem, mot, ohmtekst, slump, storrelsestall, tall, type Oppforsel } from './equipment-hjelp.ts';
import { koble } from './equipment-material.ts';
import type { Kontekst, Rigg, Tilstand } from './equipment.ts';

const str = (s: Tilstand, k: Kontekst): string => String(k.storrelse ?? s.storrelse ?? '');
/** Tiden øyet eller kameraet samler lys, s. Styrer bevegelsesuskarpheten. */
const LUKKER = 1 / 100;

/** Kort lysglimt der noe ryker eller en kontakt åpnes under strøm. */
export class Glimt {
  private s: Sprite; private t = 9;
  constructor(r: Rigg, x: number, y: number, z: number, radius: number, private farge: [number, number, number], private varighet: number) { this.s = lysskjaer(radius); this.s.position.set(x, y, z); this.s.visible = false; r.object.add(this.s); r.egne.push({ dispose: this.s.userData.kast as () => void }); }
  tenn(): void { this.t = 0; }
  oppdater(dt: number): void { this.t += dt; const v = this.t < this.varighet ? Math.pow(1 - this.t / this.varighet, 2) * (0.7 + 0.3 * slump(Math.floor(this.t * 90))) : 0; this.s.visible = v > 0.001; this.s.material.color.setRGB(...this.farge).multiplyScalar(v); }
}

// ---------------------------------------------------------------- propell

/** Bladene midlet over lukkertiden: dekningen i hvert punkt er andelen av tiden et blad var der. blad = [radius, midtvinkel, halv vinkelbredde]. */
/** Hvert punkt på skiva har normalen til et blad med stigning, så skiva glimter i vinduslyset slik et ekte propellblad gjør. */
function propellskive(blad: [number, number, number][], farge: Color): { mesh: Mesh; u: { uVri: IUniform<number>; uSveip: IUniform<number> } } {
  const n = 72, nr = blad.length, pos = new Float32Array(nr * (n + 1) * 3), nor = new Float32Array(pos.length), b = new Float32Array(nr * (n + 1) * 2), idx: number[] = [];
  blad.forEach(([r, c, h], i) => { const p = (48 - 31 * (r - blad[0][0]) / (blad[nr - 1][0] - blad[0][0])) * G; for (let j = 0; j <= n; j++) { const a = (j / n) * 2 * Math.PI, k = i * (n + 1) + j; pos.set([Math.cos(a) * r, Math.sin(a) * r, 0], k * 3); nor.set([-Math.sin(p) * Math.sin(a), Math.sin(p) * Math.cos(a), Math.cos(p)], k * 3); b.set([c, h], k * 2); if (i < nr - 1 && j < n) idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } });
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(pos, 3)); geo.setAttribute('normal', new BufferAttribute(nor, 3)); geo.setAttribute('blad', new BufferAttribute(b, 2)); geo.setIndex(idx);
  const mat = new MeshStandardMaterial({ color: farge, roughness: 0.42, side: DoubleSide, transparent: true, depthWrite: false }), u = { uVri: { value: 0 }, uSveip: { value: 1 } }; mat.name = 'propellskive';
  koble(mat, 'propell', (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 blad; varying vec2 vBlad; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlad = blad; vP = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`varying vec2 vBlad, vP; uniform float uVri, uSveip;
      float dekk( float x, float b ){ const float P = 2.0943951; return floor( x / P ) * b + min( mod( x, P ), b ); }
      void main() {`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float fi = atan( vP.y, vP.x ) - 1.5707963, b2 = 2.0 * vBlad.y, x0 = fi - uVri - vBlad.x + vBlad.y + 62.831853, px = fwidth( vP.x ) + fwidth( vP.y ), sv = max( uSveip, px / max( length( vP ), 1e-4 ) );
        diffuseColor.a = clamp( ( dekk( x0 + sv * 0.5, b2 ) - dekk( x0 - sv * 0.5, b2 ) ) / sv, 0.0, 1.0 );`);
  });
  const mesh = new Mesh(geo, mat); mesh.renderOrder = 3; mesh.raycast = () => {}; mesh.visible = false; mesh.name = 'propellskive'; return { mesh, u };
}
const propell: Oppforsel = (r) => {
  const rotor = r.del('rotor') as Object3D, S = propellskive(rotor.userData.blad as [number, number, number][], (r.medMat('plast_propell')[0].material as MeshStandardMaterial).color); r.egne.push(S.mesh.geometry, S.mesh.material as MeshStandardMaterial);
  const indre = new Group(); indre.add(...r.object.children.filter((o) => !o.userData.anker), S.mesh); r.object.add(indre); let rpm = 0, v = 0, paa = false;
  return (s, _a, dt, k) => {
    rpm = mot(rpm, tall(s.rpm), dt, 0.08); if (Math.abs(rpm) > 1) paa = true; const montert = k.montert ?? paa, w = (rpm / 60) * 2 * Math.PI, sv = Math.abs(w) * LUKKER;
    indre.rotation.x = montert ? 0 : -Math.PI / 2; indre.position.y = montert ? 0 : 0.0062;
    v = (v + w * dt) % (2 * Math.PI); r.drei('rotor', v); r.drei('nav', v); const uklar = sv > 0.11; rotor.visible = !uklar; S.mesh.visible = uklar; S.u.uVri.value = v; S.u.uSveip.value = sv;
  };
};

// ---------------------------------------------------------------- binders

/** Bindersene i skåla, og de som henger i klaser fra enden av jernkjernen. */
class Klips {
  readonly m: InstancedMesh; private n = -1; private M = new Matrix4(); private fall: { M: Matrix4; v: number; t: number; y: number }[] = [];
  constructor(r: Rigg, readonly maks: number, private plass: (i: number, M: Matrix4) => void) {
    const d = r.kat.delgeometri('binders', 'klips')!; this.m = new InstancedMesh(d.geo, d.mat, maks); this.m.instanceMatrix.setUsage(DynamicDrawUsage); this.m.count = 0; this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true; this.m.name = 'klips'; r.object.add(this.m); r.egne.push({ dispose: () => this.m.dispose() });
  }
  /** gulv: høyden de som slipper faller ned til, m. */
  sett(antall: number, dt: number, gulv?: number): void {
    const n = Math.min(this.maks, Math.max(0, Math.round(antall)));
    if (gulv !== undefined && dt > 0) for (let i = n; i < this.n; i++) { const M = new Matrix4(); this.plass(i, M); this.fall.push({ M, v: 0, t: 0, y: gulv }); }
    if (n === this.n && !this.fall.length) return;
    for (let i = 0; i < n; i++) { this.plass(i, this.M); this.m.setMatrixAt(i, this.M); } let k = n;
    this.fall = this.fall.filter((f) => { f.t += dt; f.v += 9.81 * dt; f.M.elements[13] -= f.v * dt; return f.M.elements[13] > f.y; }); for (const f of this.fall) if (k < this.maks) this.m.setMatrixAt(k++, f.M);
    this.n = n; this.m.count = k; this.m.instanceMatrix.needsUpdate = true;
  }
}
const Q = new Quaternion(), Q2 = new Quaternion(), P = new Vector3(), D = new Vector3(), EN = new Vector3(1, 1, 1), Y = new Vector3(0, 1, 0), E = new Euler();
/** Haug i skåla: flate lag som vokser oppover og innover. */
const iSkaal = (i: number, M: Matrix4): void => {
  const lag = Math.floor(i / 11), a = i * 2.39996 + lag, R = 0.027 * Math.sqrt(((i % 11) + 0.6) / 11.6) * (1 - lag * 0.05); E.set(-Math.PI / 2 + (slump(i) - 0.5) * 0.5, (slump(i + 90) - 0.5) * 0.45, slump(i + 40) * 6.3); Q.setFromEuler(E);
  M.compose(P.set(Math.cos(a) * R, 0.0034 + lag * 0.0023 + (R / 0.027) ** 2 * 0.003 + slump(i + 7) * 0.0014, Math.sin(a) * R), Q, EN);
};
/** Kjeder ned fra polen: hver binders henger i den over og blir selv magnetisk. Ytterst i feltet spriker de. */
const paaPol = (i: number, M: Matrix4): void => {
  const kjede = i % 6, ledd = Math.floor(i / 6), v = (kjede - 2.5) * 0.52, ut = 0.55 - ledd * 0.2 + (slump(kjede) - 0.5) * 0.25; let x = 0.0722 - (kjede % 2) * 0.002, y = 0.047 - 0.0072 * Math.cos(v), z = -0.009 + 0.0072 * Math.sin(v);
  for (let q = 0; q <= ledd; q++) { const u = ut + q * -0.16 + (slump(kjede * 7 + q) - 0.5) * 0.35, sd = Math.sin(v) * 0.4 * (1 - q * 0.3); D.set(Math.sin(u), -Math.cos(u), sd).normalize(); const L = q === ledd ? 0.0125 : 0.024; x += D.x * L; y += D.y * L; z += D.z * L; }
  Q.setFromUnitVectors(Y, D.negate()); Q2.setFromAxisAngle(Y, slump(i + 3) * 6.3); M.compose(P.set(x, y, z), Q.multiply(Q2), EN);
};

// ---------------------------------------------------------------- varme

/** Varmt vann over spiralen har lavere brytningsindeks og ses som slør som stiger og vrir seg. Ligger som lys og skygge oppå bildet. */
function varmeslor(): { mesh: Mesh; u: { uTid: IUniform<number>; uStyrke: IUniform<number>; uH: IUniform<number> } } {
  const u = { uTid: { value: 0 }, uStyrke: { value: 0 }, uH: { value: 0.06 } }, geo = new PlaneGeometry(1, 1, 1, 12); geo.translate(0, 0.5, 0);
  const mat = new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: DoubleSide, blending: 5, blendSrc: 201, blendDst: 205, toneMapped: false,
    vertexShader: /* glsl */`uniform float uH; varying vec2 vP; varying float vT; void main(){ vT = uv.y; float w = 0.030 + 0.022 * uv.y; vP = vec2( position.x * w, position.y * uH );
      vec3 o = ( modelMatrix * vec4( 0.0, vP.y, 0.0, 1.0 ) ).xyz; vec3 h = normalize( cross( vec3( 0.0, 1.0, 0.0 ), cameraPosition - o ) ); gl_Position = projectionMatrix * viewMatrix * vec4( o + h * vP.x, 1.0 ); }`,
    fragmentShader: /* glsl */`uniform float uTid, uStyrke, uH; varying vec2 vP; varying float vT;
      float h( vec2 p ){ return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float n( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1.0 ), f.x ), f.y ); }
      float felt( vec2 p ){ p.x += 0.005 * ( n( vec2( p.x * 60.0, p.y * 45.0 - uTid * 1.5 ) ) - 0.5 ) * ( 0.4 + 2.0 * vT ); return n( vec2( p.x * 330.0, p.y * 62.0 - uTid * 2.2 ) ) + 0.5 * n( vec2( p.x * 760.0 + 7.0, p.y * 120.0 - uTid * 3.1 ) ); }
      void main(){ float e = 0.0007, g = ( felt( vP + vec2( e, 0.0 ) ) - felt( vP - vec2( e, 0.0 ) ) ), w = 0.011 + 0.012 * vT, k = exp( - pow( vP.x / w, 2.0 ) * 1.6 ) * smoothstep( 0.0, 0.06, vT ) * ( 1.0 - smoothstep( 0.86, 1.0, vT ) ) * uStyrke;
        float l = clamp( g * 0.55, -1.0, 1.0 ) * k; gl_FragColor = vec4( vec3( max( l, 0.0 ) * 0.34 ), max( - l, 0.0 ) * 0.42 ); }`,
  });
  const mesh = new Mesh(geo, mat); mesh.name = 'varmeslor'; mesh.raycast = () => {}; mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.visible = false; return { mesh, u };
}
const F: [number, number, number] = [0, 0, 0];
/** Glød fra en varm metallflate. Under ca. 520 °C er det ingenting å se. */
export function settGlod(m: MeshStandardMaterial, T: number, styrke = 1): number {
  const g = glatt(500, 1100, T); sortlegeme(T + 273, F); m.emissive.setRGB(...F); m.emissiveIntensity = g > 0 ? styrke * (0.25 * g + 6 * g ** 3) : 0; return g;
}

// ---------------------------------------------------------------- lysdiode

/** Epoksylinsa lyser sterkest der en ser rett mot brikken, og gløden sprer seg ut til kanten. */
const LED: Record<string, { linse: string; lys: [number, number, number] }> = {
  rod: { linse: '#8f0e0c', lys: [1, 0.035, 0.012] }, gul: { linse: '#b78a0b', lys: [1, 0.50, 0.012] }, gronn: { linse: '#1c7a2c', lys: [0.05, 1, 0.09] }, bla: { linse: '#1c3f9e', lys: [0.02, 0.13, 1] }, hvit: { linse: '#d9dbd6', lys: [0.86, 0.93, 1] },
};
export const ledfarge = (s: string): keyof typeof LED => { const f = s.toLowerCase().replace(/ø/g, 'o').replace(/å/g, 'a').slice(0, 3); return f === 'rod' || f === 'red' ? 'rod' : f === 'gul' ? 'gul' : f === 'gro' ? 'gronn' : f === 'bla' ? 'bla' : f === 'hvi' ? 'hvit' : 'rod'; };

const fast: Oppforsel = () => () => {};
export const STROM: Record<string, Oppforsel> = {
  solcelle: fast, ldr: fast, termistor: fast, summer: fast, elektrodeholder: fast, propell,

  batteri: (r) => (s, _a, _dt, k) => { const V = storrelsestall(str(s, k), 1.5), n = V > 6 ? 'v9' : V > 3 ? 'v4' : 'v1'; for (const q of ['v1', 'v4', 'v9']) r.vis(q, q === n); r.trykk('merke:batteri_front', n === 'v9' ? '9 V' : n === 'v4' ? '4,5 V' : '1,5 V'); },

  motstand: (r) => {
    let svidd = 0;
    return (s, _a, dt, k) => { // lakken brunsvis over 250 °C og er svart når den har røket
      const R = storrelsestall(str(s, k), 100), T = tall(s.T, 20); if (s.rok) svidd = 1; else if (T < 60 && !s.royk && svidd >= 1) svidd = 0; else if (T > 230) svidd = Math.min(0.75, svidd + (dt * (T - 230)) / 400);
      r.trykk('trykk:motstand_ringer', `${R}|${Math.round(svidd * 8) / 8}`); r.trykk('merke:motstand_front', ohmtekst(R));
    };
  },
  skyvemotstand: (r) => { const l = r.del('loper'), slag = tall(l?.userData.slag, 0.062), x0 = l?.position.x ?? 0; let v = 0.5; return (s, _a, dt) => { v = mot(v, klem(tall(s.andel, 0.5)), dt, 0.05); if (l) l.position.x = x0 + (v * 2 - 1) * slag; }; },

  bryter: (r) => {
    const g = new Glimt(r, 0.011, 0.029, -0.004, 0.011, [3, 4.2, 7], 0.09); let v = 1, paa: boolean | null = null, I = 0;
    return (s, _a, dt) => { const p = !!s.pa; if (paa && !p && dt > 0 && I > 0.25) g.tenn(); paa = p; if (p) I = Math.abs(tall(s.I)); v = mot(v, p ? 0 : 1, dt, 0.045); r.drei('blad', v * 54 * G); g.oppdater(dt); };
  },
  trykknapp: (r) => { const d = r.del('knapp'), y0 = d?.position.y ?? 0; let v = 0; return (s, _a, dt) => { v = mot(v, s.pa ? 1 : 0, dt, 0.03); if (d) d.position.y = y0 - 0.0034 * v; }; },
  vendebryter: (r) => { const w = tall(r.del('arm')?.userData.vinkel, 0.42); let v = 0; return (s, _a, dt) => { v = mot(v, s.stilling === 'b' ? -1 : s.stilling === 'a' ? 1 : 0, dt, 0.06); r.drei('arm', v * w); }; },

  led: (r) => {
    const l = r.egetMat('ledlinse')!, b = r.egetMat('lys:brikke'), skjaer = lysskjaer(0.05), u = { uGlo: { value: new Color(0, 0, 0) } }; skjaer.position.set(0, 0.0335, -0.004); r.object.add(skjaer); r.egne.push({ dispose: skjaer.userData.kast as () => void }); let v = 0; const lys = new Color();
    koble(l, 'led', (s) => {
      Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uGlo;\nvoid main() {').replace('#include <opaque_fragment>', /* glsl */`
        float nv = saturate( dot( normal, normalize( vViewPosition ) ) ); outgoingLight += uGlo * ( 0.22 + 0.5 * nv + 2.6 * pow( nv, 7.0 ) ) + vec3( 1.0 ) * dot( uGlo, vec3( 0.12 ) ) * pow( nv, 16.0 ); diffuseColor.a = mix( 0.62, 0.96, pow( 1.0 - nv, 2.0 ) );
        #include <opaque_fragment>`);
    });
    return (s, _a, dt, k) => {
      const f = LED[ledfarge(str(s, k) || String(s.farge ?? 'rød'))], x = s.rok ? 0 : typeof s.lys === 'number' ? s.lys : klem(tall(s.I) / 0.02, 0, 1.5); v = mot(v, klem(x, 0, 1.5), dt, 0.04); l.color.set(f.linse); if (s.rok) l.color.multiplyScalar(0.35);
      lys.setRGB(...f.lys); const st = 0.02 * v + 2.6 * v * v; u.uGlo.value.copy(lys).multiplyScalar(st); if (b) { b.color.setRGB(0.3, 0.29, 0.27); b.emissive.copy(lys); b.emissiveIntensity = st * 9; } r.vis('trad', !s.rok);
      skjaer.visible = v > 0.02; skjaer.material.color.copy(lys).multiplyScalar(st * 0.34); r.lys = v > 0.02 ? { farge: lys, styrke: v * 0.12, punkt: [0, 0.034, -0.004] } : null;
      r.trykk('merke:led_front', { rod: 'Rød', gul: 'Gul', gronn: 'Grønn', bla: 'Blå', hvit: 'Hvit' }[ledfarge(str(s, k) || String(s.farge ?? 'rød'))]!);
    };
  },
  diode: (r) => (s) => { r.trykk('trykk:diode_kropp', s.rok ? 'rok' : ''); },

  elmotor: (r) => {
    const strek = r.medMat('plast_roed').filter((m) => m.userData.eier === 'aksel'); let rpm = 0, v = 0;
    return (s, _a, dt) => { rpm = mot(rpm, tall(s.rpm), dt, 0.08); const w = (rpm / 60) * 2 * Math.PI; v = (v + w * dt) % (2 * Math.PI); r.drei('aksel', v); for (const m of strek) m.visible = Math.abs(w) * LUKKER < 0.9; };
  },
  sikring: (r) => {
    const t = r.egetMat('fortinnet'), g = new Glimt(r, 0, 0.026, -0.004, 0.022, [7, 5.4, 3.2], 0.14); let rok: boolean | null = null, v = 0;
    return (s, _a, dt, k) => { const R = !!s.rok; if (R && rok === false && dt > 0) g.tenn(); rok = R; r.vis('trad', !R); r.vis('brent', R); v = mot(v, R ? 0 : klem(tall(s.varme)), dt, 0.1); if (t) settGlod(t, 20 + 900 * v ** 2, 1.4); g.oppdater(dt); r.trykk('merke:sikring_front', `${String(storrelsestall(str(s, k), 1)).replace('.', ',')} A`); };
  },
  kondensator: (r) => {
    const bul = new Mesh(new SphereGeometry(0.0062, 20, 8, 0, Math.PI * 2, 0, 1.2), new MeshStandardMaterial({ color: 0x3a2413, roughness: 0.5 })); bul.scale.y = 0.4; bul.visible = false; r.object.add(bul); r.egne.push(bul.geometry, bul.material as MeshStandardMaterial);
    return (s, _a, _dt, k) => { const x = str(s, k), n = /F/.test(x) && !/µ|u/.test(x) ? 'c1f' : storrelsestall(x, 1000) > 2500 ? 'c4700' : 'c1000'; for (const q of ['c1000', 'c4700', 'c1f']) r.vis(q, q === n); bul.visible = !!s.rok; bul.position.set(0.001, 0.017 + { c1000: 0.0235, c4700: 0.0385, c1f: 0.0505 }[n]!, -0.005); r.trykk('merke:kondensator_front', { c1000: '1000 µF', c4700: '4700 µF', c1f: '1 F' }[n]!); };
  },
  spole: (r) => {
    const K = new Klips(r, 30, paaPol);
    return (s, _a, dt, k) => { const n = storrelsestall(str(s, k), 600) < 400 ? '200' : '600'; r.vis('v200', n === '200'); r.vis('v600', n === '600'); r.vis('kjerne', s.kjerne !== false); r.trykk('merke:spole_front', `${n} vindinger`); r.trykk('merke:spole_flens', n); K.sett(s.kjerne === false ? 0 : tall(s.binders), dt, 0.012); };
  },
  binders: (r) => { r.vis('klips', false); const K = new Klips(r, 60, iSkaal); return (s, _a, dt) => K.sett(tall(s.antall, 40), dt); },
  kompass: (r) => (s) => r.drei('naal', tall(s.vinkel)),
  haandgenerator: (r) => { let f = 0, v = 0; return (s, _a, dt) => { f = mot(f, tall(s.fart), dt, 0.12); v += f * 2 * Math.PI * dt; r.drei('hjul', v % (2 * Math.PI)); r.drei('trinse', (v * 7.2) % (2 * Math.PI)); const h = r.anker('sveiv'); if (h) h.position.set(-0.03 + 0.037 * Math.cos(v), 0.077 + 0.037 * Math.sin(v), 0.042); }; },
  varmespiral: (r) => {
    const m = r.egetMat('gloedetraad'), S = varmeslor(); S.mesh.position.set(0, 0.012, 0); r.object.add(S.mesh); r.egne.push(S.mesh.geometry, S.mesh.material as ShaderMaterial); let T = 20, st = 0;
    return (s, _a, dt, k) => {
      T = mot(T, tall(s.T, 20), dt, 0.25); const g = m ? settGlod(m, s.rok ? 20 : T, 1.1) : 0; if (g > 0.15) r.lys = { farge: new Color(...F), styrke: 0.12 * g * g, punkt: [0, 0.016, 0] }; else r.lys = null;
      const P_ = Math.abs(tall(s.U) * tall(s.I)), vaat = typeof k.flate === 'number' && k.flate > 0.03; st = mot(st, vaat ? klem(Math.sqrt(P_ / 25), 0, 1.2) : 0, dt, 1.2); S.u.uTid.value += dt; S.mesh.visible = st > 0.02; S.u.uStyrke.value = st; S.u.uH.value = Math.max(0.01, (k.flate ?? 0.07) - 0.012);
    };
  },
  frukt: (r) => (s, _a, _dt, k) => { const n = str(s, k) || 'sitron'; for (const q of ['sitron', 'appelsin', 'eple', 'potet']) r.vis(q, q === n); },
};
