/** Oppsettene slik en lærer setter dem opp: vannslanger, klemme og allonge på kjøleren, og filtrering langs en glasstav. */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FORSOK } from '../src/handbook/index.ts';
import { anker, hoydeAv, profilAv, rRand, STILK } from '../src/lab/catalog.ts';
import { kjolertut } from '../src/lab/kjoling.ts';
import { griperKjoler } from '../src/lab/stotte.ts';
import { World } from '../src/lab/world.ts';
import { hindreFor } from '../src/render/scene/faste.ts';
import { utenfor, VANNKRAN, VASK } from '../src/render/scene/legging.ts';
import { vedVeggen } from '../src/render/scene/strommer.ts';
import type { Ting } from '../src/render/scene/ting.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';
import { lagBenk, type Benk } from './tilkobling-hjelp.ts';

const i = (l: Lab, id: string, f: string, slot?: string) => l.gjor({ a: 'plasser', id, i: f, slot });
/** Det eleven gjør selv: kolbe i klemme, hode, termometer, kjøler og et forlag under. */
function destiller(forlag = 'malesylinder', x = 0): Lab {
  const l = lagLab(); l.ta('stativ', 'st', x, 0); l.ta('klemme', 'kl'); i(l, 'kl', 'st'); l.ta('varmeplate', 'pl', x, 0.12); i(l, 'pl', 'kl', 'under'); l.ta('rundkolbe', 'k', x + 0.4, 0, [{ sub: 'etanol', mL: 40 }], { storrelse: '100' }); i(l, 'k', 'kl');
  l.ta('destillasjonsbro', 'h', x + 0.6, 0); i(l, 'h', 'k'); l.ta('termometer', 't', x + 0.8, -0.2); i(l, 't', 'h'); l.ta('liebigkjoler', 'kj', x + 0.7, 0.25); i(l, 'kj', 'h'); l.ta(forlag, 'f', x + 0.6, 0.3); i(l, 'f', 'kj', 'under'); return l;
}
type Slange = { id: string; slag: string; r: number; mal: Vector3[]; vann?: { uVann: { value: number[] }; uStrom: { value: number } } };
const slanger = (b: Benk) => ([...b.faste.linjer()] as unknown as Slange[]).filter((f) => f.vann);
const oppsett = (id: string, steg: number): World => {
  const f = FORSOK.find((x) => x.id === id)!, w = new World(); for (const a of f.oppsett) w.do(a, { straks: true });
  for (const s of f.steg.slice(0, steg)) for (const a of s.handlinger) if (['plasser', 'løsne', 'sett'].includes(a.a)) w.do(a, { straks: true }); return w;
};
/** Slangene følger stussene på kjøleren, går over benken og ender på krana og i vasken, uten å gå inn i noe. */
function sjekkSlanger(w: World) {
  const b = lagBenk(w); b.gaa(0, true); const S = slanger(b); expect(S.map((s) => s.slag).sort()).toEqual(['vanninn', 'vannut']); const H = [...b.ting.values()].flatMap(hindreFor).filter((h) => h.topp > 0.018);
  for (const s of S) {
    const P = s.mal, e = P.at(-1)!, kj = b.ting.get(s.id)!, start = kj.object.localToWorld(new Vector3(...anker('liebigkjoler', s.slag === 'vanninn' ? 'vann_inn' : 'vann_ut'))); expect(P[0].distanceTo(start)).toBeLessThan(0.03);
    if (s.slag === 'vanninn') expect(Math.hypot(e.x - VANNKRAN[0], e.z - VANNKRAN[2])).toBeLessThan(0.002); else { expect(e.x).toBeGreaterThan(VASK.x + 0.02); expect(e.y).toBeLessThan(-0.05); }
    P.forEach((p, k) => { if (p.x < 1.2) expect(p.y, `${s.slag} ${k}`).toBeGreaterThan(s.r - 0.002); if (k > 6 && k < P.length - 14) for (const h of H) if (p.y - s.r < h.topp) expect(utenfor(h, p.x, p.z) - s.r, `${s.slag} ${k}`).toBeGreaterThan(-0.004); });
    for (let k = 2; k < P.length; k++) { const a = P[k - 1].clone().sub(P[k - 2]), c = P[k].clone().sub(P[k - 1]); expect(a.angleTo(c), `knekk i ${s.slag} ${k}`).toBeLessThan(1); }
  }
  return b;
}

