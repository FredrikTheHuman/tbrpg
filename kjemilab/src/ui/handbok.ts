/** Håndboka: oversikt over forsøkene og forsøkssider satt som i et trykt hefte. */
import { hensiktstekst } from '../handbook/runner.ts';
import type { Forsok, Niva } from '../handbook/types.ts';
import { bytt, erBeroring, esc, h, lager } from './dom.ts';
import { ikon, ikonEl, type Ikon } from './ikoner.ts';
import type { Kontekst, Panel } from './kontekst.ts';
import { normaliser, pentHtml } from './tekst.ts';

export const NIVA_NAVN: Record<Niva, string> = { naturfag: 'Naturfag', kjemi1: 'Kjemi 1', kjemi2: 'Kjemi 2', utforsk: 'Utforsk' };
const NIVAER = Object.keys(NIVA_NAVN) as Niva[];
/** Det vi ser: et øye og dempet skrift. Det vi slutter av det: ei pære på farget bunn. */
const samlet = (t: string) => pentHtml(t.replace(/(\d) (?=(?:m?[VAgLs]|m?mol|[cm]?m|°C|C|%|Ω)(?![\wæøå]))/g, '$1\u00a0')); // tall og enhet på samme linje
const settHer = (t: string, ord = '') => `<p class="observer">${ikon('oye', 17)}<span>${ord && `<b>${ord}</b> `}${samlet(t)}</span></p>`;
const betyr = (t: string) => `<p class="slutning">${ikon('paere', 18)}<span><b>Det betyr:</b> ${samlet(t)}</span></p>`;

export class Handbok implements Panel {
  readonly id = 'handbok'; readonly tittel = 'Håndbok'; readonly ikon = 'handbok'; readonly tast = 'B'; readonly bredde = 456;
  readonly el: HTMLElement;
  private k: Kontekst;
  private sok: HTMLInputElement;
  private niva: Niva | null = lager.hent<Niva | null>('niva', null);
  private liste = h('div.forsoksliste');
  private oversikt: HTMLElement;
  private side = h('article.hefte', { hidden: true });
  private f: Forsok | null = null;
  private rull = 0;
  private steg: HTMLElement[] = [];
  private sistSteg = -2;

