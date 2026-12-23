/** Menyene oppe til høyre: innstillinger, lagrede benker, hjelp, og omvisningen første gang. */
import { angreSlett, benker, dopOm, fraTekst, lagreBenk, ledigNavn, slettBenk, tilTekst, type Benk } from './benker.ts';
import { h, lager, bytt, erBeroring, esc } from './dom.ts';
import { ikon, ikonEl, type Ikon } from './ikoner.ts';
import { kopier } from './kopier.ts';
import type { Kontekst } from './kontekst.ts';
import type { Innstillinger, Kvalitet } from './tjenester.ts';

export interface MenyValg { k: Kontekst; endre(d: Partial<Innstillinger>): void; nullstill(): void; omvisning(): void; /** Bytter ut det som står på benken. false hvis det ikke lot seg gjøre. */ apneBenk(data: unknown, melding: string): boolean }

const TRYKK = typeof matchMedia === 'function' && erBeroring() ? 'Trykk' : 'Klikk';

/** Liten flate festet under en knapp. Lukkes med Escape, klikk utenfor eller ny knapp. */
export class Sprett {
  readonly el = h('div.sprett', { hidden: true, tabIndex: -1 });
  private knapp: HTMLElement | null = null;
  constructor() {
    addEventListener('pointerdown', (e) => { const t = e.target as Node; if (!this.el.hidden && !this.el.contains(t) && !this.knapp?.contains(t)) this.lukk(false); });
    this.el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); this.lukk(); } });
  }
  veksle(knapp: HTMLElement, navn: string, innhold: () => Node[]): void {
    if (!this.el.hidden && this.knapp === knapp) return this.lukk();
    this.lukk(false);
    this.knapp = knapp; knapp.setAttribute('aria-expanded', 'true');
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', navn);
    bytt(this.el, innhold()); this.el.hidden = false;
    (this.el.querySelector<HTMLElement>('input, select') ?? this.el).focus({ preventScroll: true });
  }
  lukk(fokus = true): void { if (this.el.hidden) return; this.el.hidden = true; this.knapp?.setAttribute('aria-expanded', 'false'); if (fokus) this.knapp?.focus({ preventScroll: true }); this.knapp = null; }
}

export function innstillinger(v: MenyValg): Node[] {
  const i = v.k.inn, bryter = (navn: string, paa: boolean, f: (p: boolean) => void, under?: string) => { const inn = h('input', { type: 'checkbox', role: 'switch', checked: paa, onchange: () => f(inn.checked) }); return h('label.bryter', null, h('span', null, navn, under ? h('small', null, under) : null), inn); };
  const kval = h('select.inn', { onchange: () => v.endre({ kvalitet: kval.value as Kvalitet }) }, ([['auto', 'Tilpass automatisk'], ['lav', 'Lav'], ['middels', 'Middels'], ['høy', 'Høy'], ['ultra', 'Ultra']] as const).map(([id, n]) => h('option', { value: id, selected: i.kvalitet === id }, n)));
  const vol = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(i.volum), oninput: () => { vol.style.setProperty('--p', `${+vol.value * 100}%`); v.endre({ volum: +vol.value }); } });
  vol.style.setProperty('--p', `${i.volum * 100}%`);
  const modell = (id: boolean, navn: string, under: string) => h('label.radio', null, h('input', { type: 'radio', name: 'kl-modell', checked: i.skolemodell === id, onchange: () => v.endre({ skolemodell: id }) }), h('span', null, navn, h('small', null, under)));
  return [h('h2', null, 'Innstillinger'),
    h('label.felt', null, h('span', null, 'Bildekvalitet'), kval),
    bryter('Lyd', i.lyd, (p) => v.endre({ lyd: p })), h('label.skyver', null, h('span', null, 'Lydstyrke'), vol),
    bryter('Etiketter på glasset', i.etiketter, (p) => v.endre({ etiketter: p })),
    bryter('Hurtigtaster', i.hurtigtaster, (p) => v.endre({ hurtigtaster: p })),
    h('fieldset', null, h('legend', null, 'Utregning av pH og likevekt'), modell(false, 'Som i virkeligheten', 'Tar også med at ioner trekker på hverandre. Tallene kan avvike litt fra læreboka.'), modell(true, 'Som i læreboka', 'Bare konsentrasjonene teller. I sterke løsninger kan fargen bli en annen enn i virkeligheten.'))];
}

