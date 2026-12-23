/**
 * UI-skallet over 3D-bildet. Eier panelene, kommandolinja, inspektøren, tidskontrollen og varslene.
 * Snakker med resten bare gjennom Tjenester (inn) og UiHendelser (ut).
 */
import './grunn.css';
import './skall.css';
import './innhold.css';
import type { Action, Activity, EquipmentDef, LabObject, ObjId, WorldEvent } from '../lab/types.ts';
import { bytt, erBeroring, erSmal, esc, h, lager, settHtml } from './dom.ts';
import { iSetning, ledigId, navnPaa, tolkKontekst } from './finn.ts';
import { ghsSprite } from './ghs.ts';
import { Avspiller, Handbok } from './handbok.ts';
import { ikon, ikonEl } from './ikoner.ts';
import { lagredeInnstillinger } from './innstillinger.ts';
import { Inspektor } from './inspektor.ts';
import { Journalpanel } from './journal.ts';
import { Kjemikalieskap } from './kjemikalier.ts';
import { Kommandolinje } from './kommando.ts';
import { Reaksjonslogg, type Kontekst, type Panel, type PanelId, kanFylles } from './kontekst.ts';
import { hjelp, innstillinger, omvisning, oppsett, Sprett, type MenyValg } from './meny.ts';
import { Oppslag } from './oppslag.ts';
import { pentHtml, stor, varighet, volum } from './tekst.ts';
import type { Innstillinger, Tjenester, UiHendelser } from './tjenester.ts';
import { fargekilde, hvorforSkifte, type Fargekilde } from './utforsk.ts';
import { Uhellkort } from './uhellkort.ts';
import { Utstyrsskap } from './utstyr.ts';

export type { Innstillinger, Tjenester, UiHendelser } from './tjenester.ts';

const FARTER = [0.25, 1, 2, 5, 20];

export class Ui implements Kontekst {
  readonly t: Tjenester;
  readonly rot: HTMLElement;
  readonly logg: Reaksjonslogg;
  inn: Innstillinger;

  private paneler: Panel[];
  private apent: Panel | null = null;
  private skinne: HTMLElement;
  private panel: HTMLElement;
  private panelInn = h('div.panel-innhold');
  private panelTittel = h('h2');
  private inspektor: Inspektor;
  private kommando: Kommandolinje;
  private avspiller: Avspiller;
  private uhell: Uhellkort;
  private varsler = h('div.varsler', { 'aria-live': 'polite', role: 'log', 'aria-label': 'Varsler' });
  private etikett = h('div.pekeretikett', { hidden: true, 'aria-hidden': 'true' });
  private naa = h('button.naa', { type: 'button', hidden: true });
  private sprett = new Sprett();
  private tidKnapp!: HTMLButtonElement;
  private klokke = h('span.klokke.tab', { 'aria-hidden': 'true' });
  private farter: HTMLElement;
  /** Smal skjerm: én knapp som blar gjennom fartene. */
  private fartSmal = h('button.fart-smal', { type: 'button', onclick: () => { const t = this.t.tid, i = FARTER.indexOf(t.fart); t.fart = FARTER[(i + 1) % FARTER.length]; this.settPause(false); } });
  private temaKnapp!: HTMLButtonElement;
  private id: ObjId | null = null;
  private sistId: ObjId | null = null;
  private rekker: { l: Action[]; akt: Activity | null; velg: ObjId | null }[] = [];
  private angreliste: unknown[] = [];
  private lyttere = new Map<string, Set<(d: never) => void>>();
  private siden = 0;
  private naaTil = 0;
  /** Hva som farget hvert glass sist, så vi kan si hvorfor fargen skiftet. */
  private farger = new Map<ObjId, Fargekilde | null>();
  private fargeNr = 0;
  private sistVarsel = new Map<string, number>();
  private skjult = false;
  private meny: MenyValg;
  private forrigeModus: string | null = null;

