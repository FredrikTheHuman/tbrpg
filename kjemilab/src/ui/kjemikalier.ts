/** Kjemikalieskapet: søk, filtre, stoffkort som reagensetikett, og mengdevelger. */
import type { Klasse, Reagens, Substance } from '../chem/types.ts';
import type { LabObject } from '../lab/types.ts';
import { bytt, erBeroring, h, lager, piltaster, settHtml, esc } from './dom.ts';
import { gjorDragbar } from './dra.ts';
import { ghs, hSetning } from './ghs.ts';
import { ikon, ikonEl } from './ikoner.ts';
import { delbart, hyllenavn, klassefarge, kortFormel, mengdeTekst, reagensNavn, type Kontekst, type Panel } from './kontekst.ts';
import { loselighet } from '../chem/parse.ts';
import { Mengdevelger } from './mengde.ts';
import type { Treff } from './tjenester.ts';
import { fast, formelHtml, FORM_NAVN, normaliser, stor, tall } from './tekst.ts';

type Filter = { id: string; navn: string; klasser: Klasse[]; farge: string };
const FILTRE: Filter[] = [
  { id: 'syre', navn: 'Syrer', klasser: ['syre'], farge: 'syre' }, { id: 'base', navn: 'Baser', klasser: ['base'], farge: 'base' },
  { id: 'salt', navn: 'Salter', klasser: ['salt', 'kompleks'], farge: 'salt' }, { id: 'metall', navn: 'Metaller', klasser: ['metall'], farge: 'metall' },
  { id: 'oksid', navn: 'Oksider', klasser: ['oksid', 'ikke-metall'], farge: 'oksid' },
  { id: 'organisk', navn: 'Organisk', klasser: ['organisk', 'biomolekyl', 'løsemiddel', 'polymer'], farge: 'organisk' },
  { id: 'indikator', navn: 'Indikatorer', klasser: ['indikator'], farge: 'indikator' },
  { id: 'husholdning', navn: 'Husholdning', klasser: ['husholdning'], farge: 'husholdning' }, { id: 'gass', navn: 'Gasser', klasser: ['gass'], farge: 'gass' },
];
const MAKS = 60;
/** Det som brukes oftest i naturfag og kjemi 1 og 2. */
const VANLIGE = ['HCl', 'H2SO4', 'etansyre', 'NaOH', 'NH3', 'H2O', 'NaCl', 'CuSO4_5H2O', 'AgNO3', 'NaHCO3', 'CaCO3', 'KMnO4', 'Mg', 'Zn', 'Cu', 'Fe', 'fenolftalein', 'bromtymolblatt', 'etanol', 'H2O2'];

export class Kjemikalieskap implements Panel {
  readonly id = 'kjemikalier'; readonly tittel = 'Kjemikalier'; readonly ikon = 'kjemikalier'; readonly tast = 'K'; readonly bredde = 372;
  readonly el: HTMLElement;
  private k: Kontekst;
  private sok: HTMLInputElement;
  private filter: string | null = null;
  private liste: HTMLElement;
  private oversikt: HTMLElement;
  private kort: HTMLElement;
  private tom: HTMLElement;
  private stoff: Substance | null = null;
  private mengde: Mengdevelger;
  private mal: HTMLSelectElement;
  private tilsett: HTMLButtonElement;
  private vist = MAKS;
  private favoritter: string[] = lager.hent('favoritter', []);
  private brukt: string[] = lager.hent('brukt', []);
  private rull = 0;

