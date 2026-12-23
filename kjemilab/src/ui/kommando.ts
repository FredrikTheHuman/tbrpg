/** Kommandolinja nederst: fri tekst med løpende tolkning og forslag. */
import type { EquipmentDef, LabObject } from '../lab/types.ts';
import { norm, sokUtstyr } from '../lab/catalog.ts';
import { esc, h, lager, settHtml } from './dom.ts';
import { ghs } from './ghs.ts';
import { ikonEl } from './ikoner.ts';
import { halvferdig, tolkKommando, type Kommando, type TolkKontekst } from './kommandotolk.ts';
import { klassefarge, mengdeTekst, reagensNavn, type Kontekst } from './kontekst.ts';
import type { Tolkning, Treff } from './tjenester.ts';
import { formelHtml, grader, kons, masse, normaliser, stoffmengde, stor, volum } from './tekst.ts';

interface Forslag { html: string; tekst: string; /** Utføres straks i stedet for å fylle inn. */ kjor?: boolean }
const EKSEMPLER = ['50 mL 0,1 M saltsyre i begeret', '2 g natron', '3 dråper fenolftalein', '250 mL beger', '3 cm magnesiumbånd', 'hell begeret i kolben'];

export class Kommandolinje {
  readonly el: HTMLElement;
  private k: Kontekst;
  private inn: HTMLInputElement;
  private tolkning = h('div.kommando-tolkning', { 'aria-live': 'polite', id: 'kl-tolkning' });
  private liste = h('ul.kommando-forslag', { role: 'listbox', id: 'kl-forslag', 'aria-label': 'Forslag' });
  private boks: HTMLElement;
  private forslag: Forslag[] = [];
  private i = -1;
  private historie: string[] = lager.hent('kommandoer', []);
  private hist = -1;
  private styr: (hva: 'pause' | 'start' | 'nullstill' | 'hjelp') => void;

  constructor(k: Kontekst, styr: Kommandolinje['styr']) {
    this.k = k; this.styr = styr;
    this.inn = h('input', { type: 'text', placeholder: 'Skriv hva du vil gjøre, for eksempel 50 mL 0,1 M saltsyre', 'aria-label': 'Kommandolinje', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'kl-forslag', 'aria-describedby': 'kl-tolkning', 'aria-autocomplete': 'list', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterKeyHint: 'go',
      oninput: () => { this.hist = -1; this.i = -1; this.tegn(); }, onfocus: () => this.tegn(), onkeydown: (e: KeyboardEvent) => this.tast(e) });
    this.boks = h('div.kommando-boks', { hidden: true }, this.liste, this.tolkning);
    this.el = h('form.kommando', { role: 'search', 'aria-label': 'Kommando', onsubmit: (e: Event) => { e.preventDefault(); this.utfor(); } }, this.boks,
      h('div.kommando-felt', null, ikonEl('fram', 18), this.inn, h('kbd', { 'aria-hidden': 'true' }, '/'), h('button.ikonknapp.kommando-ok', { type: 'submit', 'aria-label': 'Utfør' }, ikonEl('lenke', 20))));
    this.el.addEventListener('focusout', (e) => { if (!this.el.contains(e.relatedTarget as Node | null)) this.lukk(); });
    this.liste.addEventListener('pointerdown', (e) => e.preventDefault());
    this.liste.addEventListener('click', (e) => { const li = (e.target as HTMLElement).closest<HTMLElement>('li[data-i]'); if (li) this.velg(+li.dataset.i!); });
  }
  fokus(start?: string): void { if (start !== undefined) this.inn.value = start; this.inn.focus(); this.inn.select(); }
  private lukk(): void { this.boks.hidden = true; this.inn.setAttribute('aria-expanded', 'false'); }

  private ktx(): TolkKontekst { const k = this.k; return { kjemi: k.t.kjemi, objekter: [...k.t.lab.objekter()], navn: (o) => k.navn(o), def: (o) => k.def(o), valgt: k.valgt(), pH: (o) => k.t.lab.analyse(o)?.pH ?? null, nyId: (t) => k.nyId(t) }; }

