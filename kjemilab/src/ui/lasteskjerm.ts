/** Det man ser mens laben åpnes: strek, hvor lenge det er igjen, og ett tips om gangen. Regningen står i ventetid.ts. */
import { Anslag, Nedtelling, setninger, UVISST, type Del, type Tider } from './ventetid.ts';
import { erBeroring } from './dom.ts';

const HVA: Record<Del, string> = { hent: 'Henter laboratoriet', bygg: 'Setter opp rommet', program: 'Varmer opp skjermkortet', tegn: 'Tegner det første bildet' };
const NOKKEL = 'kjemilab.ventetid', UTGAVE = import.meta.url.split('/').pop()!.split('?')[0];
/** Tidene fra denne nettleseren: første gang en utgave ble åpnet (kald), og siden (varm), når skjermkortets programmer ligger lagret. */
interface Husket { utgave: string; kald?: Tider; varm?: Tider }

export class Lasteskjerm {
  private strek: HTMLElement; private tekst: HTMLElement; private ekstra: HTMLElement; private tips: HTMLElement; private si: HTMLElement; private ror: HTMLElement;
  private husket = les(); private husker = kanHuske(); private anslag: Anslag; private ned = new Nedtelling(); private programvare = false; private ferdige = new Set<Del>(); private anim: Animation | null = null;
  private sagt = -Infinity; private sagtTekst = ''; private ur: ReturnType<typeof setInterval>; private tipsNr = -1; private tipsT = -Infinity;

  constructor(private rot: HTMLElement) {
    const $ = (s: string) => rot.querySelector<HTMLElement>(s)!; this.strek = $('i'); this.ror = $('.ror'); this.tekst = $('.tid'); this.ekstra = $('.ekstra'); this.tips = $('.tips'); this.si = $('[role=status]');
    const h = this.husket, samme = h?.utgave === UTGAVE; this.anslag = new Anslag({ sist: (samme ? h.varm : null) ?? h?.kald ?? null, sikker: samme && !!h.varm });
    this.ur = setInterval(() => this.vis(), 400); this.meld('hent', 0); this.vis();
  }
  private get naa() { return performance.now() / 1000; }

  /** Hvor langt en del er kommet, 0–1. igang = false når den venter på noe annet. */
  meld(del: Del, andel: number, igang?: boolean) { this.anslag.meld(del, andel, this.naa, igang); if (andel >= 1) this.ferdige.add(del); }
  uteSkjermkort(p: boolean) { this.programvare = p; this.anslag.programvare = p; }
  private get naaDel(): Del { return (['hent', 'bygg', 'program', 'tegn'] as Del[]).find((d) => !this.ferdige.has(d)) ?? 'tegn'; }

  private vis() {
    const t = this.naa, { sek, sikker } = this.anslag.rest(t), v = this.ned.gi(t, sek, sikker), o = { forste: !this.husket, husker: this.husker, programvare: this.programvare }, { hoved, ekstra } = setninger(HVA[this.naaDel], v, o);
    sett(this.tekst, hoved); sett(this.ekstra, ekstra);
    // Streken får beskjed om hvor den er på vei. Nettleseren flytter den selv, også mens siden er opptatt med å sette sammen rommet.
    const tak = v.tilstand === 'ukjent' ? UVISST : 1, mot = tak - (tak - v.andel) * 0.12; this.anim?.cancel(); this.strek.style.transform = `scaleX(${v.andel})`;
    this.anim = this.strek.animate?.([{ transform: `scaleX(${v.andel})` }, { transform: `scaleX(${mot})` }], { duration: Math.max(500, v.rest * 880), easing: 'linear', fill: 'forwards' }) ?? null;
    if (t - this.sagt >= 10 && hoved !== this.sagtTekst) { this.sagt = t; this.sagtTekst = hoved; this.si.textContent = [hoved, this.si.textContent ? '' : ekstra].join(' ').trim(); this.ror.setAttribute('aria-valuenow', String(Math.round(v.andel * 100))); }
    if (t > 3 && t - this.tipsT > 8) this.nesteTips(t);
  }
  private nesteTips(t: number) {
    this.tipsT = t; const L = TIPS(); this.tipsNr = (this.tipsNr + 1) % L.length; this.tips.classList.remove('synlig');
    setTimeout(() => { this.tips.textContent = L[this.tipsNr]; this.tips.classList.add('synlig'); }, this.tips.textContent ? 450 : 0);
  }

  ferdig() {
    clearInterval(this.ur); this.anim?.cancel(); this.strek.style.transform = 'scaleX(1)'; const tider = this.anslag.tider, h = this.husket; this.si.textContent = 'Laben er klar.';
    if (!this.programvare) try { localStorage.setItem(NOKKEL, JSON.stringify(h?.utgave === UTGAVE ? { ...h, varm: tider } : { utgave: UTGAVE, kald: tider } satisfies Husket)); } catch { /* får ikke huske noe her */ }
    this.rot.classList.add('borte'); setTimeout(() => this.rot.remove(), 800);
  }
  feil(hva: string) { clearInterval(this.ur); this.anim?.pause(); this.tips.remove(); this.ekstra.textContent = ''; this.tekst.textContent = hva; this.si.textContent = hva; this.ror.hidden = true; }
}

const TIPS = () => [
  'Skriv «bland eddik og natron» nederst på skjermen.',
  `${erBeroring() ? 'Trykk' : 'Klikk'} på et glass for å se hva som er i det.`,
  `Dra i bakgrunnen for å snu bildet, og ${erBeroring() ? 'knip' : 'rull'} for å komme nærmere.`,
  'Åpne et forsøk i håndboka og velg «Vis meg». Da gjør laben det for deg.',
];
const sett = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
function les(): Husket | null { try { const h = JSON.parse(localStorage.getItem(NOKKEL) ?? 'null') as Husket | null; return h && gyldig(h.kald) && (h.varm === undefined || gyldig(h.varm)) ? h : null; } catch { return null; } }
const gyldig = (t: Tider | undefined) => !!t && (['hent', 'bygg', 'program', 'tegn'] as Del[]).every((d) => Number.isFinite(t[d]) && t[d] >= 0 && t[d] < 3600);
function kanHuske() { try { const k = NOKKEL + '.prove'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch { return false; } }
