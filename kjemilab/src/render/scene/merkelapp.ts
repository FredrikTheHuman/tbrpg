/**
 * Navnet på det som ligger på et urglass. Glasset er for lavt og for flatt til å skrive på, så navnet står på et brettet kort foran det.
 * Kortet står alltid med teksten fram, og blir stående der glasset stod, mens glasset er borte et øyeblikk.
 */
import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { ObjId } from '../../lab/types.ts';
import type { Ctx } from './felles.ts';
import { hindreFor } from './faste.ts';
import { LAV, utenfor, type Hinder2 } from './legging.ts';
import type { Ting } from './ting.ts';

/** Bredde, høyde og halve dybden av kortet, m. */
export const KORT = { b: 0.04, h: 0.0135, d: 0.0055 } as const;
const LUFT = 0.0025, FONT = `'Schibsted Grotesk Variable', 'Helvetica Neue', Helvetica, Arial, sans-serif`;

/** Der kortet får plass: foran glasset, eller ved siden av når noe står der. R er radien til glasset. */
export function kortplass(x: number, z: number, R: number, hindre: readonly Hinder2[]): [number, number] | null {
  const s = R + LUFT, { b, d } = KORT, valg: [number, number][] = [[x, z + s + d], [x + s + b / 2, z + R * 0.5], [x - s - b / 2, z + R * 0.5]];
  return valg.find(([X, Z]) => [-1, -0.5, 0, 0.5, 1].every((i) => [-1, 1].every((j) => hindre.every((h) => utenfor(h, X + (i * b) / 2, Z + j * d) > 0.001)))) ?? null;
}

function bilde(tekst: string): CanvasTexture {
  const W = 512, H = Math.round((W * Math.hypot(KORT.h, KORT.d)) / KORT.b), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, W, H); g.fillStyle = '#20232b'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ord = tekst.trim().split(/\s+/), delt = ord.map((_, i) => [ord.slice(0, i).join(' '), ord.slice(i).join(' ')].filter(Boolean)); let best = { s: 0, l: [tekst] };
  for (const l of delt) { g.font = `600 100px ${FONT}`; const s = Math.min((W - 44) / Math.max(...l.map((q) => g.measureText(q).width)) * 100, ((H - 26) / l.length) * 0.92, 118); if (s > best.s * 1.12) best = { s, l }; }
  g.font = `600 ${best.s}px ${FONT}`; best.l.forEach((q, i) => g.fillText(q, W / 2, H / 2 + 4 + (i - (best.l.length - 1) / 2) * best.s * 1.02));
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
/** To sider som møtes i en brett øverst. Bare forsiden har tekst. */
function form(): BufferGeometry {
  const { b, h, d } = KORT, w = b / 2, g = new BufferGeometry(), n = Math.hypot(h, d), a = h / n, y = d / n;
  g.setAttribute('position', new Float32BufferAttribute([-w, 0, d, w, 0, d, w, h, 0, -w, h, 0, w, 0, -d, -w, 0, -d, -w, h, 0, w, h, 0], 3));
  g.setAttribute('normal', new Float32BufferAttribute([0, y, a, 0, y, a, 0, y, a, 0, y, a, 0, y, -a, 0, y, -a, 0, y, -a, 0, y, -a], 3));
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 0.01, 0, 0.01, 0.01, 0, 0.01], 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g;
}

export class Merkelapper {
  private liste = new Map<ObjId, { tekst: string; nett: Mesh<BufferGeometry, MeshStandardMaterial>; sted: string }>(); private geo: BufferGeometry | null = null;
  constructor(readonly c: Ctx) {}

  oppdater(paa: boolean) {
    for (const [id, l] of this.liste) { const t = this.c.ting.get(id); if (!paa || !t || t.o.etikett !== l.tekst || t.o.state.knust) this.fjern(id); }
    if (paa) for (const t of this.c.ting.values()) if (t.o.type === 'urglass' && t.o.etikett && t.view && !t.o.state.knust) this.sett(t);
  }
  /** Der kortene står, så slangene kan legges utenom. */
  hindre(): Hinder2[] { return [...this.liste.values()].filter((l) => l.nett.visible).map(({ nett: { position: p } }) => ({ x: p.x, z: p.z, ux: 1, uz: 0, hx: KORT.b / 2, hz: KORT.d, r: 0, topp: LAV + 0.001 })); }
  private sett(t: Ting) {
    const p = t.object.position; let l = this.liste.get(t.id); if (!t.iRo || t.o.parent || p.y > 0.004) { if (l && t.o.parent) { l.nett.visible = false; l.sted = ''; } return; }
    const naer = [...this.c.ting.values()].filter((o) => o !== t && !o.styrt && o.object.position.y < 0.02 && Math.hypot(o.object.position.x - p.x, o.object.position.z - p.z) < 0.35);
    const sted = [t, ...naer].map((o) => `${o.object.position.x.toFixed(3)},${o.object.position.z.toFixed(3)}`).join(); if (l?.sted === sted) return;
    if (!l) { const nett = new Mesh((this.geo ??= form()), new MeshStandardMaterial({ name: 'merkelapp', map: bilde(t.o.etikett!), roughness: 0.92, side: DoubleSide })); nett.name = 'merkelapp'; nett.castShadow = nett.receiveShadow = true; nett.raycast = () => {}; this.c.scene.add(nett); l = { tekst: t.o.etikett!, nett, sted }; this.liste.set(t.id, l); }
    l.sted = sted; const q = kortplass(p.x, p.z, t.radius, naer.flatMap(hindreFor)); l.nett.visible = !!q; if (q) l.nett.position.set(q[0], 0.0002, q[1]);
  }
  private fjern(id: ObjId) { const l = this.liste.get(id)!; l.nett.removeFromParent(); l.nett.material.map!.dispose(); l.nett.material.dispose(); this.liste.delete(id); }
  dispose() { for (const id of [...this.liste.keys()]) this.fjern(id); this.geo?.dispose(); }
}
