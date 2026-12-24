/** Faste stoffer i beholderen som egne former: biter, bånd, spiker, krystaller … Finkornet stoff tegnes av glasskyggeleggeren. */
import {
  BoxGeometry, CircleGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, MeshPhysicalMaterial,
  PlaneGeometry, Quaternion, SphereGeometry, TubeGeometry, Vector2, Vector3, Vector4, type IUniform,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SolidVisual } from '../../chem/types.ts';
import { profileRadius, type GlassProfile } from '../../lab/profiles.ts';
import { fxUniforms, slump, sortlegeme, morkroed } from '../effects/felles.ts';
import { Metallvekst, vokser } from '../effects/metallvekst.ts';

type Form = SolidVisual['form'];
/** Finkornede former blir pulverhaug i skyggeleggeren. */
export const FINT: ReadonlySet<Form> = new Set<Form>(['pulver', 'bunnfall']);

/** Naturlig volum per stykke i cm³ og største antall som tegnes. */
const STYKK: Record<string, [cm3: number, maks: number]> = {
  krystaller: [0.004, 520], granulat: [0.022, 260], biter: [0.28, 60], band: [0.022, 24], strimmel: [0.18, 8], trad: [0.12, 6], spon: [0.004, 320],
  spiker: [0.34, 14], stang: [1.4, 3], plate: [0.6, 5], klump: [0.35, 3], fiber: [0.06, 6],
};

/** Stoffer som krystalliserer i lange, tynne nåler, og nålene: volum per stykke og største antall. */
const NAALER = new Set(['acetylsalisylsyre', 'salisylsyre', 'benzosyre', 'asetanilid', 'koffein', 'CaSO4_2H2O']);
const NAAL: [number, number] = [0.0005, 900];
/** Tynne, sekskantede flak: 1,2 mm brede og 0,04 mm tykke. De som er tynnere, ligger flere oppå hverandre. */
const FLAKFORM: [number, number] = [4e-5, 900];
/** Størrelsesklassen til krystaller: 0 for vanlig salt fra glasset, og fire ganger så stort volum for hver klasse over. De som har vokst sakte, er store. */
const kornklasse = (f: SolidVisual): number => (f.form === 'krystaller' && f.mm && !f.flak ? Math.max(-1, Math.min(2, Math.round(Math.log2(f.mm / 0.5)))) : 0);
/** Klumper og korn som slippes ned hver for seg og blir liggende der det er plass. */
const HAUG: ReadonlySet<Form> = new Set<Form>(['biter', 'klump', 'granulat', 'krystaller']);
/** Tre strimler hakket blad i ett stykke. */
const KAAL: [number, number] = [0.27, 220];
/** Tykkelse i cm der formen er mye tynnere enn den ligger høyt. */
const TYKK: Partial<Record<Form, number>> = { trad: 0.12, fiber: 0.15, band: 0.06, strimmel: 0.1, plate: 0.12, spon: 0.08 };

function knudrete(g: BufferGeometry, amp: number, fro: number): BufferGeometry {
  // Flytt hjørner likt der de deler posisjon, så flatene henger sammen.
  const p = g.attributes.position, sett = new Map<string, number>(), r = slump(fro), v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let s = sett.get(k); if (s === undefined) { s = 1 + (r() - 0.5) * 2 * amp; sett.set(k, s); }
    v.multiplyScalar(s); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
/** En rett spiker langs x, bøyd 70° over 1 cm på midten: punktet og retningen i avstanden x fra midten. Kneet ligger i origo. */
function boy(x: number, v: Vector3): number {
  const A = 1.22, w = 0.5, ro = (2 * w) / A, s = x + w, t = Math.min(1, Math.max(0, s / (2 * w))) * A, r = s - (t / A) * 2 * w;
  const c = Math.cos(A / 2), n = Math.sin(A / 2), u = ro * Math.sin(t) + r * Math.cos(t) - ro * n, k = ro * (1 - Math.cos(t)) + r * Math.sin(t) - ro * (1 - c);
  v.set(u * c + k * n, 0, k * c - u * n); return A / 2 - t;
}
/** Metallstrimmel tvinnet rundt en spiker som ligger langs x. */
function viklet(vol: number): BufferGeometry {
  const b = 0.5, t = 0.04, Ri = 0.145, stig = 0.58, runder = Math.max(1.6, Math.min(5, vol / (b * t) / Math.hypot(2 * Math.PI * Ri, stig))), n = Math.ceil(runder * 28);
  const g = new BoxGeometry(1, t, b, n, 1, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) * runder * 2 * Math.PI, q = Ri + t / 2 + p.getY(i) + 0.012 * Math.sin(a * 0.7); p.setXYZ(i, p.getX(i) * runder * stig + p.getZ(i), q * Math.cos(a), q * Math.sin(a)); }
  g.computeVertexNormals(); return g;
}
/**
 * Magnesiumbånd, 3,2 mm bredt og 0,18 mm tykt, i ett stykke. Det ligger nesten rett når det får plass (R er radien i glasset), og ellers i en løs rull som
 * står på kanten. `langs` går fra 0 i den ene enden til 1 i den andre.
 */
