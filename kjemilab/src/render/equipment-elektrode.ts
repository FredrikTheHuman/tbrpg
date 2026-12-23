/** Elektroder: form og metall etter tilstanden, utfelling og gassperler på den delen som står i væsken, og bøyen over glasskanten. */
import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, DynamicDrawUsage, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Path, Quaternion, Shape, SphereGeometry, Vector3, type BufferGeometry, type IUniform, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kroklengde } from '../lab/catalog.ts';
import { LOS } from '../lab/catalog-strom.ts';
import { Metallvekst, vokser } from './effects/metallvekst.ts';
import { utstyrsglass } from './equipment-glass.ts';
import { klem, mot, slump, tall, type Oppforsel } from './equipment-hjelp.ts';
import { erMesh, koble } from './equipment-material.ts';
import type { Rigg } from './equipment.ts';
import { Slag, type Stykke } from './vessel/kropper.ts';

/** F0 (lineær), ruhet og metallisk for elektrodene, litt anløpt som på skolen. */
export const METALL: Record<string, [[number, number, number], number, number]> = {
  Cu: [[0.82, 0.47, 0.31], 0.32, 1], Zn: [[0.56, 0.59, 0.62], 0.42, 1], C: [[0.028, 0.029, 0.031], 0.48, 0.2], Pt: [[0.66, 0.62, 0.57], 0.26, 1], Fe: [[0.44, 0.42, 0.40], 0.40, 1],
  Ag: [[0.90, 0.88, 0.84], 0.24, 1], Pb: [[0.30, 0.31, 0.34], 0.55, 1], Ni: [[0.60, 0.55, 0.48], 0.28, 1], Mg: [[0.55, 0.55, 0.54], 0.48, 1], Al: [[0.80, 0.81, 0.82], 0.34, 1],
};
/** Nyutfelt metall er mørkere og mattere enn blankt. */
const BELEGG: Record<string, [number, number, number]> = { Cu: [0.42, 0.13, 0.065], Ag: [0.52, 0.52, 0.50], Zn: [0.17, 0.18, 0.19], Pb: [0.13, 0.14, 0.16], Ni: [0.30, 0.28, 0.25], Fe: [0.14, 0.13, 0.12], AlO: [0.60, 0.60, 0.58] };
/** Metall som er felt ut sakte, er tett og nesten blankt. Nytt kobber er lyst lakserosa. */
const TETT: Record<string, [number, number, number]> = { Cu: [0.93, 0.50, 0.36], Ag: [0.86, 0.85, 0.82], Zn: [0.60, 0.62, 0.65], Ni: [0.66, 0.61, 0.54], Pb: [0.34, 0.35, 0.38], Fe: [0.50, 0.48, 0.45] };
/** Modellen er 120 mm, så det er plass til klemmer øverst, og labverdenen henter høyden fra den (MODELL_INFO). I krok er elektroden kortere, se `kroklengde`. */
/** Molvolum, cm³/mol. */
const MOLVOL: Record<string, number> = { Ag: 10.27, Cu: 7.11, Pb: 18.26, Sn: 16.29, Zn: 9.16, Ni: 6.59, Fe: 7.09 };
const L = 0.12, SINKLAG = 6.9e-3, BOY = 0.004, NED = 0.012;
type Form = 'strimmel' | 'plate' | 'stang' | 'folie' | 'spiker' | 'blyant' | 'trad' | 'nokkel';
const FORMER: Form[] = ['strimmel', 'plate', 'stang', 'folie', 'spiker', 'blyant', 'trad', 'nokkel'];
/** Kan bøyes over kanten, halv bredde og halv tykkelse (eller radius), m. */
const MAAL: Record<Form, { boyes: boolean; b: number; t: number }> = {
  strimmel: { boyes: true, b: 0.0075, t: 0.0005 }, plate: { boyes: true, b: 0.02, t: 0.0005 }, folie: { boyes: true, b: 0.005, t: 0.0002 }, trad: { boyes: true, b: 0, t: 0.0005 },
  nokkel: { boyes: true, b: 0.0095, t: 0.0011 },
  stang: { boyes: false, b: 0, t: 0.003 }, spiker: { boyes: false, b: 0, t: 0.002 }, blyant: { boyes: false, b: 0, t: 0.001 },
};

