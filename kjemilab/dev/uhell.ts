/** Testside for uhellene uten resten av laben. ?S=0.6&kar=begerglass|skaal&sub=Na&slag=eksplosjon&hel=1&skjold=1&enkel=1. window.__til(tau) viser bildet tau sekunder etter smellet. */
import { lagScene, q, T, tall } from './effekter-scene.ts';
import * as P from '../src/lab/profiles.ts';
import { Forlop } from '../src/render/scene/forlop.ts';
import { Lyspool } from '../src/render/scene/felles.ts';
import type { Uhell } from '../src/lab/uhell.ts';

const c = await lagScene({ rom: 1 }), S = tall('S', 0.6), skaal = q.get('kar') === 'skaal', profil = skaal ? P.trough(3000) : P.beaker(250), hel = q.has('hel') || skaal, sub = q.get('sub') ?? 'Na';
const k = c.kar(profil, 0, [{ h: skaal ? 5 : 5.5 }]); c.kar(P.beaker(100), 0.19, [{ h: 3, sigma: [0.62, 0.07, 0.02] }], { z: -0.04 }); const lys = new Lyspool(3); c.scene.add(lys.gruppe);
if (q.has('skjold')) await c.utstyr('verneskjold_plate', 0, 0.17);
c.se([tall('kx', 0.12), tall('ky', 0.3), tall('kz', 0.95)], [0, tall('my', 0.13), 0]); c.steg(0.016);
const flate = k.v.flate.y, sted: [number, number, number] = [0.012, flate, 0.008], y = q.get('slag') as Uhell['slag'] | null;
const lag = (v: { S?: number; slag?: Uhell['slag']; hel?: boolean; sub?: string; id?: number; mL?: number; biter?: number; farge?: string; arsak?: string; enkel?: boolean } = {}) => { const s = v.S ?? S, y1 = v.slag ?? y, h = v.hel ?? hel, m = v.sub ?? sub, alk = !y1 || y1 === 'eksplosjon' && !v.arsak; return { h, enkel: v.enkel ?? q.has('enkel'), u: { id: v.id ?? tall('id', 3), slag: y1 ?? 'eksplosjon', t: 0, kilde: 'a', styrke: s, kJ: 10, sted, knust: h ? [] : ['a'], veltet: [], vaeske_mL: v.mL ?? tall('mL', 130), farge: v.farge, arsak: v.arsak, stoff: alk ? m : undefined, brennendeBiter: alk || v.biter ? { sub: m, antall: v.biter ?? tall('biter', Math.round(3 + 14 * s)) } : undefined } as Uhell }; };
let v0 = lag();
let f: Forlop | null = null;
const steg = (dt: number) => { c.steg(dt); f!.oppdater(dt, lys as never); lys.fordel(dt); k.v.belys(lys.lys); };
/** Et annet uhell uten å laste siden på nytt. */
(window as any).__sett = (v: Parameters<typeof lag>[0]) => { f?.dispose(); f = null; v0 = lag(v); };
(window as any).__til = (tau: number) => {
  if (!f || f.tau > tau) { f?.dispose(); f = new Forlop({ u: v0.u, kar: { id: 'a', profil, p: new T.Vector3(), q: new T.Quaternion(), flate, r: k.v.flate.r }, knuste: v0.h ? [] : [{ id: 'a', profil, p: new T.Vector3(), q: new T.Quaternion() }], plate: q.has('skjold') ? { x: 0, z: 0.17, nx: 0, nz: 1, halvB: 0.17, h: 0.4 } : null, vaeske: { sigma: [0.0045, 0.0009, 0.0004], turbiditet: 0, spredfarge: [1, 1, 1] }, enkel: v0.enkel }); c.scene.add(f.gruppe); k.g.visible = hel; }
  while (f.tau < tau - 1e-6) steg(Math.min(1 / 60, tau - f.tau)); c.tegn(); return { tau: f.tau, slutt: f.slutt, lyd: f.lydtegn };
};
Object.assign(window, { __klar: true, __f: () => f, __c: c });
