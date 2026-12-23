/** Små DOM-hjelpere. Ingen rammeverk: hvert panel eier sin egen undertrestruktur. */
type Barn = Node | string | number | null | undefined | false | Barn[];
type Attr = Record<string, unknown>;

/** h('button.primar', { onclick, 'aria-label': … }, 'Tekst') */
export function h<K extends keyof HTMLElementTagNameMap>(sel: K | `${K}.${string}`, attr?: Attr | null, ...barn: Barn[]): HTMLElementTagNameMap[K] {
  const [tag, ...kl] = (sel as string).split('.');
  const el = document.createElement(tag) as HTMLElementTagNameMap[K];
  if (kl.length) el.className = kl.join(' ');
  if (attr) for (const [k, v] of Object.entries(attr)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'html') el.innerHTML = v as string;
    else if (k === 'style' && typeof v === 'object') for (const [p, s] of Object.entries(v as Record<string, string>)) el.style.setProperty(p, s);
    else if (k in el && !k.includes('-') && k !== 'list' && k !== 'role') (el as unknown as Attr)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  legg(el, barn);
  return el;
}
export function legg(el: Element, barn: Barn[]): void {
  for (const b of barn) {
    if (b == null || b === false) continue;
    if (Array.isArray(b)) legg(el, b);
    else el.append(b instanceof Node ? b : String(b));
  }
}
export function bytt(el: Element, ...barn: Barn[]): void { el.replaceChildren(); legg(el, barn); }
/** Setter tekst/HTML bare når den er endret, så skjermlesere og markering får være i fred. */
export function settTekst(el: Element, s: string): void { if (el.textContent !== s) el.textContent = s; }
const forrige = new WeakMap<Element, string>();
export function settHtml(el: Element, s: string): boolean {
  if (forrige.get(el) === s) return false;
  forrige.set(el, s); el.innerHTML = s; return true;
}
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Piltaster flytter fokus i en liste eller rad (roving tabindex). */
export function piltaster(rot: HTMLElement, velger: string, kolonner?: () => number): void {
  rot.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const alle = [...rot.querySelectorAll<HTMLElement>(velger)].filter((x) => x.offsetParent !== null);
    const i = alle.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const k = kolonner?.() ?? 1;
    const d = { ArrowDown: k, ArrowUp: -k, ArrowRight: 1, ArrowLeft: -1, Home: -i, End: alle.length - 1 - i }[e.key]!;
    const ny = alle[Math.max(0, Math.min(alle.length - 1, i + d))];
    if (ny) { e.preventDefault(); ny.focus(); }
  });
}

/** localStorage kan mangle eller være full (privat vindu, siden ligger i en ramme). Da husker vi bare i minnet, til siden lukkes. */
const minne = new Map<string, string>();
export const lager = {
  hent<T>(k: string, standard: T): T {
    let s: string | null = minne.get(k) ?? null; // det som ikke lot seg skrive, er nyere enn det som ligger der
    if (s === null) try { s = localStorage.getItem('kjemilab.' + k); } catch { /* utilgjengelig */ }
    if (s == null) return standard;
    try { return JSON.parse(s) as T; } catch { return standard; }
  },
  /** false: det huskes bare til siden lukkes. */
  sett(k: string, v: unknown): boolean {
    const s = JSON.stringify(v);
    try { localStorage.setItem('kjemilab.' + k, s); minne.delete(k); return true; } catch { minne.set(k, s); return false; }
  },
  /** Kan nettleseren huske noe til neste gang? En full lagringsplass teller som ja. */
  varig(): boolean { try { const p = 'kjemilab.prove'; localStorage.setItem(p, '1'); localStorage.removeItem(p); return true; } catch (e) { if ((e as DOMException)?.name !== 'QuotaExceededError') return false; } try { return localStorage.length > 0; } catch { return false; } }, // i en låst ramme kaster selve ordet localStorage
};

export const erSmal = () => matchMedia('(max-width: 759px)').matches;
export const erBeroring = () => matchMedia('(pointer: coarse)').matches;
