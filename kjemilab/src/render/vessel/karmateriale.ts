/** Skyggelegger for beholder med innhold. Ett program per variant, delte uniforms for rom og kamera. */
import { DataTexture, NoBlending, ShaderMaterial, Vector2, Vector3, Vector4, Matrix3, Matrix4, type IUniform, type Texture } from 'three';
import type { GlassProfile } from '../../lab/profiles.ts';
import { fxUniforms } from '../effects/felles.ts';
import { FELLES } from './omgivelse.ts';
import { kroppUniforms } from './kropper.ts';
import { MAKS_SEG, type ProfilData } from './profilgeo.ts';
import { FRAGMENT, VERTEKS } from './sporing.glsl.ts';
import { FILMPUNKTER } from './skvulp.ts';
import { tomtTrykk } from './trykk.ts';

const TOMT = new DataTexture(new Uint8Array(4), 1, 1); TOMT.needsUpdate = true;

/** Steg i strålesporingen. Settes av kvalitetsnivået. */
export interface Steg { sprett: number; ut: number; ting: number; flate: number; sky: number; /** Bølgefeltet: ruter langs siden og korteste bølge ξ = kR. */ felt: number; xi: number; /** Stråler per piksel der lyset bøyes brått. */ prover: number; }
export const STEG = { v: { sprett: 8, ut: 9, ting: 9, flate: 7, sky: 9, felt: 64, xi: 36, prover: 4 } as Steg };
/** Stegene er uniforms, ikke konstanter i programmet, så kvaliteten kan endres midt i et forsøk uten at noe kompileres på nytt. */
const STEGU = { uStegA: { value: new Vector3() }, uStegB: { value: new Vector3() } };
const STEGDEF = { SPRETT: 'uStegA.x', UTSTEG: 'uStegA.y', TINGSTEG: 'uStegA.z', FLATESTEG: 'uStegB.x', SKYSTEG: 'uStegB.y', PROVER: 'uStegB.z' };
export function settSteg(s: Steg) { STEG.v = s; STEGU.uStegA.value.set(s.sprett, s.ut, s.ting); STEGU.uStegB.value.set(s.flate, s.sky, s.prover); }
settSteg(STEG.v);

export const vek4 = (n: number) => Array.from({ length: n }, () => new Vector4());
export const vek3 = (n: number) => Array.from({ length: n }, () => new Vector3());

/** Uniforms som beskriver geometri og væske; deles av bildet og fotonene. */
export function kjerneUniforms(p: GlassProfile, d: ProfilData) {
  const f = p.form;
  return {
    uS: { value: d.S }, uNo: { value: d.N }, uAnt: { value: new Vector2(d.nYtre, d.nAlle) },
    uForm: { value: f?.type === 'kasse' ? new Vector3(f.side / 2, f.vegg, p.inner[0][1]) : f?.type === 'u' ? new Vector3(f.a, f.r, f.R) : new Vector3() },
    uTopp: { value: d.topp }, uNL: { value: 0 }, uOpp: { value: new Vector3(0, 1, 0) }, uLag: { value: vek4(3) }, uMenL: { value: 0.2 },
    uFelt: { value: TOMT as Texture }, uFeltK: { value: new Vector3() }, uFeltG: { value: new Vector4() }, uAbs: { value: vek4(3) }, uAbsH: { value: new Vector4() }, uDag: { value: vek3(3) }, uSed: { value: new Vector4(-1, 0, 1, 0) },
    uGlassAbs: { value: p.tint ? new Vector3(...p.tint) : new Vector3(0.06, 0.018, 0.03) },
  };
}
export type KjerneUniforms = ReturnType<typeof kjerneUniforms>;

export function karMateriale(p: GlassProfile, kjerne: KjerneUniforms) {
  const t = tomtTrykk(), opak = p.material === 'porselen' || p.material === 'isopor' || p.material === 'metall' || p.material === 'plast';
  const u = {
    ...kjerne, ...FELLES, uSH: { value: FELLES.uSH.value.map((v) => v.clone()) }, ...STEGU, uStoy: fxUniforms().uStoy as IUniform,
    uTid: { value: 0 }, uL2W: { value: new Matrix4() }, uRot: { value: new Matrix3() }, uInnhold: { value: 0 }, uInnY: { value: new Vector2(0, 100) }, ...kroppUniforms(),
    uSpr: { value: vek4(3) }, uSprH: { value: new Vector3(1, 1, 1) }, uEmi: { value: vek3(3) }, uPl: { value: vek4(6) }, uPlF: { value: vek3(6) }, uNP: { value: 0 }, uNS: { value: 0 },
    uGass: { value: new Vector4() }, uDamp: { value: 0 }, uDugg: { value: 0 }, uBolge: { value: 0 }, uFilm: { value: TOMT as Texture }, uFilmK: { value: new Vector2(0, FILMPUNKTER) },
    uSedA: { value: new Vector3(0.8, 0.8, 0.8) }, uSedB: { value: new Vector3(0.8, 0.8, 0.8) }, uSedC: { value: new Vector4() }, uSedM: { value: new Vector4(0, 0.03, 0, 0) },
    uSpeil: { value: new Vector4(0.93, 0.9, 0.86, 0) }, uSpeilY: { value: new Vector2(0, 1) }, uSpeilM: { value: 1 },
    uTrykk: { value: t.tekstur }, uTrykkR: { value: t.omrade }, uTrykkPix: { value: t.pix }, uTrykkF: { value: t.farge }, uEtikett: { value: t.tekstur }, uEtikettR: { value: t.omrade }, uHarEtikett: { value: 0 },
    uKeram: { value: p.material === 'metall' ? new Vector3(0.35, 0.36, 0.38) : new Vector3(0.83, 0.82, 0.79) }, uKeramLod: { value: 1.2 }, uGlod: { value: new Vector3() },
  };
  const defines: Record<string, unknown> = { MAKS_SEG, ...STEGDEF };
  if (p.form?.type === 'kasse') defines.KASSE = 1;
  if (p.form?.type === 'u') defines.UROR = 1;
  if (opak) defines.OPAK = 1;
  if (p.material === 'isopor') defines.ISOPOR = 1;
  const m = new ShaderMaterial({ vertexShader: VERTEKS, fragmentShader: FRAGMENT, uniforms: u as unknown as Record<string, IUniform>, defines, blending: NoBlending, toneMapped: false });
  return { m, u, opak };
}
export type KarUniforms = ReturnType<typeof karMateriale>['u'];