  constructor(rot: HTMLElement, tjenester: Tjenester) {
    this.t = tjenester;
    this.inn = lagredeInnstillinger(lager.hent<Partial<Innstillinger>>('innstillinger', {}));
    this.logg = new Reaksjonslogg(() => tjenester.lab.tid());
    this.paneler = [new Kjemikalieskap(this), new Utstyrsskap(this), new Handbok(this), new Oppslag(this), new Journalpanel(this)];
    this.inspektor = new Inspektor(this);
    this.avspiller = new Avspiller(this);
    this.uhell = new Uhellkort(this, () => { this.visTid(); this.utsnitt(); });
    this.meny = { k: this, endre: (d) => this.endre(d), nullstill: () => this.nullstill(), apneBenk: (d, m) => this.apneBenk(d, m), omvisning: () => { this.sprett.lukk(false); this.apne(null); omvisning(this.rot); } };
    this.kommando = new Kommandolinje(this, (hva) => {
      if (hva === 'nullstill') this.nullstill(); else if (hva === 'hjelp') this.rot.querySelector<HTMLElement>('[data-m="hjelp"]')!.click(); else if (hva === 'angre') this.angre();
      else if (hva === 'lys' || hva === 'mørkt') this.endre({ tema: hva === 'lys' ? 'dag' : 'mørk' }); else if (hva === 'fortere' || hva === 'saktere') { this.endreFart(hva === 'fortere' ? 1 : -1); this.settPause(false); } else this.settPause(hva === 'pause');
    });

    this.skinne = h('nav.skinne', { 'aria-label': 'Verktøy' }, this.paneler.map((p) => {
      const b = h('button', { type: 'button', 'data-p': p.id, 'aria-expanded': 'false', 'aria-controls': 'kl-panel', title: `${p.tittel} (${p.tast})`, onclick: () => this.apne(this.apent === p ? null : p.id) });
      b.innerHTML = `${ikon(p.ikon, 24)}<span>${p.tittel}</span>`; return b;
    }));
    this.panel = h('section.panel', { id: 'kl-panel', hidden: true, 'aria-label': '' }, h('div.dragehandtak', { 'aria-hidden': 'true' }),
      h('header.panel-topp', null, this.panelTittel, h('button.ikonknapp', { type: 'button', 'aria-label': 'Lukk panelet', title: 'Lukk (Esc)', onclick: () => this.apne(null) }, ikonEl('lukk'))), this.panelInn);
    this.farter = h('div.segment.fart', { role: 'group', 'aria-label': 'Tidens fart' }, FARTER.map((f) => h('button', { type: 'button', 'data-f': f, 'aria-label': f === 0.25 ? 'En fjerdedel av normal fart' : f === 1 ? 'Normal fart' : `${f} ganger normal fart`, onclick: () => { tjenester.tid.fart = f; this.settPause(false); } }, `${String(f).replace('0.25', '¼')}×`)));

    this.rot = h('div.kl', { 'data-tema': this.inn.tema }, ghsSprite(), this.skinne, this.panel, this.lagTopp(), this.inspektor.el,
      h('div.bunn', null, this.uhell.rydd, this.naa, this.avspiller.el, this.kommando.el), this.varsler, this.uhell.el, this.etikett, this.sprett.el);
    rot.append(this.rot);
    this.naa.onclick = () => { const o = this.naa.dataset.obj; if (o) { this.velg(o); this.send('kameraMot', o); } };
    this.visTid();
    tjenester.lab.lytt((e) => this.hendelse(e));
    const maal = new ResizeObserver(() => this.utsnitt()); maal.observe(this.avspiller.el); maal.observe(this.varsler);
    addEventListener('keydown', (e) => this.tast(e));
    this.huskMus();
    this.dragbareArk(this.panel, () => this.apne(null)); this.dragbareArk(this.inspektor.el, () => this.velg(null));
    // Klikk på 3D-bildet skal ikke stoppes av tomme flater i skallet
    if (!lager.hent('omvist', false)) setTimeout(() => { if (!this.apent && !this.avspiller.aktiv) omvisning(this.rot); }, 900);
  }

  // ---------------------------------------------------------------- hendelser ut

  on<K extends keyof UiHendelser>(navn: K, f: (d: UiHendelser[K]) => void): () => void { const s = this.lyttere.get(navn) ?? new Set(); s.add(f as (d: never) => void); this.lyttere.set(navn, s); return () => s.delete(f as (d: never) => void); }
  send<K extends keyof UiHendelser>(navn: K, data: UiHendelser[K]): void { for (const f of this.lyttere.get(navn) ?? []) (f as (d: UiHendelser[K]) => void)(data); }

  // ---------------------------------------------------------------- kontekst for panelene

