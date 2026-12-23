/** Utstyrsskapet: glass i riktig innbyrdes størrelse, resten som strektegninger. Klikk eller dra ut på benken. */
import { sokUtstyr } from '../lab/catalog.ts';
import type { EquipmentDef } from '../lab/types.ts';
import { bytt, erBeroring, esc, h, piltaster, settHtml } from './dom.ts';
import { gjorDragbar } from './dra.ts';
import { ikonEl } from './ikoner.ts';
import type { Kontekst, Panel } from './kontekst.ts';
import { tegnGlass, tegnModell } from './tegninger.ts';
import { grader, volum } from './tekst.ts';

/** Det som ikke er en egen ting i skapet, men som folk leter etter der. */
const HJELP: { kat: string; ord: RegExp; tekst: () => string }[] = [
  { kat: 'Elektrisitet', ord: /^(?:led|kabel|krokodille|krets)/, tekst: () => `Ledninger ligger klare. ${erBeroring() ? 'Trykk' : 'Klikk'} på en kontakt og så på kontakten i den andre enden, eller velg tingen og «Koble ledning …».` },
  { kat: 'Gass', ord: /^(?:slange|gummislange|silikonslange)/, tekst: () => 'Slangen følger med gummiproppen med glassrør. Velg proppen og «Koble slange til …».' },
];
const REKKEFOLGE = ['Glass', 'Måling', 'Varme', 'Stativ og holdere', 'Separasjon', 'Gass', 'Elektrokjemi', 'Elektrisitet', 'Verktøy', 'Annet'] as const;

export class Utstyrsskap implements Panel {
  readonly id = 'utstyr'; readonly tittel = 'Utstyr'; readonly ikon = 'utstyr'; readonly tast = 'U'; readonly bredde = 372;
  readonly el: HTMLElement;
  private k: Kontekst;
  private sok: HTMLInputElement;
  private liste = h('div.utstyrsliste');
  private benkSok = h('input.inn', { type: 'search', placeholder: 'Finn på benken …', 'aria-label': 'Finn på benken', autocomplete: 'off', spellcheck: false, oninput: () => this.oppdater() });
  private benkSokefelt = h('div.sokefelt', null, ikonEl('lupe', 18), this.benkSok);
  private benkrader = h('div');
  private benk = h('div.benkliste', { hidden: true }, this.benkSokefelt, this.benkrader);
  private skap: HTMLElement;
  private faner: HTMLElement;
  private info = h('p.utstyr-info.dempet', { 'aria-live': 'polite' });
  private kat = '';
  private brikker: HTMLElement;
  private settKat(c: string): void { this.kat = c; for (const b of this.brikker.children) b.setAttribute('aria-pressed', String(b.textContent === c)); }
  /** Størrelsen eller sorten som er valgt i skapet, for utstyr uten egne tegninger av hver. */
  private valgt = new Map<string, string>();

