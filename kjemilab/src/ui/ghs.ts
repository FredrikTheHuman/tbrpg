/** GHS-faresymboler som SVG-sprite: legges én gang i dokumentet og gjenbrukes med <use>. */
import type { GHS } from '../chem/types.ts';
import { PIKTOGRAM } from './ghs-data.ts';

export const GHS_NAVN: Record<GHS, string> = {
  GHS01: 'Eksplosiv', GHS02: 'Brannfarlig', GHS03: 'Oksiderende', GHS04: 'Gass under trykk', GHS05: 'Etsende',
  GHS06: 'Giftig', GHS07: 'Helsefare', GHS08: 'Kronisk helsefare', GHS09: 'Miljøfare',
};

export function ghsSprite(): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(PIKTOGRAM).map(([id, [s, d]]) =>
    `<symbol id="kl-${id}" viewBox="0 0 100 100"><path fill="#fff" d="M50 3 97 50 50 97 3 50z"/><path fill="none" stroke="#e1001a" stroke-width="5.6" stroke-linejoin="miter" d="M50 4.5 95.5 50 50 95.5 4.5 50z"/><g transform="scale(${s})">${d}</g></symbol>`).join('')}</svg>`;
  return t.content.firstElementChild as SVGSVGElement;
}
export const ghs = (id: GHS, str = 44) =>
  `<svg class="ghs" width="${str}" height="${str}" role="img" aria-label="${GHS_NAVN[id]}"><title>${GHS_NAVN[id]}</title><use href="#kl-${id}"/></svg>`;

/** Kortform av H-setningene som er vanlige på skolelaben. Kombinasjoner slås opp ledd for ledd. */
const H: Record<string, string> = {
  H200: 'Ustabile eksplosive varer.', H220: 'Ekstremt brannfarlig gass.', H221: 'Brannfarlig gass.', H224: 'Ekstremt brannfarlig væske og damp.',
  H225: 'Meget brannfarlig væske og damp.', H226: 'Brannfarlig væske og damp.', H228: 'Brannfarlig fast stoff.', H240: 'Eksplosjonsfarlig ved oppvarming.',
  H242: 'Brannfarlig ved oppvarming.', H250: 'Selvantenner ved kontakt med luft.', H251: 'Selvopphetende, kan selvantenne.',
  H260: 'Ved kontakt med vann utvikles brannfarlige gasser som kan selvantenne.', H261: 'Ved kontakt med vann utvikles brannfarlige gasser.',
  H270: 'Kan forårsake eller forsterke brann. Oksiderende.', H271: 'Kan forårsake brann eller eksplosjon. Sterkt oksiderende.', H272: 'Kan forsterke brann. Oksiderende.',
  H280: 'Inneholder gass under trykk. Kan eksplodere ved oppvarming.', H290: 'Kan være etsende for metaller.',
  H300: 'Dødelig ved svelging.', H301: 'Giftig ved svelging.', H302: 'Farlig ved svelging.', H304: 'Kan være dødelig ved svelging om det kommer ned i luftveiene.',
  H310: 'Dødelig ved hudkontakt.', H311: 'Giftig ved hudkontakt.', H312: 'Farlig ved hudkontakt.', H314: 'Gir alvorlige etseskader på hud og øyne.',
  H315: 'Irriterer huden.', H317: 'Kan utløse en allergisk hudreaksjon.', H318: 'Gir alvorlig øyeskade.', H319: 'Gir alvorlig øyeirritasjon.',
  H330: 'Dødelig ved innånding.', H331: 'Giftig ved innånding.', H332: 'Farlig ved innånding.', H334: 'Kan gi allergi eller astmasymptomer ved innånding.',
  H335: 'Kan forårsake irritasjon av luftveiene.', H336: 'Kan forårsake døsighet eller svimmelhet.', H340: 'Kan forårsake genetiske skader.',
  H341: 'Mistenkes for å kunne forårsake genetiske skader.', H350: 'Kan forårsake kreft.', H351: 'Mistenkes for å kunne forårsake kreft.',
  H360: 'Kan skade forplantningsevnen eller gi fosterskader.', H361: 'Mistenkes for å kunne skade forplantningsevnen eller gi fosterskader.',
  H362: 'Kan skade barn som ammes.', H370: 'Forårsaker organskader.', H371: 'Kan forårsake organskader.', H372: 'Forårsaker organskader ved langvarig eller gjentatt eksponering.',
  H373: 'Kan forårsake organskader ved langvarig eller gjentatt eksponering.', H400: 'Meget giftig for liv i vann.', H410: 'Meget giftig, med langtidsvirkning, for liv i vann.',
  H411: 'Giftig, med langtidsvirkning, for liv i vann.', H412: 'Skadelig, med langtidsvirkning, for liv i vann.', H413: 'Kan forårsake skadelige langtidsvirkninger for liv i vann.',
};
/** 'H314' → ['H314', 'Gir alvorlige …']. Har dataene alt med tekst, beholdes den. */
export function hSetning(h: string): [string, string] {
  const m = h.match(/^(H\d{3}[A-Za-z]*(?:\s*\+\s*H\d{3}[A-Za-z]*)*)[\s:–-]*(.*)$/);
  if (!m) return ['', h];
  if (m[2]) return [m[1], m[2]];
  return [m[1], m[1].split('+').map((k) => H[k.trim().slice(0, 4)] ?? '').filter(Boolean).join(' ')];
}
