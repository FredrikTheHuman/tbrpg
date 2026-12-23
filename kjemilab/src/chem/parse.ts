/**
 * Tolker fri tekst som «50 mL 0,1 M saltsyre» til et Reagens, og bygger Reagens fra skjemaverdier.
 * All tekst som returneres er ment å vises til brukeren.
 */
import type { Form, Reagens, Substance, SubstanceId } from './types.ts';
import { aqSpecies, component, substance } from './registry.ts';
import { molarMasse } from './formula.ts';
import { annetStoff } from './lesning.ts';
import { avstand, erGruppe, normaliser, sok, type Treff } from './search.ts';

// ---------------------------------------------------------------- tall og navn

/** 0.1 → '0,1'. Runder til høyst fire gjeldende siffer; `min` gir minste antall gjeldende siffer. */
export function tall(v: number, min = 1): string {
  if (v === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(v)) + 1e-9);
  if (e < -4 || e > 6) return `${tall(v / 10 ** e, min)}·10${String(e).replace(/[-\d]/g, (c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]))}`;
  let s = v.toFixed(Math.max(0, 3 - e));
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  const siffer = s.replace(/^-?0*\.?0*/, '').replace('.', '').length;
  if (siffer < min) s += (s.includes('.') ? '' : '.') + '0'.repeat(min - siffer);
  const [h, d] = s.split('.');
  return (h.length > 4 ? h.replace(/\B(?=(\d{3})+$)/g, '\u202f') : h).replace('-', '−') + (d ? ',' + d : '');
}
const stor = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const Mm = (s: Substance): number => (s.formula ? molarMasse(s.formula) : 0);
const UTEN_VANN = /-?(?:hemi|mono|di|tri|tetra|penta|heksa|hepta|okta|nona|deka|dodeka|oktadeka)hydrat$/;
const LOSNAVN: Record<SubstanceId, string> = { HCl: 'saltsyre', NH3: 'ammoniakkløsning', HBr: 'hydrobromsyre', HI: 'hydrojodsyre', HF: 'flussyre', H2S: 'hydrogensulfidvann', Cl2: 'klorvann', Br2: 'bromvann', CO2: 'karbondioksid i vann', SO2: 'svovelsyrlingløsning' };

/** Navnet slik man sier det på laben: 'saltsyre', 'kobber(II)sulfatløsning', 'natriumklorid'. */
export function navnILab(s: Substance, losning = false): string {
  if (!losning) return s.navn;
  if (LOSNAVN[s.id]) return LOSNAVN[s.id];
  return s.fase === 's' && !s.blanding ? s.navn.replace(UTEN_VANN, '').replace(/ \(vannfritt?\)$/, '') + 'løsning' : s.navn;
}

export const FORMNAVN: Record<Form, string> = {
  pulver: 'pulver', krystaller: 'krystaller', granulat: 'granulat', biter: 'biter', band: 'bånd', strimmel: 'strimler', trad: 'tråd', spon: 'spon',
  spiker: 'spiker', stang: 'stang', plate: 'plate', folie: 'folie', klump: 'klumper', bunnfall: 'bunnfall', belegg: 'belegg', fiber: 'ull',
};
/** Volumet av ett vanlig stykke (cm³) og tverrsnittet når man måler lengde (cm³ per cm). */
export const STYKKER: Partial<Record<Form, { cm3: number; perCm?: number }>> = {
  band: { cm3: 0.018, perCm: 0.006 }, strimmel: { cm3: 0.25, perCm: 0.05 }, spiker: { cm3: 0.32, perCm: 0.064 }, plate: { cm3: 0.5 }, folie: { cm3: 0.04 }, stang: { cm3: 1.96, perCm: 0.196 },
  trad: { cm3: 0.0785, perCm: 0.00785 }, biter: { cm3: 0.2 }, klump: { cm3: 0.1 }, granulat: { cm3: 0.03 }, krystaller: { cm3: 0.01 },
};
/** Ferdige løsninger som står i flere styrker (mol/L). */
const FLASKER: Record<SubstanceId, [number, SubstanceId][]> = { jodlosning: [[0.05, 'jodlosning'], [0.005, 'jodlosning-0.005']] };
const STYKKMASSE: Record<SubstanceId, number> = {
  brusetablett: 4.5, globoid: 0.59, dispril: 0.6, paracet: 0.6, potet: 5, lever: 5, anlopt_solv: 40,
  mentos: 2.7, syrenoytraliserende: 1.3, gaviscon: 1.5, hermetikkboks: 30,
};
/** Ting med kjent vekt (g): «et blylodd», «to isoporkopper», «en tikrone» (Norges Bank). */
const TING: [RegExp, number][] = [
  [/^(?:bly|fiske)?lodd(?:et)?$/, 10], [/^isoporkopp(?:en|er)?$/, 2.5], [/^(?:rustfri |stål)skje(?:en|er)?$/, 40], [/^messingskrue(?:n|r)?$/, 3],
  [/^(?:gull|gifte|sølv)ring(?:en|er)?$/, 3], [/^(?:gull|sølv)(?:kjede|smykke)(?:t|et|r|ne)?$/, 5], [/^(?:hus|dør)?nøkkel(?:en|er|ene)?$/, 8],
  [/^binders(?:en|ene)?$/, 1], [/^knappenål(?:a|en|er)?$/, 0.13], [/^(?:ti|tjue)kron(?:a|e|en|er|ing|ingen)?$/, 6.8], [/^(?:10|20)-?kron(?:a|e|en|er|ing|ingen)?$/, 6.8],
  [/^(?:en|fem)?kron(?:a|e|en|er|estykke|estykket)?$/, 7.85], [/^(?:1|5)-?kron(?:a|e|en|er|estykke|estykket)?$/, 7.85], [/^mynt(?:en|er|ene)?$/, 6.8],
  [/^(?:brus|øl)boks(?:en|er)?$/, 13], [/^blikkboks(?:en|er)?$/, 30], [/^eggeskall(?:et|ene)?$/, 5.5],
];
/** Pakninger med kjent vekt (g): «1 pose tørrgjær». */
const PAKKE: Record<SubstanceId, number> = { gjaer: 11.5, fersk_gjaer: 50, bakepulver: 5, NaHCO3: 5, sakkarose: 1000, NaCl: 1000 };
/** Romvekt (g/mL) for pulver som er mye luftigere enn 55 % av tettheten. */
const ROMVEKT: Record<SubstanceId, number> = {
  aktivtkull: 0.4, treaske: 0.5, gurkemeie: 0.6, karri: 0.5, talkum: 0.6, hagekalk: 1.2, kunstgjodsel: 1,
  'Ca(OH)2': 0.5, CaO: 0.9, MgO: 0.4, S: 0.65, ZnO: 0.6, TiO2: 0.8, CuO: 1, MnO2: 1.1, CaCO3: 1.1, Fe2O3: 0.8, 'Mg(OH)2': 0.5, 'Al(OH)3': 0.4, SiO2: 1.1,
};
/**
 * Romvekta til en skje av stoffet (g/mL). Krystaller og korn pakker seg til omtrent 55 % av tettheten, men et fint pulver holder på
 * luft mellom kornene: romvekta til pulver ligger på 0,4–1,2 g/mL nesten uansett hvor tungt stoffet er, så den er satt opp
 * for de vanligste (sikkerhetsdatablad for ZnO, TiO₂, MgO, CuO, MnO₂, CaCO₃ og Ca(OH)₂) og ellers begrenset til 0,8 g/mL.
 */
function romvekt(s: Substance, form?: Form): number {
  if (ROMVEKT[s.id]) return ROMVEKT[s.id];
  const rho = s.tetthet ?? 2, f = form ?? s.former[0];
  return f === 'pulver' || f === 'bunnfall' ? Math.min(0.55 * rho, 0.8) : 0.55 * rho;
}
const NAERMESTE: Partial<Record<Form, Form[]>> = {
  band: ['strimmel', 'plate', 'trad'], strimmel: ['band', 'plate'], plate: ['strimmel', 'band'], folie: ['plate', 'band', 'strimmel'], biter: ['granulat', 'klump', 'krystaller', 'strimmel'], granulat: ['biter', 'krystaller', 'klump'],
  klump: ['biter', 'granulat', 'krystaller'], krystaller: ['granulat', 'pulver'], spon: ['fiber', 'trad', 'granulat', 'pulver'], fiber: ['spon', 'trad'], trad: ['band', 'strimmel'], stang: ['trad', 'plate'], spiker: ['stang', 'trad', 'biter'],
};

// ---------------------------------------------------------------- løselighet og konsentrasjon