  constructor(k: Kontekst) {
    this.k = k;
    this.sok = h('input.inn', { type: 'search', placeholder: 'Navn, trivialnavn eller formel', 'aria-label': 'Søk i kjemikaliene', autocomplete: 'off', spellcheck: false,
      oninput: () => { this.vist = MAKS; this.tegnListe(); },
      onkeydown: (e: KeyboardEvent) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); this.liste.querySelector<HTMLElement>('.stoffrad')?.focus(); }
        if (e.key === 'Enter') { const f = this.liste.querySelector<HTMLElement>('.stoffrad'); if (f && this.sok.value) f.click(); }
      } });
    const tomSok = h('button.ikonknapp', { type: 'button', 'aria-label': 'Tøm søket', onclick: () => { this.sok.value = ''; this.tegnListe(); this.sok.focus(); } }, ikonEl('lukk', 16));
    const brikker = h('div.brikker', { role: 'group', 'aria-label': 'Filtrer på type' }, FILTRE.map((f) =>
      h('button.brikke', { type: 'button', 'aria-pressed': 'false', 'data-f': f.id, style: { '--k': `var(--${f.farge})` }, onclick: (e: Event) => {
        this.filter = this.filter === f.id ? null : f.id; this.vist = MAKS;
        for (const b of (e.currentTarget as HTMLElement).parentElement!.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.f === this.filter));
        this.tegnListe();
      } }, f.navn)));
    this.liste = h('div.stoffliste');
    piltaster(this.liste, '.stoffrad');
    this.tom = h('p.tomt', { hidden: true });
    this.oversikt = h('div.oversikt', null, h('div.fast-topp', null, h('div.sokefelt', null, ikonEl('lupe', 18), this.sok, tomSok), brikker), this.liste, this.tom);

    this.mengde = new Mengdevelger();
    this.mal = h('select.inn', { 'aria-label': 'Beholder', onchange: () => this.merkKnapp() });
    this.tilsett = h('button.knapp.primar', { type: 'button', onclick: () => this.utfor() }, 'Tilsett');
    this.kort = h('div.stoffkort', { hidden: true });
    this.el = h('div.kjemikalier', null, this.oversikt, this.kort);
    this.tegnListe();
  }

  vis(data?: unknown): void {
    if (typeof data === 'string') { const s = this.k.t.kjemi.stoff(data); if (s) return this.apne(s); }
    if (this.kort.hidden) { this.tegnListe(); if (!erBeroring()) this.sok.focus({ preventScroll: true }); }
    this.fyllMal();
  }
  oppdater(): void { if (!this.kort.hidden) this.fyllMal(); }

  // ---------------------------------------------------------------- liste

  private tegnListe(): void {
    const q = this.sok.value.trim(), f = FILTRE.find((x) => x.id === this.filter), kj = this.k.t.kjemi;
    this.el?.classList.toggle('soker', !!q);
    let grupper: { navn?: string; treff: Treff[] }[];
    if (q) grupper = [{ treff: kj.sok(q, { klasser: f?.klasser, maks: 200 }) }];
    else {
      const hylle = kj.stoffer().filter((s) => s.paaHylla);
      const alle = hylle.filter((s) => !f || s.klasse.some((c) => f.klasser.includes(c))).sort((a, b) => hyllenavn(a).localeCompare(hyllenavn(b), 'nb')).map((stoff) => ({ stoff }));
      const pluk = (ids: string[]) => ids.map((id) => kj.stoff(id)).filter((s): s is Substance => !!s && (!f || s.klasse.some((c) => f.klasser.includes(c)))).map((stoff) => ({ stoff }));
      const fav = pluk(this.favoritter), sist = pluk(this.brukt.filter((id) => !this.favoritter.includes(id))).slice(0, 6);
      grupper = [...(fav.length ? [{ navn: 'Favoritter', treff: fav }] : []), ...(sist.length ? [{ navn: 'Sist brukt', treff: sist }] : []),
        ...(f ? [] : [{ navn: 'Vanlige', treff: pluk(VANLIGE) }]), { navn: f && !fav.length && !sist.length ? undefined : f ? f.navn : 'Alle stoffer', treff: alle }];
    }
    let n = 0;
    const tot = grupper.reduce((a, g) => a + g.treff.length, 0);
    bytt(this.liste, grupper.map((g) => g.treff.length === 0 ? null : [
      g.navn ? h('h3.gruppe', null, g.navn) : null,
      h('ul', null, g.treff.map((t) => (n++ < this.vist ? h('li', null, this.rad(t, q)) : null))),
    ]), tot > this.vist ? h('button.knapp.mer', { type: 'button', onclick: () => { this.vist += 120; this.tegnListe(); } }, `Vis flere (${tot - this.vist})`) : null);
    this.tom.hidden = tot > 0;
    if (!tot) bytt(this.tom, q ? `Fant ikke «${q}»` : 'Ingen stoffer her', f ? ` blant ${f.navn.toLowerCase()}. ` : '. ',
      f ? h('button.lenke', { type: 'button', onclick: () => { this.filter = null; for (const b of this.el.querySelectorAll('.brikke')) b.setAttribute('aria-pressed', 'false'); this.tegnListe(); } }, 'Søk i hele skapet') : 'Prøv trivialnavn, systematisk navn eller formel.');
  }

  private rad(t: Treff, q: string): HTMLElement {
    const s = t.stoff, navn = hyllenavn(s), andre = [s.navn, ...s.trivial].filter((x) => x !== navn), under = t.via && normaliser(t.via) !== normaliser(navn) ? [t.via, ...andre.filter((x) => x !== t.via)] : andre;
    const b = h('button.stoffrad', { type: 'button', style: { '--k': klassefarge(s) }, onclick: () => this.apne(s) });
    b.innerHTML = `<span class="stoffrad-navn">${merk(q ? stor(navn) : delbart(stor(navn)), q)}${under.length ? `<small>${merk(under.slice(0, 3).join(', '), q)}</small>` : ''}</span>`
      + `<span class="stoffrad-formel">${formelHtml(kortFormel(s)).replace(/·/g, '<wbr>·')}</span><span class="stoffrad-ghs">${s.ghs.slice(0, 3).map((g) => ghs(g, 20)).join('')}</span>`;
    gjorDragbar(b, this.k, () => ({ reagens: new Mengdevelger(s).verdi() ?? undefined, etikett: stor(s.navn) }));
    return b;
  }

  // ---------------------------------------------------------------- stoffkort

  apne(s: Substance): void {
    if (this.kort.hidden) this.rull = this.oversikt.closest('.panel-innhold')?.scrollTop ?? 0;
    this.stoff = s;
    this.mengde.sett(s);
    this.oversikt.hidden = true; this.kort.hidden = false;
    const fav = h('button.ikonknapp', { type: 'button', 'aria-label': 'Favoritt', onclick: () => {
      this.favoritter = this.favoritter.includes(s.id) ? this.favoritter.filter((x) => x !== s.id) : [s.id, ...this.favoritter];
      lager.sett('favoritter', this.favoritter); tegnFav();
    } });
    const tegnFav = () => { const p = this.favoritter.includes(s.id); fav.setAttribute('aria-pressed', String(p)); fav.innerHTML = ikon(p ? 'stjernefull' : 'stjerne', 20); };
    tegnFav();
    const etikett = h('article.etikett', { style: { '--k': klassefarge(s) } });
    etikett.innerHTML = etikettHtml(s, this.k.t.kjemi.molarMasse(s.formula));
    gjorDragbar(etikett, this.k, () => { const r = this.mengde.verdi(); return r ? { reagens: r, etikett: stor(s.navn) } : null; });
    bytt(this.kort,
      h('div.kort-topp', null, h('button.lenke.tilbake', { type: 'button', onclick: () => this.lukk() }, ikonEl('tilbake', 18), 'Alle stoffer'), fav),
      etikett,
      h('form.dosering', { onsubmit: (e: Event) => { e.preventDefault(); this.utfor(); }, 'aria-label': 'Mengde' }, this.mengde.el,
        h('div.dosering-knapper', null,
          h('div.tilsett-i', null, this.tilsett, this.mal),
          h('button.knapp', { type: 'button', onclick: () => this.settFram() }, 'Sett fram på benken'))),
      h('p.stoffkort-tekst', null, s.beskrivelse),
      fakta(s));
    this.fyllMal(true);
    const inn = this.kort.closest('.panel-innhold'); if (inn) inn.scrollTop = 0;
    if (!erBeroring()) this.mengde.fokus();
  }
  private lukk(): void {
    this.kort.hidden = true; this.oversikt.hidden = false; this.tegnListe();
    const inn = this.oversikt.closest('.panel-innhold'); if (inn) inn.scrollTop = this.rull;
    if (!erBeroring()) this.sok.focus({ preventScroll: true });
  }

  private fyllMal(velg = false): void {
    const b = this.k.beholdere(), v = this.k.valgt(), for_ = this.mal.value;
    const html = b.map((o) => `<option value="${esc(o.id)}">${esc(this.k.navn(o))}</option>`).join('') || '<option value="">Et nytt glass</option>';
    if (settHtml(this.mal, html) || velg) {
      const sist = this.k.sist(), on = v && b.includes(v) ? v.id : velg && sist && b.includes(sist) ? sist.id : b.some((o) => o.id === for_) ? for_ : b[0]?.id ?? '';
      this.mal.value = on;
    }
    if (v && v.mix && document.activeElement !== this.mal && this.sistValgt !== v.id && b.some((o) => o.id === v.id)) this.mal.value = v.id;
    this.sistValgt = v?.id ?? null;
    this.merkKnapp();
  }
  private sistValgt: string | null = null;
  private merkKnapp(): void {
    const t = this.mal.value ? 'Tilsett i' : 'Tilsett i nytt beger';
    if (this.tilsett.textContent !== t) this.tilsett.textContent = t;
    this.mal.hidden = !this.mal.value;
  }

  private utfor(): void {
    const s = this.stoff, r = this.mengde.verdi();
    if (!s || !r) return this.mengde.visFeil();
    let til: string = this.mal.value;
    if (!til) {
      til = this.k.nyId('begerglass');
      const mL = r.mL ?? 0;
      if (!this.k.utfor({ a: 'ta-fram', type: 'begerglass', id: til, storrelse: mL > 200 ? '600' : mL > 80 ? '250' : '100' })) return;
    }
    if (this.k.utfor({ a: 'tilsett', til, hva: r })) { this.husk(s); this.k.velg(til); this.kvitter(`${mengdeTekst(r)} tilsatt`); }
  }
  private settFram(): void {
    const s = this.stoff, r = this.mengde.verdi();
    if (!s || !r) return this.mengde.visFeil();
    const id = this.k.nyId('reagensflaske');
    if (this.k.utfor({ a: 'ta-fram', type: 'reagensflaske', id, storrelse: (r.mL ?? 0) > 100 ? '500' : '100', etikett: reagensNavn(s, r), innhold: [r] })) { this.husk(s); this.k.velg(id); }
  }
  private husk(s: Substance): void { this.brukt = [s.id, ...this.brukt.filter((x) => x !== s.id)].slice(0, 12); lager.sett('brukt', this.brukt); }
  private kvitter(t: string): void {
    this.tilsett.innerHTML = `${ikon('hake', 18)}${esc(t)}`;
    setTimeout(() => { this.tilsett.textContent = ''; this.merkKnapp(); }, 1300);
  }
  /** Brukes av Ui når noe slippes i 3D-bildet. */
  brukIObjekt(o: LabObject, r: Reagens): void {
    const s = this.k.t.kjemi.stoff(r.sub);
    if (this.k.utfor({ a: 'tilsett', til: o.id, hva: r }) && s) this.husk(s);
  }
}

