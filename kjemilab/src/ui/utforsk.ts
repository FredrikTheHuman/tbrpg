/** Hjelp til å oppdage kjemi: hvorfor væsken har den fargen den har, hva som er nytt i glasset, og hva man kan prøve videre. */
import { standardDb } from '../chem/db.ts';
import { LAMBDA, transmittedRGB } from '../chem/spectra.ts';
import { artsnavn } from '../chem/tekst.ts';
import type { Analysis, SpeciesId, VesselVisual } from '../chem/types.ts';
import type { LabObject } from '../lab/types.ts';
import { iSetning, type TolkKontekst } from './finn.ts';
import { fast, formelTekst, stor } from './tekst.ts';

// ---------------------------------------------------------------- farge

export interface Fargekilde { /** 'Cu+2', 'fenolftalein-2' */ id: string; /** 'kobber(II)ioner' */ navn: string; /** 'Cu²⁺', tom når stoffet bare har et navn */ formel: string; /** Fargen følger pH */ indikator: boolean; /** Fast stoff som svever, ikke noe som er løst */ grums: boolean }

/** «kobber(II)-ion» → «kobber(II)ioner», «trijodidion» → «trijodidioner», «løst jod» står som det er. */
export const flertall = (navn: string): string => artsnavn(navn).replace(/-?ion$/, 'ioner').replace(/kompleks$/, 'komplekset');