  valgt(): LabObject | null { return this.id ? this.t.lab.hent(this.id) ?? null : null; }
  /** Velg et objekt. Kalles både fra panelene og fra 3D-bildet når noe klikkes. */
  velg(id: ObjId | null): void {
    if (this.inspektor.taMal(id)) return;
    const o = id ? this.t.lab.hent(id) : undefined;
    const ny = o?.id ?? null, endret = ny !== this.id;
    this.id = ny; if (ny) { this.sistId = ny; this.uhell.lukk(); } // kortet og inspektøren står på samme plass
    this.inspektor.vis(o ?? null);
    if (endret && ny && erSmal()) {
      if (this.apent) this.apne(null); // på mobil ligger panelet oppå, og da ser man ikke det man nettopp valgte
      // Fingeren som traff glasset, skal ikke også treffe det som dukker opp under den
      if (erBeroring()) { const e = this.inspektor.el; e.style.pointerEvents = 'none'; setTimeout(() => { e.style.pointerEvents = ''; }, 380); }
    }
    if (endret) { this.send('velgObjekt', ny); this.utsnitt(); }
  }
  utfor(a: Action): boolean {
    // Skyvere sender mange små endringer. Dem er det ingen vits i å angre én for én.
    if (a.a !== 'sett' && a.a !== 'les-av' && a.a !== 'rør') this.husk();
    return this.kjor(a) !== null;
  }
  private kjor(a: Action): Activity | null {
    const akt = this.t.lab.utfor(a); if (akt.avbrutt) return null;
    const id = 'til' in a && typeof a.til === 'string' ? a.til : 'id' in a ? a.id : 'fra' in a ? a.fra : null; if (id && this.t.lab.hent(id)) this.sistId = id;
    this.send('action', a);
    if (a.a === 'tøm') this.logg.tom(a.id); // glasset er rent, og det som skjedde i det, er borte
    return akt;
  }
  utforRekke(l: readonly Action[], velg = false): boolean {
    if (!l.length) return true;
    if (l.some((a) => a.a !== 'les-av' && a.a !== 'vent')) this.husk();
    const glass = [...l].reverse().flatMap((a) => (a.a === 'tilsett' || a.a === 'hell' || a.a === 'pipetter' ? [a.til] : a.a === 'rør' || a.a === 'rist' || a.a === 'tøm' || a.a === 'les-av' ? [a.id] : a.a === 'filtrer' ? [a.fra] : [])), fram = l.find((a) => a.a === 'ta-fram');
    const r = { l: [...l], akt: null as Activity | null, velg: velg && !erSmal() ? glass[0] ?? (fram?.a === 'ta-fram' ? fram.id : null) : null };
    if (!this.neste(r)) return false;
    if (r.l.length) this.rekker.push(r);
    return true;
  }
  private neste(r: Ui['rekker'][number]): boolean {
    while (r.l.length && (!r.akt || r.akt.ferdig)) { r.akt = this.kjor(r.l.shift()!); if (!r.akt) return false; if (r.velg && this.t.lab.hent(r.velg)) { this.velg(r.velg); r.velg = null; } }
    return true;
  }
  skriv(tekst: string): boolean { return this.kommando.skriv(tekst); }
  sist(): LabObject | null { return this.sistId ? this.t.lab.hent(this.sistId) ?? null : null; }

  private glem(): void { this.uhell.glem(); this.logg.tom(); this.farger.clear(); this.naaTil = 0; }

  // ---------------------------------------------------------------- angre

  husk(data: unknown = this.t.lab.lagre()): void { this.angreliste.push(data); if (this.angreliste.length > 12) this.angreliste.shift(); }
  angre(): void {
    const d = this.angreliste.pop(); if (!d) return this.varsel('info', 'Det er ikke noe å angre.');
    this.rekker = []; this.t.runner?.stopp(); this.velg(null); this.glem(); this.t.lab.gjenopprett(d); this.varsel('info', 'Angret. Benken er som før.');
  }
  /** Bytter ut alt på benken med en lagret benk. Er den ødelagt, står den gamle benken igjen. */
  private apneBenk(data: unknown, melding: string): boolean {
    const for_ = this.t.lab.lagre(), typer = new Set(this.t.lab.katalog().map((d) => d.id));
    if (!(data as { objekter: { type: string }[] }).objekter.every((o) => typer.has(o.type))) return false;
    this.rekker = []; this.t.runner?.stopp(); this.velg(null);
    try { this.t.lab.gjenopprett(data); } catch { this.t.lab.gjenopprett(for_); return false; }
    this.husk(for_); this.glem(); this.sprett.lukk(); this.varsel('info', melding, { knapp: { navn: 'Angre', gjor: () => this.angre() } }); this.send('kameraMot', 'benk');
    return true;
  }
  /** Det man gjør med musa på benken, kan også angres. Bildet tas når fingeren settes ned, og beholdes bare hvis noe skjedde. */
  private huskMus(): void {
    addEventListener('pointerdown', (e) => {
      if (!(e.target instanceof HTMLCanvasElement) || e.button || this.t.runner?.modus) return;
      const for_ = new Set(this.t.lab.aktiviteter()), data = this.t.lab.lagre();
      const slipp = () => { removeEventListener('pointerup', slipp); removeEventListener('pointercancel', slipp); setTimeout(() => { if (this.t.lab.aktiviteter().some((a) => !for_.has(a) && !this.rekker.some((r) => r.akt === a))) this.husk(data); }, 0); };
      addEventListener('pointerup', slipp); addEventListener('pointercancel', slipp);
    }, { capture: true });
  }

