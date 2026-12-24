/** Emaljetrykk (målestreker, tall, merke, skrivefelt) og etiketter. Ett kanalbilde per glasstype, delt mellom beholdere. */
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, SRGBColorSpace, UnsignedByteType, Vector4, type Texture } from 'three';
import { heightAt, profileRadius, type GlassProfile } from '../../lab/profiles.ts';

export interface Trykk { tekstur: Texture; /** fi0, fi1, y0, y1 */ omrade: Vector4; /** piksler per cm i fi-retning ved største radius */ pix: number; /** Lineær farge, og hvor mørk kanten og skyggen rundt er. */ farge: Vector4; }

/** Tett, matt hvit emalje på kolber og beger. Den er omtrent like lys som veggen bak, så det er kanten og skyggen som viser den der. */
const HVIT = new Vector4(0.94, 0.94, 0.92, 0.78);
/** Ravbrun graduering på det man måler nøyaktig med. De tynne, tette strekene synes både mot lys vegg, klart vann, melk og mørke løsninger. */
const BRUN = new Vector4(0.36, 0.118, 0.03, 0.3);
export const trykkfarge = (p: GlassProfile): Vector4 => (p.stopcock && p.marks?.length || p.stempel || p.joint && p.marks?.length === 1 || p.marks?.length && p.height / Math.max(...p.outer.map((q) => q[0])) > 7 ? BRUN : HVIT);

const FONT = `'Schibsted Grotesk Variable', 'Helvetica Neue', Helvetica, Arial, sans-serif`;
const cache = new Map<string, Trykk>();
const lagLerret = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tall = (s: string) => s.replace('.', ',');

/** Glass uten trykk. pix er punkter per cm; etiketten regner oppløsningen sin ut fra det. */
export function tomtTrykk(): Trykk {
  let t = cache.get('tom');
  if (!t) { const d = new DataTexture(new Uint8Array([0]), 1, 1, RedFormat); d.needsUpdate = true; t = { tekstur: d, omrade: new Vector4(9, 10, 0, 1), pix: 80, farge: HVIT }; cache.set('tom', t); }
  return t;
}

