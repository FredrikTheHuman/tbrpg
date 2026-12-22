/** Strektegninger av utstyret, slik de står i et forsøkshefte. Glass tegnes fra den virkelige profilen i riktig målestokk. */
import type { GlassProfile } from '../lab/profiles.ts';
import { heightAt, profileRadius } from '../lab/profiles.ts';

const f = (v: number) => +v.toFixed(2);

/** Omriss av et glass. skala = piksler per centimeter. Underkanten av tegningen er benken. */
export function tegnGlass(p: GlassProfile, skala: number, valg: { kutt?: number } = {}): string {
  const rm = Math.max(...p.outer.map((q) => q[0]), (p.kork?.r ?? 0), p.stopcock ? 1.5 : 0) + (p.sidestuss?.lengde ?? 0), pad = 1.4;
  const kork = p.kork ? 0.5 : 0, stempel = p.stempel ? 5 : 0, H = p.height + kork + stempel;
  const W = 2 * (p.form?.type === 'u' ? p.form.a + p.form.R : rm) * skala + 2 * pad, HH = H * skala + 2 * pad;
  const X = (r: number) => f(W / 2 + r * skala), Y = (y: number) => f(HH - pad - y * skala);
  let s = '';
  if (p.form?.type === 'u') {
    const { a, R, r } = p.form, b = a + R;
    s += `<path class="glass" d="M${X(-a - R)} ${Y(p.height)}V${Y(b)}A${f((a + R) * skala)} ${f((a + R) * skala)} 0 0 0 ${X(a + R)} ${Y(b)}V${Y(p.height)}H${X(a - R)}V${Y(b)}A${f((a - R) * skala)} ${f((a - R) * skala)} 0 0 1 ${X(-a + R)} ${Y(b)}V${Y(p.height)}z"/>`;
    void r;
  } else {
    const o = p.outer, h = o.map(([r, y]) => `${X(r)} ${Y(y)}`), v = [...o].reverse().map(([r, y]) => `${X(-r)} ${Y(y)}`);
    if (p.spout) h.splice(h.length - 1, 1, `${X(o[o.length - 1][0] + Math.min(0.55, p.spout.out))} ${Y(p.height + 0.08)}`);
    s += `<path class="${p.material === 'glass' ? 'glass' : 'tett'}" d="M${h.join('L')}L${v.join('L')}z"/>`;
    if (p.sidestuss) { const q = p.sidestuss, r0 = profileRadius(p.outer, q.y); s += `<path class="glass" d="M${X(r0)} ${Y(q.y + q.r)}H${X(r0 + q.lengde)}V${Y(q.y - q.r)}H${X(r0)}"/>`; }
    const m = (p.marks ?? []).filter((x) => x.long || (p.marks!.length < 12)), hopp = Math.ceil(m.length / 11);
    s += `<path class="tynn" d="${m.filter((_, i) => i % hopp === 0).map((x) => { const y = p.stopcock ? heightAt(p.inner, p.capacity - x.mL) : heightAt(p.inner, x.mL), r = profileRadius(p.inner, y); return `M${X(-r * 0.86)} ${Y(y)}H${X(-r * (p.marks!.length === 1 ? -0.86 : 0.25))}`; }).join('')}"/>`;
    if (p.stopcock) s += `<path class="tett" d="M${X(-1.3)} ${Y(p.stopcock.y + 0.3)}h${f(2.6 * skala)}v${f(0.6 * skala)}h${f(-2.6 * skala)}z"/>`;
    if (p.kork) s += `<rect class="kork" x="${X(-p.kork.r)}" y="${Y(p.height + 0.35)}" width="${f(2 * p.kork.r * skala)}" height="${f(p.kork.h * skala)}" rx="1"/>`;
    if (p.stempel) s += `<path class="glass" d="M${X(-0.5)} ${Y(p.height * 0.45)}V${Y(H - 0.3)}M${X(0.5)} ${Y(p.height * 0.45)}V${Y(H - 0.3)}M${X(-1.6)} ${Y(H - 0.1)}H${X(1.6)}M${X(-1.6)} ${Y(p.height * 0.45)}H${X(1.6)}"/>`;
  }
  const k = valg.kutt && HH > valg.kutt ? valg.kutt / HH : 1;
  return `<svg class="tegning" width="${f(W * k)}" height="${f(HH * k)}" viewBox="0 0 ${f(W)} ${f(HH)}" aria-hidden="true">${s}</svg>`;
}

