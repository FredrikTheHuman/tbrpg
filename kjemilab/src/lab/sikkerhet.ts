/** Farlige kombinasjoner og situasjoner. Laben advarer og forklarer hvorfor, og lar uhellet skje når det ville skjedd. */
import type { Mixture } from '../chem/mixture.ts';
import { substance } from '../chem/registry.ts';
import { erPropp, profilAv, utstyr } from './catalog.ts';
import { flammer } from './heat.ts';
import { LEL } from './prover.ts';
import { sprekker, veggtemperatur } from './rorvarme.ts';
import { apning } from './transfer.ts';
import { tilsetningsuhell } from './uhell-regler.ts';
import type { Activity, LabObject, ObjId } from './types.ts';
import { stor, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };

export type FareId = 'vann-i-syre' | 'klorin-syre' | 'klorin-ammoniakk' | 'alkalimetall' | 'brennbar-damp' | 'cyanid-syre' | 'varmt-glass' | 'knallgass' | 'natrium-syre' | 'brennbar-gass';

function fare(w: World, id: FareId, obj: ObjId, tekst: string, niva: 'advarsel' | 'fare' = 'fare'): void {
  if (!w.meldSjelden(id, 90, niva, tekst, obj)) return;
  w.hendelser.set(`fare:${id}`, w.t); w.hendelser.set(`${obj}|fare:${id}`, w.t);
}
const mol = (m: Mixture, k: string) => Math.max(0, m.state.aq[k] ?? 0);
/** mol/L svovelsyre, regnet av totalmengden. */
const cH2SO4 = (m: Mixture) => { const V = m.volume; return V > 0.05 ? (Math.min(mol(m, 'SO4-2'), mol(m, 'H+') / 1.5) / V) * 1000 : 0; };
const surt = (m: Mixture) => mol(m, 'H+');
const base = (m: Mixture) => Math.max(0, -(m.state.aq['H+'] ?? 0));

/** Kalles før `bit` blandes inn i `til`. */
export function farligTilsetning(w: World, til: Beholder, bit: Mixture, act: Activity): void {
  const m = til.mix;
  tilsetningsuhell(w, til, bit, act);
  if (act.data.sikret || til.state.knust) return; // én kontroll holder for samme stråle, bortsett fra syre/vann som avhenger av mengden
  const c = cH2SO4(m), cBit = cH2SO4(bit), vb = bit.volume, vm = m.volume;
  if (c > 11 && cBit < 6 && vb > 0 && bit.state.water > 0) {
    act.data.sikret = true;
    fare(w, 'vann-i-syre', til.id, 'Vann i konsentrert svovelsyre! Vannet er lettere enn syra og legger seg øverst. Der blir det så varmt at det koker og spruter syre. Hell alltid syra i vannet, i en tynn stråle, aldri omvendt.');
    w.lyd('fres', til.id, 1); w.rt(til.id).mem.sprut = w.t;
    return;
  }
  const klorin = (x: Mixture) => mol(x, 'ClO-') > 1e-5;
  if ((klorin(m) && surt(bit) > 1e-5) || (klorin(bit) && surt(m) > 1e-5)) {
    act.data.sikret = true;
    fare(w, 'klorin-syre', til.id, 'Klorin og syre danner klorgass, ClO⁻ + Cl⁻ + 2H⁺ → Cl₂ + H₂O. Gassen er giftig og etser lungene. Bland aldri klorin med eddik, kalkfjerner eller andre sure midler.');
  } else if ((klorin(m) && mol(bit, 'NH4+') > 1e-5) || (klorin(bit) && mol(m, 'NH4+') > 1e-5)) {
    act.data.sikret = true;
    fare(w, 'klorin-ammoniakk', til.id, 'Klorin og ammoniakk danner kloraminer, som er giftige gasser. Bland aldri klorin med salmiakk.');
  }
  if ((mol(m, 'CN-') > 1e-6 && surt(bit) > 1e-6) || (mol(bit, 'CN-') > 1e-6 && surt(m) > 1e-6)) { act.data.sikret = true; fare(w, 'cyanid-syre', til.id, 'Cyanid og syre gir hydrogencyanid (blåsyre), som er dødelig giftig selv i små mengder.'); }
  for (const l of bit.state.solids) {
    const s = substance.get(l.sub);
    if (!s || !molvekt[l.sub] || (vm < 0.1 && !w.barn(til.id).length)) continue;
    const g = l.mol * molvekt[l.sub], navn = s.navn;
    if (['Rb', 'Cs', 'NaK'].includes(l.sub)) fare(w, 'alkalimetall', til.id, `${stor(navn)} eksploderer i det samme det treffer vannet, uansett hvor liten biten er. Skolen kan aldri ha dette stoffet.`);
    else if (surt(m) > 1e-3) fare(w, 'natrium-syre', til.id, `${stor(navn)} i syre reagerer eksplosivt. Bruk bare rent vann, og aldri mer enn en bit på størrelse med et knappenålshode.`);
    else if (g > (l.sub === 'Li' ? 0.3 : l.sub === 'Na' ? 0.15 : 0.07) || vm < 200 * g) fare(w, 'alkalimetall', til.id, `${stor(navn)} reagerer voldsomt med vann. ${vm < 200 * g ? 'Det er for lite vann til å ta imot varmen, og da kan metallet antenne og sprute.' : 'Biten er for stor.'} Bruk en bit på størrelse med et riskorn i et bredt kar med minst en liter vann, bak verneskjold.`);
  }
  const Tv = veggtemperatur(w, til);
  const helt = act.data.helt as { mL: number; T: number } | undefined, ror = utstyr(til.type).tags.includes('reagensrør'); // noen dråper sprekker et tynt rør, men ikke et begerglass
  if (vb > 0.02 && !act.data.uhell && (ror || (helt?.mL ?? 0) >= 2) && sprekker(w, til, bit.state.T, ror ? 0 : helt?.T)) { act.data.sikret = true; return; }
  if (Tv > 273.15 + 160 && vb > (Tv > m.state.T ? 0.02 : 0.5) && bit.state.T < 330) fare(w, 'varmt-glass', til.id, 'Kald væske i svært varmt glass eller porselen kan få det til å sprekke, og væsken koker og spruter. La det avkjøles først.');
}
const molvekt: Record<string, number> = { Li: 6.94, Na: 22.99, K: 39.1, Rb: 85.47, Cs: 132.9, NaK: 101.19 };

