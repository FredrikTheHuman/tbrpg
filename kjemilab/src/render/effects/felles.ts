/**
 * Felles grunnlag for effektene.
 *
 * Avtale med pipelinen (alt er frivillig; uten den virker effektene i en vanlig three-scene):
 *  - Halvgjennomsiktige effekter ligger på kameralag `FX_LAG.effekt`, varmeflimmer på `FX_LAG.brytning`.
 *    I en enkel scene: `camera.layers.enable(FX_LAG.effekt)`. Ugjennomsiktige deler ligger på lag 0.
 *  - Tegn lag 0 (og glass) til et HDR-mål med dybdetekstur, sett `FX.uDybde/uHarDybde/uOppl` og tegn
 *    effektlaget i et mål uten den dybden som vedlegg. Da blir overgangene myke og riktig avskåret.
 *  - Sett `FX.uFarge/uHarFarge` til en kopi av bildet før brytningslaget tegnes.
 *  - `FX.uMiljo` er et ekvirektangulært HDR-kart (mipmaps på) for refleksjoner i dråper, bobler og stråler.
 *  - Lineær HDR der hvitt papir i rommet ≈ 1. `FX.uLysskala` skalerer all egenlysning til rommets eksponering.
 */
import {
  AdditiveBlending, BackSide, BoxGeometry, Camera, Color, CustomBlending, Data3DTexture, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  MultiplyBlending, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, RedFormat, RepeatWrapping, RGBAFormat, ShaderMaterial, Vector2,
  Vector3, Vector4, SrcColorFactor, ZeroFactor, type IUniform, type Object3D, type Texture, type WebGLRenderer,
} from 'three';
import type { P2 } from '../../lab/profiles.ts';
import { VOLUM_VERT, volumFrag } from './glsl.ts';
import { slump } from './tilfeldig.ts';

export interface Effekt<P = Record<string, unknown>> {
  readonly object: Object3D;
  /** dt i sekunder. params slås sammen med gjeldende verdier. Ingen allokering, deterministisk. */
  update(dt: number, params?: Partial<P>): void;
  dispose(): void;
}

export const FX_LAG = { opak: 0, effekt: 2, brytning: 3 } as const;

/**
 * Alt her tegnes etter beholderen det er i: orden > 10 000 gjør at pipelinen regner det som nærmere enn glasset. Ellers
 * ville flammer og røyk rett over en væske blitt hentet fra bildet bak flaten og havnet for høyt. Bobler, krystaller og
 * virvler nede i væsken regner ut brytningen selv.
 */
export const FX_ORDEN = { gassrom: 20040, iVaeske: 20050, overflate: 20060, bobler: 20062, utenfor: 20100, flamme: 20110, varme: 20120 } as const;

export type Kvalitet = 'enklest' | 'lav' | 'middels' | 'høy' | 'ultra';
const STEGFAKTOR: Record<Kvalitet, number> = { enklest: 0.45, lav: 0.6, middels: 0.8, høy: 1, ultra: 1.5 };

const tom = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
tom.needsUpdate = true;

/** Miljøkartet slås opp uskarpt for diffust lys, så det må ha mipmaps uansett hvem som setter det. */
function miljoUniform() {
  let t: Texture = tom;
  return {
    get value() { return t; },
    set value(k: Texture) {
      t = k ?? tom; if (t === tom) return;
      if (!t.generateMipmaps || t.minFilter !== LinearMipmapLinearFilter) { t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.needsUpdate = true; }
      t.wrapS = RepeatWrapping;
      const b = (t.image as { width?: number } | undefined)?.width ?? 1024; FX.uMiljoLod.value = Math.max(0, Math.log2(b / 1024) + 0.5);
    },
  };
}

/** Delte uniforms. Objektene er de samme i alle effektmaterialer, så det holder å sette `.value` ett sted. */
export const FX = {
  uStoy: { value: null as Texture | null },
  uDybde: { value: tom as Texture },
  uHarDybde: { value: 0 },
  /** nær og fjern plan for kameraet dybdeteksturen er tegnet med */
  uNF: { value: new Vector2(0.01, 20) },
  uOppl: { value: new Vector2(1, 1) },
  uFarge: { value: tom as Texture },
  uHarFarge: { value: 0 },
  uMiljo: miljoUniform(),
  uHarMiljo: { value: 0 },
  uMiljoStyrke: { value: 1 },
  uMiljoRot: { value: 0 },
  /** Ekstra uskarphet, avhengig av kartets oppløsning. */
  uMiljoLod: { value: 0 },
  uLysskala: { value: 1 },
  uStegF: { value: 1 },
};
export function settKvalitet(k: Kvalitet) { FX.uStegF.value = STEGFAKTOR[k]; }
/** Antall steg langs strålen, som uttrykk i skyggeleggeren. Følger kvaliteten uten at programmet kompileres på nytt. */
export const antallSteg = (n: number | 'uStegN') => `max(6,int(uStegF*${n === 'uStegN' ? n : n + '.'}+.5))`;

