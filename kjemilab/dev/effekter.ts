/**
 * Testside for effektene. ?e=bunsen&farge=Sr&luft=1&gass=1  ?kam=x,y,z  ?mot=x,y,z  ?fov  ?rom=0.3 (lysstyrke)  ?t=2 (sek. før bildet)  ?kv  ?live=1
 * window.__steg(dt) stegger og tegner ett bilde (video).
 */
import { type Ctx, dreid, lagScene, q, T, tall } from './effekter-scene.ts';
import * as F from '../src/render/effects/index.ts';
import * as P from '../src/lab/profiles.ts';

type Oppdater = (dt: number, t: number) => void;
const farge = q.get('farge') ?? undefined, hva = q.get('hva') ?? '';
const CU: [number, number, number] = [0.62, 0.07, 0.02];
const met = (c: number, r: number) => new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: r });
const brenner = async (c: Ctx, x: number, z = 0) => { const b = await c.utstyr('bunsenbrenner', x, z, { luft: tall('luft', 1), paa: true }), f = new F.Bunsenflamme(); f.object.position.set(...b.anker.flamme); b.g.add(f.object); return { b, f, y: b.anker.flamme[1] }; };

const oppsett: Record<string, { rom?: number; lag: (c: Ctx) => Oppdater | Promise<Oppdater> }> = {
  bunsen: { rom: 0.35, lag: async (c) => {
    const { f, y } = await brenner(c, 0), v = new F.Varmeflimmer(0.1, 0.26); v.object.position.y = y + 0.05; c.scene.add(v.object);
    if (farge) { const tr = new T.Mesh(new T.CylinderGeometry(0.0003, 0.0003, 0.09, 8), met(0x999999, 0.3)); tr.rotation.z = Math.PI / 2 - 0.15; tr.position.set(0.049, y + 0.0367, 0); c.scene.add(tr); }
    c.se([0, 0.22, 0.66], [0, 0.175, 0]);
    return (dt) => { f.update(dt, { luft: tall('luft', 1), gass: tall('gass', 1), saltfarge: farge, salt: farge ? 1 : 0 }); v.update(dt, { styrke: 1 }); };
  } },
  bunsenrekke: { rom: 0.35, lag: async (c) => {
    const l: { f: F.Bunsenflamme; luft: number }[] = []; for (const [i, luft] of [0, 0.3, 0.5, 1].entries()) l.push({ f: (await brenner(c, (i - 1.5) * 0.12)).f, luft });
    c.se([0, 0.22, 0.98], [0, 0.17, 0]); return (dt) => { for (const e of l) e.f.update(dt, { luft: e.luft }); };
  } },
  flammetest: { rom: 0.12, lag: async (c) => {
    const l: { f: F.Bunsenflamme; s: string }[] = []; for (const [i, s] of ['Li', 'Na', 'K', 'Ca', 'Sr', 'Ba', 'Cu'].entries()) l.push({ f: (await brenner(c, (i - 3) * 0.095)).f, s });
    c.se([0, 0.22, 1.02], [0, 0.17, 0]); return (dt) => { for (const e of l) e.f.update(dt, { luft: 1, saltfarge: e.s, salt: 1, saltX: 0.003, saltY: 0.02 }); };
  } },
  under: { rom: 0.35, lag: async (c) => {
    const { f, y } = await brenner(c, 0); await c.utstyr('trefot', 0); const tak = 0.2115; const b = c.kar(P.beaker(250), 0, [{ h: 5.5, sigma: CU }]); b.g.position.y = 0.2122;
    const bo = new F.Bobler(new F.Profil(P.beaker(250).inner)); b.g.add(bo.object); const d = new F.Roeyk('damp', 1, { radius: 0.026 }); d.object.position.y = 0.055; b.g.add(d.object); d.fyll();
    c.se([0.1, 0.27, 0.8], [0, 0.18, 0]);
    return (dt) => { f.update(dt, { luft: 1, tak: tak - y }); bo.update(dt, { kilde: 'koking', rate: 7, mm: 3.4, overflate: b.v.flate.y, sigma: CU }); d.update(dt); };
  } },
  lys: { rom: 0.3, lag: (c) => {
    const vx = new T.MeshPhysicalMaterial({ color: 0xf1ead8, roughness: 0.45, sheen: 0.3, clearcoat: 0.15 });
    const st = dreid([[0, 0], [0.0108, 0], [0.011, 0.002], [0.011, 0.118], [0.0104, 0.121], [0.0085, 0.1212], [0.004, 0.119], [0, 0.1186]], vx); st.position.x = -0.07; c.scene.add(st);
    const al = new T.MeshStandardMaterial({ color: 0xc8c9cb, metalness: 1, roughness: 0.35, side: T.DoubleSide }), te = new T.Group(); te.add(dreid([[0, 0.0004], [0.0185, 0.0004], [0.019, 0.015], [0.0196, 0.0155]], al), dreid([[0, 0.0125], [0.0187, 0.0125]], vx)); c.scene.add(te);
    const sp = c.kar({ inner: [[0, 0.2], [2.4, 0.2], [2.7, 0.6], [2.8, 1.4], [2.6, 2.4], [1.9, 3.4], [1.0, 4.2], [0.7, 4.6], [0.7, 5]], outer: [[0, 0], [2.6, 0], [2.9, 0.5], [3, 1.4], [2.8, 2.5], [2.05, 3.55], [1.15, 4.3], [0.88, 4.7], [0.85, 5]], height: 5, capacity: 60, material: 'glass' }, 0.075, [{ h: 2.2 }]);
    const hatt = dreid([[0.006, 0.049], [0.0092, 0.049], [0.0092, 0.058], [0.0055, 0.062], [0.003, 0.062]], met(0xb0905a, 0.35)); sp.g.add(hatt);
    const veke = (x: number, y: number, h: number) => { const m = new T.Mesh(new T.CapsuleGeometry(0.0007, h, 4, 8), new T.MeshStandardMaterial({ color: 0x15110e, roughness: 1 })); m.position.set(x, y + h / 2, 0); c.scene.add(m); };
    veke(-0.07, 0.118, 0.009); veke(0, 0.0125, 0.006); const v2 = new T.Mesh(new T.CylinderGeometry(0.0028, 0.0028, 0.006, 16), new T.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 1 })); v2.position.set(0.075, 0.065, 0); c.scene.add(v2);
    const a = [new F.Lysflamme('stearinlys', 1), new F.Lysflamme('telys', 2), new F.Lysflamme('sprit', 3)];
    a[0].object.position.set(-0.07, 0.121, 0); a[1].object.position.set(0, 0.015, 0); a[2].object.position.set(0.075, 0.0665, 0); c.scene.add(...a.map((x) => x.object));
    c.se([0, 0.12, 0.6], [0, 0.085, 0]); return (dt) => { for (const x of a) x.update(dt); };
  } },
  stor: { rom: 0.3, lag: (c) => {
    c.kar(P.dish('inndampingsskål'), 0, [{ h: 1.6 }]);
    const f = new F.Turbulentflamme({ hoyde: tall('h', 0.17), radius: 0.028, sot: tall('sot', farge ? 0.35 : 0.8), farge }); f.object.position.y = 0.022; c.scene.add(f.object);
    c.se([0, 0.17, 0.66], [0, 0.115, 0]); return (dt) => f.update(dt);
  } },
  gass: { rom: 0.9, lag: (c) => {
    const l: [P.GlassProfile, F.Rgb, number][] = [[P.erlenmeyer(250), [0.03, 0.16, 0.55], 1.6], [P.beaker(250), [0.05, 0.4, 1.1], 5.5], [P.volumetricFlask(250), [0.06, 0.012, 0.13], 2.5], [P.roundFlask(250), [0.11, 0.3, 0.05], 8.8]];
    const e = l.map(([pr, sigma, rel], i) => { const k = c.kar(pr, (i - 1.5) * 0.125), x = new F.Gassrom(new F.Profil(pr.inner), i + 1); k.g.add(x.object); return { x, sigma, rel }; });
    c.se([0, 0.14, 0.78], [0, 0.075, 0]); return (dt) => { for (const a of e) a.x.update(dt, { sigma: a.sigma, relTetthet: a.rel, fyll: tall('fyll', 0.75), uro: tall('uro', 0.3) }); };
  } },
  damp: { rom: 0.5, lag: (c) => {
    const k = c.kar(P.beaker(250), 0, [{ h: 5.5 }], { T: 85 }), x = new F.Roeyk('damp', 2, { radius: 0.026 }), gr = new F.Gassrom(new F.Profil(P.beaker(250).inner)); k.g.add(x.object, gr.object); x.object.position.y = 0.06; x.fyll();
    c.se([0, 0.15, 0.62], [0, 0.11, 0]); return (dt) => { x.update(dt); gr.update(dt, { bunn: k.v.flate.y, taake: 0.035, relTetthet: 0.9, uro: 0.8 }); };
  } },
  roeyk: { rom: 0.4, lag: (c) => {
    const l = (['nh4cl', 'mgo', 'stearin', 'sot'] as const).map((k, i) => { const x = new F.Roeyk(k, i); x.object.position.set((i - 1.5) * 0.14, 0.02, 0); x.fyll(); c.scene.add(x.object); return x; });
    c.se([0, 0.2, 0.95], [0, 0.17, 0]); return (dt) => { for (const x of l) x.update(dt); };
  } },
  tunggass: { rom: 0.6, lag: (c) => {
    const pr = P.beaker(250), br = hva === 'brom', k = c.kar(pr, 0, br ? [{ h: 0.6, sigma: [2, 9, 14] }] : [{ h: 4 }]), tg = new F.Tunggass(pr.outer), gr = new F.Gassrom(new F.Profil(pr.inner)); k.g.add(tg.object, gr.object);
    c.se([0.05, 0.19, 0.62], [0, 0.045, 0]);
    return (dt) => { if (br) { tg.update(dt, { rate: 1, sigma: [0.08, 0.7, 2.0] }); gr.update(dt, { bunn: 0.006, sigma: [0.08, 0.7, 2.0], relTetthet: 5.5, fyll: 1 }); } else { tg.update(dt, { rate: 1, taake: 1.1 }); gr.update(dt, { bunn: 0.04, taake: 0.9, relTetthet: 1.5, uro: 0.6 }); } };
  } },
  bobler: { rom: 0.9, lag: (c) => {
    const pr = [P.beaker(250), P.testTube(), P.beaker(250), P.beaker(250)], y = [5.2, 7, 5.2, 5.2], sg: F.Rgb[] = [CU, [0.004, 0.001, 0], [0.004, 0.001, 0], [0.004, 0.001, 0]];
    const l = pr.map((p, i) => { const k = c.kar(p, [-0.15, -0.055, 0.04, 0.15][i], [{ h: y[i], sigma: sg[i] as [number, number, number] }]), b = new F.Bobler(new F.Profil(p.inner), { fro: i + 3, maks: 900 }); k.g.add(b.object);
      if (i === 0) { const e = new T.Mesh(new T.CylinderGeometry(0.003, 0.003, 0.09, 24), new T.MeshStandardMaterial({ color: 0x2b2b2d, roughness: 0.6, metalness: 0.2 })); e.position.set(0, 0.057, 0); k.g.add(e); } return b; });
    c.se([0, 0.12, 0.68], [0, 0.04, 0]);
    return (dt) => {
      l[0].update(dt, { kilde: 'elektrode', rate: 0.03, mm: 0.7, overflate: 0.052, kildeR: 0.0032, y0: 0.013, y1: 0.05, sigma: CU }); l[1].update(dt, { kilde: 'faststoff', rate: 0.35, mm: 1.5, overflate: 0.07, kildeR: 0.004 });
      l[2].update(dt, { kilde: 'faststoff', rate: 4, mm: 1.8, overflate: 0.052, kildeR: 0.02 }); l[3].update(dt, { kilde: 'koking', rate: 9, mm: 3.6, overflate: 0.052 });
    };
  } },
  helling: { rom: 0.9, lag: (c) => {
    const pr = P.beaker(250), til = c.kar(pr, 0, [{ h: 3.4, sigma: CU }]), p2 = P.beaker(100), fra = c.kar(p2, 0.115, [{ h: 1.2, sigma: CU }]); fra.g.rotation.z = 1.32; fra.g.position.y = 0.152;
    const st = new F.Straale(), ri = new F.Ringer(), dr = new F.Draaper(), bo = new F.Bobler(new F.Profil(pr.inner), { maks: 300 }); c.scene.add(st.object, dr.object); til.g.add(ri.object, bo.object);
    c.se([0.03, 0.14, 0.6], [0.03, 0.085, 0]); let n = 0;
    return (dt, t) => {
      const y = til.v.flate.y; st.update(dt, { rate: tall('rate', 14), fraX: 0.052, fraY: 0.146, fraZ: 0, tilX: 0.004, tilY: y, tilZ: 0, sigma: CU });
      if (st.treffer && (n += dt) > 0.07) { n = 0; ri.treff(0.004 + 0.002 * Math.sin(t * 50), 0.002 * Math.cos(t * 37), 1.3); dr.sprut(0.004, y, 0, 2, 0.5); til.v.dytt(0.1, 0); }
      ri.update(dt, { radius: 0.031, y, uro: st.treffer ? 0.2 : 0 }); dr.update(dt, { maalY: y, sigma: CU }); bo.update(dt, { kilde: 'bulk', rate: st.treffer ? 0.8 : 0, mm: 1.6, overflate: y, sigma: CU });
    };
  } },
  draaper: { rom: 0.9, lag: (c) => {
    const pr = P.erlenmeyer(250), k = c.kar(pr, 0, [{ h: 3.2 }]), b = c.kar(P.burette(), 0, [{ h: 40 }]); b.g.position.y = 0.158;
    const dr = new F.Draaper(), ri = new F.Ringer(), v = new F.Virvel(new F.Profil(pr.inner)); c.scene.add(dr.object); k.g.add(ri.object, v.object);
    dr.vedTreff = (x, y, z, m) => { if (m < 0.02) return; ri.treff(x, z, 1.6); dr.sprut(x, y, z, 2, 0.35); v.tilsett(x, z, 1); };
    c.se([0, 0.13, 0.5], [0, 0.095, 0]);
    return (dt) => { const y = k.v.flate.y; dr.update(dt, { takt: tall('takt', 1.6), x: 0, y: 0.158, z: 0, maalY: y }); ri.update(dt, { radius: k.v.flate.r, y }); v.update(dt, { overflate: y, sigma: [0.15, 2.6, 0.5], tau: 1.6 }); };
  } },
  pulver: { rom: 0.9, lag: (c) => {
    c.kar(P.beaker(250), 0, [{ h: 4 }]).v.innhold = true; const pu = new F.Pulver(); c.scene.add(pu.object);
    const sk = new T.Mesh(new T.BoxGeometry(0.09, 0.0012, 0.009), met(0xc8cacc, 0.25)); sk.position.set(0.052, 0.125, 0); sk.rotation.z = 0.25; c.scene.add(sk);
    c.se([0, 0.12, 0.5], [0, 0.065, 0]); return (dt) => pu.update(dt, { rate: 0.35, farge: farge ?? '#1b6fd0', x: 0.008, y: 0.116, bunnY: 0.004, vaeskeY: 0.04, loeses: 0.6 });
  } },
  soel: { rom: 0.9, lag: (c) => {
    const l = ([[3, [0.004, 0.0012, 0.0006]], [8, [1.86, 0.21, 0.06]], [2, [0.4, 6, 1.2]]] as [number, F.Rgb][]).map(([mL, sigma], i) => { const s = new F.Soel(i + 1); s.object.position.x = (i - 1) * 0.1; c.scene.add(s.object); s.update(0, { mL, sigma }); return s; });
    c.se([0, 0.2, 0.42], [0, 0, 0]); return (dt) => { for (const s of l) s.update(dt); };
  } },
  felling: { rom: 0.9, lag: (c) => {
    const pr = P.beaker(250), k = c.kar(pr, 0, [{ h: 5.4 }]), v = new F.Virvel(new F.Profil(pr.inner)), dr = new F.Draaper(), ri = new F.Ringer(); k.g.add(v.object, dr.object, ri.object);
    const pt = new T.Mesh(new T.CylinderGeometry(0.0032, 0.0012, 0.06, 24), new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05 })); pt.position.set(0.004, 0.125, 0); c.scene.add(pt);
    dr.vedTreff = (x, _y, z, m) => { v.tilsett(x, z, m / 0.05); ri.treff(x, z, 1.4); };
    c.se([0, 0.12, 0.42], [0, 0.055, 0]);
    const o: Partial<F.VirvelParams> = ({ KMnO4: { felling: 0, sigma: [1.6, 6.5, 1.1] }, PbI2: { felling: 8, farge: [0.93, 0.62, 0.02] }, FeOH3: { felling: 7, farge: [0.42, 0.1, 0.015] } } as Record<string, Partial<F.VirvelParams>>)[hva] ?? { felling: 9, farge: [0.93, 0.94, 0.96] };
    return (dt) => { const y = k.v.flate.y; dr.update(dt, { takt: 2.2, x: 0.004, y: 0.095, z: 0, maalY: y }); v.update(dt, { overflate: y, tau: 4, ...o }); ri.update(dt, { radius: 0.031, y }); };
  } },
  gullregn: { rom: 0.8, lag: (c) => {
    const s: [number, number, number] = [0.01, 0.03, 0.12], a = P.erlenmeyer(250), b = P.testTube(), ka = c.kar(a, 0, [{ h: 6.5, sigma: s }]), kb = c.kar(b, 0.075, [{ h: 11, sigma: s }]);
    const k = new F.Krystallsnoe(new F.Profil(a.inner)), k2 = new F.Krystallsnoe(new F.Profil(b.inner), 1200); ka.g.add(k.object); kb.g.add(k2.object);
    c.se([0.02, 0.12, 0.42], [0.02, 0.055, 0]); return (dt) => { k.update(dt, { overflate: 0.065, mengde: tall('mengde', 1), sigma: s }); k2.update(dt, { overflate: 0.11, mengde: 1, sigma: s }); };
  } },
  solvspeil: { rom: 0.9, lag: (c) => {
    const pr = [P.testTube(), P.testTube(), P.testTube(), P.roundFlask(250)], ag = (gram: number) => [{ sub: 'Ag', farge: [0.95, 0.93, 0.88] as [number, number, number], metallisk: true, hvor: 'belegg' as const, form: 'belegg' as never, gram, volum: gram / 10 }];
    const l = pr.map((p, i) => c.kar(p, i < 3 ? (i - 1) * 0.045 - 0.06 : 0.07, [{ h: i < 3 ? 7.5 : 8 }], { faste2: ag(1e-6) }));
    c.se([0, 0.14, 0.62], [0, 0.07, 0]); return (_dt, t) => l.forEach((k, i) => { k.vis.faste[0].gram = [0.0004, 0.0012, 0.006, 0.03][i] * Math.min(1, t / 3); });
  } },
  luminol: { rom: 0.035, lag: (c) => {
    const pr = P.erlenmeyer(250), k = c.kar(pr, 0, [{ h: 5.5 }]), v = new F.Volumglod(new F.Profil(pr.inner)); k.g.add(v.object);
    c.se([0, 0.14, 0.55], [0, 0.065, 0]); return (dt) => v.update(dt, { overflate: k.v.flate.y, virvling: tall('virvling', 0.7) });
  } },
  smaaflammer: { rom: 0.4, lag: (c) => {
    const l = (['fyrstikk', 'lighter'] as const).map((s, i) => { const f = new F.Lysflamme(s, i + 3), st = new T.Mesh(new T.BoxGeometry(i ? 0.024 : 0.0022, i ? 0.06 : 0.045, i ? 0.012 : 0.0022), new T.MeshStandardMaterial({ color: i ? 0xb02418 : 0xc9a878, roughness: 0.5 })); st.position.set(i * 0.09 - 0.045, i ? 0.03 : 0.0225, 0); f.object.position.set(st.position.x, i ? 0.062 : 0.045, 0); c.scene.add(st, f.object); return f; });
    c.se([0, 0.09, 0.3], [0, 0.05, 0]); return (dt) => { for (const f of l) f.update(dt, { paa: true, styrke: 1 }); };
  } },
  treflis: { rom: 0.35, lag: (c) => {
    const l = ([['brenner', 0.21], ['gløder', 0.21], ['brenner', 1]] as ['brenner' | 'gløder', number][]).map(([tilstand, oksygen], i) => {
      const f = new F.Treflis(), g = new T.Group(); g.position.set((i - 1) * 0.09, 0.12, 0); g.rotation.z = 0.5; const st = new T.Mesh(new T.BoxGeometry(0.004, 0.12, 0.0022), new T.MeshStandardMaterial({ color: 0xc09a66, roughness: 0.8 })); st.position.y = -0.081; g.add(st, f.object); c.scene.add(g); return { f, tilstand, oksygen }; });
    c.se([0, 0.14, 0.5], [0.01, 0.115, 0]); return (dt) => { for (const a of l) a.f.update(dt, { tilstand: a.tilstand, oksygen: a.oksygen }); };
  } },
  alkali: { rom: 0.6, lag: (c) => {
    const pr = P.dish('petriskål'), stor = { ...pr, inner: pr.inner.map(([r, y]) => [r * 1.6, y > 1 ? 4 : y] as const), outer: pr.outer.map(([r, y]) => [r * 1.58, y > 1 ? 4 : y] as const), height: 4, capacity: 500 };
    const l = (['Na', 'K'] as const).map((m, i) => { const k = c.kar(stor, i ? 0.09 : -0.09, [{ h: 2 }]), a = new F.Alkalimetall(m), v = new F.Virvel(new F.Profil(stor.inner)), ri = new F.Ringer(); k.v.innhold = true; k.g.add(a.object, v.object, ri.object); a.spor = (x, z) => { v.tilsett(x, z, 1.1); ri.treff(x, z, 0.7); }; return { a, v, ri, k }; });
    c.se([0, 0.2, 0.5], [0, 0.03, 0]);
    return (dt, t) => { for (const e of l) { e.a.update(dt, { gram: Math.max(0, 0.09 - t * 0.008), overflate: 0.02, radius: 0.068 }); e.v.update(dt, { overflate: 0.02, sigma: [0.12, 2.2, 0.45], tau: 3 }); e.ri.update(dt, { radius: 0.069, y: 0.02 }); } };
  } },
  mg: { rom: 0.5, lag: (c) => {
    const b = new F.Magnesiumbaand(0.1), g = new T.Group(); g.position.set(0, 0.1, 0); g.rotation.z = -0.5; g.add(b.object); c.scene.add(g); void c.utstyr('digeltang', 0.3).catch(() => 0);
    const tang = new T.Mesh(new T.BoxGeometry(0.006, 0.05, 0.004), met(0x9a9da0, 0.3)); tang.position.y = 0.118; g.add(tang); c.kar(P.dish('inndampingsskål'), 0, []);
    c.se([0, 0.2, 0.75], [0, 0.14, 0]); return (dt) => b.update(dt, { tent: true });
  } },
  jernull: { rom: 0.3, lag: (c) => {
    const l = [0.21, 1].map((ox, i) => { const j = new F.Jernull(0.017, 420); j.object.position.set((i - 0.5) * 0.16, 0.075, 0); c.scene.add(j.object); return { j, ox }; });
    c.se([0, 0.12, 0.5], [0, 0.07, 0]); return (dt) => { for (const a of l) a.j.update(dt, { tent: true, oksygen: a.ox }); };
  } },
  termitt: { rom: 0.3, lag: (c) => {
    const k = c.kar(P.dish('digel'), 0, []); k.g.position.y = 0.05; const sand = dreid([[0, 0.05], [0.03, 0.05], [0.05, 0.035], [0.075, 0.03], [0.08, 0]], new T.MeshStandardMaterial({ color: 0xb79f78, roughness: 1 })); c.scene.add(sand);
    const x = new F.Termitt(); x.object.position.y = 0.078; c.scene.add(x.object); x.start(5); c.se([0, 0.2, 0.95], [0, 0.17, 0]); return (dt) => x.update(dt);
  } },
  pop: { rom: 0.4, lag: (c) => {
    const pr = P.testTube(), k = c.kar(pr, 0), f = new F.Flammefront(new F.Profil(pr.inner)), i = new F.Ildkule(); k.g.position.y = 0.02; k.g.add(f.object, i.object); i.object.position.y = 0.166; f.utloes({ varighet: 0.12 }); i.utloes({ radius: 0.022, varighet: 0.16, farge: [0.22, 0.36, 1], sot: 0, styrke: 0.6, stig: 0.15 });
    c.se([0, 0.15, 0.55], [0, 0.115, 0]); return (dt) => { f.update(dt); i.update(dt); };
  } },
  ildkule: { rom: 0.4, lag: (c) => {
    const i = new F.Ildkule(); i.object.position.y = 0.12; c.scene.add(i.object); i.utloes({ radius: 0.09, varighet: 0.7, farge: [0.5, 0.5, 0.6], sot: 1, stig: 0.25 }); c.se([0, 0.16, 0.8], [0, 0.15, 0]); return (dt) => i.update(dt);
  } },
  hvesende: { rom: 0.25, lag: (c) => {
    const pr = { ...P.roundFlask(500) }, k = c.kar(pr, 0), f = new F.Flammefront(new F.Profil(pr.inner)); k.g.add(f.object); f.utloes({ varighet: 1.4, farge: [0.12, 0.3, 1], etterglod: [0.10, 0.12, 0.42], styrke: 2.2 });
    c.se([0, 0.15, 0.6], [0, 0.075, 0]); return (dt) => f.update(dt);
  } },
  skum: { rom: 0.9, lag: (c) => {
    const pr = P.cylinder(250), k = c.kar(pr, 0, [{ h: 5 }]), s = new F.Skum(pr.inner, pr.outer, { maksUte: 700 }), d = new F.Roeyk('damp', 3, { radius: 0.02, hoyde: 0.18 }); k.v.innhold = true; k.g.add(s.object, d.object); d.object.position.y = P.cylinder(250).height / 100 + 0.02;
    c.se([0.05, 0.3, 1.0], [0, 0.16, 0]);
    return (dt, t) => { s.update(dt, { mL: Math.max(0, Math.min(1, (t - 0.3) / 3.2)) ** 1.3 * tall('mL', 880), bunn: 0.05, celle: 0.8, farge: farge ?? [0.94, 0.93, 0.9] }); d.update(dt, { rate: t > 1.5 ? 0.8 : 0 }); };
  } },
  skumlag: { rom: 0.9, lag: (c) => {
    const l = [6, 40, 140].map((mL, i) => { const pr = P.beaker(250), k = c.kar(pr, (i - 1) * 0.105, [{ h: 3.2 }]), s = new F.Skum(pr.inner, pr.outer), b = new F.Bobler(new F.Profil(pr.inner), { maks: 400 }); k.v.innhold = true; k.g.add(s.object, b.object); return { s, mL, b }; });
    c.se([0, 0.16, 0.56], [0, 0.04, 0]); return (dt) => { for (const a of l) { a.s.update(dt, { mL: a.mL, bunn: 0.032, celle: 1.8 }); a.b.update(dt, { kilde: 'faststoff', rate: 3, mm: 1.5, overflate: 0.032, kildeR: 0.018 }); } };
  } },
};

