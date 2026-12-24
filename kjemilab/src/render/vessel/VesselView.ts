/**
 * Én beholder på benken: glasset, væsken og det faste stoffet i den. Leser VesselVisual, endrer aldri kjemien.
 *
 *   const v = new VesselView(beaker(250), { nokkel: 'begerglass250' });
 *   scene.add(v.group);                       // plasser og vipp gruppen fritt (meter)
 *   v.update(mix.visual(), dt);               // hvert bilde
 *   v.addPlume(null, [0.9, 0.2, 0.5], 1);     // dråpe av fenolftalein som farger der den treffer
 *
 * Pipelinen finner gruppen selv, sorterer beholdere bakfra og fram og tegner skygge og kaustikk.
 */
import { Group, Matrix3, Matrix4, Mesh, Quaternion, Vector3, Vector4, type BufferGeometry, type Object3D, type PointLight, type WebGLRenderer } from 'three';
import { fastsumVist, nivaa } from '../../chem/nivaa.ts';
import type { LiquidLayerVisual, RGB, SolidVisual, VesselVisual } from '../../chem/types.ts';
import { heightAt, profileRadius, type GlassProfile } from '../../lab/profiles.ts';
import { morkroed, sortlegeme } from '../effects/felles.ts';
import { delerFor, type Deler } from './deler.ts';
import { FasteStoffer, FINT } from './faste.ts';
import { karMateriale, kjerneUniforms, type KarUniforms, type KjerneUniforms } from './karmateriale.ts';
import { Kaustikk } from './kaustikk.ts';
import { leggKropper, type Stykke } from './kropper.ts';
import { belysKar } from './omgivelse.ts';
import { Fargeskyer, hoydeForVolum } from './overflate.ts';
import { omslutning, profilData, type ProfilData } from './profilgeo.ts';
import { Vaeskebevegelse } from './vaeske.ts';
import { lagEtikett, lagTrykk, skrivefelt, type EtikettBilde } from './trykk.ts';

/** Kameralag. 0 opak, 1 glass, 2 effekter og 3 brytning (se effects/felles.ts). */
export const GLASS_LAG = 1;

export interface VesselOpts {
  /** Samme nøkkel = samme trykk og geometri deles, f.eks. 'begerglass250'. */
  nokkel?: string;
  etikett?: string;
  /** Tving søk etter gjenstander i beholderen (sonde, glasstav). Pipelinen oppdager vanlige tilfeller selv. */
  innhold?: boolean;
  /** Skygge og kaustikk på underlaget. Default true. */
  skygge?: boolean;
}

const TOM: VesselVisual = { T: 20, lag: [], faste: [], gass: { sigma: [0, 0, 0], relTetthet: 1, damp: 0 }, bobler: { rate: 0, kilde: 'bulk', mm: 1 }, skum: { mL: 0, farge: [1, 1, 1] }, roeyk: null, flamme: null, gnister: 0, lysglimt: null, omroring: 0 };
const geoCache = new Map<string, { g: BufferGeometry; d: ProfilData; n: number }>();
const _p = new Vector3(), _q = new Quaternion(), _n = new Vector3(), _k = new Vector3(), _sv = new Vector3(), _m3 = new Matrix3(), _k4 = new Quaternion();
const _lok = new Matrix4(), _verdenTilCm = new Matrix4();
const mykt = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);

/**
 * Hvor mye av lyset hvert korn må sende videre for at en tett, grumsete væske skal få fargen R. Omvendt av tykk() i sporing.glsl.ts:
 * lyset treffer mange korn før det slipper ut, så et stoff som ser lyst blått ut, tar bare noen få prosent hver gang.
 */
export function albedo(R: number): number { const r = Math.min(0.94, Math.max(0, R)), b = 1.139 + 1.17 * r, s = (b - Math.sqrt(b * b - 0.556 * (1 - r))) / 0.278; return Math.max(0, 1 - s * s); }

/**
 * Fargen til blandede fine korn (Kubelka–Munk). Absorpsjonen legges sammen, ikke fargene, så litt mørkt pulver gjør mye lyst pulver mørkere.
 * Metallkorn er helt ugjennomsiktige og dekker litt mer enn volumet sier (anslag).
 */
