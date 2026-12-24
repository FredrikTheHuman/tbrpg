/**
 * Kjøleren i et destillasjonsoppsett eller i et tilbakeløp skal ha sin egen klemme. Når den settes på plass, og det finnes en ledig klemme
 * på et stativ som ikke er i bruk til noe annet, flyttes stativet bak kjøleren og klemma tar rundt midten av den. Heves kolben, følger
 * stativet og klemma med. Her passes det også på at allongen rekker ned i forlaget.
 */
import { allongeTil, anker, erFingerklemme, hvile, klemmeRotY, profilAv, utstyr } from './catalog.ts';
import { add, klem, qY, rot } from './geom.ts';
import { iSidearm } from './kjoling.ts';
import type { Action, LabObject, ObjId, Vec3 } from './types.ts';
import type { World } from './world.ts';

/** Klemma tar et sted mellom de to slangestussene, helst midt på. m fra dryppspissen. */
const GREP = [0.18, 0.165, 0.195, 0.15, 0.21, 0.135, 0.225, 0.12, 0.24], FOT = { hx: 0.105, hz: 0.0675, stang: 0.045 };

/** Regn med alt der det skal stå, ikke der det er på vei fra. */
function iRo<T>(w: World, f: () => T): T {
  const L = [...w.objects.keys()].map((id) => w.rt(id)).filter((r) => r.anim || r.holdt).map((r) => ({ r, anim: r.anim, holdt: r.holdt })); for (const x of L) x.r.anim = x.r.holdt = undefined;
  try { return f(); } finally { for (const x of L) { x.r.anim = x.anim; x.r.holdt = x.holdt; } }
}
const brukes = (o: LabObject): boolean => o.type === 'liebigkjoler' && (iSidearm(o) || o.parent?.slot === 'munn');

/** Holder den tomme klemma rundt kjøleren nå? Kjeften skal være på aksen, og armen på tvers av den. */
export function griperKjoler(w: World, kl: LabObject): LabObject | undefined {
  if (!erFingerklemme(kl) || kl.parent?.slot !== 'stang' || w.barn(kl.id, 'kjeft').length) return;
  const g = w.verdenspunkt(kl.id, anker(utstyr(kl.type).modell!, 'kjeft'));
  for (const o of w.objects.values()) if (brukes(o)) { const p = w.worldPose(o.id), s = [0, 1, 2].reduce((a, i) => a + (g[i] - p.pos[i]) * p.opp[i], 0); if (s > 0.1 && s < 0.26 && Math.hypot(...[0, 1, 2].map((i) => g[i] - p.pos[i] - p.opp[i] * s)) < 0.006) return o; }
}

const radius = (o: LabObject): number => { const p = profilAv(o); return p ? Math.max(...p.outer.map((q) => q[0])) * 0.01 : utstyr(o.type).radius; };
/** Fotavtrykkene på benken som stativet må ha plass mellom, og det stanga må gå klar av i høyden. */
function iVeien(w: World, stativ: ObjId): { p: [number, number][]; r: number; lav: boolean }[] {
  const ut: { p: [number, number][]; r: number; lav: boolean }[] = [];
  for (const o of w.objects.values()) {
    if (o.id === stativ || o.type === 'ark' || o.parent?.id === stativ || (o.parent && !['under', 'topp', 'munn', 'kjeft', 'holder'].includes(o.parent.slot))) continue; if (o.type === 'liebigkjoler' && o.parent) continue;
    const P = w.worldPose(o.id), h = hvile(o), st = o.type === 'stativ', l = st ? FOT.hx - FOT.hz : o.parent ? 0 : h.halvlengde, r = st ? FOT.hz : l ? h.halvbredde : radius(o), c: Vec3 = o.parent || !l || st ? P.pos : [o.pos[0], 0, o.pos[2]];
    ut.push({ p: [-1, 0, 1].map((k) => { const d = rot(st || o.parent ? P.quat : qY(o.rotY), [k * l, 0, 0]); return [c[0] + d[0], c[2] + d[2]]; }), r, lav: P.pos[1] < 0.02 });
  }
  return ut;
}
interface Plass { pos: Vec3; rotY: number; hoyde: number; klemme: number; vinkel: number }
/** Der stativet og klemma skal stå for å holde kjøleren. */
function finnPlass(w: World, kjoler: LabObject, kl: LabObject, st: LabObject): Plass | null {
  const P = w.worldPose(kjoler.id), a = P.opp, k = anker(utstyr(kl.type).modell!, 'kjeft'), flat = Math.hypot(a[0], a[2]), andre = iVeien(w, st.id); let best: Plass | null = null, pris = Infinity;
  const armer: [number, number][] = flat > 0.1 ? [[-a[2] / flat, a[0] / flat], [a[2] / flat, -a[0] / flat]] : [0, 30, -30, 60, -60, 90, -90, 135, -135].map((g): [number, number] => [Math.sin((g * Math.PI) / 180), Math.cos((g * Math.PI) / 180)]);
  for (const h of armer) for (const s of GREP) {
    const G = add(P.pos, [a[0] * s, a[1] * s, a[2] * s]), sx = G[0] - h[0] * k[2], sz = G[2] - h[1] * k[2], arm = Math.atan2(h[0], h[1]), hoyde = G[1] - k[1]; if (hoyde < 0.05 || hoyde > 0.54) continue;
    for (const g of [0, 90, -90, 180]) {
      const v = (g * Math.PI) / 180, c = Math.cos(v), si = Math.sin(v), x = sx + FOT.stang * si, z = sz + FOT.stang * c, ex = Math.abs(c) * FOT.hx + Math.abs(si) * FOT.hz, ez = Math.abs(si) * FOT.hx + Math.abs(c) * FOT.hz;
      let q = 1.5 * Math.abs(s - GREP[0]) + (g ? 0.06 : 0) + (h[1] < -0.2 ? 0.5 : 0) + 0.04 * Math.hypot(x - st.pos[0], z - st.pos[2]) + 40 * (Math.max(0, x + ex - 0.95) + Math.max(0, -0.95 - x + ex) + Math.max(0, z + ez - 0.34) + Math.max(0, -0.34 - z + ez));
      for (const o of andre) for (const [px, pz] of o.p) {
        const dx = px - x, dz = pz - z, d = Math.hypot(Math.max(0, Math.abs(dx * c - dz * si) - FOT.hx), Math.max(0, Math.abs(dx * si + dz * c) - FOT.hz)) - o.r; if (o.lav && d < 0.004) q += 0.4 + 20 * (0.004 - d);
        const e = Math.hypot(px - sx, pz - sz) - o.r; if (e < 0.012) q += 1 + 20 * (0.012 - e); // stanga går ikke gjennom noe
      }
      if (q < pris) { const ax = a[0] * Math.cos(arm) - a[2] * Math.sin(arm); let vinkel = (-Math.atan2(-ax, a[1]) * 180) / Math.PI; if (vinkel < -60) vinkel += 180; pris = q; best = { pos: [x, 0, z], rotY: v, hoyde, klemme: arm - v, vinkel }; }
    }
  }
  return best;
}
const ledig = (w: World, kl: LabObject, kjoler: ObjId): boolean => {
  const st = kl.parent?.slot === 'stang' ? w.objekt(kl.parent.id) : undefined; if (!erFingerklemme(kl) || !st || st.parent || w.barn(kl.id).length || (kl.state.stotter && kl.state.stotter !== kjoler) || kl.state.slapp === kjoler) return false;
  return w.barn(st.id).length === 1 && !w.erOpptatt(st.id);
};