/** Forniklet låsnøkkel, 66 mm, som henger i en blank tråd. Skjæret er nederst, så det er det som står dypest. */
function nokkelform(): BufferGeometry {
  const mm = 1e-3, s = new Shape(), H = 66; // omrisset går mot klokka fra tuppen
  s.moveTo(-3.6 * mm, 3 * mm); s.lineTo(-0.6 * mm, 0); s.lineTo(1.4 * mm, 1.4 * mm); for (const [x, y] of [[3.3, 4.4], [2.0, 7.2], [2.0, 8.4], [3.9, 11.4], [3.9, 12.4], [1.6, 15.4], [1.6, 16.4], [3.2, 18.6], [3.2, 20.0], [1.9, 22.4], [1.9, 23.2], [4.1, 26.6], [4.1, 39.4], [6.2, 40.4], [6.2, 42.6]]) s.lineTo(x * mm, y * mm);
  s.bezierCurveTo(13.4 * mm, 44.4 * mm, 13.6 * mm, 64.5 * mm, 0, H * mm); s.bezierCurveTo(-13.6 * mm, 64.5 * mm, -13.4 * mm, 44.4 * mm, -6.2 * mm, 42.6 * mm); s.lineTo(-6.2 * mm, 40.4 * mm); s.lineTo(-3.6 * mm, 39.4 * mm); s.closePath();
  const hull = new Path(); hull.absellipse(0, 60.2 * mm, 3 * mm, 2.4 * mm, 0, 2 * Math.PI, true); s.holes.push(hull);
  const n = new ExtrudeGeometry(s, { depth: 1.5 * mm, bevelThickness: 0.35 * mm, bevelSize: 0.35 * mm, bevelSegments: 2, curveSegments: 20 }); n.translate(0, 0, -0.75 * mm);
  // Det freste sporet langs bladet ses som to rette kanter.
  const P = n.getAttribute('position') as BufferAttribute; for (let i = 0; i < P.count; i++) if (P.getX(i) < -13.4 * mm) P.setX(i, -13.4 * mm);
  const t = new CylinderGeometry(0.45 * mm, 0.45 * mm, L - 61 * mm, 10, 60).toNonIndexed(); t.translate(0, (L + 61 * mm) / 2, 0.6 * mm); const uv = (q: BufferGeometry, a: number, b: number) => { const A = q.getAttribute('uv') as BufferAttribute; for (let i = 0; i < A.count; i++) A.setXY(i, A.getX(i) * a, A.getY(i) * b); }; uv(n, 0.62, 0.62); uv(t, 0.002, 0.037); // samme målestokk som modellene
  const g = mergeGeometries([n, t])!; n.dispose(); t.dispose(); return g;
}