export function pulverfarge(f: readonly SolidVisual[]): RGB {
  const km = (g: readonly SolidVisual[]): RGB => { const W = g.reduce((a, q) => a + q.volum, 0) || 1; return [0, 1, 2].map((i) => { const k = g.reduce((a, q) => { const R = Math.min(0.98, Math.max(0.01, q.farge[i])); return a + (q.volum / W) * ((1 - R) ** 2 / (2 * R)); }, 0); return 1 + k - Math.sqrt(k * k + 2 * k); }) as RGB; };
  // Metallkorn slipper ikke lys gjennom seg. De ligger side om side med de andre kornene, og legger seg utenpå dem når de andre er grove, som svovel.
  const M = f.filter((q) => q.metallisk), A = f.filter((q) => !q.metallisk); if (!M.length || !A.length) return km(f);
  const dekk = (q: SolidVisual) => q.volum / (q.sub === 'S' ? 10 : 1.5), m = M.reduce((a, q) => a + q.volum, 0), x = m / (m + A.reduce((a, q) => a + dekk(q), 0)), a = km(A), b = km(M);
  const r = [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * x), graa = 0.2 * r[0] + 0.7 * r[1] + 0.1 * r[2];
  return r.map((v) => v + (graa - v) * 0.4) as RGB; // metallstøvet legger seg som en hinne på kornene og gjør fargen gråere enn snittet
}
const klemt = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

export class VesselView {
  readonly group = new Group();
  readonly mesh: Mesh<BufferGeometry>;
  /** Høyden (lokale m) til øverste væskeflate i midten, og radius der. For dråper, bobler og skum. */
  readonly flate = { y: 0, r: 0 };
  readonly skygge: Kaustikk | null;
  /** 0..1 dugg på innsiden over væsken. null = regnes ut fra temperaturen. */
  dugg: number | null = null;
  /** Høyden på underlaget i verden (m) skyggen faller på. */
  underlag = 0;
  innhold: boolean;
  /** Sekunder fargen bruker på å jevne seg ut når noe blandes i. Høyere når det dryppes i uten røring. */
  blandetid = 0.14;
  /** Bølger, virvel, sprut og fukt på veggen. `vaeske.rorer` og `vaeske.rpm` styrer virvelen. */
  readonly vaeske: Vaeskebevegelse;
  /** Settes av pipelinen når en sonde e.l. står i beholderen. */
  autoInnhold = false; /** Løsningen i høyre arm av et U-rør, når den er en annen enn i den venstre. */ hoyre: LiquidLayerVisual | null = null; /** Uten strålene, som bare er der et øyeblikk. */ harOpakt = false;
  private kj: KjerneUniforms; private u: KarUniforms; private d: ProfilData; private nokkel: string;
  private faste: FasteStoffer; private deler: Deler; private skyer = new Fargeskyer(); private etikett: EtikettBilde | null = null;
  private t = 0; private forst = true; private sediment = { h: -1, k: 0 }; private damp = 0; private nivaa: number[] = [0, 0, 0]; private volSig = '';
  private visual: VesselVisual = TOM;