export function fxUniforms(ekstra: Record<string, IUniform> = {}): Record<string, IUniform> {
  if (!FX.uStoy.value) FX.uStoy.value = lagStoy();
  return { ...FX, uDekke: { value: new Vector4() }, uMerke: { value: new Vector4() }, ...ekstra };
}

// ---------------------------------------------------------------- tall og farger

export { slump };
export const klem = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mykt = (a: number, b: number, x: number) => { const t = klem((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bland = (a: number, b: number, t: number) => a + (b - a) * t;
/** Mykt mot mål, uavhengig av bildefrekvens. tau i sekunder. */
export const mot = (x: number, mal: number, dt: number, tau: number) => mal + (x - mal) * Math.exp(-dt / tau);

export type Rgb = readonly [number, number, number];

/** Under 1000 K faller det synlige lyset mye brattere med temperaturen (Wien ved 600 nm). Faktor på styrken: ved 660 °C er gløden mørkerød og svak. */
export const morkroed = (T: number) => (T >= 1000 ? 1 : Math.exp(24000 * (1 / 1000 - 1 / T) - (T - 1000) / 160));

/**
 * Fargen på et sort legeme i lineær sRGB, normert så største kanal er 1.
 * Kromatisiteten er Kim m.fl. sin tilnærming (1667–25000 K), forlenget lineært nedover.
 */
export function sortlegeme(K: number, ut: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const T = Math.max(1000, K), q = 1e3 / T;
  const x = T < 4000 ? -0.2661239 * q ** 3 - 0.234358 * q ** 2 + 0.8776956 * q + 0.17991 : -3.0258469 * q ** 3 + 2.1070379 * q ** 2 + 0.2226347 * q + 0.24039;
  const y = T < 2222 ? -1.1063814 * x ** 3 - 1.3481102 * x ** 2 + 2.18555832 * x - 0.20219683
    : T < 4000 ? -0.9549476 * x ** 3 - 1.37418593 * x ** 2 + 2.09137015 * x - 0.16748867 : 3.081758 * x ** 3 - 5.8733867 * x ** 2 + 3.75112997 * x - 0.37001483;
  const X = x / y, Z = (1 - x - y) / y;
  const r = 3.2406 * X - 1.5372 - 0.4986 * Z, g = -0.9689 * X + 1.8758 + 0.0415 * Z, b = 0.0557 * X - 0.204 + 1.057 * Z;
  const m = Math.max(r, g, b);
  ut[0] = Math.max(0, r / m); ut[1] = Math.max(0, g / m); ut[2] = Math.max(0, b / m);
  return ut;
}

/**
 * Flammefarger i lineær sRGB. Metningen er høy fordi utslippet er linjespektre; kanaler under null er kuttet.
 * Na 589 nm, K 766/404 nm, Li 671 nm, Ca 622/554 nm (CaOH), Sr 605–680 nm, Ba 524/553 nm, Cu 510–550 nm + CuCl 435 nm.
 */
export const FLAMMEFARGER: Record<string, Rgb> = {
  Li: [1.0, 0.02, 0.09], Na: [2.0, 1.04, 0.0], K: [0.55, 0.17, 1.0], Rb: [0.9, 0.12, 0.5], Cs: [0.45, 0.3, 1.0],
  Ca: [1.0, 0.13, 0.0], Sr: [1.0, 0.0, 0.015], Ba: [0.32, 1.0, 0.03], Cu: [0.03, 1.0, 0.54], B: [0.12, 1.0, 0.1],
};
export const rgb = (c: Rgb | string | undefined, ut: Vector3): Vector3 => {
  if (!c) return ut.set(0, 0, 0);
  if (typeof c !== 'string') return ut.set(c[0], c[1], c[2]);
  const f = FLAMMEFARGER[c];
  if (f) return ut.set(f[0], f[1], f[2]);
  _farge.set(c);
  return ut.set(_farge.r, _farge.g, _farge.b);
};
const _farge = new Color();

// ---------------------------------------------------------------- støy

/** 32³ RGBA: tre uavhengige periodiske Perlin-felt og et cellefelt (avstand til nærmeste punkt). */
function lagStoy(): Data3DTexture {
  const N = 32, r = slump(20251), ut = new Uint8Array(N * N * N * 4);
  const kanaler: Float32Array[] = [];
  const perlin = (per: number) => {
    const g = new Float32Array(per ** 3 * 3);
    for (let i = 0; i < per ** 3; i++) {
      const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z);
      g[i * 3] = s * Math.cos(a); g[i * 3 + 1] = s * Math.sin(a); g[i * 3 + 2] = z;
    }
    const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
    return (x: number, y: number, z: number) => {
      x *= per; y *= per; z *= per;
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), dx = x - xi, dy = y - yi, dz = z - zi;
      let s = 0;
      for (let c = 0; c < 8; c++) {
        const a = c & 1, b = (c >> 1) & 1, e = c >> 2;
        const i = (((xi + a) % per) + ((yi + b) % per) * per + ((zi + e) % per) * per * per) * 3;
        const w = (a ? f(dx) : 1 - f(dx)) * (b ? f(dy) : 1 - f(dy)) * (e ? f(dz) : 1 - f(dz));
        s += w * (g[i] * (dx - a) + g[i + 1] * (dy - b) + g[i + 2] * (dz - e));
      }
      return s;
    };
  };
  for (let k = 0; k < 3; k++) {
    const a = perlin(4), b = perlin(8), d = new Float32Array(N ** 3);
    for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) d[i] = 0.5 + 0.72 * a(x / N, y / N, z / N) + 0.36 * b(x / N, y / N, z / N);
    kanaler.push(d);
  }
  const P = 4, pkt = Array.from({ length: P ** 3 }, () => [r(), r(), r()]);
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const px = (x / N) * P, py = (y / N) * P, pz = (z / N) * P, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
    let best = 9;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
      const q = pkt[((cx + a + P) % P) + ((cy + b + P) % P) * P + ((cz + c + P) % P) * P * P];
      const ex = cx + a + q[0] - px, ey = cy + b + q[1] - py, ez = cz + c + q[2] - pz, d = ex * ex + ey * ey + ez * ez;
      if (d < best) best = d;
    }
    for (let k = 0; k < 3; k++) ut[i * 4 + k] = klem(kanaler[k][i]) * 255;
    ut[i * 4 + 3] = klem(Math.sqrt(best)) * 255;
  }
  const t = new Data3DTexture(ut, N, N, N);
  t.format = RGBAFormat; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- profil som tekstur