  def(o: LabObject): EquipmentDef | undefined { return this.t.lab.katalog().find((d) => d.id === o.type); }
  navn(o: LabObject | ObjId): string { return navnPaa(this.t.lab, o); }
  beholdere(): LabObject[] { return [...this.t.lab.objekter()].filter((o) => o.mix && kanFylles(o, this.def(o))); }
  nyId(type: string): ObjId { return ledigId(this.t.lab, type); }
  velgMal(tittel: string, kan: (o: LabObject) => boolean, ferdig: (o: LabObject) => void): void { this.inspektor.sporMal(tittel, kan, ferdig); }

  apne(p: PanelId | null, data?: unknown): void {
    const ny = p ? this.paneler.find((x) => x.id === p)! : null, gammel = this.apent;
    if (this.skjult && ny) this.vis(true);
    if (ny !== gammel) {
      this.apent = ny;
      for (const b of this.skinne.children) b.setAttribute('aria-expanded', String((b as HTMLElement).dataset.p === p));
      this.panel.hidden = !ny;
      this.rot.classList.toggle('panel-apent', !!ny);
      if (ny) {
        this.panel.style.removeProperty('--ark');
        this.rot.style.setProperty('--bredde', `${ny.bredde}px`); this.panel.dataset.p = ny.id; this.panel.setAttribute('aria-label', ny.tittel); this.panelTittel.textContent = ny.tittel;
        bytt(this.panelInn, ny.el); this.panelInn.scrollTop = 0;
        // På mobil er det bare plass til ett ark om gangen
        if (erSmal() && this.id) this.velg(null);
      } else if (gammel && this.panel.contains(document.activeElement)) this.skinne.querySelector<HTMLElement>(`[data-p="${gammel.id}"]`)?.focus({ preventScroll: true });
      this.utsnitt();
    }
    if (ny) { ny.vis?.(data); ny.oppdater?.(); }
  }

  varsel(niva: 'info' | 'advarsel' | 'fare', tekst: string, v: { obj?: ObjId; tittel?: string; html?: string; ms?: number; knapp?: { navn: string; gjor: () => void } } = {}): void {
    const n = performance.now(), nokkel = `${niva}|${tekst}`;
    if (n - (this.sistVarsel.get(nokkel) ?? -1e9) < 4000) return;
    this.sistVarsel.set(nokkel, n);
    // Flere varsler om samme glass samles i ett, så de ikke stabler seg opp
    const samme = v.obj ? this.varsler.querySelector<HTMLElement>(`.varsel.${niva}:not(.ut)[data-obj="${CSS.escape(v.obj)}"]`) : null;
    if (samme) {
      const p = h('p'); settHtml(p, (v.tittel ? `<b>${esc(v.tittel)}.</b> ` : '') + (v.html ?? esc(tekst)));
      const alle = [...samme.querySelectorAll('p')]; alle.at(-1)!.after(p); if (alle.length > 2) alle[0].remove(); samme.onpointerleave?.(new PointerEvent('pointerleave')); return;
    }
    const lukk = () => { el.classList.add('ut'); setTimeout(() => el.remove(), 180); };
    const el = h('div', { class: `varsel ${niva}`, role: niva === 'fare' ? 'alert' : null, 'data-obj': v.obj ?? null });
    el.innerHTML = `${ikon(niva === 'info' ? 'info' : 'varsel', 22)}<div>${v.tittel ? `<b>${esc(v.tittel)}</b>` : ''}<p>${v.html ?? esc(tekst)}</p></div>`;
    if (v.obj && this.t.lab.hent(v.obj)) el.querySelector('div')!.append(h('button.lenke', { type: 'button', onclick: () => { this.velg(v.obj!); this.send('kameraMot', v.obj!); lukk(); } }, `Se på ${iSetning(this.t.lab.hent(v.obj)!, tolkKontekst(this.t, null))}`));
    if (v.knapp) { const b = v.knapp; el.querySelector('div')!.append(h('button.lenke', { type: 'button', onclick: () => { b.gjor(); lukk(); } }, b.navn)); }
    el.append(h('button.ikonknapp', { type: 'button', 'aria-label': 'Lukk varselet', onclick: lukk }, ikonEl('lukk', 16)));
    this.varsler.append(el);
    while (this.varsler.childElementCount > 3) this.varsler.firstElementChild!.remove();
    let igjen = v.ms ?? (niva === 'fare' ? 12000 : niva === 'advarsel' ? 8000 : 5000), start = performance.now(), ur = setTimeout(lukk, igjen);
    el.onpointerenter = () => { clearTimeout(ur); igjen -= performance.now() - start; };
    el.onpointerleave = () => { clearTimeout(ur); start = performance.now(); ur = setTimeout(lukk, Math.max(1500, igjen)); };
  }