export function oppsett(v: MenyValg): Node[] {
  const lab = v.k.t.lab, ul = h('ul.oppsettliste', { 'aria-label': 'Lagrede benker' }), varig = lager.varig();
  const navn = h('input.inn', { type: 'text', placeholder: 'Gi benken et navn', 'aria-label': 'Navn på benken', maxLength: 50, autocomplete: 'off', oninput: () => { ok.textContent = benker().some((b) => b.navn === navn.value.trim()) ? 'Lagre over' : 'Lagre'; } }), ok = h('button.knapp.primar', { type: 'submit' }, 'Lagre');
  const status = h('p.dempet', { role: 'status', hidden: varig }, 'Nettleseren husker ikke benkene etter at siden er lukket. Kopier benken for å ta vare på den.');
  const tegn = (fokus?: string) => {
    const l = benker(); bytt(ul, l.length ? l.map(rad) : h('li.dempet', null, 'Ingen benker er lagret ennå.'));
    if (fokus !== undefined) ([...ul.querySelectorAll<HTMLElement>('[data-navn]')].find((b) => b.dataset.navn === fokus) ?? navn).focus({ preventScroll: true });
  };
  const rad = (b: Benk): HTMLElement => {
    const li = h('li', null,
      h('button', { type: 'button', 'data-navn': b.navn, 'aria-label': `Åpne ${b.navn}`, onclick: () => v.apneBenk(b.data, `Åpnet «${b.navn}».`) }, h('b', null, b.navn), h('small', null, new Date(b.tid).toLocaleString('nb-NO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))),
      h('button.ikonknapp', { type: 'button', 'aria-label': `Endre navn på ${b.navn}`, title: 'Endre navn', onclick: () => {
        let ferdig = false; const slutt = (n: string) => { if (!ferdig) { ferdig = true; tegn(dopOm(b.navn, n)); } };
        const f = h('input.inn', { type: 'text', value: b.navn, maxLength: 50, 'aria-label': 'Nytt navn', onblur: () => slutt(f.value), onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); slutt(f.value); } else if (e.key === 'Escape') { e.stopPropagation(); slutt(b.navn); } } });
        bytt(li, f); f.focus(); f.select();
      } }, ikonEl('blyant', 18)),
      h('button.ikonknapp', { type: 'button', 'aria-label': `Slett ${b.navn}`, title: 'Slett', onclick: () => {
        const bort = slettBenk(b.navn); if (!bort) return;
        const a = h('button.lenke', { type: 'button', onclick: () => { angreSlett(bort); tegn(b.navn); } }, 'Angre'); bytt(li, h('span.dempet', null, `«${b.navn}» er slettet.`), a); a.focus({ preventScroll: true });
      } }, ikonEl('fjern', 18)));
    return li;
  };
  tegn();
  const lagre = () => {
    const n = navn.value.trim() || ledigNavn(''), gikk = lagreBenk(n, lab.lagre());
    if (!gikk && varig) { status.hidden = false; status.textContent = 'Det er ikke plass til flere benker i nettleseren. Denne huskes bare til siden lukkes. Slett noen, og lagre på nytt.'; }
    navn.value = ''; ok.textContent = 'Lagre'; tegn(n);
  };
  const inn = h('textarea.inn', { rows: 4, 'aria-label': 'Lim inn teksten til en benk', placeholder: 'Lim inn teksten her', spellcheck: false, oninput: () => { feil.hidden = true; } }), feil = h('p.obs', { hidden: true, role: 'alert' }, 'Dette er ikke en hel benk fra Kjemilab. Kopier teksten på nytt, helt fra starten til slutten.');
  const limInn = h('form.kopifelt', { hidden: true, onsubmit: (e: Event) => { e.preventDefault(); const d = fraTekst(inn.value); if (!d || !v.apneBenk(d, 'Benken er åpnet.')) { feil.hidden = false; inn.focus(); } } }, inn, feil, h('button.knapp.liten', { type: 'submit' }, 'Åpne benken'));
  const knapper = h('div.sprett-knapper', null,
    h('button.knapp.liten', { type: 'button', onclick: (e: Event) => { limInn.hidden = true; void kopier(e.currentTarget as HTMLElement, tilTekst(lab.lagre()), knapper); } }, ikonEl('kopier', 17), h('span', null, 'Kopier benken')),
    h('button.knapp.liten', { type: 'button', onclick: () => { limInn.hidden = !limInn.hidden; if (!limInn.hidden) inn.focus(); } }, ikonEl('apne', 17), h('span', null, 'Lim inn en benk')));
  return [h('h2', null, 'Lagrede benker'), h('form.lagre-rad', { onsubmit: (e: Event) => { e.preventDefault(); lagre(); } }, navn, ok), status, ul, knapper, limInn,
    h('button.knapp.fare', { type: 'button', onclick: () => v.nullstill() }, 'Rydd benken')];
}

