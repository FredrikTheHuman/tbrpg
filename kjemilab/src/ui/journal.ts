/** Journalen: tidslinje med hendelser, ligninger og målinger, graf over instrumentene, og kopiering ut. */
import type { Journal, ObjId, Serie } from '../lab/types.ts';
import { esc, h, settHtml } from './dom.ts';
import { Graf, type GrafSerie } from './graf.ts';
import { ikonEl } from './ikoner.ts';
import type { Kontekst, Panel } from './kontekst.ts';
import { pentHtml, tall, varighet } from './tekst.ts';

export class Journalpanel implements Panel {
  readonly id = 'journal'; readonly tittel = 'Journal'; readonly ikon = 'journal'; readonly tast = 'J'; readonly bredde = 420;
  readonly el: HTMLElement;
  private k: Kontekst;
  private linje = h('div.tidslinje');
  private grafdel = h('div.grafdel', { hidden: true });
  private graf = new Graf(230);
  private faner: HTMLElement;
  private y = h('select.inn', { 'aria-label': 'Størrelse', onchange: () => this.oppdater() });
  private x = h('select.inn', { 'aria-label': 'Vannrett akse', onchange: () => this.oppdater() });
  private der = h('input', { type: 'checkbox', role: 'switch', onchange: () => this.oppdater() });
  private brikker = h('div.brikker.serier', { role: 'group', 'aria-label': 'Serier' });
  private tabell = h('div.maletabell');
  private tomGraf = h('p.tomt', { hidden: true }, 'Ingen målinger ennå. Sett et instrument på benken, for eksempel en pH-elektrode eller en vekt, så tegnes kurven her.');
  private skjulte = new Set<ObjId>();
  private sisteAntall = -1;
  private foretrukket: { x?: ObjId } = {};