/** Innvendig radius (m) som funksjon av høyde, i en 1D-tekstur. Deles av volum- og partikkelskyggere. */
export class Profil {
  readonly tekstur: DataTexture;
  /** meter */
  readonly bunn: number;
  readonly topp: number;
  readonly maksR: number;
  private readonly r = new Float32Array(256);
  constructor(readonly inner: readonly P2[]) {
    const y0 = inner[0][1], y1 = inner[inner.length - 1][1];
    this.bunn = y0 / 100; this.topp = y1 / 100;
    let m = 0, j = 1;
    for (let i = 0; i < 256; i++) {
      const y = y0 + ((y1 - y0) * (i + 0.5)) / 256;
      while (j < inner.length - 1 && inner[j][1] < y) j++;
      const [ra, ya] = inner[j - 1], [rb, yb] = inner[j];
      this.r[i] = (yb === ya ? rb : ra + ((rb - ra) * (y - ya)) / (yb - ya)) / 100;
      m = Math.max(m, this.r[i]);
    }
    this.maksR = m;
    this.tekstur = new DataTexture(this.r, 256, 1, RedFormat, FloatType);
    this.tekstur.needsUpdate = true;
  }
  /** Innvendig radius i meter ved høyde y (m). */
  radius(y: number): number {
    const f = klem((y - this.bunn) / (this.topp - this.bunn)) * 256 - 0.5, i = Math.max(0, Math.min(254, Math.floor(f)));
    return this.r[i] + (this.r[i + 1] - this.r[i]) * klem(f - i);
  }
  uniforms(): Record<string, IUniform> {
    return { uProfil: { value: this.tekstur }, uPY: { value: new Vector2(this.bunn, this.topp) } };
  }
  dispose() { this.tekstur.dispose(); }
}
/** Float-teksturer kan ikke filtreres overalt, derfor manuell interpolasjon. */
export const PROFIL_GLSL = /* glsl */ `
uniform sampler2D uProfil; uniform vec2 uPY;
float profR(float y){
  float f=clamp((y-uPY.x)/(uPY.y-uPY.x),0.,1.)*256.-.5; float i=clamp(floor(f),0.,254.);
  return mix(texelFetch(uProfil,ivec2(int(i),0),0).r,texelFetch(uProfil,ivec2(int(i)+1,0),0).r,clamp(f-i,0.,1.));
}`;