function baand(L: number, R: number, hoyt: boolean, fro: number): { g: BufferGeometry; ligger: number; lengde: number } {
  const r = slump(fro + 3), rull = L > (hoyt ? 9 : 2.2 * R), n = Math.max(16, Math.min(520, Math.round(L * 5))), g = new BoxGeometry(1, 0.018, 0.32, n, 1, 2), p = g.attributes.position, langs = new Float32Array(p.count);
  const ut = 0.88 * R, r1 = Math.min(0.85, 0.5 * ut), dr = 0.13, r2 = Math.sqrt(r1 * r1 + (L * dr) / Math.PI), fjaer = r2 > ut, rm = 0.8 * ut, f1 = r() * 6, f2 = r() * 6, b = 0.03 + 0.02 * r();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, t = p.getY(i), w = p.getZ(i), s = u * L; langs[i] = u;
    if (!rull) { // litt bøyd etter fingrene, og med en vri mot enden
      const x = s - L / 2, y = b * L * (Math.cos((u - 0.5) * 4) - 0.6) + 0.02 * Math.sin(s * 1.9 + f1), z = 0.035 * L * Math.sin((u - 0.5) * 3.1 + 0.4), v = 0.25 * Math.sin(s * 0.8 + f2);
      p.setXYZ(i, x, y + t * Math.cos(v) - w * Math.sin(v), z + w * Math.cos(v) + t * Math.sin(v)); continue;
    }
    // Buelengden s gir vinkelen: flat spiral, eller en fjær oppover når glasset er for trangt.
    const a = fjaer ? s / rm : (2 * Math.PI * (Math.sqrt(r1 * r1 + (s * dr) / Math.PI) - r1)) / dr, q = (fjaer ? rm : r1 + (dr * a) / (2 * Math.PI)) + 0.045 * Math.sin(a * 0.83 + f1) + 0.03 * Math.sin(a * 2.1 + f2) + (fjaer ? 0 : 0.45 * Math.max(0, u - 1 + 1.6 / L) * L / 1.6);
    const h = (fjaer ? (0.34 * a) / (2 * Math.PI) : 0) + 0.05 * Math.sin(a * 1.37 + f2) + 0.05, skjev = 0.22 * Math.sin(a * 0.61 + f1), N = q + t * Math.cos(skjev) + w * Math.sin(skjev);
    p.setXYZ(i, Math.cos(a) * N, h + w * Math.cos(skjev) - t * Math.sin(skjev), Math.sin(a) * N);
  }
  g.setAttribute('langs', new BufferAttribute(langs, 1)); g.computeVertexNormals(); return { g, ligger: rull ? 0.17 : 0.03 + b * L * 0.2, lengde: rull ? 2 * (fjaer ? rm : r2) : L };
}
/** Tre strimler av et finhakket blad: bøyd, litt vridd og ulikt lange. kant = 1 på snittflatene, som er lysere enn oversida. */
function bladstrimler(fro: number): BufferGeometry {
  const r = slump(fro), deler: BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const L = 2.1 + 1.5 * r(), b = 0.26 + 0.16 * r(), t = 0.09, krum = (0.45 + 0.9 * r()) * (r() < 0.5 ? -1 : 1), vri = (r() - 0.5) * 1.1, bolge = 0.05 + 0.06 * r(), fase = r() * 6.28;
    const g = new BoxGeometry(L, t, b, 14, 1, 2), p = g.attributes.position, N = g.attributes.normal, kant = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      kant[i] = Math.abs(N.getY(i)) > 0.5 ? 0 : 1;
      const x = p.getX(i), u = (2 * x) / L, smal = 1 - 0.55 * u ** 4, a = x * krum, v = vri * u, y0 = p.getY(i) * smal, z0 = p.getZ(i) * smal, y = y0 * Math.cos(v) - z0 * Math.sin(v), z = y0 * Math.sin(v) + z0 * Math.cos(v);
      p.setXYZ(i, (Math.sin(a) / krum) - y * Math.sin(a), (1 - Math.cos(a)) / krum + y * Math.cos(a) + bolge * Math.sin(u * 5 + fase), z + 0.12 * Math.sin(u * 2 + fase));
    }
    g.setAttribute('kant', new BufferAttribute(kant, 1)); g.computeVertexNormals();
    g.rotateX((r() - 0.5) * 1.2); g.rotateY(k * 1.15 + r() * 0.7); g.translate((r() - 0.5) * 1.1, (k - 1) * 0.13, (r() - 0.5) * 1.1); deler.push(g);
  }
  const g = mergeGeometries(deler)!; g.setAttribute('color', new BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g;
}
/** Smeltet metall på bunnen: en blank dråpe, ikke et stykke med kanter. */
const perle = (f: SolidVisual): boolean => !!f.smeltet && f.metallisk && f.hvor === 'bunn';
/** Overflatespenningen holder små dråper runde. Store flyter ut til de er 3–4 mm høye, eller til de når veggen. Volumet er i cm³. */
export function draape(V: number, p: GlassProfile): { g: BufferGeometry; ligger: number; lengde: number } {
  const v = Math.max(1e-4, V), kule = Math.cbrt((3 * v) / (4 * Math.PI)); let b = Math.min(kule, 0.18), a = Math.sqrt((3 * v) / (4 * Math.PI * b));
  for (let i = 0; i < 6; i++) { const R = Math.max(0.2, profileRadius(p.inner, p.inner[0][1] + b)) * 0.97; if (a <= R) break; a = R; b = (3 * v) / (4 * Math.PI * a * a); }
  const g = new SphereGeometry(1, 40, 24); g.scale(a, b, a); return { g, ligger: b, lengde: 2 * a };
}
/** Ett flak: en flat sekskant. Tykkelsen er for liten til å se. */
function flakform(): { g: BufferGeometry; ligger: number; lengde: number } { const g = new CircleGeometry(0.06, 6); g.rotateX(-Math.PI / 2); return { g, ligger: 0.004, lengde: 0.12 }; }
/** Enhetsformer med volum nær 1 cm³ … skaleres ved utplassering. Lokale cm. */
function form(f: Form, sub: string, vol: number, fro: number, boyd = false, band?: [L: number, R: number, hoyt: boolean]): { g: BufferGeometry; ligger: number; lengde: number } {
  const r = slump(fro);
  switch (f) {
    case 'krystaller': {
      if (NAALER.has(sub)) { // sekskantet prisme med skrå ender, 30 ganger så langt som det er tykt
        const L = 0.9, b = Math.sqrt(vol / (0.65 * L)), g = new CylinderGeometry(b / 2, b / 2, L, 6, 1), p = g.attributes.position; g.scale(1, 1, 0.6); for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getX(i) * 1.1); g.rotateZ(Math.PI / 2); const h = g.toNonIndexed(); h.computeVertexNormals(); return { g: h, ligger: b * 0.4, lengde: L };
      }
      const a = Math.cbrt(vol), g = new BoxGeometry(a, a, a);
      if (sub !== 'NaCl' && sub !== 'KCl') { // skjev, avlang krystall med ulike flater
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = 1 - (0.38 * Math.abs(z)) / a; p.setXYZ(i, x * 0.86 * s + 0.28 * y, y * 0.8 * s + 0.12 * z, z * 1.55); }
      }
      const h = g.index ? g.toNonIndexed() : g; h.computeVertexNormals(); return { g: h, ligger: a * 0.42, lengde: a };
    }
    case 'granulat': { const a = Math.cbrt(vol * 0.24); return { g: knudrete(new IcosahedronGeometry(a, 2), 0.13, fro), ligger: a * 0.85, lengde: a * 2 }; }
    case 'biter': case 'klump': { if (sub === 'kaalblad') return { g: bladstrimler(fro), ligger: 0.2, lengde: 2.6 }; const a = Math.cbrt(vol * 0.24); const g = knudrete(new IcosahedronGeometry(a, 1), 0.24, fro); g.computeVertexNormals(); return { g, ligger: a * 0.8, lengde: a * 2 }; }
    case 'band': return baand(...(band ?? [3.2, 9, false]), fro);
    case 'strimmel': case 'plate': {
      const L = f === 'plate' ? 5 : 4.2, b = f === 'plate' ? 1.6 : 0.9, g = new BoxGeometry(L, vol / (L * b), b, 14, 1, 4), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) / L; p.setY(i, p.getY(i) + 0.05 * Math.sin(x * 4 + 1)); }
      g.computeVertexNormals(); return { g, ligger: 0.08, lengde: L };
    }
    case 'trad': {
      const pkt = Array.from({ length: 40 }, (_, i) => { const a = i * 0.62; return new Vector3(0.42 * Math.cos(a), i * 0.045 - 0.9, 0.42 * Math.sin(a)); });
      return { g: new TubeGeometry(new CatmullRomCurve3(pkt), 160, 0.045, 8), ligger: 0.46, lengde: 1.8 };
    }
    case 'spon': {
      const g = new PlaneGeometry(0.42, 0.13, 10, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = (p.getX(i) / 0.42) * 4.2; p.setXYZ(i, 0.09 * Math.sin(a), 0.09 * Math.cos(a), p.getY(i) + a * 0.02); }
      g.computeVertexNormals(); return { g, ligger: 0.07, lengde: 0.3 };
    }
    case 'spiker': {
      const g = new LatheGeometry([[0, -2.5], [0.03, -2.44], [0.14, -2.15], ...(boyd ? Array.from({ length: 23 }, (_, i) => [0.14, i * 0.05 - 0.55]) : []), [0.14, 2.3], [0.15, 2.36], [0.33, 2.42], [0.33, 2.5], [0.3, 2.53], [0, 2.53]].map(([x, y]) => new Vector2(x, y)), 20); g.rotateZ(Math.PI / 2);
      if (boyd) {
        const p = g.attributes.position, N = g.attributes.normal, v = new Vector3();
        for (let i = 0; i < p.count; i++) {
          const z = p.getZ(i), a = boy(p.getX(i), v), c = Math.cos(a), n = Math.sin(a), nx = N.getX(i), nz = N.getZ(i);
          p.setXYZ(i, v.x + z * n, p.getY(i), v.z + z * c); N.setXYZ(i, nx * c + nz * n, N.getY(i), nz * c - nx * n);
        }
      }
      return { g, ligger: 0.18, lengde: 5 };
    }
    case 'stang': { const g = new CylinderGeometry(0.3, 0.3, 5, 28); g.rotateZ(Math.PI / 2); return { g, ligger: 0.3, lengde: 5 }; }
    default: { // fiber: løs tott av tynn tråd
      const deler = Array.from({ length: 26 }, () => {
        const pkt = Array.from({ length: 7 }, () => { const a = r() * 6.28, b = Math.acos(2 * r() - 1), q = 0.75 * Math.cbrt(r()); return new Vector3(q * Math.sin(b) * Math.cos(a) * 1.3, q * Math.cos(b) * 0.75, q * Math.sin(b) * Math.sin(a)); });
        return new TubeGeometry(new CatmullRomCurve3(pkt), 26, 0.007, 4);
      });
      return { g: mergeGeometries(deler)!, ligger: 0.5, lengde: 1.6 };
    }
  }
}

