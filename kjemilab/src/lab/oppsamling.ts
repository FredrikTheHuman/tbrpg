/**
 * Et rør fylles helt med væske, snus og settes med åpningen under flata, uten at det kommer luft inn.
 * Er det plass til å legge det under vann, gjøres det slik. Ellers fylles det stående, åpningen lukkes, og lukket tas bort nede i væska.
 */
import type { Mixture } from '../chem/mixture.ts';
import type { Driver } from './actions.ts';
import { hoydeAv, profilAv, rRand, utstyr } from './catalog.ts';
import { proppTil } from './catalog-fag.ts';
import { add, klem, qMul, qZ, rot, sub, type Quat } from './geom.ts';
import { bruk, hent, vei, type Redskap } from './grep.ts';
import type { Activity, LabObject, Pose, Vec3 } from './types.ts';
import { pose, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
const jevn = (x: number): number => { const y = klem(x, 0, 1); return y * y * (3 - 2 * y); };
const mellom = (a: Vec3, b: Vec3, s: number): Vec3 => a.map((v, i) => v + (b[i] - v) * s) as Vec3;

export function snuNed(w: World, o: Beholder, kar: Beholder, act: Activity, plass: number, e: LabObject | undefined, fullt: () => void, nede: () => void): Driver {
  const L = hoydeAv(o), po = profilAv(o)!, pk = profilAv(kar)!, r = Math.max(...po.outer.map((q) => q[0])) * 0.01, start = w.worldPose(o.id), K = w.worldPose(kar.id), Rk = Math.max(...pk.outer.map((q) => q[0])) * 0.01;
  const rb = Math.min(...pk.inner.filter((q) => q[1] > pk.inner[0][1] + 0.5).map((q) => q[0])) * 0.01, bunn = K.pos[1] + pk.inner[0][1] * 0.01, flate = () => K.pos[1] + w.niva(kar), kant = K.pos[1] + hoydeAv(kar);
  const V0 = o.mix.volume; let nr = 0; while (w.barn(kar.id, 'oppsamling').some((b) => b.state._nr === nr)) nr++;
  /** Der røret skal stå til slutt. Elektroden i kroken kan være på vei dit ennå, så dette regnes ut når det trengs. */
  const mal = (): Pose => {
    const s = utstyr(kar.type).slots.find((q) => q.id === 'oppsamling')!, b: LabObject = { ...o, state: { ...o.state, _nr: nr, ...(e ? { over: e.id } : {}) } }, l = typeof s.pos === 'function' ? s.pos(kar, b, w.slotverden) : s.pos;
    return pose(add(K.pos, rot(K.quat, l)), qMul(K.quat, qZ(Math.PI)));
  };
  const fyll = (u: number) => { const dv = plass * klem(u, 0, 1) - (o.mix.volume - V0); if (dv > 1e-6 && dv < kar.mix.volume) { o.mix.merge(kar.mix.takeVolume(dv)); w.endret(o.id); w.endret(kar.id); } };
  /** Stilling med åpningen i `m` og røret vippet vinkelen v. */
  const medMunn = (m: Vec3, v: number): Pose => { const q: Quat = qMul(K.quat, qZ(-v)); return pose(sub(m, rot(q, [0, L, 0])), q); }, omMidten = (c: Vec3, v: number): Pose => { const q: Quat = qMul(K.quat, qZ(-v)); return pose(sub(c, rot(q, [0, L / 2, 0])), q); };
  const sett = (p: Pose) => { w.rt(o.id).holdt = p; w.rt(o.id).aktivTil = w.t + 2; };
  let ferdig = false; const slutt = () => { if (ferdig) nede(); };

  if (!e && L < 2 * rb - 0.012 && flate() - bunn > 2 * r + 0.004) { // ned i karet på siden, og så reist opp med åpningen under vann
    const LIG = 1.42, y = bunn + r + 0.002, m0: Vec3 = [K.pos[0] + (L / 2) * Math.sin(LIG), 0, K.pos[2] + Rk * 0.3], over = medMunn([m0[0], kant + 0.05, m0[2]], 0.9), ligger = medMunn([m0[0], y + L * Math.cos(LIG), m0[2]], LIG), inn = vei(start, [[1, over], [1, ligger]]), FYLL = 1.6, SNU = 1.7, HJEM = 0.7;
    act.data = { fase: 'inn', kar: kar.id };
    return { varighet: 2 + FYLL + SNU + HJEM, holder: [o.id], steg: (dt, x) => {
      const t = x.t; x.data.fase = t < 2 ? 'inn' : t < 2 + FYLL ? 'fyll' : 'snu';
      if (t < 2) { sett(inn(t)); return false; }
      if (t < 2 + FYLL) { const u = (t - 2) / FYLL; sett(ligger); fyll(u); if (Math.floor(t * 5) !== Math.floor((t - dt) * 5)) w.lyd('plask', o.id, 0.12); return false; }
      if (o.mix.volume - V0 < plass - 1e-4) fyll(1); if (o.mix.state.mem._luft !== 1) fullt();
      const M = mal(), mm = add(M.pos, rot(M.quat, [0, L, 0])), u = jevn((t - 2 - FYLL) / SNU), h = jevn((t - 2 - FYLL - SNU) / HJEM), under: Vec3 = [m0[0] - (L / 2) * u, Math.max(mm[1], bunn + 0.004), m0[2]];
      sett(medMunn(mellom(mellom([m0[0], y + L * Math.cos(LIG), m0[2]], under, u), mm, h), LIG + (Math.PI - LIG) * u));
      return (ferdig = t >= 2 + FYLL + SNU + HJEM);
    }, slutt };
  }

  // Røret holdes foran karet mens det fylles, så lukkes det, snus over karet og senkes rett ned.
  const plate = rRand(po) > 0.0125, lukk: Redskap = plate ? { type: 'glassplate' } : hent(w, 'propp'), foran = pose([K.pos[0], K.pos[1] + 0.012, K.pos[2] + Rk + r + 0.03], K.quat), F0 = add(foran.pos, [0, L / 2, 0]);
  const T = { inn: 1, fyll: klem(1.2 + plass / 60, 1.8, 3.4), lukk: 0.8, over: 0.8, snu: 1.3, senk: 1, ta: 0.9, ned: 1 }, navn = Object.keys(T) as (keyof typeof T)[], alt = navn.reduce((a, k) => a + T[k], 0), H = kant + 0.03 + L / 2, inn = vei(start, [[T.inn, foran]]);
  if (lukk.id) w.krev(lukk.id).storrelse = proppTil(2 * rRand(po)); // de henger i samme skuff, så man tar den som passer
  let sist: Pose | undefined;
  act.data = { fase: 'inn', kar: kar.id, helle: null };
  return { varighet: alt, holder: lukk.id ? [o.id, lukk.id] : [o.id], steg: (_dt, x) => {
    let t = x.t, k = 0; while (k < navn.length - 1 && t >= T[navn[k]]) t -= T[navn[k++]];
    const f = navn[k], u = klem(t / T[f], 0, 1), s = jevn(u), d = x.data; d.fase = f;
    // Glasset det helles fra, kommer inn mens røret føres på plass, og går ut igjen når det er fullt.
    d.helle = k < 2 ? { u: f === 'inn' ? klem((t - 0.3) / 0.7, 0, 1) : 1, mLs: f === 'fyll' && u > 0.08 && u < 0.9 ? plass / (0.82 * T.fyll) : 0, mL: plass * (f === 'fyll' ? 1 - klem((u - 0.08) / 0.82, 0, 1) : 1) } : null;
    if (f === 'fyll') fyll((u - 0.08) / 0.82); if (k >= 2 && o.mix.state.mem._luft !== 1) { fyll(1); fullt(); o.state.tett = true; }
    const M = mal(), mm = add(M.pos, rot(M.quat, [0, L, 0])), tupp = e ? w.worldPose(e.id).pos[1] : 0, y0 = Math.min(flate() - 0.012, kant - 0.02);
    // Rekker elektroden nesten opp til flata, senkes røret ved siden av den. Da kommer lukket ut under vann, og så føres røret inn over tuppen.
    const ved = !!tupp && tupp + 0.007 > y0, mot: Vec3 = [K.pos[0] - mm[0], 0, K.pos[2] - mm[2]], d0 = Math.hypot(...mot) || 1, av = ved ? (r + 0.006) / d0 : 0, stopp: Vec3 = [mm[0] + mot[0] * av, Math.max(mm[1], y0, ved || !tupp ? 0 : tupp + 0.007), mm[2] + mot[2] * av];
    const ned = (q: number): Vec3 => { if (!ved) return mellom(stopp, mm, jevn(q)); const topp: Vec3 = [mm[0], tupp + 0.002, mm[2]]; return q < 0.45 ? mellom(stopp, topp, jevn(q / 0.45)) : mellom(topp, mm, jevn((q - 0.45) / 0.55)); };
    if (f === 'inn') sett(inn(t)); else if (f === 'fyll' || f === 'lukk') sett(foran);
    else if (f === 'over') sett(omMidten(mellom(F0, [stopp[0], H, stopp[2]], s), 0)); else if (f === 'snu') sett(omMidten([stopp[0], H, stopp[2]], Math.PI * s));
    else if (f === 'senk') sett(medMunn(mellom([stopp[0], H - L / 2, stopp[2]], stopp, s), Math.PI)); else if (f === 'ta') sett(medMunn(stopp, Math.PI)); else sett(medMunn(ned(u), Math.PI));
    if (k >= 2 && k < 7) { // lukket sitter i åpningen helt til den er under flata, og tas ut til siden og opp
      const P = w.worldPose(o.id), i = add(P.pos, rot(P.quat, [0, L + (plate ? 0.0012 : -0.006), 0])), ut = f === 'ta' ? u : 0, side = Math.min(rb * 0.75, r + 0.022), q = f === 'ta' ? qMul(P.quat, qZ(0.9 * jevn(ut * 2))) : P.quat;
      const p: Vec3 = ut === 0 ? i : [i[0], i[1] - (plate ? 0.002 : 0.012) * jevn(ut * 4) + (kant + 0.05 - i[1]) * jevn((ut - 0.35) / 0.55), i[2] + side * jevn(ut / 0.45)];
      sist = pose(p, q); bruk(w, x, lukk, sist, f === 'lukk' ? u / 0.8 : f === 'ta' ? 1 - klem((u - 0.85) / 0.15, 0, 0.3) : 1, lukk.id ? {} : { storrelse: plate ? undefined : proppTil(2 * rRand(po)) });
    } else { delete d.redskap; if (lukk.id && sist) bruk(w, x, lukk, sist, 0.7 * (1 - u)); } // proppen legges tilbake på benken
    return (ferdig = x.t >= alt);
  }, slutt };
}
