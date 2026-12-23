/** Menyene oppe til høyre: innstillinger, oppsett (lagre og åpne), hjelp, og omvisningen første gang. */
import { h, lager, bytt, esc } from './dom.ts';
import { ikon, ikonEl, type Ikon } from './ikoner.ts';
import type { Kontekst } from './kontekst.ts';
import type { Innstillinger, Kvalitet } from './tjenester.ts';

export interface MenyValg { k: Kontekst; endre(d: Partial<Innstillinger>): void; nullstill(): void; omvisning(): void }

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
    h('fieldset', null, h('legend', null, 'Regnemodell'), modell(true, 'Skolemodell', 'pH og likevekt regnes med konsentrasjoner, som i læreboka.'), modell(false, 'Virkelighetsnær', 'Tar med at ioner påvirker hverandre (aktivitet). pH kan avvike litt fra læreboka.'))];
}

interface Lagret { navn: string; tid: number; data: unknown }
export function oppsett(v: MenyValg): Node[] {
  const lab = v.k.t.lab, ul = h('ul.oppsettliste'), les = () => lager.hent<Lagret[]>('oppsett', []);
  const navn = h('input.inn', { type: 'text', placeholder: 'Navn på oppsettet', 'aria-label': 'Navn på oppsettet', maxLength: 50 });
  const tegn = () => { const l = les(); bytt(ul, l.length ? l.map((o, i) => h('li', null,
    h('button', { type: 'button', onclick: () => { lab.gjenopprett(o.data); v.k.velg(null); v.k.varsel('info', `Åpnet «${o.navn}».`); } }, h('b', null, o.navn), h('small', null, new Date(o.tid).toLocaleString('nb-NO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))),
    h('button.ikonknapp', { type: 'button', 'aria-label': `Slett ${o.navn}`, onclick: () => { const n = les(); n.splice(i, 1); lager.sett('oppsett', n); tegn(); } }, ikonEl('fjern', 18)))) : h('li.dempet', null, 'Ingen lagrede oppsett.')); };
  tegn();
  const lagre = () => {
    const n = navn.value.trim() || `Oppsett ${les().length + 1}`, ny = [{ navn: n, tid: Date.now(), data: lab.lagre() }, ...les().filter((x) => x.navn !== n)].slice(0, 20);
    if (!lager.sett('oppsett', ny)) v.k.varsel('advarsel', 'Nettleseren lar oss ikke lagre varig. Oppsettet huskes til du lukker siden. Last det ned som fil for å ta vare på det.');
    navn.value = ''; tegn();
  };
  const fil = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const f = fil.files?.[0]; if (!f) return; try { lab.gjenopprett(JSON.parse(await f.text())); v.k.velg(null); } catch { v.k.varsel('advarsel', 'Fila lot seg ikke lese som et oppsett fra Kjemilab.'); } } });
  return [h('h2', null, 'Oppsett'),
    h('form.lagre-rad', { onsubmit: (e: Event) => { e.preventDefault(); lagre(); } }, navn, h('button.knapp.primar', { type: 'submit' }, 'Lagre')), ul,
    h('div.sprett-knapper', null, h('button.knapp.liten', { type: 'button', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(lab.lagre())], { type: 'application/json' })), download: 'kjemilab-oppsett.json' }); a.click(); URL.revokeObjectURL(a.href); } }, ikonEl('lastned', 17), 'Last ned'), h('button.knapp.liten', { type: 'button', onclick: () => fil.click() }, ikonEl('apne', 17), 'Åpne fil'), fil),
    h('button.knapp.fare', { type: 'button', onclick: (e: Event) => { const b = e.currentTarget as HTMLButtonElement; if (b.dataset.sikker) v.nullstill(); else { b.dataset.sikker = '1'; b.textContent = 'Trykk en gang til for å rydde alt'; setTimeout(() => { delete b.dataset.sikker; b.textContent = 'Rydd hele benken'; }, 3500); } } }, 'Rydd hele benken')];
}

export const TASTER: [string, string][] = [['/', 'Skriv en kommando'], ['K', 'Kjemikalier'], ['U', 'Utstyr'], ['B', 'Håndbok'], ['O', 'Oppslag'], ['J', 'Journal'], ['Mellomrom', 'Pause og start'], ['+ −', 'Fortere og saktere'], ['N', 'Neste ting på benken'], ['R', 'Rør i det som er valgt'], ['Del', 'Fjern det som er valgt'], ['F', 'Se nærmere på det valgte'], ['H', 'Skjul alt utenom bildet'], ['Esc', 'Lukk']];
export function hjelp(v: MenyValg): Node[] {
  return [h('h2', null, 'Hjelp'),
    h('ul.hjelpetekst', { html: ([['kjemikalier', 'Åpne <b>Kjemikalier</b>, velg stoff og mengde, og tilsett i det valgte glasset. Du kan også dra stoffet rett i et glass.'], ['utstyr', 'Klikk på utstyr for å ta det fram, eller dra det dit du vil ha det på benken.'], ['sikt', 'Klikk på et glass for å se hva som er i det, og hva du kan gjøre med det.'], ['handbok', 'Håndboka setter opp forsøk for deg og viser dem steg for steg.']] as [Ikon, string][]).map(([i, t]) => `<li>${ikon(i, 22)}<span>${t}</span></li>`).join('') }),
    h('dl.taster', { html: TASTER.map(([t, n]) => `<div><dt>${t.split(' ').map((x) => `<kbd>${esc(x)}</kbd>`).join(' ')}</dt><dd>${n}</dd></div>`).join('') }),
    h('button.knapp', { type: 'button', onclick: () => v.omvisning() }, 'Vis omvisningen på nytt')];
}

const PUNKTER: { ved: string; tittel: string; tekst: string }[] = [
  { ved: '.skinne [data-p="utstyr"]', tittel: 'Ta fram glassutstyr', tekst: 'Klikk på det du trenger, eller dra det ut på benken.' },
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