  constructor(k: Kontekst) {
    this.k = k;
    this.sok = h('input.inn', { type: 'search', placeholder: 'Titrering, kobber, ester …', 'aria-label': 'Søk i forsøkene', autocomplete: 'off', oninput: () => this.tegn() });
    const seg = h('div.segment', { role: 'group', 'aria-label': 'Nivå' }, [null, ...NIVAER].map((n) => h('button', { type: 'button', 'aria-pressed': String(n === this.niva), onclick: (e: Event) => {
      this.niva = n; lager.sett('niva', n);
      for (const b of (e.currentTarget as HTMLElement).parentElement!.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      this.tegn();
    } }, n ? NIVA_NAVN[n] : 'Alle')));
    this.oversikt = h('div', null, h('div.fast-topp', null, h('div.sokefelt', null, ikonEl('lupe', 18), this.sok), seg), this.liste);
    this.el = h('div.handbok', null, this.oversikt, this.side);
    this.tegn();
  }

  vis(data?: unknown): void {
    if (typeof data === 'string') { const f = this.k.t.forsok().find((x) => x.id === data); if (f) this.apne(f); return; }
    if (data && typeof data === 'object' && 'resultat' in data) { const f = this.k.t.forsok().find((x) => x.id === (data as { resultat: string }).resultat); if (f) { this.apne(f); const d = this.side.querySelector<HTMLDetailsElement>('.resultat'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } } return; }
    if (data && typeof data === 'object' && 'sporsmal' in data) { const f = this.k.t.forsok().find((x) => x.id === (data as { sporsmal: string }).sporsmal); if (f) { this.apne(f); this.side.querySelector('.sporsmal')?.previousElementSibling?.scrollIntoView({ block: 'start' }); } return; }
    if (this.side.hidden) { this.tegn(); if (!erBeroring()) this.sok.focus({ preventScroll: true }); }
  }

  // ---------------------------------------------------------------- oversikt

  private tegn(): void {
    const q = normaliser(this.sok.value.trim()), alle = this.k.t.forsok(), gjort = new Set(lager.hent<string[]>('gjort', []));
    const treff = alle.filter((f) => (!this.niva || f.niva === this.niva) && (!q || normaliser([f.tittel, f.ingress, f.tema, f.hensikt, ...f.kjemikalier.map((x) => x.navn), ...f.utstyr.map((x) => x.navn), ...(f.dessuten ?? [])].join(' ')).includes(q)));
    const tema = new Map<string, Forsok[]>();
    for (const f of treff) tema.set(f.tema, [...(tema.get(f.tema) ?? []), f]);
    bytt(this.liste, treff.length ? [...tema].map(([t, fs]) => h('section', null, h('h3.gruppe', null, t), h('ul', null, fs.map((f) => {
      const b = h('button.forsoksrad', { type: 'button', onclick: () => this.apne(f) });
      b.innerHTML = `<span class="forsoksrad-tittel">${esc(f.tittel)}${gjort.has(f.id) ? `<span class="gjort" title="Gjennomført">${ikon('hake', 16)}</span>` : ''}</span><span class="forsoksrad-ingress">${pentHtml(f.ingress)}</span><span class="forsoksrad-meta tab">${this.niva ? '' : `${NIVA_NAVN[f.niva]}, `}${f.minutter} min${prikker(f.vanskelighet)}</span>`;
      return h('li', null, b);
    })))) : h('p.tomt', null, alle.length ? (q ? `Ingen forsøk om «${this.sok.value.trim()}»${this.niva ? ` på nivået ${NIVA_NAVN[this.niva]}` : ''}.` : 'Ingen forsøk på dette nivået ennå.') : 'Forsøkene er ikke klare ennå.'));
  }

  // ---------------------------------------------------------------- forsøksside

  apne(f: Forsok): void {
    const inn = this.el.closest('.panel-innhold');
    if (this.side.hidden) this.rull = inn?.scrollTop ?? 0;
    this.f = f; this.oversikt.hidden = true; this.side.hidden = false; this.sistSteg = -2;
    const r = this.k.t.runner, handling = (i: Ikon, navn: string, under: string, fn: () => void, primar = false) => {
      const b = h('button', { type: 'button', class: primar ? 'primar' : '', onclick: fn, disabled: !r }); b.innerHTML = `${ikon(i, 22)}<b>${navn}</b><span>${under}</span>`; return b;
    };
    const liste = (l: string[]) => h('ul.sjekkliste', { html: l.map((t) => `<li><label><input type="checkbox"><span>${t}</span></label></li>`).join('') });
    const avs = (l: string[]) => l.map((t) => h('p', { html: pentHtml(t) }));
    this.steg = f.steg.map((s) => h('li', { html: `${s.bareILaben ? bareHer : ''}<p>${pentHtml(s.tekst)}</p>${s.tips ? `<p class="tips">${pentHtml(s.tips)}</p>` : ''}${s.observer ? settHer(s.observer) : ''}${s.slutning ? `<details class="betyr"><summary>Hva betyr det?</summary>${betyr(s.slutning)}</details>` : ''}` }));
    const ikoner: [boolean, Ikon, string][] = [[f.hms.vernebriller, 'briller', 'Vernebriller'], [!!f.hms.hansker, 'hanske', 'Hansker'], [!!f.hms.avtrekk, 'avtrekk', 'Avtrekk']];
    bytt(this.side,
      h('button.lenke.tilbake', { type: 'button', onclick: () => this.lukk() }, ikonEl('tilbake', 18), 'Alle forsøk'),
      h('header', { html: `<p class="hefte-over tab">${NIVA_NAVN[f.niva]}, ${esc(f.tema.toLowerCase())}. ${f.minutter} minutter${prikker(f.vanskelighet)}</p><h2>${esc(f.tittel)}</h2><p class="hefte-ingress">${pentHtml(f.ingress)}</p>` }),
      h('div.hefte-valg', null,
        handling('utstyr', 'Sett opp', 'Alt klart på benken', () => { r!.settOpp(f); this.k.send('kameraMot', 'benk'); }),
        handling('spill', 'Vis meg', 'Hele forsøket, steg for steg', () => { r!.start(f, 'demo'); this.k.apne(null); }, true),
        handling('hake', 'Gjør selv', 'Med hjelp underveis', () => { r!.start(f, 'veiledet'); this.k.apne(null); })),
      h('h3', null, 'Hensikt'), h('p', { html: pentHtml(f.hensikt) }),
      h('h3', null, 'Bakgrunn'), avs(f.bakgrunn), f.ligninger.length ? h('div.ligningsliste', { html: f.ligninger.map((l) => `<p class="ligning">${pentHtml(l)}</p>`).join('') }) : null,
      h('div.hefte-lister', null,
        h('section', null, h('h3', null, 'Utstyr'), liste(f.utstyr.map((u) => `${u.antall && u.antall > 1 ? `${u.antall} ` : ''}${esc(u.navn)}`)), f.dessuten?.length ? [h('h4', null, 'Dessuten i klasserommet'), liste(f.dessuten.map(esc))] : null),
        h('section', null, h('h3', null, 'Kjemikalier'), liste(f.kjemikalier.map((c) => `${pentHtml(c.navn)}<span class="dempet tab">, ${esc(c.mengde)}</span>`)))),
      h('section.hms', null, h('h3', null, 'Sikkerhet'), h('div.hms-ikoner', { html: ikoner.filter(([v]) => v).map(([, i, n]) => `<span>${ikon(i, 30)}${n}</span>`).join('') }), avs(f.hms.tekst), h('p', { html: `<b>Avfall:</b> ${pentHtml(f.hms.avfall)}` })),
      h('h3', null, 'Framgangsmåte'), h('ol.steg', null, this.steg),
      h('details.resultat', null, h('summary', null, 'Resultat og tolkning'),
        f.oppsummering?.length ? [h('h4', null, 'Hva fant vi ut?'), h('ul.funn', { html: f.oppsummering.map((x) => `<li>${settHer(x.funn, 'Vi så:')}${betyr(x.slutning)}</li>`).join('') }), h('p.funn-svar', { html: samlet(f.svar ?? '') }), h('h4', null, 'Utregning og forklaring')] : null, avs(f.resultat), f.feilkilder?.length ? [h('h4', null, 'Feilkilder'), h('ul.punkt', { html: f.feilkilder.map((x) => `<li>${pentHtml(x)}</li>`).join('') })] : null),
      f.sporsmal.length ? [h('h3', null, 'Spørsmål'), h('ol.sporsmal', null, f.sporsmal.map((s) => h('li', null, h('p', { html: pentHtml(s.q) }), h('details', null, h('summary', null, 'Vis svaret'), h('p', { html: pentHtml(s.a) })))))] : null,
      f.relatert?.length ? [h('h3', null, 'Prøv også'), h('ul.punkt', null, f.relatert.map((id) => { const g = this.k.t.forsok().find((x) => x.id === id); return g ? h('li', null, h('button.lenke', { type: 'button', onclick: () => this.apne(g) }, g.tittel)) : null; }))] : null);
    if (inn) inn.scrollTop = 0;
    this.side.querySelector<HTMLElement>('h2')!.tabIndex = -1;
    this.side.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
    this.oppdater();
  }
  private lukk(): void {
    this.side.hidden = true; this.oversikt.hidden = false; this.f = null; this.tegn();
    const inn = this.el.closest('.panel-innhold'); if (inn) inn.scrollTop = this.rull;
  }
  /** Viser hvor man er i framgangsmåten når forsøket kjører. */
  oppdater(): void {
    const r = this.k.t.runner; if (!this.f || !r) return;
    const s = r.forsok?.id === this.f.id && r.modus ? r.steg : -1;
    if (s === this.sistSteg) return;
    this.sistSteg = s;
    this.steg.forEach((e, i) => { e.toggleAttribute('aria-current', i === s); e.classList.toggle('gjort', s >= 0 && (i < s || !!r.utfort[i])); });
  }
}

const bareHer = `<p class="bare-her">${ikon('varsel', 17)}<span>Bare her i laben. Gjør det aldri på ordentlig.</span></p>`;
const prikker = (n: number) => `<span class="prikker" role="img" aria-label="Vanskelighetsgrad ${n} av 3">${[1, 2, 3].map((i) => `<i${i <= n ? ' class="paa"' : ''}></i>`).join('')}</span>`;

/** Stripa nederst mens et forsøk vises eller gjøres. */
export class Avspiller {
  readonly el: HTMLElement;
  private k: Kontekst;
  private strek = h('div.avspiller-strek', { role: 'group', 'aria-label': 'Steg' });
  private hvor = h('span.dempet.tab');
  private tekst = h('div.avspiller-tekst', { 'aria-live': 'polite' });
  private spill = h('button.ikonknapp.stor', { type: 'button', onclick: () => { const r = this.k.t.runner!; if (r.steg >= r.forsok!.steg.length && r.kortside !== 'funn') r.gaTil(0); if (r.spiller) r.pause(); else r.spill(); this.oppdater(); } });
  private forrige = h('button.ikonknapp', { type: 'button', 'aria-label': 'Forrige steg', title: 'Forrige steg', onclick: () => { this.k.t.runner!.forrige(); this.oppdater(); } }, ikonEl('forrige'));
  private neste = h('button.ikonknapp', { type: 'button', 'aria-label': 'Neste steg', title: 'Neste steg', onclick: () => { this.k.t.runner!.neste(); this.oppdater(); } }, ikonEl('neste'));
  private fart = h('div.segment.fart', { role: 'group', 'aria-label': 'Farten på visningen' }, [1, 2, 4, 8].map((f) => h('button', { type: 'button', 'data-f': f, onclick: () => { this.k.t.runner!.fart = f; this.oppdater(); } }, `${f}×`)));
  private visSteg = h('button.knapp', { type: 'button', onclick: () => this.k.t.runner!.visSteg() }, 'Vis meg dette steget');
  private hvaBetyr = h('button.knapp', { type: 'button', onclick: () => { this.k.t.runner!.visSlutning?.(); this.oppdater(); this.videre.focus({ preventScroll: true }); } }, ikonEl('paere', 18), 'Hva betyr det?');
  private sporsmal = h('button.knapp.primar.klar', { type: 'button', onclick: () => { const f = this.k.t.runner!.forsok!; this.k.apne('handbok', f.sporsmal.length ? { sporsmal: f.id } : { resultat: f.id }); } }, 'Til spørsmålene');
  private videre = h('button.knapp.primar', { type: 'button', onclick: () => { this.k.t.runner!.neste(); this.oppdater(); } }, 'Neste steg');
  private nokkel = '';
  private stegNokkel = '';
  private varFerdig = false;