/** Kalles etter hver handling. */
export function ordneKjolere(w: World, a: Action, straks: boolean): void {
  const kjolere = [...w.objects.values()].filter((o) => o.type === 'liebigkjoler'), holdere = [...w.objects.values()].filter((o) => o.state.stotter !== undefined); if (!kjolere.length && !holdere.length) return;
  // Den som selv tar klemma eller stativet bort, får ha det i fred.
  const id = 'id' in a ? a.id : undefined; if (['flytt', 'løsne', 'plasser', 'fjern'].includes(a.a)) for (const kl of holdere) if (id === kl.id || id === kl.parent?.id || (a.a === 'plasser' && a.i === kl.id)) { kl.state.slapp = kl.state.stotter; delete kl.state.stotter; }
  const foer = new Map([...w.objects.values()].filter((o) => o.type === 'stativ').map((o) => [o.id, w.worldPose(o.id)])), flyttet: ObjId[] = [];
  iRo(w, () => {
    for (const kl of holdere) if (kl.state.stotter && (!kjolere.some((o) => o.id === kl.state.stotter && brukes(o)) || !ledig(w, kl, kl.state.stotter))) delete kl.state.stotter;
    for (const o of kjolere) {
      const b = w.barn(o.id, 'under')[0]; if (!iSidearm(o)) delete o.state.allonge; else if (b) { const L = allongeTil(o, b, w.slotverden); if (L === null) delete o.state.allonge; else o.state.allonge = L; }
      if (!brukes(o)) { for (const kl of w.objects.values()) if (kl.state.slapp === o.id) delete kl.state.slapp; continue; }
      const p = w.worldPose(o.id).pos, alle = [...w.objects.values()], har = alle.find((k) => k.state.stotter === o.id) ?? alle.find((k) => griperKjoler(w, k) === o);
      const kl = har ?? alle.filter((k) => ledig(w, k, o.id)).sort((x, y) => avst(w, x, p) - avst(w, y, p))[0]; if (!kl) continue; if (griperKjoler(w, kl) === o) { if (ledig(w, kl, o.id)) kl.state.stotter = o.id; continue; } if (!ledig(w, kl, o.id)) continue;
      const st = w.krev(kl.parent!.id), m = finnPlass(w, o, kl, st); if (!m) continue;
      st.pos = m.pos; st.rotY = m.rotY; flyttet.push(st.id); kl.state.hoyde = klem(m.hoyde, 0.05, 0.54); kl.state.vinkel = m.vinkel; kl.rotY = m.klemme; const v = ((m.klemme - klemmeRotY(kl.type)) * 180) / Math.PI; kl.state.sving = Math.round((((v + 540) % 360) - 180) * 10) / 10; kl.state.stotter = o.id; delete kl.state.slapp;
    }
  });
  if (!straks) for (const st of flyttet) w.rt(st).anim = { fra: foer.get(st)!, t: 0, T: 0.7, bue: 0.2 };
}
const avst = (w: World, kl: LabObject, p: Vec3): number => { const q = w.worldPose(kl.parent!.id).pos; return Math.hypot(q[0] - p[0], q[2] - p[2]); };
