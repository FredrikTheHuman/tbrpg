/** Mengdevelger: løsning (V, c), fast stoff (g, stk), ren væske (mL, dråper) eller gass, med utregning. */
import type { Form, Reagens, Substance } from '../chem/types.ts';
import { molarMasse } from '../chem/formula.ts';
import { hylleform, vurderKonsentrasjon } from '../chem/parse.ts';
import { bytt, h, settHtml } from './dom.ts';
import { STYKKE } from './kontekst.ts';
import { fast, FORM_NAVN, formelHtml, lesTall, masse, sig, sigEnhet, stoffmengde, stor, tall } from './tekst.ts';

type Modus = 'losning' | 'fast' | 'vaske' | 'gass';
const MODUS_NAVN: Record<Modus, string> = { losning: 'Løsning', fast: 'Fast stoff', vaske: 'Ren væske', gass: 'Gass' };

const M_AV = (s: Substance) => { try { return s.formula ? molarMasse(s.formula) : null; } catch { return null; } };

export class Mengdevelger {
  readonly el = h('div.mengde');
  private s: Substance | null = null;
  private modus: Modus = 'fast';
  private antall = h('input.inn', { type: 'text', inputMode: 'decimal', autocomplete: 'off', oninput: () => this.regn() });
  private enhet = h('select', { 'aria-label': 'Enhet', onchange: () => this.byttEnhet() });
  private c = h('input.inn', { type: 'text', inputMode: 'decimal', autocomplete: 'off', oninput: () => { this.merkC(); this.regn(); } });
  private form = h('select.inn', { onchange: () => this.byttForm() });
  private temp = h('input.inn', { type: 'text', inputMode: 'decimal', value: '20', oninput: () => this.regn() });
  private ut = h('div.utregning', { 'aria-live': 'polite' });
  private hurtig = h('div.brikker.hurtig', { role: 'group', 'aria-label': 'Vanlige konsentrasjoner' });

  constructor(s?: Substance) { if (s) this.sett(s); }

  private moduser(s: Substance): Modus[] {
    const m: Modus[] = [];
    const los = !!s.losning || (!!s.aq && (!!s.aq.fri || !!s.aq.s) && !s.blanding);
    if (s.klasse.includes('indikator')) return s.fase === 's' && !s.losning && !s.blanding ? ['vaske', 'fast'] : ['vaske'];
    if (los && s.formula && s.id !== 'H2O') m.push('losning');
    if (s.fase === 's' && s.blanding?.per !== 'L') m.push('fast');
    if (s.fase === 'l' || s.blanding?.per === 'L') m.push('vaske');
    if (s.fase === 'g') m.push('gass');
    return m.length ? m : ['fast'];
  }

  sett(s: Substance): void {
    this.s = s;
    const m = this.moduser(s), metall = s.klasse[0] === 'metall';
    this.temp.value = '20';
    this.velgModus(metall && m.includes('fast') ? 'fast' : m[0], m);
  }

  private velgModus(m: Modus, alle: Modus[]): void {
    const s = this.s!;
    this.modus = m;
    const seg = alle.length > 1 ? h('div.segment', { role: 'group', 'aria-label': 'Hvordan stoffet tas ut' }, alle.map((x) =>
      h('button', { type: 'button', 'aria-pressed': String(x === m), onclick: () => this.velgModus(x, alle) }, x === 'vaske' && s.losning ? 'Konsentrert' : MODUS_NAVN[x]))) : null;
    const felt = (navn: string, inn: Node, ...mer: (Node | string)[]) => h('label.felt', null, h('span', null, navn), mer.length ? h('span.med-enhet', null, inn, ...mer) : inn);
    const tempFelt = felt('Temperatur', this.temp, h('span', null, '°C'));
    const rad = h('div.mengde-rad');
    const valg = (o: [string, string][]) => { this.enhet.innerHTML = o.map(([v, n]) => `<option value="${v}">${n}</option>`).join(''); };
    if (m === 'losning') {
      valg([['mL', 'mL'], ['drops', 'dråper']]);
      this.antall.value = '50';
      this.c.value = tall(s.losning?.vanlige[0] ?? 0.1);
      const van = [...new Set(s.losning?.vanlige ?? [0.1, 0.5, 1])], kon = s.losning?.konsentrert;
      bytt(this.hurtig, [...van.slice(0, 5).map((v) => [v, tall(v)] as const), ...(kon ? [[kon, `konsentrert (${tall(kon)})`] as const] : [])].map(([v, n]) =>
        h('button.brikke', { type: 'button', 'data-v': v, onclick: () => { this.c.value = tall(v); this.merkC(); this.regn(); } }, n)));
      legg3(rad, felt('Volum', this.antall, this.enhet), felt('Konsentrasjon', this.c, h('span', null, 'mol/L')), tempFelt);
      bytt(this.el, seg, rad, this.hurtig, this.ut);
      this.merkC();
    } else if (m === 'fast') {
      this.form.innerHTML = [...s.former].sort((a, b) => +(b === hylleform(s)) - +(a === hylleform(s))).map((f) => `<option value="${f}">${stor(FORM_NAVN[f])}</option>`).join('');
      this.settFormEnheter();
      legg3(rad, felt('Mengde', this.antall, this.enhet), s.former.length > 1 ? felt('Form', this.form) : null, tempFelt);
      bytt(this.el, seg, rad, this.ut);
    } else if (m === 'vaske') {
      const ind = s.klasse.includes('indikator');
      valg(ind ? [['drops', 'dråper'], ['mL', 'mL']] : [['mL', 'mL'], ['drops', 'dråper']]);
      this.antall.value = ind ? '3' : '50';
      legg3(rad, felt('Volum', this.antall, this.enhet), tempFelt);
      bytt(this.el, seg, rad, this.ut);
    } else {
      valg([['mL', 'mL']]);
      this.antall.value = '50';
      legg3(rad, felt('Volum ved 1 atm', this.antall, this.enhet), tempFelt);
      bytt(this.el, seg, rad, this.ut);
    }
    this.regn();
  }

