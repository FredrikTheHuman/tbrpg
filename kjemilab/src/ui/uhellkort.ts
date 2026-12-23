/**
 * Fortellingen etter et uhell. Når røyken letter, kommer et kort ved siden av bildet: hva som skjedde, hvorfor, hva det hadde gjort i et
 * klasserom, og hvordan det gjøres trygt. Det tar aldri over: man kan arbeide videre, og Esc eller «Lukk» tar det bort.
 */
import './uhell.css';
import type { WorldEvent } from '../lab/types.ts';
import type { Uhell } from '../lab/uhell.ts';
import { erSmal, h, settTekst } from './dom.ts';
import { ikonEl } from './ikoner.ts';
import type { Kontekst } from './kontekst.ts';

/** Benken slik den var rett før en handling. */
interface Foer { data: unknown; ider: Set<string> }
/** Handlinger som ikke setter i gang noe. */
const ROLIGE = new Set(['sett', 'rør', 'les-av', 'vent', 'kamera', 'si', 'rydd-opp', 'fjern']);

export class Uhellkort {
  readonly el: HTMLElement;
  /** Står nederst så lenge det ligger skår, søl eller noe veltet på benken etter et uhell. */
  readonly rydd = h('button.knapp.rydd-opp', { type: 'button', hidden: true, onclick: () => this.ryddOpp() }, ikonEl('vask', 18), 'Rydd opp');
  private tittel = h('h2', { id: 'uhell-tittel', tabIndex: -1 }); private tekst = h('dl.uhell-tekst', { tabIndex: 0, role: 'group', 'aria-labelledby': 'uhell-tittel' }); private si = h('p.kun-lest', { role: 'status' });
  private film: HTMLButtonElement; private igjen: HTMLButtonElement; private strek = h('i'); private sakte: HTMLElement; private kort: HTMLElement; private stoppKnapp: HTMLButtonElement;
  private foer: Foer[] = []; private venter: { u: Uhell; foer: Foer | null } | null = null; private vises: { u: Uhell; foer: Foer | null } | null = null; private spiller = false; private skjedde = false;

  constructor(private k: Kontekst, private etter: () => void) {
    this.film = h('button.knapp.primar', { type: 'button', onclick: () => this.spill() }, ikonEl('spill', 18), 'Se det en gang til i sakte film'); this.igjen = h('button.knapp', { type: 'button', onclick: () => this.provIgjen() }, ikonEl('nullstill', 18), 'Rydd opp og prøv igjen');
    this.kort = h('section.uhellkort', { 'aria-labelledby': 'uhell-tittel', hidden: true }, h('header', null, ikonEl('varsel', 24), this.tittel, h('button.ikonknapp', { type: 'button', 'aria-label': 'Lukk kortet om uhellet', title: 'Lukk (Esc)', onclick: () => this.lukk() }, ikonEl('lukk'))), this.tekst,
      h('footer', null, this.film, this.igjen, h('button.knapp', { type: 'button', onclick: () => this.lukk() }, 'Lukk')));
    this.stoppKnapp = h('button.knapp', { type: 'button', onclick: () => this.k.t.uhell?.stopp() }, 'Stopp filmen');
    this.sakte = h('section.uhellfilm', { hidden: true, 'aria-label': 'Sakte film' }, h('p', null, h('b', null, 'Sakte film'), ' Ti ganger saktere enn i virkeligheten'), h('div.uhell-strek', { 'aria-hidden': 'true' }, this.strek), this.stoppKnapp);
    this.el = h('div.uhell', null, this.si, this.kort, this.sakte); k.t.lab.lytt((e) => this.hendelse(e));
  }
  get apent() { return !this.kort.hidden; }
  private get visning() { const r = this.k.t.runner; return r?.modus === 'demo' && r.spiller; }
  /** Kortet forteller om dette uhellet, så det trengs ikke noe varsel i tillegg. */
  forteller(id: string | undefined) { return !!this.k.t.uhell && !!id?.startsWith('uhell:') && !this.visning; }