interface Belegg { uBelegg: IUniform<number>; uBeleggH: IUniform<number>; uBeleggF: IUniform<Color>; uBeleggM: IUniform<number>; uVekst: IUniform<number>; /** 0–1: tært matt under vannlinja, pusset blankt, og våt etter skylling. */ uEtset: IUniform<number>; uBlank: IUniform<number>; uVaat: IUniform<number> }
/** Avsetning på den delen av elektroden som står i væsken. uBeleggM: 0 = matt og ru, 1 = blankt metall. uVekst: tykkelsen på krystallene, m. */
function beleggmateriale(m: MeshStandardMaterial): Belegg {
  const u: Belegg = { uBelegg: { value: 0 }, uBeleggH: { value: 0.05 }, uBeleggF: { value: new Color() }, uBeleggM: { value: 0 }, uVekst: { value: 0 }, uEtset: { value: 0 }, uBlank: { value: 0 }, uVaat: { value: 0 } };
  const STOY = 'float hb( vec2 p ){ return fract( sin( dot( floor( p ), vec2( 12.99, 78.23 ) ) ) * 43758.5 ); } float sb( vec2 p ){ vec2 f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( hb( p ), hb( p + vec2( 1, 0 ) ), f.x ), mix( hb( p + vec2( 0, 1 ) ), hb( p + 1.0 ), f.x ), f.y ); }';
  koble(m, 'belegg', (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 lok; varying vec3 vLok; uniform float uBeleggH, uVekst;\n${STOY}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLok = lok; transformed += normalize( normal ) * uVekst * ( 0.25 + 1.2 * sb( lok.xy * 700.0 + lok.z * 900.0 ) + 1.1 * sb( lok.xy * 230.0 + 3.0 ) ) * ( 1.0 - smoothstep( uBeleggH - 0.004, uBeleggH, lok.y ) );');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vLok; uniform float uBelegg, uBeleggH, uBeleggM, uEtset, uBlank, uVaat; uniform vec3 uBeleggF; float bel, ets, draap, draH;
        // Dråpene som blir hengende etter skylling: runde kupler i to størrelser, spredt tilfeldig. Gir høyden i meter.
        float draaper( vec2 p, float v ){ float h = 0.0; for ( int k = 0; k < 2; k ++ ) { float c = k == 0 ? 0.0052 : 0.0023; vec2 q = p / c + float( k ) * 7.3, g = floor( q );
          for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) { vec2 o = g + vec2( i, j ); vec3 r = fract( sin( vec3( dot( o, vec2( 127.1, 311.7 ) ), dot( o, vec2( 269.5, 183.3 ) ), dot( o, vec2( 419.2, 371.9 ) ) ) ) * 43758.5 );
            float R = ( 0.14 + 0.24 * r.z ) * v * step( 0.5, fract( r.z * 7.7 + r.x ) ); if ( R < 0.02 ) continue; vec2 d = q - o - 0.25 - 0.5 * r.xy; d.y *= 0.84; h = max( h, 0.5 * R * c * ( 1.0 - dot( d, d ) / ( R * R ) ) ); } } return h; }\n${STOY}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bs = sb( vLok.xy * 900.0 ) * 0.5 + sb( vLok.xy * 2600.0 + vLok.z * 500.0 ) * 0.5; bel = ( 1.0 - smoothstep( uBeleggH - 0.0012, uBeleggH + 0.0006, vLok.y + bs * 0.001 ) ) * smoothstep( bs * 0.75, bs * 0.75 + 0.25, uBelegg );
        diffuseColor.rgb = mix( diffuseColor.rgb, uBeleggF * mix( 0.30 + 1.25 * bs * bs + 0.35 * sb( vLok.xy * 190.0 + 7.0 ), 1.0, uBeleggM ), bel );
        ets = uEtset * ( 1.0 - smoothstep( uBeleggH - 0.0008, uBeleggH + 0.0004, vLok.y + bs * 0.0006 ) ) * ( 1.0 - bel ); diffuseColor.rgb *= 1.0 - ets * ( 0.26 + 0.3 * bs ); diffuseColor.rgb = mix( diffuseColor.rgb, min( vec3( 0.97 ), diffuseColor.rgb * 1.22 + 0.03 ), uBlank * ( 1.0 - bel ) * ( 1.0 - ets ) );
        // Vannet blir hengende som en film med dråper.
        draH = uVaat > 0.02 ? draaper( vLok.xy + vLok.z * 0.7, sqrt( uVaat ) ) : 0.0; draap = smoothstep( 0.0, 0.00003, draH ); diffuseColor.rgb *= 1.0 - 0.10 * uVaat;`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        { // ru, kornete overflate på det utfelte metallet
          float hb1 = ( bs + 0.6 * sb( vLok.xy * 420.0 + vLok.z * 300.0 ) ) * 0.00042 * bel * ( 1.0 - uBeleggM ) + bs * 0.00010 * ets + draH; vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), R1 = cross( sy, normal ), R2 = cross( normal, sx ); float dt1 = dot( sx, R1 ) * ( gl_FrontFacing ? 1.0 : - 1.0 );
          normal = normalize( abs( dt1 ) * normal - sign( dt1 ) * ( dFdx( hb1 ) * R1 + dFdy( hb1 ) * R2 ) );
        }`)
      .replace('#include <metalnessmap_fragment>', 'roughnessFactor = mix( roughnessFactor, mix( 0.78, 0.40, uBeleggM ), bel ); roughnessFactor = mix( roughnessFactor, 0.72, ets ); roughnessFactor *= 1.0 - 0.45 * uBlank * ( 1.0 - bel ) * ( 1.0 - ets ); roughnessFactor = mix( roughnessFactor * ( 1.0 - 0.35 * uVaat ), 0.04, draap );\n#include <metalnessmap_fragment>\nmetalnessFactor = mix( metalnessFactor, mix( 0.35, 1.0, uBeleggM ), bel ); metalnessFactor *= 1.0 - 0.45 * ets;');
  });
  return u;
}