interface Gruppe { klasse?: number; uro?: number; nokkel: string; mesh: InstancedMesh<BufferGeometry, MeshPhysicalMaterial>; u: { uBel: IUniform<Color>; uBelM: IUniform<number>; uDek: IUniform<number>; uVatY: IUniform<number>; uEnder: IUniform<number>; uKne: IUniform<number>; uBlank: IUniform<number> }; /** Krystaller av et edlere metall som vokser ut fra stykkene, og flaten de sto under. */ vekst?: Metallvekst; vaat?: { p: (q: Vector3) => boolean; merke: string }; boyd: boolean; /** Fargen strimlene sist ble malt med. */ malt?: string; fall?: number; gram0: number; M: Matrix4[]; s: number; flyter: boolean; ligger: number; tykk: number; /** Høyden (cm) bitene rekker opp til, lokalt. */ topp: number; }

export class FasteStoffer {
  readonly group = new Group();
  private g = new Map<string, Gruppe>();
  constructor(private p: GlassProfile) {}

  /** Tykkelsen (m) på det groveste stykket, 0 = tomt. Strålesøket i væsken bruker den til å skille treff fra stråler som går bak. */
  get tykkelse() { let t = 0; for (const e of this.g.values()) t = Math.max(t, e.tykk * e.s + (e.vekst?.mesh.visible ? 0.004 : 0)); return t; }