let indikatorer: Map<string, string> | null = null;
/** Komponentene som er pH-indikatorer, med navnet eleven kjenner. */
function indikator(id: SpeciesId): string | null {
  const db = standardDb();
  if (!indikatorer) {
    indikatorer = new Map(); const medH = new Set([...db.spes.values()].filter((s) => s.stoich['H+']).flatMap((s) => Object.keys(s.stoich)));
    for (const i of db.stoff.values()) if (i.s.klasse.includes('indikator') && i.s.aq) for (const k in i.s.aq.stoich) if (k.length > 6 && medH.has(k)) indikatorer.set(k, k.startsWith('antocyanin') ? 'antocyaner, som er røde og blå fargestoffer i planter' : k.startsWith('baerantocyanin') ? 'antocyaner fra bær' : i.s.navn);
    indikatorer.delete('flavonoid');
  }
  for (const k in db.spes.get(id)?.stoich ?? {}) { const n = indikatorer.get(k); if (n) return n; }
  return null;
}
/** Ionepar og svake komplekser regnes som ionet selv: CuSO₄(aq) og CuOH⁺ som Cu²⁺, FeCl²⁺ som Fe³⁺. De sterke kompleksene har egne navn. */
function hovedart(id: SpeciesId): SpeciesId {
  const db = standardDb(), s = db.spes.get(id)!; if (!/\(ionepar\)/.test(s.navn) && !(s.z > 0 && /^(?:di|tri)?(?:hydrokso|kloro|sulfato|nitrato)/.test(s.navn))) return id;
  return Object.keys(s.stoich).find((k) => db.spes.get(k)?.eps) ?? id;
}
const CM = 5;
/** Det som farger væsken mest, eller null når den er fargeløs. */
export function fargekilde(a: Analysis, v: VesselVisual | null): Fargekilde | null {
  const polar = v?.lag.find((l) => l.fase === 'polar');
  if (polar && polar.turbiditet > 0.25) {
    const s = a.solids.filter((x) => x.form === 'bunnfall' && !x.paa).sort((x, y) => y.mol - x.mol)[0]; if (s) return { id: s.id, navn: artsnavn(s.navn), formel: s.formel, indikator: false, grums: true };
  }
  const db = standardDb(), n = LAMBDA.length, A = new Float64Array(n), del = new Map<string, Float64Array>();
  for (const s of a.species) {
    const e = db.spes.get(s.id)?.eps; if (!e || s.c < 1e-9) continue;
    const h = hovedart(s.id); let d = del.get(h); if (!d) del.set(h, (d = new Float64Array(n))); for (let k = 0; k < n; k++) { d[k] += s.c * e[k]; A[k] += s.c * e[k]; }
  }
  if (!del.size) return null;
  const med = transmittedRGB(A, CM); if (Math.min(...med) > 0.86) return null;
  let best = '', mx = -1;
  for (const [id, d] of del) { const uten = transmittedRGB(A.map((x, k) => x - d[k]), CM), f = Math.abs(uten[0] - med[0]) + Math.abs(uten[1] - med[1]) + Math.abs(uten[2] - med[2]) + 1e-3 * Math.max(...d); if (f > mx) { mx = f; best = id; } }
  // I rødvin står sukkerkulør for garvestoffene, som har samme spektrum
  if (best === 'sukkerkulor' && a.species.some((q) => q.id.startsWith('baerantocyanin'))) return { id: best, navn: 'antocyaner og garvestoffer fra druene', formel: '', indikator: false, grums: false };
  const s = db.spes.get(best)!, ind = indikator(best);
  return { id: best, navn: ind ?? flertall(s.navn), formel: ind || /[a-zæøå]{3}/.test(best) ? '' : s.pen, indikator: !!ind, grums: false };
}
const surhet = (pH: number) => (pH < 6.5 ? 'sur' : pH > 7.5 ? 'basisk' : 'nøytral');
/** «Fargen kommer fra kobber(II)ioner, Cu²⁺.» */
export function hvorforFarge(f: Fargekilde, a: Analysis): string {
  if (f.grums) return `Væsken er uklar av ${f.navn} som svever i den.`;
  if (f.indikator && a.pH !== null) return `Fargen kommer fra ${f.navn}, og løsningen er ${surhet(a.pH)} (pH ${fast(a.pH, 1)}).`;
  return `Fargen kommer fra ${f.navn}${f.formel ? `, ${f.formel}` : ''}.`;
}
/** Hvorfor fargen skiftet, sett ut fra hva som farget væsken før og nå. */
export function hvorforSkifte(for_: Fargekilde | null, naa: Fargekilde | null, a: Analysis): string {
  if (naa) return hvorforFarge(naa, a);
  if (for_?.indikator && a.pH !== null) return /ftalein$/.test(for_.navn) ? `${stor(for_.navn)} er fargeløst ved pH ${fast(a.pH, 1)}.` : `${stor(for_.navn)} er brutt ned.`;
  if (for_) return for_.grums ? `${stor(for_.navn)} svever ikke lenger i væsken.` : `Det er nesten ikke igjen noe av det som ga fargen: ${for_.navn}.`;
  return '';
}

// ---------------------------------------------------------------- innhold