  // ---------------------------------------------------------------- toppen: tid, tema, menyer

  private lagTopp(): HTMLElement {
    const m = (id: string, i: Parameters<typeof ikon>[0], navn: string, inn: () => Node[]) => { const b = h('button.ikonknapp', { type: 'button', 'data-m': id, 'aria-label': navn, title: navn, 'aria-expanded': 'false', 'aria-haspopup': 'dialog', onclick: () => this.sprett.veksle(b, navn, inn) }, ikonEl(i)); return b; };
    this.tidKnapp = h('button.ikonknapp', { type: 'button', onclick: () => this.settPause(!this.t.tid.pause) });
    this.temaKnapp = h('button.ikonknapp', { type: 'button', onclick: () => this.endre({ tema: this.inn.tema === 'dag' ? 'mørk' : 'dag' }) });
    this.visTema();
    return h('div.topp', { role: 'toolbar', 'aria-label': 'Tid og innstillinger' }, h('div.tid', null, this.tidKnapp, this.klokke, this.farter, this.fartSmal), h('i.skille'), h('button.ikonknapp', { type: 'button', 'data-m': 'oversikt', 'aria-label': 'Vis hele benken', title: 'Vis hele benken (0)', onclick: () => this.send('kameraMot', 'benk') }, ikonEl('oversikt')), this.temaKnapp,
      m('oppsett', 'lagre', 'Lagre og åpne benker', () => oppsett(this.meny)), m('innstillinger', 'innstillinger', 'Innstillinger', () => innstillinger(this.meny)), m('hjelp', 'hjelp', 'Hjelp', () => hjelp(this.meny)));
  }
  private settPause(p: boolean): void { this.t.tid.pause = p; this.visTid(); }
  private endreFart(d: 1 | -1): void { this.t.tid.fart = FARTER[Math.max(0, Math.min(FARTER.length - 1, FARTER.indexOf(this.t.tid.fart) + d))]; this.visTid(); }
  private visTid(): void {
    const { pause, fart } = this.t.tid, navn = pause ? 'Start tiden' : 'Sett tiden på pause';
    this.tidKnapp.innerHTML = ikon(pause ? 'spill' : 'pause', 20); this.tidKnapp.setAttribute('aria-label', navn); this.tidKnapp.title = `${navn} (mellomrom)`;
    this.rot?.classList.toggle('pause', pause);
    this.fartSmal.textContent = `${String(fart).replace('0.25', '¼')}×`; this.fartSmal.setAttribute('aria-label', `Tiden går ${fart === 1 ? 'i vanlig fart' : fart < 1 ? 'fire ganger saktere' : `${fart} ganger fortere`}. Trykk for å endre.`);
    for (const b of this.farter.children) b.setAttribute('aria-pressed', String(+(b as HTMLElement).dataset.f! === fart));
  }
  private visTema(): void { const n = this.inn.tema === 'dag' ? 'Mørklegg rommet' : 'Slå på lyset'; this.temaKnapp.innerHTML = ikon(this.inn.tema === 'dag' ? 'natt' : 'dag'); this.temaKnapp.setAttribute('aria-label', n); this.temaKnapp.title = n; }
  endre(d: Partial<Innstillinger>): void {
    this.inn = { ...this.inn, ...d };
    lager.sett('innstillinger', this.inn);
    this.rot.dataset.tema = this.inn.tema; this.visTema();
    this.send('innstilling', this.inn);
  }
  private nullstill(): void { const tom = ![...this.t.lab.objekter()].length; if (!tom) this.husk(); this.rekker = []; this.t.runner?.stopp(); this.t.lab.nullstill(); this.glem(); this.velg(null); this.sistId = null; this.sprett.lukk(false); (this.paneler.find((p) => p instanceof Utstyrsskap) as Utstyrsskap | undefined)?.forfra(); this.send('kameraMot', 'benk'); this.varsel('info', 'Benken er ryddet.', tom ? {} : { ms: 9000, knapp: { navn: 'Angre', gjor: () => this.angre() } }); }