function merk(tekst: string, q: string): string {
  if (!q) return esc(tekst);
  const i = normaliser(tekst).length === tekst.length ? normaliser(tekst).indexOf(normaliser(q)) : tekst.toLowerCase().indexOf(q.toLowerCase());
  return i < 0 ? esc(tekst) : `${esc(tekst.slice(0, i))}<mark>${esc(tekst.slice(i, i + q.length))}</mark>${esc(tekst.slice(i + q.length))}`;
}

export function etikettHtml(s: Substance, M: number | null): string {
  const hs = (s.H ?? []).map(hSetning);
  const navn = hyllenavn(s), andre = [s.navn, ...s.trivial].filter((x) => x !== navn);
  return `<header><h3>${esc(stor(navn))}</h3>${andre.length ? `<p>${esc(andre.slice(0, 5).join(', '))}</p>` : ''}</header>
<div class="etikett-midt"><div class="etikett-formel">${formelHtml(s.formula) || 'Blanding'}</div>
<dl class="tab">${M && !s.blanding ? `<div><dt><i class="str">M</i></dt><dd>${fast(M, 2)} g/mol</dd></div>` : ''}${s.cas ? `<div><dt>CAS</dt><dd>${esc(s.cas)}</dd></div>` : ''}<div><dt>Type</dt><dd>${esc(s.klasse.map((c) => c).join(', '))}</dd></div></dl></div>
${s.ghs.length || hs.length ? `<div class="etikett-fare"><div class="etikett-ghs">${s.ghs.map((g) => ghs(g, 46)).join('')}</div><div>${s.signal ? `<strong>${s.signal}</strong> ` : ''}${hs.map(([, t]) => esc(t)).join(' ')}</div></div>` : '<div class="etikett-fare ingen">Ikke merkepliktig.</div>'}`;
}

