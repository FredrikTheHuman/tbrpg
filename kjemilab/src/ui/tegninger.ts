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
  batteri: '<path class="tett" d="M6 36h44v17H6z"/><path class="tett" d="M12 22h30v14H12zM42 26h3v6h-3z"/><path class="tynn" d="M33 22v14M37 29h3M16 29h5M18.5 26.5v5M10 36v-9M46 36v-9"/>',
  motstand: '<path class="tett" d="M6 45h44v8H6z"/><path class="tett" d="M17 24h22v10H17z"/><path d="M17 29h-7v16M39 29h7v16"/><path class="tynn" d="M22 24v10M26 24v10M30 24v10M35 24v10"/>',
  skyvemotstand: '<path class="tett" d="M5 47h46v6H5z"/><path class="tett" d="M10 30h36v12H10z"/><path d="M7 27v20M49 27v20M7 23h42"/><path class="tett" d="M26 18h9v10h-9z"/><path class="tynn" d="M14 30v12M18 30v12M22 30v12M26 30v12M30 30v12M34 30v12M38 30v12M42 30v12"/>',
  bryter: '<path class="tett" d="M5 45h46v8H5z"/><path d="M13 45v-7h5v7M40 45v-9h5v9M15.5 38 41 17"/><path class="tett" d="m40 14 7-6 3 4-7 6z"/>',
  trykknapp: '<path class="tett" d="M7 42h42v11H7z"/><path class="tett" d="M17 36h22v6H17z"/><path class="fyll" d="M21 27h14v9H21z"/><path class="tynn" d="M28 8v12M24 16l4 5 4-5"/>',
  vendebryter: '<path class="tett" d="M5 45h46v8H5z"/><path d="M28 45V34l14-17"/><path class="tett" d="m40 13 7-1-2 7-3 1z"/><path class="tynn" d="M12 45v-6M44 45v-6M28 34 15 18M9 49h6M41 49h6M44 46.5v5"/>',
  led: '<path class="glass" d="M19 28V17a9 9 0 0 1 18 0v11z"/><path class="tett" d="M17 28h22v4H17z"/><path d="M24 32v21M32 32v16"/><path class="tynn" d="M24 28v-8h3M32 28V17l-5 3M42 13l6-5M44 20h7"/>',
  diode: '<path class="tett" d="M6 45h44v8H6z"/><path class="tett" d="M18 23h20v11H18z"/><path class="fyll" d="M32 23h3v11h-3z"/><path d="M18 28.5h-8V45M38 28.5h8V45"/>',
  elmotor: '<path class="tett" d="M12 24h28v24H12zM40 32h3v8h-3z"/><path d="M43 36h9"/><path class="tett" d="M9 48h34v5H9z"/><path class="tynn" d="M18 24v24M34 24v24M12 30H6M12 42H6"/>',
  propell: '<path class="tett" d="M26 28C10 24 6 14 11 9c8 0 15 8 17 17zM30 28c16 4 20 14 15 19-8 0-15-8-17-17z"/><circle class="tett" cx="28" cy="28" r="4"/>',
  summer: '<path class="tett" d="M10 26h36v27H10z"/><ellipse class="tett" cx="28" cy="26" rx="18" ry="6"/><ellipse class="fyll" cx="28" cy="26" rx="3" ry="1.2"/><path class="tynn" d="M18 15c5-5 15-5 20 0M13 10c8-8 22-8 30 0"/>',
  sikring: '<path class="tett" d="M5 45h46v8H5z"/><path class="glass" d="M17 26h22v10H17z"/><path class="tett" d="M10 25h7v12h-7zM39 25h7v12h-7z"/><path class="tynn" d="M17 31c5-4 8 4 11 0s7 3 11 0M13 37v8M43 37v8"/>',
  kondensator: '<path class="tett" d="M17 9h22v30H17z"/><path class="tynn" d="M32 9v30M34.5 18h3M34.5 27h3"/><path d="M23 39v14M33 39v10"/><path class="tynn" d="M17 13h15"/>',
  spole: '<path class="tett" d="M8 15h5v32H8zM43 15h5v32h-5zM13 21h30v20H13z"/><path class="tynn" d="M17 21v20M21 21v20M25 21v20M29 21v20M33 21v20M37 21v20M41 21v20"/><path d="M4 31h4M48 31h4M17 47v6M39 47v6"/>',
  kompass: '<circle class="tett" cx="28" cy="32" r="20"/><circle cx="28" cy="32" r="16"/><path class="fyll" d="m28 19 4 13h-8z"/><path d="m28 45 4-13h-8z"/><path class="tynn" d="M28 14v2M28 48v2M10 32h2M44 32h2"/>',
  solcelle: '<path class="tett" d="M10 14h40l-6 30H4z"/><path class="tynn" d="M20 14 14 44M30 14l-6 30M40 14l-6 30M8 24h40M6 34h40"/><path d="M42 44l3 9M10 44l-2 9"/>',
  haandgenerator: '<path class="tett" d="M9 24h24v24H9zM6 48h30v5H6z"/><path d="M33 35h7M40 35V17h7"/><path class="tett" d="M47 13h5v8h-5z"/><path class="tynn" d="M15 24v24M27 24v24M9 30H4M9 42H4"/>',
  varmespiral: '<path class="tett" d="M9 9h38v7H9z"/><path d="M15 16v28h3c0-9 5-9 5 0s5 9 5 0 5-9 5 0 5 9 5 0h3V16"/><path class="tynn" d="M18 5v4M38 5v4"/>',
  ldr: '<path class="tett" d="M6 45h44v8H6z"/><ellipse class="tett" cx="28" cy="25" rx="14" ry="11"/><path class="tynn" d="M19 20h16v4H21v4h16v4H21"/><path d="M18 33v12M38 33v12"/><path class="tynn" d="m44 7-5 5M51 12l-6 4"/>',
  termistor: '<path class="tett" d="M6 45h44v8H6z"/><circle class="tett" cx="28" cy="22" r="10"/><path d="M23 31v14M33 31v14"/><path class="tynn" d="M12 40 42 9h6"/>',
  binders: '<path class="tett" d="M6 38h44c-2 9-9 15-22 15S8 47 6 38z"/><path class="tynn" d="M14 37 27 19c3-4 9 0 6 4L21 38M24 38l13-15c3-4 9 0 6 4l-8 11M10 34l7-9c2-3 7 0 5 3"/>',
  frukt: '<path class="tett" d="M5 36c3-11 13-15 23-15s20 4 23 15c-3 12-13 16-23 16S8 48 5 36z"/><path class="tynn" d="M28 21c0-5 3-8 8-9M36 12c5-3 9-1 11 2-4 3-8 2-11-2zM14 34h.1M20 41h.1M35 32h.1M41 39h.1M28 45h.1"/>',
  elektrodeholder: '<path class="tett" d="M6 18h44v9H6z"/><path class="tett" d="M14 12h6v6h-6zM36 12h6v6h-6z"/><path d="M14.5 27v26h5V27M36.5 27v26h5V27"/><path class="tynn" d="M28 18v9"/>',
  smeltepunktapparat: '<path class="tett" d="M9 26h38v27H9z"/><path class="tett" d="M20 14h16v12H20z"/><path d="M14 32h18v9H14z"/><circle cx="40" cy="36.5" r="3.5"/><path class="tynn" d="M24 14V4M28 14V6M32 14V4M15 47h5M24 47h5"/>',
  kapillarror: '<path class="glass" d="M26 4h4v46a2 2 0 0 1-4 0z"/><path class="fyll" d="M27.3 43h1.400v7h-1.400z"/>',
  vannplante: '<path d="M28 53C29 40 26 25 28 6"/><path class="tynn" d="M28 46 15 40M28 46l13-7M28 38l-13-7M28 38l13-8M28 30l-12-7M28 30l12-7M28 22l-9-6M28 22l9-7M28 14l-6-5M28 14l6-6"/>',
  foliehylse: '<path class="tett" d="M20 9h16v44H20z"/><ellipse class="tett" cx="28" cy="9" rx="8" ry="3"/><path class="tynn" d="m23 18 6 7M33 21l-7 11M24 38l8 5M33 35l-3 12"/>',
  plantelampe: '<path class="tett" d="M10 49h22v4H10z"/><path d="M21 49V20l12-10"/><path class="tett" d="m30 6 17 7-3 8-17-7z"/><path class="tynn" d="m31 23-3 8M37 26l-3 9M43 27l-1 9"/>',
  matholder: '<path class="tett" d="M16 38h24l-3 15H19z"/><path d="M28 38V15"/><path class="tynn" d="M8 38c4 4 10 4 20 4s16 0 20-4"/><path class="tett" d="M20 14c0-5 5-8 9-7 6 1 8 6 5 9-4 3-13 3-14-2z"/>',
  mat: '<path class="tett" d="M9 42c-2-12 10-24 24-21 12 3 18 12 13 17-4 4-10-1-16 3-5 4-5 11-11 11-5 0-9-4-10-10z"/><path class="tynn" d="M17 41c2-7 8-12 17-11"/>',
  dryppebrett: '<path class="tett" d="M9 22h38l5 25H4z"/><path class="tynn" d="M4 47v5h48v-5"/><ellipse cx="17" cy="27.5" rx="3.4" ry="2"/><ellipse cx="28" cy="27.5" rx="3.4" ry="2"/><ellipse cx="39" cy="27.5" rx="3.4" ry="2"/><ellipse cx="15.5" cy="34" rx="3.7" ry="2.2"/><ellipse cx="28" cy="34" rx="3.7" ry="2.2"/><ellipse cx="40.5" cy="34" rx="3.7" ry="2.2"/><ellipse cx="14" cy="41" rx="4" ry="2.4"/><ellipse cx="28" cy="41" rx="4" ry="2.4"/><ellipse cx="42" cy="41" rx="4" ry="2.4"/>',
  metallstrimmel: '<path class="tett" d="M4 45h48v8H4z"/><path class="tett" d="M6 34h44v4H6z"/><path class="tett" d="M8 27h7v18H8zM41 27h7v18h-7z"/><path class="tynn" d="M9.5 24h4M42.5 24h4M11.5 24v3M44.5 24v3"/>',
  torkeskap: '<path class="tett" d="M8 5h40v48H8z"/><path d="M12 9h32v30H12z"/><path class="tynn" d="M12 19h32M12 29h32M41 23v3M14 44h12v5H14z"/><circle cx="40" cy="46.5" r="2.8"/>',
  eksikkator: '<path class="glass" d="M8 27h40l-3 11c-1 4-3 5-5 6v9H16v-9c-2-1-4-2-5-6z"/><path class="glass" d="M8 27c2-11 11-16 20-16s18 5 20 16z"/><path class="tett" d="M25 5h6v6h-6zM12 37h32v2.500H12z"/><path class="tynn" d="M19 47h.1M24 49h.1M29 47h.1M34 49h.1M37 47h.1"/>',
  analysevekt: '<path class="glass" d="M10 5h36v34H10z"/><path class="tett" d="M6 39h44v14H6z"/><path class="tett" d="M19 32h18v3H19zM26 35h4v4h-4z"/><path d="M19 43h18v6H19z"/><path class="tynn" d="M28 5v27M11 46h3M42 46h3"/>',
  leirtrekant: '<path class="tett" d="m12 38 13-22 5 3-13 22zM31 19l5-3 13 22-5 3zM17 40h28v6H17z"/><path class="tynn" d="M14 41 5 47M48 41l4 6M28 17V6M26 17l2-4 2 4"/>',
  propp: '<path class="tett" d="M12 14h32l-5 31H17z"/><ellipse class="tett" cx="28" cy="14" rx="16" ry="4.5"/>',
  reagensrorklype: '<path class="tett" d="M4 25c0-6 4-9 10-9 6 0 10 4 17 6l21-6v5l-21 7H21c0-4-3-6-7-6s-7 2-7 6H4z"/><path class="tett" d="M4 31c0 6 4 9 10 9 6 0 10-4 17-6l21 6v-5l-21-7H21c0 4-3 6-7 6s-7-2-7-6H4z"/><path class="tynn" d="M35 18v20M38 17v22"/>',
  kolbeklemme: '<path class="tett" d="M4 23h9v10H4zM13 26h14v4H13z"/><path d="M27 28c1-9 10-13 21-10M27 28c1 9 10 13 21 10"/><path class="tynn" d="M31 24c2-4 9-6 16-4M31 32c2 4 9 6 16 4M8.5 10v13M8.5 33v13M20 26v-5M17.5 21h5"/>',
  laboratorieloft: '<path class="tett" d="M7 12h42v5H7zM5 46h46v6H5z"/><path d="m12 17 31 29M44 17 13 46"/><path class="tynn" d="M28 31.5h20"/><path class="tett" d="M48 28h5v7h-5z"/><circle cx="28" cy="31.5" r="2"/>',
  blyant: '<path class="tett" d="M46 6 50 10 18 42l-4-4z"/><path d="M14 38 8 48l10-6"/><path class="fyll" d="m10.5 44-2.5 4 4-2.5z"/><path class="tynn" d="m42 10 4 4"/>',
  linjal: '<path class="tett" d="M3 21h50v14H3z"/><path class="tynn" d="M7 21v6M11 21v3M15 21v3M19 21v6M23 21v3M27 21v3M31 21v6M35 21v3M39 21v3M43 21v6M47 21v3"/>',
  ark: '<path class="tett" d="M14 13h28l11 33H3z"/><path class="tynn" d="M21 21 36 39M35 21 20 39"/>',
  verneskjold: '<path class="glass" d="M12 4h32v42H12z"/><path class="tett" d="M9 46h10v5H9zM37 46h10v5H37z"/><path class="tynn" d="M18 10 28 20M18 17 24 23"/>',
  tusj: '<path class="tett" d="M22 18h12v34H22zM25 10h6v8h-6z"/><path class="tynn" d="M22 26h12M22 45h12"/>',
  sandpapir: '<path class="tett" d="M8 14h40v26c-5 0-6 5-11 5H8z"/><path class="tynn" d="M14 20h1M21 23h1M29 19h1M37 22h1M17 29h1M25 31h1M33 28h1M42 30h1M13 37h1M21 39h1M30 37h1M48 40c-5-1-9 0-11 5"/>',
  torkepapir: '<path class="tett" d="M7 18 42 11l7 25-35 9z"/><path class="tynn" d="M14 24 42 18M16 31l28-7M18 38l28-7"/>',
  bomullsdott: '<path class="tett" d="M16 38c-8-1-9-11-2-13 0-8 10-12 15-6 7-3 14 3 12 9 6 3 4 11-3 11-4 5-16 5-22-1z"/><path class="tynn" d="M20 30c4-4 8-3 10 0M29 25c4-2 7 0 7 4M24 37c4 2 8 1 10-2"/>',
  vernebriller: '<path class="glass" d="M4 20c10-4 38-4 48 0v10c0 6-4 9-9 9-7 0-9-7-15-7s-8 7-15 7c-5 0-9-3-9-9z"/><path class="tynn" d="M4 24H1M52 24h3"/>',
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
  let v = 0, s = '';
  const topp = p.height;
  // Byretta fylles ovenfra og tappes nede, men væska står alltid fra kranen og opp
  const haug = () => { if (bunn && bunn.mL > 0) { const y = heightAt(p.inner, bunn.mL); s += `<rect x="0" y="${Y(y)}" width="${f(W)}" height="${f(H)}" fill="${bunn.farge}"/>`; } };
  if (gass) s = `<rect x="0" y="0" width="${f(W)}" height="${f(H)}" fill="${gass}"/>` + s;
  for (const l of lag) {
    const y0 = v > 0 ? heightAt(p.inner, v) : 0; v += l.mL; const y1 = Math.min(topp, heightAt(p.inner, v));
    s += `<rect x="0" y="${Y(y1)}" width="${f(W)}" height="${f(Math.max(0, (y1 - y0) * skala) + (y0 === 0 ? 4 : 0))}" fill="${l.farge}"/><path class="overflate" d="M0 ${Y(y1)}H${f(W)}"/>`;
  }
  haug(); // væska fyller hulrommene, så haugen tegnes oppå den
  const id = 'kl-inn';
  return `<svg class="tegning fylt" width="${f(W)}" height="${f(H)}" viewBox="0 0 ${f(W)} ${f(H)}" aria-hidden="true"><clipPath id="${id}"><path d="M${inn}L${innv}z"/></clipPath><g clip-path="url(#${id})">${s}</g><path class="glass" d="M${utv}L${utvv}z"/></svg>`;
}