  private hendelse(e: WorldEvent) {
    if (e.type === 'handling' && e.fase === 'start' && !ROLIGE.has(e.activity.action.a) && !this.k.t.runner?.modus) { this.foer.push({ data: this.k.t.lab.lagre(), ider: new Set(Object.values(e.activity.action).filter((x): x is string => typeof x === 'string')) }); if (this.foer.length > 5) this.foer.shift(); }
    if (e.type !== 'uhell' || !this.k.t.uhell || this.visning) return; // i en visning forteller håndboka selv
    // Går klokka fort, er smellet borte før man rekker å se det.
    this.skjedde = true; if (this.k.t.tid.fart > 1) { this.k.t.tid.fart = 1; this.etter(); }
    // Kommer det flere på rad, forteller kortet om det kraftigste.
    if (this.venter && this.venter.u.styrke > e.uhell.styrke) return;
    this.venter = { u: e.uhell, foer: this.foer.findLast((f) => f.ider.has(e.uhell.kilde)) ?? this.foer.at(-1) ?? null };
  }
  /** Kalles fem ganger i sekundet. */
  oppdater() {
    const t = this.k.t.uhell; if (!t) return; const p = t.framdrift(), rot = this.skjedde && p === null && !this.venter && !this.k.t.runner?.modus && t.rotete(); if (this.rydd.hidden === rot) this.rydd.hidden = !rot;
    if (this.spiller) { if (p === null) { this.spiller = false; this.sakte.hidden = true; const hadde = this.sakte.contains(document.activeElement) || document.activeElement === document.body; if (this.vises) { this.kort.hidden = false; settTekst(this.si, 'Filmen er ferdig.'); if (hadde) this.film.focus({ preventScroll: true }); } this.etter(); } else this.strek.style.width = `${Math.round(p * 100)}%`; }
    if (this.venter && !this.spiller && !this.visning && t.rolig(this.venter.u)) { const v = this.venter; this.venter = null; this.vis(v); }
  }
  private ryddOpp() { this.rydd.hidden = true; this.skjedde = false; if (this.apent) this.lukk(); this.k.utfor({ a: 'rydd-opp' }); }
  private vis(v: { u: Uhell; foer: Foer | null }) {
    const f = this.k.t.uhell!.forklar(v.u); this.vises = v; this.tittel.textContent = f.overskrift; if (erSmal()) this.k.apne(null); this.k.velg(null);
    this.tekst.replaceChildren(...([['Hva skjedde?', f.hva], ['Hvorfor?', f.hvorfor], ['I et ekte klasserom', f.klasserom], ['Slik gjøres det trygt', f.trygt]] as const).filter((x) => x[1]).flatMap(([a, b], i) => [h(i === 3 ? 'dt.trygt' : 'dt', null, a), h('dd', null, b)])); this.tekst.scrollTop = 0;
    for (const b of document.querySelectorAll<HTMLElement>(`.kl .varsel.fare[data-obj="${CSS.escape(v.u.kilde)}"] > .ikonknapp`)) b.click(); // kortet sier det samme, og mer
    this.film.hidden = !this.k.t.uhell!.kanFilmes(v.u); this.igjen.hidden = !v.foer && !this.k.t.runner?.modus; this.igjen.classList.toggle('primar', this.film.hidden); this.kort.hidden = false; settTekst(this.si, `${f.overskrift}. Et kort forklarer hva som skjedde.`); this.etter();
  }
  private spill() { if (!this.k.t.uhell!.spill()) return; this.spiller = true; this.strek.style.width = '0'; this.kort.hidden = true; this.sakte.hidden = false; settTekst(this.si, 'Filmen spilles sakte.'); this.stoppKnapp.focus({ preventScroll: true }); this.etter(); }
  private provIgjen() {
    const v = this.vises, r = this.k.t.runner; this.lukk(); if (r?.modus) { r.gaTil(r.steg); return; } if (!v?.foer) return;
    this.k.husk(); this.foer = []; this.k.t.lab.gjenopprett(v.foer.data); this.k.varsel('info', 'Benken er slik den var rett før uhellet.', { knapp: { navn: 'Angre', gjor: () => this.k.angre() } });
  }
  /** Lukker kortet, eller stopper filmen. Gir sann hvis det var noe å lukke. */
  lukk(): boolean {
    if (this.spiller) { this.k.t.uhell?.stopp(); return true; } if (!this.apent) return false;
    const hadde = this.kort.contains(document.activeElement); this.kort.hidden = true; this.vises = null; settTekst(this.si, ''); this.oppdater(); if (hadde) (this.rydd.hidden ? document.querySelector<HTMLElement>('.kl .skinne button') : this.rydd)?.focus({ preventScroll: true }); this.etter(); return true;
  }
  /** Benken er byttet ut. Da finnes ikke uhellet lenger. */
  glem() { this.venter = null; this.skjedde = false; this.foer = []; if (this.spiller) this.k.t.uhell?.stopp(); this.spiller = false; this.sakte.hidden = true; if (this.apent) this.lukk(); }
}