function fakta(s: Substance): HTMLElement {
  const r: [string, string][] = [];
  const fase = { s: 'fast stoff', l: 'væske', g: 'gass' }[s.fase];
  r.push(['Utseende', `<span class="fargeprove" style="background:${s.farge}"></span>${stor(fase)}${s.metallisk ? ', metallglans' : ''}${s.former.length ? `. Finnes som ${s.former.map((f) => FORM_NAVN[f]).join(', ')}` : ''}`]);
  const l = loselighet(s, 20);
  if (s.aq?.fri) r.push(['I vann', 'Blandbar i alle forhold']);
  else if (l != null) r.push(['I vann', `${tall(l)} g per 100 g vann (20 °C)`]);
  else if (s.aq?.logK != null) r.push(['I vann', 'Tungtløselig']);
  else if (!s.blanding) r.push(['I vann', 'Løses ikke']);
  if (s.org != null) r.push(['I heptan', s.org === 'fri' ? 'Blandbar i alle forhold' : `${tall(s.org)} g per 100 mL`]);
  if (s.smp != null) r.push(['Smeltepunkt', `${tall(s.smp, 4)} °C`]);
  if (s.kp != null) r.push(['Kokepunkt', `${tall(s.kp, 4)} °C`]);
  if (s.tetthet != null) r.push(['Tetthet', `${tall(s.tetthet, 4)} g/cm³`]);
  if (s.flammefarge) r.push(['Flammefarge', `<span class="fargeprove" style="background:${s.flammefarge.hex}"></span>${stor(s.flammefarge.navn)}`]);
  if (s.losning?.merknad) r.push(['Merk', esc(s.losning.merknad)]);
  return h('dl.fakta', { html: r.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('') });
}