export function loselighet(s: Substance, T = 20): number | undefined {
  const k = s.aq?.s;
  if (!k?.length) return undefined;
  if (T <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (T <= k[i][0]) return k[i - 1][1] + ((k[i][1] - k[i - 1][1]) * (T - k[i - 1][0])) / (k[i][0] - k[i - 1][0]);
  return k[k.length - 1][1];
}

/** Høyeste mulige konsentrasjon (mol/L) i vann ved T °C, eller undefined når stoffet ikke løses. Anslag (±5 %). */
export function maksKonsentrasjon(s: Substance, T = 20): number | undefined {
  if (s.blanding) return undefined;
  if (!s.aq) return s.losning?.konsentrert;
  const M = Mm(s), g = loselighet(s, T);
  if (g !== undefined) return g / M / ((100 + (g / (s.tetthet ?? 2)) * (s.klasse.includes('organisk') || s.fase !== 's' ? 1 : 0.6)) / 1000);
  if (s.losning?.konsentrert) return s.losning.konsentrert;
  if (s.aq.fri) return s.fase === 'l' && s.tetthet ? (1000 * s.tetthet) / M : undefined;
  if (s.aq.logK === undefined) return undefined;
  // Tungtløselige: heltallsligningen Ksp = Π(νs)^ν, der −H+ regnes om til OH−. Protolyse er ikke tatt med.
  let lg = s.aq.logK, n = 0;
  for (const [k, v] of Object.entries(s.aq.stoich)) {
    if (k === 'H+' && v > 0) return s.fase === 'g' ? 10 ** lg : undefined;
    if (k === 'H+') { lg += 14 * v; }
    const a = Math.abs(v); lg -= a * Math.log10(a); n += a;
  }
  return 10 ** (lg / n);
}
/** Gasser som ammoniakk og klor har ikke egen oppløsningsreaksjon, bare Henry-likevekt. */
const iVann = (s: Substance) => !!s.aq || (s.fase === 'g' && (!!s.losning || [...component.values(), ...aqSpecies.values()].some((x) => x.gass === s.id)));
const lettloselig = (s: Substance) => (s.fase === 'g' && !!s.losning) || !!s.aq && (!!s.aq.fri || (maksKonsentrasjon(s) ?? 0) > 0.004);

/** Advarsel når det er bedt om en sterkere løsning enn det er mulig å lage. undefined når alt er i orden. */
export function vurderKonsentrasjon(s: Substance, M: number, T = 20): string | undefined {
  const maks = maksKonsentrasjon(s, T);
  if (maks === undefined || M <= maks * 1.04) return undefined;
  const g = loselighet(s, T), ved = `ved ${tall(T)} °C`;
  if (g !== undefined) return `${stor(s.navn)} er mettet ved omtrent ${tall(+maks.toPrecision(2))} mol/L (${tall(+g.toPrecision(3))} g per 100 g vann) ${ved}. Resten blir liggende uløst.`;
  if (s.losning?.konsentrert) return `${stor(navnILab(s, true))} fås ikke sterkere enn ${tall(s.losning.konsentrert)} mol/L.`;
  if (s.aq?.fri) return `Ren ${s.navn} er ${tall(+maks.toPrecision(3))} mol/L, så ${tall(M)} mol/L er ikke mulig.`;
  return `${stor(s.navn)} er tungtløselig: en mettet løsning er bare ${tall(+maks.toPrecision(2))} mol/L ${ved}. Resten blir liggende uløst.`;
}

const TYPISK: Record<SubstanceId, number> = { HCl: 1, H2SO4: 1, HNO3: 1, NaOH: 1, KOH: 1, NH3: 2, etansyre: 1, metansyre: 23.4, H2O2: 0.88 };
/** Konsentrasjonen vi velger når brukeren ikke har oppgitt noen. */
function typisk(s: Substance): number {
  const v = s.losning?.vanlige ?? [];
  if (TYPISK[s.id]) return TYPISK[s.id];
  if (v.length) return v.includes(0.1) ? 0.1 : v[0];
  return Math.min(0.1, +((maksKonsentrasjon(s) ?? 1) / 2).toPrecision(1));
}

/** Volumprosent → masseprosent for etanol ved 20 °C (OIML). */
const ETANOL: [number, number][] = [[0, 0], [10, 8.01], [20, 16.21], [30, 24.61], [40, 33.3], [50, 42.43], [60, 52.09], [70, 62.39], [80, 73.48], [90, 85.66], [95, 92.41], [96, 93.84], [98, 96.82], [100, 100]];
export function volTilMasseprosent(s: Substance, v: number): number {
  if (v >= 100) return 100;
  if (s.id === 'etanol') { const i = Math.max(1, ETANOL.findIndex(([x]) => x >= v)), [a, b] = [ETANOL[i - 1], ETANOL[i]]; return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]); }
  const m = v * (s.tetthet ?? 1); return (100 * m) / (m + (100 - v) * 0.998);
}
const VOLUMPROSENT = new Set(['etanol', 'metanol', 'propan-1-ol', 'propan-2-ol', 'propanon', 'glyserol', 'etan-1,2-diol']);

// ---------------------------------------------------------------- fra skjema til Reagens

export type Mengdetype = 'losning' | 'masse' | 'volum' | 'gass' | 'draper' | 'stykk' | 'lengde';
export interface Mengdevalg {
  /** Meningsfulle måter å ta ut stoffet på, den vanligste først. */
  typer: Mengdetype[];
  former: Form[];
  /** Konsentrasjoner å velge mellom, og taket ved 20 °C (mol/L). */
  vanlige?: number[]; konsentrert?: number; maksM?: number; merknad?: string;
  /** Rimelig utgangspunkt for skjemaet. */
  standard: Skjema;
}
export interface Skjema {
  sub: SubstanceId;
  mL?: number; g?: number; mol?: number; drops?: number; stk?: number; cm?: number;
  /** Løst i så mye vann (mL), i motsetning til løst TIL et volum. */
  vannmL?: number;
  M?: number; pst?: number; /** pst er volumprosent */ vol?: boolean;
  som?: 'ren' | 'losning' | 'konsentrert' | 'fortynnet' | 'mettet' | 'gass';
  form?: Form; T?: number;
}
export interface Bygd { reagens?: Reagens; feil?: string; advarsel?: string; tolkning: string }

export function mengdetyper(id: SubstanceId): Mengdevalg {
  const s = substance.get(id);
  if (!s) throw new Error(`Ukjent stoff: ${id}`);
  const t: Mengdetype[] = [], bl = s.blanding, vaeskebl = bl?.per === 'L', ind = s.klasse.includes('indikator');
  if (vaeskebl && ind) t.push('draper', 'volum');
  else if (vaeskebl) t.push('volum', 'draper', 'masse');
  else if (bl) t.push('masse', ...(STYKKMASSE[id] ? ['stykk' as const] : []));
  else {
    const los = lettloselig(s) && s.id !== 'H2O' && (!!s.losning || s.fase !== 'l');
    if (s.fase === 'g') { if (s.losning) t.push('losning'); t.push('gass', 'masse'); if (los && !s.losning) t.push('losning'); }
    else if (s.fase === 'l') { if (los) t.push('losning'); t.push('volum', 'draper', 'masse'); }
    else {
      const metall = s.klasse.includes('metall');
      if (los && s.losning && !metall) t.push('losning', 'masse'); else { t.push('masse'); if (los && !metall) t.push('losning'); }
      if (s.former.some((f) => STYKKER[f]?.perCm)) t.push('lengde');
      if (s.former.some((f) => STYKKER[f] && f !== 'krystaller')) t.push('stykk');
    }
    if (t.includes('losning') && !t.includes('draper')) t.push('draper');
  }
  const maks = maksKonsentrasjon(s), standard: Skjema = { sub: id };
  if (t[0] === 'draper') standard.drops = 3;
  else if (t[0] === 'losning') { standard.mL = 50; standard.M = typisk(s); }
  else if (t[0] === 'masse') { standard.g = 1; if (s.former[0]) standard.form = s.former[0]; }
  else standard.mL = 50;
  return {
    typer: t, former: [...s.former], standard,
    ...(t.includes('losning') ? { vanlige: s.losning?.vanlige ?? [0.1, 0.5, 1].filter((v) => maks === undefined || v <= maks), konsentrert: s.losning?.konsentrert, maksM: maks, merknad: s.losning?.merknad } : {}),
  };
}

const kan = (s: Substance, g: number, form?: Form): Pick<Reagens, 'g' | 'form'> => ({ g: +g.toPrecision(3), ...(form ? { form } : {}) });