/** Løsemiddel fra dråpeflasker og luft som alltid er løst i vann, sier ikke noe om det som skjer. */
const BAKGRUNN = new Set(['N2', 'O2', 'Ar']), LOSEMIDDEL = new Set(['etanol', 'propan-2-ol', 'metanol', 'glyserol']);
type Art = Analysis['species'][number];
export const erNy = (s: { id: string; formel: string }, nye: ReadonlySet<string>): boolean => nye.has(s.formel) || nye.has(formelTekst(s.id));
/** Ionene og stoffene som betyr noe, høyst `maks`. Først det som nettopp ble dannet eller brukt, så etter konsentrasjon. */
export function viktigeArter(a: Analysis, nye: ReadonlySet<string> = new Set(), maks = 7, farge: string | null = null): { vis: Art[]; alle: Art[] } {
  const alle = a.species.filter((s) => s.id !== 'H2O' && s.c > 1e-14), hoyest = alle.find((s) => !BAKGRUNN.has(s.id))?.c ?? 0, egentlig = alle.some((s) => !BAKGRUNN.has(s.id) && !LOSEMIDDEL.has(s.id) && s.c > 1e-4);
  const H = (s: Art) => s.id === 'H+' || s.id === 'OH-';
  const med = alle.filter((s) => {
    if (BAKGRUNN.has(s.id)) return false;
    if (H(s)) return s.c > 1.5e-7;
    if (egentlig && LOSEMIDDEL.has(s.id) && s.c < 0.3) return false;
    if (/^(?:H2CO3|CO2|HCO3-|CO3-2)$/.test(s.id) && s.c < 5e-5) return false; // fra lufta
    return s.c >= Math.max(1e-6, hoyest * 2e-3) || (erNy(s, nye) && s.c > 1e-7) || s.id === farge;
  });
  const v = (s: Art) => (erNy(s, nye) && s.c > hoyest * 1e-3 ? 2 : 1) * (H(s) && s.c > 1e-3 ? 1.5 : 1);
  const vis = [...med].sort((x, y) => v(y) * y.c - v(x) * x.c).slice(0, maks), kilde = farge ? med.find((s) => s.id === farge) : undefined;
  if (kilde && !vis.includes(kilde)) vis[vis.length - 1] = kilde;
  return { vis: vis.length ? vis : alle.slice(0, 3), alle };
}
/** Formlene på høyre side av en ligning, uten vann og H₃O⁺/OH⁻: «… → Cu²⁺(aq) + 2Ag(s)» gir Cu²⁺ og Ag. */
export function produkter(ligning: string | undefined): string[] {
  const h = ligning?.split(/→|⇌/)[1]; if (!h) return [];
  return h.split(' + ').map((s) => s.trim().replace(/^\d+(?=\D)/, '').replace(/\((?:aq|s|l|g)\)$/, '')).filter((s) => s && !/^(?:H₂O|H₃O⁺|H⁺|OH⁻|e⁻)$/.test(s));
}
/** «paret Cu+2 / Cu» → «paret Cu²⁺ / Cu» */
export const penTekst = (s: string): string => s.replace(/(?<![\p{L}\d(])((?:[A-Z][a-z]?\d*|\((?:[A-Z][a-z]?\d*)+\)\d*)+[+-]\d?)(?=[\s,.):;/]|$)/gu, (m) => formelTekst(m));

// ---------------------------------------------------------------- prøv videre