  // ---------------------------------------------------------------- hendelser fra labverdenen

  private hendelse(e: WorldEvent): void {
    if (e.type === 'objekt' && e.hva === 'fjernet' && e.obj === this.id) queueMicrotask(() => { if (this.id && !this.t.lab.hent(this.id)) this.velg(null); });
    // Et uhell med vilje i «Vis meg»: Kortet nederst sier alt at det bare er her i laben, og varslene ville ligget over det klassen skal se.
    const r = this.t.runner, medVilje = r?.modus === 'demo' && !!r.forsok?.steg[r.steg]?.bareILaben;
    if (e.type === 'melding' && !(medVilje && e.niva === 'fare') && !(r?.modus === 'demo' && /^Kretsen er ikke sluttet/.test(e.tekst))) this.varsel(e.niva, e.tekst, { obj: e.obj });
    const p = this.logg.ta(e);
    if (!p || e.type !== 'kjemi') return;
    if (e.ev.kind === 'fargeendring') p.hvorfor = this.fargeskifte(e.obj);
    if (this.uhell.forteller(e.ev.id)) return;
    if (e.ev.kind === 'fare' && medVilje) return;
    if (e.ev.kind === 'fare') this.varsel('fare', e.ev.tekst, { obj: e.obj, tittel: e.ev.navn ? stor(e.ev.navn) : undefined });
    else if (e.ev.kind === 'fargeendring' && performance.now() < this.naaTil && this.naa.dataset.obj === e.obj) { // hører til reaksjonen som alt står der
      let s = this.naa.querySelector('.farge'); if (!s) this.naa.append((s = h('span.farge'))); s.textContent = p.hvorfor ?? ''; this.naaTil = performance.now() + 7000;
    } else if (p.ganger === 1 && (e.ev.ligning || /^(?:felling|koking|fargeendring)$/.test(e.ev.kind))) {
      this.naa.dataset.obj = e.obj;
      this.naa.innerHTML = `<b>${esc(stor(e.ev.navn ?? e.ev.tekst))}</b>${e.ev.ligning ? `<span class="ligning">${pentHtml(e.ev.ligning)}</span>` : ''}<span class="dempet">${esc(p.hvorfor ?? this.navn(e.obj))}</span>`;
      this.naa.setAttribute('aria-label', `${stor(e.ev.navn ?? e.ev.tekst)} i ${this.navn(e.obj)}. Vis.`);
      this.naaTil = performance.now() + 7000;
    }
  }

  private fargeskifte(id: ObjId): string | undefined {
    const o = this.t.lab.hent(id), a = o && this.t.lab.analyse(o); if (!o || !a) return undefined;
    const ny = a.vPolar > 0.01 ? fargekilde(a, this.t.lab.visual(o)) : null, for_ = this.farger.get(id) ?? null; this.farger.set(id, ny);
    return hvorforSkifte(for_, ny, a) || undefined;
  }
  /** Ett glass om gangen, så det ikke merkes. */
  private folgFarge(): void {
    const l = [...this.t.lab.objekter()].filter((x) => x.mix), o = l[this.fargeNr++ % Math.max(1, l.length)], a = o && this.t.lab.analyse(o); if (o && a && a.vPolar > 0.01) { const f = fargekilde(a, this.t.lab.visual(o)); if (f || !this.farger.get(o.id)) this.farger.set(o.id, f); }
  }

  // ---------------------------------------------------------------- til grafikken

