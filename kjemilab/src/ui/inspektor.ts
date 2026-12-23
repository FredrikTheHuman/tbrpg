/** Inspektøren: hva som er i det valgte objektet, hva som skjer der, og hva man kan gjøre med det. */
import { component, aqSpecies } from '../chem/registry.ts';
import { linearToHex } from '../chem/spectra.ts';
import { lagvis } from '../chem/nivaa.ts';
import { profilAv } from '../lab/catalog.ts';
import { phpapirFarge } from '../lab/instruments.ts';
import { kontaktAv, kontaktnavn, polAv } from '../lab/strom-geometri.ts';
import type { Action, EquipmentDef, Kontroll, LabObject, ObjId, Tube } from '../lab/types.ts';
import { bytt, erBeroring, esc, h, settHtml, settTekst } from './dom.ts';
import { ikon, ikonEl, type Ikon } from './ikoner.ts';
import { iSetning, tolkKontekst } from './finn.ts';
import { arsakForst, gassfarge, lagfarge, type Kontekst } from './kontekst.ts';
import { tegnGlass, tegnInnhold, tegnModell } from './tegninger.ts';
import { fast, formelHtml, FORM_NAVN, lesTall, masse, pentHtml, stor, tall, volum } from './tekst.ts';
import { erNy, fargekilde, hvorforFarge, penTekst, proveVidere, viktigeArter, type Videre } from './utforsk.ts';

interface Mal { tittel: string; knapp: string; kan: (o: LabObject) => boolean; mL?: boolean; /** Kan la bunnfallet bli igjen */ dekanter?: boolean; /** Kontaktene ledningen skal gå mellom velges også */ kontakter?: boolean;
  /** Handlingen gjelder to andre ting: den første velges i et eget felt. */ kilde?: { navn: string; til: string; kan: (o: LabObject) => boolean };
  /** Volumet må oppgis, og feltet begynner på dette. */ startmL?: number;
  /** Målet kan tas imot på flere måter, og da velges måten også. */ mater?: (o: LabObject) => { action: Action; navn: string }[];
  gjor: (o: LabObject, v: { mL?: number; dekanter?: boolean; fra?: string; til?: string; kilde?: LabObject; mate?: Action }) => void }

