/** Regler for hvordan kjemiske navn er bygd opp. Alt er normalisert med `normaliser` i search.ts, så «ø» er «o» og oksidasjonstall er siffer. */

/** Endelser som skiller ett stoff fra et annet. Sulfitt er ikke en skrivefeil for sulfat, og butanal ikke for butanol. */
const ENDELSER = ['itt', 'it', 'at', 'id', 'al', 'ol', 'on', 'an', 'en', 'yn', 'amin'];
/** «Klorit» med én t er klorid skrevet etter øret; kloritt, bromitt og joditt finnes ikke på en skolelab. Sulfit og nitrit er sulfitt og nitritt. */
const endelse = (n: string) => (/(?:klor|brom|jod|fluor|oks)it$/.test(n) ? 'id' : ENDELSER.find((e) => n.endsWith(e))?.replace(/^it$/, 'itt'));

export const KATION = 'litium natrium kalium rubidium cesium beryllium magnesium kalsium strontium barium radium titan vanadium krom mangan jern kobolt nikkel kobber sink yttrium zirkonium molybden rutenium rhodium palladium solv kadmium indium tinn antimon tellur lantan cerium wolfram platina gull kvikksolv tallium bly vismut thorium uran aluminium gallium germanium arsen selen silisium fosfor svovel fluor klor brom jod bor karbon nitrogen oksygen hydrogen helium neon argon ammonium'.split(' ');
const grunnstoff = (n: string) => KATION.filter((g) => n.startsWith(g)).sort((a, b) => b.length - a.length)[0];

/** Endelsen eller grunnstoffet viser at det er et annet stoff som er ment, ikke en skrivefeil. */
export const annetStoff = (a: string, b: string): boolean => { const e = endelse(a), f = endelse(b), g = grunnstoff(a); return (!!e && !!f && e !== f) || (!!g && grunnstoff(b) !== g); };

const TALL = '(?:mono|di|tri|tetra|penta|heksa|hepta|okta|nona|deka)';
const ANION = `(?:${TALL}|hydrogen|oks[io]|okso|hydroksid|per|hypo|tio|orto|meta|pyro|poly|super|bi|sub|basisk)*(?:fluorid|klorid|bromid|jodid|oksid|hydroksid|hydrid|sulfid|selenid|tellurid|nitrid|fosfid|arsenid|antimonid|karbid|silisid|borid|amid|azid|cyanid|cyanat|tiocyanat|fulminat|sulfat|sulfitt|selenat|nitrat|nitritt|fosfat|fosfitt|fosfonat|arsenat|arsenitt|karbonat|silikat|borat|klorat|kloritt|bromat|bromitt|jodat|joditt|kromat|manganat|molybdat|wolframat|vanadat|titanat|aluminat|sinkat|stannat|ferrat|cyanoferrat|cyanokobaltat|formiat|metanoat|acetat|etanoat|propionat|propanoat|butyrat|butanoat|oksalat|malonat|suksinat|sitrat|citrat|tartrat|laktat|malat|benzoat|ftalat|salisylat|askorbat|sorbat|stearat|palmitat|oleat|glukonat|glutamat|laurat|laurylsulfat|sulfonat|pikrat|fumarat|alginat|cyklamat|syklamat|sakkarin|(?:met|et|prop|but)oksid)`;
const HYDRAT = `(?:\\d*(?:hemi|${TALL})?hydrat|\\d+vann)?`;
const SALT = new RegExp(`^(?:(?:${KATION.join('|')}|${TALL})\\d*)+${ANION}+\\d*${HYDRAT}$`);
/** Bare den negative delen av et salt: 'permanganat'. */
export const erAnion = (n: string): boolean => /(?:at|itt|id)$/.test(n) && new RegExp(`^${ANION}$`).test(n);

export const STAMME = '(?:met|et|prop|but|pent|heks|hept|okt|non|dek|undek|dodek|tridek|tetradek|pentadek|heksadek|heptadek|oktadek|eikos|ikos)';
const GRUPPE = `(?:\\d|di|tri|tetra|n|iso|sek|tert|neo|cis|trans|orto|meta|para|[emoprsz](?=[a-z0-9])|syklo|bis|${STAMME}yl|vinyl|allyl|fenyl|benzyl|acetyl|amyl|isoamyl|klor|brom|jod|fluor|nitro|nitroso|amino|hydroksy|metoksy|etoksy|okso|cyano|merkapto|acetoksy)`;
const ENDING = '(?:\\d|di|tri|tetra)*(?:ol|al|on|syre|amin|amid|nitril|oat|tiol|karboksylsyre)';
const ORGANISK = new RegExp(`^${GRUPPE}*${STAMME}a?(?:\\d|di|tri)*(?:an|en|yn|adien|atrien)(?:${ENDING})?$|^${GRUPPE}+(?:eter|keton|amin|alkohol|glykol|acetat|formiat|propionat|butyrat|benzoat|salisylat|akrylat|fluorid|klorid|bromid|jodid|cyanid|merkaptan|${STAMME}anoat|benzen|fenol|anilin|toluen|naftalen|benzosyre|benzaldehyd|benzoesyre|eddiksyre|pyridin|urea)$|^${STAMME}(?:an|en|yn)syre(?:anhydrid|klorid)$|^${STAMME}anoylklorid$`);
const SYRE = /^(?:per|hypo|orto|meta|di|tio)*(?:klor|brom|jod|fluor|svovel|salpeter|fosfor|karbon|kull|bor|krom|mangan|arsen|selen|kisel|cyan|stearin|palmitin|laurin|myristin|linol|linolen|rav|malon|ftal|kapryl|kaprin|benzosulfon|pikrin|sulfanil|nikotin|sorbin|garve|gallus|alginin|urin|amino|sulfon|sulfamin|gluta[rm]|mandel|kanel)(?:hydrogen|vannstoff)?syr(?:e|ling)$/;

const TO_KATIONER = new RegExp(`^((?:${KATION.join('|')})\\d?)((?:${KATION.join('|')})\\d?)(${ANION}+${HYDRAT})$`);
/** «Jern(II)ammoniumsulfat» og «ammoniumjern(II)sulfat» er samme salt: metallene kan stå i begge rekkefølger. */
export const byttKation = (n: string): string | null => { const m = TO_KATIONER.exec(n); return m && !/^(?:hydrogen|oksygen|karbon|fluor|klor|brom|jod)/.test(m[2]) ? m[2] + m[1] + m[3] : null; };
/** Ion som finnes i salter av nesten alle metaller. Da er det metallet det spørres etter, ikke ionet. */
export const VANLIG_ION = /^(?:klorid|bromid|jodid|nitrat|sulfat|acetat|etanoat|karbonat|hydroksid|oksid|fosfat|fluorid)$/;

/** Et salt av et metall eller ammonium, i motsetning til fosforklorid og etylklorid. */
export const erSalt = (n: string): boolean => SALT.test(n) && !/helium|neon|argon/.test(n) && !/^(?:hydrogen|karbon|nitrogen|oksygen|svovel|fosfor|silisium|selen|arsen|tellur|antimon|germanium|fluor|klor|brom|jod|bor(?!i)|mono|di|tri|tetra|penta)/.test(n);
/** Er dette et riktig bygd navn på et stoff? Da er det ikke en skrivefeil for noe annet, selv om laben ikke har stoffet. */
export const erVelformet = (n: string): boolean => n.length > 3 && n.length < 80 && (SALT.test(n) || erAnion(n) || ORGANISK.test(n) || SYRE.test(n));