  constructor(readonly profile: GlassProfile, opts: VesselOpts = {}) {
    const n = (this.nokkel = opts.nokkel ?? `${profile.material}|${profile.capacity}|${profile.height.toFixed(2)}|${profile.outer.length}|${profile.kork?.r ?? 0}`);
    let g = geoCache.get(n);
    if (!g) { const d = profilData(profile); g = { d, g: omslutning(profile, d), n: 0 }; geoCache.set(n, g); }
    g.n++; this.d = g.d;
    this.kj = kjerneUniforms(profile, g.d);
    const { m, u, opak } = karMateriale(profile, this.kj); this.u = u;
    this.vaeske = new Vaeskebevegelse(profile, this.group, this.kj, u);
    this.mesh = new Mesh(g.g, m); this.mesh.layers.set(GLASS_LAG); this.mesh.name = 'glass'; this.mesh.userData.kar = this;
    this.innhold = opts.innhold ?? false;
    this.faste = new FasteStoffer(profile); this.deler = delerFor(profile);
    this.group.add(this.mesh, this.faste.group, this.deler.group); this.group.userData.kar = this;
    const t = lagTrykk(profile, n); u.uTrykk.value = t.tekstur; u.uTrykkR.value = t.omrade; u.uTrykkPix.value = t.pix; u.uTrykkF.value = t.farge;
    this.setEtikett(opts.etikett); const it = profile.inner[profile.inner.length - 1]; this.dekke.set(it[1] / 100, it[0] / 100, opak ? 1 : 0, profileRadius(profile.outer.slice(1), profile.felt?.y ?? profile.height * 0.36) / 100);
    const rad = Math.hypot(g.d.Rmaks, profile.height / 2) * (profile.form?.type === 'u' ? 1.35 : 1.01), topp = g.d.indre[g.d.indre.length - 1];
    this.skygge = opts.skygge === false ? null : new Kaustikk(this.kj, new Vector3(0, profile.height / 2, 0), rad, m.defines, opak, topp[0], profile.form || profile.stopcock ? 0 : Math.max(...profile.outer.map((q) => (q[1] < 0.02 && q[0] > 0.3 ? q[0] : 0))));
    this.update(TOM, 0);
  }

  /** Kalles hvert bilde: start på nytt, og så legges alt som står nede i karet, inn med `leggKropper`. */
  private uro = 0;
  nullstillKropper() { this.u.uNG.value = 0; _verdenTilCm.copy(this.group.matrixWorld).invert(); this.verdenTilCm.makeScale(100, 100, 100).multiply(_verdenTilCm); }
  private verdenTilCm = new Matrix4();
  /** Stykker gitt lokalt i `rom` (tingens matrixWorld). Se vessel/kropper.ts. */
  leggKropper(S: readonly Stykke[], rom: Matrix4) { leggKropper(this.u, S, _lok.multiplyMatrices(this.verdenTilCm, rom), this.d.Rmaks, this.profile.height); }

  /** Lyset fra flammer, pærer og andre lyspunkter i nærheten. Kalles når de har fått plassen sin i bildet. */
  belys(lys: readonly PointLight[]) { belysKar(this.u.uSH.value, lys, _verdenTilCm.copy(this.group.matrixWorld).invert(), _m3.setFromMatrix4(this.group.matrixWorld), this.d.Rmaks / 100, this.profile.height / 100); }

  /** Det som dekker effekter nede i karet, se DEKKE_GLSL. Meter og radianer. */
  readonly dekke = new Vector4(); readonly merke = new Vector4();

  setEtikett(tekst: string | null | undefined) {
    this.etikett?.tekstur.dispose(); this.etikett = tekst ? lagEtikett(this.profile, tekst) : null;
    this.u.uHarEtikett.value = this.etikett ? 1 : 0;
    if (this.etikett) { this.u.uEtikett.value = this.etikett.tekstur; this.u.uEtikettR.value = this.etikett.omrade; }
    const e = this.etikett?.omrade ?? skrivefelt(this.profile); e ? this.merke.set(e.x, e.y, e.z / 100, e.w / 100) : this.merke.set(0, 0, 0, 0);
  }
  /** Kran på byrette og skilletrakt, 0 stengt … 1 åpen. */
  setKran(apning: number) { this.deler.kran?.(apning); }
  /** Stempelet i en gassprøyte, mL. */
  setStempel(mL: number) { this.deler.stempel?.(heightAt(this.profile.inner, mL)); }
  /** Korken på reagensflasken. */
  setKork(pa: boolean) { if (this.deler.kork) this.deler.kork.visible = pa; }
  /** Lokk på kalorimeteret. */
  setLokk(pa: boolean) { if (this.deler.lokk) this.deler.lokk.visible = pa; }