export interface Videre { /** Det som utføres, skrevet slik man ville skrevet det selv */ tekst: string; vis: string; /** Spørsmålet forsøket svarer på */ lurer: string }
interface Regel { naar: (s: Tilstand) => boolean; hva: string; vis: string; lurer: string; mL?: number; /** Høyere står først */ vekt: number }
interface Tilstand { a: Analysis; o: LabObject; k: TolkKontekst; V: number; plass: number; fast: (id: string) => boolean; metall: boolean; har: (...id: string[]) => boolean; c: (id: string) => number; gass: (id: string) => boolean; pH: number; farge: Fargekilde | null; /** Vann uten noe særlig løst i */ rent: boolean; stenger: number; koblet: boolean }
const STOFF = (m: string) => `${m} i {o}`;
export const REGLER: readonly Regel[] = [
  // Gass som nettopp er dannet, forsvinner fort
  { naar: (s) => s.gass('H2'), hva: 'hold en brennende fyrstikk over {o}', vis: 'Hold en brennende fyrstikk over glasset', lurer: 'Hvilken gass bobler det av?', vekt: 9 },
  { naar: (s) => s.gass('O2x'), hva: 'hold en glødende flis over {o}', vis: 'Hold en glødende flis over glasset', lurer: 'Hvilken gass er det?', vekt: 9 },
  { naar: (s) => s.gass('CO2'), hva: 'hold en brennende flis over {o}', vis: 'Hold en brennende flis over glasset', lurer: 'Hva gjør gassen med flammen?', vekt: 7 },
  // Tomt glass og rent vann
  { naar: (s) => s.V < 0.5 && !s.a.solids.length, hva: STOFF('50 mL eddik'), vis: '50 mL eddik', lurer: 'En svak syre fra kjøkkenet', mL: 50, vekt: 5 },
  { naar: (s) => s.V < 0.5 && !s.a.solids.length, hva: STOFF('50 mL 0,1 M kobbersulfat'), vis: '50 mL kobbersulfat', lurer: 'Blå løsning med kobberioner', mL: 50, vekt: 4 },
  { naar: (s) => s.V < 0.5 && !s.a.solids.length, hva: STOFF('50 mL vann'), vis: '50 mL vann', lurer: 'Løs noe i det', mL: 50, vekt: 3 },
  { naar: (s) => s.rent, hva: STOFF('5 g kalsiumklorid'), vis: '5 g kalsiumklorid', lurer: 'Hva skjer med temperaturen?', vekt: 5 },
  { naar: (s) => s.rent, hva: STOFF('10 g ammoniumklorid'), vis: '10 g ammoniumklorid', lurer: 'Og hva skjer med temperaturen nå?', vekt: 4 },
  { naar: (s) => s.rent, hva: STOFF('5 mL rødkålsaft'), vis: '5 mL rødkålsaft', lurer: 'Tilsett syre eller base etterpå', mL: 5, vekt: 3 },
  // Farget av en indikator: flytt pH
  { naar: (s) => !!s.farge?.indikator && s.pH < 7.5, hva: STOFF('10 mL 1 M natronlut'), vis: '10 mL natronlut', lurer: 'Skifter fargen?', mL: 10, vekt: 8 },
  { naar: (s) => (!!s.farge?.indikator || s.har('H2fenolftalein', 'H2tymolftalein')) && s.pH > 7.5, hva: STOFF('10 mL 1 M saltsyre'), vis: '10 mL saltsyre', lurer: 'Skifter fargen?', mL: 10, vekt: 8 },
  { naar: (s) => s.har('H2fenolftalein', 'H2tymolftalein') && s.pH <= 7.5, hva: STOFF('20 mL 1 M natronlut'), vis: '20 mL natronlut', lurer: 'Når skifter fargen?', mL: 20, vekt: 8 },
  // Ioner man kan påvise eller felle
  { naar: (s) => s.c('Cu+2') > 0.005 && s.pH < 7, hva: STOFF('20 mL 1 M natronlut'), vis: '20 mL natronlut', lurer: 'Blir det bunnfall?', mL: 20, vekt: 7 },
  { naar: (s) => s.c('Cu+2') > 0.005 || s.fast('Cu(OH)2'), hva: STOFF('20 mL 5 M ammoniakk'), vis: '20 mL ammoniakk', lurer: 'Hvilken farge får løsningen?', mL: 20, vekt: 6.5 },
  { naar: (s) => s.c('Cu+2') > 0.005 && !s.metall, hva: 'jernspiker i {o}', vis: 'En jernspiker', lurer: 'Hva legger seg på jernet?', vekt: 6 },
  { naar: (s) => s.fast('Cu(OH)2') && !s.o.parent, hva: 'varm opp {o}', vis: 'Varm opp glasset', lurer: 'Hvilken farge får bunnfallet?', vekt: 6.8 },
  { naar: (s) => s.c('Ag+') > 0.005, hva: STOFF('10 mL 0,1 M natriumklorid'), vis: '10 mL koksaltløsning', lurer: 'Finnes det kloridioner?', mL: 10, vekt: 7 },
  { naar: (s) => s.c('Ag+') > 0.005 && !s.metall, hva: STOFF('1 g kobber'), vis: '1 g kobber', lurer: 'Hva vokser på kobberet?', vekt: 6.5 },
  { naar: (s) => s.fast('AgCl'), hva: STOFF('20 mL 5 M ammoniakk'), vis: '20 mL ammoniakk', lurer: 'Løses bunnfallet?', mL: 20, vekt: 7 },
  { naar: (s) => s.c('Fe+3') > 0.001, hva: STOFF('1 mL 0,1 M kaliumtiocyanat'), vis: '1 mL kaliumtiocyanat', lurer: 'Den vanlige prøven på jern(III)', mL: 1, vekt: 7 },
  { naar: (s) => s.c('Fe+3') > 0.001 || s.c('Fe+2') > 0.005, hva: STOFF('20 mL 1 M natronlut'), vis: '20 mL natronlut', lurer: 'Hvilken farge får bunnfallet?', mL: 20, vekt: 6.5 },
  { naar: (s) => s.c('Fe+2') > 0.005, hva: STOFF('5 mL 0,02 M kaliumpermanganat'), vis: '5 mL kaliumpermanganat', lurer: 'Hvor blir fiolettfargen av?', mL: 5, vekt: 6 },
  { naar: (s) => s.c('Pb+2') > 0.002, hva: STOFF('10 mL 0,1 M kaliumjodid'), vis: '10 mL kaliumjodid', lurer: 'Hvilken farge får bunnfallet?', mL: 10, vekt: 7 },
  { naar: (s) => s.c('Ba+2') > 0.002, hva: STOFF('10 mL 0,1 M natriumsulfat'), vis: '10 mL natriumsulfat', lurer: 'Den vanlige prøven på barium', mL: 10, vekt: 7 },
  { naar: (s) => s.c('Ca+2') > 0.005 && s.c('CO3-2') < 1e-3, hva: STOFF('20 mL 0,5 M natriumkarbonat'), vis: '20 mL natriumkarbonat', lurer: 'Kan du lage kritt?', mL: 20, vekt: 6.5 },
  { naar: (s) => s.a.vOrg > 1 && s.a.vPolar < 0.1, hva: STOFF('20 mL vann'), vis: '20 mL vann', lurer: 'Blander de seg?', mL: 20, vekt: 6 },
  { naar: (s) => s.a.vOrg > 1 && s.a.vPolar > 1, hva: 'rist {o}', vis: 'Rist glasset', lurer: 'Blir lagene borte?', vekt: 6 },
  { naar: (s) => s.c('etanol') > 8, hva: 'tenn på etanol', vis: 'Tenn på litt etanol i en skål', lurer: 'Hvilken farge har flammen?', vekt: 6 },
  { naar: (s) => s.a.species.some((x) => x.id.startsWith('kasein') && x.c > 1e-4) && s.pH > 5.5, hva: STOFF('20 mL eddik'), vis: '20 mL eddik', lurer: 'Hva skjer med proteinene i melka?', mL: 20, vekt: 7 },
  { naar: (s) => s.c('CO3-2') + s.c('HCO3-') > 0.02 || s.fast('CaCO3') || s.fast('NaHCO3') || s.fast('Na2CO3'), hva: STOFF('20 mL 5 M saltsyre'), vis: '20 mL saltsyre', lurer: 'Hvilken gass kommer det?', mL: 20, vekt: 6.8 },
  { naar: (s) => s.c('I3-') + s.c('I2') > 1e-4 && s.c('stivelseI3-') < 1e-6, hva: STOFF('2 mL stivelsesløsning'), vis: '2 mL stivelse', lurer: 'Den vanlige prøven på jod', mL: 2, vekt: 7.5 },
  { naar: (s) => s.c('stivelseI3-') > 1e-6, hva: STOFF('20 mL 0,1 M natriumtiosulfat'), vis: '20 mL natriumtiosulfat', lurer: 'Blir fargen borte?', mL: 20, vekt: 7 },
  { naar: (s) => s.c('I-') > 0.01 && s.c('I3-') < 1e-4, hva: STOFF('10 mL klorvann'), vis: '10 mL klorvann', lurer: 'Hva blir jodidionene til?', mL: 10, vekt: 6 },
  { naar: (s) => s.c('H2O2') > 0.1, hva: STOFF('1 g brunstein'), vis: '1 g brunstein', lurer: 'Hva gjør en katalysator?', vekt: 7 },
  { naar: (s) => s.c('MnO4-') > 1e-4, hva: STOFF('20 mL 0,1 M jern(II)sulfat'), vis: '20 mL jern(II)sulfat', lurer: 'Hvor blir fiolettfargen av?', mL: 20, vekt: 6.5 },
  { naar: (s) => s.har('CrO4-2') && s.c('CrO4-2') > 1e-3, hva: STOFF('10 mL 1 M saltsyre'), vis: '10 mL saltsyre', lurer: 'Gul blir oransje?', mL: 10, vekt: 6.5 },
  { naar: (s) => s.c('Cr2O7-2') > 1e-3, hva: STOFF('20 mL 1 M natronlut'), vis: '20 mL natronlut', lurer: 'Går fargen tilbake til gul?', mL: 20, vekt: 6.5 },
  { naar: (s) => s.c('Zn+2') > 0.01 || s.c('Al+3') > 0.01 || s.c('Mg+2') > 0.02, hva: STOFF('20 mL 1 M natronlut'), vis: '20 mL natronlut', lurer: 'Kommer det bunnfall?', mL: 20, vekt: 5.5 },
  { naar: (s) => s.c('Cl-') > 0.02 && s.c('Ag+') < 1e-6 && !s.fast('AgCl'), hva: STOFF('5 mL 0,1 M sølvnitrat'), vis: '5 mL sølvnitrat', lurer: 'Den vanlige prøven på klorid', mL: 5, vekt: 4.5 },
  { naar: (s) => s.c('SO4-2') > 0.02 && !s.fast('BaSO4'), hva: STOFF('5 mL 0,1 M bariumklorid'), vis: '5 mL bariumklorid', lurer: 'Den vanlige prøven på sulfat', mL: 5, vekt: 4 },
  // Syrer og baser
  { naar: (s) => s.pH < 3.5 && s.V > 5 && !s.metall, hva: STOFF('1 g magnesium'), vis: '1 g magnesium', lurer: 'Hva bobler det av?', vekt: 6 },
  { naar: (s) => s.pH < 4 && s.V > 5, hva: STOFF('2 g natron'), vis: '2 g natron', lurer: 'Hvilken gass kommer det?', vekt: 5.8 },
  { naar: (s) => (s.pH < 5.5 || s.pH > 8.5) && s.V > 5 && !s.farge && !s.har('H2fenolftalein', 'H2tymolftalein'), hva: STOFF('3 dråper BTB'), vis: '3 dråper bromtymolblått', lurer: 'Er løsningen sur eller basisk?', vekt: 5 },
  { naar: (s) => s.pH > 13 && s.V > 5 && !s.metall, hva: STOFF('1 g aluminiumsfolie'), vis: '1 g aluminiumsfolie', lurer: 'Tåler metallet lut?', vekt: 5.5 },
  { naar: (s) => s.pH > 11 && s.V > 5 && !s.farge && !s.har('H2fenolftalein'), hva: STOFF('3 dråper fenolftalein'), vis: '3 dråper fenolftalein', lurer: 'Hvilken farge får du?', vekt: 6 },
  // Skille ting
  { naar: (s) => s.V > 5 && s.a.solids.some((x) => x.form === 'bunnfall' && x.g > 0.02) && !s.o.parent, hva: 'filtrer {o}', vis: 'Filtrer', lurer: 'Hva blir igjen i papiret?', vekt: 5 },
  { naar: (s) => s.V > 5 && s.a.konduktivitet > 5 && !s.stenger && !s.o.parent, hva: 'sett elektroder i {o}', vis: 'To elektroder', lurer: 'Leder løsningen strøm?', vekt: 3.5 },
  { naar: (s) => s.stenger > 1 && !s.koblet, hva: 'koble batteriet til elektrodene', vis: 'Koble et batteri til elektrodene', lurer: 'Hva skjer ved hver av dem?', vekt: 9 },
  { naar: (s) => s.V > 5 && s.a.konduktivitet > 0.5 && !s.k.objekter.some((x) => x.type === 'konduktivitetsmaler'), hva: 'mål ledningsevnen i {o}', vis: 'Mål ledningsevnen', lurer: 'Er det mange ioner her?', vekt: 2.5 },
];
/** Kretser: det som mangler for at noe skal skje. */
const KRETS: Partial<Record<string, Omit<Videre, 'lurer'> & { lurer: string }>> = {
  batteri: { tekst: 'koble batteriet til lyspæra', vis: 'Koble til en lyspære', lurer: 'Hvor mange ledninger trengs?' },
  lyspaere: { tekst: 'koble batteriet til lyspæra', vis: 'Koble til et batteri', lurer: 'Lyser den like godt med 9 V?' },
  elmotor: { tekst: 'koble batteriet til motoren', vis: 'Koble til et batteri', lurer: 'Hva skjer når du bytter om polene?' },
};
const STOFFID = new Map<string, string | null>();
/** Stoffet et forslag ber om å tilsette, eller null når det er noe annet man skal gjøre. */
const stoffI = (hva: string, k: TolkKontekst): string | null => { if (!STOFFID.has(hva)) STOFFID.set(hva, /^\d/.test(hva) ? k.kjemi.tolk(hva.replace(/ i \{o\}$/, '')).stoff?.id ?? null : null); return STOFFID.get(hva)!; };
/** Høyst tre ting å prøve med det som står i glasset. `gjort`: forslag som er brukt her og stoffer som er tilsatt her. */
export function proveVidere(o: LabObject, a: Analysis | null, k: TolkKontekst, v: VesselVisual | null, gjort: ReadonlySet<string> = new Set(), maks = 3): Videre[] {
  const ledninger = k.ledninger ?? [];
  if (!o.mix) { const f = KRETS[o.type]; return f && !ledninger.some((x) => x.fra === o.id || x.til === o.id) ? [f] : []; }
  if (!a) return [];
  const V = a.vPolar + a.vOrg, p = new Map(a.species.map((s) => [s.id, s.c])), g = new Map(a.gas.map((x) => [x.id, x.p])), d = k.def(o), rom = (d?.profil?.(o.storrelse ?? '')?.capacity ?? d?.kapasitet ?? 0) * 0.95 - V;
  const stenger = k.objekter.filter((x) => x.type === 'elektrode' && x.parent?.id === o.id);
  const s: Tilstand = { a, o, k, V, plass: rom, pH: a.pH ?? 7, farge: a.vPolar > 0.01 ? fargekilde(a, v) : null, c: (id) => p.get(id) ?? 0, har: (...id) => id.some((x) => (p.get(x) ?? 0) > 1e-8), fast: (id) => a.solids.some((x) => x.id === id && x.g > 0.01),
    metall: a.solids.some((x) => /^[A-Z][a-z]?$/.test(x.id) && x.g > 0.01), rent: a.vPolar > 5 && a.species.every((x) => x.id === 'H2O' || x.c < 1e-3 || BAKGRUNN.has(x.id)), stenger: stenger.length, koblet: stenger.some((x) => ledninger.some((l) => l.fra === x.id || l.til === x.id)), gass: (id) => (id === 'O2x' ? (g.get('O2') ?? 0) > 0.4 : (g.get(id) ?? 0) > (id === 'CO2' ? 0.15 : 0.05)) };
  const navn = iSetning(o, k), ut: Videre[] = [], brukt = new Set<string>();
  for (const r of REGLER.filter((x) => (x.mL ?? 0) <= rom && x.naar(s)).sort((x, y) => y.vekt - x.vekt)) {
    const tekst = r.hva.replace('{o}', navn); if (brukt.has(r.vis) || gjort.has(r.vis) || gjort.has(stoffI(r.hva, k) ?? '')) continue;
    brukt.add(r.vis); ut.push({ tekst, vis: r.vis, lurer: r.lurer }); if (ut.length >= maks) break;
  }
  return ut;
}