// ---------------------------------------------------------------- volum

/** 'legg-til' = premultiplisert (rent lys når alfa = 0), 'demp' = rgb er transmisjon som bakgrunnen ganges med. */
export type Blanding = 'legg-til' | 'demp';

export function settBlanding(m: ShaderMaterial, b: Blanding) {
  m.blending = CustomBlending;
  if (b === 'demp') { m.blendSrc = ZeroFactor; m.blendDst = SrcColorFactor; m.blendSrcAlpha = ZeroFactor; m.blendDstAlpha = OneFactor; }
  else { m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; m.blendSrcAlpha = ZeroFactor; m.blendDstAlpha = OneFactor; }
}

const _inv = new Matrix4();

/** Strålefulgt volum i en boks (lokale meter). Skalering av objektet støttes ikke; rotasjon og flytting gjør det. */
export class Volum extends Mesh<BoxGeometry, ShaderMaterial> {
  readonly u: Record<string, IUniform>;
  constructor(kropp: string, o: { min: Vector3; maks: Vector3; uniforms?: Record<string, IUniform>; blanding?: Blanding; orden?: number; defines?: Record<string, unknown>; lag?: number }) {
    const s = new Vector3().subVectors(o.maks, o.min), c = new Vector3().addVectors(o.maks, o.min).multiplyScalar(0.5);
    const g = new BoxGeometry(s.x, s.y, s.z); g.translate(c.x, c.y, c.z);
    const u = fxUniforms({
      uKam: { value: new Vector3() }, uFrem: { value: new Vector3() }, uSenter: { value: c }, uTid: { value: 0 }, uStegN: { value: 22 },
      uBMin: { value: o.min.clone() }, uBMaks: { value: o.maks.clone() }, ...o.uniforms,
    });
    const m = new ShaderMaterial({ vertexShader: VOLUM_VERT, fragmentShader: volumFrag(kropp), uniforms: u, side: BackSide, transparent: true, depthWrite: false, defines: { ...o.defines } });
    settBlanding(m, o.blanding ?? 'legg-til');
    super(g, m);
    this.u = u;
    this.renderOrder = o.orden ?? FX_ORDEN.utenfor;
    this.layers.set(o.lag ?? FX_LAG.effekt);
    this.onBeforeRender = (_r: WebGLRenderer, _s: unknown, kam: Camera) => {
      _inv.copy(this.matrixWorld).invert();
      (u.uKam.value as Vector3).setFromMatrixPosition(kam.matrixWorld).applyMatrix4(_inv);
      kam.getWorldDirection(u.uFrem.value).transformDirection(_inv);
      m.depthTest = FX.uHarDybde.value < 0.5;
    };
  }
  /** Endrer boksen uten ny geometri: hjørnene flyttes i eksisterende buffer. */
  settBoks(min: Vector3, maks: Vector3) {
    const p = this.geometry.attributes.position, a = this.u.uBMin.value as Vector3, b = this.u.uBMaks.value as Vector3;
    if (a.equals(min) && b.equals(maks)) return;
    const c = this.u.uSenter.value as Vector3;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) > c.x ? maks.x : min.x, p.getY(i) > c.y ? maks.y : min.y, p.getZ(i) > c.z ? maks.z : min.z);
    p.needsUpdate = true;
    a.copy(min); b.copy(maks); c.addVectors(min, maks).multiplyScalar(0.5);
    this.geometry.computeBoundingSphere();
  }
  override dispose() { this.geometry.dispose(); this.material.dispose(); }
}

export const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const erPerspektiv = (c: Camera): c is PerspectiveCamera => (c as PerspectiveCamera).isPerspectiveCamera === true;
export { AdditiveBlending, MultiplyBlending };

/** Boblene i en digel eller et isoporbeger ses bare ovenfra, ikke gjennom veggen. */
export const ugjennomsiktig = (m?: string) => m === 'porselen' || m === 'metall' || m === 'isopor';