export class Inspektor {
  readonly el: HTMLElement;
  private k: Kontekst;
  private o: LabObject | null = null;
  private navn = h('input.inspektor-navn', { 'aria-label': 'Navn', maxLength: 40, onchange: () => this.dop(), onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); } });
  private type = h('span.dempet');
  private bilde = h('div.inspektor-bilde');
  private tall = h('dl.maalinger.tab');
  /** Sann når «Hva skjer?» alt sier hvor fargen kommer fra. */
  private fargeForklart = false;
  private skjer = h('section.skjer', { 'aria-label': 'Hva skjer' });
  private skjerInn = h('div');
  private innhold = h('section.innhold');
  private koblinger = h('section.koblinger', { 'aria-label': 'Koblinger', hidden: true });
  private ekstra = h('div.ekstra', { hidden: true });
  private videre = h('section.videre', { 'aria-label': 'Prøv videre', hidden: true });
  private forslag: Videre[] = [];
  private gjort = new Map<ObjId, Set<string>>();
  private sistTreg = -1;
  private kontroller = h('div.kontroller');
  private knapper = h('div.handlinger');
  private skjema = h('form.mal-skjema', { hidden: true });
  private mal: Mal | null = null;
  private alle = false; private visSvar = '';
  /** Det man skal finne i forsøket, står ikke i panelet før man er ferdig, eller ber om å få se det. */
  private hemmelig(o: LabObject): boolean { const r = this.k.t.runner, f = r?.forsok; return !!f?.ukjent?.includes(o.id) && !!r!.modus && r!.steg < f.steg.length && this.visSvar !== f.id && !!o.mix && !o.mix.isEmpty; }

  constructor(k: Kontekst) {
    this.k = k;
    this.skjer.append(this.skjerInn);
    this.innhold.addEventListener('click', (e) => { const m = e.target as HTMLElement; if (m.closest('.vis-svar')) { this.visSvar = this.k.t.runner?.forsok?.id ?? ''; this.oppdater(); } else if (m.closest('.vis-alle')) { this.alle = !this.alle; this.oppdater(); } });
    this.el = h('aside.inspektor', { 'aria-label': 'Det du har valgt', hidden: true },
      h('div.dragehandtak', { 'aria-hidden': 'true' }),
      h('header', null, h('div.inspektor-tittel', null, this.navn, this.type),
        h('button.ikonknapp', { type: 'button', 'aria-label': 'Se nærmere på', title: 'Se nærmere på', onclick: () => this.o && k.send('kameraMot', this.o.id) }, ikonEl('sikt')),
        h('button.ikonknapp', { type: 'button', 'aria-label': 'Lukk', onclick: () => k.velg(null) }, ikonEl('lukk'))),
      h('div.inspektor-innhold', null, h('div.inspektor-hode', null, this.bilde, this.tall), this.kontroller, this.knapper, this.ekstra, this.skjema, this.koblinger, this.skjer, this.innhold, this.videre));
    this.koblinger.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'), t = b && this.mine()[+b.dataset.i!]; if (t) this.kobleFra(t); });
    this.videre.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'), f = b && this.forslag[+b.dataset.i!], id = this.o?.id; if (!f || !id) return;
      if (this.k.skriv(f.tekst)) { const s = this.gjort.get(id) ?? new Set<string>(); this.gjort.set(id, s.add(f.vis)); this.sistTreg = -1; this.el.querySelector('.inspektor-innhold')!.scrollTop = 0; }
    });
  }

  vis(o: LabObject | null): void {
    if (o?.id === this.o?.id && !!o === !this.el.hidden) { this.o = o; return; }
    this.o = o; this.alle = false; this.sistTreg = -1; this.lukkSkjema();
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
      else b = tegnInnhold(p, lagvis(v).map(([mL, l]) => ({ mL, farge: lagfarge(l, cm) })), hoved ? { mL: Math.min(mB, p.capacity), farge: linearToHex(hoved.farge) } : null, 84, 104, Math.max(...v.gass.sigma) * cm > 0.02 ? gassfarge(v, cm) : undefined);
    } else if (!p) b = tegnModell(d?.modell ?? o.type, 64);
    settHtml(this.bilde, b);
    // Hovedtall
    const m: [string, string][] = [];
    if (les && les.verdi != null) m.push([d?.navn === 'pH-meter' || les.enhet === 'pH' ? 'pH' : o.state.invertert ? 'Gass i røret' : 'Viser', les.enhet && les.enhet !== 'pH' ? `${esc(les.tekst)}<small> ${esc(les.enhet)}</small>` : esc(les.tekst)]);
    else if (les && !o.mix) m.push(['Viser', `<small>${esc(les.tekst || 'ingen verdi')}</small>`]);
    const vaske = a ? a.vPolar + a.vOrg : 0;
    if (a) {
      const tom = a.masse < 1e-4 && vaske < 1e-3;
      if (!tom || a.gas.length) m.push(['Temperatur', `${fast(a.T, 1)}<small> °C</small>`]);
      if (vaske > 0.01) m.push(['Volum', delTall(volum(vaske))]); else if (vaske > 1e-5 && !a.solids.some((s) => s.g > 1e-3)) m.push(['Innhold', '<small>Litt dugg</small>']);
      if (a.pH != null && a.vPolar > 0.01 && !this.hemmelig(o)) m.push(['pH', fast(a.pH, 2)]);
      if (a.masse > 0.01 || (a.masse > 1e-4 && a.solids.length)) m.push(['Masse', delTall(masse(a.masse))]);
      if (tom && !(les?.verdi && (o.type === 'gassproyte' || o.state.invertert))) m.push(['Innhold', '<small>Tom</small>']);
    }
    m.push(...tilstandstall(o));
    settHtml(this.tall, m.map(([n, t]) => `<div><dt>${n}</dt><dd>${t}</dd></div>`).join(''));
    this.visSkjer(o);
    this.visInnhold(o, a, v);
    this.visKoblinger(o);
    this.synkKontroller(o);
    // Det som krever litt mer regning, holder det å se på en gang i sekundet
    const t = performance.now(); if (this.sistTreg >= 0 && t - this.sistTreg < 1000) return;
    this.sistTreg = t; this.visEkstra(o); this.visVidere(o, a, v);
  }

  private visSkjer(o: LabObject): void {
    const naa = this.k.logg.naa(o.id).sort((a, b) => Number(a.ev.kind === 'opplosning') - Number(b.ev.kind === 'opplosning')), rest = arsakForst(this.k.logg.for(o.id).filter((p) => !naa.includes(p))).slice(0, naa.length ? 1 : 3), t = this.k.t.lab.tid();
    // Forklaringen står bare på det øverste, så lista blir kort
    const post = (p: (typeof naa)[number], pagar: boolean, nr: number) => {
      const e = p.ev, siden = Math.round(t - p.sist);
      return `<li class="${pagar ? 'pagar' : ''}"><div class="skjer-hode"><b>${esc(stor(e.navn ?? SLAG[e.kind] ?? (e.type?.[0] ? TYPE[e.type[0]] : undefined) ?? 'Reaksjon'))}</b><span class="dempet tab">${pagar ? 'pågår' : siden < 60 ? `for ${siden} s siden` : `for ${Math.round(siden / 60)} min siden`}</span></div>`
        + (e.ligning ? `<p class="ligning">${pentHtml(e.ligning)}</p>` : '') + `<p>${esc(penTekst(e.tekst))}</p>` + (p.hvorfor ?? (nr === 0 && e.forklaring) ? `<p class="hvorfor">${esc(penTekst(p.hvorfor ?? e.forklaring!))}</p>` : '') + '</li>';
    };
    const synlig = naa.slice(0, 3), alle = [...synlig.map((p, i) => post(p, true, i)), ...rest.map((p, i) => post(p, false, i + synlig.length))];
    this.skjer.hidden = !alle.length; this.fargeForklart = [...synlig, ...rest].some((p) => p.hvorfor);
    // Bare tidsangivelsen endrer seg hvert sekund; da slipper vi å tegne om annet enn når den gjør det
    settHtml(this.skjerInn, alle.length ? `<h3>Hva skjer?</h3><ul>${alle.join('')}</ul>` : '');
  }

  private visInnhold(o: LabObject, a: ReturnType<Kontekst['t']['lab']['analyse']>, v: ReturnType<Kontekst['t']['lab']['visual']>): void {
    if (o.type === 'phpapir') { this.innhold.hidden = false; settHtml(this.innhold, phSkala(typeof o.state.pH === 'number' ? o.state.pH : null)); return; }
    if (!a) { this.innhold.hidden = true; return; }
    if (this.hemmelig(o)) { this.innhold.hidden = false; settHtml(this.innhold, '<p class="dempet">Hva som er her, og hvor mye, er det du skal finne ut i forsøket. <button type="button" class="lenke vis-svar">Vis svaret</button></p>'); return; }
    const nye = this.k.logg.nye(o.id), f = a.vPolar > 0.01 ? fargekilde(a, v) : null, { vis: korte, alle } = viktigeArter(a, nye, 7, f && !f.grums ? f.id : null), vis = this.alle ? alle : korte;
    const navn = (id: string, n: string) => (id === 'H+' ? 'oksoniumion' : n || component.get(id)?.navn || aqSpecies.get(id)?.navn || '');
    const rad = (f: string, n: string, v: string, ny = false) => `<tr><td class="f">${f}</td><td class="n">${esc(n)}${ny ? ' <small class="ny">nytt</small>' : ''}</td><td class="v tab">${v}</td></tr>`;
    let s = '';
    if (vis.length) s += `<table><caption>I løsningen<small>mol/L</small></caption>${vis.map((x) => rad(formelHtml(x.id === 'H+' ? 'H3O+' : /[a-zæøå]{3}/.test(x.id) || x.formel.length > 14 ? '' : x.id), navn(x.id, x.navn), pentHtml(tall(x.c, x.c < 1e-3 ? 2 : 3)), erNy(x, nye))).join('')}</table>`
      + (alle.length > vis.length || this.alle ? `<button type="button" class="lenke vis-alle">${this.alle ? 'Vis bare de viktigste' : `Vis alle ${alle.length}`}</button>` : '');
    if (a.org.length) s += `<table><caption>${a.vPolar > 1e-3 ? 'I det upolare laget' : 'Organisk væske'}<small>mol/L</small></caption>${a.org.filter((x) => x.mol > 1e-9).map((x) => rad('', x.navn, pentHtml(tall(x.c)))).join('')}</table>`;
    if (a.solids.length) s += `<table><caption>Fast stoff</caption>${a.solids.filter((x) => x.g > 1e-6).map((x) => rad(formelHtml(x.formel), `${x.navn}, ${FORM_NAVN[x.form] ?? x.form}`, masse(x.g), erNy(x, nye))).join('')}</table>`;
    const gass = a.gas.filter((g) => g.p > 1e-3 && !['N2', 'O2', 'H2O'].includes(g.id) || g.p > 0.35 && g.id === 'O2');
    if (gass.length) s += `<table><caption>Gass i glasset<small>trykk i bar</small></caption>${gass.map((x) => rad(formelHtml(x.formel), x.navn, pentHtml(tall(x.p, 2)), erNy(x, nye))).join('')}</table>`;
    if (f && !this.fargeForklart) s += `<p>${esc(hvorforFarge(f, a))}</p>`;
    if (this.alle && a.vPolar > 1e-3 && a.konduktivitet > 1e-4) s += `<p class="dempet tab">Ledningsevne ${tall(a.konduktivitet)} mS/cm, ionestyrke ${tall(a.ionestyrke, 2)} mol/L</p>`;
    this.innhold.hidden = !s;
    settHtml(this.innhold, s);
  }

  // ---------------------------------------------------------------- koblinger

  private mine(): Tube[] { const id = this.o?.id; return this.k.t.lab.forbindelser().filter((f) => f.fra === id || f.til === id); }
  private visKoblinger(o: LabObject): void {
    const l = this.mine(), N = (id: ObjId) => { const x = this.k.t.lab.hent(id); return x ? iSetning(x, tolkKontekst(this.k.t, null)) : 'noe som er borte'; };
    this.koblinger.hidden = !l.length;
    const tekst = (f: Tube) => {
      const forst = f.fra === o.id, annen = forst ? f.til : f.fra; if (f.med !== 'ledning') return `${f.med === 'slange' ? 'Slange' : 'Saltbro'} til ${N(annen)}`;
      const min = this.kontakt(f, forst), din = this.kontakt(f, !forst), x = this.k.t.lab.hent(annen), flere = (y?: LabObject) => (y ? (this.k.def(y)?.kontakter?.length ?? 0) > 1 : false);
      return `${flere(o) ? `Fra ${kontaktnavn(o, min)} til` : 'Ledning til'} ${flere(x) ? `${kontaktnavn(x!, din)} på ` : ''}${annen === o.id ? 'samme ting' : N(annen)}`;
    };
    settHtml(this.koblinger, l.map((f, i) => { const n = tekst(f); return `<div><span>${esc(stor(n))}</span><button type="button" class="ikonknapp" data-i="${i}" title="Koble fra" aria-label="Koble fra: ${esc(n)}">${ikon('lukk', 17)}</button></div>`; }).join(''));
  }
  private kontakt(f: Tube, fra: boolean): string { const o = this.k.t.lab.hent(fra ? f.fra : f.til); return o && this.k.def(o)?.kontakter?.length ? kontaktAv(o, fra ? f.kontaktFra : f.kontaktTil, fra ? f.polFra : f.polTil) : ''; }
  private kobleFra(f: Tube): void { this.k.utfor({ a: 'koble-fra', fra: f.fra, til: f.til, ...(f.med === 'ledning' && this.kontakt(f, true) && this.kontakt(f, false) ? { kontaktFra: this.kontakt(f, true), kontaktTil: this.kontakt(f, false) } : {}) }); this.oppdater(); }

  // ---------------------------------------------------------------- det som bare av og til er mulig, og forslag

  /** Handlinger som krever at to ting står på benken samtidig: holde et glass over en flamme, trekke opp en tråd, tippe kolben. */
  private visEkstra(o: LabObject): void {
    const m = this.k.t.lab.mulige; if (!m) return;
    const dekket = /^(?:lakmuspapir|phpapir|flammetrad|magnet|treflis|fyrstikk)$/, l = m(o.id).filter((x) => HANDGREP.has(x.action.a) || (x.action.a === 'nullstill' && !this.k.def(o)?.kontroller?.some((c) => c.type === 'knapp')));
    for (const x of this.k.t.lab.objekter()) if (x.id !== o.id) for (const [a, b, snudd] of [[o, x, false], [x, o, true]] as const) if (!dekket.test(a.type) && (a.type === 'pinsett' || (this.k.def(b)?.tags.includes('varmekilde') || b.state.tent)))
      for (const q of m(a.id, b.id)) if (q.action.a === 'test' && !(snudd && q.navn === 'Hold i flammen')) l.push(q);
    for (const x of this.k.t.lab.objekter()) if (x.id !== o.id && /^(?:linjal|blyant|digeltang|tang)$/.test(x.type)) for (const q of m(x.id, o.id)) if (q.action.a === 'test' || q.action.a === 'puss') l.push(q); // linjal og blyant på det man har valgt, og kanten av tanga på et metallstykke
    const n = new Map(l.map((x) => [x.navn, x.action])), nokkel = [...n.keys()].join('|');
    this.ekstra.hidden = !n.size; if (this.ekstra.dataset.n === nokkel) return; this.ekstra.dataset.n = nokkel;
    bytt(this.ekstra, [...n].slice(0, 6).map(([navn, a]) => h('button.knapp.liten', { type: 'button', onclick: () => { this.k.utfor(a); this.sistTreg = -1; } }, navn)));
  }
  private visVidere(o: LabObject, a: ReturnType<Kontekst['t']['lab']['analyse']>, v: ReturnType<Kontekst['t']['lab']['visual']>): void {
    this.forslag = this.k.t.runner?.modus ? [] : proveVidere(o, a, tolkKontekst(this.k.t, o), v, new Set([...(this.gjort.get(o.id) ?? []), ...this.k.logg.tilsatt(o.id)]));
    this.videre.hidden = !this.forslag.length;
    settHtml(this.videre, this.forslag.length ? `<h3>Prøv videre</h3>${this.forslag.map((f, i) => `<button type="button" data-i="${i}"><b>${esc(f.vis)}</b><span>${esc(f.lurer)}</span></button>`).join('')}` : '');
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
    const pipette = PIPETTER.has(o.type), kanTaImot = (x: LabObject) => !!x.mix && !PIPETTER.has(x.type) && !!(k.def(x)?.profil || k.def(x)?.tags.includes('trakt')) && !['gassproyte', 'flammetrad'].includes(x.type);
    if (pipette) kn.push(['pipette', 'Pipettér …', () => this.apneSkjema({ tittel: 'Sug opp og slipp ut', knapp: 'Pipettér', kilde: { navn: 'Sug opp fra', til: 'Slipp ut i', kan: (x) => !!x.mix && x.mix.volume > 0.02 && x.id !== o.id && !PIPETTER.has(x.type) }, kan: kanTaImot, mL: true, startmL: o.type === 'pipette' ? parseFloat(o.storrelse ?? '10') : 1, gjor: (til, { mL, kilde }) => { if (kilde) k.utfor({ a: 'pipetter', fra: kilde.id, til: til.id, mL: mL!, ...(o.type === 'drapeteller' ? { med: 'dråpepipette' as const } : {}) }); } })]);
    if (o.mix && !pipette) {
      kn.push(['hell', 'Hell i …', () => this.apneSkjema({ tittel: 'Hell over i', knapp: 'Hell', kan: (x) => !!x.mix && x.id !== o.id && !k.def(x)?.tags.includes('verktøy') && !/pipett|teller/.test(x.type), mL: true, dekanter: true, gjor: (til, { mL, dekanter }) => k.utfor(k.def(til)?.tags.includes('trakt') && !tags.has('trakt') ? { a: 'filtrer', fra: o.id, trakt: til.id } : { a: 'hell', fra: o.id, til: til.id, mL, ...(dekanter ? { dekanter } : {}) }) })]);
      if (!pipette && [...k.t.lab.objekter()].some((x) => PIPETTER.has(x.type))) kn.push(['pipette', 'Pipettér …', () => this.apneSkjema({ tittel: 'Pipettér over i', knapp: 'Pipettér', kan: (x) => kanTaImot(x) && x.id !== o.id, mL: true, startmL: 10, gjor: (til, { mL }) => k.utfor({ a: 'pipetter', fra: o.id, til: til.id, mL: mL! }) })]);
      if (!tags.has('byrette') && !pipette) kn.push(['ror', 'Rør', gjor({ a: 'rør', id: o.id }), 'R'], ['rist', 'Rist', gjor({ a: 'rist', id: o.id })]);
    }
    if (tags.has('flis') || tags.has('papir') || o.type === 'flammetrad' || o.type === 'magnet') {
      const flamme = o.type === 'flammetrad', papir = tags.has('papir');
      kn.push([papir ? 'vask' : 'flamme', flamme ? 'Hold i flammen …' : papir ? 'Dypp i …' : 'Hold ved åpningen …', () => this.apneSkjema({ tittel: flamme ? 'Hold tråden i' : papir ? 'Dypp i' : 'Hold ved', knapp: 'Test', kan: (x) => x.id !== o.id && (flamme ? !!k.def(x)?.tags.includes('varmekilde') || !!x.mix : !!x.mix), gjor: (til) => k.utfor({ a: 'test', verktoy: o.id, i: til.id, hvor: papir ? 'væske' : k.def(til)?.tags.includes('varmekilde') ? 'flamme' : flamme ? 'væske' : 'munning' }) })]);
    }
    const glass = (x: LabObject) => x.type === 'begerglass' && (x.mix?.volume ?? 0) > 1;
    if (o.type === 'saltbro' && !o.state.fra) kn.push(['bytt', 'Sett mellom …', () => this.apneSkjema({ tittel: 'Sett saltbroen mellom', knapp: 'Sett', kilde: { navn: 'Det ene glasset', til: 'Det andre glasset', kan: glass }, kan: glass, gjor: (til, { kilde }) => { if (kilde) k.utfor({ a: 'koble', fra: kilde.id, til: til.id, med: 'saltbro' }); } })]);
    else if (o.type === 'saltbro') kn.push(['tom', 'Ta ned', gjor({ a: 'løsne', id: o.id })]);
    else if ([...k.t.lab.objekter()].some(pass)) kn.push(['bytt', 'Plasser …', () => this.apneSkjema({ tittel: 'Sett i eller på', knapp: 'Sett', kan: pass, mater: (x) => (k.t.lab.mulige?.(o.id, x.id) ?? []).filter((m) => m.action.a === 'plasser'), gjor: (til, { mate }) => k.utfor(mate ?? { a: 'plasser', id: o.id, i: til.id }) })]);
    if (o.parent) kn.push(['tom', 'Ta ned', gjor({ a: 'løsne', id: o.id })]);
    if (d?.kontakter?.length) kn.push(['lenke', 'Koble ledning …', () => this.apneSkjema({ tittel: 'Koble ledning til', knapp: 'Koble', kontakter: true, kan: (x) => !!k.def(x)?.kontakter?.length && (x.id !== o.id || d.kontakter!.length > 1), gjor: (til, { fra, til: i }) => k.utfor({ a: 'koble', fra: o.id, til: til.id, med: 'ledning', ...(fra ? { kontaktFra: fra, polFra: polAv(fra) } : {}), ...(i ? { kontaktTil: i, polTil: polAv(i) } : {}) }) })]);
    else if (o.type === 'phelektrode' || o.type === 'phmeter') kn.push(['lenke', 'Koble sammen …', () => this.apneSkjema({ tittel: o.type === 'phmeter' ? 'Koble til elektroden' : 'Koble til pH-meteret', knapp: 'Koble', kan: (x) => x.type === (o.type === 'phmeter' ? 'phelektrode' : 'phmeter'), gjor: (til) => k.utfor({ a: 'koble', fra: o.id, til: til.id, med: 'ledning' }) })]);
    if (tags.has('propp') || tags.has('gassmåler')) kn.push(['lenke', 'Koble slange til …', () => this.apneSkjema({ tittel: 'Koble slange til', knapp: 'Koble', kan: (x) => x.id !== o.id && (!!x.mix || !!k.def(x)?.tags.some((t) => t === 'propp' || t === 'gassmåler')), gjor: (til) => k.utfor({ a: 'koble', fra: o.id, til: til.id, med: 'slange' }) })]);
    if (tags.has('måler') || tags.has('gassmåler') || tags.has('byrette')) kn.push(['journal', 'Før i journalen', gjor({ a: 'les-av', id: o.id })]);
    if (o.mix && !pipette) kn.push(['vask', 'Tøm', () => { if (k.utfor({ a: 'tøm', id: o.id })) k.varsel('info', `${stor(k.navn(o))} tømmes og skylles.`, { ms: 7000, knapp: { navn: 'Angre', gjor: () => k.angre() } }); }]);
    kn.push(['fjern', 'Fjern', () => { k.utfor({ a: 'fjern', id: o.id }); k.velg(null); }, 'Del']);
    this.knapper.style.setProperty('--n', String(kn.length > 5 ? Math.ceil(kn.length / 2) : kn.length));
    bytt(this.knapper, kn.map(([i, n, f, t]) => { const b = h('button', { type: 'button', onclick: f, title: t ? `${n} (${t})` : undefined }); b.innerHTML = `${ikon(i, 20)}<span>${n}</span>`; return b; }));
  }

  // ---------------------------------------------------------------- mål for handling

  private apneSkjema(m: Mal): void {
    const mulige = [...this.k.t.lab.objekter()].filter(m.kan), o = this.o, kilder = m.kilde ? [...this.k.t.lab.objekter()].filter(m.kilde.kan) : null;
    if (kilder && (!kilder.length || !mulige.some((x) => x !== kilder[0]))) { this.k.varsel('info', o?.type === 'saltbro' ? 'Saltbroen trenger to begerglass med løsning i. Fyll dem først.' : kilder.length ? 'Det står ikke noe glass på benken å slippe ut i. Ta fram et fra utstyrsskapet først.' : 'Det er ingen væske på benken å suge opp.'); return; }
    if (!mulige.length || !o) { this.k.varsel('info', 'Det står ingenting på benken som passer. Ta fram noe fra utstyrsskapet først.'); return; }
    this.mal = m; delete this.skjema.dataset.valgt;
    // Selve tingen står sist: en ledning fra en kontakt til en annen på samme ting er sjelden det man vil
    mulige.sort((a, b) => Number(a === o) - Number(b === o));
    const navn = (x: LabObject) => (x === o ? `${this.k.navn(x)} (samme)` : this.k.navn(x));
    const kilde = kilder && h('select.inn', { name: 'kilde', 'aria-label': m.kilde!.navn, onchange: () => { if (sel.value === kilde!.value) sel.value = mulige.find((x) => x.id !== kilde!.value)?.id ?? ''; } }, kilder.map((x) => h('option', { value: x.id }, this.k.navn(x))));
    const sel: HTMLSelectElement = h('select.inn', { name: 'mal', 'aria-label': m.kilde?.til ?? m.tittel, onchange: () => { if (kilde && kilde.value === sel.value) kilde.value = kilder!.find((x) => x.id !== sel.value)?.id ?? ''; fyllTil(); fyllMate(); } }, mulige.map((x) => h('option', { value: x.id }, navn(x))));
    const mL = m.mL ? h('input.inn', { name: 'mL', type: 'text', inputMode: 'decimal', placeholder: 'alt', 'aria-label': 'Volum i milliliter, tomt felt betyr alt', autocomplete: 'off' }) : null;
    if (mL && m.startmL) { mL.value = tall(m.startmL); mL.placeholder = ''; mL.setAttribute('aria-label', 'Volum i milliliter'); }
    const mate = m.mater ? h('select.inn', { 'aria-label': 'Hvordan' }) : null, mateRad = mate && h('label.felt', { hidden: true }, h('span', null, 'Hvordan'), mate); let mater: { action: Action; navn: string }[] = [];
    const fyllMate = () => { if (!mate) return; const x = this.k.t.lab.hent(sel.value); mater = x ? m.mater!(x) : []; const best = Math.max(0, mater.findIndex((q) => q.action.a === 'plasser' && q.action.slot === 'oppsamling' && x?.type === 'glasskar')); bytt(mate, mater.map((q, i) => h('option', { value: String(i), selected: i === best }, `${stor(q.navn.replace(/^Sett .*?(?= (?:opp ned |ned )?(?:i|på|under|over|rundt|gjennom|til|mellom) )/, '').trim())}${q.action.a === 'plasser' && q.action.slot === 'oppsamling' ? ', fylt med vann' : ''}`))); mateRad!.hidden = mater.length < 2; };
    const bunn = m.dekanter && o.mix?.state.solids.some((s) => s.susp < 0.5 && s.mol > 1e-7) && (o.mix?.volume ?? 0) > 1 ? h('input', { type: 'checkbox' }) : null;
    // Den røde pluggen på måleren følger velgeren, så bare de to vanlige kontaktene vises
    const kontaktvalg = (x: LabObject, ledig: string | undefined, pol?: '+' | '-') => { const brukt = new Set(this.k.t.lab.forbindelser().flatMap((f) => [...(f.fra === x.id ? [this.kontakt(f, true)] : []), ...(f.til === x.id ? [this.kontakt(f, false)] : [])])), l = (this.k.def(x)?.kontakter ?? []).filter((q) => !q.startsWith('pluss_')), fri = l.filter((q) => !brukt.has(q)), forste = ledig ?? (pol && fri.find((q) => polAv(q) === pol)) ?? fri[0] ?? l[0]; return l.map((q) => h('option', { value: q, selected: q === forste }, `${stor(/^[ab]$/.test(q) ? `kontakt ${q}` : kontaktnavn(x, q))}${brukt.has(q) ? ' (i bruk)' : ''}`)); };
    const fra = m.kontakter ? h('select.inn', { 'aria-label': `Kontakt på ${this.k.navn(o)}`, onchange: () => fyllTil() }, kontaktvalg(o, undefined)) : null, til = m.kontakter ? h('select.inn', { 'aria-label': 'Kontakt i den andre enden' }) : null;
    const fyllTil = () => { if (!til || !fra) return; const x = this.k.t.lab.hent(sel.value); if (x) bytt(til, kontaktvalg(x, x === o ? this.k.def(o)!.kontakter!.find((q) => q !== fra.value) : undefined, polAv(fra.value))); til.hidden = til.options.length < 2; };
    if (fra) fra.hidden = fra.options.length < 2; if (kilde) kilde.dispatchEvent(new Event('change')); fyllTil(); fyllMate();
    this.skjema.onsubmit = (e) => {
      e.preventDefault();
      const x = this.k.t.lab.hent(sel.value), v = mL?.value.trim() ? lesTall(mL.value) : undefined;
      if (v === null || (m.startmL && !(v! > 0))) { mL!.focus(); return; }
      if (x) m.gjor(x, { mL: v, dekanter: bunn?.checked, fra: fra?.value, til: til?.value, kilde: kilde ? this.k.t.lab.hent(kilde.value) : undefined, mate: mater.length > 1 ? mater[+mate!.value]?.action : undefined });
      this.lukkSkjema(); this.oppdater();
    };
    bytt(this.skjema, h('p', null, m.tittel, h('span.dempet', null, erBeroring() ? ' (eller trykk på det i bildet)' : ' (eller klikk på det i bildet)')), fra && !fra.hidden ? h('label.felt', null, h('span', null, 'Fra'), fra) : null,
      kilde ? h('label.felt', null, h('span', null, m.kilde!.navn), kilde) : null, kilde ? h('span.felt-navn', null, m.kilde!.til) : null,
      fra && !fra.hidden ? h('span.felt-navn', null, 'Til') : null, h('div.mal-rad', null, sel, til, mL ? h('span.med-enhet', null, mL, h('span', null, 'mL')) : null), mateRad, bunn ? h('label.bryter', null, 'La bunnfallet bli igjen', bunn) : null,
      h('div.mal-rad', null, h('button.knapp.primar', { type: 'submit' }, m.knapp), h('button.knapp', { type: 'button', onclick: () => this.lukkSkjema() }, 'Avbryt')));
    this.skjema.hidden = false;
    (kilde ?? mL ?? sel).focus({ preventScroll: true });
    this.skjema.scrollIntoView({ block: 'nearest' });
  }
  /** Åpner målvelgeren for andre deler av UI. */
  sporMal(tittel: string, kan: (o: LabObject) => boolean, gjor: (o: LabObject) => void): void { this.apneSkjema({ tittel, knapp: 'Velg', kan, gjor: (o) => gjor(o) }); }
  lukkSkjema(): boolean { const apen = !this.skjema.hidden; this.mal = null; this.skjema.hidden = true; return apen; }
  get venterPaMal(): boolean { return !!this.mal; }
  kanVaereMal(id: ObjId): boolean { const o = this.k.t.lab.hent(id); return !!o && !!this.mal && (this.mal.kan(o) || !!this.mal.kilde?.kan(o)); }
  /** Klikk på et objekt i 3D mens skjemaet er åpent: velg det som mål i stedet for å bytte utvalg. */
  taMal(id: ObjId | null): boolean {
    if (!this.mal) return false;
    const o = id ? this.k.t.lab.hent(id) : undefined;
    if (!o) { this.lukkSkjema(); return true; }
    // Et bom skal ikke koste det man har fylt inn: skjemaet står, og man får vite hva som passer
    if (o === this.o && !this.mal.kan(o)) return true;
    if (!this.mal.kan(o)) { this.k.varsel('info', `${stor(this.k.navn(o))} passer ikke her. Velg noe annet, eller trykk Avbryt.`, { ms: 3500 }); return true; }
    if (this.mal.kilde) { // første trykk velger det ene, neste det andre
      const k = this.skjema.elements.namedItem('kilde') as HTMLSelectElement, forst = !this.skjema.dataset.valgt && this.mal.kilde.kan(o), felt = forst ? k : this.skjema.elements.namedItem('mal') as HTMLSelectElement;
      felt.value = o.id; felt.dispatchEvent(new Event('change')); this.skjema.dataset.valgt = 'ja'; return true;
    }
    const s = this.skjema.elements.namedItem('mal') as HTMLSelectElement;
    s.value = o.id; s.dispatchEvent(new Event('change'));
    const valg = this.mal.kontakter && [...this.skjema.querySelectorAll('select')].filter((x) => !x.hidden).length > 1;
    if (valg) this.skjema.querySelector<HTMLElement>('.primar')!.focus({ preventScroll: true });
    else if (this.mal.mL) (this.skjema.elements.namedItem('mL') as HTMLInputElement).focus({ preventScroll: true });
    else this.skjema.requestSubmit();
    return true;
  }
}