const e = q.get('e') ?? 'bunsen';
document.getElementById('valg')!.innerHTML = Object.keys(oppsett).map((k) => `<a class="${k === e ? 'pa' : ''}" href="?live=1&e=${k}">${k}</a>`).join('');
if (q.has('rent')) document.getElementById('valg')!.remove();
const o = oppsett[e] ?? oppsett.bunsen, ctx = await lagScene({ rom: o.rom }), oppdater = await o.lag(ctx);
let t = 0;
const steg = (dt: number) => { t += dt; ctx.steg(dt); oppdater(dt, t); };
for (let n = Math.round(tall('t', 1.5) * 30), i = 0; i < n; i++) steg(1 / 30);
const w = window as unknown as { __steg: (dt: number) => void; __manuell?: boolean; __klar?: boolean; __pl: unknown; __regn: (dt: number) => void };
w.__pl = ctx.pl; w.__regn = steg; w.__steg = (dt) => { w.__manuell = true; steg(dt); ctx.tegn(dt); };
for (let i = 0; i < tall('runder', 4); i++) ctx.tegn();
w.__klar = true;
if (q.has('live')) { let s = performance.now(); const l = (n: number) => { if (!w.__manuell) { steg(Math.min(0.05, (n - s) / 1000)); ctx.tegn(); } s = n; requestAnimationFrame(l); }; requestAnimationFrame(l); }