export const TASTER: [string, string][] = [['/', 'Skriv hva du vil gjøre'], ['K', 'Kjemikalier'], ['U', 'Utstyr'], ['B', 'Håndbok'], ['O', 'Oppslag'], ['J', 'Journal'], ['Mellomrom', 'Pause og start'], ['0', 'Vis hele benken'], ['Ctrl Z', 'Angre'], ['+ −', 'Fortere og saktere'], ['N', 'Neste ting på benken'], ['R', 'Rør i det som er valgt'], ['Del', 'Fjern det som er valgt'], ['F', 'Se nærmere på det valgte'], ['H', 'Skjul alt utenom bildet'], ['Esc', 'Lukk']];
const KAMERA = typeof matchMedia === 'function' && erBeroring() ? 'Dra med én finger for å snu bildet, med to for å flytte det, og knip for å zoome. Knappen øverst viser hele benken igjen.' : 'Dra i bakgrunnen for å snu bildet, med høyre museknapp for å flytte det, og rull for å zoome. Knappen øverst viser hele benken igjen.';
export function hjelp(v: MenyValg): Node[] {
  return [h('h2', null, 'Hjelp'),
    h('ul.hjelpetekst', { html: ([['kjemikalier', 'Åpne <b>Kjemikalier</b>, velg stoff og mengde, og tilsett i det valgte glasset. Du kan også dra stoffet rett i et glass.'], ['utstyr', TRYKK + ' på utstyr for å ta det fram, eller dra det dit du vil ha det på benken.'], ['sikt', TRYKK + ' på et glass for å se hva som er i det, og hva du kan gjøre med det.'], ['handbok', 'Håndboka setter opp forsøk for deg og viser dem steg for steg.'], ['oversikt', KAMERA], ['lenke', `${TRYKK} på en kontakt og så på en annen for å koble en ledning mellom dem, eller dra fra den ene til den andre.`]] as [Ikon, string][]).map(([i, t]) => `<li>${ikon(i, 22)}<span>${t}</span></li>`).join('') }),
    h('dl.taster', { html: TASTER.map(([t, n]) => `<div><dt>${t.split(' ').map((x) => `<kbd>${esc(x)}</kbd>`).join(' ')}</dt><dd>${n}</dd></div>`).join('') }),
    h('button.knapp', { type: 'button', onclick: () => v.omvisning() }, 'Vis omvisningen på nytt')];
}

const PUNKTER: { ved: string; tittel: string; tekst: string }[] = [
  { ved: '.skinne [data-p="utstyr"]', tittel: 'Ta fram glassutstyr', tekst: TRYKK + ' på det du trenger, eller dra det ut på benken.' },
  { ved: '.skinne [data-p="kjemikalier"]', tittel: 'Finn kjemikaliene', tekst: 'Søk på vanlig navn, systematisk navn eller formel. Velg volum og konsentrasjon, eller gram.' },
  { ved: '.kommando', tittel: 'Eller bare skriv det', tekst: '«50 mL 0,1 M saltsyre i beger 1» virker akkurat som det står.' },
  { ved: '.skinne [data-p="handbok"]', tittel: 'Følg et forsøk', tekst: 'Håndboka setter opp hele forsøket og kan vise det steg for steg.' },
];
export function omvisning(rot: HTMLElement): void {
  rot.querySelector('.omvisning')?.remove();
  let i = 0;
  const for_ = document.activeElement as HTMLElement | null, boks = h('div.omvisning', { role: 'dialog', 'aria-label': 'Omvisning' });
  const slutt = () => { boks.remove(); rot.querySelector('.omvist')?.classList.remove('omvist'); removeEventListener('resize', plass); document.removeEventListener('click', andre, true); lager.sett('omvist', true); for_?.focus?.({ preventScroll: true }); };
  // Den som går rett i gang med noe annet, trenger ikke omvisningen lenger.
  const andre = (e: Event) => { const m = e.target as Element; const k = m.closest<HTMLElement>('button, canvas'); if (!boks.contains(m) && k) { slutt(); k.focus({ preventScroll: true }); } };
  document.addEventListener('click', andre, true);
  const plass = () => {
    const m = rot.querySelector<HTMLElement>(PUNKTER[i].ved); if (!m) return;
    rot.querySelector('.omvist')?.classList.remove('omvist'); m.classList.add('omvist');
    const r = m.getBoundingClientRect(), R = rot.getBoundingClientRect(), b = boks.getBoundingClientRect(), side = r.left - R.left < 100 && r.width < 120 && R.width > 760;
    const x = side ? r.right - R.left + 14 : Math.max(12, Math.min(R.width - b.width - 12, r.left - R.left + r.width / 2 - b.width / 2)), y = side ? Math.max(12, Math.min(R.height - b.height - 12, r.top - R.top + r.height / 2 - 34)) : r.top - R.top - b.height - 14;
    boks.dataset.pil = side ? 'v' : 'n';
    boks.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    boks.style.setProperty('--pil', `${Math.round(side ? r.top - R.top + r.height / 2 - y : r.left - R.left + r.width / 2 - x)}px`);
  };
  const vis = () => {
    const p = PUNKTER[i];
    bytt(boks, h('h2', null, p.tittel), h('p', null, p.tekst), h('div.omvisning-rad', null, h('span.dempet.tab', null, `${i + 1} av ${PUNKTER.length}`), h('button.lenke', { type: 'button', onclick: slutt }, 'Hopp over'), h('button.knapp.primar.liten', { type: 'button', onclick: () => { if (++i >= PUNKTER.length) slutt(); else vis(); } }, i === PUNKTER.length - 1 ? 'Kom i gang' : 'Neste')));
    plass(); boks.querySelector<HTMLElement>('.primar')!.focus({ preventScroll: true });
  };
  boks.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); slutt(); } });
  addEventListener('resize', plass);
  rot.append(boks); vis();
}