/** Strimmelen ned i glasset, over kanten og ned på utsiden. Den dreies så bredsiden vender mot glassveggen. */
class Boyd {
  private sist = ''; private geo = new Map<Mesh, { fra: BufferGeometry; til: BufferGeometry | null }>();
  constructor(r: Rigg) { r.egne.push({ dispose: () => this.geo.forEach((g) => g.til?.dispose()) }); }
  sett(ms: Mesh[], kant: { x: number; y: number } | null | undefined): void {
    const n = kant ? `${ms[0]?.uuid} ${Math.round(kant.x * 4000)} ${Math.round(kant.y * 4000)}` : ''; if (n === this.sist) return; this.sist = n;
    for (const m of ms) {
      let g = this.geo.get(m); if (!g) this.geo.set(m, (g = { fra: m.geometry, til: null })); if (!kant) { m.geometry = g.fra; continue; }
      g.til?.dispose(); const til = (g.til = g.fra.clone()), P = til.getAttribute('position') as BufferAttribute, F = g.fra.getAttribute('position'), N0 = g.fra.getAttribute('normal'), N = new BufferAttribute(new Float32Array(N0.count * 3), 3);
      const y1 = kant.y - BOY + 0.0011, bue = (Math.PI / 2) * BOY, vann = Math.max(0, kant.x * 2 - 2 * BOY - (kant.x - 0.0045)), sk = Math.max(1, (y1 + 2 * bue + vann + NED) / L);
      for (let i = 0; i < P.count; i++) {
        const s = F.getY(i) * sk, x = F.getZ(i), z = -F.getX(i), nx = N0.getZ(i), nz = -N0.getX(i), ny = N0.getY(i); let cx = 0, cy = s, a = 0; // a = dreiningen av tangenten fra +y mot +x
        if (s > y1) { a = Math.min(Math.PI / 2, (s - y1) / BOY); cx = BOY * (1 - Math.cos(a)); cy = y1 + BOY * Math.sin(a); let q = s - y1 - bue; if (q > 0) { cx += Math.min(q, vann); q -= vann; if (q > 0) { const b = Math.min(Math.PI / 2, q / BOY); a += b; cx += BOY * Math.sin(b); cy -= BOY * (1 - Math.cos(b)); q -= bue; if (q > 0) cy -= q; } } }
        const c = Math.cos(a), k = Math.sin(a); P.setXYZ(i, cx + x * c, cy - x * k, z); N.setXYZ(i, nx * c + ny * k, ny * c - nx * k, nz);
      }
      til.setAttribute('normal', N); til.computeBoundingSphere(); til.computeBoundingBox(); m.geometry = til;
    }
  }
}