/** Utstyr uten glassprofil. 56 × 56, benken i y = 53. Klasser: glass (gjennomsiktig), tett (fylt), tynn (detalj), kork (blå). */
const T: Record<string, string> = {
  stativ: '<path class="tett" d="M8 48h40v5H8z"/><path class="tett" d="M17 5h3v43h-3z"/>',
  byretteklemme: '<path class="tett" d="M26 21h4v14h-4z"/><path d="M30 28h9M26 28h-9"/><path class="tett" d="M39 21h5v14h-5zM12 21h5v14h-5z"/><path class="tynn" d="M44 24h4M44 32h4M12 24H8M12 32H8M28 10v11M28 35v11"/>',
  klemme: '<path class="tett" d="M6 23h9v10H6zM15 26h15v4H15z"/><path d="M30 28c4-9 11-9 17-7M30 28c4 9 11 9 17 7"/><path class="tynn" d="M10.5 10v13M10.5 33v13M22 26v-5M19.5 21h5"/>',
  stativring: '<path class="tett" d="M5 23h8v9H5zM13 26h7v3h-7z"/><ellipse cx="35" cy="27.5" rx="15" ry="5"/><ellipse class="tynn" cx="35" cy="27.5" rx="12.5" ry="3.6"/><path class="tynn" d="M9 10v13M9 32v14"/>',
  reagensrorstativ: '<path class="tett" d="M4 48h48v5H4zM4 25h48v4H4z"/><path d="M7 29v19M49 29v19"/><path class="glass" d="M13 16v29a3 3 0 0 0 6 0V16M25 16v29a3 3 0 0 0 6 0V16M37 16v29a3 3 0 0 0 6 0V16"/>',
  trefot: '<path class="tett" d="M7 17h42v3H7z"/><path d="M13 20 8 53M43 20l5 33M28 20v31"/><path class="tynn" d="M10 14.5h36M14 14.5v2.5M20 14.5v2.5M26 14.5v2.5M32 14.5v2.5M38 14.5v2.5"/>',
  bunsenbrenner: '<path class="tett" d="M16 48h24l3 5H13zM25 20h6v28h-6z"/><path class="tett" d="M23.5 37h9v6h-9z"/><path class="tynn" d="M32 45h12c4 0 4 4 8 4M28 18c-4-3-4-7 0-14 4 7 4 11 0 14z"/>',
  varmeplate: '<path class="tett" d="M8 33h40v5H8z"/><path class="tett" d="M5 38h46v15H5z"/><circle cx="17" cy="45.5" r="3.5"/><circle cx="39" cy="45.5" r="3.5"/><path class="tynn" d="M17 45.5v-3M39 45.5l2.5-2M24 43h8v5h-8z"/>',
  rorermagnet: '<rect class="tett" x="12" y="25" width="32" height="8" rx="4"/><path class="tynn" d="M27 25v8M29 25v8M10 39c10 6 26 6 36 0"/>',
  telys: '<path class="tett" d="M12 38h32l-2 15H14z"/><path class="tynn" d="M28 38v-5M28 33c-5-4-4-8 0-15 4 7 5 11 0 15z"/>',
  stearinlys: '<path class="tett" d="M23 21h10v32H23z"/><path class="tynn" d="M28 21v-3M28 18c-3.5-3-3-7 0-13 3 6 3.5 10 0 13z"/>',
  alkoholbrenner: '<path class="glass" d="M23 28c0 5-11 6-11 16 0 6 4 9 9 9h14c5 0 9-3 9-9 0-10-11-11-11-16z"/><path class="tett" d="M22 23h12v5H22z"/><path class="tynn" d="M14 41h28M28 23v-4M28 19c-4-3-3-7 0-13 3 6 4 10 0 13z"/>',
  vekt: '<path class="tett" d="M5 37h46l2 16H3z"/><path class="tett" d="M12 30h32v3H12zM25 33h6v4h-6z"/><path d="M19 42h18v6H19z"/><path class="tynn" d="M9 45h5M42 45h5"/>',
  termometer: '<path class="glass" d="M26 5h4v40a4 4 0 1 1-4 0z"/><path class="fyll" d="M27.3 24h1.4v24h-1.4z"/><circle class="fyll" cx="28" cy="48.5" r="2.4"/><path class="tynn" d="M30 10h3M30 15h2M30 20h3M30 25h2M30 30h3M30 35h2M30 40h3"/>',
  temperatursensor: '<path class="tett" d="M19 4h18v16H19z"/><path d="M22 7.5h12v6H22z"/><path d="M26.5 20h3v33h-3z"/><path class="tynn" d="M23 17h2M31 17h2"/>',
  phmeter: '<path class="tett" d="M8 24h40l-3 29H11z"/><path d="M14 29h28v10H14z"/><path class="tynn" d="M16 45h5M25.5 45h5M35 45h5M16 49h5M25.5 49h5M35 49h5M44 24c4-8 6-12 1-18"/>',
  phelektrode: '<path class="tett" d="M23 6h10v9H23z"/><path class="glass" d="M24.5 15h7v31h-7z"/><circle class="glass" cx="28" cy="48.5" r="4"/><path class="tynn" d="M28 15v30M28 6V2"/>',
  konduktivitetsmaler: '<path class="tett" d="M18 4h20v19H18z"/><path d="M21 7h14v7H21z"/><path class="tett" d="M24.5 23h7v26h-7z"/><path class="tynn" d="M26 49v4M30 49v4M22 18.5h3M31 18.5h3"/>',
  spektrofotometer: '<path class="tett" d="M4 27h48v26H4z"/><path class="tett" d="M10 21h16v6H10z"/><path class="glass" d="M15 11h6v13h-6z"/><path d="M30 32h17v9H30z"/><path class="tynn" d="M30 46h4M37 46h4M44 46h3M9 34h13M9 39h13M9 44h13"/>',
  stoppeklokke: '<circle class="tett" cx="28" cy="32" r="19"/><path d="M17 27h22v10H17z"/><path class="tett" d="M25 7h6v6h-6z"/><path class="tynn" d="m43 16 3-3M13 16l-3-3"/>',
  trakt: '<path class="glass" d="M8 9h40L31 31v22h-6V31z"/><path class="tynn" d="M13 9l15 20L43 9"/>',
  buchnertrakt: '<path class="tett" d="M12 8h32v16c0 5-10 5-11 10v19h-10V34c-1-5-11-5-11-10z"/><path class="tynn" d="M12 21h32M18 21v2.5M24 21v2.5M30 21v2.5M36 21v2.5"/>',
  liebigkjoler: '<g transform="rotate(-62 28 28)"><path class="glass" d="M20 6h16v44H20z"/><path class="glass" d="M25.5-4h5v64h-5z"/><path class="glass" d="M36 11h6v4h-6M20 41h-6v4h6"/></g>',
  destillasjonsbro: '<path class="glass" d="M14 53V8h7v14l24 13-3 6-21-11v23z"/><path class="tynn" d="M14 46h7M17.5 2v22"/>',
  kromatografipapir: '<path class="tett" d="M18 4h20v49H18z"/><path class="tynn" d="M18 45h20"/><circle class="tynn" cx="23" cy="45" r="1.2"/><circle class="tynn" cx="28" cy="45" r="1.2"/><circle class="tynn" cx="33" cy="45" r="1.2"/><path class="fyll" d="M22 24a1.5 3 0 1 0 3 0 1.5 3 0 1 0-3 0M26.5 34a1.5 3 0 1 0 3 0 1.5 3 0 1 0-3 0M31.5 15a1.5 3 0 1 0 3 0 1.5 3 0 1 0-3 0"/>',
  tlcplate: '<path class="tett" d="M16 8h24v45H16z"/><path class="tynn" d="M16 46h24M16 14h24"/><path class="fyll" d="M22 29a2 2 0 1 0 4 0 2 2 0 1 0-4 0M30 22a2 2 0 1 0 4 0 2 2 0 1 0-4 0"/>',
  multimeter: '<path class="tett" d="M15 5h26v48H15z"/><path d="M19 10h18v10H19z"/><circle cx="28" cy="31" r="6.5"/><path class="tynn" d="m28 31 3-4M22 45h.1M28 45h.1M34 45h.1"/>',
  stromforsyning: '<path class="tett" d="M4 18h48v35H4z"/><path d="M9 23h23v12H9z"/><circle cx="42" cy="29" r="5"/><path class="tynn" d="m42 29 3-3M12 45h5M14.5 42.5v5M23 45h5"/><circle class="tynn" cx="42" cy="45" r="2.5"/>',
  elektrode: '<path class="tett" d="M24 16h8v37h-8z"/><path d="M20 8h16v8H20z"/><path class="tynn" d="M28 8c0-5 6-5 12-5"/>',
  saltbro: '<path class="glass" d="M10 50V24C10 8 46 8 46 24v26h-6V26c0-9-24-9-24 0v24z"/><path class="tynn" d="M10 46h6M40 46h6"/>',
  lyspaere: '<circle class="glass" cx="28" cy="19" r="12"/><path class="tett" d="M22.5 30h11v8h-11zM10 43h36v10H10zM19 38h18v5H19z"/><path class="tynn" d="M25 30v-9l3 3 3-3v9M14 48h4M38 48h4M16 46v4"/>',
  hoffmannapparat: '<path class="glass" d="M10 6h6v38h24V6h6v44H10zM25 44V14h6v30"/><path class="glass" d="M22 6h12l-3 8h-6z"/><path class="tett" d="M8 6h10v3H8zM38 6h10v3H38z"/><path class="fyll" d="M12.3 36h1.4v11h-1.4zM42.3 36h1.4v11h-1.4z"/>',
  gummipropp: '<path class="tett" d="M14 33h20l-3 18H17z"/><path class="glass" d="M22 33V16c0-7 4-10 10-10h17v4H32c-4 0-6 2-6 6v17"/>',
  spatel: '<path class="tett" d="M10 44c-3-4 1-9 5-7l28-26 4 4-28 27c0 5-6 6-9 2z"/><path class="tynn" d="m17 38 22-21"/>',
  glasstav: '<path class="glass" d="M43 5.5a2.5 2.5 0 0 1 4 3L14 51a2.5 2.5 0 0 1-4-3z"/>',
  pinsett: '<path d="M44 7C30 14 18 32 8 50 24 38 38 24 47 10z"/><path class="tynn" d="M42 10C31 19 20 33 10 48"/>',
  digeltang: '<path d="M12 8c10 6 14 14 20 22s10 14 15 18M44 8c-10 6-14 14-20 22S14 44 9 48"/><circle class="tynn" cx="10" cy="7" r="3.5"/><circle class="tynn" cx="46" cy="7" r="3.5"/><circle class="fyll" cx="28" cy="25" r="1.5"/>',
  drapeteller: '<path class="tett" d="M23.5 4c0-3 9-3 9 0l1 15h-11z"/><path class="glass" d="M24.5 19h7v20l-2 6v7h-3v-7l-2-6z"/>',
  pipette: '<path class="glass" d="M26.5 18h3v9c3 1 3.5 3 3.5 6s-.5 5-3.5 6v14h-3V39c-3-1-3.5-3-3.5-6s.5-5 3.5-6z"/><path class="tett" d="M23 3h10v11l-3 4h-4l-3-4z"/><path class="tynn" d="M26.5 23h3M33 7h4"/>',
  sproyteflaske: '<path class="tett" d="M15 25c0-4 6-5 6-9h14c0 4 6 5 6 9v28H15z"/><path class="kork" d="M20 11h16v5H20z"/><path class="glass" d="M27 11V5c0-2 1-3 3-3h16l5 6-2 1.5L44.5 5H30v6"/><path class="tynn" d="M15 36h26"/>',
  fyrstikk: '<path class="tett" d="M9 45 41 13l3 3-32 32z"/><path class="fyll" d="M40 12c1-4 6-6 8-4s0 7-4 8z"/>',
  treflis: '<path class="tett" d="M7 48 44 9l4 3-38 39z"/><path class="tynn" d="m13 44 28-29"/>',
  lighter: '<path class="tett" d="M20 24h16v29H20z"/><path class="tett" d="M26 4h4v20h-4z"/><path class="tynn" d="M24 31h8v6h-8z"/>',
  flammetrad: '<path class="tett" d="m8 45 16-16 3 3-16 16z"/><path d="M25.5 30.5 42 14"/><circle cx="44.5" cy="11.5" r="3.5"/>',
  lakmuspapir: '<path class="tett" d="M14 6h10v47H14z"/><path class="tett" d="M32 6h10v47H32z"/><path class="fyll" d="M14 40h10v13H14z"/>',
  phpapir: '<circle class="tett" cx="24" cy="30" r="19"/><circle cx="24" cy="30" r="8"/><path class="tett" d="M24 49h26v-6H37"/><path class="tynn" d="M42 43v6M46 43v6"/>',
  magnet: '<path class="tett" d="M6 22h44v13H6z"/><path class="fyll" d="M6 22h22v13H6z"/>',
  uvlampe: '<path class="tett" d="M5 16h46v14H5z"/><path d="M10 26h36v4H10z"/><path class="tynn" d="M14 35l-3 9M23 35l-1.5 9M33 35l1.5 9M42 35l3 9"/>',
  verneskjold: '<path class="glass" d="M4 20c10-4 38-4 48 0v10c0 6-4 9-9 9-7 0-9-7-15-7s-8 7-15 7c-5 0-9-3-9-9z"/><path class="tynn" d="M4 24H1M52 24h3"/>',
};