  constructor(k: Kontekst) {
    this.k = k;
    const fane = (n: string, i: number) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(i === 0), onclick: () => this.velg(i) }, n);
    this.faner = h('div.faner', { role: 'tablist' }, fane('Tidslinje', 0), fane('Graf', 1));
    this.grafdel.append(h('div.grafvalg', null, h('label.felt', null, h('span', null, 'Vis'), this.y), h('label.felt', null, h('span', null, 'Mot'), this.x)), this.brikker, this.graf.el, this.tomGraf,
      h('label.bryter', null, 'Vis stigningen og ekvivalenspunktet', this.der), this.tabell);
    this.el = h('div.journal', null, this.faner, this.linje, this.grafdel,
      h('div.panel-bunn', null, h('button.knapp', { type: 'button', onclick: (e: Event) => this.kopier(e, this.somTekst()) }, ikonEl('kopier', 18), h('span', null, 'Kopier som tekst')),
        h('button.knapp', { type: 'button', onclick: (e: Event) => this.kopier(e, this.somCsv()) }, ikonEl('kopier', 18), h('span', null, 'Kopier tall (CSV)'))));
  }

  vis(data?: unknown): void {
    if (data === 'graf') this.velg(1);
    if (data && typeof data === 'object' && 'x' in data) { this.foretrukket = data as { x?: ObjId }; this.velg(1); }
    this.sisteAntall = -1; this.oppdater();
  }
  private velg(i: number): void {
    [...this.faner.children].forEach((b, j) => b.setAttribute('aria-selected', String(i === j)));
    this.linje.hidden = i !== 0; this.grafdel.hidden = i !== 1; this.sisteAntall = -1; this.oppdater();
  }

  oppdater(): void { if (!this.linje.hidden) this.tegnLinje(); else this.tegnGraf(); }

  // ---------------------------------------------------------------- tidslinje

  private tegnLinje(): void {
    const j = this.k.t.lab.journal();
    if (j.linjer.length === this.sisteAntall) return;
    const rull = this.linje.closest('.panel-innhold'), nederst = !rull || rull.scrollTop + rull.clientHeight > rull.scrollHeight - 40;
    this.sisteAntall = j.linjer.length;
    let forrigeTid = '';
    const html = j.linjer.slice(-250).map((l) => {
      const t = varighet(l.t), vis = t === forrigeTid ? '' : t; forrigeTid = t;
      // Handlinger og målinger nevner selv hva de gjelder
      const hvem = l.type !== 'handling' && l.obj && this.k.t.lab.hent(l.obj) ? this.k.navn(l.obj) : '', tekst = hvem && l.tekst.startsWith(hvem) ? l.tekst.slice(hvem.length).replace(/^:\s*/, '') : l.tekst;
      return `<li class="j-${l.type === 'måling' ? 'maling' : l.type} ${l.niva ?? ''}"><time class="tab">${vis}</time><div>${hvem ? `<button type="button" class="j-obj" data-id="${esc(l.obj!)}">${esc(hvem)}</button> ` : ''}${esc(tekst)}${l.ligning ? `<p class="ligning">${pentHtml(l.ligning)}</p>` : ''}${l.forklaring ? `<p class="hvorfor">${esc(l.forklaring)}</p>` : ''}</div></li>`;
    }).join('');
    settHtml(this.linje, html ? `<ol>${html}</ol>` : '<p class="tomt">Alt du gjør på benken, og det som skjer i glassene, blir skrevet ned her.</p>');
    for (const b of this.linje.querySelectorAll<HTMLElement>('.j-obj')) b.onclick = () => { this.k.velg(b.dataset.id!); };
    if (nederst && rull) rull.scrollTop = rull.scrollHeight;
  }

  // ---------------------------------------------------------------- graf

  private tegnGraf(): void {
    const j = this.k.t.lab.journal(), type = (id: ObjId) => this.k.t.lab.hent(id)?.type;
    // Elektroden og meteret den er koblet til viser det samme; da holder det med meteret
    const meter = Object.keys(j.serier).some((id) => type(id) === 'phmeter'), alle = Object.entries(j.serier).filter(([id, s]) => s.t.length > 1 && !(meter && type(id) === 'phelektrode'));
    const enheter = [...new Set(alle.map(([, s]) => s.enhet))], navn: Record<string, string> = { pH: 'pH', '°C': 'Temperatur (°C)', mL: 'Volum (mL)', g: 'Masse (g)', V: 'Spenning (V)', mV: 'Spenning (mV)', A: 'Strøm (A)', mA: 'Strøm (mA)', 'mS/cm': 'Ledningsevne (mS/cm)', s: 'Tid (s)' };
    const pri = ['pH', '°C', 'mS/cm', 'V', 'mV', 'A', 'mA', 'g', '', 'mL'];
    enheter.sort((a, b) => pri.indexOf(a) - pri.indexOf(b));
    settHtml(this.y, enheter.map((e) => `<option value="${esc(e)}">${esc(navn[e] ?? (e || 'Absorbans'))}</option>`).join(''));
    const vol = alle.filter(([, s]) => s.enhet === 'mL');
    if (settHtml(this.x, '<option value="">Tid</option>' + vol.map(([id, s]) => `<option value="${esc(id)}">Volum fra ${esc(this.serienavn(id, s).toLowerCase())}</option>`).join('')) && this.foretrukket.x && vol.some(([id]) => id === this.foretrukket.x)) this.x.value = this.foretrukket.x;
    const tomt = !alle.length;
    this.tomGraf.hidden = !tomt; this.graf.el.hidden = tomt; this.tabell.hidden = !j.malinger.length;
    const enhet = this.y.value, xs = j.serier[this.x.value], utvalg = alle.filter(([, s]) => s.enhet === enhet);
    const serier: GrafSerie[] = utvalg.map(([id, s], i) => ({ ...(xs ? motVolum(s, xs) : { x: s.t, y: s.v }), navn: this.serienavn(id, s), enhet: s.enhet, farge: i })).filter((_, i) => !this.skjulte.has(utvalg[i][0]));
    const maksT = Math.max(0, ...utvalg.map(([, s]) => s.t[s.t.length - 1])), min = !xs && maksT > 600;
    if (min) for (const s of serier) s.x = s.x.map((v) => v / 60);
    this.brikker.hidden = utvalg.length < 2;
    if (settHtml(this.brikker, utvalg.map(([id, s], i) => `<button type="button" class="brikke" style="--k:var(--serie-${(i % 6) + 1})" data-id="${esc(id)}" aria-pressed="${!this.skjulte.has(id)}">${esc(this.serienavn(id, s))}</button>`).join('')))
      for (const b of this.brikker.querySelectorAll<HTMLElement>('button')) b.onclick = () => { const id = b.dataset.id!; if (this.skjulte.has(id)) this.skjulte.delete(id); else this.skjulte.add(id); this.oppdater(); };
    this.graf.sett({ serier, xNavn: xs ? 'Tilsatt volum' : 'Tid', xEnhet: xs ? 'mL' : min ? 'min' : 's', derivert: this.der.checked });
    settHtml(this.tabell, j.malinger.length ? `<table><caption>Førte målinger</caption>${j.malinger.slice(-30).map((m) => `<tr><td class="tab dempet">${varighet(m.t)}</td><td>${esc(m.navn)}</td><td class="tab v">${tall(m.verdi, 4)} ${esc(m.enhet)}</td></tr>`).join('')}</table>` : '');
  }
  private serienavn(id: ObjId, s: Serie): string { return this.k.t.lab.hent(id) ? this.k.navn(id) : s.navn; }

  // ---------------------------------------------------------------- ut

  private somTekst(): string {
    const j = this.k.t.lab.journal();
    return ['Kjemilab, journal', '', ...j.linjer.map((l) => `${varighet(l.t).padStart(6)}  ${l.obj && this.k.t.lab.hent(l.obj) ? this.k.navn(l.obj) + ': ' : ''}${l.tekst}${l.ligning ? `\n        ${l.ligning}` : ''}`),
      ...(j.malinger.length ? ['', 'Målinger', ...j.malinger.map((m) => `${varighet(m.t).padStart(6)}  ${m.navn}: ${tall(m.verdi, 4)} ${m.enhet}`)] : [])].join('\n');
  }
  private somCsv(): string { return csv(this.k.t.lab.journal(), (id, s) => this.serienavn(id, s)); }
  private kopier(e: Event, tekst: string): void {
    const s = (e.currentTarget as HTMLElement).querySelector('span')!, for_ = s.dataset.t ?? s.textContent!;
    s.dataset.t = for_;
    const si = (t: string) => { s.textContent = t; setTimeout(() => { s.textContent = for_; }, 1500); };
    navigator.clipboard?.writeText(tekst).then(() => si('Kopiert'), () => this.lastNed(tekst, si)) ?? this.lastNed(tekst, si);
  }
  /** Utklippstavla kan være sperret (iframe). Da lastes fila ned i stedet. */
  private lastNed(tekst: string, si: (t: string) => void): void {
    const a = h('a', { href: URL.createObjectURL(new Blob([tekst], { type: 'text/plain;charset=utf-8' })), download: 'journal.txt' });
    a.click(); URL.revokeObjectURL(a.href); si('Lastet ned');
  }
}