  /**
   * Fargefane der en dråpe eller stråle treffer. pos i verdensmeter; null = midt i flaten.
   * farge er det man ser gjennom 1 cm av skyen (lineær RGB), styrke skalerer absorpsjonen.
   */
  addPlume(pos: Vector3 | null, farge: RGB, styrke = 1, liv = 1) {
    const p = pos ? this.group.worldToLocal(_p.copy(pos)).multiplyScalar(100) : _p.set(0, 0, 0);
    p.y = Math.min(pos ? p.y : 1e9, this.flate.y * 100) - 0.25;
    this.skyer.legg(p, farge, styrke, liv);
  }
  /** En dråpe treffer flaten i pos (verden, m) med fart m/s: krater, ring og dønning. */
  treff(pos: Vector3, mL = 0.05, fart = 1.2) { this.vaeske.treff(pos, mL, fart); }
  /** Kalles hvert bilde mens en stråle treffer flaten: ujevnt trykk, bølger og luft som rives med. */
  straale(pos: Vector3, mLs: number, fart: number, dt: number) { this.vaeske.straale(pos, mLs, fart, dt); }
  /** Et dytt til glasset uten at det flytter seg: fartsendring i m/s langs verdens x og z. */
  dytt(x: number, z: number) { this.vaeske.felt.dytt(-x * 100, -z * 100); }
  /** Lokal høyde (m) til den bølgende flaten over (x, z) (lokale m). Til bobler, skum og ting som flyter. */
  flateVed(x: number, z: number) { return this.vaeske.hoyde(x * 100, z * 100) / 100; }