  private tast(e: KeyboardEvent): void {
    const n = this.forslag.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.inn.value || this.hist >= 0) { // bla i tidligere kommandoer
        if (e.key === 'ArrowUp' && this.hist < this.historie.length - 1) this.inn.value = this.historie[++this.hist];
        else if (e.key === 'ArrowDown' && this.hist >= 0) this.inn.value = this.hist-- ? this.historie[this.hist] ?? '' : '';
        if (this.hist >= 0 || !n) { this.tegn(); return; }
      }
      if (n) { this.i = e.key === 'ArrowDown' ? (this.i + 1) % n : (this.i - 1 + n) % n; this.merk(); }
    } else if (e.key === 'Tab' && !e.shiftKey && n && this.inn.value && !this.forslag[Math.max(0, this.i)].kjor) { e.preventDefault(); this.velg(Math.max(0, this.i)); }
    else if (e.key === 'Enter' && this.i >= 0) { e.preventDefault(); this.velg(this.i); }
    else if (e.key === 'Escape') { e.stopPropagation(); if (this.inn.value) { this.inn.value = ''; this.tegn(); } else this.inn.blur(); }
  }
  private merk(): void {
    [...this.liste.children].forEach((c, j) => c.setAttribute('aria-selected', String(j === this.i)));
    if (this.i >= 0) { this.inn.setAttribute('aria-activedescendant', `kl-f${this.i}`); this.liste.children[this.i].scrollIntoView({ block: 'nearest' }); } else this.inn.removeAttribute('aria-activedescendant');
  }
  private velg(i: number): void {
    const f = this.forslag[i]; if (!f) return;
    this.inn.value = f.tekst; this.i = -1; this.inn.focus();
    if (f.kjor) this.utfor(); else this.tegn();
  }

  // ---------------------------------------------------------------- forslag og tolkning

  private tegn(): void {
    const t = this.inn.value, c = this.ktx();
    this.forslag = t.trim() ? this.lagForslag(t, c) : this.start(c);
    settHtml(this.liste, this.forslag.map((f, i) => `<li role="option" id="kl-f${i}" data-i="${i}" aria-selected="false">${f.html}</li>`).join(''));
    this.liste.hidden = !this.forslag.length;
    settHtml(this.tolkning, t.trim() ? this.forsta(tolkKommando(t, c)) : '');
    this.tolkning.hidden = !t.trim();
    this.boks.hidden = this.liste.hidden && this.tolkning.hidden;
    this.inn.setAttribute('aria-expanded', String(!this.liste.hidden));
    this.merk();
  }
  private start(c: TolkKontekst): Forslag[] {
    const har = (n: RegExp) => c.objekter.some((o) => n.test(o.type)), eks = EKSEMPLER.filter((e) => (/^hell/.test(e) ? har(/beger/) && har(/kolbe/) : /begeret/.test(e) ? har(/beger/) : true));
    return [...this.historie.slice(0, 2).map((t) => ({ html: `<span>${esc(t)}</span><small>nylig</small>`, tekst: t })), ...eks.map((t) => ({ html: `<span>${esc(t)}</span>`, tekst: t }))].slice(0, 6);
  }
  private lagForslag(t: string, c: TolkKontekst): Forslag[] {
    const d = halvferdig(t, c), foran = t.slice(0, d.fra), q = d.tekst.trim(), ut: Forslag[] = [];
    if (d.venter === 'objekt') {
      const n = q.toLowerCase();
      for (const o of c.objekter) if ((o.mix || !/hell|tilsett/i.test(foran)) && (!n || c.navn(o).toLowerCase().includes(n) || o.id.includes(n))) ut.push({ html: this.objektHtml(o), tekst: foran + c.navn(o).toLowerCase() });
      return ut.length === 1 && ut[0].tekst === t ? [] : ut.slice(0, 6);
    }
    if (!q) return [];
    if (d.venter === 'alt') {
      const qu = norm(q), passer = (u: EquipmentDef) => [u.navn, ...u.synonymer].some((n) => norm(n).startsWith(qu));
      for (const u of sokUtstyr(q).filter(passer).slice(0, 2)) if (q.length > 1) ut.push({ html: `<span>${esc(u.navn)}</span><small>${u.storrelser && u.storrelser.length > 1 ? u.storrelser.map((s) => s.mL).filter(Boolean).join(', ') + ' mL' : 'utstyr'}</small>`, tekst: foran + u.navn.toLowerCase() });
    }
    // Navn som begynner slik det er skrevet, kommer først: «salts» er på vei mot saltsyre
    const qn = normaliser(q), begynner = (x: Treff) => [x.stoff.navn, ...x.stoff.trivial].some((n) => normaliser(n).startsWith(qn)), alle = this.k.t.kjemi.sok(q, { maks: 8 });
    const treff = (alle.some(begynner) ? alle.filter(begynner) : alle).slice(0, 6);
    for (const { stoff: s, via } of treff) {
      const navn = via ?? s.trivial.find((x) => x.toLowerCase().startsWith(q.toLowerCase())) ?? s.navn, mengde = d.venter === 'alt' ? (s.klasse.includes('indikator') ? '3 dråper ' : s.losning || s.aq?.s ? '50 mL 0,1 M ' : s.fase === 's' ? '1 g ' : '50 mL ') : '';
      if ((foran + navn).toLowerCase() === t.trim().toLowerCase()) continue;
      ut.push({ html: `<i class="stripe" style="background:${klassefarge(s)}"></i><span>${esc(stor(navn))}${navn.toLowerCase() !== s.navn.toLowerCase() ? ` <small>${esc(s.navn)}</small>` : ''}</span><small>${formelHtml(s.formula)}</small>`, tekst: foran + mengde + navn });
    }
    return ut.slice(0, 6);
  }
  private objektHtml(o: LabObject): string {
    const a = o.mix ? this.k.t.lab.analyse(o) : null, v = a ? a.vPolar + a.vOrg : 0;
    return `<span>${esc(this.k.navn(o))}</span><small>${a ? (v > 0.01 ? volum(v) + `, ${grader(a.T, 0)}` : a.solids.length ? esc(a.solids[0].navn) : 'tom') : ''}</small>`;
  }

  private forsta(c: Kommando): string {
    if (c.slag === 'ukjent') return `<p class="obs">${esc(c.feil)}</p>`;
    if (c.slag === 'utstyr') return `<p><b>Ta fram</b> ${c.antall > 1 ? `${c.antall} ` : ''}${esc(c.def.navn.toLowerCase())}${c.storrelse ? `, ${esc(c.def.storrelser!.find((s) => s.id === c.storrelse)!.navn)}` : ''}</p>`;
    if (c.slag === 'handling') return `<p><b>${esc(c.tekst)}</b></p>`;
    if (c.slag === 'velg') return `<p><b>Velg</b> ${esc(this.k.navn(c.objekt))}</p>`;
    if (c.slag === 'styring') return `<p><b>${{ pause: 'Sett på pause', start: 'Start igjen', nullstill: 'Rydd hele benken', hjelp: 'Vis hjelp' }[c.hva]}</b></p>`;
    const til = c.mal ? `i ${esc(this.k.navn(c.mal))}${c.malErValgt ? ' <small>(valgt)</small>' : ''}` : c.nyttMal ? `i nytt ${esc(c.nyttMal.def.navn.toLowerCase())}` : 'i flaske på benken';
    return (c.flere ?? [c.tolkning]).map((t) => this.lesTolkning(t, til)).join('');
  }
  private lesTolkning(t: Tolkning, til: string): string {
    const s = t.stoff, r = t.reagens;
    if (!r || !s) return `<p>${s ? `<b>${esc(stor(s.navn))}</b> ${formelHtml(s.formula)}. ` : ''}<span class="obs">${esc(t.feil ?? 'Hvor mye?')}</span></p>`;
    const tall = [t.mol != null ? `<i>n</i> = ${stoffmengde(t.mol)}` : '', t.gram != null && (r.g == null || r.pst != null) ? `<i>m</i> = ${masse(t.gram)}` : '', r.T != null ? grader(r.T, 0) : ''].filter(Boolean).join(', ');
    return `<p class="kommando-les"><b>${esc(mengdeTekst(r))}</b>${r.M != null ? `<b>${kons(r.M)}</b>` : ''}<span class="kommando-stoff" style="--k:${klassefarge(s)}">${esc(stor(reagensNavn(s, { sub: s.id, M: r.M }).split(',')[0]))} ${formelHtml(s.formula)}</span><span>${til}</span></p>`
      + `<p class="dempet">${tall}${s.ghs.length ? `<span class="kommando-ghs">${s.ghs.slice(0, 4).map((g) => ghs(g, 20)).join('')}</span>` : ''}</p>${t.advarsel ? `<p class="obs">${esc(t.advarsel)}</p>` : ''}`;
  }

  private utfor(): void {
    const t = this.inn.value.trim(); if (!t) return;
    const k = this.k, c = tolkKommando(t, this.ktx());
    if (c.slag === 'ukjent' || (c.slag === 'tilsett' && !c.tolkning.reagens)) { this.tegn(); this.tolkning.classList.remove('rist'); void this.tolkning.offsetWidth; this.tolkning.classList.add('rist'); return; }
    this.historie = [t, ...this.historie.filter((x) => x !== t)].slice(0, 30); lager.sett('kommandoer', this.historie);
    if (c.slag === 'styring') this.styr(c.hva);
    else if (c.slag === 'velg') { k.velg(c.objekt.id); k.send('kameraMot', c.objekt.id); }
    else {
      const a = c.handlinger;
      // Uten mål settes hvert stoff fram i sin egen flaske
      if (c.slag === 'tilsett' && !a.length) for (const { reagens: r, stoff } of c.flere ?? [c.tolkning]) {
        const id = k.nyId('reagensflaske');
        if (!k.utfor({ a: 'ta-fram', type: 'reagensflaske', id, storrelse: (r!.mL ?? 0) > 100 ? '500' : '100', etikett: reagensNavn(stoff, r!), innhold: [r!] })) return;
        k.velg(id);
      }
      if (!a.every((x) => k.utfor(x))) return;
      const f = a[0]; if (!f) { /* flaskene er alt valgt */ } else if (f.a === 'ta-fram') k.velg(f.id); else if (f.a === 'tilsett' || f.a === 'hell') k.velg(f.til);
    }
    this.inn.value = ''; this.hist = -1; this.i = -1; this.tegn(); this.lukk(); // lista skal ikke dekke det som skjer på benken
  }
}