/** Serie som funksjon av volumet tappet fra en annen serie (byrette). Bare punkter der volumet har økt. */
export function motVolum(s: Serie, v: Serie): { x: number[]; y: number[] } {
  const x: number[] = [], y: number[] = [], v0 = v.v[0], synker = v.v[v.v.length - 1] < v0;
  let i = 0;
  for (let k = 0; k < s.t.length; k++) {
    while (i < v.t.length - 1 && v.t[i + 1] <= s.t[k]) i++;
    if (v.t[i] > s.t[k]) continue;
    const t = i < v.t.length - 1 ? (s.t[k] - v.t[i]) / (v.t[i + 1] - v.t[i]) : 0, vol = v.v[i] + t * ((v.v[i + 1] ?? v.v[i]) - v.v[i]), dv = synker ? v0 - vol : vol - v0;
    // Siste avlesning ved samme volum gjelder: da har pH stabilisert seg
    if (x.length && dv - x[x.length - 1] < 5e-4) { y[y.length - 1] = s.v[k]; continue; }
    x.push(Math.max(0, dv)); y.push(s.v[k]);
  }
  return { x, y };
}

/** Semikolon og desimalkomma, slik norsk Excel vil ha det. */
export function csv(j: Journal, navn: (id: ObjId, s: Serie) => string): string {
  const s = Object.entries(j.serier), t = [...new Set(s.flatMap(([, q]) => q.t))].sort((a, b) => a - b), n = (v: number) => String(+v.toPrecision(6)).replace('.', ',');
  const kart = s.map(([, q]) => new Map(q.t.map((x, i) => [x, q.v[i]])));
  return [['Tid (s)', ...s.map(([id, q]) => `${navn(id, q)}${q.enhet ? ` (${q.enhet})` : ''}`)].join(';'), ...t.map((x) => [n(x), ...kart.map((m) => (m.has(x) ? n(m.get(x)!) : ''))].join(';'))].join('\n');
}
