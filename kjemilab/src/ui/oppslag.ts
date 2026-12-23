/** Oppslag: periodesystem, løselighet, spenningsrekka, indikatorer, syrekonstanter, regnehjelp og balansering. */
import type { GrunnstoffKategori } from '../chem/elements.ts';
import { bytt, erBeroring, esc, h, piltaster, settHtml } from './dom.ts';
import { GRUNNSTOFFER, KATEGORI_NAVN, SUBLIMERER, type GrunnstoffInfo } from './grunnstoffer.ts';
import { ikonEl } from './ikoner.ts';
import { type Kontekst, type Panel } from './kontekst.ts';
import { kopier } from './kopier.ts';
import { ANIONER, INDIKATORER, KATIONER, LOSELIGHET, saltformel, SPENNING, SYRER, type Halv, type Indikator, type Ion } from './oppslagsdata.ts';
import { balanser, beregnPH, type Losningstype } from './regning.ts';
import { fast, formelHtml, formelTekst, lesTall, normaliser, pentHtml, sig, sigEnhet, tall, volum } from './tekst.ts';

const FANER = [['periode', 'Periodesystem'], ['losing', 'Løselighet'], ['spenning', 'Spenningsrekka'], ['indikator', 'Indikatorer'], ['syre', 'Syrer og baser'], ['regn', 'Regnehjelp'], ['ligning', 'Balansering']] as const;
type Fane = (typeof FANER)[number][0];

export class Oppslag implements Panel {
  readonly id = 'oppslag'; readonly tittel = 'Oppslag'; readonly ikon = 'oppslag'; readonly tast = 'O'; readonly bredde = 736;
  readonly el: HTMLElement;
  private k: Kontekst;
  private faner: HTMLElement;
  private sider = new Map<Fane, HTMLElement>();
  private plass = h('div.oppslag-side');