/** Gassperler som sitter på flaten, vokser og slipper. Strømmen av frie bobler lages av effects/bobler.ts. */
class Perler {
  private m: InstancedMesh; private n = 150; private fase = new Float32Array(this.n); private M = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private e = new Vector3(); private v = 0;
  constructor(r: Rigg, i: Group) {
    const mat = utstyrsglass({ massiv: true, farge: new Color(1, 1, 1) }), geo = new SphereGeometry(1, 10, 8); this.m = new InstancedMesh(geo, mat, this.n); this.m.instanceMatrix.setUsage(DynamicDrawUsage); this.m.visible = false; this.m.frustumCulled = false; this.m.raycast = () => {}; this.m.renderOrder = 2; this.m.name = 'gassperler'; i.add(this.m);
    r.egne.push(mat, geo, { dispose: () => this.m.dispose() }); for (let k = 0; k < this.n; k++) this.fase[k] = slump(k * 3);
  }
  /** mLs = gass per sekund. y0–y1 = den våte, bare delen. */
  oppdater(mLs: number, f: { b: number; t: number; dreid: boolean }, y0: number, y1: number, dt: number): void {
    this.v = mot(this.v, klem(Math.sqrt(mLs / 0.06), 0, 1.3), dt, 0.8); this.m.visible = this.v > 0.02 && y1 > y0; if (!this.m.visible) return; const ant = Math.min(this.n, Math.round(this.n * Math.min(1, this.v)));
    for (let k = 0; k < ant; k++) {
      const T = 0.7 + 1.8 * slump(k + 17), f0 = this.fase[k]; let a = f0 + (dt / T) * (0.5 + 0.7 * this.v); if (a > 1) a -= Math.floor(a); this.fase[k] = a; const r = (0.00012 + 0.00042 * slump(k + 71)) * Math.sqrt(a), y = y0 + (y1 - y0) * slump(k + 5), u = slump(k + 33) * 2 - 1, s = k % 2 ? 1 : -1;
      if (f.b) { this.p.set(u * f.b, y, s * (f.t + r * 0.7)); if (f.dreid) this.p.set(this.p.z, y, -this.p.x); } else { const v = u * Math.PI; this.p.set(Math.cos(v) * (f.t + r * 0.7), y, Math.sin(v) * (f.t + r * 0.7)); }
      this.m.setMatrixAt(k, this.M.compose(this.p, this.q, this.e.setScalar(r)));
    }
    this.m.count = ant; this.m.instanceMatrix.needsUpdate = true;
  }
}

/** Krystallene som vokser ut fra delen av elektroden som står i løsningen. */
class Vekst {
  private v: Metallvekst | null = null; private fra: BufferGeometry | null = null; private hull: Mesh | null = null; private sk = 1;
  constructor(r: Rigg, private i: Group) { r.egne.push({ dispose: () => this.bort() }); }
  private bort() { this.v?.dispose(); this.v = null; if (this.hull) { this.hull.removeFromParent(); this.hull.geometry.dispose(); (this.hull.material as MeshBasicMaterial).dispose(); this.hull = null; } }
  /** um: tykkelsen som jevnt lag. h: hvor høyt belegget når, m. tett 0–1: 1 = blankt lag uten krystaller. */
  sett(sub: string, um: number, ms: readonly Mesh[], h: number, sk: number, tett: number, kant: { x: number } | null | undefined): void {
    if (!(um > 0.05) || !ms.length || tett > 0.95) { if (this.v) this.bort(); return; }
    if (!this.v || this.v.sub !== sub || this.fra !== ms[0].geometry || this.sk !== sk) {
      this.bort(); this.fra = ms[0].geometry; this.sk = sk; this.v = new Metallvekst(ms.map((m) => m.geometry), sub, 1, [new Matrix4().makeScale(1, sk, 1)], 1400); this.i.add(this.v.mesh);
      // Glasset leter etter ting i bildet sitt der denne usynlige kassen er, for krystallene stikker utenfor den kjente formen på elektroden.
      this.hull = new Mesh(new BoxGeometry(0.02, 1, 0.012), new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })); this.hull.userData.egenForm = true; this.hull.raycast = () => {}; this.i.add(this.hull);
    }
    this.hull!.scale.y = Math.max(0.004, h); this.hull!.position.y = this.hull!.scale.y / 2;
    this.v.sett(um, (p) => p.y < h - 0.0004 && (!kant || p.x < kant.x * 0.8), String(Math.round(h * 1500)), tett);
  }
}

