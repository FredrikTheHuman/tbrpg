/**
 * Tolker fri tekst som «50 mL 0,1 M saltsyre» til et Reagens, og bygger Reagens fra skjemaverdier.
 * All tekst som returneres er ment å vises til brukeren.
 */
import type { Form, Reagens, Substance, SubstanceId } from './types.ts';
import { aqSpecies, component, substance } from './registry.ts';
import { molarMasse } from './formula.ts';
import { enhetIvaeske, lesKar, lesMaal, pakkevekt, RE_KAR, RE_MAAL, skrivOmMengder } from './mengdeord.ts';
import { FORMORD, FRA_SJOEN, slaaOpp, type Oppslag } from './oppslag.ts';
import { erVelformet } from './navneregler.ts';
import { erGruppe, normaliser, sok, type Treff } from './search.ts';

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
const LOSNAVN: Record<SubstanceId, string> = { HCl: 'saltsyre', NH3: 'ammoniakkløsning', HBr: 'hydrobromsyre', HI: 'hydrojodsyre', HF: 'flussyre', H2S: 'hydrogensulfidvann', Cl2: 'klorvann', Br2: 'bromvann', CO2: 'karbondioksid i vann', SO2: 'svovelsyrlingløsning', O2: 'oksygenvann' };

/** Navnet slik man sier det på laben: 'saltsyre', 'kobber(II)sulfatløsning', 'natriumklorid'. */
export function navnILab(s: Substance, losning = false): string {
  if (!losning) return s.navn;
  if (LOSNAVN[s.id]) return LOSNAVN[s.id];
  return s.fase === 's' && !s.blanding ? s.navn.replace(UTEN_VANN, '').replace(/ \(vannfritt?\)$/, '').replace(/[A-ZÆØÅ]{2,}$/, '$&-') + 'løsning' : s.navn;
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
/** Ferdige løsninger som står i flere styrker (mol/L). Jod løses knapt i rent vann, så «0,1 M jod» er flasken med kaliumjodid. */
const JOD: [number, SubstanceId][] = [[0.1, 'jodlosning-0.1'], [0.05, 'jodlosning'], [0.005, 'jodlosning-0.005']];
const FLASKER: Record<SubstanceId, [number, SubstanceId][]> = { jodlosning: JOD, 'jodlosning-0.1': JOD, 'jodlosning-0.005': JOD, I2: JOD };
const STYKKMASSE: Record<SubstanceId, number> = {
  K: 0.07, Na: 0.15, Li: 0.05, Cs: 0.05, Rb: 0.05, brusetablett: 4.5, globoid: 0.59, dispril: 0.6, paracet: 0.6, potet: 100, agurk: 350, lever: 5, anlopt_solv: 40,
  mentos: 2.7, syrenoytraliserende: 1.3, gaviscon: 1.5, hermetikkboks: 30,
};
const stykkmasse = (s: Substance): number | undefined => s.stykk ?? STYKKMASSE[s.id];
/** Ting med kjent vekt (g), og formen de har: «et blylodd», «to isoporkopper», «en tikrone» (Norges Bank). */
const TING: [RegExp, number, Form?][] = [
  [/^(?:bly|fiske)?lodd(?:et)?$/, 10], [/^isoporkopp(?:en|er)?$/, 2.5], [/^(?:rustfri |stål)skje(?:en|er)?$/, 40], [/^messingskrue(?:n|r)?$/, 3],
  [/^(?:gull|gifte|sølv)ring(?:en|er)?$/, 3], [/^(?:gull|sølv)(?:kjede|smykke)(?:t|et|r|ne)?$/, 5], [/^(?:hus|dør)?nøkkel(?:en|er|ene)?$/, 8],
  [/^binders(?:en|ene)?$/, 1, 'trad'], [/^knappenål(?:a|en|er)?$/, 0.13, 'trad'], [/^(?:ti|10)-?kron(?:a|e|en|er|ing|ingen|inger|estykke|estykket)?$/, 6.8], [/^(?:tjue|20)-?kron(?:a|e|en|er|ing|ingen|inger|estykke|estykket)?$/, 9.9],
  [/^(?:fem|5)-?kron(?:a|e|en|er|ing|ingen|inger|estykke|estykket)?$/, 7.85], [/^(?:(?:en|ett|1)-?)?kron(?:a|e|en|er|ing|ingen|inger|estykke|estykket)?$/, 4.35], [/^mynt(?:en|er|ene)?$/, 6.8], [/^(?:femti|50-?)øring(?:en|er)?$/, 3.6], [/^(?:melke)?tann(?:a|en)?$|^tenner$/, 1], [/^(?:kylling)?(?:bein|knokkel)(?:et)?$/, 10], [/^hårstrå(?:et)?$/, 0.001],
  [/^(?:brus|øl|cola)boks(?:en|er)?$/, 13], [/^blikkboks(?:en|er)?$/, 30], [/^eggeskall(?:et|ene)?$/, 5.5, 'plate'],
  [/^(?:jern|stål|kobber)?spik(?:er|re|rer|eren|rene)$/, 2.5], [/^stearinlys(?:et)?$/, 50], [/^grillkull(?:et|ene|a)?$/, 30], [/^fyrstikk(?:er|en)?$/, 0.15], [/^(?:plast|bære)poser?$/, 5], [/^gaff(?:el|elen|ler)$/, 45], [/^kniv(?:en|er)?$/, 60],
  [/mynt(?:en|er)?$/, 6.8], [/(?:skrue|mutter|bolt|nagle)(?:n|r|en|er)?$/, 3], [/(?:gryte|panne|kjele|kanne)(?:n|r)?$/, 500], [/.(?:rør|skje|gaffel|kopp|barre)(?:en|et|er|n)?$/, 40],
];
/** Romvekt (g/mL) for pulver som er mye luftigere enn 55 % av tettheten. */
const ROMVEKT: Record<SubstanceId, number> = {
  aktivtkull: 0.4, treaske: 0.5, gurkemeie: 0.6, karri: 0.5, talkum: 0.6, hagekalk: 1.2, kunstgjodsel: 1,
  'Ca(OH)2': 0.5, CaO: 0.9, MgO: 0.4, S: 0.65, ZnO: 0.6, TiO2: 0.8, CuO: 1, MnO2: 1.1, CaCO3: 1.1, Fe2O3: 0.8, 'Mg(OH)2': 0.5, 'Al(OH)3': 0.4, SiO2: 1.5, stivelse: 0.65, NaHCO3: 1, Na2CO3: 1, bakepulver: 0.8,
};
/**
 * Romvekta til en skje av stoffet (g/mL). Krystaller og korn pakker seg til omtrent 55 % av tettheten, men et fint pulver holder på
 * luft mellom kornene: romvekta til pulver ligger på 0,4–1,2 g/mL nesten uansett hvor tungt stoffet er, så den er satt opp
 * for de vanligste (sikkerhetsdatablad for ZnO, TiO₂, MgO, CuO, MnO₂, CaCO₃ og Ca(OH)₂) og ellers begrenset til 0,8 g/mL.
 */
function romvekt(s: Substance, form?: Form): number {
  const kjent = s.romvekt ?? ROMVEKT[s.id]; if (kjent) return kjent;
  const rho = s.tetthet ?? 2, f = form ?? hylleform(s);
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

/** Slik stoffet står på hylla. «Bunnfall» først i lista er formen det får når det felles i et glass. */
export const hylleform = (s: Substance): Form | undefined => s.former.find((f) => f !== 'bunnfall') ?? s.former[0];

const TYPISK: Record<SubstanceId, number> = { HCl: 1, H2SO4: 1, HNO3: 1, NaOH: 1, KOH: 1, NH3: 2, etansyre: 1, metansyre: 23.4, H2O2: 0.88, /* mettet ved 1 atm rent oksygen og 20 °C */ O2: 0.0013 };
/** Konsentrasjonen vi velger når brukeren ikke har oppgitt noen. */
function typisk(s: Substance): number {
  const v = s.losning?.vanlige ?? [];
  if (TYPISK[s.id]) return TYPISK[s.id];
  const maks = maksKonsentrasjon(s) ?? Infinity, loses = v.filter((x) => x <= maks); // en løsning som er valgt for brukeren, skal være klar
  if (loses.length) return loses.includes(0.1) ? 0.1 : loses[0];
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
  /** «En liten bit» veier en tredel av en vanlig bit, og «en stor bit» det tredobbelte. */
  stor?: number;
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
  else if (bl) t.push('masse', ...(stykkmasse(s) ? ['stykk' as const] : []));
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
  else if (t[0] === 'masse') { standard.g = 1; if (s.former[0]) standard.form = hylleform(s); }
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
      const ny = NAERMESTE[form]?.find((f) => s.former.includes(f)) ?? hylleform(s)!;
      if (!(form === 'biter' && ny === 'granulat')) obs.push(`${stor(s.navn)} finnes ikke som ${FORMNAVN[form]} i skapet. Bruker ${FORMNAVN[ny]}.`); form = ny;
    }
    form ??= (k.stk !== undefined && s.former.find((f) => STYKKER[f] && f !== 'krystaller')) || (k.cm !== undefined && s.former.find((f) => STYKKER[f]?.perCm)) || hylleform(s);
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
    const stk = stykkmasse(s); if (k.stk !== undefined && stk) { r.g = +(k.stk * stk * (k.stor ?? 1)).toPrecision(3); return ferdig(`${tall(k.stk)} ${/tablett/.test(s.navn) ? (k.stk === 1 ? s.navn : s.navn.replace('tablett', 'tabletter')) : `stk. ${navn ?? s.navn}`} (${tall(r.g)} g)`); }
    if (k.mL !== undefined && bl.per === '100g') { r.g = +(k.mL * romvekt(s, form)).toPrecision(2); return ferdig(`${mengde()} ${s.navn} (${tall(r.g)} g)`); }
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
    // «5 g saltsyre» er løsningen på flasken, ikke 5 g hydrogenklorid
    else if (gram !== undefined && s.fase === 'g' && s.losning && !k.stk && !/^hydrogen|gass|oksid|[A-Z]/.test(navn ?? s.navn)) return lagReagens({ ...k, g: undefined, mL: gram }, navn);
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
    const rho = s.tetthet ?? 2, g = k.cm !== undefined ? k.cm * st.perCm! * rho : k.stk! * (k.stor ?? 1) * ((/^(?:K|Na|Li|Cs|Rb)$/.test(s.id) ? stykkmasse(s) : s.stykk) ?? (s.klasse.includes('husholdning') && /^(?:biter|klump)$/.test(form ?? '') ? 3 : st.cm3 * rho)); // en bit ost er en munnfull
   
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
  /** Uten mengde: navnet rett skrevet, og om det sier at stoffet er fast («pellets», «vannfri») eller løst («kobbersulfatløsning»). */
  navn?: string; fast?: boolean; losning?: boolean;
  /** Et stoff laben kjenner, men ikke har. `feil` sier hvorfor, og `forslag` er det nærmeste. */
  savnet?: boolean;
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

const TALLORD: Record<string, string> = { 'en halv': '0,5', 'et halvt': '0,5', halv: '0,5', halvannen: '1,5', 'et par': '2', 'noen få': '3', noen: '3', en: '1', ei: '1', ett: '1', et: '1', to: '2', tre: '3', fire: '4', fem: '5', seks: '6', sju: '7', syv: '7', åtte: '8', ni: '9', ti: '10', femten: '15', tjue: '20', tretti: '30', førti: '40', femti: '50', hundre: '100' };
/** Hele ordet er et tall: «to sitroner», «halv sitron». */
const RE_TALL_FORAN = new RegExp(`^(${Object.keys(TALLORD).filter((x) => !/^(?:en|et|ei|ett)$/.test(x)).join('|')})\\s+(.+)$`, 'i');
const STYKKORD = String.raw`[a-zæøå]*(?:bit(?:er)?|spik(?:er|re|rer)|tråd(?:er)?|bånd|strim(?:mel|ler)|tablett(?:er)?|stang|stenger|stav(?:er)?|plater?|klump(?:er)?|krystall(?:er)?|korn)`;
const RE_TALLORD = new RegExp(String.raw`(?<![\wæøå])(?<!(?:^|\s)(?:i|oppi|nedi|på|til)\s+)(${Object.keys(TALLORD).join('|')})\s+(?=(?:glass (?!\d)|(?:${RE_KAR}|${RE_MAAL})(?![\wæøå])|dråp|drop|ml|milli|cl|dl|desi|kubikk|liter|gram|mg|kilo|kg|hekto|hg|mol|mmol|pose|pakke|pk|tube|eske|stk|stykk(?:e|er)?(?![\wæøå])|skive|ark |blad |egg|banan|eple|liten |stor |strøk|topp|is(?:bit|terning)|${STYKKORD})(?![\wæøå]*\d))`, 'gi');

const BEHOLDER = String.raw`(?:(?:stort?|lite|liten|det|den)\s+)*(?:begerglass|beger|erlenmeyerkolbe|erlenmeyer|rundkolbe|målekolbe|kolbe|reagensrør|reagensglass|målesylinder|måleglass|byrette|dråpetrakt|skilletrakt|petriskål|krystallisasjonsskål|porselensskål|inndampingsskål|skål|digel|urglass|gassflaske|vaskeflaske|sugeflaske|flaske|kalorimeter|u-rør|rør|kar|boks|kopp|glass)(?:et|en|n|a)?(?:\s*(?:nr\.?|nummer)?\s*(?:\d+|[a-f])(?![\wæøå]))?`;
const FYLL = /(?<![\wæøå(-])(?:av|med|litt|litegrann|noe|masse|mye|mer|ca\.?|cirka|omtrent|omlag|tilsett|tilsatt|hell|ha|ta|legg|drypp|bland|sammen|på|ved|og|som|er|ferdig|vandig|konsentrasjon(?:en)?|styrke|temperatur|lag|gi|meg|jeg|vil|vær|så|snill|takk|skal|trenger|the|of|løst|oppløst|i|til|en|et|ei|stk\.?|stykker|stykke|stykk)(?![\wæøå(-])/gi;

const tolket = new Map<string, Tolkning>();
/** Leser én mengde og ett stoff ut av teksten. Svaret huskes, for skrivefeltet spør om det samme for hver bokstav som kommer til. */
export function tolk(q: string): Tolkning {
  let t = tolket.get(q); if (!t) { if (tolket.size > 1500) tolket.clear(); tolket.set(q, t = lesTekst(q)); }
  return t.reagens ? { ...t, reagens: { ...t.reagens } } : { ...t };
}
function lesTekst(q: string): Tolkning {
  const flere = del(q);
  if (flere.length > 1) { const a = tolkEn(flere[0]); return { ...a, rest: flere.slice(1).join(' og '), advarsel: [a.advarsel, 'Ta ett stoff om gangen. Bare det første er tatt med.'].filter(Boolean).join(' ') }; }
  return tolkEn(q);
}
/** «50 mL 1 M saltsyre og 2 g sink» → én tolkning per stoff. */
export const tolkFlere = (q: string): Tolkning[] => del(q).map((x) => { const t = tolkEn(x); return t.reagens ? { ...t, reagens: { ...t.reagens } } : { ...t }; });

const RE_I_GLASS_VANN = new RegExp(String.raw`\s(?:opp)?i\s+(en|et|ei|1|et halvt|en halv)\s+(?:stort?\s+|lite\s+|liten\s+)?(${RE_KAR})\s+(?:med\s+)?((?:varmt|lunkent|kaldt|iskaldt|kokende)\s+)?vann(?=\s*$)`, 'i');
const RE_MENGDE = new RegExp(String.raw`${NUM}\s*(?:${RE_VOL}|${RE_MASSE}|m?mol|dråper?|biter?|cm|stk)${SLUTT}`, 'i');
/** «En sukkerbit i en kopp kaffe» og «en brusetablett i et glass vann» er to stoffer. Et rent stoff i vann er løst i det. */
const RE_I_GLASS = new RegExp(String.raw`^(.+?)\s+(?:opp)?i\s+(en|et|ei|1)\s+((?:stort?\s+|lite\s+|liten\s+)?(?:${RE_KAR})\s+(?:med\s+)?)([a-zæøå]{3,}(?:\s[a-zæøå]{3,})?)\s*$`, 'i');
function del(q: string): string[] {
  const g = RE_I_GLASS.exec(q); if (g && kjent(g[4])) { const s = tolkEn(g[1]).stoff; if (s && (!/vann$/i.test(g[4]) || s.blanding?.per === '100g')) return [`${g[2]} ${g[3]}${g[4]}`, g[1]]; }
  const d = q.split(/\s+(?:og|pluss|\+|samt)\s+|\s*[;\n]\s*|,\s+(?=\d)/).filter((x) => x.trim());
  return d.length > 1 && d.every((x) => RE_MENGDE.test(x) && /[a-zæøå]{3}|[A-Z]/.test(x.replace(RE_MENGDE, '').replace(/mol\/l|M\b/i, ''))) ? d : [q];
}

/** Varenavn med tall, småord eller parentes i, som «sinksalve (20 % sinkoksid)» og «neglelakkfjerner med aceton». De må tas ut før mengdene leses. */
let varenavn: Set<string> | undefined, varestart = new Set<string>();
const BRUK = new RegExp(`(?<=\\s)(?:[a-zæøå]{4,}\\s(?:til|for|i)\\s(?:oppvask|vaske)maskin(?:en|a)?|${FRA_SJOEN})(?=\\s)`, 'i');
const VARE = 'xvare';
function finnVarenavn(t: string): { t: string; navn?: string } {
  varenavn ??= new Set([...substance.values()].filter((s) => s.paaHylla).flatMap((s) => [s.navn, ...s.trivial]).filter((n) => / /.test(n) && /[(%\d]|\s(?:av|med|til|og|i|på|of|rent)\s|s løsning$/.test(n)).map((n) => n.toLowerCase()));
  if (!varestart.size) varestart = new Set([...varenavn].map((n) => n.split(' ')[0]));
  const o = t.trim().split(/\s+/); if (o.length < 2 || !/maskin|vann(?:et)? fra /i.test(t) && !o.some((x) => varestart.has(x.toLowerCase()))) return { t };
  const bruk = BRUK.exec(t); if (bruk) return { t: t.replace(bruk[0], VARE), navn: bruk[0] }; // «skyllemiddel til oppvaskmaskin»
  for (let n = Math.min(o.length, 9); n > 1; n--) for (let i = 0; i + n <= o.length; i++) { const x = o.slice(i, i + n).join(' '); if (varenavn.has(x.toLowerCase())) return { t: ` ${[...o.slice(0, i), VARE, ...o.slice(i + n)].join(' ')} `, navn: x }; }
  return { t };
}

const monstre = new Map<string, RegExp>();
/** Mønstrene i tolkEn settes sammen av de samme bitene hver gang, så de bygges bare første gang. */
const monster = (re: string, flagg: string): RegExp => { const n = flagg + '/' + re; let r = monstre.get(n); if (!r) monstre.set(n, r = new RegExp(re, flagg)); return r; };
/** Står det noe om form i det hele tatt? */
const noenForm = new RegExp(String.raw`(?<=\s)(?:${FORMORD.map(([re]) => re.source.replace(/\$$/, '')).join('|')})(?=\s)`, 'i');
const lestEn = new Map<string, Tolkning>();
/** Husker svaret: «50 mL vann og 5 g salt» leses både samlet og hver for seg. */
function tolkEn(q: string): Tolkning { let t = lestEn.get(q); if (!t) { if (lestEn.size > 1500) lestEn.clear(); lestEn.set(q, t = lesEn(q)); } return t; }
function lesEn(q: string): Tolkning {
  const tomt = (feil: string, mer: Partial<Tolkning> = {}): Tolkning => ({ alternativer: [], forslag: [], tolkning: '', feil, ...mer });
  let t = ' ' + q.replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').normalize('NFKC').replace(/⁄/g, '/').replace(/[«»"“”?!]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const vare = finnVarenavn(t); t = vare.t;
  t = skrivOmMengder(t).replace(/(?<![\wæøå])tørr is(?=en|\s|$)/i, 'tørris').replace(/(?<![\wæøå])kokt\s+(?=vann)/i, '')
    // «Salt i et glass vann» er salt løst i vann, ikke saltvann i et glass
    .replace(RE_I_GLASS_VANN, (_, n, kar, rest) => ` i ${lesKar(kar) * (/halv/i.test(n) ? 0.5 : 1)} mL ${rest ?? ''}vann`)
    .replace(/(?<=[a-zæøå]) (I{1,3}|IV|V|VI{1,2}) (?=[a-zæøå]{4})/g, '($1) ').replace(/(?<=[a-zæøå]{4}) (I{1,2})(?=\s)/g, (_, o) => ' ' + o.length);
  const is = /(?<![\wæøå])(?:knust\s+is|(?<!kunstig )snø(?:en)?|(?<!dry[ -])ice|is(?:bit|terning|klump)?(?:er|en|ene)?)(?![\wæøå])(?!(?<=\sis|^is)\s+(?!knust)[a-zæøå]{2,}\s*$)/i;
  if (!t.trim()) return tomt('Skriv hva du vil ha, for eksempel «50 mL 0,1 mol/L saltsyre» eller «5 g natriumklorid».');
  t = t.replace(/(\d\s?(?:mM|M|ml|mL|g|mg|mol\/[lL]|%))(?=\d)/g, '$1 ').replace(RE_TALLORD, (_, o) => TALLORD[o.toLowerCase()] + ' ');
  const erIs = /is|sn[øo]|ice/i.test(t) && is.test(t); if (erIs) t = t.replace(is, 'vann').replace(/(\d)\s+vann(?=\s*$)/, '$1 stk vann');
  const rust = /(?<![\wæøå])rust(?:en|ne|ent)\s+(?=[a-zæøå]{3})/i, rusten = rust.test(t); if (rusten) t = t.replace(rust, '');
  /** Henter ut et mønster og fjerner det fra teksten. */
  const ta = (re: RegExp | string, flagg = 'i'): RegExpMatchArray | null => {
    const m = t.match(typeof re === 'string' ? monster(re, flagg) : re);
    if (m) t = t.slice(0, m.index) + ' ' + t.slice(m.index! + m[0].length);
    return m;
  };
  const k: Omit<Skjema, 'sub'> = {};
  let maal: string | undefined, m: RegExpMatchArray | null, skje: { mL: number; navn: string } | undefined, gL: number | undefined, kjokken = false, ark = false;

  if (/[-−]\s?[\d.,]/.test(t) && monster(String.raw`(?:^|\s)[-−]\s?${NUM}\s*(?:${RE_VOL}|${RE_MASSE}|m?mol|dråper?|M)${SLUTT}`, 'i').test(t)) return tomt('Mengden og konsentrasjonen må være større enn null.');

  if ((m = ta(/(?<![\wæøå])(?:(liten|lita|lite|små|ørliten)|store?|stort|svær[et]?|diger)\s+(?=(?:bit|klump|stykke|krystall)(?:er|en|et|r)?(?![\wæøå]))/i))) k.stor = m[1] ? 0.3 : 3;

  // Beholder og løsemiddel
  if ((m = ta(String.raw`\s(?:oppi|nedi|over i|ned i|opp i|i|til|på)\s+(?:et\s+|en\s+|ei\s+)?(${BEHOLDER})(?=\s|[.,]|$)`))) maal = m[1].replace(/\s+/g, ' ').replace(/^(?:det|den)\s+/i, '').trim().toLowerCase();
  if ((m = ta(String.raw`\s(?:(?:opp)?løst\s+)?(?:i|med|og)\s+${NUM}\s*(${RE_VOL})\s+(?:destillert |ionebyttet |rent |kaldt |varmt )?(?:vann|h2o)${SLUTT}`))) k.vannmL = les(m[1]) * enhet(VOLUM, m[2]);
  else if (ta(String.raw`\s(?:(?:opp)?løst\s+)?i\s+(?:destillert |ionebyttet )?vann${SLUTT}`)) k.som = 'losning';
  ta(String.raw`\s(?:løst )?i\s+(?:etanol|sprit|alkohol)${SLUTT}`);

  // Temperatur
  if ((m = ta(String.raw`([-−]?)${NUM}\s*(?:°\s*c?|º\s*c?|grader(?:\s*c(?:elsius)?)?|celsius|C(?!-))${SLUTT}`, ''))) k.T = (m[1] ? -1 : 1) * les(m[2]);
  else if ((m = ta(String.raw`([-−]?)${NUM}\s*(?:°\s*c|grader(?:\s*c(?:elsius)?)?|celsius)${SLUTT}`))) k.T = (m[1] ? -1 : 1) * les(m[2]);
  else if ((m = ta(String.raw`${NUM}\s*K${SLUTT}`, ''))) k.T = les(m[1]) - 273.15;
  const temp = ta(/(?<![\wæøå])(kokende|kokvarmt?|kokheite?|glovarmt?|varmt?|varm[ea]|hete?|lunk(?:ent?|ne|a)|iskaldt?|kald[te]?|kjølig|romtemperert)(?![\wæøå])/i);
  if (temp && k.T === undefined) { const o = temp[1].toLowerCase(); k.T = /^kok/.test(o) ? 98 : /^glo/.test(o) ? 80 : /^(?:var|het)/.test(o) ? 60 : /^lun/.test(o) ? 37 : /^is/.test(o) ? 1 : /^k/.test(o) ? 5 : 20; }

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
  if ((m = ta(String.raw`${NUM}\s*(${RE_VOL})${SLUTT}`))) { k.mL = les(m[1]) * enhet(VOLUM, m[2]); kjokken = /^d/i.test(m[2]) && !/^dm/i.test(m[2]); mengder.push(m[0]); }
  if ((m = ta(String.raw`${NUM}\s*(${RE_MASSE})${SLUTT}`))) { k.g = les(m[1]) * enhet(MASSE, m[2]); mengder.push(m[0]); }
  if ((m = ta(String.raw`${NUM}\s*(cm|centimeter|mm|millimeter)${SLUTT}`))) k.cm = les(m[1]) * (/^m/i.test(m[2]) ? 0.1 : 1);
  if ((m = ta(String.raw`(?:${NUM}\s*|(?<![\wæøå]))((?:(?:strøk(?:en|et|ne)|toppe(?:t|de)|topp|store?|liten|lita|små|gode?|drøy|knapp|rund)\s+)*)(${RE_MAAL})(\s+med\s+topp)?${SLUTT}(?<!(?:kork|skje)(?=\s*$))`))) {
    skje = lesMaal(m[3], m[1] ? les(m[1]) : 1, /topp/i.test(m[2] + (m[4] ?? '')), t);
  }
  if (k.mL === undefined && k.g === undefined && !skje && (m = ta(String.raw`${NUM}\s*(?:(?:stort?|lite|liten|fullt?)\s+)?(${RE_KAR})\s+(?:med\s+|av\s+)?(?=[a-zæøå]{2})`))) { k.mL = les(m[1]) * lesKar(m[2], t); kjokken = true; }
  let pakke: number | undefined;
  if ((m = ta(String.raw`(?:${NUM}\s*)?(?<![\wæøå])(?:poser?|pakker?|pk\.?|pakning(?:er)?|esker?|tuber?)\s+(?:med\s+)?(?=[a-zæøå]{2})`))) pakke = m[1] ? les(m[1]) : 1;
  if ((m = ta(String.raw`${NUM}\s*(?:stk\.?|stykker|stykke|stykk|ruter?(?=\s+[a-zæøå])|(?:knust\s+)?tablett(?:er)?(?=\s+[a-zæøå]))${SLUTT}`))) { k.stk = les(m[1]); if (/tablett/i.test(m[0])) t = t.replace(/(?<![\wæøå])(aspirin|acetylsalisylsyre)(?![\wæøå])/i, 'globoid').replace(/(?<![\wæøå])paracetamol(?![\wæøå])/i, 'paracet'); }
  if (k.stk === undefined && (m = ta(String.raw`${NUM}\s*(skiver?|ark|blad(?:er)?)\s+(?:med\s+|av\s+)?(?=[a-zæøå]{2})`))) { k.stk = les(m[1]); ark = !/^sk/i.test(m[2]); }
  const knust = !!ta(/(?<![\wæøå])(?:fin)?(?:knust|malt|pulverisert|støtt)e?(?![\wæøå])/i), etStykke = /^\s*(?:en|ei|et|ett)\s/i.test(t);

  // Tilstand og form skrevet som egne ord
  const ord = (re: string) => !!ta(String.raw`(?<![\wæøå])(?:${re})(?![\wæøå])`);
  if (ord('kons(?:entrert|\\.)?|rykende(?=\\s+(?:saltsyre|HCl))')) k.som = 'konsentrert';
  if (ord('mettet')) k.som = 'mettet';
  if (ord('fortynn(?:et|a|ede)|fort\\.')) k.som = 'fortynnet';
  if (ord('rent?|absolutt|100 %')) k.som ??= 'ren';
  const tilstand = ta(/\(\s*(?:aq|l|s|g|gass|fast)\s*\)/i)?.[0].toLowerCase().replace(/[()\s]/g, '');
  if (tilstand === 'aq' || ord('vandig')) k.som ??= 'losning'; else if (tilstand) k.som ??= tilstand[0] === 'g' ? 'gass' : 'ren';
  if (ord('(?:opp)?løsning(?:en)?')) { k.som ??= 'losning'; t = t.replace(/-(?=\s*$)/, ''); }
  if (ord('fast|tørt?')) k.som ??= 'ren';
  const flytende = ord('flytende'), smeltet = ord('smelte[td]?|smelta') || flytende;
  const foerForm = t;
  if (noenForm.test(t)) for (const [re, f] of FORMORD) if (ta(String.raw`(?<=\s)(?:${re.source.replace(/\$$/, '')})(?=\s)`)) { k.form = f; break; }
  if (/(?<![\wæøå])melis(?:en)?(?![\wæøå])/i.test(t)) k.form ??= 'pulver'; // malt sukker

  if (monster(String.raw`${NUM}\s*(?:${RE_VOL}|${RE_MASSE}|m?mol|dråper?)${SLUTT}`, 'i').test(t) || monster(String.raw`${NUM}\s*M${SLUTT}`, '').test(t)) return tomt('Det står to mengder av samme slag. Skriv bare én.', { maal });

  // Resten er navnet. Et tall uten enhet foran navnet er antall stykker eller en glemt enhet.
  const raa = t.replace(/\s+/g, ' ').trim();
  let navn = t.replace(FYLL, ' ').replace(/\(\s*\)/g, ' ').replace(/(^|\s)[.,:;-]+(?=\s|$)/g, ' ').replace(/[\s,.:]+$/g, '').replace(/^[\s,.:]+/, '').replace(/\s+/g, ' ').trim();
  if (!/[a-zæøå]/i.test(navn) && (/(?<![\wæøå])Ca(?![\wæøå.])/.test(t) || /^\s*ca\s*$/i.test(q))) navn = 'Ca'; // «5 g Ca» er kalsium, ikke cirka
  // «ved», «ull» og «spiker» er både småord eller former og varer
  if (!/[a-zæøå]/i.test(navn)) { const o = foerForm.split(/[\s.,]+/).reverse().find((x) => /^[a-zæøå]{3,}$/i.test(x) && kjent(x)); if (o) navn = `${navn} ${o}`.trim(); }
  if (flytende && kjent('flytende ' + navn)) navn = 'flytende ' + navn;
  if (knust) k.form ??= 'pulver';
  let losTall: number | undefined;
  const harMengde = () => k.mL !== undefined || k.g !== undefined || k.mol !== undefined || k.drops !== undefined || k.cm !== undefined || k.stk !== undefined || skje !== undefined || pakke !== undefined;
  if ((m = navn.match(/^(\d+(?:[.,]\d+)?)\s+(?=[a-zæøåA-Z])(.*)$/)) && !kjent(navn)) { losTall = les(m[1]); navn = m[2]; }
  else if ((m = navn.match(/^(.*[a-zæøå)A-Z\d])\s+(\d+(?:[.,]\d+)?)$/)) && !kjent(navn)) { losTall = les(m[2]); navn = m[1]; }
  else if (!harMengde() && (m = navn.match(RE_TALL_FORAN)) && !kjent(navn)) { losTall = les(TALLORD[m[1].toLowerCase()]); navn = m[2]; }
  if (k.M === undefined && losTall === undefined && (m = navn.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s?m(?=\s|$)/))) { k.M = les(m[1]); navn = navn.replace(m[0], ' ').trim(); }
  if (vare.navn && navn.includes(VARE)) navn = navn.replace(VARE, vare.navn);
  if (/^[\d.,\s]*$/.test(navn)) return tomt(harMengde() ? 'Hvilket stoff? Skriv navnet eller formelen, for eksempel «50 mL saltsyre».' : 'Forsto ikke dette. Skriv mengde og stoff, for eksempel «5 g natriumklorid».', { maal });

  // «Galvanisert spiker» er navnet på noe, ikke formen til «galvanisert»
  if (k.form && !kjent(navn)) { const hel = foerForm.replace(FYLL, ' ').replace(/\s+/g, ' ').trim(); if (kjent(hel)) { navn = hel; delete k.form; } }
  // «En aspirin» er en tablett
  if (!harMengde() && (losTall !== undefined || etStykke)) { const x = TABLETT.find(([re]) => re.test(navn)); if (x) navn = x[1]; }
  const f = finn(navn, k, (k.mL !== undefined || k.drops !== undefined) && k.M === undefined && gL === undefined && k.g === undefined, kjokken);
  if (f.svar.slag !== 'sikkert') {
    if (erGruppe(navn)) {
      // De som har ordet i navnet først: «syre» er eddiksyre og saltsyre
      const n = navn.toLowerCase(), heter = (s: Substance) => [s.navn, ...s.trivial].find((x) => x.endsWith(n) && x !== n && x.length <= s.navn.length), l = sok(navn, 12).map((x) => ({ ...x, via: heter(x.stoff) ?? x.stoff.navn, har: !!heter(x.stoff) })).sort((a, b) => +b.har - +a.har).slice(0, 3).map(({ har: _, ...x }) => x);
      return tomt(`«${stor(navn)}» er et ord for mange stoffer. Skriv hvilket, for eksempel ${eller(l.map((x) => `«${x.via}»`))}.`, { maal, rest: navn, forslag: l });
    }
    if (f.svar.beskjed) return tomt(f.svar.beskjed, { maal, rest: navn, savnet: true, forslag: f.svar.isteden ?? [] });
    const ord = q.toLowerCase().includes(navn.toLowerCase()) ? navn : raa, l = f.svar.forslag;
    return tomt(f.svar.flertydig && l.length > 1 ? `«${stor(ord)}» kan være flere ting. Mente du ${eller(l.map((x) => x.via ?? x.stoff.navn))}?` : `Fant ikke «${ord}». ${l.length ? `Mente du ${eller(l.map((x) => x.via ?? x.stoff.navn))}?` : 'Sjekk skrivemåten, eller prøv formelen.'}`, { maal, rest: navn, forslag: l });
  }
  // Et navn med en skrivefeil skal få det samme som det rette navnet: samme form, samme mengde
  const s = f.treff[0].stoff, forslag = f.treff.slice(1, 6), skrevet = f.svar.rettet && f.svar.via ? f.svar.via : navn;
  if (f.som && (k.som === undefined || f.som === 'gass')) k.som = f.som;
  if (f.form && (k.form === undefined || k.form === 'biter')) k.form = f.form; // «en bit alufolie» er folie
  if ((erIs || /^is(?:en)?$/i.test(navn)) && !smeltet && s.id === 'H2O') { k.form = 'biter'; delete k.som; }
  if (tilstand === 's' && s.id === 'H2O') k.form = 'biter';
  // «en cola» og «to sitroner»
  const enhet1 = enhetIvaeske(skrevet); if (enhet1 && !harMengde() && (losTall !== undefined || etStykke) && s.blanding?.per === 'L') { k.mL = +(enhet1 * (losTall ?? 1)).toPrecision(3); losTall = undefined; }
  else if (enhet1 && k.stk !== undefined && s.blanding?.per === 'L') { k.mL = +((enhet1 * k.stk) / 8).toPrecision(2); delete k.stk; } // «en skive sitron»
  if (ark && !stykkmasse(s) && (s.fase === 's' || s.blanding?.per === '100g')) { k.g = k.stk! * (s.klasse.includes('metall') ? 2 : 5); delete k.stk; } // et A4-ark, eller like mye folie
  // «en potetbit» og «en skive eple» er noen gram, ikke hele poteten
  if ((stykkmasse(s) ?? 0) >= 100 && s.blanding && (k.stk !== undefined || !harMengde() && (losTall !== undefined || etStykke)) && /(?<![\wæøå])[\wæøå]*(?:bit|skive|båt|terning)(?:er|en|r|a)?(?![\wæøå])/i.test(q)) { k.g = 5 * (k.stk ?? losTall ?? 1); delete k.stk; losTall = undefined; }
  // «et blylodd», «2 Globoid»
  const hode = skrevet.split(' ').at(-1)!, tingen = TING.find(([re]) => re.test(skrevet.toLowerCase())) ?? (hode !== skrevet && slaaOpp(hode).stoff === s ? TING.find(([re]) => re.test(hode.toLowerCase())) : undefined), ting = tingen?.[1]; // «norsk femkrone»
  if (tingen?.[2] && k.form === undefined) k.form = tingen[2];
  if (!harMengde() && (stykkmasse(s) || ting) && (losTall !== undefined || etStykke)) { losTall ??= 1; if (!stykkmasse(s)) { k.g = +(losTall * ting!).toPrecision(3); losTall = undefined; } }
  else if (ting && k.stk !== undefined && !stykkmasse(s) && k.g === undefined) { k.g = k.stk * ting; delete k.stk; }
  if (losTall !== undefined && !harMengde()) {
    if (k.form && STYKKER[k.form] && s.fase === 's' && Number.isInteger(losTall) || stykkmasse(s)) k.stk = losTall;
    else return tomt(`Mangler enhet etter ${tall(losTall)}. Mener du ${s.fase === 's' && k.M === undefined ? `${tall(losTall)} g eller ${tall(losTall)} mL` : `${tall(losTall)} mL`}?`, { maal, stoff: s, forslag, alternativer: [lagReagens({ sub: s.id, ...k, ...(s.fase === 's' && k.M === undefined ? { g: losTall } : { mL: losTall }) }).reagens].filter((x) => !!x) });
  }
  const bygg = (id: SubstanceId, navn?: string): Bygd => {
    const x = substance.get(id)!, kk: Skjema = { sub: id, ...k };
    if (gL !== undefined) { if (!x.formula) return { feil: `${stor(x.navn)} er en ferdig vare, så konsentrasjonen kan ikke velges.`, tolkning: '' }; kk.M = +(gL / molarMasse(x.formula)).toPrecision(4); }
    if (pakke !== undefined && !(k.g || k.mL || k.drops || k.mol || skje)) {
      const g = pakkevekt(x.id);
      if (g === undefined) return { feil: `${stor(x.navn)} selges ikke i pakker her. Oppgi mengden i ${x.fase === 's' ? 'gram' : 'mL'}.`, tolkning: '' };
      kk.g = +(pakke * g).toPrecision(3);
      const b = lagReagens(kk, navn); return b.reagens ? { ...b, tolkning: `${tall(pakke)} ${pakke === 1 ? 'pose' : 'poser'} ${x.navn}, ${tall(kk.g)} g` } : b;
    }
    if (skje && !(k.g || k.mL || k.drops || k.mol)) {
      if (x.fase === 's') {
        if (/pipette/.test(skje.navn)) return { feil: `${stor(x.navn)} er et fast stoff. Oppgi mengden i gram.`, tolkning: '' };
        kk.g = +(skje.mL * romvekt(x, k.form)).toPrecision(2);
        const b = lagReagens(kk, navn); return b.reagens && kk.vannmL === undefined ? { ...b, tolkning: `${skje.navn} ${x.navn}, ca. ${tall(kk.g)} g` } : b;
      }
      if (/spatel|kniv|klype|dryss/.test(skje.navn)) return { feil: `${stor(x.navn)} er ${x.fase === 'g' ? 'en gass' : 'en væske'}. Oppgi volumet i mL${x.fase === 'g' ? '' : ' eller dråper'}.`, tolkning: '' };
      kk.mL = skje.mL;
    }
    const torr = x.fase === 's' && !x.blanding && kk.M === undefined && kk.pst === undefined && kk.vannmL === undefined && (kk.som === undefined || kk.som === 'ren');
    if (torr && !harMengde() && torrvare(skrevet)) return { feil: `Hvor mye? Skriv for eksempel «5 g ${skrevet}».`, tolkning: '' };
    // «1 dl mel» og «50 mL salt» er pulver. «50 mL natriumklorid» er en løsning.
    if (torr && kk.mL !== undefined && kk.g === undefined && kk.mol === undefined && (torrvare(skrevet) || (kjokken && !systematisk(skrevet)))) {
      const mL = kk.mL; kk.g = +(mL * romvekt(x, k.form)).toPrecision(2); delete kk.mL;
      const b = lagReagens(kk, navn); return b.reagens ? { ...b, tolkning: `${tall(mL)} mL ${navn ?? x.navn}, ca. ${tall(kk.g)} g` } : b;
    }
    return lagReagens(kk, navn);
  };
  // Prosent på flasker med fast styrke velger riktig vare: 7 % eddik, 35 % eddik, 96 % etanol
  if (smeltet && s.fase === 's' && s.smp !== undefined) k.T ??= Math.round(s.smp + 10);
  // Bare noen få gasser står i skapet som væske. 10 mL flytende oksygen er noe helt annet enn 10 mL oksygengass
  if ((flytende || tilstand === 'l') && s.fase === 'g' && !s.blanding && k.som !== 'losning' && !substance.has(`${s.id}_flytende`) && !/^flytende/i.test(navn)) return tomt(`Laben har ikke ${navn} som væske, bare som gass${s.losning ? ' og løst i vann' : ''}.`, { maal, stoff: s });
  if (/^vanndamp(?:en)?$/i.test(navn) || k.som === 'gass' && s.id === 'H2O') return tomt('Vanndamp får du ved å koke vann.', { maal, stoff: s });
  if (tilstand?.[0] === 'g' && s.fase !== 'g' && s.formula) return tomt(`${stor(s.navn)} er ${s.fase === 'l' ? 'en væske' : 'et fast stoff'} ved romtemperatur, ikke en gass.${s.kp !== undefined && s.kp < 400 ? ` Kokepunktet er ${tall(s.kp)} °C.` : ''}`, { maal, stoff: s });
  let id = s.id;
  if (id === 'salmiakk' && (k.som === 'konsentrert' || k.M !== undefined || k.pst !== undefined && Math.abs(k.pst - 10) > 2)) id = 'NH3'; // flasken er 10 %, og sterkere enn det er ammoniakk
  if (smeltet && substance.has(`${s.id}_flytende`)) id = `${s.id}_flytende`;
  if (tilstand === 's' && substance.has(`${s.id}_fast`)) id = `${s.id}_fast`;
  // Gram av en ferdig løsning er det rene stoffet: «0,1 g dimetylglyoksim» er pulveret, ikke 0,1 g av etanolløsningen
  if (s.blanding && (k.M !== undefined || (k.g !== undefined && s.blanding.per === 'L') || k.form === 'pulver' || k.form === 'krystaller' || k.som === 'ren') && substance.has(`${s.id}_pulver`)) id = `${s.id}_pulver`;
  const flaske = k.M !== undefined && FLASKER[s.id]?.find(([M]) => Math.abs(M / k.M! - 1) < 0.25);
  if (flaske) { id = flaske[1]; delete k.M; }
  // Ingen flaske med den styrken: den nærmeste, og beskjed om det
  else if (k.M !== undefined && /^jodlosning/.test(s.id)) id = [...JOD].sort(([a], [b]) => Math.abs(Math.log(a / k.M!)) - Math.abs(Math.log(b / k.M!)))[0][1];
  let fastStyrke = '';
  if (s.blanding && k.pst !== undefined && id !== 'NH3') {
    if (/^eddik/.test(s.id)) { if (k.pst > 12 && Math.abs(k.pst - 35) <= 5) id = 'eddikessens'; else if (Math.abs(k.pst - 7) > 1.5) id = 'etansyre'; }
    if (!(/^eddik/.test(s.id) && id === 'etansyre')) { const x = substance.get(id)!, p = /(\d+(?:,\d+)?) (?:%|volumprosent)/.exec(x.navn)?.[1]; if (p && Math.abs(les(p) - k.pst) > 0.2 * les(p)) fastStyrke = `${stor(x.navn)} er en ferdig vare, så styrken kan ikke velges.`; delete k.pst; }
  }
  if (rusten && id === 'Fe' && k.form !== 'pulver') id = 'rustent_jern';
  const stoff = substance.get(id) ?? s, b = bygg(stoff.id, f.brukt);
  const alternativer: Reagens[] = [];
  if (b.reagens) { for (const a of f.treff.slice(1)) if (a.stoff.id !== stoff.id && !(a.stoff.id.endsWith('_pulver') && !k.g && !k.mol) && a.poeng > Math.max(600, f.treff[0].poeng - 130) && alternativer.length < 5) { const r = bygg(a.stoff.id).reagens; if (r) alternativer.push(r); } }
  else if (!harMengde()) alternativer.push(...(stoff.fase === 's' && !stoff.blanding && (torrvare(skrevet) || k.form) ? [1, 5].flatMap((g) => lagReagens({ ...k, sub: stoff.id, g }).reagens ?? []) : standardmengder(stoff, k)));
  if (!b.reagens) return { stoff, maal, alternativer, forslag, feil: b.feil, tolkning: '', navn: skrevet, ...(k.form || /pellets|granulat|pulver|krystall|korn|vannfri|hydrat$/i.test(skrevet) ? { fast: true } : k.som === 'losning' ? { losning: true } : {}), ...(f.svar.obs ? { advarsel: f.svar.obs } : {}) };
  const lestSom = f.svar.via ?? stoff.navn, usikker = [f.svar.rettet ? `Leste «${navn}» som ${lestSom}${/\d/.test(lestSom) || normaliser(lestSom) === normaliser(stoff.navn) || stoff.blanding ? '' : ` (${stoff.navn})`}.` : '', rusten && stoff.id !== 'rustent_jern' ? 'Rusten er ikke tatt med.' : '', f.svar.obs ?? '', fastStyrke, f.obs ?? ''].filter(Boolean).join(' ');
  const { mol, gram } = stoffmengde(stoff, b.reagens);
  return {
    reagens: b.reagens, stoff, maal, alternativer, forslag, tolkning: b.tolkning + (maal ? ` i ${maal}` : ''),
    ...(usikker || b.advarsel ? { advarsel: [usikker, b.advarsel].filter(Boolean).join(' ') } : {}), ...(mol !== undefined ? { mol, gram } : {}),
  };
}

/** Finner stoffet, og det navnet sier om form og tilstand: 'magnesiumbånd', 'kobbersulfatløsning'. */
interface Funnet { treff: Treff[]; form?: Form; som?: Skjema['som']; brukt?: string; obs?: string; svar: Oppslag }
function finn(navn: string, k: Omit<Skjema, 'sub'>, somVaeske: boolean, kjokken = false): Funnet {
  const lav = navn.toLowerCase(), uten = k.M === undefined && k.pst === undefined && k.som === undefined, flaske = uten ? FLASKENAVN.find(([re, pst]) => re.test(lav) && (somVaeske || (pst !== undefined && k.g !== undefined && k.form === undefined))) : undefined;
  if (flaske?.[1] !== undefined) k.pst = flaske[1];
  const svar = slaaOpp(flaske?.[3] ?? (/^salmiakk$/.test(lav) && (k.g !== undefined || k.mol !== undefined) ? 'ammoniumklorid' : navn)), s = svar.stoff; if (svar.slag !== 'sikkert' || !s) return { treff: [], svar };
  if (svar.rettet && svar.via && normaliser(svar.via) !== normaliser(navn)) { const r = finn(svar.via, k, somVaeske, kjokken); if (r.svar.slag === 'sikkert') return { ...r, svar: { ...r.svar, rettet: true, via: svar.via, forslag: svar.forslag } }; }
  const alle: Treff[] = [{ stoff: s, ...(svar.via ? { via: svar.via } : {}), poeng: 1000, likhet: 1000 }, ...svar.forslag];
  // «3 dråper stivelse» og «2 mL stivelse» er flasken med stivelsesløsning. «1 dl stivelse» er pulver, og det er også «10 mL potetmel»
  if (somVaeske && (k.som === undefined || k.som === 'losning') && (k.pst === undefined || (s.id === 'stivelse' && k.pst <= 2)) && s.fase === 's' && s.id !== 'sakkarose' && (k.drops !== undefined || k.pst !== undefined || !torrvare(navn) || (/^stivelse/.test(lav) && !kjokken))) for (const n of ['flytende ' + navn, navn + 'løsning', navn + 'sløsning', navn + 'vann']) { const v = slaaOpp(n); if (v.slag === 'sikkert' && !v.rettet && v.stoff!.blanding?.per === 'L') return { treff: [{ stoff: v.stoff!, poeng: 1000, likhet: 1000 }, ...alle], svar }; }
  let som: Skjema['som'] = svar.som;
  if (k.M === undefined && k.pst === undefined && /^hydrogen(?:klorid|bromid|jodid|fluorid)$|^(?:klor(?:gass)?|chlorine(?: gas)?|cl2|so2|svoveldioksid|sulfur dioxide)$/.test(lav)) som = 'gass';
  if (/^(?:iseddik|glacial acetic acid|eddiksyre glacial)$/.test(lav)) som = 'ren';
  if (/^(?:teknisk |t-)?sprit(?:en)?$/.test(lav) && s.id === 'etanol' && k.M === undefined && k.pst === undefined) { k.pst = 96; k.vol = true; }
  if (/^vitriololje$|^skjedevann$/.test(lav)) som = 'konsentrert';
  if (som !== 'konsentrert' && (/.vann$/.test(lav) || /^(?:karbonsyre|h2co3|h2so3|svovelsyrling|nh4oh)$/.test(lav)) && !s.blanding && s.id !== 'H2O') som = 'losning';
  const brukt = svar.via && !svar.rettet && normaliser(svar.via) === normaliser(navn) && (/^[A-Z]{3,}$/.test(svar.via) || !/\d|^[A-Z][a-z]?[A-Z(]/.test(svar.via)) && normaliser(svar.via) !== normaliser(s.formula) ? svar.via : undefined;
  const obs = flaske?.[2] ?? (lav === 'klor' && uten ? 'Klor er en giftig gass. Det man vasker med, heter Klorin.' : undefined);
  return { treff: alle, form: svar.form, som, brukt: flaske?.[3] ? undefined : brukt, svar, ...(obs ? { obs } : {}) };
}
/** Løsninger som selges i én vanlig styrke: navnet, masseprosenten, beskjeden og varen det er. Styrkene er de vanligste i handelen. */
const FLASKENAVN: [RegExp, number | undefined, string, string?][] = [
  [/^rubbing alcohol$/, 70, 'Rubbing alcohol er 70 % isopropanol.'],
  [/^natronlut$/, 30, 'Natronlut selges som 30 %, omtrent 10 mol/L. Skriv styrken hvis den skal være svakere.'], [/^kalilut$/, 30, 'Kalilut selges som 30 %, omtrent 7 mol/L. Skriv styrken hvis den skal være svakere.'],
  [/^(?:metanal|formaldehyde?|hcho|ch2o)$/, undefined, 'Metanal er en gass. Flasken er formalin, 37 % metanal i vann.', 'formalin'],
];
const TABLETT: [RegExp, string][] = [[/^(?:aspirin|acetylsalisylsyre)$/i, 'globoid'], [/^paracetamol$/i, 'paracet'], [/^(?:c-?vitamin|vitamin c)$/i, 'C-vitamintablett']];
const kjent = (navn: string): boolean => { const o = slaaOpp(navn); return o.slag === 'sikkert' && !o.rettet; };
const eller = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} eller ${l.at(-1)}`);
/** Navn man bare bruker om det tørre stoffet. «50 mL kjøkkensalt» er ikke en løsning. */
export const torrvare = (navn: string): boolean => /(?<!blodlut)(?:salt(?:et)?|sukker(?:et)?|farin|melis|soda|natron|(?<!fl)aske|mel|stivelse|maizena|maisenna|vitriol|blåstein|bora(?:ks|x)|kalk|gips|kritt|sand|pulver|korn|mosefjerner|alun|mjøl)(?<!salte?)(?:e?n|e?t|a|ene)?$|salt(?:et)?$/i.test(navn.trim());
const systematisk = (navn: string): boolean => erVelformet(normaliser(navn)) || /\d|[A-Z].*[A-Z]/.test(navn);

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