  constructor(k: Kontekst) {
    this.k = k;
    this.faner = h('div.faner', { role: 'tablist', 'aria-label': 'Oppslag' }, FANER.map(([id, n]) => h('button', { type: 'button', role: 'tab', 'data-f': id, 'aria-selected': 'false', onclick: () => this.velg(id) }, n)));
    piltaster(this.faner, 'button');
    this.el = h('div.oppslag', null, this.faner, this.plass);
  }
  vis(data?: unknown): void { if (typeof data === 'string') this.velg(data as Fane); else if (!this.plass.firstChild) this.velg('periode'); }
  private velg(id: Fane): void {
    for (const b of this.faner.children) b.setAttribute('aria-selected', String((b as HTMLElement).dataset.f === id));
    let s = this.sider.get(id);
    if (!s) this.sider.set(id, (s = { periode: () => this.periode(), losing: () => this.loselighet(), spenning: () => this.spenning(), indikator: () => this.indikatorer(), syre: () => this.syrer(), regn: () => this.regnehjelp(), ligning: () => this.ligninger() }[id]()));
    this.plass.replaceChildren(s);
    this.faner.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // ---------------------------------------------------------------- periodesystem

  private periode(): HTMLElement {
    const kort = h('div.grunnstoff', { 'aria-live': 'polite' }), rute = h('div.periodesystem', { role: 'group', 'aria-label': 'Periodesystemet' });
    let valgt: HTMLElement | null = null;
    const vis = (g: GrunnstoffInfo, b: HTMLElement) => {
      valgt?.removeAttribute('aria-current'); valgt = b; b.setAttribute('aria-current', 'true');
      const r: [string, string][] = [['Atommasse', `${g.ustabil ? `(${g.masse})` : tall(g.masse, 6)} u`], ['Gruppe', g.gruppe ? String(g.gruppe) : 'f-blokk'], ['Periode', String(g.periode)]];
      r.push(['Elektroner', g.konf.replace(/([spdf])(\d+)/g, '$1<sup>$2</sup>')]);
      if (g.oks) r.push(['Oksidasjonstall', g.oks]);
      if (g.elektronegativitet) r.push(['Elektronegativitet', fast(g.elektronegativitet, 2)]);
      if (g.smp != null) r.push(['Smeltepunkt', `${tall(g.smp, 5)} °C`]);
      if (g.kp != null) r.push([SUBLIMERER.has(g.symbol) ? 'Sublimerer' : 'Kokepunkt', `${tall(g.kp, 5)} °C`]);
      if (g.tetthet != null) r.push(['Tetthet', `${tall(g.tetthet, 4)} ${g.fase === 'g' ? 'g/L' : 'g/cm³'}`]);
      kort.style.setProperty('--k', `var(--kat-${g.kategori})`);
      kort.innerHTML = `<div class="grunnstoff-rute"><span class="tab">${g.nr}</span><b>${g.symbol}</b></div><div class="grunnstoff-navn"><h3>${g.navn[0].toUpperCase() + g.navn.slice(1)}</h3><p class="dempet">${KATEGORI_NAVN[g.kategori]}, ${g.nr > 103 ? 'ukjent fase' : { s: 'fast stoff', l: 'væske', g: 'gass' }[g.fase]} ved 25 °C</p></div><dl class="tab">${r.map(([a, b2]) => `<div><dt>${a}</dt><dd>${b2}</dd></div>`).join('')}</dl>`;
      const i = this.k.t.kjemi.stoffer().find((s) => s.paaHylla && (s.formula === g.symbol || s.formula === g.symbol + '2' || (g.symbol === 'S' && s.formula === 'S8')));
      if (i) kort.querySelector('.grunnstoff-navn')!.append(h('button.lenke', { type: 'button', onclick: () => this.k.apne('kjemikalier', i.id) }, 'Finn i kjemikalieskapet'));
    };
    let forste: [GrunnstoffInfo, HTMLElement] | null = null;
    for (const g of GRUNNSTOFFER) {
      const f = g.kategori === 'lantanoid' || g.kategori === 'aktinoid', kol = f ? g.nr - (g.kategori === 'lantanoid' ? 57 : 89) + 3 : g.gruppe!, rad = f ? (g.kategori === 'lantanoid' ? 9 : 10) : g.periode;
      const b = h('button', { type: 'button', tabIndex: g.nr === 1 ? 0 : -1, 'aria-label': `${g.nr} ${g.navn}`, style: { 'grid-column': String(kol), 'grid-row': String(rad), '--k': `var(--kat-${g.kategori})` }, onclick: () => vis(g, b), onfocus: () => vis(g, b) });
      b.innerHTML = `<small class="tab">${g.nr}</small><b>${g.symbol}</b><span class="tab">${g.ustabil ? `(${g.masse})` : g.masse < 10 ? tall(g.masse, 4) : fast(g.masse + 1e-9, g.masse < 100 ? 2 : 1)}</span>`;
      b.dataset.kol = String(kol); b.dataset.rad = String(rad);
      rute.append(b); if (g.nr === 26) forste = [g, b];
    }
    rute.append(h('span.f-merke', { style: { 'grid-column': '3', 'grid-row': '6' } }, '57–71'), h('span.f-merke', { style: { 'grid-column': '3', 'grid-row': '7' } }, '89–103'));
    rute.addEventListener('keydown', (e) => {
      const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; const a = document.activeElement as HTMLElement;
      if (!d || !a.dataset.kol) return;
      e.preventDefault();
      for (let i = 1; i < 18; i++) { const b = rute.querySelector<HTMLElement>(`[data-kol="${+a.dataset.kol + d[0] * i}"][data-rad="${+a.dataset.rad! + d[1] * i}"]`); if (b) { a.tabIndex = -1; b.tabIndex = 0; b.focus(); return; } }
    });
    const kat = h('ul.kategorier', { html: (Object.keys(KATEGORI_NAVN) as GrunnstoffKategori[]).map((c) => `<li style="--k:var(--kat-${c})">${KATEGORI_NAVN[c]}</li>`).join('') });
    if (forste) vis(...forste);
    return h('div', null, kort, h('div.rull-x', null, rute), kat);
  }

  // ---------------------------------------------------------------- løselighet

  private loselighet(): HTMLElement {
    const ut = h('div.svar', { 'aria-live': 'polite' }, h('p.dempet', null, 'Velg en rute for å se hva som skjer når de to ionene møtes.')), t = h('table.losing');
    const NAVN = { L: 'Lettløselig', T: 'Tungtløselig', U: 'Uløselig', R: 'Reagerer' } as const;
    const ion = (i: Ion) => formelHtml(i.f + (i.q > 0 ? '+' : '-') + (Math.abs(i.q) > 1 ? Math.abs(i.q) : ''));
    t.innerHTML = `<caption class="kun-leser">Løselighet i vann</caption><thead><tr><td></td>${ANIONER.map((a) => `<th scope="col" title="${a.navn}">${ion(a)}</th>`).join('')}</tr></thead><tbody>${KATIONER.map((c) => `<tr><th scope="row" title="${c.navn}">${ion(c)}</th>${ANIONER.map((a) => {
      const r = LOSELIGHET[`${c.id}|${a.id}`], k = r?.k ?? 'L';
      return `<td><button type="button" class="los-${k}" data-c="${c.id}" data-a="${a.id}" tabindex="-1" aria-label="${c.navn}${a.navn}: ${NAVN[k].toLowerCase()}"${r?.farge && k !== 'L' ? ` style="--f:${r.farge}${r.fargenavn === 'svart' || r.fargenavn === 'brunt' || r.fargenavn === 'rustbrunt' ? ';--ft:#fff' : ''}"` : ''}>${k}</button></td>`;
    }).join('')}</tr>`).join('')}</tbody>`;
    const knapper = [...t.querySelectorAll<HTMLButtonElement>('button')];
    knapper[0].tabIndex = 0;
    piltaster(t, 'button', () => ANIONER.length);
    t.addEventListener('focusin', (e) => { for (const b of knapper) b.tabIndex = b === e.target ? 0 : -1; });
    t.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      for (const x of knapper) x.toggleAttribute('aria-current', x === b);
      const c = KATIONER.find((x) => x.id === b.dataset.c)!, a = ANIONER.find((x) => x.id === b.dataset.a)!, r = LOSELIGHET[`${c.id}|${a.id}`] ?? { k: 'L' as const }, s = saltformel(c, a), n = (i: number) => (i === 1 ? '' : String(i));
      const lig = r.k === 'T' || r.k === 'U' ? `${n(s.nk)}${formelTekst(c.f + '+' + (c.q > 1 ? c.q : ''))}(aq) + ${n(s.na)}${formelTekst(a.f + '-' + (a.q < -1 ? -a.q : ''))}(aq) → ${formelTekst(c.id === 'Ag' && a.id === 'OH' ? 'AgOH' : s.formel)}(s)` : '';
      ut.innerHTML = `<h3>${c.navn[0].toUpperCase() + c.navn.slice(1)}${a.navn}, ${formelHtml(s.formel)}</h3><p>${r.farge && r.k !== 'L' ? `<span class="fargeprove" style="background:${r.farge}"></span>` : ''}${NAVN[r.k]}${r.g ? `, ${tall(r.g, 2)} g per 100 mL` : ''}${r.fargenavn ? `. Bunnfallet er ${r.fargenavn}` : ''}.${r.merk ? ` ${pentHtml(r.merk)}` : ''}</p>${lig ? `<p class="ligning">${pentHtml(lig)}</p>` : ''}`;
      const k1 = this.k.t.kjemi.stoff(c.kilde), k2 = this.k.t.kjemi.stoff(a.kilde);
      if (k1 && k2 && k1 !== k2 && c.q !== 1 || (k1 && k2 && c.id === 'Ag')) ut.append(h('button.knapp', { type: 'button', onclick: () => {
        const id = this.k.nyId('reagensror');
        if (this.k.utfor({ a: 'ta-fram', type: 'reagensror', id, etikett: formelTekst(s.formel) }) && this.k.utfor({ a: 'tilsett', til: id, hva: { sub: k1.id, mL: 3, M: 0.1 } }) && this.k.utfor({ a: 'tilsett', til: id, hva: { sub: k2.id, mL: 3, M: 0.1 } })) { this.k.velg(id); this.k.send('kameraMot', id); }
      } }, 'Prøv i et reagensrør'));
    });
    return h('div', null, h('p.intro', null, 'Løselighet i vann ved 20 °C. Fargen i ruta er fargen på bunnfallet.'), h('div.rull-x', null, t),
      h('ul.tegnforklaring', { html: '<li><b>L</b> lettløselig, over 1 g per 100 mL</li><li><b>T</b> tungtløselig, 0,01–1 g</li><li><b>U</b> uløselig, under 0,01 g</li><li><b>R</b> reagerer i stedet</li>' }), ut);
  }

  // ---------------------------------------------------------------- spenningsrekka

  private spenning(): HTMLElement {
    const ut = h('div.svar.fast-svar', { 'aria-live': 'polite' }), valgt: Halv[] = [], tb = h('tbody'), side = (l: [number, string][]) => l.map(([n, s]) => (n > 1 ? n : '') + s).join(' + ');
    const bare = h('input', { type: 'checkbox', role: 'switch', onchange: () => tegn() });
    const vis = () => {
      if (valgt.length < 2) { ut.innerHTML = `<p class="dempet">${valgt.length ? 'Velg en halvreaksjon til.' : 'Velg to halvreaksjoner, så regnes cellespenningen og totalreaksjonen ut.'}</p>`; return; }
      const [a, b] = [...valgt].sort((x, y) => y.E - x.E), l = (a.n * b.n) / gcd(a.n, b.n), fa = l / a.n, fb = l / b.n, tot = new Map<string, number>();
      for (const [n, s] of a.ox) tot.set(s, (tot.get(s) ?? 0) - n * fa); for (const [n, s] of a.red) tot.set(s, (tot.get(s) ?? 0) + n * fa);
      for (const [n, s] of b.red) tot.set(s, (tot.get(s) ?? 0) - n * fb); for (const [n, s] of b.ox) tot.set(s, (tot.get(s) ?? 0) + n * fb);
      const g = [...tot.values()].filter(Boolean).reduce((x, y) => gcd(x, Math.abs(y)), 0) || 1, inn = [...tot].filter(([, n]) => n < 0).map(([s, n]): [number, string] => [-n / g, s]), uto = [...tot].filter(([, n]) => n > 0).map(([s, n]): [number, string] => [n / g, s]);
      ut.innerHTML = `<h3 class="tab"><i>E</i>°<sub>celle</sub> = ${fortegn(a.E)} V − (${fortegn(b.E)} V) = ${fast(a.E - b.E, 2)} V</h3><p class="ligning">${pentHtml(`${side(inn)} → ${side(uto)}`)}</p><p>Pluss­pol (katode, reduksjon): ${pentHtml(side(a.ox))}. Minus­pol (anode, oksidasjon): ${pentHtml(side(b.red))}.</p>`;
    };
    const tegn = () => {
      bytt(tb, SPENNING.filter((x) => !bare.checked || x.metall).map((x) => {
        const b = h('button', { type: 'button', 'aria-pressed': String(valgt.includes(x)), onclick: () => { const i = valgt.indexOf(x); if (i >= 0) valgt.splice(i, 1); else { valgt.push(x); if (valgt.length > 2) valgt.shift(); } tegn(); vis(); } });
        b.innerHTML = pentHtml(`${side(x.ox)} + ${x.n > 1 ? x.n : ''}e⁻ → ${side(x.red)}`);
        return h('tr', { class: valgt.includes(x) ? 'valgt' : '' }, h('td', null, b), h('td.tab', null, fortegn(x.E)));
      }));
    };
    tegn(); vis();
    return h('div', null, h('p.intro', null, 'Standard reduksjonspotensial ved 25 °C, 1 mol/L og 1 atm. Øverst står de sterkeste oksidasjonsmidlene til venstre for pila, nederst de sterkeste reduksjonsmidlene til høyre.'),
      h('label.bryter', null, 'Bare metaller og hydrogen', bare), ut, h('table.spenning', null, h('thead', null, h('tr', null, h('th', null, 'Halvreaksjon'), h('th', { html: '<i>E</i>° (V)' }))), tb));
  }

  // ---------------------------------------------------------------- indikatorer

  private indikatorer(): HTMLElement {
    const ul = h('ul.indikatorer'), ut = h('output.tab'), sk = h('input', { type: 'range', min: '0', max: '14', step: '0.1', value: '7', 'aria-label': 'pH', oninput: () => vis() });
    const rader = INDIKATORER.map((i) => { const prove = h('span.fargeprove.stor'), ord = h('span.dempet'), strek = h('i.ph-strek'); const li = h('li', null, prove, h('div', null, h('b', null, i.navn), ord), h('div.ph-bane', { style: { background: gradient(i) } }, strek)); ul.append(li); return { i, prove, ord, strek }; });
    const vis = () => {
      const p = +sk.value; ut.textContent = fast(p, 1); sk.style.setProperty('--p', `${(p / 14) * 100}%`);
      for (const r of rader) { r.prove.style.background = fargeVed(r.i, p); r.strek.style.left = `${(p / 14) * 100}%`; const o = ordVed(r.i, p); if (r.ord.textContent !== o) r.ord.textContent = o; }
    };
    vis();
    return h('div', null, h('label.skyver.ph-skyver', null, h('span', null, 'pH'), ut, sk), ul, h('div.ph-skala.tab', { 'aria-hidden': 'true' }, [0, 2, 4, 6, 8, 10, 12, 14].map((n) => h('span', null, n))),
      h('p.dempet', null, 'Feltet der fargen glir over, er omslagsområdet. Velg en indikator der omslaget ligger på det bratteste stykket av titrerkurven.'));
  }

  // ---------------------------------------------------------------- syrer

  private syrer(): HTMLElement {
    const tb = h('tbody'), sok = h('input.inn', { type: 'search', placeholder: 'Søk etter syre eller base', 'aria-label': 'Søk etter syre eller base', oninput: () => tegn() });
    const tegn = () => {
      const q = normaliser(sok.value.trim());
      tb.innerHTML = SYRER.filter((s) => !q || normaliser(`${s.navn} ${s.syre} ${s.base}`).includes(q)).map((s) => { const e = s.pKa == null ? 0 : Math.floor(-s.pKa + 1e-9), m = s.pKa == null ? 0 : 10 ** (-s.pKa - e), sb = s.pKa == null ? null : 14 - s.pKa;
        return `<tr><td>${esc(s.navn)}</td><td>${formelHtml(s.syre)}</td><td>${formelHtml(s.base)}</td><td class="tab v">${s.pKa == null ? '<span class="dempet">sterk</span>' : fast(s.pKa, 2)}</td><td class="tab v">${s.pKa == null ? '' : s.pKa === 0 ? '1' : `${fast(m, 1)} · 10<sup>${String(e).replace('-', '−')}</sup>`}</td><td class="tab v">${sb == null ? '<span class="dempet">svært svak</span>' : fast(sb, 2)}</td></tr>`; }).join('') || '<tr><td colspan="6" class="dempet">Ingen treff.</td></tr>';
    };
    tegn();
    return h('div', null, h('p.intro', null, 'Sterkest syre øverst. En syre protolyserer med alle baser som står under den i tabellen.'), h('div.sokefelt', null, ikonEl('lupe', 18), sok),
      h('div.rull-x', null, h('table.syrer', null, h('thead', { html: '<tr><th>Navn</th><th>Syre</th><th>Korresponderende base</th><th class="v">p<i>K</i><sub>a</sub></th><th class="v"><i>K</i><sub>a</sub></th><th class="v">p<i>K</i><sub>b</sub></th></tr>' }), tb)));
  }

  // ---------------------------------------------------------------- regnehjelp

  private regnehjelp(): HTMLElement {
    const M = (f: string) => { const m = this.k.t.kjemi.molarMasse(f.trim()); if (m) return m; const t = f.trim() ? this.k.t.kjemi.sok(f, { maks: 1 })[0] : undefined; return t?.stoff.formula ? this.k.t.kjemi.molarMasse(t.stoff.formula) : null; };
    const felt = (navn: string, enhet: string, start = '', html = false) => { const i = h('input.inn', { type: 'text', inputMode: html ? 'text' : 'decimal', value: start, autocomplete: 'off', spellcheck: false }); return { i, el: h('label.felt', null, h('span', { html: navn }), enhet ? h('span.med-enhet', null, i, h('span', { html: enhet })) : i), v: () => lesTall(i.value) }; };
    const boks = (tittel: string, formel: string, f: { i: HTMLInputElement; el: HTMLElement }[], regn: () => string) => {
      const ut = h('div.regnesvar', { 'aria-live': 'polite' }), oppd = () => { settHtml(ut, regn()); };
      for (const x of f) x.i.addEventListener('input', oppd);
      oppd();
      return Object.assign(h('section.regn', null, h('h3', null, tittel), h('p.regn-formel', { html: formel }), h('div.regn-felt', null, f.map((x) => x.el)), ut), { oppd });
    };
    // n = m / M
    const st = felt('Formel eller navn', '', 'CuSO4·5H2O', true), m1 = felt('Masse <i>m</i>', 'g', '2,5'), n1 = felt('Stoffmengde <i>n</i>', 'mol');
    const a = boks('Stoffmengde og masse', '<i>n</i> = <i>m</i> / <i>M</i>', [st, m1, n1], () => {
      const mm = M(st.i.value); if (!mm) return '<p class="dempet">Skriv en formel, for eksempel NaCl.</p>';
      const mv = m1.v(), nv = n1.v(), L = `<p><i>M</i> = ${fast(mm, 2)} g/mol</p>`;
      if (mv != null && !n1.i.value.trim()) return `${L}<p><i>n</i> = ${tall(mv)} g / ${fast(mm, 2)} g/mol = <b>${sigEnhet(mv / mm, 'mol')}</b></p>`;
      if (nv != null && !m1.i.value.trim()) return `${L}<p><i>m</i> = ${tall(nv)} mol · ${fast(mm, 2)} g/mol = <b>${sigEnhet(nv * mm, 'g')}</b></p>`;
      return `${L}<p class="dempet">Fyll ut masse eller stoffmengde, og la det andre feltet stå tomt.</p>`;
    });
    // c = n / V
    const st2 = felt('Formel eller navn', '', 'NaOH', true), c2 = felt('Konsentrasjon <i>c</i>', 'mol/L', '0,10'), v2 = felt('Volum <i>V</i>', 'mL', '250');
    const b = boks('Lage en løsning', '<i>c</i> = <i>n</i> / <i>V</i>', [st2, c2, v2], () => {
      const mm = M(st2.i.value), c = c2.v(), V = v2.v(); if (!mm || c == null || V == null) return '<p class="dempet">Fyll ut alle feltene.</p>';
      const n = (c * V) / 1000;
      return `<p><i>n</i> = ${tall(c)} mol/L · ${tall(V / 1000)} L = <b>${sigEnhet(n, 'mol')}</b></p><p><i>m</i> = <b>${sigEnhet(n * mm, 'g')}</b> ${esc(st2.i.value)}. Løs i litt vann og fyll opp til ${volum(V)} i målekolbe.</p>`;
    });
    // fortynning
    const f = [felt('<i>c</i><sub>1</sub>', 'mol/L', '2,0'), felt('<i>V</i><sub>1</sub>', 'mL'), felt('<i>c</i><sub>2</sub>', 'mol/L', '0,10'), felt('<i>V</i><sub>2</sub>', 'mL', '100')];
    const c = boks('Fortynning', '<i>c</i><sub>1</sub> · <i>V</i><sub>1</sub> = <i>c</i><sub>2</sub> · <i>V</i><sub>2</sub>', f, () => {
      const v = f.map((x) => (x.i.value.trim() ? x.v() : null)), tom = v.filter((x) => x == null).length; if (tom !== 1) return '<p class="dempet">La ett felt stå tomt, så regnes det ut.</p>';
      const [c1, V1, c3, V3] = v, i = v.indexOf(null), svar = i === 0 ? (c3! * V3!) / V1! : i === 1 ? (c3! * V3!) / c1! : i === 2 ? (c1! * V1!) / V3! : (c1! * V1!) / c3!, V1x = V1 ?? svar, V2x = V3 ?? svar;
      return `<p>${['<i>c</i><sub>1</sub>', '<i>V</i><sub>1</sub>', '<i>c</i><sub>2</sub>', '<i>V</i><sub>2</sub>'][i]} = <b>${sig(svar)} ${i % 2 ? 'mL' : 'mol/L'}</b></p>${V2x >= V1x ? `<p>Ta ut ${volum(V1x)} og fyll opp til ${volum(V2x)}, det vil si omtrent ${volum(V2x - V1x)} vann.</p>` : '<p class="obs">Sluttvolumet er mindre enn startvolumet. Løsningen må da dampes inn, ikke fortynnes.</p>'}`;
    });
    // pH
    const type = h('select.inn', { onchange: () => { synk(); d.oppd(); } }, (['sterk syre', 'sterk base', 'svak syre', 'svak base', 'buffer'] as Losningstype[]).map((t) => h('option', { value: t }, t[0].toUpperCase() + t.slice(1))));
    const cs = felt('Konsentrasjon', 'mol/L', '0,10'), pk = felt('p<i>K</i><sub>a</sub> (syra)', '', '4,76'), cb = felt('Konsentrasjon av basen', 'mol/L', '0,10');
    const d = boks('pH i en løsning', 'pH = −log [H<sub>3</sub>O<sup>+</sup>]', [{ i: h('input'), el: h('label.felt', null, h('span', null, 'Type'), type) }, cs, pk, cb], () => {
      const t = type.value as Losningstype, cv = cs.v(), p = pk.v(), bv = cb.v(); if (cv == null || cv <= 0 || (!/sterk/.test(t) && p == null) || (t === 'buffer' && !(bv! > 0))) return '<p class="dempet">Fyll ut feltene.</p>';
      const ph = beregnPH(t, cv, p ?? 0, bv ?? undefined), hp = 10 ** -ph;
      return `<p>pH = <b>${fast(ph, 2)}</b></p><p>[H<sub>3</sub>O<sup>+</sup>] = ${pentHtml(tall(hp, 2))} mol/L, [OH<sup>−</sup>] = ${pentHtml(tall(1e-14 / hp, 2))} mol/L</p>${/svak/.test(t) ? `<p>${fast(t === 'svak syre' ? (100 * (hp - 1e-14 / hp)) / cv : (100 * (1e-14 / hp - hp)) / cv, 2)} % av molekylene har protolysert.</p>` : ''}`;
    });
    const synk = () => { pk.el.hidden = /sterk/.test(type.value); cb.el.hidden = type.value !== 'buffer'; };
    synk();
    // gass
    const g = [felt('Trykk <i>p</i>', 'bar', '1,013'), felt('Volum <i>V</i>', 'L', '1,0'), felt('Stoffmengde <i>n</i>', 'mol'), felt('Temperatur', '°C', '20')];
    const e = boks('Den ideelle gassloven', '<i>pV</i> = <i>nRT</i>', g, () => {
      const v = g.map((x) => (x.i.value.trim() ? x.v() : null)), i = v.indexOf(null); if (v.filter((x) => x == null).length !== 1) return '<p class="dempet">La ett felt stå tomt, så regnes det ut.</p>';
      const R = 0.0831446, [p, V, n, T] = v, K = (T ?? 0) + 273.15, s = i === 0 ? (n! * R * K) / V! : i === 1 ? (n! * R * K) / p! : i === 2 ? (p! * V!) / (R * K) : (p! * V!) / (n! * R) - 273.15;
      return `<p>${['<i>p</i>', '<i>V</i>', '<i>n</i>', '<i>T</i>'][i]} = <b>${sig(s)} ${['bar', 'L', 'mol', '°C'][i]}</b></p>`;
    });
    return h('div.regnehjelp', null, a, b, c, d, e);
  }

  // ---------------------------------------------------------------- balansering

  private ligninger(): HTMLElement {
    const ut = h('div.svar.balansert', { 'aria-live': 'polite' });
    const regn = () => {
      const s = inn.value.trim(); if (!s) { ut.innerHTML = '<p class="dempet">Skriv en ubalansert ligning over.</p>'; return; }
      const r = balanser(s); if ('feil' in r) { ut.innerHTML = `<p class="obs">${pentHtml(r.feil)}</p>`; return; }
      const side = (l: [bigint, string][]) => l.map(([n, f]) => `${n === 1n ? '' : `<b>${n}</b>`}${f === 'e⁻' ? 'e<sup>−</sup>' : formelHtml(f)}`).join(' + ');
      ut.innerHTML = `<p class="ligning stor">${side(r.venstre)}${pentHtml(' → ')}${side(r.hoyre)}</p><p class="dempet tab">På hver side: ${r.sjekk.map((x) => `${tall(x.n)} ${x.symbol}`).join(', ')}</p>`;
      ut.append(h('button.knapp.liten', { type: 'button', onclick: (e: Event) => { const b = e.currentTarget as HTMLElement; void kopier(b, [r.venstre, r.hoyre].map((l) => l.map(([n, f]) => (n === 1n ? '' : n) + (f === 'e⁻' ? f : formelTekst(f))).join(' + ')).join(' → '), b); } }, 'Kopier'));
    };
    const inn = h('input.inn.ligningsfelt', { type: 'text', value: 'KMnO4 + HCl -> KCl + MnCl2 + H2O + Cl2', 'aria-label': 'Ubalansert ligning', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, oninput: regn });
    regn();
    const eks = ['C3H8 + O2 -> CO2 + H2O', 'Al + CuSO4 -> Al2(SO4)3 + Cu', 'MnO4- + Fe+2 + H+ -> Mn+2 + Fe+3 + H2O', 'Cr2O7-2 + H+ + e- -> Cr+3 + H2O'];
    return h('div', null, h('label.felt', null, h('span', null, 'Ligning'), inn), h('div.brikker', null, eks.map((x) => { const b = h('button.brikke', { type: 'button', onclick: () => { inn.value = x; regn(); if (!erBeroring()) inn.focus(); } }); b.innerHTML = '<span>' + pentHtml(x.split(' ').map((d) => (/^[A-Z]/.test(d) ? formelTekst(d) : d === 'e-' ? 'e⁻' : d)).join(' ')) + '</span>'; return b; })), ut,
      h('p.dempet', { html: 'Ladninger skrives <b>Fe+3</b> eller <b>Fe3+</b>, elektroner <b>e-</b>, krystallvann <b>CuSO4*5H2O</b>. Pila kan være -&gt; eller =.' }));
  }
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const fortegn = (E: number) => (E > 0 ? '+' : '') + fast(E, 2);
/** Fargestoffer i løsning trekker fra lys hver for seg, så blandingen er det geometriske snittet: gult og blått gir grønt. */
const blandet = (a: string, b: string, t: number) => { const h = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), A = h(a), B = h(b); return `rgb(${A.map((v, i) => Math.round((v + 1) ** (1 - t) * (B[i] + 1) ** t - 1)).join(' ')})`; };
export function fargeVed(i: Indikator, pH: number): string {
  let f = i.farger[0];
  for (let k = 0; k < i.omslag.length; k++) { const [a, b] = i.omslag[k]; if (pH < a) return f; if (pH < b) return blandet(i.farger[k], i.farger[k + 1], (pH - a) / (b - a)); f = i.farger[k + 1]; }
  return f;
}
const OVERGANG: Record<string, string> = { 'gul-blå': 'grønn', 'rød-gul': 'oransje', 'gul-rød': 'oransje', 'gul-blåfiolett': 'grågrønn', 'fargeløs-rosa': 'svakt rosa', 'fargeløs-blå': 'svakt blå', 'rød-blå': 'fiolett' };
function ordVed(i: Indikator, pH: number): string {
  for (let k = 0; k < i.omslag.length; k++) { const [a, b] = i.omslag[k]; if (pH < a) return i.ord[k]; if (pH < b) return OVERGANG[`${i.ord[k]}-${i.ord[k + 1]}`] ?? `mellom ${i.ord[k]} og ${i.ord[k + 1]}`; }
  return i.ord[i.ord.length - 1];
}
const gradient = (i: Indikator) => `linear-gradient(90deg, ${i.omslag.flatMap(([a, b]) => [0, 0.2, 0.4, 0.6, 0.8, 0.999].map((t) => `${fargeVed(i, a + (b - a) * t)} ${((a + (b - a) * t) / 14) * 100}%`)).join(', ')})`;