describe('kjøleren', { timeout: 60000 }, () => {
  it('har slange inn nederst fra krana og ut øverst til vasken, når eleven setter den opp selv', () => { sjekkSlanger(destiller().w); });
  it('har slanger i håndboka, både ved destillasjon og tilbakeløp', () => { sjekkSlanger(oppsett('destillasjon-rodvin', 2)); sjekkSlanger(oppsett('estersyntese', 2)); sjekkSlanger(oppsett('estersyntese', 3)); });
  it('har ingen slanger når den ligger løst på benken', () => { const l = lagLab(); l.ta('liebigkjoler', 'kj', 0, 0); const b = lagBenk(l.w); b.gaa(0, true); expect(slanger(b)).toHaveLength(0); });
  it('fylles nedenfra når vannet skrus på, og så renner det i vasken', () => {
    const l = destiller(), b = lagBenk(l.w); l.gjor({ a: 'sett', id: 'kj', felt: 'vann', verdi: false }); b.gaa(0, true); const S = slanger(b), inn = S.find((s) => s.slag === 'vanninn')!, ut = S.find((s) => s.slag === 'vannut')!, straale = () => b.scene.children.some((o) => o.visible && o.type === 'Mesh' && !o.name);
    expect(inn.vann!.uVann.value[0]).toBeGreaterThan(5); expect(ut.vann!.uVann.value[1]).toBeLessThan(0); expect(straale()).toBe(false);
    l.gjor({ a: 'sett', id: 'kj', felt: 'vann', verdi: true }); b.gaa(1.2); expect(inn.vann!.uVann.value[0]).toBeLessThan(0.01); expect(ut.vann!.uVann.value[1]).toBeLessThan(0); const s0 = inn.vann!.uStrom.value; b.gaa(2.5);
    expect(ut.vann!.uVann.value[1]).toBeGreaterThan(1); expect(inn.vann!.uStrom.value).not.toBe(s0); expect(straale()).toBe(true);
    l.gjor({ a: 'sett', id: 'kj', felt: 'vann', verdi: false }); b.gaa(2.5); expect(straale()).toBe(false);
  });
  it('får klemma som står ledig på et eget stativ, og slipper den når eleven flytter klemma', () => {
    const l = destiller(); l.ta('stativ', 'st2', -0.5, -0.1); l.ta('klemme', 'kl2'); i(l, 'kl2', 'st2'); expect(griperKjoler(l.w, l.w.krev('kl2'))?.id).toBe('kj'); expect(griperKjoler(l.w, l.w.krev('kl'))).toBeFalsy();
    l.gjor({ a: 'flytt', id: 'st2', til: [-0.6, -0.1] }); expect(griperKjoler(l.w, l.w.krev('kl2'))).toBeFalsy(); expect(l.w.krev('st2').pos[0]).toBeCloseTo(-0.6, 2);
  });
  it('har egen klemme i håndboka', () => { for (const [id, steg] of [['destillasjon-rodvin', 2], ['estersyntese', 3]] as const) { const w = oppsett(id, steg); expect([...w.objects.values()].some((o) => o.type.endsWith('klemme') && griperKjoler(w, o)), id).toBe(true); } });
  it('har allonge eller tut som ender nede i forlaget', () => {
    const sjekk = (w: World, kj: string, f: string) => { const p = w.verdenspunkt(kj, kjolertut(w.krev(kj))), o = w.krev(f), t = w.verdenspunkt(f, [0, hoydeAv(o), 0]); expect(p[1]).toBeLessThan(t[1] - 0.004); expect(Math.hypot(p[0] - t[0], p[2] - t[2])).toBeLessThan(rRand(profilAv(o)!)); };
    sjekk(destiller().w, 'kj', 'f'); sjekk(destiller('erlenmeyerkolbe').w, 'kj', 'f'); sjekk(oppsett('destillasjon-rodvin', 2), 'kjoler', 'sylinder1'); sjekk(oppsett('estersyntese', 3), 'kjoler', 'forlag');
  });
  it('har termometerkula rett ved sideutløpet på destillasjonshodet', () => {
    const w = destiller().w, k = w.verdenspunkt('t', anker('termometer', 'kule')), u = w.verdenspunkt('h', anker('destillasjonsbro', 'kjoler')), bunn = u[1] + 0.0202 - 0.007; // nederst i åpningen der sidearmen går ut
    expect(Math.abs(k[1] + 0.007 - bunn)).toBeLessThan(0.004); // toppen av kula står der
  });
});