  constructor(k: Kontekst) {
    this.k = k;
    this.el = h('section.avspiller', { 'aria-label': 'Forsøk', hidden: true }, this.strek,
      h('div.avspiller-hode', null, this.hvor, h('button.lenke', { type: 'button', onclick: () => { const f = this.k.t.runner?.forsok; if (f) this.k.apne('handbok', f.id); } }, 'Les i håndboka'), h('button.ikonknapp', { type: 'button', 'aria-label': 'Avslutt forsøket', title: 'Avslutt forsøket', onclick: () => { this.k.t.runner!.stopp(); this.oppdater(); } }, ikonEl('lukk', 18))),
      this.tekst, h('div.avspiller-knapper', null, this.forrige, this.spill, this.neste, this.fart, this.visSteg, this.hvaBetyr, this.videre, this.sporsmal));
  }
  get aktiv(): boolean { return !!this.k.t.runner?.modus; }

  oppdater(): void {
    const r = this.k.t.runner, f = r?.forsok;
    this.el.hidden = !r?.modus || !f;
    if (!r || !f || !r.modus) { this.nokkel = ''; return; }
    const demo = r.modus === 'demo', n = f.steg.length, i = r.steg, ferdig = i >= n, s = f.steg[Math.min(i, n - 1)], ok = !ferdig && !!r.utfort[i];
    if (this.strek.childElementCount !== n || this.strek.dataset.id !== f.id) { this.strek.dataset.id = f.id; bytt(this.strek, f.steg.map((_, j) => h('button', { type: 'button', 'aria-label': `Gå til steg ${j + 1}`, onclick: () => { r.gaTil(j); this.oppdater(); } }))); }
    [...this.strek.children].forEach((b, j) => { (b as HTMLElement).style.setProperty('--f', r.utfort[j] || (demo && j < i) ? '1' : j === i ? String(demo ? r.framdrift ?? 0 : 0) : '0'); b.toggleAttribute('aria-current', j === i); });
    const spoler = !!r.spoler, spolMal = r.spolMal ?? i; this.el.toggleAttribute('data-spoler', spoler);
    const side = spoler ? 'steg' : r.kortside ?? 'steg', funn = side === 'funn', svar = side === 'svar', slutning = side === 'slutning';
    const nokkel = `${f.id}|${i}|${demo}|${r.spiller}|${r.fart}|${ok}|${spoler ? spolMal : ''}|${side}${funn ? r.funn : ''}`;
    if (nokkel === this.nokkel) return;
    this.nokkel = nokkel;
    this.hvor.textContent = ferdig || side === 'hensikt' ? f.tittel : spoler ? `Spoler til steg ${Math.min(spolMal, n - 1) + 1}. Nå gjøres steg ${i + 1} …` : `Steg ${i + 1} av ${n}. ${f.tittel}`;
    // Kortet krymper ikke midt i et steg, for da ville bildet flyttet seg
    const stegNokkel = `${f.id}|${ferdig ? 'slutt' : i}|${this.tekst.clientWidth}`; this.tekst.style.minHeight = stegNokkel === this.stegNokkel ? `${this.tekst.offsetHeight}px` : ''; this.stegNokkel = stegNokkel;
    const x = f.oppsummering?.[r.funn ?? 0];
    if (side === 'hensikt') this.tekst.innerHTML = `<p>${pentHtml(hensiktstekst(f))}</p>`;
    else if (funn && x) this.tekst.innerHTML = `<p class="kort-tittel">Hva fant vi ut? <span class="dempet tab">${(r.funn ?? 0) + 1} av ${f.oppsummering!.length}</span></p>${settHer(x.funn, 'Vi så:')}${betyr(x.slutning)}`;
    else if (svar) this.tekst.innerHTML = `<p class="kort-tittel">Svaret</p><p>${samlet(f.svar ?? '')}</p>`;
    else if (ok && s.slutning && s.observer && (demo || slutning) && !spoler) this.tekst.innerHTML = settHer(s.observer, 'Vi ser:') + (slutning ? betyr(s.slutning) : `<p class="slutning venter">${ikon('paere', 18)}<span>Hva betyr det?</span></p>`);
    else this.tekst.innerHTML = ferdig ? '<p>Forsøket er ferdig. Alt står igjen på benken, så du kan prøve videre selv.</p>'
      : `${s.bareILaben && !ok ? bareHer : ''}<p>${ok ? `<span class="hake">${ikon('hake', 20)}<span class="kun-leser">Utført. </span></span>` : ''}${pentHtml(s.tekst)}</p>${ok || (demo && s.observer) ? (s.observer ? settHer(s.observer) : '') : s.tips ? `<p class="tips">${pentHtml(s.tips)}</p>` : ''}`;
    if (ferdig) {
      if (demo && !this.varFerdig) this.k.send('kameraMot', 'benk'); // hele benken, så man kan prøve videre
      if (!funn && !svar) this.tekst.append(h('button.lenke', { type: 'button', onclick: () => this.k.apne('handbok', { resultat: f.id }) }, 'Se resultat og spørsmål'));
      const g = lager.hent<string[]>('gjort', []); if (!g.includes(f.id)) lager.sett('gjort', [...g, f.id]);
    }
    this.varFerdig = ferdig;
    this.spill.hidden = this.neste.hidden = !demo; this.fart.hidden = !demo || svar;
    this.hvaBetyr.hidden = demo || !ok || !s.slutning || slutning || !r.visSlutning; this.visSteg.hidden = demo || ferdig || !this.hvaBetyr.hidden;
    this.videre.hidden = demo || (ferdig && !funn); this.videre.classList.toggle('klar', ok || funn); this.videre.textContent = funn ? 'Neste' : i === n - 1 ? 'Fullfør' : 'Neste steg';
    this.sporsmal.hidden = !svar;
    this.forrige.disabled = i <= 0;
    this.neste.disabled = ferdig && !funn;
    const omigjen = ferdig && !funn, navn = omigjen ? 'Spill av på nytt' : r.spiller ? 'Pause' : 'Spill av'; this.spill.innerHTML = ikon(omigjen ? 'nullstill' : r.spiller ? 'pause' : 'spill', 24); this.spill.setAttribute('aria-label', navn); this.spill.title = navn;
    for (const b of this.fart.children) b.setAttribute('aria-pressed', String(+(b as HTMLElement).dataset.f! === r.fart));
  }
}