export const elektrode: Oppforsel = (r) => {
  const m = r.egetMat('el')!, b = beleggmateriale(m), indre = new Group(); indre.add(...r.object.children.filter((o) => !o.userData.anker)); r.object.add(indre); let h = 0.05, hl = -1;
  // Nøkkelen er bygd her og har ikke modellens skyggekart, men samme farge og belegg.
  const mn = m.clone(); mn.onBeforeCompile = m.onBeforeCompile; mn.customProgramCacheKey = m.customProgramCacheKey; mn.vertexColors = false; mn.aoMap = null; r.egne.push(mn);
  { const n = new Mesh(nokkelform(), mn); n.userData.del = 'nokkel'; n.name = 'nokkel'; n.castShadow = n.receiveShadow = true; n.visible = false; indre.add(n); r.deler.set('nokkel', n); r.nyePick.push(n); r.egne.push(n.geometry); }
  for (const f of FORMER) r.del(f)?.traverse((o) => { if (erMesh(o) && !o.geometry.getAttribute('lok')) o.geometry.setAttribute('lok', new BufferAttribute(Float32Array.from({ length: o.geometry.getAttribute('position').count * 3 }, (_, i) => o.geometry.getAttribute('position').getComponent(Math.floor(i / 3), i % 3)), 3)); });
  // Det beholderen trenger for å bryte bildet av elektroden riktig.
  const stykke: Stykke = { a: new Vector3(), b: new Vector3(), ra: 0.003, rb: 0.003, farge: [0, 0, 0], slag: Slag.metall, bredde: new Vector3() }; r.object.userData.kropp = [stykke];
  const boyd = new Boyd(r), perler = new Perler(r, indre), vekst = new Vekst(r, indre), fot = r.del('fot'), klemme = r.anker('klemme'), K0 = klemme?.position.clone();
  return (s, _a, dt, k) => {
    const x = (s.sub as string) ?? 'Cu', st = String(k.storrelse ?? s.storrelse ?? 'strimmel'), galv = st === 'galvanisert', f: Form = galv || st === 'spiker' ? 'spiker' : st === 'plate' || st === 'blyant' || st === 'trad' || st === 'nokkel' ? st : x === 'C' ? 'stang' : x === 'Pt' ? 'folie' : 'strimmel', M = MAAL[f];
    for (const q of FORMER) r.vis(q, q === f);
    const [c, ru, me] = METALL[galv ? 'Zn' : x] ?? METALL.Cu; m.color.setRGB(...c); m.roughness = ru; m.metalness = me; mn.color.copy(m.color); mn.roughness = ru; mn.metalness = me;
    // Det som er felt ut på elektroden, i mol per stoff. Det det er mest av, bestemmer fargen.
    const B = (s.belegg ?? {}) as Record<string, number>; let sum = 0, mest = ''; for (const [n, v] of Object.entries(B)) { if (galv && n === 'Zn') continue; const q = tall(v); if (q > 1e-8) { sum += q; if (!mest || q > tall(B[mest])) mest = n; } }
    // Nytt metall på samme metall, som kobberet på katoden i en daniellcelle. Strømtettheten avgjør om det er tett og blankt eller løse, mørke korn.
    const nytt = tall(s.nytt); if (nytt > 1e-7 && nytt > sum) { sum += nytt; mest = x; } const los = s.beleggJ === undefined ? 1 : klem((tall(s.beleggJ) / LOS - 0.5) * 2);
    b.uEtset.value = 1 - Math.exp(-tall(s.etset) / 0.12); b.uBlank.value = klem(tall(s.blank)); b.uVaat.value = mot(b.uVaat.value, klem(tall(s.vaat)), dt, 0.25);
    const n = mest.startsWith('Al2O3') ? 'AlO' : mest.replace(/[^A-Za-z].*$/, ''), bort = galv ? klem(1 - tall(B.Zn, SINKLAG) / SINKLAG) : 0, jern = galv && sum < 1e-5 && bort > 0.02, F = jern ? METALL.Fe[0] : (n === 'AlO' && (s.farget as [number, number, number] | undefined)) || (BELEGG[n] ?? METALL[n]?.[0] ?? [0.09, 0.07, 0.06]);
    // På sink felles metallet ut som en mørk svamp.
    const svamp = x === 'Zn' && n !== 'Zn' && !jern ? 0.42 : 1; b.uBeleggF.value.setRGB(F[0] * svamp, F[1] * svamp, F[2] * svamp);
    const tett = !jern && TETT[n] ? 1 - los : 0; if (tett) { const T = TETT[n], u = b.uBeleggF.value; u.setRGB(u.r + (T[0] - u.r) * tett, u.g + (T[1] - u.g) * tett, u.b + (T[2] - u.b) * tett); }
    b.uBeleggM.value = jern ? 0.6 : 0.92 * tett; b.uBelegg.value = jern ? klem(bort * 1.25) : klem(Math.sqrt(sum / (2e-4 - 1.4e-4 * tett))); b.uVekst.value = jern ? 0 : 0.00045 * klem(sum / 6e-3) * (1 - 0.9 * tett) * (los && s.beleggJ !== undefined ? 1.5 : 1);
    const krok = !!s.krok || st === 'krok', Lk = kroklengde({ storrelse: st }), sk = krok ? Lk / L : 1; h = mot(h, tall(s.dybde, 0.05), dt, 0.3); const H = tall(s.beleggH, tall(s.dybde) || 0.05); hl = hl < 0 ? H : mot(hl, H, dt, 0.3); b.uBeleggH.value = hl / sk; // belegget sitter igjen når elektroden er løftet opp
    for (const q of FORMER) { const d = r.del(q); if (d) d.scale.y = sk; } if (fot) { fot.visible = krok; fot.scale.y = 0.42; fot.position.y = Lk - L * 0.42; }
    // Hengt over kanten: det som kan bøyes, bøyes. Stive stenger lener seg mot kanten.
    const kant = krok ? null : k.kant, ms: Mesh[] = []; r.del(f)?.traverse((o) => { if (erMesh(o)) ms.push(o); }); boyd.sett(ms, M.boyes ? kant : null); indre.rotation.z = kant && !M.boyes ? -Math.atan(Math.max(0, kant.x - M.t - 0.001) / Math.max(0.02, kant.y)) : 0;
    if (klemme && K0) { if (kant && M.boyes) klemme.position.set(kant.x, kant.y + 0.002, 0); else klemme.position.copy(K0).applyQuaternion(indre.quaternion); }
    // Krystaller vokser bare ut når et edlere metall felles på et uedlere, eller når strømmen er så stor at laget blir løst.
    const flate = (M.b ? 4 * M.b : 2 * Math.PI * M.t) * Math.max(0.004, hl) * 1e4, um = jern || !vokser(n) ? 0 : ((sum * (MOLVOL[n] ?? 8)) / flate) * 1e4; vekst.sett(n, um * (n === x ? 0.4 : 1), ms, hl, sk, tett, kant && M.boyes ? kant : null);
    const hengt = !!(kant && M.boyes), topp = hengt ? kant!.y - BOY : krok ? Lk : L, sb = klem(b.uBelegg.value * 1.3) * 0.8;
    stykke.a.set(0, 0, 0).applyQuaternion(indre.quaternion); stykke.b.set(0, topp, 0).applyQuaternion(indre.quaternion); stykke.ra = stykke.rb = M.b || M.t; stykke.flat = M.b ? Math.max(M.t, 0.0003) : 0; if (hengt) stykke.bredde!.set(0, 0, 1); else stykke.bredde!.set(1, 0, 0);
    stykke.farge = [0, 1, 2].map((i) => c[i] + ([b.uBeleggF.value.r, b.uBeleggF.value.g, b.uBeleggF.value.b][i] - c[i]) * sb) as [number, number, number]; stykke.slag = me > 0.5 && sb < 0.5 ? Slag.metall : Slag.matt;
    const g = s.gass as { mLs?: number } | null | undefined; perler.oppdater(tall(g?.mLs), { ...M, dreid: !!(kant && M.boyes) }, 0.0005, f === 'folie' ? Math.min(h, 0.026) : Math.min(h, krok ? Lk - 0.016 : L), dt);
  };
};