  /** Høydene (cm, lokalt) bitene ligger mellom. flate = nivået det som flyter, ligger i. */
  omfang(flate: number): [number, number] { let a = 1e3, b = -1e3; for (const e of this.g.values()) { a = Math.min(a, e.flyter ? flate - 1.6 : 0); b = Math.max(b, e.flyter ? flate + 1.6 : e.topp); } return [a, b]; }

  /** Det som flyter, driver bare mens vannet er urolig. */ private driv = 0; private sist = 0;
  /** hoyde: lokal høyde (cm) til den bølgende flaten. vaatY: vannrett væskenivå i verden (m), null når det er tørt. */
  update(faste: readonly SolidVisual[], hoyde: (x: number, z: number) => number, t: number, vaatY: number | null, uro = 1) {
    const sett = new Set<string>(); this.driv += Math.max(0, Math.min(0.1, t - this.sist)) * uro; this.sist = t;
    // Spikeren først: en strimmel i samme skål er tvinnet rundt den.
    (faste.some((f) => f.form === 'spiker') ? [...faste].sort((a, b) => +(b.form === 'spiker') - +(a.form === 'spiker')) : faste).forEach((f) => {
      if (FINT.has(f.form) || f.soyle || f.hvor === 'svevende' || f.hvor === 'belegg' || f.gram <= 0) return;
      const paa = this.rundt(f), n = `${f.sub}|${f.form}|${f.hvor}${paa ? '|viklet' : ''}${f.boyd ? '|boyd' : ''}${perle(f) ? '|perle' : ''}`; sett.add(n);
      let e = this.g.get(n);
      if (e && (f.gram > e.gram0 * 1.08 || (kornklasse(f) > (e.klasse ?? 0) && f.gram > e.gram0) || (f.form === 'band' && vaatY === null && !f.glod && f.gram < e.gram0 * 0.97))) { this.fjern(e); e = undefined; } // klippes det av båndet, blir det kortere
      if (!e) { e = this.lag(f, n, this.g.size, paa); this.g.set(n, e); this.group.add(e.mesh); }
      const s = Math.max(0.12, Math.cbrt(Math.min(1, f.gram / e.gram0)));
      const fall = f.mykt === undefined ? 1 : 1 - 0.42 * Math.min(1, f.mykt * 1.25) - (vaatY === null ? 0 : 0.12); // kokte blad blir myke, og dotten synker sammen
      if (Math.abs(s - e.s) > 0.004 || Math.abs(fall - (e.fall ?? 1)) > 0.004 || (e.flyter && (uro > 0.01 || e.uro !== uro))) {
        e.uro = uro;
        e.s = s; e.fall = fall; const m = new Matrix4(), S = new Matrix4().makeScale(s, s, s);
        e.M.forEach((M, i) => {
          m.copy(M).multiply(S);
          if (e!.flyter) { m.elements[13] = (hoyde(m.elements[12] * 100, m.elements[14] * 100) + e!.ligger * s * 0.25 + uro * 0.03 * Math.sin(t * 3 + i)) / 100; m.elements[12] += 0.0012 * Math.sin(this.driv * 0.7 + i * 2); m.elements[14] += 0.0012 * Math.cos(this.driv * 0.6 + i); }
          else m.elements[13] -= (e!.ligger * (1 - s)) / 100 * 0.9;
          if (fall < 1) { const y0 = this.p.inner[0][1] / 100; m.elements[13] = y0 + (m.elements[13] - y0) * fall; for (const k of [1, 5, 9]) m.elements[k] *= 0.4 + 0.6 * fall; }
          e!.mesh.setMatrixAt(i, m);
        });
        e.mesh.instanceMatrix.needsUpdate = true;
      }
      const mt = e.mesh.material; if (f.sub === 'kaalblad') this.mal(e, f.farge); else mt.color.setRGB(...f.farge);
      const b = f.belegg; e.u.uDek.value = b?.dekning ?? 0; if (vaatY !== null) e.u.uVatY.value = vaatY; // helles væsken av, blir belegget der det var
       if (b) { const kr = b.metallisk && vokser(b.sub), q = kr ? 0.5 : 1; e.u.uBel.value.setRGB(b.farge[0] * q, b.farge[1] * q, b.farge[2] * q); e.u.uBelM.value = b.metallisk ? (kr ? 0.6 : 1) : 0; e.u.uEnder.value = f.form === 'spiker' && f.sub === 'Fe' && !b.metallisk ? 1 : 0; } // jernet er anode der spikeren er kuttet og hamret
      if (b?.metallisk && (b.um ?? 0) > 0.04 && vokser(b.sub)) {
        if (e.vekst && e.vekst.sub !== b.sub) { e.vekst.dispose(); e.vekst = undefined; }
        if (!e.vekst) { e.vekst = new Metallvekst(e.mesh.geometry, b.sub, 0.01, e.M.slice(0, 6)); this.group.add(e.vekst.mesh); }
        if (vaatY !== null || !e.vaat) e.vaat = { p: vaatY === null ? () => true : (p) => p.y * 100 < hoyde(p.x * 100, p.z * 100) - 0.02, merke: vaatY === null ? '' : String(Math.round(hoyde(0, 0) * 12)) };
        e.vekst.sett(b.um ?? 0, e.vaat.p, e.vaat.merke);
      } else if (e.vekst) { e.vekst.dispose(); e.vekst = undefined; }
      e.u.uBlank.value = f.blank ?? 0;
      if (f.glod && f.glod > 750) { const c = sortlegeme(f.glod), k = Math.min(14, 0.05 * Math.exp((f.glod - 800) / 190)) * morkroed(f.glod); mt.emissive.setRGB(...c); mt.emissiveIntensity = k; } else mt.emissiveIntensity = 0;
      if (f.smeltet) mt.roughness = 0.08;
    });
    for (const [k, e] of this.g) if (!sett.has(k)) this.fjern(e);
  }
  /** Spikeren som strimmelen er tvinnet rundt. Bare i skåler, der de ligger; i høye glass står de hver for seg. */
  private rundt(f: SolidVisual): Gruppe | null {
    if (!f.metallisk || (f.form !== 'strimmel' && f.form !== 'band') || f.volum > 0.4 || this.p.height > 4) return null;
    for (const e of this.g.values()) if (e.nokkel.includes('|spiker|') && !e.nokkel.startsWith(f.sub + '|') && e.M.length === 1) return e;
    return null;
  }
  /** Punkter langs det første stykket av stoffet (lokale cm, w = radius), der fargen fra katoden samler seg. */
  langs(sub: string, /** Hodet, spissen og kneet på en spiker, der jernet går i løsning. */ ender = false): Vector4[] {
    for (const e of this.g.values()) if (e.nokkel.startsWith(sub + '|')) {
      const g = e.mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const L = g.boundingBox!.max.x, b = e.nokkel.includes('|spiker|') ? 0.8 : 0.55 + g.boundingBox!.max.z, v = new Vector3();
      if (ender && !e.nokkel.includes('|spiker|')) return [];
      return (ender ? (e.boyd ? [-2.35, 2.4, 0] : [-0.94 * L, 0.97 * L]) : e.boyd ? [-1.35, 1.35] : [-0.42 * L, 0, 0.42 * L]).map((x) => { e.boyd ? boy(x, v) : v.set(x, 0, 0); v.applyMatrix4(e.M[0]).multiplyScalar(100); return new Vector4(v.x, v.y, v.z, ender ? 0.5 : b); });
    }
    return [];
  }
  /** Bladstrimler: oversida har fargen, snittet er nesten hvitt med et skjær av den. Males på nytt bare når fargen har endret seg synlig. */
  private mal(e: Gruppe, farge: readonly [number, number, number]) {
    const n = farge.map((v) => Math.round(v * 80)).join(); if (e.malt === n) return; e.malt = n;
    const c = e.mesh.geometry.attributes.color as BufferAttribute, k = e.mesh.geometry.attributes.kant;
    for (let i = 0; i < c.count; i++) c.setXYZ(i, ...(farge.map((v, j) => (k.getX(i) > 0.5 ? 0.62 * [0.86, 0.78, 0.86][j] + 0.3 * v : v)) as [number, number, number]));
    c.needsUpdate = true;
  }
  private fjern(e: Gruppe) { e.vekst?.dispose(); this.group.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh.material.dispose(); e.mesh.dispose(); this.g.delete(e.nokkel); }