export const tegnModell = (id: string, str = 56): string =>
  `<svg class="tegning" width="${str}" height="${str}" viewBox="0 0 56 56" aria-hidden="true">${T[id] ?? '<path d="M8 14h40v39H8z"/>'}</svg>`;
export const harTegning = (id: string) => id in T;

/** Glasset med det som er i det akkurat nå: lagene i virkelig farge og høyde, og bunnfallet og eventuell farget gass. Til inspektøren. */
export function tegnInnhold(p: GlassProfile, lag: { mL: number; farge: string }[], bunn: { mL: number; farge: string } | null, maksB: number, maksH: number, gass?: string): string {
  const rm = Math.max(...p.outer.map((q) => q[0])), pad = 1.4, skala = Math.min((maksH - 2 * pad) / p.height, (maksB - 2 * pad) / (2 * rm)), bx = skala * Math.max(1, Math.min(3, 13 / (rm * skala))), W = 2 * rm * bx + 2 * pad, H = p.height * skala + 2 * pad;
  // Smale rør tegnes bredere enn de er, ellers ser man ikke hva som er i dem
  const X = (r: number) => f(W / 2 + r * bx), Y = (y: number) => f(H - pad - y * skala);
  const inn = p.inner.map(([r, y]) => `${X(r)} ${Y(y)}`).join('L'), innv = [...p.inner].reverse().map(([r, y]) => `${X(-r)} ${Y(y)}`).join('L');
  const utv = p.outer.map(([r, y]) => `${X(r)} ${Y(y)}`).join('L'), utvv = [...p.outer].reverse().map(([r, y]) => `${X(-r)} ${Y(y)}`).join('L');
  let v = bunn?.mL ?? 0, s = '';
  const topp = p.height;
  // Byretta fylles ovenfra og tappes nede, men væska står alltid fra kranen og opp
  if (bunn && bunn.mL > 0) { const y = heightAt(p.inner, bunn.mL); s += `<rect x="0" y="${Y(y)}" width="${f(W)}" height="${f(H)}" fill="${bunn.farge}"/>`; }
  if (gass) s = `<rect x="0" y="0" width="${f(W)}" height="${f(H)}" fill="${gass}"/>` + s;
  for (const l of lag) {
    const y0 = v > 0 ? heightAt(p.inner, v) : 0; v += l.mL; const y1 = Math.min(topp, heightAt(p.inner, v));
    s += `<rect x="0" y="${Y(y1)}" width="${f(W)}" height="${f(Math.max(0, (y1 - y0) * skala) + (y0 === 0 ? 4 : 0))}" fill="${l.farge}"/><path class="overflate" d="M0 ${Y(y1)}H${f(W)}"/>`;
  }
  const id = 'kl-inn';
  return `<svg class="tegning fylt" width="${f(W)}" height="${f(H)}" viewBox="0 0 ${f(W)} ${f(H)}" aria-hidden="true"><clipPath id="${id}"><path d="M${inn}L${innv}z"/></clipPath><g clip-path="url(#${id})">${s}</g><path class="glass" d="M${utv}L${utvv}z"/></svg>`;
}