  update(visual: VesselVisual | null, dt: number) {
    const v = (this.visual = visual ?? TOM), p = this.profile, u = this.u, k = this.kj, inner = p.inner, f = this.forst ? 1 : mykt(dt, this.blandetid);
    this.t += dt; u.uTid.value = this.t;
    this.group.updateWorldMatrix(true, false);
    this.group.matrixWorld.decompose(_p, _q, _sv);
    if (this.skygge) { this.skygge.mesh.position.x = _p.x; this.skygge.mesh.position.z = _p.z; }
    const lag = v.lag.filter((l) => l.volume > 1e-3).slice(0, 3), n = lag.length, fast = fastsumVist(v.faste), hevet = (s: number, i: number) => nivaa(s, fast, i === n - 1), vol = hevet(lag.reduce((a, l) => a + l.volume, 0), n - 1);
    const yTopp = n ? heightAt(inner, vol) : inner[0][1], R = profileRadius(inner, yTopp);
    _n.set(0, 1, 0).applyQuaternion(_k4.copy(_q).invert());
    const opp = k.uOpp.value.copy(_n), u2 = p.form?.type === 'u';
    k.uNL.value = n;
    const sig = `${n}|${lag.map((l) => l.volume.toFixed(3))}|${(vol - lag.reduce((a, l) => a + l.volume, 0)).toFixed(3)}|${opp.x.toFixed(4)},${opp.y.toFixed(4)},${opp.z.toFixed(4)}`;
    if (sig !== this.volSig) {
      this.volSig = sig; let s = 0;
      lag.forEach((l, i) => { s += l.volume; const h = hevet(s, i); this.nivaa[i] = u2 ? heightAt(inner, h) * opp.y : hoydeForVolum(inner, opp, h); });
    }
    let s = 0;
    lag.forEach((l, i) => {
      s += l.volume; const y = opp.y < -0.99 && !u2 ? -this.nivaa[i] : heightAt(inner, hevet(s, i)), r = profileRadius(inner, y), Rl = u2 ? 1 : r, smal = Math.min(1, Rl / 0.9);
      // Vann fukter glass: 2–3 mm kryp i vide glass, tydelig skål i smale.
      const men = (i === n - 1 ? 0.24 : 0.09) * (0.45 + 0.55 * smal) * (l.fase === 'upolar' && i === n - 1 ? 0.75 : 1);
      k.uLag.value[i].set(this.nivaa[i], u2 ? 1e3 : r, u2 ? 0 : men, l.n || 1.333);
      const a = k.uAbs.value[i], ny = this.forst || a.lengthSq() === 0 ? 1 : f;
      a.x += (l.sigma[0] - a.x) * ny; a.y += (l.sigma[1] - a.y) * ny; a.z += (l.sigma[2] - a.z) * ny; a.w += (l.turbiditet - a.w) * ny;
      const svev = v.faste.some((q) => q.hvor === 'svevende'), uj = svev ? 0.85 * Math.max(0.25, 1 - v.omroring * 0.6) * Math.min(1, 6 / Math.max(1, l.turbiditet)) : 0;
      const b = u.uSpr.value[i], S = l.spredfarge; if (l.turbiditet > 1e-3 || a.w < 1e-3) b.set(albedo(S[0]), albedo(S[1]), albedo(S[2]), b.w); // det siste grumset beholder fargen mens det blekner
      b.setW(b.w + (uj - b.w) * (this.forst ? 1 : mykt(dt, 0.8)));
      u.uEmi.value[i].set(...l.emisjon); const D = l.dagfluor, dg = k.uDag.value[i]; if (D) dg.lerp(_n.set(D[0], D[1], D[2]), dg.y ? f : 1); else dg.set(0, 0, 0);
    });
    for (let i = n; i < 3; i++) k.uAbs.value[i].set(0, 0, 0, 0);
    if (u2 && n) { const h = this.hoyre ?? lag[0], a = k.uAbsH.value, q = this.forst || a.lengthSq() === 0 ? 1 : f, S = h.spredfarge; a.x += (h.sigma[0] - a.x) * q; a.y += (h.sigma[1] - a.y) * q; a.z += (h.sigma[2] - a.z) * q; a.w += (h.turbiditet - a.w) * q; if (h.turbiditet > 1e-3 || a.w < 1e-3) u.uSprH.value.set(albedo(S[0]), albedo(S[1]), albedo(S[2])); }
    k.uMenL.value = Math.min(0.2, R * 0.34);
    if (n) this.vaeske.settNiva(this.nivaa[n - 1], opp);
    this.vaeske.steg(v, lag, _q, dt);
    u.uBolge.value = Math.min(0.5, v.omroring * 0.22 + (v.bobler.kilde === 'koking' ? Math.min(0.4, v.bobler.rate * 0.1) : Math.min(0.15, v.bobler.rate * 0.05)));
    this.flate.y = (n ? this.nivaa[n - 1] / Math.max(0.3, opp.y) : yTopp) / 100; this.flate.r = R / 100;

    this.skyer.steg(dt, v.omroring, R, inner[0][1], this.vaeske.felt.aktiv ? (y) => this.vaeske.strom(y) : undefined);
    const L = this.skyer.liste; let np = L.length; u.uNS.value = np;
    L.forEach((q, i) => { u.uPl.value[i].set(q.p.x, q.p.y, q.p.z, q.r); u.uPlF.value[i].copy(q.sigma); });
    for (const q of v.felt ?? []) for (const p of this.faste.langs(q.ved)) if (np < 6) { u.uPl.value[np].copy(p); u.uPlF.value[np++].set(...q.sigma); }
    for (const q of v.felt ?? []) { // berlinerblått felles i gelen rundt endene og kneet, der jernionene kommer ut
      const b = v.faste.find((f) => f.sub === q.ved && f.belegg && !f.belegg.metallisk)?.belegg, s = b ? Math.min(1, b.dekning * 3) : 0;
      if (s > 0.02) for (const p of this.faste.langs(q.ved, true)) if (np < 6) { u.uPl.value[np].copy(p); u.uPlF.value[np++].set(4 * s, 1.7 * s, -0.9 * s * (lag[0]?.sigma[2] ?? 0)); } // det gule ionet brukes opp der det blå dannes
    }
    u.uNP.value = np;

    this.uro += ((this.vaeske.felt.aktiv || v.omroring > 0.02 || v.bobler.rate > 0.02 ? 1 : 0) - this.uro) * mykt(dt, 1.2); if (this.uro < 0.008) this.uro = 0;
    this.omroring = v.omroring; this.pulver(v.faste, dt, n > 0);
    this.speil(v.faste);
    this.faste.update(v.faste, (x, z) => this.vaeske.hoyde(x, z), this.t, n ? _p.y + this.nivaa[n - 1] / 100 : null, this.uro);

    const g = v.gass; u.uGass.value.set(g.sigma[0], g.sigma[1], g.sigma[2], Math.max(-0.5, Math.min(1, (g.relTetthet - 1) * 0.8)));
    if (g.relTetthet <= 1) u.uGass.value.w = 0;
    const soyle = v.faste.some((f) => f.soyle); // karbonmassen ligger inntil veggen, så det er ikke plass til damp foran den
    u.uDamp.value = soyle ? 0 : g.damp * 0.06;
    // Over 130 °C er veggen for varm til at det kommer dugg på den.
    const varm = soyle ? 0 : Math.max(0, Math.min(1, (v.T - 45) / 45, (160 - v.T) / 30)) * (n && p.material !== 'porselen' ? 1 : 0); this.damp += (varm - this.damp) * mykt(dt, 6);
    u.uDugg.value = this.dugg ?? this.damp * 0.7;
    const gl = v.faste.reduce((a, q) => Math.max(a, q.glod ?? 0), 0), T = p.material === 'porselen' ? Math.min(Math.max(gl * 0.96, v.T + 273), v.T + 473) : 0; // det som brenner i digelen, er mye varmere enn veggen
    if (T > 800) u.uGlod.value.set(...sortlegeme(T)).multiplyScalar(Math.min(5, 0.03 * Math.exp((T - 800) / 160)) * morkroed(T)); else u.uGlod.value.set(0, 0, 0);
    const ukjent = this.innhold || this.autoInnhold || this.deler.inni, fa = this.faste.tykkelse; u.uInnhold.value = Math.max(ukjent ? 0.007 : 0, fa);
    if (ukjent) u.uInnY.value.set(-1, 1e3); else if (fa) u.uInnY.value.set(...this.faste.omfang(this.flate.y * 100));
    u.uL2W.value.copy(this.mesh.matrixWorld.copy(this.group.matrixWorld)); u.uRot.value.setFromMatrix4(this.group.matrixWorld);
    (this.mesh.material as { uniformsNeedUpdate?: boolean }).uniformsNeedUpdate = true;
    this.forst = false;
  }

