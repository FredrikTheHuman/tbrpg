/** Kopiering som virker også der utklippstavla er sperret: da vises teksten i et felt, ferdig merket. */
import { h } from './dom.ts';

/** Prøver utklippstavla. Må kalles rett fra et klikk. */
async function tilUtklipp(tekst: string): Promise<boolean> {
  try { if (navigator.clipboard) { await navigator.clipboard.writeText(tekst); return true; } } catch { /* sperret */ }
  return false;
}
/** Knappen sier selv fra om det gikk. Går det ikke, legges teksten i et felt rett etter `ved`. */
export async function kopier(knapp: HTMLElement, tekst: string, ved: HTMLElement): Promise<boolean> {
  const s = knapp.querySelector('span') ?? knapp, for_ = (s.dataset.t ??= s.textContent!); ved.parentElement?.querySelector('.kopifelt')?.remove();
  const gikk = await tilUtklipp(tekst);
  s.textContent = gikk ? 'Kopiert' : for_; if (gikk) { setTimeout(() => { s.textContent = for_; }, 1600); return true; }
  const felt = h('textarea.inn', { readOnly: true, rows: 6, 'aria-label': 'Teksten du kan kopiere', value: tekst, onfocus: () => felt.select() });
  const lapp = h('p', null, 'Nettleseren slipper oss ikke til utklippstavla. Teksten er merket her, så du kan kopiere den selv.');
  const boks = h('div.kopifelt', { role: 'group' }, lapp, felt, h('button.knapp.liten', { type: 'button', onclick: () => { boks.remove(); knapp.focus({ preventScroll: true }); } }, 'Lukk'));
  ved.after(boks); felt.focus({ preventScroll: true }); felt.select(); boks.scrollIntoView({ block: 'nearest' });
  // Den gamle måten virker noen steder der den nye er sperret
  try { if (document.execCommand('copy')) lapp.textContent = 'Teksten er kopiert. Den står her også.'; } catch { /* bruker kopierer selv */ }
  return false;
}