  private lag(f: SolidVisual, nokkel: string, nr: number, paa: Gruppe | null = null): Gruppe {
    const naal = f.form === 'krystaller' && NAALER.has(f.sub), flak = !!f.flak, klasse = kornklasse(f), [cm30, maks] = f.sub === 'kaalblad' ? KAAL : naal ? NAAL : flak ? FLAKFORM : STYKK[f.form] ?? STYKK.biter, cm3 = cm30 * 4 ** klasse, fro = [...f.sub].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) + nr;
    const kaal = f.sub === 'kaalblad', poro = kaal || f.form === 'stang' ? 0.65 : f.form === 'krystaller' || f.form === 'granulat' || f.form === 'spon' ? 0.6 : 1, klump = !kaal && (f.form === 'biter' || f.form === 'klump'), V = Math.max(1e-4, klump ? f.ekte ?? f.volum * 0.65 : f.volum * poro);
    const kar = this.p.inner, bandcm = (f.ekte ?? f.volum) / 0.0058, bandL: [number, number, boolean] | undefined = f.form === 'band' && !paa ? [Math.max(0.6, Math.min(bandcm, 250)), this.p.height < 6 ? Math.max(...kar.map((q) => q[0])) : profileRadius(kar, kar[0][1] + 0.6), this.p.height >= 6] : undefined; // et magnesiumbånd veier 1 g/m og ligger i ett stykke
    const dr = !paa && perle(f) ? draape(f.volum, this.p) : null, Rs = Math.max(0.25, profileRadius(kar, kar[0][1] + 0.35)), ant = dr || bandL ? 1 : Math.max(1, Math.min(maks, Math.max(Math.round(V / cm3), klump ? Math.ceil((V * 0.24) / (0.52 * Rs) ** 3) : 1))) /* klumper som skal ned i et trangt glass, er mindre */, skala = dr || bandL ? 1 : Math.cbrt(V / ant / cm3), { g, ligger, lengde } = dr ?? (paa ? { g: viklet(V), ligger: 0.18, lengde: 1 } : flak ? flakform() : form(f.form, f.sub, cm3, fro, f.boyd, bandL));
    const inner = this.p.inner, r = slump(fro + 99), bunn = inner[0][1], flyter = f.hvor === 'flyter';
    const Rb = Math.max(0.25, profileRadius(inner, bunn + Math.max(0.35, lengde * 0.12))), R = Rb * 0.93, M: Matrix4[] = [];
    // Høydekart over haugen i bunnen, 16 × 16 ruter.
    const K = 16, hk = new Float32Array(K * K), q = new Quaternion(), e = new Vector3(), pos = new Vector3(), sk = new Vector3();
    const gulv = (x: number, z: number) => { const d = Math.hypot(x, z); for (let i = 1; i < inner.length; i++) if (inner[i][0] >= d) { const [r0, y0] = inner[i - 1], [r1, y1] = inner[i]; return r1 > r0 ? y0 + ((y1 - y0) * (d - r0)) / (r1 - r0) : y1; } return bunn; };
    const lang = lengde * skala > Rb * 1.7 || (f.form === 'spiker' && lengde * skala > Rb * 1.25), lang0 = 0.35 + (nr % 3) * 0.8 + (r() - 0.5) * 0.5;
    // Et stykke som stikker gjennom veggen, flyttes inn mot midten. Er det for stort til det, blir det mindre. Det som er over kanten, står fritt.
    if (!g.boundingBox) g.computeBoundingBox();
    const boks = g.boundingBox!, hj = new Vector3(), topp = inner[inner.length - 1][1], lavest = bunn + 0.35 * Rb;
    const tilpass = () => {
      for (let t = 0; t < 22; t++) {
        let mest = 0.005, ux = 0, uz = 0;
        for (let c = 0; c < 28; c++) { // de fire langsgående kantene i sju punkter
          hj.set(boks.min.x + ((boks.max.x - boks.min.x) * (c >> 2)) / 6, c & 2 ? boks.max.y : boks.min.y, c & 1 ? boks.max.z : boks.min.z).multiply(sk).applyQuaternion(q).add(pos); if (hj.y > topp + 0.7) continue;
          const ute = Math.hypot(hj.x, hj.z), for_ = ute - profileRadius(inner, Math.max(hj.y, lavest)) + 0.03; if (for_ > mest) { mest = for_; ux = hj.x / ute; uz = hj.z / ute; }
        }
        if (!ux && !uz) return;
        pos.x -= ux * mest; pos.z -= uz * mest; if (t > 3) sk.multiplyScalar(0.93);
      }
    };
    if (paa) M.push(paa.M[0].clone()); else if (dr) M.push(new Matrix4().compose(pos.set(0, (bunn + ligger + 0.01) * 0.01, 0), q, sk.setScalar(0.01)));
    // Klumper og korn legger seg der det er lavest: på bunnen, inntil veggen eller i gropa mellom to andre.
    const haug = HAUG.has(f.form) && !kaal && !naal && !flak && ant <= 300 && !paa && !dr;
    if (haug) {
      const kuler: { x: number; y: number; z: number; r: number }[] = [], tr = f.form === 'krystaller' ? 1.25 : 1.12, prov = ant > 120 ? 14 : 26, vid = Math.max(...inner.filter((c) => c[1] < bunn + 3 * Math.cbrt(V) + 0.5).map((c) => c[0]), Rb);
      for (let i = 0; i < ant; i++) {
        const s = skala * (ant === 1 ? 1 : 0.8 + 0.4 * r()), rad = ligger * s * tr, D = Math.max(0, Math.min(vid, 1.2 * Math.cbrt(V * 1.6) + (ant > 1 ? rad : 0)) - rad - 0.02); let bx = 0, by = 1e9, bz = 0;
        for (let k = 0; k < prov; k++) {
          const a = r() * 6.283, d = Math.sqrt(r()) * D, x = d * Math.cos(a), z = d * Math.sin(a); let y = -1e9; // under kula: glasset i fem punkter utover, og kulene som ligger der fra før
          for (const u of [-0.8, 0, 0.5, 0.8, 0.95]) y = Math.max(y, gulv(d + u * rad, 0) + rad * Math.sqrt(1 - u * u));
          for (const c of kuler) { const dd = (c.x - x) ** 2 + (c.z - z) ** 2, m = (c.r + rad) * 0.93; if (dd < m * m) y = Math.max(y, c.y + Math.sqrt(m * m - dd)); }
          if (d + rad > profileRadius(inner, Math.max(y, lavest)) + 0.01) continue; if (y < by - 1e-4) { bx = x; by = y; bz = z; }
        }
        if (by > 1e8) by = gulv(0, 0) + rad;
        kuler.push({ x: bx, y: by, z: bz, r: rad }); q.setFromAxisAngle(e.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * 6.283); M.push(new Matrix4().compose(pos.set(bx, by, bz).multiplyScalar(0.01), q, sk.setScalar(s * 0.01)));
      }
    }
    for (let i = 0; i < ant && !paa && !dr && !haug; i++) {
      const s = ant === 1 || f.form === 'stang' ? skala : skala * (0.72 + 0.56 * r()), a = r() * 2 * Math.PI, d = lang ? 0 : Math.sqrt(r()) * Math.max(0, R - lengde * s * (kaal ? 0.4 : 0.42)) * (kaal ? 1 : ant > 30 ? Math.min(1, 0.45 + (ant / maks) * 1.2) : 0.8);
      let x = d * Math.cos(a), z = d * Math.sin(a);
      const smal = f.form === 'plate' || f.form === 'strimmel' ? Math.min(1, (1.15 * Rb) / ((boks.max.z - boks.min.z) * s)) : 1; // i et trangt glass er platene smalere og tykkere
      if (f.form === 'stang' && this.p.height < 4 && lengde * s < 2.3 * inner[inner.length - 1][0]) {
        // I en skål ligger stengene side om side, med endene mot glasset.
        const L = lengde * s, tyk = ligger * s, side = (i - (ant - 1) / 2) * tyk * 2.15, v = lang0 + (r() - 0.5) * 0.02, ende = Math.min(inner[inner.length - 1][0] - 0.05, Math.hypot(L / 2, Math.abs(side) + tyk));
        q.setFromAxisAngle(e.set(0, 1, 0), v).multiply(new Quaternion().setFromAxisAngle(e.set(1, 0, 0), r() * 6.283)); pos.set(side * Math.sin(v), gulv(ende, 0) + tyk + 0.02, side * Math.cos(v));
      } else if (lang) {
        // Lange stykker står på skrå: nedre ende mot bunnen ved den ene veggen, øvre mot den andre. De ligger side om side
        // i nesten samme retning, slik en bunt legger seg når den slippes ned, og går derfor ikke gjennom hverandre.
        const L = lengde * s, tyk = Math.max(ligger * 2.1 * s, f.form === 'strimmel' || f.form === 'plate' ? 0.14 * s : 0) / smal, plass = Math.max(1, Math.floor((1.5 * Rb) / tyk)), rad = Math.floor(i / plass), paRad = Math.min(plass, ant - rad * plass);
        const side = ant === 1 ? 0.12 * Rb : ((i % plass) - (paRad - 1) / 2) * Math.max(tyk, Math.min(0.55, (1.1 * Rb) / Math.max(1, paRad))), korde = 2 * Math.sqrt(Math.max(0.04, (Rb - 0.05) ** 2 - side * side)) - 2 * ligger * s, hodeNed = f.form === 'spiker' && r() < 0.4;
        const hell = Math.acos(Math.min(0.97, (korde * (0.86 + 0.13 * r())) / L)), v = lang0 + (rad % 2) * 1.9 + (r() - 0.5) * 0.1, rull = f.form === 'strimmel' || f.form === 'plate' ? (r() - 0.5) * 0.3 : r() * 6.283;
        q.setFromAxisAngle(e.set(0, 1, 0), v).multiply(new Quaternion().setFromAxisAngle(e.set(0, 0, 1), hell)); if (hodeNed) q.multiply(new Quaternion().setFromAxisAngle(e.set(0, 1, 0), Math.PI)); q.multiply(new Quaternion().setFromAxisAngle(e.set(1, 0, 0), rull));
        const nx = (-L / 2) * Math.cos(hell), bx = nx * Math.cos(v) + side * Math.sin(v), bz = -nx * Math.sin(v) + side * Math.cos(v);
        pos.set(side * Math.sin(v), gulv(bx, bz) + (L / 2) * Math.sin(hell) + (hodeNed ? 0.33 * s : ligger * s) * Math.cos(hell) + 0.02 + rad * tyk * 0.9, side * Math.cos(v));
      } else {
        const cx = Math.min(K - 1, Math.floor(((x / R + 1) / 2) * K)), cz = Math.min(K - 1, Math.floor(((z / R + 1) / 2) * K)), k = cz * K + cx, h = Math.max(hk[k], gulv(x, z));
        const flat = kaal ? 0.22 : naal ? 0.09 : flak ? 0.13 : f.form === 'krystaller' || f.form === 'granulat' || f.form === 'biter' || f.form === 'klump' || f.form === 'spon' || f.form === 'fiber' ? 1 : ant === 1 ? 0 : 0.12; // ett langt stykke ligger flatt
        q.setFromAxisAngle(e.set(0, 1, 0), r() * 6.283).multiply(new Quaternion().setFromAxisAngle(e.set(1, 0, 0), (r() - 0.5) * 6.28 * flat)).multiply(new Quaternion().setFromAxisAngle(e.set(0, 0, 1), (r() - 0.5) * 6.28 * flat));
        pos.set(x, h + ligger * s, z);
        const opp = h + ligger * s * (kaal ? 0.8 : f.form === 'krystaller' ? 1.25 : 1.45), n = Math.max(0, Math.round((lengde * s * 0.35) / ((2 * R) / K)));
        for (let u = -n; u <= n; u++) for (let v = -n; v <= n; v++) { const X = cx + u, Z = cz + v; if (X >= 0 && Z >= 0 && X < K && Z < K) hk[Z * K + X] = Math.max(hk[Z * K + X], opp - 0.35 * ligger * s * (Math.abs(u) + Math.abs(v))); }
      }
      sk.set(s, s / smal, s * smal);
      tilpass(); M.push(new Matrix4().compose(pos.multiplyScalar(0.01), q, sk.multiplyScalar(0.01)));
    }
    const metall = f.metallisk, kryst = f.form === 'krystaller' && !naal && !flak, baandet = !!bandL;
    const m = new MeshPhysicalMaterial({
      color: kaal ? new Color(1, 1, 1) : new Color().setRGB(...f.farge), vertexColors: kaal, metalness: metall ? 1 : 0, roughness: flak ? 0.16 : naal ? 0.32 : metall ? (f.form === 'stang' || f.form === 'spiker' ? 0.34 : 0.42) : kryst ? 0.1 : 0.75, flatShading: kryst, ior: flak ? 2.3 : kryst ? 1.6 : 1.5, clearcoat: kryst ? 0.6 : 0, clearcoatRoughness: 0.05, specularIntensity: kryst || naal || flak ? 1 : 0.5, side: f.form === 'spon' || flak ? 2 : 0,
    });
    const u = { uBel: { value: new Color() }, uBelM: { value: 0 }, uDek: { value: 0 }, uVatY: { value: 1e3 }, uEnder: { value: 0 }, uKne: { value: f.boyd ? 1 : 0 }, uBlank: { value: 0 } }, stoy = fxUniforms().uStoy;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, { uStoyF: stoy });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFast; varying vec3 vLokal; varying float vLys, vHoy;\n#ifdef BAAND\nattribute float langs; varying float vLangs;\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\nvHoy=(modelMatrix*instanceMatrix*vec4(transformed,1.)).y;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLokal=position; vFast=position+vec3(float(gl_InstanceID)*.37);\n#ifdef BAAND\nvLangs=langs;\n#endif\n vLys=fract(sin(float(gl_InstanceID)*12.9898)*43758.5453);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFast; varying vec3 vLokal; varying float vLys, vHoy; uniform float uVatY,uEnder,uKne; uniform highp sampler3D uStoyF; uniform vec3 uBel; uniform float uBelM,uDek,uBlank; float gBel,gBlank;\n#ifdef BAAND\nvarying float vLangs;\n#endif')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec4 s=texture(uStoyF,vFast*.55), s2=texture(uStoyF,vFast*2.3); float n=.6*s.x+.4*s2.y, kl=length(vLokal), vEnde=max(smoothstep(1.25,2.35,kl),uKne*(1.-smoothstep(.3,1.,kl))), dk=uEnder>.5?1.-pow(1.-uDek,3.4):uDek; float g0=mix(.76,.2,dk); gBel=uDek<=0.?0.:smoothstep(g0-.06,g0+.06,n)*(uEnder>.5?smoothstep(.25,.75,vEnde+(s.y-.5)*.5):1.)*smoothstep(.0006,-.0004,vHoy-uVatY+(s2.z-.5)*.0016); /* bare der metallet er i løsningen */
            gBlank=uBlank;
            #ifdef BAAND
            /* oksidhinna gjør båndet grått og matt. Der det er skrapt, er metallet lyst og blankt, med fine riper på langs */
            gBlank=smoothstep(.02,-.02,vLangs-uBlank+(s2.z-.5)*.05)*step(.001,uBlank); { vec4 r1=texture(uStoyF,vFast*vec3(1.1,5.,5.)); diffuseColor.rgb*=mix((.2+.2*s.z)*vec3(.94,.98,1.04),vec3(.72+.42*r1.x+.12*(s2.y-.5)),gBlank); }
            #endif
            diffuseColor.rgb*=.84+.32*s2.x; ${kryst ? '{ float f=vLys*.9+.5*s.x; diffuseColor.rgb=mix(diffuseColor.rgb*.45,mix(diffuseColor.rgb,sqrt(diffuseColor.rgb),.45),f); }' : 'diffuseColor.rgb*=.85+.3*vLys;'} diffuseColor.rgb=mix(diffuseColor.rgb,uBel*(.7+.6*s2.y),gBel); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          #ifdef BAAND
          { vec4 b1=texture(uStoyF,vFast*.42), b2=texture(uStoyF,vFast*.8); normal=normalize(normal+((b1.xyz-.5)*.75+(b2.xyz-.5)*.3)); } /* båndet er aldri helt rett, så speilbildet i det er bølgete */
          #endif`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.2,gBlank*.8),.72,gBel);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,uBelM,gBel);');
    };
    if (baandet) { m.defines = { ...m.defines, BAAND: 1 }; m.customProgramCacheKey = () => 'fast-baand'; }
    const mesh = new InstancedMesh(g, m, ant); mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    M.forEach((x, i) => mesh.setMatrixAt(i, x)); mesh.frustumCulled = false;
    if (kaal) { const c = new Color(); M.forEach((_, i) => { const v = 0.72 + 0.5 * r(); mesh.setColorAt(i, c.setRGB(v, v * (0.92 + 0.16 * r()), v)); }); } // noen strimler er fra ytterbladene og mørkere
    return { nokkel, klasse, mesh, u, boyd: !!f.boyd, gram0: f.gram, M, s: 1, flyter, ligger, tykk: f.form === 'krystaller' ? 0.004 : (paa ? 0.38 : (TYKK[f.form] ?? ligger * 1.6) * skala) / 100, topp: M.reduce((a, m) => Math.max(a, m.elements[13] * 100), 0) + lengde * skala * 0.66 + 0.2 };
  }
  dispose() { for (const e of [...this.g.values()]) this.fjern(e); }
}