describe('filtrering', { timeout: 60000 }, () => {
  const filtrer = (stav = true) => {
    const l = lagLab(); l.ta('stativ', 'st', 0, 0); l.ta('stativring', 'ri'); i(l, 'ri', 'st'); l.ta('trakt', 'tr'); i(l, 'tr', 'ri'); l.ta('begerglass', 'f', 0.4, 0.2, undefined, { storrelse: '100' }); i(l, 'f', 'tr', 'under');
    l.ta('begerglass', 'b', -0.4, 0.05, [{ sub: 'H2O', mL: 80 }, { sub: 'SiO2', g: 2 }], { storrelse: '100' }); if (stav) l.ta('glasstav', 'gs', -0.3, 0.2); return l;
  };
  it('har tuppen av trakta inntil veggen i begerglasset', () => {
    const l = filtrer(), b = lagBenk(l.w); b.gaa(0, true); const t = b.ting.get('f')! as Ting; (t.view as unknown as { flate: { y: number } }).flate = { y: 0.01 }; const s = l.w.verdenspunkt('tr', [0, 0, 0]), p = new Vector3(...s); expect(vedVeggen(p, t)).toBe(true);
    const g = l.w.worldPose('f').pos, inni = Math.hypot(s[0] - g[0], s[2] - g[2]) + STILK; expect(inni).toBeLessThan(rRand(profilAv(l.w.krev('f'))!) + 0.001); expect(p.distanceTo(new Vector3(...s))).toBeLessThan(0.004);
  });
  it('heller langs staven når den er framme, og legger den tilbake', () => {
    const l = filtrer(), w = l.w, for0 = w.worldPose('gs').pos, act = w.do({ a: 'filtrer', fra: 'b', trakt: 'tr' }); w.step(2);
    const tipp = w.worldPose('gs').pos, topp = w.verdenspunkt('gs', [0, 0.2, 0]), munn = w.verdenspunkt('tr', [0, hoydeAv(w.krev('tr')), 0]), kant = act.data.stav as number[]; expect(tipp[1]).toBeLessThan(munn[1] - 0.02); expect(Math.hypot(tipp[0] - munn[0], tipp[2] - munn[2])).toBeLessThan(0.02); expect(topp[1]).toBeGreaterThan(munn[1] + 0.1);
    expect(Math.hypot(kant[0] - tipp[0], kant[1] - tipp[1], kant[2] - tipp[2])).toBeCloseTo(0.003, 4); // væska ligger utenpå staven
    const p = profilAv(w.krev('b'))!, tut = new Vector3(...w.verdenspunkt('b', [rRand(p) + (p.spout?.out ?? 0) * 0.01, hoydeAv(w.krev('b')), 0])), A = new Vector3(...tipp), D = new Vector3(...topp).sub(A).normalize(), av = tut.clone().sub(A).addScaledVector(D, -tut.clone().sub(A).dot(D)).length();
    expect(av).toBeLessThan(0.007); // tuten hviler mot staven
    w.step(120); expect(w.worldPose('gs').pos[0]).toBeCloseTo(for0[0], 3); expect(w.erOpptatt('gs')).toBe(false); expect(l.mix('f').volume).toBeGreaterThan(60);
  });
  it('heller rett i trakta uten stav, og går klar av kanten på den', () => {
    const l = filtrer(false), w = l.w, act = w.do({ a: 'filtrer', fra: 'b', trakt: 'tr' }); w.step(1.2); expect(act.data.stav).toBeUndefined(); const o = w.krev('b'), p = profilAv(o)!, m = w.verdenspunkt('tr', [0, hoydeAv(w.krev('tr')), 0]);
    for (let y = 0; y <= 1; y += 0.05) { const q = w.verdenspunkt('b', [rRand(p) + 0.002, y * hoydeAv(o), 0]); if (Math.abs(q[1] - m[1]) < 0.004) expect(Math.abs(q[0] - m[0])).toBeGreaterThan(0.036); }
  });
  it('fukter papiret med sprøyteflaska', () => { const l = filtrer(); l.ta('sproyteflaske', 'v', 0.4, 0); l.gjor({ a: 'hell', fra: 'v', til: 'tr', mL: 1 }); l.w.step(4); expect(l.w.krev('tr').state.fuktet).toBe(true); l.gjor({ a: 'sett', id: 'tr', felt: 'filterpapir', verdi: false }); expect(l.w.krev('tr').state.fuktet).toBeUndefined(); });
});