  /** Navnelapp ved pekeren når man holder over noe i 3D. */
  pek(id: ObjId | null, x = 0, y = 0): void {
    const o = id ? this.t.lab.hent(id) : undefined;
    this.etikett.hidden = !o || this.skjult; if (!o) return;
    const les = this.t.lab.avles(o.id), a = o.mix ? this.t.lab.analyse(o) : null, v = a ? a.vPolar + a.vOrg : 0;
    const t = `${this.navn(o)}${v > 0.05 ? `, ${volum(v)}` : les?.verdi != null ? `, ${les.tekst} ${les.enhet}` : ''}`;
    if (this.etikett.textContent !== t) this.etikett.textContent = t;
    const r = this.rot.getBoundingClientRect();
    this.etikett.style.transform = `translate(${Math.min(r.width - this.etikett.offsetWidth - 8, x - r.left + 14)}px, ${Math.max(6, y - r.top - 34)}px)`;
  }
  /** Skjul eller vis hele skallet (H). */
  vis(p: boolean): void { this.skjult = !p; this.rot.classList.toggle('skjult', !p); this.etikett.hidden = true; this.utsnitt(); if (!p) this.varselSkjult(); }
  private varselSkjult(): void {
    this.rot.querySelector('.vis-igjen')?.remove();
    const b = h('button.knapp.vis-igjen', { type: 'button', onclick: () => { this.vis(true); b.remove(); } }, erBeroring() ? 'Vis panelene' : 'Trykk H for å vise panelene');
    this.rot.append(b); setTimeout(() => b.classList.add('svak'), 2500);
  }
  get apentPanel(): PanelId | null { return this.apent?.id ?? null; }
  get mal(): boolean { return this.inspektor.venterPaMal; }
  kanVaereMal(id: ObjId): boolean { return this.inspektor.kanVaereMal(id); }

  private utsnitt(): void {
    requestAnimationFrame(() => {
      const R = this.rot.getBoundingClientRect(), smal = erSmal(), b = (e: HTMLElement) => (e.hidden || this.skjult ? null : e.getBoundingClientRect());
      const p = b(this.panel), i = b(this.rot.querySelector<HTMLElement>('.uhellkort:not([hidden])') ?? this.inspektor.el), s = b(this.skinne), t = b(this.rot.querySelector<HTMLElement>('.topp')!), va = this.t.runner?.modus === 'demo' ? b(this.varsler) : null /* et varsel skal ikke ligge over det som vises */, f = [this.avspiller.el, this.kommando.el].map(b).filter((x) => !!x?.height); // rundet opp, så bildet ligger i ro når teksten i et steg er én linje lengre
      const bunn = Math.min(R.height * 0.7, Math.max(0, ...(smal ? [p, i, s] : []).map((x) => (x ? R.bottom - x.top : 0)), ...f.map((x) => Math.ceil((R.bottom - x!.top) / 40) * 40)));
      this.send('utsnitt', { venstre: smal ? 0 : Math.max(0, p?.right ?? 0, s?.right ?? 0) - (p || s ? R.left : 0), hoyre: smal || !i ? 0 : R.right - i.left, topp: Math.min(R.height * 0.35, Math.max(0, ...[t, va].map((x) => (x?.height ? x.bottom - R.top : 0)))), bunn, skjult: this.skjult });
    });
  }

  /** Kalles hvert bilde fra hovedløkka. Panelene oppdateres fem ganger i sekundet. */
  update(dt: number): void {
    if (this.rekker.length) this.rekker = this.rekker.filter((r) => !r.akt?.avbrutt && this.neste(r) && r.l.length > 0);
    this.siden += dt;
    if (this.siden < 0.2) return;
    this.siden = 0;
    const t = this.t.lab.tid(), s = varighet(t);
    if (this.klokke.textContent !== s) this.klokke.textContent = s;
    if (this.id && !this.t.lab.hent(this.id)) this.velg(null);
    this.folgFarge();
    this.inspektor.oppdater();
    this.apent?.oppdater?.();
    this.avspiller.oppdater(); this.uhell.oppdater();
    const modus = this.t.runner?.modus ?? null;
    if (modus !== this.forrigeModus) { this.forrigeModus = modus; this.rot.classList.toggle('forsok', !!modus); this.visTid(); }
    const vis = performance.now() < this.naaTil && !this.avspiller.aktiv && this.id !== this.naa.dataset.obj;
    if (this.naa.hidden === vis) this.naa.hidden = !vis;
  }

  // ---------------------------------------------------------------- tastatur og ark