/** Fargekartet på esken med pH-papir, med ring rundt fargen papiret har fått. */
const phSkala = (pH: number | null): string => `<p>${pH === null ? 'Hold papiret mot en løsning, og sammenlikn fargen med kartet.' : `Fargen passer best med pH ${Math.round(pH)}.`}</p><ol class="ph-skala" start="0" aria-label="Fargekart for pH 0 til 14">${Array.from({ length: 15 }, (_, i) => `<li${pH !== null && Math.round(pH) === i ? ' class="her" aria-current="true"' : ''}><i style="background:${phpapirFarge(i)}"></i>${i}</li>`).join('')}</ol>`;

const PIPETTER = new Set(['pipette', 'drapeteller']);
/** Det man gjør med hendene med én ting. Knappene vises bare når det går an. */
const HANDGREP = new Set<Action['a']>(['tipp', 'skyll', 'tørk', 'puss', 'bøy', 'luft', 'merk', 'løft']);
const TYPE: Partial<Record<string, string>> = { organisk: 'Organisk reaksjon', redoks: 'Elektronoverføring', 'syre-base': 'Syre og base', felling: 'Bunnfall', kompleks: 'Ny farge' };
const SLAG: Partial<Record<string, string>> = { fargeendring: 'Ny farge', koking: 'Koker', smelting: 'Smelter', antennelse: 'Tar fyr', smell: 'Smell', lukt: 'Lukt', gass: 'Gass', felling: 'Bunnfall', opplosning: 'Løses opp', fare: 'Vær forsiktig' };
/** Det som ellers bare ses på tingen selv: turtall, kompassutslag, magnetfelt, binders, og om noe er røket. */
export function tilstandstall(o: LabObject): [string, string][] {
  const s = o.state as Record<string, number | boolean | undefined>, ut: [string, string][] = [], n = (v: unknown) => Number(v ?? 0);
  if (o.type === 'elmotor' || o.type === 'propell') ut.push(['Turtall', `${tall(Math.round(Math.abs(n(s.rpm)) / 10) * 10)}<small> o/min${n(s.rpm) < -20 ? ', baklengs' : ''}</small>`]);
  if (o.type === 'kompass') { const g = Math.round((n(s.vinkel) * 180) / Math.PI); ut.push(['Nåla peker', Math.abs(g) < 2 ? '<small>mot nord</small>' : `${Math.abs(g)}°<small> mot ${g > 0 ? 'vest' : 'øst'}</small>`]); }
  if (o.type === 'spole') { const B = Math.abs(n(s.B)) * 1000; ut.push(['Magnetfelt', `${tall(B < 0.005 ? 0 : B)}<small> mT</small>`]); if (n(s.binders)) ut.push(['Løfter', `${n(s.binders)}<small> binders</small>`]); }
  if (o.type === 'binders') ut.push(['I skåla', `${n(s.antall)}<small> binders</small>`]);
  if (o.type === 'batteri') ut.push(['Ladning', `${Math.round(n(s.rest) * 100)}<small> %</small>`]);
  if (/^(?:motstand|varmespiral|spole|elmotor|diode)$/.test(o.type) && n(s.T) > 30) ut.push(['Temperatur', `${fast(n(s.T), 0)}<small> °C</small>`]);
  if (s.rok) ut.push(['Tilstand', '<small>Røket</small>']);
  if (n(s.glassT) > 60) ut.push(['Glasset', `${fast(n(s.glassT), 0)}<small> °C</small>`]);
  if (s.sprukket) ut.push(['Tilstand', '<small>Sprukket</small>']);
  return ut;
}

/** '50 mL' → '50<small> mL</small>' */
const delTall = (s: string) => { const i = s.lastIndexOf(' '); return i < 0 ? s : `${s.slice(0, i)}<small>${s.slice(i)}</small>`; };