/** Bygger et Reagens av skjemaverdier, med kontroll og en setning som bekrefter hva det er. `navn` er navnet brukeren skrev. */
export function lagReagens(k: Skjema, navn?: string): Bygd {
  const s = substance.get(k.sub);
  if (!s) return { feil: `Fant ikke stoffet «${k.sub}».`, tolkning: '' };
  const obs: string[] = [], feil = (f: string): Bygd => ({ feil: f, tolkning: '' }), M_ = Mm(s), T = k.T ?? 20, bl = s.blanding;
  for (const v of [k.mL, k.g, k.mol, k.drops, k.stk, k.cm, k.vannmL, k.M, k.pst]) if (v !== undefined && !(v > 0)) return feil('Mengden og konsentrasjonen må være større enn null.');
  if ((k.mL ?? 0) > 5000 || (k.vannmL ?? 0) > 5000) return feil('Så mye får ikke plass på benken. Bruk høyst 5 L.');
  if ((k.g ?? 0) > 5000) return feil('Så mye får ikke plass på benken. Bruk høyst 5 kg.');
  if (k.pst !== undefined && k.pst > 100) return feil('Prosenten kan ikke være over 100.');
  if (k.T !== undefined && (k.T < -80 || k.T > 300)) return feil('Temperaturen må være mellom −80 og 300 °C.');
  const r: Reagens = { sub: s.id };
  if (k.T !== undefined && Math.abs(k.T - 20) > 0.05) r.T = k.T;

  // Form
  let form = k.form;
  if (s.fase === 's' && s.former.length) {
    if (form && !s.former.includes(form) && !s.flate?.[form]) {
      const ny = NAERMESTE[form]?.find((f) => s.former.includes(f)) ?? s.former[0];
      if (!(form === 'biter' && ny === 'granulat')) obs.push(`${stor(s.navn)} finnes ikke som ${FORMNAVN[form]} i skapet. Bruker ${FORMNAVN[ny]}.`); form = ny;
    }
    form ??= (k.stk !== undefined && s.former.find((f) => STYKKER[f] && f !== 'krystaller')) || (k.cm !== undefined && s.former.find((f) => STYKKER[f]?.perCm)) || s.former[0];
  } else form = undefined;

  // Is tas ut som isbiter ved 0 °C. En isbit er ca. 15 g.
  if (s.id === 'H2O' && k.form) {
    if ((k.T ?? 0) > 0) return feil('Is kan ikke være varmere enn 0 °C.');
    const g = k.g ?? (k.mol !== undefined ? k.mol * M_ : k.mL !== undefined ? k.mL * 0.917 : k.stk !== undefined ? k.stk * 15 : 0);
    if (!g) return feil('Oppgi hvor mye is du vil ha, for eksempel «50 g is» eller «3 isbiter».');
    const T = k.T ?? 0;
    return { reagens: { sub: 'H2O', g: +g.toPrecision(3), form: 'biter', T }, tolkning: `${k.stk !== undefined ? `${tall(k.stk)} ${k.stk === 1 ? 'isbit' : 'isbiter'}, ca. ${tall(+g.toPrecision(3))} g` : `${tall(+g.toPrecision(3))} g is`}, ${tall(T)} °C` };
  }

  const ferdig = (hoved: string, hale = ''): Bygd => {
    const T = r.T ?? s.hylleT, grader = T !== undefined ? `, ${tall(T)} °C` : '';
    return { reagens: r, tolkning: `${hoved}${hale}${grader}`, ...(obs.length ? { advarsel: obs.join(' ') } : {}) };
  };
  const mengde = () => (k.drops !== undefined ? `${tall(k.drops)} ${k.drops === 1 ? 'dråpe' : 'dråper'}` : k.mL !== undefined ? (k.mL >= 1000 ? `${tall(k.mL / 1000)} L` : `${tall(k.mL)} mL`) : '');
  const vaeske = k.drops !== undefined ? { drops: Math.max(1, Math.round(k.drops)) } : k.mL !== undefined ? { mL: k.mL } : null;
  const visGram = (g: number) => (g < 0.0995 ? `${tall(+(g * 1000).toPrecision(3))} mg` : `${tall(+g.toPrecision(3))} g`);
  const uv = s.navn.replace(UTEN_VANN, ''), kjent = navn && ![s.navn, uv].some((x) => normaliser(x) === normaliser(navn)) && !/ \(/.test(s.navn) ? navn : undefined;

  // Ferdige blandinger
  if (bl) {
    if (k.M !== undefined || k.pst !== undefined) obs.push(`${stor(s.navn)} er en ferdig vare, så konsentrasjonen kan ikke velges.`);
    if (k.stk !== undefined && STYKKMASSE[s.id]) { r.g = +(k.stk * STYKKMASSE[s.id]).toPrecision(4); return ferdig(`${tall(k.stk)} ${/tablett/.test(s.navn) ? (k.stk === 1 ? s.navn : s.navn.replace('tablett', 'tabletter')) : `stk. ${navn ?? s.navn}`} (${tall(r.g)} g)`); }
    if (vaeske && bl.per === '100g') return feil(`${stor(s.navn)} er et fast stoff. Oppgi mengden i gram.`);
    if (vaeske) { Object.assign(r, vaeske); return ferdig(`${mengde()} ${s.navn}`); }
    if (k.g !== undefined) { r.g = k.g; return ferdig(`${visGram(k.g)} ${s.navn}`); }
    return feil(bl.per === 'L' ? `Oppgi hvor mye ${s.navn} du vil ha, for eksempel ${s.klasse.includes('indikator') ? '«3 dråper»' : '«50 mL»'}.` : `Oppgi hvor mange gram ${s.navn} du vil ha.`);
  }

  // Avklar hva slags løsning det er snakk om
  let { M, pst } = k, gram = k.g, mol = k.mol, mL = k.mL;
  const harMengde = vaeske || gram !== undefined || mol !== undefined || k.stk !== undefined || k.cm !== undefined;
  if (!harMengde) {
    const v = mengdetyper(s.id).typer[0];
    return feil(`Hvor mye? Skriv for eksempel «${v === 'losning' ? `50 mL ${tall(k.M ?? typisk(s))} mol/L ${s.fase === 's' ? s.navn.replace(UTEN_VANN, '') : navnILab(s, true)}` : v === 'masse' ? `5 g ${s.navn}` : v === 'draper' ? `3 dråper ${s.navn}` : `50 mL ${s.navn}`}».`);
  }
  const loses = iVann(s) && (lettloselig(s) || (s.fase !== 's' && !!s.aq)), somLosn = kjent && s.fase === 's' && (s.klasse.includes('organisk') || /syre$/.test(kjent)) ? `${kjent}${/^[A-ZÆØÅ]{2,}$/.test(kjent) ? '-' : ''}løsning` : navnILab(s, true);
  const ulos = () => feil(s.fase === 'g' && iVann(s) ? `${stor(s.navn)} tas ut som gass. Oppgi volumet i mL uten konsentrasjon.` : s.aq ? `${stor(s.navn)} er tungtløselig i vann. Oppgi mengden i gram i stedet.` : `${stor(s.navn)} løses ikke i vann. Oppgi mengden i ${s.fase === 's' ? 'gram' : 'mL'} uten konsentrasjon.`);

  if (gram !== undefined && k.vannmL !== undefined) {
    if (!s.aq) return ulos();
    const m = gram + k.vannmL * 0.998; r.pst = +((100 * gram) / m).toPrecision(5); r.g = +m.toPrecision(5);
    const g = loselighet(s, T); if (g !== undefined && (100 * gram) / (k.vannmL * 0.998) > g * 1.04) obs.push(`Bare ${tall(+((g * k.vannmL * 0.998) / 100).toPrecision(2))} g løser seg i ${tall(k.vannmL)} mL vann ved ${tall(T)} °C. Resten blir liggende uløst.`);
    return ferdig(`${visGram(gram)} ${s.navn} løst i ${tall(k.vannmL)} mL vann`);
  }
  if (k.vannmL !== undefined && M === undefined && mL !== undefined && s.fase === 'l') {
    const m = mL * (s.tetthet ?? 1) + k.vannmL * 0.998; r.pst = +((100 * mL * (s.tetthet ?? 1)) / m).toPrecision(5); r.g = +m.toPrecision(5);
    return ferdig(`${mengde()} ${s.navn} blandet med ${tall(k.vannmL)} mL vann`);
  }

  if (M === undefined && pst === undefined && k.som !== 'ren' && k.som !== 'gass') {
    if (k.som === 'mettet' && s.id !== 'H2O') {
      const g = loselighet(s, T);
      if (g !== undefined && !(s.fase === 'g')) { if (!vaeske) return feil('Oppgi volumet av den mettede løsningen, for eksempel «50 mL».'); r.pst = +((100 * g) / (100 + g)).toPrecision(4); Object.assign(r, vaeske); return ferdig(`${mengde()} mettet ${somLosn}`, `, ca. ${tall(+(maksKonsentrasjon(s, T) ?? 0).toPrecision(2))} mol/L`); }
      M = maksKonsentrasjon(s, T); if (M === undefined || M < 1e-7) return ulos();
      M = +M.toPrecision(2);
    } else if (k.som === 'konsentrert') {
      if (s.losning?.konsentrert) M = s.losning.konsentrert;
      else if (s.fase === 'l') { /* ren væske er det sterkeste som finnes */ }
      else return lagReagens({ ...k, som: 'mettet' }, navn);
    } else if (k.som === 'fortynnet') {
      const v = (s.losning?.vanlige ?? []).filter((x) => x <= 2); M = v.includes(1) ? 1 : v.includes(0.1) ? 0.1 : v[0] ?? 1;
      if (!s.aq) return ulos();
      obs.push(`Bruker ${tall(M)} mol/L som fortynnet.`);
    } else if (vaeske && gram === undefined && mol === undefined && s.id !== 'H2O') {
      const syreBase = !!s.losning && (s.klasse.includes('syre') || s.klasse.includes('base') || s.id === 'H2O2');
      if (s.fase === 's' || (s.fase === 'g' && (s.losning || k.som === 'losning' || k.drops !== undefined)) || (s.fase === 'l' && (syreBase || k.som === 'losning'))) {
        if (!loses) return ulos();
        M = typisk(s); obs.push(`Konsentrasjonen var ikke oppgitt. Bruker ${tall(M)} mol/L.`);
      }
    } else if (gram !== undefined && s.fase === 'g' && s.losning?.konsentrert && k.som === 'losning') M = s.losning.konsentrert;
  }

  if (pst !== undefined) {
    if (!s.aq && !s.losning) return ulos();
    const vol = k.vol ?? (s.fase === 'l' && VOLUMPROSENT.has(s.id)), m = vol ? volTilMasseprosent(s, pst) : pst;
    const g = loselighet(s, T), maksP = g !== undefined ? (100 * g) / (100 + g) : undefined;
    if (maksP !== undefined && m > maksP * 1.02 && s.fase !== 'g') obs.push(`En mettet løsning er bare ${tall(+maksP.toPrecision(2))} masseprosent ved ${tall(T)} °C. Resten blir liggende uløst.`);
    if (s.losning?.konsentrert && s.fase === 'g' && m > (105 * s.losning.konsentrert * M_) / 1000 / (s.id === 'HCl' ? 1.18 : s.id === 'NH3' ? 0.91 : 1)) return feil(`${stor(somLosn)} fås ikke sterkere enn ${tall(s.losning.konsentrert)} mol/L.`);
    if (m < 99.99) r.pst = +m.toPrecision(4);
    if (vaeske) Object.assign(r, vaeske); else if (gram !== undefined) r.g = gram; else return feil('Oppgi volum eller masse av løsningen, for eksempel «50 mL».');
    return ferdig(`${vaeske ? mengde() : visGram(gram!)} ${s.fase === 'l' ? s.navn : somLosn}`, `, ${tall(pst)} ${vol ? 'volumprosent' : 'masseprosent'}`);
  }

  if (M !== undefined) {
    if (!s.aq && !s.losning) return ulos();
    const adv = vurderKonsentrasjon(s, M, T);
    if (adv && (!s.aq || s.aq.fri || s.fase !== 's') && loselighet(s) === undefined) return feil(adv);
    if (adv) obs.push(adv);
    r.M = M;
    const hale = `, ${tall(M, 2)} mol/L`;
    if (vaeske) { Object.assign(r, vaeske); return ferdig(`${mengde()} ${s.fase === 'l' && kjent && /syre/.test(kjent) ? kjent : somLosn}`, hale); }
    if (gram !== undefined && s.fase === 'g') { r.g = gram; return ferdig(`${visGram(gram)} ${somLosn}`, hale); }
    const n = mol ?? (gram ?? 0) / M_;
    if (!(n > 0)) return feil('Oppgi volum, masse eller stoffmengde sammen med konsentrasjonen.');
    r.mol = +n.toPrecision(5);
    return ferdig(`${mol !== undefined ? visMol(mol) : visGram(gram!)} ${s.navn} løst til ${tall(+((1000 * n) / M).toPrecision(3))} mL`, hale);
  }

  // Oppgitt stoffmengde eller masse løst til et volum
  if (mL !== undefined && (gram !== undefined || mol !== undefined)) {
    if (!s.aq) return ulos();
    const n = mol ?? gram! / M_; M = (1000 * n) / mL; const adv = vurderKonsentrasjon(s, M, T);
    if (adv && loselighet(s) === undefined && s.fase !== 's') return feil(adv);
    if (adv) obs.push(adv);
    r.M = +M.toPrecision(5); r.mL = mL;
    return ferdig(`${gram !== undefined ? visGram(gram) : visMol(mol!)} ${s.navn} løst til ${mengde()}`, `, ${tall(+M.toPrecision(3), 2)} mol/L`);
  }

  // Rent stoff
  const sagt = form && kjent && new RegExp(`${FORMNAVN[form].replace(/er$/, '')}\\w*$`).test(kjent), biter = [...(kjent ? [s.navn] : []), ...(form && !sagt ? [FORMNAVN[form]] : [])];
  const kalt = s.id === 'H2O' ? navn ?? s.navn : (kjent ?? s.navn) + (biter.length ? ` (${biter.join(', ')})` : '');
  if (k.stk !== undefined || k.cm !== undefined) {
    const st = form && STYKKER[form];
    if (!st || s.fase !== 's' || (k.cm !== undefined && !st.perCm)) return feil(`Oppgi mengden ${s.navn} i ${s.fase === 's' ? 'gram' : 'mL'}.`);
    const rho = s.tetthet ?? 2, g = k.cm !== undefined ? k.cm * st.perCm! * rho : k.stk! * st.cm3 * rho;
    Object.assign(r, kan(s, g, form));
    return ferdig(k.cm !== undefined ? `${tall(k.cm)} cm ${s.navn}${form === 'band' || form === 'trad' ? FORMNAVN[form] : ` (${FORMNAVN[form!]})`}` : `${tall(k.stk!)} stk. ${s.navn} (${FORMNAVN[form!]})`, `, ca. ${visGram(+g.toPrecision(2))}`);
  }
  if (gram !== undefined) { Object.assign(r, form ? { g: gram, form } : { g: gram }); return ferdig(`${visGram(gram)} ${kalt}`); }
  if (mol !== undefined) { Object.assign(r, form ? { mol, form } : { mol }); return ferdig(`${visMol(mol)} ${kalt}`, `, ${visGram(mol * M_)}`); }
  if (s.fase === 's') return ulos();
  if (s.fase === 'g' && k.drops !== undefined) return feil(`${stor(s.navn)} er en gass. Oppgi volumet i mL.`);
  Object.assign(r, vaeske);
  return ferdig(`${mengde()} ${kjent ? kalt : s.navn}${s.fase === 'g' ? ' (gass)' : ''}`);
}
const visMol = (n: number) => (n < 0.0995 ? `${tall(+(n * 1000).toPrecision(3))} mmol` : `${tall(+n.toPrecision(3))} mol`);

// ---------------------------------------------------------------- fri tekst

export interface Tolkning {
  reagens?: Reagens;
  stoff?: Substance;
  /** Beholderen som er nevnt: 'begerglass 1'. */
  maal?: string;
  /** Samme mengde av andre stoffer det kan være ment, eller vanlige mengder når mengden mangler. */
  alternativer: Reagens[];
  forslag: Treff[];
  feil?: string;
  advarsel?: string;
  /** Setning som bekrefter hva som er forstått. */
  tolkning: string;
  mol?: number;
  gram?: number;
  /** Tekst som ikke ble brukt. */
  rest?: string;
}

const NUM = String.raw`((?:(?<![A-Za-zæøå)\d.,])\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?!\d)|(?<![A-Za-z\d.,])\d+)(?:[.,]\d+)?(?:\s?[·*x×]\s?10\s?\^?\s?[-−]?\d+|e[-+]?\d+)?|(?<![\d.,])(?:\d+ )?\d+\/\d+)`;
const SLUTT = String.raw`(?![A-Za-zæøåÆØÅ0-9])`;
const VOLUM: [RegExp, number][] = [[/^(?:ml|milliliter|cm\^?3|ccm|cc|kubikk|kubikkcentimeter)$/i, 1], [/^(?:cl|centiliter)$/i, 10], [/^(?:dl|desiliter|desi)$/i, 100], [/^(?:l|liter|dm\^?3)$/i, 1000], [/^(?:[μµu]l|mikroliter)$/i, 0.001]];
const MASSE: [RegExp, number][] = [[/^(?:g|gr|gram)$/i, 1], [/^(?:mg|milligram)$/i, 1e-3], [/^(?:kg|kilo|kilogram)$/i, 1000], [/^(?:hg|hekto)$/i, 100], [/^(?:[μµu]g|mikrogram)$/i, 1e-6]];
const MOL: [RegExp, number][] = [[/^mol$/i, 1], [/^(?:mmol|millimol)$/i, 1e-3], [/^(?:[μµu]mol|mikromol)$/i, 1e-6]];
const enhet = (l: [RegExp, number][], u: string) => l.find(([re]) => re.test(u))?.[1] ?? 1;
const RE_VOL = 'ml|milliliter|cm\\^?3|ccm|cc|kubikk|cl|centiliter|dl|desiliter|desi|liter|dm\\^?3|l|[μµu]l|mikroliter';
const RE_MASSE = 'gram|gr|g|mg|milligram|kilogram|kilo|kg|hg|[μµu]g|mikrogram';
const PER_L = String.raw`\s*(?:\/|per |pr\.? ?|·|\*| )?\s*(?:l(?:iter)?|dm\^?3|dm)(?:\^?\s?[-−]\s?[13])?`;

/** '1 000,5', '1,2·10⁻³', '1/2' → tall. */
function les(t: string): number {
  const b = t.match(/^(?:(\d+) )?(\d+)\/(\d+)$/);
  if (b) return +(b[1] ?? 0) + +b[2] / +b[3];
  return +t.replace(/[ \u00a0\u202f]/g, '').replace(',', '.').replace('−', '-').replace(/[·*x×]10\^?/, 'e');
}

/** 'en teskje', '2 teskjeer', '3 spatelspisser'. */
function skjenavn(o: string, n: number): string {
  const e = /^ts/.test(o) || /^teskje/.test(o) ? 'teskje' : /^ss/.test(o) || /^spiseskje/.test(o) ? 'spiseskje' : /^kly/.test(o) ? 'klype' : /^kniv/.test(o) ? 'knivsodd' : /^spatelspiss/.test(o) ? 'spatelspiss' : /pipette/.test(o) ? 'pipette' : /^skvett/.test(o) ? 'skvett' : /^neve|^hånd/.test(o) ? 'neve' : 'spatel';
  return n === 1 ? `en ${e}` : n === 0.5 ? `en halv ${e}` : n < 1 ? `${tall(n)} ${e}` : `${tall(n)} ${e}${e === 'klype' || e === 'pipette' || e === 'neve' ? 'r' : 'er'}`;
}

const TALLORD: Record<string, string> = { 'en halv': '0,5', 'et halvt': '0,5', halv: '0,5', halvannen: '1,5', 'et par': '2', 'noen få': '3', noen: '3', en: '1', ei: '1', ett: '1', et: '1', to: '2', tre: '3', fire: '4', fem: '5', seks: '6', sju: '7', syv: '7', åtte: '8', ni: '9', ti: '10', femten: '15', tjue: '20', tretti: '30', førti: '40', femti: '50', hundre: '100' };
const STYKKORD = String.raw`[a-zæøå]*(?:bit(?:er)?|spik(?:er|re|rer)|tråd(?:er)?|bånd|strim(?:mel|ler)|tablett(?:er)?|stang|stenger|stav(?:er)?|plater?|klump(?:er)?|korn)`;
const RE_TALLORD = new RegExp(String.raw`(?<![\wæøå])(?<!(?:^|\s)(?:i|oppi|nedi|på|til)\s+)(${Object.keys(TALLORD).join('|')})\s+(?=(?:kopp|glass (?!\d)|dråp|drop|ml|milli|cl|dl|desi|kubikk|liter|gram|mg|mol|mmol|teskje|spiseskje|ts|ss|spatel|klype|knivsodd|pipette|skje|skvett|neve|håndfull|pose|pakke|pk|boks|flaske|stk|stykk|liten |stor |${STYKKORD})(?![\wæøå]*\d))`, 'gi');

const FORMORD: [RegExp, Form][] = [
  [/(?:fil)?spon(?:en|er)?$/, 'spon'], [/(?<!k)ull(?:en)?$/, 'fiber'], [/(?:bånd|baand)(?:et)?$/, 'band'], [/tråd(?:er|en)?$/, 'trad'], [/spik(?:er|re|rer|eren)$/, 'spiker'], [/folie(?:n|r|t|biter)?$/, 'folie'], [/(?:blikk|plate)(?:n|r|t|biter)?$/, 'plate'],
  [/strim(?:mel|ler)$/, 'strimmel'], [/(?:stang|stenger|stav(?:er)?|elektroder?)$/, 'stang'], [/(?:pulver(?:et)?|støv(?:et)?|pulverisert)$/, 'pulver'], [/(?:granulat(?:er|et)?|korn|granuler(?:t|te)|perler|pellets)$/, 'granulat'],
  [/krystall(?:er|en)?$/, 'krystaller'], [/klump(?:er|en)?$/, 'klump'], [/bit(?:er|en)?$/, 'biter'],
];
const BEHOLDER = String.raw`(?:(?:stort?|lite|liten|det|den)\s+)*(?:begerglass|beger|erlenmeyerkolbe|erlenmeyer|rundkolbe|målekolbe|kolbe|reagensrør|reagensglass|målesylinder|måleglass|byrette|dråpetrakt|skilletrakt|petriskål|krystallisasjonsskål|porselensskål|inndampingsskål|skål|digel|urglass|gassflaske|vaskeflaske|sugeflaske|flaske|kalorimeter|u-rør|rør|kar|boks|kopp|glass)(?:et|en|n|a)?(?:\s*(?:nr\.?|nummer)?\s*(?:\d+|[a-f])(?![\wæøå]))?`;
const FYLL = /(?<![\wæøå(-])(?:av|med|litt|noe|ca\.?|cirka|omtrent|omlag|tilsett|tilsatt|hell|ha|ta|legg|drypp|bland|sammen|på|ved|og|som|er|ferdig|vandig|konsentrasjon(?:en)?|styrke|temperatur|lag|gi|meg|jeg|vil|vær|så|snill|takk|skal|trenger|the|of|løst|oppløst|i|til|en|et|ei|stk\.?|stykker|stykk)(?![\wæøå(-])/gi;

/** Leser én mengde og ett stoff ut av teksten. */
export function tolk(q: string): Tolkning {
  const flere = del(q);
  if (flere.length > 1) { const a = tolkEn(flere[0]); return { ...a, rest: flere.slice(1).join(' og '), advarsel: [a.advarsel, 'Ta ett stoff om gangen. Bare det første er tatt med.'].filter(Boolean).join(' ') }; }
  return tolkEn(q);
}
/** «50 mL 1 M saltsyre og 2 g sink» → én tolkning per stoff. */
export const tolkFlere = (q: string): Tolkning[] => del(q).map(tolkEn);

const RE_MENGDE = new RegExp(String.raw`${NUM}\s*(?:${RE_VOL}|${RE_MASSE}|m?mol|dråper?|biter?|cm|stk)${SLUTT}`, 'i');
function del(q: string): string[] {
  const d = q.split(/\s+(?:og|pluss|\+|samt)\s+|\s*[;\n]\s*|,\s+(?=\d)/).filter((x) => x.trim());
  return d.length > 1 && d.every((x) => RE_MENGDE.test(x) && /[a-zæøå]{3}|[A-Z]/.test(x.replace(RE_MENGDE, '').replace(/mol\/l|M\b/i, ''))) ? d : [q];
}

function tolkEn(q: string): Tolkning {
  const tomt = (feil: string, mer: Partial<Tolkning> = {}): Tolkning => ({ alternativer: [], forslag: [], tolkning: '', feil, ...mer });
  let t = ' ' + q.replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').normalize('NFKC').replace(/⁄/g, '/').replace(/[«»"“”?!]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  t = t.replace(/(?<![\wæøå])isvann(?![\wæøå])/i, 'iskaldt vann').replace(/(?<![\wæøå])(varmt|koke|kaldt)vann(?![\wæøå])/i, (_, o) => `${/^koke/i.test(o) ? 'kokende' : o} vann`)
    .replace(/(?<=[a-zæøå]) (I{1,3}|IV|V|VI{1,2}) (?=[a-zæøå]{4})/g, '($1) ').replace(/(?<=[a-zæøå]{4}) (I{1,2})(?=\s)/g, (_, o) => ' ' + o.length);
  const is = /(?<![\wæøå])(?:knust\s+is|is(?:bit|terning|klump)?(?:er|en|ene)?)(?![\wæøå])/i;
  const erIs = is.test(t); if (erIs) t = t.replace(is, 'vann').replace(/(\d)\s+vann(?=\s*$)/, '$1 stk vann');
  if (!t.trim()) return tomt('Skriv hva du vil ha, for eksempel «50 mL 0,1 mol/L saltsyre» eller «5 g natriumklorid».');
  t = t.replace(/(\d\s?(?:mM|M|ml|mL|g|mg|mol\/[lL]|%))(?=\d)/g, '$1 ').replace(RE_TALLORD, (_, o) => TALLORD[o.toLowerCase()] + ' ');
  /** Henter ut et mønster og fjerner det fra teksten. */
  const ta = (re: RegExp | string, flagg = 'i'): RegExpMatchArray | null => {
    const m = t.match(typeof re === 'string' ? new RegExp(re, flagg) : re);
    if (m) t = t.slice(0, m.index) + ' ' + t.slice(m.index! + m[0].length);
    return m;
  };
  const k: Omit<Skjema, 'sub'> = {};
  let maal: string | undefined, m: RegExpMatchArray | null, skje: { mL: number; navn: string } | undefined, gL: number | undefined;

  if (new RegExp(String.raw`(?:^|\s)[-−]\s?${NUM}\s*(?:${RE_VOL}|${RE_MASSE}|m?mol|dråper?|M)${SLUTT}`, 'i').test(t)) return tomt('Mengden og konsentrasjonen må være større enn null.');

  // Beholder og løsemiddel
  if ((m = ta(String.raw`\s(?:oppi|nedi|over i|ned i|opp i|i|til|på)\s+(?:et\s+|en\s+|ei\s+)?(${BEHOLDER})(?=\s|[.,]|$)`))) maal = m[1].replace(/\s+/g, ' ').replace(/^(?:det|den)\s+/i, '').trim().toLowerCase();
  if ((m = ta(String.raw`\s(?:(?:opp)?løst\s+)?(?:i|med|og)\s+${NUM}\s*(${RE_VOL})\s+(?:destillert |ionebyttet |rent |kaldt |varmt )?(?:vann|h2o)${SLUTT}`))) k.vannmL = les(m[1]) * enhet(VOLUM, m[2]);
  else if (ta(String.raw`\s(?:(?:opp)?løst\s+)?i\s+(?:destillert |ionebyttet )?vann${SLUTT}`)) k.som = 'losning';
  ta(String.raw`\s(?:løst )?i\s+(?:etanol|sprit|alkohol)${SLUTT}`);

  // Temperatur
  if ((m = ta(String.raw`([-−]?)${NUM}\s*(?:°\s*c?|º\s*c?|grader(?:\s*c(?:elsius)?)?|celsius|C(?!-))${SLUTT}`, ''))) k.T = (m[1] ? -1 : 1) * les(m[2]);
  else if ((m = ta(String.raw`([-−]?)${NUM}\s*(?:°\s*c|grader(?:\s*c(?:elsius)?)?|celsius)${SLUTT}`))) k.T = (m[1] ? -1 : 1) * les(m[2]);
  else if ((m = ta(String.raw`${NUM}\s*K${SLUTT}`, ''))) k.T = les(m[1]) - 273.15;
  const temp = ta(/(?<![\wæøå])(kokende|kokvarmt?|glovarmt?|varmt?|varme|lunkent?|iskaldt?|kaldt?|romtemperert)(?![\wæøå])/i);
  if (temp && k.T === undefined) { const o = temp[1].toLowerCase(); k.T = /^kok/.test(o) ? 98 : /^glo/.test(o) ? 80 : /^var/.test(o) ? 60 : /^lun/.test(o) ? 37 : /^is/.test(o) ? 1 : /^kal/.test(o) ? 5 : 20; }

  // Konsentrasjon
  let mm: RegExpMatchArray | null;
  if ((m = ta(String.raw`${NUM}\s*(mmol|millimol|[μµu]mol|mol)${PER_L}${SLUTT}`))) k.M = les(m[1]) * enhet(MOL, m[2]);
  else if ((m = ta(String.raw`${NUM}\s*-?(?:molar|mola?rt?)${SLUTT}`))) k.M = les(m[1]);
  else if ((m = ta(String.raw`${NUM}\s*([mμµu]?)M${SLUTT}`, ''))) k.M = les(m[1]) * (m[2] === 'm' ? 1e-3 : m[2] ? 1e-6 : 1);
  else if ((m = ta(String.raw`${NUM}\s*(mg|g)\s*\/\s*(ml|l|dl|liter|100\s*ml|100\s*g)${SLUTT}`))) gL = (les(m[1]) * (m[2].toLowerCase() === 'mg' ? 1e-3 : 1) * 1000) / (/^ml$/i.test(m[3]) ? 1 : /^d|^100/i.test(m[3]) ? 100 : 1000);
  else if ((m = ta(String.raw`${NUM}\s*ppm${SLUTT}`))) gL = les(m[1]) / 1000;
  if ((mm = ta(String.raw`${NUM}\s*(vol(?:um)?\.?\s*-?\s*%|vol(?:um)?\s*-?prosent|(?:masse|vekt|m)\.?\s*-?\s*%|(?:masse|vekt)prosent|%|prosent|‰)\s*(\(?(?:v\/v|m\/m|w\/w|w\/v|m\/v)\)?)?`))) {
    k.pst = les(mm[1]) * (mm[2] === '‰' ? 0.1 : 1);
    if (/^vol/i.test(mm[2]) || /v\/v/i.test(mm[3] ?? '')) k.vol = true; else if (/^(?:masse|vekt|m)/i.test(mm[2]) || /[mw]\/[mw]/i.test(mm[3] ?? '')) k.vol = false;
    if (/[mw]\/v/i.test(mm[3] ?? '')) { gL = k.pst * 10; delete k.pst; }
  }

  // Mengde
  const mengder: string[] = [];
  if ((m = ta(String.raw`${NUM}\s*(?:dråper?|draper?|dråp|drops?|drp|dr\.?)${SLUTT}`))) { k.drops = les(m[1]); mengder.push(m[0]); }
  if ((m = ta(String.raw`${NUM}\s*(mmol|millimol|[μµu]mol|mikromol|mol)${SLUTT}`))) { k.mol = les(m[1]) * enhet(MOL, m[2]); mengder.push(m[0]); }
  if ((m = ta(String.raw`${NUM}\s*(${RE_VOL})${SLUTT}`))) { k.mL = les(m[1]) * enhet(VOLUM, m[2]); mengder.push(m[0]); }
  if ((m = ta(String.raw`${NUM}\s*(${RE_MASSE})${SLUTT}`))) { k.g = les(m[1]) * enhet(MASSE, m[2]); mengder.push(m[0]); }
  if ((m = ta(String.raw`${NUM}\s*(cm|centimeter|mm|millimeter)${SLUTT}`))) k.cm = les(m[1]) * (/^m/i.test(m[2]) ? 0.1 : 1);
  if ((m = ta(String.raw`(?:${NUM}\s*|(?<![\wæøå]))(spatelspiss(?:er)?|knivsodd(?:er)?|klyper?|teskje(?:er)?|ts\.?|spiseskje(?:er)?|ss\.?|spatel(?:er|skje)?|pipetter?|engangspipetter?|skvett(?:er)?|never?|håndfull(?:er)?)${SLUTT}`))) {
    const o = m[2].toLowerCase(), n = m[1] ? les(m[1]) : 1;
    skje = { mL: n * (/^spatelspiss|^kniv/.test(o) ? 0.08 : /^kly/.test(o) ? 0.35 : /^spatel/.test(o) ? 0.5 : /^t/.test(o) ? 5 : /pipette/.test(o) ? 3 : /^skvett/.test(o) ? 20 : /^neve|^hånd/.test(o) ? 50 : 15), navn: skjenavn(o, n) };
  }
  // Et drikkeglass og en kopp rommer omtrent 2 dl, en brusboks 0,33 L og en brusflaske 0,5 L
  if (k.mL === undefined && k.g === undefined && !skje && (m = ta(String.raw`${NUM}\s*(kopp(?:er)?|glass|boks(?:er)?|flaske(?:r)?)\s+(?:med\s+|av\s+)?(?=[a-zæøå]{2})`))) {
    const o = m[2].toLowerCase(); k.mL = les(m[1]) * (/^boks/.test(o) ? 330 : /^flask/.test(o) ? 500 : 200);
  }
  let pakke: number | undefined;
  if ((m = ta(String.raw`(?:${NUM}\s*)?(?:poser?|pakker?|pk\.?|pakning(?:er)?)\s+(?:med\s+)?(?=[a-zæøå]{2})`))) pakke = m[1] ? les(m[1]) : 1;
  if ((m = ta(String.raw`${NUM}\s*(?:stk\.?|stykker|stykk|(?:knust\s+)?tablett(?:er)?(?=\s+[a-zæøå]))${SLUTT}`))) { k.stk = les(m[1]); if (/tablett/i.test(m[0])) t = t.replace(/(?<![\wæøå])(aspirin|acetylsalisylsyre)(?![\wæøå])/i, 'globoid').replace(/(?<![\wæøå])paracetamol(?![\wæøå])/i, 'paracet'); }
  const knust = !!ta(/(?<![\wæøå])(?:fin)?(?:knust|malt|pulverisert|støtt)e?(?![\wæøå])/i), etStykke = /^\s*(?:en|ei|et|ett)\s/i.test(t);

  // Tilstand og form skrevet som egne ord
  const ord = (re: string) => !!ta(String.raw`(?<![\wæøå])(?:${re})(?![\wæøå])`);
  if (ord('kons(?:entrert|\\.)?')) k.som = 'konsentrert';
  if (ord('mettet')) k.som = 'mettet';
  if (ord('fortynnet|fort\\.')) k.som = 'fortynnet';
  if (ord('rent?|absolutt|100 %')) k.som ??= 'ren';
  if (ta(/\((?:aq|l|s|g)\)/i)?.[0].toLowerCase() === '(aq)' || ord('vandig')) k.som ??= 'losning';
  if (ord('(?:opp)?løsning(?:en)?')) k.som ??= 'losning';
  if (ord('fast|tørt?')) k.som ??= 'ren';
  const smeltet = ord('smeltet|smelte|flytende');
  for (const [re, f] of FORMORD) if (ta(new RegExp(String.raw`(?<=\s)(?:${re.source.replace(/\$$/, '')})(?=\s)`, 'i'))) { k.form = f; break; }

  if (new RegExp(String.raw`${NUM}\s*(?:${RE_VOL}|${RE_MASSE}|m?mol|dråper?)${SLUTT}`, 'i').test(t) || new RegExp(String.raw`${NUM}\s*M${SLUTT}`).test(t)) return tomt('Det står to mengder av samme slag. Skriv bare én.', { maal });

  // Resten er navnet. Et tall uten enhet foran navnet er antall stykker eller en glemt enhet.
  const raa = t.replace(/\s+/g, ' ').trim();
  let navn = t.replace(FYLL, ' ').replace(/(^|\s)[.,:;-]+(?=\s|$)/g, ' ').replace(/[\s,.:]+$/g, '').replace(/^[\s,.:]+/, '').replace(/\s+/g, ' ').trim();
  if (!/[a-zæøå]/i.test(navn) && (/(?<![\wæøå])Ca(?![\wæøå.])/.test(t) || /^\s*ca\s*$/i.test(q))) navn = 'Ca'; // «5 g Ca» er kalsium, ikke cirka
  if (knust) k.form ??= 'pulver';
  let losTall: number | undefined;
  const harMengde = () => k.mL !== undefined || k.g !== undefined || k.mol !== undefined || k.drops !== undefined || k.cm !== undefined || k.stk !== undefined || skje !== undefined || pakke !== undefined;
  if ((m = navn.match(/^(\d+(?:[.,]\d+)?)\s+(?=[a-zæøåA-Z])(.*)$/)) && !(sok(navn, 1)[0]?.poeng > 985)) { losTall = les(m[1]); navn = m[2]; }
  else if ((m = navn.match(/^(.*[a-zæøå)A-Z\d])\s+(\d+(?:[.,]\d+)?)$/)) && !(sok(navn, 1)[0]?.poeng > 985)) { losTall = les(m[2]); navn = m[1]; }
  if (k.M === undefined && losTall === undefined && (m = navn.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s?m(?=\s|$)/))) { k.M = les(m[1]); navn = navn.replace(m[0], ' ').trim(); }
  if (/^[\d.,\s]*$/.test(navn)) return tomt(harMengde() ? 'Hvilket stoff? Skriv navnet eller formelen, for eksempel «50 mL saltsyre».' : 'Forsto ikke dette. Skriv mengde og stoff, for eksempel «5 g natriumklorid».', { maal });

  const f = finn(navn, k, (k.mL !== undefined || k.drops !== undefined) && k.M === undefined && gL === undefined && k.g === undefined);
  if (f.gruppe) return tomt(`«${stor(navn)}» er et ord for mange stoffer. Skriv hvilket, for eksempel ${[...f.avvist!].sort((a, b) => +b.stoff.navn.includes(navn.toLowerCase()) - +a.stoff.navn.includes(navn.toLowerCase())).slice(0, 2).map((x) => `«${x.stoff.navn}»`).join(' eller ')}.`, { maal, rest: navn, forslag: f.avvist!.slice(0, 5) });
  // Det nærmeste treffet er et forslag, ikke svaret
  if (!f.treff.length) return tomt(`Fant ikke «${raa}». Sjekk skrivemåten, eller prøv formelen.`, { maal, rest: navn, ...(f.avvist && navn.length > 2 ? { forslag: f.avvist.slice(0, 5) } : {}) });
  const s = f.treff[0].stoff, forslag = f.treff.slice(1, 6);
  if (f.som && (k.som === undefined || f.som === 'gass')) k.som = f.som;
  if (f.form) k.form ??= f.form;
  if (erIs && s.id === 'H2O') { k.form = 'biter'; delete k.som; }
  // «en potetbit», «et blylodd», «2 Globoid»
  const ting = TING.find(([re]) => re.test(navn.toLowerCase()))?.[1];
  if (!harMengde() && (STYKKMASSE[s.id] || ting) && (losTall !== undefined || etStykke)) { losTall ??= 1; if (!STYKKMASSE[s.id]) { k.g = +(losTall * ting!).toPrecision(3); losTall = undefined; } }
  else if (ting && k.stk !== undefined && !STYKKMASSE[s.id] && k.g === undefined) { k.g = k.stk * ting; delete k.stk; }
  if (losTall !== undefined && !harMengde()) {
    if (k.form && STYKKER[k.form] && s.fase === 's' && Number.isInteger(losTall) || STYKKMASSE[s.id]) k.stk = losTall;
    else return tomt(`Mangler enhet etter ${tall(losTall)}. Mener du ${s.fase === 's' && k.M === undefined ? `${tall(losTall)} g eller ${tall(losTall)} mL` : `${tall(losTall)} mL`}?`, { maal, stoff: s, forslag, alternativer: [lagReagens({ sub: s.id, ...k, ...(s.fase === 's' && k.M === undefined ? { g: losTall } : { mL: losTall }) }).reagens].filter((x) => !!x) });
  }
  const bygg = (id: SubstanceId, navn?: string): Bygd => {
    const x = substance.get(id)!, kk: Skjema = { sub: id, ...k };
    if (gL !== undefined) { if (!x.formula) return { feil: `${stor(x.navn)} er en ferdig vare, så konsentrasjonen kan ikke velges.`, tolkning: '' }; kk.M = +(gL / molarMasse(x.formula)).toPrecision(4); }
    if (pakke !== undefined && !(k.g || k.mL || k.drops || k.mol || skje)) {
      const g = PAKKE[x.id];
      if (g === undefined) return { feil: `${stor(x.navn)} selges ikke i pakker her. Oppgi mengden i ${x.fase === 's' ? 'gram' : 'mL'}.`, tolkning: '' };
      kk.g = +(pakke * g).toPrecision(3);
      const b = lagReagens(kk, navn); return b.reagens ? { ...b, tolkning: `${tall(pakke)} ${pakke === 1 ? 'pose' : 'poser'} ${x.navn}, ${tall(kk.g)} g` } : b;
    }
    if (skje && !(k.g || k.mL || k.drops || k.mol)) {
      if (x.fase === 's') {
        if (/pipette/.test(skje.navn)) return { feil: `${stor(x.navn)} er et fast stoff. Oppgi mengden i gram.`, tolkning: '' };
        kk.g = +(skje.mL * romvekt(x, k.form)).toPrecision(2);
        const b = lagReagens(kk, navn); return b.reagens ? { ...b, tolkning: `${skje.navn} ${x.navn}, ca. ${tall(kk.g)} g` } : b;
      }
      if (skje.mL < 3) return { feil: `${stor(x.navn)} er ${x.fase === 'g' ? 'en gass' : 'en væske'}. Oppgi volumet i mL${x.fase === 'g' ? '' : ' eller dråper'}.`, tolkning: '' };
      kk.mL = skje.mL;
    }
    return lagReagens(kk, navn);
  };
  // Prosent på flasker med fast styrke velger riktig vare: 7 % eddik, 35 % eddik, 96 % etanol
  if (smeltet && s.fase === 's' && s.smp !== undefined) k.T ??= Math.round(s.smp + 10);
  let id = s.id;
  if (smeltet && substance.has(`${s.id}_flytende`)) id = `${s.id}_flytende`;
  // Gram av en ferdig løsning er det rene stoffet: «0,1 g dimetylglyoksim» er pulveret, ikke 0,1 g av etanolløsningen
  if (s.blanding && (k.M !== undefined || (k.g !== undefined && s.blanding.per === 'L') || k.form === 'pulver' || k.form === 'krystaller' || k.som === 'ren') && substance.has(`${s.id}_pulver`)) id = `${s.id}_pulver`;
  const flaske = k.M !== undefined && FLASKER[s.id]?.find(([M]) => Math.abs(M / k.M! - 1) < 0.25);
  if (flaske) { id = flaske[1]; delete k.M; }
  if (s.blanding && k.pst !== undefined) {
    if (/^eddik/.test(s.id)) { if (k.pst > 12 && Math.abs(k.pst - 35) <= 5) id = 'eddikessens'; else if (Math.abs(k.pst - 7) > 1.5) id = 'etansyre'; }
    if (!(/^eddik/.test(s.id) && id === 'etansyre')) delete k.pst;
  }
  const stoff = substance.get(id) ?? s, b = bygg(stoff.id, f.brukt);
  const alternativer: Reagens[] = [];
  if (b.reagens) { for (const a of f.treff.slice(1)) if (a.stoff.id !== stoff.id && !(a.stoff.id.endsWith('_pulver') && !k.g && !k.mol) && a.poeng > Math.max(600, f.treff[0].poeng - 130) && alternativer.length < 5) { const r = bygg(a.stoff.id).reagens; if (r) alternativer.push(r); } }
  else if (!harMengde()) alternativer.push(...standardmengder(stoff, k));
  if (!b.reagens) return { stoff, maal, alternativer, forslag, feil: b.feil, tolkning: '' };
  const usikker = f.treff[0].likhet < 860 ? `Leste «${navn}» som ${stoff.navn}.` : '';
  const { mol, gram } = stoffmengde(stoff, b.reagens);
  return {
    reagens: b.reagens, stoff, maal, alternativer, forslag, tolkning: b.tolkning + (maal ? ` i ${maal}` : ''),
    ...(usikker || b.advarsel ? { advarsel: [usikker, b.advarsel].filter(Boolean).join(' ') } : {}), ...(mol !== undefined ? { mol, gram } : {}),
  };
}

/** Finner stoffet, og skiller ut form og tilstand som er bygd inn i ordet: 'magnesiumbånd', 'kobbersulfatløsning'. */
function finn(navn: string, k: Omit<Skjema, 'sub'>, somVaeske: boolean): { treff: Treff[]; form?: Form; som?: Skjema['som']; brukt?: string; /** Nærmeste treff når det ikke var likt nok. */ avvist?: Treff[]; gruppe?: boolean } {
  const brukt = (t: Treff[], n: string) => (t[0]?.poeng > 985 && t[0].via && (/^[A-Z]{3,}$/.test(t[0].via) || !/\d|^[A-Z][a-z]?[A-Z(]/.test(t[0].via)) && normaliser(t[0].via) !== normaliser(t[0].stoff.formula) && normaliser(t[0].via) === normaliser(n) ? t[0].via : undefined);
  const toerr = /(?<![\wæøå])vannfritt?(?![\wæøå])/i.test(navn);
  if (toerr) navn = navn.replace(/(?<![\wæøå])vannfritt?(?![\wæøå])/i, '').trim();
  if (/^co\(oh\)[23]$/.test(navn)) navn = 'Co(OH)' + navn.slice(-1); // ikke (COOH)₂
  if (/^gips$/i.test(navn)) navn = 'brent gips'; // gipsen i posen er brent gips, som stivner med vann
  let treff = sok(navn, 12), form: Form | undefined, som: Skjema['som'];
  const lav = navn.toLowerCase(), beste = () => treff[0]?.poeng ?? 0;
  // «3 dråper stivelse» er flasken med stivelsesløsning når den finnes
  if (somVaeske && treff[0]?.stoff.fase === 's') for (const e of ['løsning', 'sløsning', 'vann']) { const v = sok(navn + e, 3).filter((x) => x.stoff.blanding?.per === 'L'); if (v[0]?.poeng > 985) { treff = [v[0], ...treff]; return { treff, brukt: undefined }; } }
  for (const [re, f] of FORMORD) if (re.test(lav)) {
    form = f;
    const rest = lav.replace(re, '').replace(/[\s-]+$/, '');
    if (rest.length > 1) for (const r of [rest, rest.replace(/s$/, ''), rest.replace(/e$/, '')]) { const v = sok(r, 12); if ((v[0]?.poeng ?? 0) > beste() + 5) { treff = v; navn = r; } }
    break;
  }
  const los = lav.match(/^(.{2,}?)[\s-]?(?:opp)?løsning(?:en)?$/), gass = lav.match(/^(.{2,}?)[\s-]?gass(?:en)?$/);
  if (los) for (const r of [los[1], los[1].replace(/s$/, '')]) { const v = sok(r, 12); if (v[0]?.poeng > beste() + 5) { treff = v; som = 'losning'; navn = r; } }
  if (gass) { const v = sok(gass[1], 12).filter((x) => x.stoff.fase === 'g'); if (v[0]?.poeng > beste() + 5 || treff[0]?.stoff.fase === 'g') { som = 'gass'; if (v[0]?.poeng > beste()) { treff = v; navn = gass[1]; } } }
  if (/^hydrogenklorid$|^hydrogenbromid$/.test(lav) && k.M === undefined && k.pst === undefined) som = 'gass';
  if (/^iseddik$/.test(lav)) som = 'ren';
  if (/.vann$/.test(lav) && treff[0] && !treff[0].stoff.blanding && treff[0].stoff.id !== 'H2O') som = 'losning';
  // Saltvann med oppgitt styrke er koksalt i vann, ikke sjøvann
  if (treff[0]?.stoff.id === 'sjovann' && /^saltvann(?:sløsning)?$/.test(lav) && (k.M !== undefined || k.pst !== undefined || k.som)) { treff = sok('natriumklorid', 12); if (!k.som) som = 'losning'; }
  if (toerr) treff = [...treff.filter((x) => !/hydrat$/.test(x.stoff.navn)), ...treff.filter((x) => /hydrat$/.test(x.stoff.navn))];
  let avvist: Treff[] | undefined;
  if (treff[0] && (treff[0].poeng < (navn.length < 3 ? 900 : navn.length < 5 ? 600 : 400) || (treff[0].likhet < 860 && !ligner(navn, treff[0].stoff)))) { avvist = treff; treff = []; } // «te» er ikke starten på tein
  if (treff[0]?.likhet <= 900 && erGruppe(navn)) return { treff: [], avvist: treff, gruppe: true }; // «oksid» er ikke vann
  return { treff, form, som, brukt: brukt(treff, navn), avvist };
}

/** Er det skrevne ordet et halvferdig navn eller en liten skrivefeil? «saft» er ikke salt, og «tran» er ikke starten på trans-butendisyre. */
function ligner(navn: string, s: Substance): boolean {
  if (/^(?:klor|jod|brom|fluor|oks|hydroks|sulf|nitr|karbid)id$|^(?:hydrogen)?(?:sulf|karbon|nitr|fosf|klor|acet|sitr|oksal)(?:at|itt)$/i.test(navn.trim())) return false; // mange salter heter dette
  if (/\s/.test(navn.trim())) return true;
  const n = normaliser(navn), maks = n.length >= 8 ? 2 : n.length >= 5 ? 1 : 0;
  for (const x of [s.navn, ...s.trivial, ...s.synonymer, s.id]) for (const y of [x, x.replace(/\s*\([^)]*\)/g, ''), x.replace(UTEN_VANN, '')]) {
    const k = normaliser(y);
    if ((n.length >= 5 && k.startsWith(n) && n.length >= 0.6 * k.length) || (n.length >= 5 && k.endsWith(n) && n.length >= 0.45 * k.length)) return true;
    if (maks && !annetStoff(n, k) && (avstand(n, k, maks) <= maks || (n.length >= (k.length > n.length / 0.6 ? 8 : 6) && avstand(n, k.slice(0, n.length), 1) <= 1))) return true;
    if (/\s|-|\//.test(y) && y.split(/[\s/-]+/).some((o) => { const d = normaliser(o); return !/^(?:cis|trans|orto|meta|para|sek|tert|iso)$/.test(n) && (d === n || n.length >= 5 && d.startsWith(n) && n.length >= 0.6 * d.length); })) return true;
  }
  return false;
}

/** Vanlige uttak, vist når brukeren bare har skrevet navnet. */
export function standardmengder(s: Substance, k: Partial<Skjema> = {}): Reagens[] {
  const v = mengdetyper(s.id), ut: Skjema[] = [], b = { ...k, sub: s.id };
  if (v.typer[0] === 'losning') for (const M of k.M ? [k.M] : (v.vanlige ?? []).slice(0, 4)) ut.push({ ...b, mL: 50, M });
  else if (v.typer[0] === 'draper') ut.push({ ...b, drops: 3 }, { ...b, drops: 10 });
  else if (v.typer[0] === 'masse') ut.push({ ...b, g: 1 }, { ...b, g: 5 });
  else ut.push({ ...b, mL: 10 }, { ...b, mL: 50 }, { ...b, mL: 100 });
  if (v.typer[0] === 'losning' && v.typer.includes('masse') && s.fase === 's') ut.push({ sub: s.id, g: 5 });
  return ut.map((x) => lagReagens(x).reagens).filter((r) => !!r);
}

/** Stoffmengde og masse av stoffet i et Reagens. Tomt for ferdige blandinger. */
export function stoffmengde(s: Substance, r: Reagens): { mol?: number; gram?: number } {
  if (s.blanding || !s.formula) return {};
  const M = Mm(s), V = r.mL ?? (r.drops !== undefined ? r.drops * 0.05 : undefined);
  let n = r.mol;
  if (n === undefined && r.M !== undefined && V !== undefined) n = (r.M * V) / 1000;
  if (n === undefined && r.g !== undefined && r.M === undefined) n = (r.g * (r.pst ?? 100)) / 100 / M;
  if (n === undefined && V !== undefined && r.M === undefined && r.pst === undefined) n = s.fase === 'g' ? V / 1000 / (0.082057 * (273.15 + (r.T ?? 20))) : (V * (s.tetthet ?? 1)) / M;
  return n === undefined ? {} : { mol: n, gram: n * M };
}