  private settFormEnheter(): void {
    const st = STYKKE[this.form.value], s = this.s!;
    const stk = st && s.tetthet;
    this.enhet.innerHTML = (stk ? `<option value="stk">stk</option>` : '') + '<option value="g">g</option><option value="mg">mg</option>';
    this.antall.value = '1';
  }
  private byttForm(): void { this.settFormEnheter(); this.regn(); }
  private byttEnhet(): void {
    const v = lesTall(this.antall.value);
    if (v != null && this.modus !== 'fast') this.antall.value = this.enhet.value === 'drops' ? '3' : v <= 5 ? '1' : this.antall.value;
    this.regn();
  }
  private merkC(): void { const v = lesTall(this.c.value); for (const b of this.hurtig.children) b.setAttribute('aria-pressed', String(+(b as HTMLElement).dataset.v! === v)); }

  verdi(): Reagens | null {
    const s = this.s, n = lesTall(this.antall.value);
    if (!s || n == null || n <= 0) return null;
    const r: Reagens = { sub: s.id }, T = lesTall(this.temp.value);
    if (T != null && Math.abs(T - 20) > 0.05) r.T = T;
    if (this.modus === 'fast') {
      const f = (this.form.value || hylleform(s)) as Form | undefined;
      if (f) r.form = f;
      const st = STYKKE[f ?? ''];
      r.g = this.enhet.value === 'stk' && st && s.tetthet ? +(n * st.cm3 * s.tetthet).toPrecision(3) : this.enhet.value === 'mg' ? n / 1000 : n;
      return r;
    }
    if (this.enhet.value === 'drops') r.drops = Math.round(n); else r.mL = n;
    if (this.modus === 'losning') { const c = lesTall(this.c.value); if (c == null || c <= 0) return null; r.M = c; }
    return r;
  }

  private regn(): void {
    const s = this.s; if (!s) return;
    const r = this.verdi(), M = M_AV(s);
    if (!r) { settHtml(this.ut, '<p class="dempet">Skriv inn en mengde.</p>'); return; }
    const V = r.mL ?? (r.drops ?? 0) * 0.05, L: string[] = [];
    let adv = '';
    if (this.modus === 'losning' && M) {
      const n = r.M! * V / 1000;
      L.push(`<i>n</i> = <i>c</i> · <i>V</i> = ${sig(r.M!)} mol/L · ${sig(V / 1000)} L = <b>${sigEnhet(n, 'mol')}</b>`, `<i>m</i> = <i>n</i> · <i>M</i> = <b>${sigEnhet(n * M, 'g')}</b> ${formelHtml(s.formula)}`);
      adv = vurderKonsentrasjon(s, r.M!, r.T ?? 20) ?? '';
    } else if (this.modus === 'fast' && r.g != null) {
      const st = STYKKE[r.form ?? ''], stk = this.enhet.value === 'stk' && st;
      if (stk) L.push(`${st.hva}, til sammen <b>${masse(r.g)}</b>`);
      if (M) L.push(`<i>n</i> = <i>m</i> / <i>M</i> = ${masse(r.g)} / ${fast(M, 2)} g/mol = <b>${stoffmengde(r.g / M)}</b>`);
    } else if (this.modus === 'gass') {
      const Vm = 0.082057 * (273.15 + (r.T ?? 20));
      L.push(`<i>n</i> = <i>V</i> / <i>V</i><sub>m</sub> = ${sig(V / 1000)} L / ${tall(Vm)} L/mol = <b>${stoffmengde(V / 1000 / Vm)}</b>`);
    } else {
      if (r.drops) L.push(`${r.drops} dråper à 0,05 mL = <b>${tall(V)} mL</b>`);
      const rho = s.tetthet ?? s.blanding?.tetthet;
      if (rho && !s.klasse.includes('indikator')) L.push(`<i>m</i> = <i>ρ</i> · <i>V</i> = <b>${masse(rho * V)}</b>${M && !s.blanding ? `, <i>n</i> = <b>${stoffmengde(rho * V / M)}</b>` : ''}`);
    }
    settHtml(this.ut, L.map((x) => `<p>${x}</p>`).join('') + (adv ? `<p class="obs">${adv}</p>` : ''));
  }

  fokus(): void { this.antall.focus({ preventScroll: true }); this.antall.select(); }
  visFeil(): void { settHtml(this.ut, '<p class="obs">Mengden må være et tall større enn null.</p>'); this.antall.focus(); }
}

function legg3(rad: HTMLElement, ...b: (Node | null)[]): void { bytt(rad, ...b); rad.style.setProperty('--n', String(b.filter(Boolean).length)); }
