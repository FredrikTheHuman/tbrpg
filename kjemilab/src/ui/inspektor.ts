/** Inspektøren: hva som er i det valgte objektet, hva som skjer der, og hva man kan gjøre med det. */
import { component, aqSpecies } from '../chem/registry.ts';
import { linearToHex } from '../chem/spectra.ts';
import { profilAv } from '../lab/catalog.ts';
import type { Action, EquipmentDef, Kontroll, LabObject, ObjId } from '../lab/types.ts';
import { bytt, esc, h, settHtml, settTekst } from './dom.ts';
import { ikon, ikonEl, type Ikon } from './ikoner.ts';
import { gassfarge, lagfarge, type Kontekst } from './kontekst.ts';
import { tegnGlass, tegnInnhold, tegnModell } from './tegninger.ts';
import { fast, formelHtml, FORM_NAVN, lesTall, masse, pentHtml, stor, tall, volum } from './tekst.ts';

interface Mal { tittel: string; knapp: string; kan: (o: LabObject) => boolean; mL?: boolean; gjor: (o: LabObject, mL?: number) => void }

export class Inspektor {
  readonly el: HTMLElement;
  private k: Kontekst;
  private o: LabObject | null = null;
  private navn = h('input.inspektor-navn', { 'aria-label': 'Navn på objektet', maxLength: 40, onchange: () => this.dop(), onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); } });
  private type = h('span.dempet');
  private bilde = h('div.inspektor-bilde');
  private tall = h('dl.maalinger.tab');
  private skjer = h('section.skjer', { 'aria-label': 'Hva skjer' });
  private skjerInn = h('div');
  private innhold = h('section.innhold');
  private kontroller = h('div.kontroller');
  private knapper = h('div.handlinger');
  private skjema = h('form.mal-skjema', { hidden: true });
  private mal: Mal | null = null;
  private alle = false;

  constructor(k: Kontekst) {
    this.k = k;
    this.skjer.append(this.skjerInn);
    this.innhold.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('.vis-alle')) { this.alle = !this.alle; this.oppdater(); } });
    this.el = h('aside.inspektor', { 'aria-label': 'Valgt objekt', hidden: true },
      h('div.dragehandtak', { 'aria-hidden': 'true' }),
      h('header', null, h('div.inspektor-tittel', null, this.navn, this.type),
        h('button.ikonknapp', { type: 'button', 'aria-label': 'Se nærmere på', title: 'Se nærmere på', onclick: () => this.o && k.send('kameraMot', this.o.id) }, ikonEl('sikt')),
        h('button.ikonknapp', { type: 'button', 'aria-label': 'Lukk', onclick: () => k.velg(null) }, ikonEl('lukk'))),
      h('div.inspektor-innhold', null, h('div.inspektor-hode', null, this.bilde, this.tall), this.kontroller, this.knapper, this.skjema, this.skjer, this.innhold));
  }

  vis(o: LabObject | null): void {
    if (o?.id === this.o?.id && !!o === !this.el.hidden) { this.o = o; return; }
    this.o = o; this.alle = false; this.lukkSkjema();
    this.el.hidden = !o;
    if (!o) return;
    const d = this.k.def(o);
    this.navn.value = this.k.navn(o);
    const st = d?.storrelser?.find((s) => s.id === o.storrelse)?.navn;
    settTekst(this.type, [o.etikett && !o.etikett.startsWith(d?.navn ?? '') ? d?.navn : null, st].filter(Boolean).join(', '));
    this.type.hidden = !this.type.textContent;
    this.lagKontroller(o, d);
    this.lagKnapper(o, d);
    this.oppdater();
    this.el.querySelector('.inspektor-innhold')!.scrollTop = 0;
  }
  private dop(): void {
    if (!this.o) return;
    const v = this.navn.value.trim();
    this.o.etikett = v && v !== this.k.def(this.o)?.navn ? v : undefined;
    this.navn.value = this.k.navn(this.o);
  }

  // ---------------------------------------------------------------- løpende visning

  oppdater(): void {
    const o = this.o;
    if (!o || this.el.hidden) return;
    const k = this.k, d = k.def(o), a = o.mix ? k.t.lab.analyse(o) : null, v = o.mix ? k.t.lab.visual(o) : null, les = k.t.lab.avles(o.id), p = d?.profil ? profilAv(o) : undefined;
    if (document.activeElement !== this.navn && this.navn.value !== k.navn(o)) this.navn.value = k.navn(o);
    // Tegning
    let b = '';
    if (p && v) {
      const cm = 2 * Math.max(...p.inner.map((q) => q[0])) * 0.8, bunn = v.faste.filter((s) => s.hvor === 'bunn'), mB = bunn.reduce((x, s) => x + s.volum, 0);
      const hoved = bunn.sort((x, y) => y.volum - x.volum)[0];
      if (p.form?.type === 'u' || p.stempel) b = tegnGlass(p, Math.min(92 / (p.height + 5), 5));
      else b = tegnInnhold(p, v.lag.filter((l) => l.volume > 0.01).map((l) => ({ mL: l.volume, farge: lagfarge(l, cm) })), hoved ? { mL: Math.min(mB, p.capacity), farge: linearToHex(hoved.farge) } : null, 84, 104, Math.max(...v.gass.sigma) * cm > 0.02 ? gassfarge(v, cm) : undefined);
    } else if (!p) b = tegnModell(d?.modell ?? o.type, 64);
    settHtml(this.bilde, b);
    // Hovedtall
    const m: [string, string][] = [];
    if (les && les.verdi != null) m.push([d?.navn === 'pH-meter' || les.enhet === 'pH' ? 'pH' : 'Viser', les.enhet && les.enhet !== 'pH' ? `${esc(les.tekst)}<small> ${esc(les.enhet)}</small>` : esc(les.tekst)]);
    else if (les && !o.mix) m.push(['Viser', `<small>${esc(les.tekst || 'ingen verdi')}</small>`]);
    const vaske = a ? a.vPolar + a.vOrg : 0;
    if (a) {
      const tom = a.masse < 1e-4 && vaske < 1e-3;
      if (!tom || a.gas.length) m.push(['Temperatur', `${fast(a.T, 1)}<small> °C</small>`]);
      if (vaske > 1e-3) m.push(['Volum', delTall(volum(vaske))]);
      if (a.pH != null && a.vPolar > 1e-3) m.push(['pH', fast(a.pH, 2)]);
      if (a.masse > 1e-4) m.push(['Masse', delTall(masse(a.masse))]);
      if (tom) m.push(['Innhold', '<small>Tom</small>']);
    }
    settHtml(this.tall, m.map(([n, t]) => `<div><dt>${n}</dt><dd>${t}</dd></div>`).join(''));
    this.visSkjer(o);
    this.visInnhold(a);
    this.synkKontroller(o);
  }

  private visSkjer(o: LabObject): void {
    const naa = this.k.logg.naa(o.id), rest = this.k.logg.for(o.id).filter((p) => !naa.includes(p)).slice(0, naa.length ? 1 : 3), t = this.k.t.lab.tid();
    const post = (p: (typeof naa)[number], pagar: boolean) => {
      const e = p.ev, siden = Math.round(t - p.sist);
      return `<li class="${pagar ? 'pagar' : ''}"><div class="skjer-hode"><b>${esc(stor(e.navn ?? e.type?.[0] ?? e.kind))}</b><span class="dempet tab">${pagar ? 'pågår' : siden < 60 ? `for ${siden} s siden` : `for ${Math.round(siden / 60)} min siden`}</span></div>`
        + (e.ligning ? `<p class="ligning">${pentHtml(e.ligning)}</p>` : '') + `<p>${esc(e.tekst)}</p>` + (e.forklaring ? `<p class="hvorfor">${esc(e.forklaring)}</p>` : '') + '</li>';
    };
    const alle = [...naa.slice(0, 4).map((p) => post(p, true)), ...rest.map((p) => post(p, false))];
    this.skjer.hidden = !alle.length;
    // Bare tidsangivelsen endrer seg hvert sekund; da slipper vi å tegne om annet enn når den gjør det
    settHtml(this.skjerInn, alle.length ? `<h3>Hva skjer?</h3><ul>${alle.join('')}</ul>` : '');
  }

  private visInnhold(a: ReturnType<Kontekst['t']['lab']['analyse']>): void {
    if (!a) { this.innhold.hidden = true; return; }
    const sp = a.species.filter((s) => s.id !== 'H2O' && s.c > 1e-14), grense = sp.length ? Math.max(1e-7, sp[0].c * 1e-4) : 0;
    const vis = this.alle ? sp : sp.filter((s) => s.c >= grense || ((s.id === 'H+' || s.id === 'OH-') && s.c > 1e-7)).slice(0, 9);
    const navn = (id: string, n: string) => n || component.get(id)?.navn || aqSpecies.get(id)?.navn || '';
    const rad = (f: string, n: string, v: string) => `<tr><td class="f">${f}</td><td class="n">${esc(n)}</td><td class="v tab">${v}</td></tr>`;
    let s = '';
    if (vis.length) s += `<table><caption>I løsningen<small>mol/L</small></caption>${vis.map((x) => rad(formelHtml(x.id === 'H+' ? 'H3O+' : /[a-zæøå]{3}/.test(x.id) ? '' : x.id), x.id === 'H+' ? 'oksoniumion' : navn(x.id, x.navn), pentHtml(tall(x.c, x.c < 1e-3 ? 2 : 3)))).join('')}</table>`
      + (sp.length > vis.length || this.alle ? `<button type="button" class="lenke vis-alle">${this.alle ? 'Vis bare de viktigste' : `Vis alle ${sp.length} partikkelslag`}</button>` : '');
    if (a.org.length) s += `<table><caption>${a.vPolar > 1e-3 ? 'I det upolare laget' : 'Organisk væske'}<small>mol/L</small></caption>${a.org.filter((x) => x.mol > 1e-9).map((x) => rad('', x.navn, pentHtml(tall(x.c)))).join('')}</table>`;
    if (a.solids.length) s += `<table><caption>Fast stoff</caption>${a.solids.filter((x) => x.g > 1e-6).map((x) => rad(formelHtml(x.formel), `${x.navn}, ${FORM_NAVN[x.form] ?? x.form}`, masse(x.g))).join('')}</table>`;
    const gass = a.gas.filter((g) => g.p > 1e-3 && !['N2', 'O2', 'H2O'].includes(g.id) || g.p > 0.35 && g.id === 'O2');
    if (gass.length) s += `<table><caption>Gass over<small>bar</small></caption>${gass.map((x) => rad(formelHtml(x.formel), x.navn, pentHtml(tall(x.p, 2)))).join('')}</table>`;
    if (a.vPolar > 1e-3 && a.konduktivitet > 1e-4) s += `<p class="dempet tab">Ledningsevne ${tall(a.konduktivitet)} mS/cm, ionestyrke ${tall(a.ionestyrke, 2)} mol/L</p>`;
    this.innhold.hidden = !s;
    settHtml(this.innhold, s);
  }

  // ---------------------------------------------------------------- betjening

  private synk: ((o: LabObject) => void)[] = [];
  private synkKontroller(o: LabObject): void { for (const f of this.synk) f(o); }

  private lagKontroller(o: LabObject, d?: EquipmentDef): void {
    this.synk = [];
    const sett = (felt: string, verdi: unknown) => this.k.utfor({ a: 'sett', id: o.id, felt, verdi });
    const lag = (c: Kontroll): HTMLElement => {
      if (c.type === 'bryter') {
        const i = h('input', { type: 'checkbox', role: 'switch', onchange: () => sett(c.felt, i.checked) });
        this.synk.push((x) => { const v = !!x.state[c.felt]; if (i.checked !== v) i.checked = v; });
        return h('label.bryter', null, c.navn, i);
      }
      if (c.type === 'skyver') {
        const ut = h('output'), i = h('input', { type: 'range', min: String(c.min), max: String(c.max), step: String(c.steg), 'aria-label': c.navn, oninput: () => { sett(c.felt, +i.value); vis(+i.value); } });
        const vis = (v: number) => {
          const cm = c.enhet === 'm', pst = !c.enhet && c.max === 1, en = cm ? ' cm' : pst ? ' %' : c.enhet ? ` ${c.enhet}` : '';
          settTekst(ut, `${cm ? fast(v * 100, 1) : pst ? fast(v * 100, 0) : tall(v, 4)}${en}`); i.style.setProperty('--p', `${(100 * (v - c.min)) / (c.max - c.min)}%`);
        };
        this.synk.push((x) => { const v = Number(x.state[c.felt] ?? c.min); if (document.activeElement !== i || +i.value !== v) i.value = String(v); vis(v); });
        return h('label.skyver', null, h('span', null, c.navn), ut, i);
      }
      if (c.type === 'valg') {
        const s = h('select.inn', { onchange: () => sett(c.felt, s.value) }, c.valg.map((v) => h('option', { value: v.id }, v.navn)));
        this.synk.push((x) => { const v = String(x.state[c.felt] ?? ''); if (s.value !== v) s.value = v; });
        return h('label.felt', null, h('span', null, c.navn), s);
      }
      // Tennknappen veksler
      const veksler = () => { const a = c.action(o); return a.a === 'tenn' || a.a === 'slukk' ? stor(a.a) : c.navn; };
      const b = h('button.knapp', { type: 'button', onclick: () => { this.k.utfor(c.action(o)); b.textContent = veksler(); } }, veksler());
      this.synk.push(() => settTekst(b, veksler()));
      return b;
    };
    bytt(this.kontroller, (d?.kontroller ?? []).map(lag));
    this.kontroller.hidden = !d?.kontroller?.length;
  }

  private lagKnapper(o: LabObject, d?: EquipmentDef): void {
    const k = this.k, kn: [Ikon, string, () => void, string?][] = [], tags = new Set<string>(d?.tags ?? []);
    const gjor = (a: Action) => () => k.utfor(a);
    const pass = (x: LabObject) => !!d && x.id !== o.id && x.parent?.id !== o.id && !!k.def(x)?.slots.some((s) => s.accepts.some((t) => tags.has(t)));
    if (o.mix) {
      kn.push(['hell', 'Hell i …', () => this.apneSkjema({ tittel: 'Hell over i', knapp: 'Hell', kan: (x) => !!x.mix && x.id !== o.id, mL: true, gjor: (til, mL) => k.utfor(tags.has('trakt') ? { a: 'filtrer', fra: o.id, trakt: til.id } : k.def(til)?.tags.includes('trakt') ? { a: 'filtrer', fra: o.id, trakt: til.id } : { a: 'hell', fra: o.id, til: til.id, mL }) })]);
      if (!tags.has('byrette')) kn.push(['ror', 'Rør', gjor({ a: 'rør', id: o.id }), 'R'], ['rist', 'Rist', gjor({ a: 'rist', id: o.id })]);
    }
    if (tags.has('flis') || tags.has('papir') || o.type === 'flammetrad' || o.type === 'magnet') {
      const flamme = o.type === 'flammetrad', papir = tags.has('papir');
      kn.push([papir ? 'vask' : 'flamme', flamme ? 'Hold i flammen …' : papir ? 'Dypp i …' : 'Hold ved åpningen …', () => this.apneSkjema({ tittel: flamme ? 'Hold tråden i' : papir ? 'Dypp i' : 'Hold ved', knapp: 'Test', kan: (x) => x.id !== o.id && (flamme ? !!k.def(x)?.tags.includes('varmekilde') || !!x.mix : !!x.mix), gjor: (til) => k.utfor({ a: 'test', verktoy: o.id, i: til.id, hvor: papir ? 'væske' : k.def(til)?.tags.includes('varmekilde') ? 'flamme' : flamme ? 'væske' : 'munning' }) })]);
    }
    if ([...k.t.lab.objekter()].some(pass)) kn.push(['bytt', 'Plasser …', () => this.apneSkjema({ tittel: 'Sett i eller på', knapp: 'Sett', kan: pass, gjor: (til) => k.utfor({ a: 'plasser', id: o.id, i: til.id }) })]);
    if (o.parent) kn.push(['tom', 'Ta ned', gjor({ a: 'løsne', id: o.id })]);
    if (tags.has('strøm') || tags.has('elektrode') || o.type === 'hoffmannapparat') kn.push(['lenke', 'Koble ledning til …', () => this.apneSkjema({ tittel: 'Koble ledning til', knapp: 'Koble', kan: (x) => x.id !== o.id && !!k.def(x)?.tags.some((t) => t === 'strøm' || t === 'elektrode') || x.type === 'hoffmannapparat', gjor: (til) => k.utfor({ a: 'koble', fra: o.id, til: til.id, med: 'ledning' }) })]);
    if (tags.has('propp') || tags.has('gassmåler')) kn.push(['lenke', 'Koble slange til …', () => this.apneSkjema({ tittel: 'Koble slange til', knapp: 'Koble', kan: (x) => x.id !== o.id && (!!x.mix || !!k.def(x)?.tags.some((t) => t === 'propp' || t === 'gassmåler')), gjor: (til) => k.utfor({ a: 'koble', fra: o.id, til: til.id, med: 'slange' }) })]);
    if (k.t.lab.forbindelser().some((f) => f.fra === o.id || f.til === o.id)) kn.push(['lukk', 'Koble fra', gjor({ a: 'koble-fra', fra: o.id })]);
    if (tags.has('måler') || tags.has('gassmåler') || tags.has('byrette')) kn.push(['journal', 'Før i journalen', gjor({ a: 'les-av', id: o.id })]);
    if (o.mix) kn.push(['vask', 'Tøm', gjor({ a: 'tøm', id: o.id })]);
    kn.push(['fjern', 'Fjern', () => { k.utfor({ a: 'fjern', id: o.id }); k.velg(null); }, 'Del']);
    this.knapper.style.setProperty('--n', String(kn.length > 5 ? Math.ceil(kn.length / 2) : kn.length));
    bytt(this.knapper, kn.map(([i, n, f, t]) => { const b = h('button', { type: 'button', onclick: f, title: t ? `${n} (${t})` : undefined }); b.innerHTML = `${ikon(i, 20)}<span>${n}</span>`; return b; }));
  }

  // ---------------------------------------------------------------- mål for handling

  private apneSkjema(m: Mal): void {
    const mulige = [...this.k.t.lab.objekter()].filter(m.kan);
    if (!mulige.length) { this.k.varsel('info', 'Det står ingenting på benken som passer. Ta fram noe fra utstyrsskapet først.'); return; }
    this.mal = m;
    const sel = h('select.inn', { name: 'mal', 'aria-label': m.tittel }, mulige.map((x) => h('option', { value: x.id }, this.k.navn(x))));
    const mL = m.mL ? h('input.inn', { name: 'mL', type: 'text', inputMode: 'decimal', placeholder: 'alt', 'aria-label': 'Volum i milliliter, tomt felt betyr alt', autocomplete: 'off' }) : null;
    this.skjema.onsubmit = (e) => {
      e.preventDefault();
      const til = this.k.t.lab.hent(sel.value), v = mL?.value.trim() ? lesTall(mL.value) : undefined;
      if (v === null) { mL!.focus(); return; }
      if (til) m.gjor(til, v);
      this.lukkSkjema();
    };
    bytt(this.skjema, h('p', null, m.tittel, h('span.dempet', null, ' (eller klikk i bildet)')), h('div.mal-rad', null, sel, mL ? h('span.med-enhet', null, mL, h('span', null, 'mL')) : null,
      h('button.knapp.primar', { type: 'submit' }, m.knapp), h('button.ikonknapp', { type: 'button', 'aria-label': 'Avbryt', onclick: () => this.lukkSkjema() }, ikonEl('lukk'))));
    this.skjema.hidden = false;
    (mL ?? sel).focus({ preventScroll: true });
    this.skjema.scrollIntoView({ block: 'nearest' });
  }
  /** Åpner målvelgeren for andre deler av UI. */
  sporMal(tittel: string, kan: (o: LabObject) => boolean, gjor: (o: LabObject) => void): void { this.apneSkjema({ tittel, knapp: 'Velg', kan, gjor }); }
  lukkSkjema(): boolean { const apen = !this.skjema.hidden; this.mal = null; this.skjema.hidden = true; return apen; }
  get venterPaMal(): boolean { return !!this.mal; }
  /** Klikk på et objekt i 3D mens skjemaet er åpent: velg det som mål i stedet for å bytte utvalg. */
  taMal(id: ObjId | null): boolean {
    if (!this.mal) return false;
    const o = id ? this.k.t.lab.hent(id) : undefined;
    if (!o) { this.lukkSkjema(); return true; }
    if (!this.mal.kan(o)) return false;
    const s = this.skjema.elements.namedItem('mal') as HTMLSelectElement;
    s.value = o.id;
    if (this.mal.mL) (this.skjema.elements.namedItem('mL') as HTMLInputElement).focus({ preventScroll: true });
    else this.skjema.requestSubmit();
    return true;
  }
}

/** '50 mL' → '50<small> mL</small>' */
const delTall = (s: string) => { const i = s.lastIndexOf(' '); return i < 0 ? s : `${s.slice(0, i)}<small>${s.slice(i)}</small>`; };