  /** Hvor godt pulverne i glasset er blandet, og andelen av det nest største. */
  private blandet = 1; private andel: [string, number] = ['', 0]; private omroring = 0;
  /** Bunnfall og pulver som ligger i bunnen: høyde fra volumet, farge fra de to største stoffene. */
  private pulver(faste: readonly SolidVisual[], dt: number, vaat: boolean) {
    const bunnR = profileRadius(this.profile.inner, this.profile.inner[0][1] + 0.2); // 10 µg/cm² bunnfall er usynlig
    const f = faste.filter((q) => q.hvor === 'bunn' && FINT.has(q.form) && q.volum > 1e-4 && (q.form !== 'bunnfall' || q.gram > 1e-5 * Math.PI * bunnR * bunnR)).sort((a, b) => b.volum - a.volum), V = f.reduce((a, q) => a + q.volum, 0), S = this.kj.uSed.value, u = this.u;
    if (!f.length) { S.x = -1; this.sediment.h = -1; this.blandet = 1; return; }
    const inner = this.profile.inner, y0 = inner[0][1], y = heightAt(inner, V), R = Math.max(0.2, profileRadius(inner, y)), d = y - y0;
    const flat = f[0].form === 'bunnfall' || vaat, kuv = flat ? Math.min(0.12, d * 0.5) : Math.min(R * 0.55, d * 1.6 + 0.12);
    if (this.sediment.h < 0) this.sediment = { h: y, k: kuv };
    const a = mykt(dt, 0.4); this.sediment.h += (y - this.sediment.h) * a; this.sediment.k += (kuv - this.sediment.k) * a;
    // Et bunnfall tynnere enn 30 µm dekker bare en del av bunnen: 0,6 mg/cm² dekker omtrent halvparten, og noen mikrogram synes ikke.
    const bart = flat ? 0.014 * (1 - Math.min(1, V / (Math.PI * R * R) / 3e-3)) : 0;
    S.set(Math.max(0, this.sediment.h - bart), this.sediment.k, R, flat ? 0.02 : 0.045);
    // Et nytt pulver ligger for seg selv til det røres inn. Kommer to stoffer sammen, er de blandet fra før.
    const andel = f[1] ? f[1].volum / V : 0, foer = this.andel; this.andel = [f[0].sub, andel];
    if (foer[0] && andel > 0 && Math.abs(andel - (foer[0] === f[0].sub ? foer[1] : 1 - foer[1])) > 0.02 && this.omroring < 0.1) this.blandet = 0;
    this.blandet = Math.min(1, this.blandet + dt * klemt((this.omroring - 0.1) * 1.2, 0, 0.5)); u.uSedC.value.set(...pulverfarge(f), f[1] ? this.blandet : 0);
    u.uSedA.value.set(...f[0].farge); u.uSedB.value.set(...(f[1] ?? f[0]).farge);
    u.uSedM.value.set(f[1] ? f[1].volum / V : 0, flat ? 0.022 : 0.032, vaat ? 1 : 0, Math.max(0, ((f[0].glod ?? 0) - 800) / 260));
  }