export function lagTrykk(p: GlassProfile, nokkel: string): Trykk {
  if (!p.marks?.length && !p.merke && !p.felt) return tomtTrykk();
  const f = cache.get(nokkel); if (f) return f;
  const R = (y: number) => profileRadius(p.outer.slice(1), y), H = p.height, byr = !!p.stopcock && (p.marks?.length ?? 0) > 100, sprut = !!p.stempel;
  const smal = H / Math.max(...p.outer.map((q) => q[0])) > 7 && !byr, ring = !!p.joint && p.marks?.length === 1;
  const Rref = byr || smal ? R(H * 0.5) : Math.max(...p.outer.filter((q) => q[1] > 0.6).map((q) => q[0]));
  const fiM = byr || ring || smal ? Math.PI : 1.35, y0 = byr ? 6 : 0.3, y1 = H - (byr ? 1 : 0.5);
  const wcm = 2 * fiM * Rref, hcm = y1 - y0, px = Math.min(110, 2048 / wcm), py = Math.min(110, (byr ? 4096 : 2048) / hcm);
  const W = Math.round(wcm * px), Hp = Math.round(hcm * py), c = lagLerret(W, Hp), g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = g.strokeStyle = '#fff'; g.textBaseline = 'middle';
  const X = (fi: number) => ((fi + fiM) / (2 * fiM)) * W, Y = (y: number) => (1 - (y - y0) / hcm) * Hp, pr = W / (2 * fiM);
  /** Tekst i cm på glassflaten ved vinkel fi og høyde y. */
  const tekst = (s: string, fi: number, y: number, h: number, just: CanvasTextAlign = 'left', vekt = 540) => { // tynnere enn på ekte glass: på noen få piksler gror åpningene i 5 og 6 ellers igjen
    g.save(); g.translate(X(fi), Y(y)); g.scale((pr / R(y)) / 100, py / 100); g.font = `${vekt} ${h * 138}px ${FONT}`; g.textAlign = just; g.fillText(s, 0, h * 5);
    g.textAlign = 'left'; const x0 = just === 'left' ? 0 : g.measureText(s).width * (just === 'center' ? -0.5 : -1), m = g.measureText('5'), b = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, H = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    for (let i = 0; i < s.length; i++) if (s[i] === '5') { // kroken nede til venstre kuttes, så åpningen i 5 synes når tallet er åtte piksler høyt
      const x = x0 + g.measureText(s.slice(0, i)).width - m.actualBoundingBoxLeft - 0.02 * b, y = h * 5 - m.actualBoundingBoxAscent;
      g.clearRect(x, y + 0.55 * H, 0.44 * b, 0.305 * H); g.clearRect(x, y + 0.7 * H, 0.12 * b, 0.32 * H);
    }
    g.restore();
  };
  const strek = (fi0: number, fi1: number, y: number, t: number) => g.fillRect(X(fi0), Y(y) - Math.max(1.1, t * py) / 2, X(fi1) - X(fi0), Math.max(1.1, t * py));
  const yVed = (mL: number) => heightAt(p.inner, sprut || !byr ? mL : p.capacity + volumBunn - mL);
  // Byretten leses ovenfra: 0 øverst. Volumet under 50-streken ligger i konusen.
  const volumBunn = byr ? 1.2 : 0;
  const m = p.marks ?? [];
  if (ring) strek(-Math.PI, Math.PI, yVed(m[0].mL), 0.045);
  else if (byr || smal || sprut) {
    const r = R(H * 0.5), F0 = byr ? -0.62 : -1.05, steg = m.length > 1 ? m[1].mL - m[0].mL : 1;
    for (const k of m) {
      const y = yVed(k.mL); if (y > y1 || y < y0) continue;
      const n = Math.round(k.mL / steg), halv = n % 5 === 0;
      const b = k.long ? (byr ? Math.PI * 0.98 : Math.min(1.5, 1.9 / r)) : halv ? 0.62 : 0.4;
      strek(k.long && byr ? -b : F0, k.long && byr ? b : F0 + b, y, k.long ? 0.036 : 0.028);
      if (k.label) { const h = byr ? 0.21 : Math.min(0.42, 0.16 + r * 0.16); tekst(tall(k.label), byr ? 0.12 : F0 + b + 0.1 / r, y + (byr ? h * 0.75 : 0), h, 'left', 600); }
    }
  } else for (const k of m) {
    const y = yVed(k.mL), r = R(y), l = 0.62 / r, h = Math.min(0.5, 0.24 + H * 0.022);
    strek(0.12, 0.12 + l * 2, y, 0.065);
    if (k.label) tekst(tall(k.label), 0.12 + l * 2 + 0.14 / r, y, h);
  }
  if (p.merke) {
    const fi = byr || ring || smal ? 0 : -0.62, j: CanvasTextAlign = byr || ring || smal ? 'center' : 'left';
    p.merke.tekst.forEach((s, i) => tekst(s, fi, p.merke!.y - i * p.merke!.h * 1.55, i ? p.merke!.h * 0.62 : p.merke!.h, j, i ? 540 : 640));
  }
  if (p.felt && !p.kork) {
    const { y, b, h } = p.felt, r = R(y), fi1 = byr || smal ? b / 2 / r : -0.06, fi0 = fi1 - b / r;
    g.globalAlpha = 0.8; g.beginPath(); g.roundRect(X(fi0), Y(y + h / 2), X(fi1) - X(fi0), h * py, 0.12 * py); g.fill(); g.globalAlpha = 1;
  }
  const inn = g.getImageData(0, 0, W, Hp).data, ut = new Uint8Array(W * Hp);
  for (let i = 0, n = W * Hp; i < n; i++) ut[(Hp - 1 - Math.floor(i / W)) * W + (i % W)] = inn[i * 4 + 3];
  const t = new DataTexture(ut, W, Hp, RedFormat, UnsignedByteType);
  t.unpackAlignment = 1; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true;
  const T: Trykk = { tekstur: t, omrade: new Vector4(-fiM, fiM, y0, y1), pix: Math.max(px, py), farge: trykkfarge(p) };
  cache.set(nokkel, T);
  return T;
}