  constructor(k: Kontekst) {
    this.k = k;
    this.sok = h('input.inn', { type: 'search', placeholder: 'Beger, byrette, brenner …', 'aria-label': 'Søk etter utstyr', autocomplete: 'off', spellcheck: false, oninput: () => { this.settKat(''); this.tegn(); },
      onkeydown: (e: KeyboardEvent) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); this.liste.querySelector<HTMLElement>('.ting')?.focus(); }
        if (e.key === 'Enter' && this.sok.value) (this.liste.querySelector<HTMLElement>('.ting.standard') ?? this.liste.querySelector<HTMLElement>('.ting'))?.click();
      } });
    const kats = REKKEFOLGE.filter((c) => k.t.lab.katalog().some((d) => d.kategori === c));
    const hopp = h('div.brikker', { role: 'group', 'aria-label': 'Kategori' }, kats.map((c) => h('button.brikke', { type: 'button', 'aria-pressed': 'false', onclick: (e: Event) => {
      this.sok.value = ''; this.settKat(this.kat === c ? '' : c); this.tegn();
      (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    } }, c)));
    this.brikker = hopp;
    const tomSok = h('button.ikonknapp', { type: 'button', 'aria-label': 'Tøm søket', onclick: () => { this.sok.value = ''; this.tegn(); this.sok.focus(); } }, ikonEl('lukk', 16));
    piltaster(this.liste, '.ting');
    this.skap = h('div', null, h('div.fast-topp', null, h('div.sokefelt', null, ikonEl('lupe', 18), this.sok, tomSok), hopp), this.liste, this.info);
    const fane = (navn: string, vis: () => void) => h('button', { type: 'button', role: 'tab', 'aria-selected': 'false', onclick: vis }, navn);
    this.faner = h('div.faner', { role: 'tablist' }, fane('I skapet', () => this.velgFane(0)), fane('På benken', () => this.velgFane(1)));
    this.el = h('div.utstyr', null, this.faner, this.skap, this.benk);
    this.velgFane(0);
    this.tegn();
  }

  vis(data?: unknown): void {
    if (data === 'benk') this.velgFane(1); else if (this.benk.hidden === false) this.velgFane(0);
    else if (!erBeroring() && this.benk.hidden) this.sok.focus({ preventScroll: true });
    this.oppdater();
  }
  /** Benken er ryddet: da gjelder ikke det man søkte etter sist heller. */
  forfra(): void { this.sok.value = ''; this.benkSok.value = ''; this.settKat(''); this.velgFane(0); this.tegn(); }
  private velgFane(i: number): void {
    [...this.faner.children].forEach((b, j) => b.setAttribute('aria-selected', String(i === j)));
    this.skap.hidden = i !== 0; this.benk.hidden = i !== 1;
    this.oppdater();
  }

  // ---------------------------------------------------------------- skapet

  private tegn(): void {
    const q = this.sok.value.trim(), alle = q ? sokUtstyr(q) : this.k.t.lab.katalog();
    const deler: Node[] = [];
    // Et søk går gjennom hele skapet, og gruppa med det beste treffet står øverst
    const plass = (kat: string) => { const i = alle.findIndex((d) => d.kategori === kat); return i < 0 ? 1e3 : i; }, kats = q ? [...REKKEFOLGE].sort((a, b) => plass(a) - plass(b)) : REKKEFOLGE;
    for (const x of HJELP) if (q && x.ord.test(q.toLowerCase())) deler.push(h('p.utstyr-tips', null, x.tekst()));
    for (const kat of kats) {
      if (this.kat && kat !== this.kat) continue;
      const her = alle.filter((d) => d.kategori === kat);
      if (!her.length) continue;
      deler.push(h('h3.gruppe', null, kat));
      const tips = HJELP.find((x) => x.kat === kat); if (tips && !q) deler.push(h('p.utstyr-tips', null, tips.tekst()));
      const glass = her.filter((d) => d.profil && (d.storrelser?.length ?? 0) > 1), rest = her.filter((d) => !glass.includes(d));
      for (const d of glass) deler.push(this.rekke(d));
      if (rest.length) deler.push(h('ul.ting-rutenett', null, rest.map((d) => h('li', null, ...this.ting(d)))));
    }
    bytt(this.liste, deler.length ? deler : h('p.tomt', null, `Fant ikke «${q}».`));
  }

  /** Én glasstype i alle størrelser side om side, i samme målestokk. */
  private rekke(d: EquipmentDef): HTMLElement {
    const st = d.storrelser!, pr = st.map((s) => d.profil!(s.id));
    const hoy = Math.max(...pr.map((p) => p.height)), bred = pr.reduce((a, p) => a + 2 * Math.max(...p.outer.map((q) => q[0])), 0);
    const skala = Math.min(104 / hoy, (318 - 12 * st.length) / bred);
    return h('section.glassrekke', { 'aria-label': d.navn }, h('h4', null, d.navn), h('div.glassrekke-rad', null, st.map((s, i) => {
      const b = this.knapp(d, s.id);
      b.setAttribute('aria-label', `${d.navn} ${s.navn}`);
      b.innerHTML = `${tegnGlass(pr[i], skala)}<span class="tab">${esc(s.navn.replace(/ mL$/, ''))}${i === st.length - 1 && / mL$/.test(s.navn) ? ' mL' : ''}</span>`;
      return b;
    })));
  }
  private ting(d: EquipmentDef): HTMLElement[] {
    const st = d.storrelser ?? [], valg = st.length > 1 ? h('select.ting-valg', { 'aria-label': `Velg ${d.navn.toLowerCase()}`, onchange: () => { this.valgt.set(d.id, valg!.value); } }, st.map((s) => h('option', { value: s.id, selected: s.id === (this.valgt.get(d.id) ?? d.standard ?? st[0].id) }, s.navn))) : null;
    const b = this.knapp(d, valg ? () => valg.value : undefined);
    const bilde = this.k.t.miniatyr?.(d.id), p = d.profil?.(d.standard ?? d.storrelser?.[0].id ?? '');
    b.innerHTML = `<span class="ting-bilde">${bilde ? `<img src="${esc(bilde)}" alt="" loading="lazy">` : p ? tegnGlass(p, Math.min(4.6, 58 / (p.height + (p.stempel ? 5 : 0)), 62 / (2 * Math.max(...p.outer.map((q) => q[0])))), { kutt: 60 }) : tegnModell(d.modell ?? d.id)}</span><span>${esc(kort(d.navn))}</span>`;
    b.setAttribute('aria-label', d.navn);
    return valg ? [b, valg] : [b];
  }
  private knapp(d: EquipmentDef, valg?: string | (() => string)): HTMLButtonElement {
    const st = () => (typeof valg === 'function' ? valg() : valg), std = typeof valg !== 'string' || valg === (d.standard ?? d.storrelser?.[0].id);
    const vis = () => { this.info.textContent = d.beskrivelse; };
    const b = h('button.ting', { type: 'button', title: d.beskrivelse, onclick: () => this.taFram(d, st()), onfocus: vis, onpointerenter: vis });
    b.classList.toggle('standard', std);
    gjorDragbar(b, this.k, () => { const s = st(); return { type: d.id, storrelse: s, etikett: s ? `${d.navn} ${d.storrelser!.find((x) => x.id === s)!.navn}` : d.navn }; });
    return b;
  }
  private taFram(d: EquipmentDef, st?: string): void {
    const id = this.k.nyId(d.id);
    if (this.k.utfor({ a: 'ta-fram', type: d.id, id, storrelse: st })) this.k.velg(id);
  }

  // ---------------------------------------------------------------- benken

  oppdater(): void {
    const obj = [...this.k.t.lab.objekter()];
    const f = this.faner.children[1]; const t = `På benken (${obj.length})`; if (f.textContent !== t) f.textContent = t;
    if (this.benk.hidden) return;
    const valgt = this.k.valgt()?.id;
    const barn = new Map<string, typeof obj>();
    for (const o of obj) if (o.parent) barn.set(o.parent.id, [...(barn.get(o.parent.id) ?? []), o]);
    const rad = (o: (typeof obj)[number], niva: number): string => {
      const a = o.mix ? this.k.t.lab.analyse(o) : null, les = this.k.t.lab.avles(o.id);
      const st = a && a.vPolar + a.vOrg > 0.005 ? `${volum(a.vPolar + a.vOrg)}, ${grader(a.T)}` : a?.solids.length ? `${a.solids[0].navn}` : les?.verdi != null ? `${les.tekst} ${les.enhet}` : o.mix ? 'tom' : '';
      return `<li style="--niva:${niva}"><button type="button" class="benkrad" data-id="${esc(o.id)}" ${o.id === valgt ? 'aria-current="true"' : ''}><span>${esc(this.k.navn(o))}</span><span class="dempet tab">${esc(st)}</span></button></li>`
        + (barn.get(o.id) ?? []).map((b) => rad(b, niva + 1)).join('');
    };
    this.benkSokefelt.hidden = obj.length < 6 && !this.benkSok.value;
    const q = this.benkSok.value.trim().toLowerCase(), treff = q ? obj.filter((o) => `${this.k.navn(o)} ${o.type}`.toLowerCase().includes(q)) : [];
    if (q) barn.clear(); // treffene står i en flat liste
    const ny = q ? (treff.length ? `<ul>${treff.map((o) => rad(o, 0)).join('')}</ul>` : `<p class="tomt">Fant ikke «${esc(q)}» på benken.</p>`) : obj.length ? `<ul>${obj.filter((o) => !o.parent).map((o) => rad(o, 0)).join('')}</ul>` : '<p class="tomt">Benken er tom. Ta fram utstyr fra skapet, eller sett opp et forsøk fra håndboken.</p>';
    const fok = (document.activeElement as HTMLElement | null)?.dataset?.id;
    if (settHtml(this.benkrader, ny)) {
      for (const b of this.benkrader.querySelectorAll<HTMLElement>('.benkrad')) b.onclick = () => { this.k.velg(b.dataset.id!); this.k.send('kameraMot', b.dataset.id!); };
      if (fok) this.benkrader.querySelector<HTMLElement>(`[data-id="${CSS.escape(fok)}"]`)?.focus({ preventScroll: true });
    }
  }
}

const kort = (n: string) => n.replace(/ \(.*\)$/, '').replace('Digital temperatursensor', 'Temperatursensor').replace(/ med (keramisk nett|magnetrører|glassrør|pipettefyller|pistill)$/, '').replace(' i sokkel', '').replace('Hofmanns spaltingsapparat', 'Hofmanns apparat').replace('Universalindikatorpapir', 'pH-papir').replace('Strømforsyning 0–12 V', 'Strømforsyning').replace('Vernebriller og hansker', 'Vernebriller').replace('Trakt med filterpapir', 'Trakt, filter');