  /** Film på innsiden av glasset. Metall blir et speil (sølvspeil) så høyt som væska når, og 0,1 mg/cm² er tett. Svovel fra en gass blir en matt, gul hinne på hele veggen. */
  private speil(faste: readonly SolidVisual[]) {
    const b = faste.filter((q) => q.hvor === 'belegg' && !q.paa).sort((a, c) => c.gram - a.gram)[0], S = this.u.uSpeil.value;
    if (!b) { S.w = 0; return; }
    this.u.uSpeilM.value = b.metallisk ? 1 : 0; const y = b.metallisk ? Math.max(this.flate.y * 100, 1) : this.profile.height, A = 2 * Math.PI * Math.max(0.4, profileRadius(this.profile.inner, y * 0.5)) * y;
    S.set(...(b.sub === 'Ag' ? ([0.95, 0.93, 0.88] as RGB) : b.farge), 1 - Math.exp(-b.gram / (A * (b.metallisk ? 6e-5 : 6e-4)))); this.u.uSpeilY.value.set(-1, y + 0.15);
  }

  /** Kalles av pipelinen før opptegning. Gir true når skyggekartet ble oppdatert. */
  forbered(r: WebGLRenderer): boolean {
    if (!this.skygge) return false;
    this.group.matrixWorld.decompose(_p, _q, _sv); _m3.setFromMatrix4(this.group.matrixWorld);
    const s = this.kj, e = _m3.elements;
    return this.skygge.tegn(r, _m3, _p, this.underlag, `${this.volSig}|${(_p.y - this.underlag).toFixed(3)}|${e[0].toFixed(3)},${e[4].toFixed(3)},${e[8].toFixed(3)}|${[...s.uAbs.value, s.uAbsH.value].map((a) => a.toArray().map((x) => x.toPrecision(2))).join()}|${s.uSed.value.x.toFixed(2)}`, this.vaeske.bolger);
  }

  /** Gjenstander i omslutningen, i verden: brukes av pipelinen for å slå på søket i dybdebildet. */
  get hoyde() { return this.profile.height / 100; }
  get radius() { return this.d.Rmaks / 100; }
  /** Noe i skyggeleggeren skifter med klokka: farget gass, damp, grums som driver, fargeskyer eller krusning. */
  get levende() { const u = this.u; return u.uNP.value > 0 || u.uDamp.value > 0 || u.uBolge.value > 0 || u.uGass.value.x + u.uGass.value.y + u.uGass.value.z > 0 || u.uSpr.value.some((s, i) => i < this.kj.uNL.value && s.w > 0.01 && this.kj.uAbs.value[i].w > 1e-3); }
  get gjeldende(): VesselVisual { return this.visual; }

  dispose() {
    this.group.removeFromParent(); this.skygge?.mesh.removeFromParent(); this.skygge?.dispose(); this.vaeske.dispose(); this.faste.dispose(); this.deler.dispose(); this.etikett?.tekstur.dispose();
    (this.mesh.material as { dispose(): void }).dispose();
    const g = geoCache.get(this.nokkel); if (g && --g.n <= 0) { g.g.dispose(); geoCache.delete(this.nokkel); }
  }
}
export const karFor = (o: Object3D): VesselView | undefined => o.userData.kar as VesselView | undefined;