export interface EtikettBilde { tekstur: CanvasTexture; omrade: Vector4; }

/** Det hvite skrivefeltet: fi0, fi1, y0, y1 (rad og cm). */
export function skrivefelt(p: GlassProfile): Vector4 | null {
  if (!p.felt || p.kork) return null; const { y, b, h } = p.felt, r = profileRadius(p.outer.slice(1), y), smal = p.height / Math.max(...p.outer.map((q) => q[0])) > 7, fi1 = smal ? b / 2 / r : -0.06; return new Vector4(fi1 - b / r, fi1, y - h / 2, y + h / 2);
}

/** Håndskrevet tusj på skrivefeltet, eller trykt papiretikett på reagensflasker. */
export function lagEtikett(p: GlassProfile, tekst: string): EtikettBilde {
  const flaske = !!p.kork, H = p.height, Rm = Math.max(...p.outer.map((q) => q[0]));
  const lav = !p.felt && H < 4; // skåler: en smal teip på kanten, klar av bunnen
  const smal = H / Rm > 7, y = p.felt?.y ?? H * (p.stopcock ? 0.5 : lav ? 0.56 : 0.36), R = profileRadius(p.outer.slice(1), y);
  const b = p.felt?.b ?? Math.min(R * 1.7, 3.2), h = p.felt?.h ?? (lav ? Math.min(b * 0.5, H * 0.56) : b * 0.5);
  const fi1 = flaske || smal || !p.felt ? b / 2 / R : -0.06, fi0 = fi1 - b / R;
  const W = 640, Hp = Math.round((W * h) / b), c = lagLerret(W, Math.max(64, Math.min(1024, Hp))), g = c.getContext('2d')!;
  const hh = c.height;
  g.beginPath(); g.roundRect(4, 4, W - 8, hh - 8, flaske ? 14 : 26); g.fillStyle = flaske ? '#f4f1e8' : 'rgba(238,238,234,0.92)'; g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (flaske) { g.strokeStyle = '#1d4f86'; g.lineWidth = 6; g.strokeRect(24, 24, W - 48, hh - 48); }
  g.fillStyle = flaske ? '#1a1c20' : '#23262e';
  // Del på linjer og finn største skrift som får plass.
  // Tall og enhet skal stå på samme linje.
  const ord = tekst.trim().split(/\s+(?!(?:mol\/L|g\/L|M|mM|%|ml|mL|L|g|mg|kg|°C)(?:\s|$))/); const luft = flaske ? 170 : 90; let best: { s: number; l: string[] } = { s: 14, l: [tekst] };
  for (let s = Math.floor(hh * 0.6); s >= 14; s -= 4) {
    g.font = `${flaske ? 640 : 600} ${s}px ${FONT}`; const l: string[] = []; let k = '';
    for (const o of ord) { const n = k ? `${k} ${o}` : o; if (g.measureText(n).width > W - luft && k) { l.push(k); k = o; } else k = n; }
    l.push(k);
    if (l.length * s * 1.14 < hh - 60 && l.every((q) => g.measureText(q).width <= W - luft + 10)) { best = { s, l }; break; }
  }
  g.font = `${flaske ? 640 : 600} ${best.s}px ${FONT}`;
  best.l.forEach((q, i) => g.fillText(q, W / 2, hh / 2 + (i - (best.l.length - 1) / 2) * best.s * 1.14));
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4;
  return { tekstur: t, omrade: new Vector4(fi0, fi1, y - h / 2, y + h / 2) };
}