/** Løpende overvåking av brennbar damp ved åpen flamme og knallgass. */
export function overvak(w: World, dt: number): void {
  const ild = flammer(w);
  if (!ild.length) return;
  for (const o of w.beholdere()) {
    const g = o.mix.state.gas;
    let n = 0, br = 0, hva = '', gass = false;
    if (o.mix.state.T > 573 && w.rt(o.id).Tvegg === undefined && o.mix.volume < 0.2 && profilAv(o)?.material === 'glass' && !o.mix.state.solids.some((l) => l.mol > 1e-4)) w.meldSjelden(`torr:${o.id}`, 120, 'advarsel', `${stor(w.navnB(o))} er kokt tørr og blir svært varm. Slukk brenneren og la glasset kjøle seg ned av seg selv, ellers kan det sprekke.`, o.id);
    for (const k in g) n += g[k];
    if (n < 1e-7 || !utstyr(o.type).profil || o.state.invertert) continue;
    for (const k in g) {
      const s = substance.get(k);
      if (k !== 'H2' && (!s?.brenner || k === 'O2')) continue;
      const a = g[k] / n / (LEL[k] ?? 0.03); if (a > br) { br = a; hva = k === 'H2' ? 'hydrogen' : s?.navn ?? k; gass = s?.fase === 'g'; }
    }
    const r = w.rt(o.id);
    if (br < 0.6) { r.mem.damp = 0; continue; } // et stykke under eksplosjonsgrensen er det trygt
    const lukket = w.barn(o.id, 'munn').some((b) => erPropp(b) || b.type === 'destillasjonsbro') || o.state.tett || o.state.kork;
    if (lukket || w.activities.some((x) => !x.ferdig && x.action.a === 'test' && x.action.i === o.id)) continue; // flammen holdes der med vilje i en gassprøve
    const m = apning(w, o), tung = hva !== 'hydrogen' && hva !== 'metan';
    const naer = ild.find((f) => {
      const dx = Math.hypot(f.pos[0] - m.pos[0], f.pos[2] - m.pos[2]), dy = f.pos[1] + f.h - m.pos[1];
      // Tunge damper siger nedover langs glasset, lette stiger rett opp.
      return dx < 0.09 && (tung ? dy > -0.3 && dy < 0.1 : dy > -0.02 && dy < 0.15);
    });
    if (!naer) { r.mem.damp = 0; continue; }
    // Karbonmonoksid fra glødende kull brenner med en liten blå flamme. Faren er at gassen er giftig.
    if (hva === 'karbonmonoksid') w.meldSjelden('gift:CO', 600, 'fare', 'Det dannes karbonmonoksid, en giftig gass uten lukt. Arbeid i avtrekk.', o.id);
    else if (gass && hva !== 'hydrogen') fare(w, 'brennbar-gass', o.id, `${stor(hva)} er en brennbar gass, og den siver ut rett ved den åpne flammen. Slukk flammen eller led gassen bort.`);
    else fare(w, hva === 'hydrogen' ? 'knallgass' : 'brennbar-damp', o.id, hva === 'hydrogen' ? 'Hydrogen siver ut rett ved en åpen flamme. Blandet med luft er det knallgass.' : `Brennbar damp av ${hva} når ned til den åpne flammen og kan ta fyr. Bruk varmeplate eller vannbad når du varmer brennbare væsker.`);
    r.mem.damp = (r.mem.damp ?? 0) + dt * Math.min(3, br);
    if (r.mem.damp > 5) { r.tentTil = w.t + 0.3; r.aktivTil = w.t + 3; }
  }
}
