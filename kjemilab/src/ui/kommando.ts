/** Kommandolinja nederst: fri tekst med løpende tolkning og forslag. */
import type { Action, LabObject } from '../lab/types.ts';
import { esc, h, lager, settHtml } from './dom.ts';
import { ghs } from './ghs.ts';
import { ikonEl } from './ikoner.ts';
import { iSetning, liten, tolkKontekst, type TolkKontekst } from './finn.ts';
import { lagForslag, menteForslag, startforslag, tolkMedForslag, varmOpp, type Forslag } from './forslag.ts';
import { flasker } from './kommandoplan.ts';
import { tolkKommando, type Kommando, type Styring } from './kommandotolk.ts';
import { klassefarge, mengdeTekst, reagensNavn, type Kontekst } from './kontekst.ts';
import type { Tolkning } from './tjenester.ts';
import { formelHtml, grader, kons, masse, stoffmengde, stor, volum } from './tekst.ts';
import { proveVidere } from './utforsk.ts';

const STYRING: Record<Styring, string> = { pause: 'Sett tiden på pause', start: 'Start tiden igjen', nullstill: 'Rydd hele benken', hjelp: 'Vis hjelp', fortere: 'La tiden gå fortere', saktere: 'La tiden gå saktere', lys: 'Slå på lyset', mørkt: 'Mørklegg rommet', angre: 'Angre det siste du gjorde' };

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
  private styr: (hva: Styring) => void;
  private varm = false;

  constructor(k: Kontekst, styr: Kommandolinje['styr']) {
    this.k = k; this.styr = styr;
    this.inn = h('input', { type: 'text', placeholder: 'Skriv hva du vil gjøre, for eksempel bland eddik og natron', 'aria-label': 'Skriv hva du vil gjøre', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'kl-forslag', 'aria-describedby': 'kl-tolkning', 'aria-autocomplete': 'list', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterKeyHint: 'go',
      oninput: () => { this.hist = -1; this.i = -1; this.tegn(); }, onfocus: () => { this.tegn(); if (!this.varm) { this.varm = true; (globalThis.requestIdleCallback ?? setTimeout)(() => varmOpp(this.ktx())); } }, onkeydown: (e: KeyboardEvent) => this.tast(e) });
    this.boks = h('div.kommando-boks', { hidden: true }, this.liste, this.tolkning);
    this.el = h('form.kommando', { 'aria-label': 'Skrivefelt', onsubmit: (e: Event) => { e.preventDefault(); this.utfor(); } }, this.boks,
      h('div.kommando-felt', null, ikonEl('fram', 18), this.inn, h('kbd', { 'aria-hidden': 'true' }, '/'), h('button.ikonknapp.kommando-ok', { type: 'submit', 'aria-label': 'Utfør' }, ikonEl('lenke', 20))));
    this.el.addEventListener('focusout', (e) => { if (!this.el.contains(e.relatedTarget as Node | null)) this.lukk(); });
    this.liste.addEventListener('pointerdown', (e) => e.preventDefault());
    this.inn.addEventListener('click', () => { if (this.boks.hidden) this.tegn(); }); // feltet har ofte fokus fra før
    this.liste.addEventListener('click', (e) => { const li = (e.target as HTMLElement).closest<HTMLElement>('li[data-i]'); if (li) this.velg(+li.dataset.i!); });
  }
  fokus(start?: string): void { if (start !== undefined) this.inn.value = start; this.inn.focus(); this.inn.select(); }
  private lukk(): void { this.boks.hidden = true; this.inn.setAttribute('aria-expanded', 'false'); }

  private ktx(): TolkKontekst { return tolkKontekst(this.k.t, this.k.valgt(), this.k.sist()); }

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

  private tegn(ferdig = false): void {
    const t = this.inn.value, c = this.ktx();
    this.forslag = t.trim() ? lagForslag(t, c, this.historie) : startforslag(c, this.historie, this.videre(c));
    const les = t.trim() ? tolkMedForslag(t, c, this.forslag) : null;
    if (ferdig && les?.slag === 'ukjent' && les.mente) this.forslag = menteForslag(t, les.mente, c);
    settHtml(this.liste, this.forslag.map((f, i) => `<li role="option" id="kl-f${i}" data-i="${i}" aria-selected="false">${this.html(f)}</li>`).join(''));
    this.liste.hidden = !this.forslag.length;
    const uklar = les?.slag === 'ukjent' || (les?.slag === 'tilsett' && !les.flere && !les.tolkning.reagens && this.forslag[0]?.stoff !== les.tolkning.stoff), venter = !ferdig && uklar && this.forslag.length > 0; // midt i et ord er lista svar nok
    settHtml(this.tolkning, les && !venter ? this.forsta(les) : '');
    this.tolkning.hidden = !les || venter;
    this.boks.hidden = this.liste.hidden && this.tolkning.hidden;
    this.inn.setAttribute('aria-expanded', String(!this.liste.hidden));
    this.merk();
  }
  /** Det som er interessant å gjøre med glasset man holder på med, skrevet slik man ville skrevet det selv. */
  private videre(c: TolkKontekst): string[] {
    const lab = this.k.t.lab, brukt = (o: LabObject | null | undefined) => !!o?.mix && !/flaske|trakt/.test(o.type) && (c.innhold?.(o)?.mL ?? 0) > 0.01, o = [c.valgt, c.sist, ...c.objekter].find(brukt);
    return o ? proveVidere(o, lab.analyse(o), c, lab.visual(o), this.k.logg.tilsatt(o.id)).map((f) => f.tekst) : [];
  }
  private html(f: Forslag): string {
    if (f.slag === 'objekt' && f.objekt && f.vis === iSetning(f.objekt, this.ktx())) return this.objektHtml(f.objekt);
    if (f.slag === 'stoff' && f.stoff) { const s = f.stoff, likt = f.vis.toLowerCase() === s.navn.toLowerCase(); return `<i class="stripe" style="background:${klassefarge(s)}"></i><span>${esc(stor(f.vis))}${likt || s.navn.length > 34 ? '' : ` <small>${esc(s.navn)}</small>`}</span><small>${s.formula.length < 16 ? formelHtml(s.formula) : ''}</small>`; }
    if (f.slag === 'utstyr' && f.def) { const L = f.def.storrelser?.map((x) => x.mL).filter(Boolean) ?? []; return `<span>${esc(stor(f.vis))}</span><small>${L.length > 1 ? `${L[0]}–${L.at(-1)} mL` : ''}</small>`; }
    return `<span>${esc(f.slag === 'nylig' || f.slag === 'handling' ? f.vis : stor(f.vis))}</span><small>${f.slag === 'forsok' ? 'forsøk' : f.slag === 'nylig' ? 'nylig' : ''}</small>`;
  }
  private objektHtml(o: LabObject): string {
    const a = o.mix ? this.k.t.lab.analyse(o) : null, v = a ? a.vPolar + a.vOrg : 0;
    return `<span>${esc(this.k.navn(o))}</span><small>${a ? (v > 0.01 ? volum(v) + `, ${grader(a.T, 0)}` : a.solids.length ? esc(a.solids[0].navn) : 'tom') : ''}</small>`;
  }

  private forsta(c: Kommando): string {
    if (c.slag === 'ukjent') return `<p class="obs">${esc(c.feil)}</p>`;
    if (c.slag === 'utstyr') return `<p><b>Ta fram</b> ${c.antall > 1 ? `${c.antall} ` : ''}${esc(liten(c.def.navn))}${c.storrelse ? `, ${esc(c.def.storrelser!.find((s) => s.id === c.storrelse)!.navn)}` : ''}</p>`;
    if (c.slag === 'handling') return `<p><b>${esc(c.tekst)}</b></p>${c.merk ? `<p class="obs">${esc(c.merk)}</p>` : ''}`;
    if (c.slag === 'apne') return `<p><b>${esc(c.tekst)}</b></p>`;
    if (c.slag === 'velg') return c.svar ? `<p><b>${esc(c.svar)}</b></p>` : `<p><b>Velg</b> ${esc(this.k.navn(c.objekt))}</p>`;
    if (c.slag === 'styring') return `<p><b>${STYRING[c.hva]}</b></p>`;
    const flere = c.flere ?? [c.tolkning], til = c.mal ? `i ${esc(iSetning(c.mal, this.ktx()))}${c.malErValgt ? ' <small>(valgt)</small>' : ''}` : c.nyttMal ? `i ${/^(?:kolbe|skål|digel|flaske|bøtte|trakt)$|(?:kolbe|skål|digel|flaske|trakt)$/i.test(c.nyttMal.def.navn) ? 'en ny' : 'et nytt'} ${esc(liten(c.nyttMal.def.navn))}` : 'i flaske på benken';
    // Skal alt i samme glass, står glasset bare én gang
    return flere.map((t) => this.lesTolkning(t, flere.length > 1 ? '' : til)).join('') + (flere.length > 1 ? `<p>Alt ${til}.</p>` : '') + (c.sa ? `<p><b>${esc(stor(c.sa.replace(/^og /, 'Så: ')))}</b></p>` : '');
  }
  private lesTolkning(t: Tolkning, til: string): string {
    const s = t.stoff, r = t.reagens;
    if (!r || !s) return `<p>${s ? `<b>${esc(stor(s.navn))}</b> ${formelHtml(s.formula)}. ` : ''}<span class="obs">${esc(t.feil ?? 'Hvor mye?')}</span></p>`;
    const tall = [t.mol != null ? `<i>n</i> = ${stoffmengde(t.mol)}` : '', t.gram != null && (r.g == null || r.pst != null) ? `<i>m</i> = ${masse(t.gram)}` : '', r.T != null ? grader(r.T, 0) : ''].filter(Boolean).join(', ');
    return `<p class="kommando-les"><b>${esc(mengdeTekst(r))}</b>${r.M != null ? `<b>${kons(r.M)}</b>` : ''}<span class="kommando-stoff" style="--k:${klassefarge(s)}">${esc(stor(reagensNavn(s, { sub: s.id, M: r.M }).split(', ')[0]))} ${formelHtml(s.formula)}</span><span>${til}</span></p>`
      + `<p class="dempet">${tall}${s.ghs.length ? `<span class="kommando-ghs">${s.ghs.slice(0, 4).map((g) => ghs(g, 20)).join('')}</span>` : ''}</p>${t.advarsel ? `<p class="obs">${esc(t.advarsel)}</p>` : ''}`;
  }

  private utfor(): void {
    const t = this.inn.value.trim(); if (!t) return;
    const k = this.k, x = this.ktx(), c = tolkMedForslag(t, x, lagForslag(t, x, this.historie));
    if (c.slag === 'ukjent' || (c.slag === 'tilsett' && (c.flere ?? [c.tolkning]).some((x) => !x.reagens))) { this.tegn(true); this.tolkning.classList.remove('rist'); void this.tolkning.offsetWidth; this.tolkning.classList.add('rist'); return; }
    this.historie = [t, ...this.historie.filter((x) => x !== t)].slice(0, 30); lager.sett('kommandoer', this.historie);
    if (!this.gjor(c)) return;
    this.inn.value = ''; this.hist = -1; this.i = -1; this.tegn(); this.lukk(); // lista skal ikke dekke det som skjer på benken
  }
  /** Utfører en setning som kommer fra et annet sted enn skrivefeltet. */
  skriv(tekst: string): boolean { const c = tolkKommando(tekst, this.ktx()); if (c.slag === 'ukjent') { this.k.varsel('info', c.feil); return false; } return this.gjor(c); }
  private gjor(c: Kommando): boolean {
    const k = this.k;
    if (c.slag === 'styring') this.styr(c.hva);
    else if (c.slag === 'apne') k.apne(c.panel, c.data);
    else if (c.slag === 'velg') { k.velg(c.objekt.id); k.send('kameraMot', c.objekt.id); if (c.svar) k.varsel('info', c.svar); }
    else if (c.slag !== 'ukjent') {
      // Uten mål settes hvert stoff fram i sin egen flaske
      const a = c.slag === 'tilsett' && !c.handlinger.length ? flasker(c.flere ?? [c.tolkning], this.ktx()) : c.handlinger;
      if (!k.utforRekke(a, true)) return false;
      if (c.slag === 'handling' && c.merk) k.varsel('info', c.merk);
    }
    return true;
  }
}