  private tast(e: KeyboardEvent): void {
    const m = e.target as HTMLElement, skriver = m.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select, [contenteditable]');
    if (e.key === 'Escape') {
      if (skriver && m.closest('.kl .panel') && (m as HTMLInputElement).value && m.matches('[type=search]')) { (m as HTMLInputElement).value = ''; m.dispatchEvent(new Event('input')); return; }
      if (this.inspektor.lukkSkjema() || this.uhell.lukk()) return;
      if (this.apent) this.apne(null); else if (this.id) this.velg(null); else if (this.skjult) { this.vis(true); this.rot.querySelector('.vis-igjen')?.remove(); }
      return;
    }
    if (!skriver && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); this.angre(); return; }
    if (skriver || e.ctrlKey || e.metaKey || e.altKey || !this.inn.hurtigtaster) return;
    const p = this.paneler.find((x) => x.tast.toLowerCase() === e.key.toLowerCase());
    const gjor = (f: () => void) => { e.preventDefault(); f(); };
    if (p) return gjor(() => this.apne(this.apent === p ? null : p.id));
    const v = this.valgt(), knappIFokus = m.matches?.('button, a, summary, [role=tab]');
    switch (e.key) {
      case '0': return gjor(() => this.send('kameraMot', 'benk'));
      case '/': return gjor(() => {
        if (this.skjult) this.vis(true);
        // Under et forsøk er skrivefeltet gjemt til man ber om det
        const f = this.rot.querySelector('.kommando')!; this.rot.classList.add('skriver'); this.kommando.fokus();
        const bort = () => setTimeout(() => { if (f.contains(document.activeElement)) return; this.rot.classList.remove('skriver'); f.removeEventListener('focusout', bort); }, 150); f.addEventListener('focusout', bort);
      });
      case ' ': if (knappIFokus || m.matches?.('input')) return; return gjor(() => { const r = this.t.runner; if (r?.modus === 'demo') { if (r.spiller) r.pause(); else r.spill(); this.avspiller.oppdater(); } else this.settPause(!this.t.tid.pause); });
      case '+': case '=': case '-': return gjor(() => this.endreFart(e.key === '-' ? -1 : 1));
      case 'h': case 'H': return gjor(() => { this.rot.querySelector('.vis-igjen')?.remove(); this.vis(this.skjult); });
      case 'n': case 'N': return gjor(() => { const l = [...this.t.lab.objekter()], i = l.findIndex((o) => o.id === this.id); if (l.length) this.velg(l[(i + (e.shiftKey ? l.length - 1 : 1)) % l.length].id); });
      case 'f': case 'F': if (v) gjor(() => this.send('kameraMot', v.id)); return;
      case 'r': case 'R': if (v?.mix) gjor(() => this.utfor({ a: 'rør', id: v.id })); return;
      case 'Delete': case 'Backspace': if (v && e.key === 'Delete') gjor(() => { this.utfor({ a: 'fjern', id: v.id }); this.velg(null); }); return;
      case '?': return gjor(() => this.rot.querySelector<HTMLElement>('[data-m="hjelp"]')!.click());
    }
  }

  /** Bunnark på mobil: dra i håndtaket for å endre høyde, eller helt ned for å lukke. */
  private dragbareArk(el: HTMLElement, lukk: () => void): void {
    const grep = [el.querySelector<HTMLElement>('.dragehandtak')!, el.querySelector<HTMLElement>('header')!];
    for (const g of grep) g.addEventListener('pointerdown', (e) => {
      if (!erSmal() || (e.target as HTMLElement).closest('button, input')) return;
      const y0 = e.clientY, h0 = el.offsetHeight, H = this.rot.clientHeight;
      let sist = y0;
      const flytt = (m: PointerEvent) => { sist = m.clientY; el.style.setProperty('--ark', `${Math.max(90, Math.min(H * 0.93, h0 + y0 - m.clientY))}px`); };
      const slipp = () => {
        removeEventListener('pointermove', flytt); removeEventListener('pointerup', slipp); removeEventListener('pointercancel', slipp);
        const n = h0 + y0 - sist;
        if (n < H * 0.24 && sist - y0 > 40) { el.style.removeProperty('--ark'); lukk(); return; }
        el.style.setProperty('--ark', `${[0.46, 0.7, 0.93].map((f) => f * H).reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a))}px`); this.utsnitt();
      };
      addEventListener('pointermove', flytt); addEventListener('pointerup', slipp); addEventListener('pointercancel', slipp);
    });
  }
}
