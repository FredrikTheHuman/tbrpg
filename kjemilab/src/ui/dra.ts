/** Dra utstyr og kjemikalier fra skapene ut på benken eller rett i et glass. */
import type { Reagens } from '../chem/types.ts';
import { h } from './dom.ts';
import { reagensNavn, type Kontekst } from './kontekst.ts';

export interface Last { type?: string; storrelse?: string; reagens?: Reagens; etikett: string }

export function gjorDragbar(el: HTMLElement, k: Kontekst, last: () => Last | null): void {
  el.style.touchAction = 'pan-y';
  el.addEventListener('dragstart', (e) => e.preventDefault());
  let drar = false, finger = false; // når tingen er løftet, skal ikke lista rulle samtidig
  el.addEventListener('touchmove', (e) => { if (drar && e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener('contextmenu', (e) => { if (finger) e.preventDefault(); });
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('input, select, a')) return;
    const x0 = e.clientX, y0 = e.clientY, touch = e.pointerType === 'touch'; finger = touch;
    let l: Last | null = null, sp: HTMLElement | null = null;
    const loft = (m: PointerEvent) => {
      clearTimeout(hold); l = last(); if (!l) return ferdig();
      drar = true; el.setPointerCapture(m.pointerId);
      sp = h('div.dra-spokelse', { 'aria-hidden': 'true' }, l.etikett); sp.style.transform = `translate(${m.clientX + 12}px, ${m.clientY + 10}px)`;
      el.closest('.kl')!.append(sp);
      k.send('dra', { fase: 'start', ...data(l), x: m.clientX, y: m.clientY });
    };
    const hold = touch ? setTimeout(() => { loft(e); navigator.vibrate?.(12); }, 380) : undefined;
    const flytt = (m: PointerEvent) => {
      const dx = m.clientX - x0, dy = m.clientY - y0;
      if (!l) {
        if (Math.hypot(dx, dy) > 9) clearTimeout(hold);
        // På berøringsskjerm: hold inne eller dra vannrett for å ta tingen ut, loddrett ruller lista
        if (touch ? Math.abs(dx) < 14 || Math.abs(dx) < 1.4 * Math.abs(dy) : Math.hypot(dx, dy) < 7) return;
        loft(m); if (!l) return;
      }
      if (!l) return;
      sp!.style.transform = `translate(${m.clientX + 12}px, ${m.clientY + 10}px)`;
      sp!.classList.toggle('utenfor', overPanel(m));
      k.send('dra', { fase: 'flytt', ...data(l), x: m.clientX, y: m.clientY });
    };
    const slipp = (m: PointerEvent) => {
      if (l) {
        addEventListener('click', stopp, { capture: true, once: true });
        setTimeout(() => removeEventListener('click', stopp, true), 50);
        const ute = overPanel(m);
        k.send('dra', { fase: ute ? 'avbrutt' : 'slipp', ...data(l), x: m.clientX, y: m.clientY });
        if (!ute) plasser(k, l, m.clientX, m.clientY);
      }
      ferdig();
    };
    const avbryt = () => { if (l) k.send('dra', { fase: 'avbrutt', x: 0, y: 0 }); ferdig(); };
    const tast = (t: KeyboardEvent) => { if (t.key === 'Escape') { t.stopPropagation(); avbryt(); } };
    const ferdig = () => {
      removeEventListener('pointermove', flytt); removeEventListener('pointerup', slipp); removeEventListener('pointercancel', avbryt); removeEventListener('keydown', tast, true);
      clearTimeout(hold); sp?.remove(); l = null; drar = false;
    };
    addEventListener('pointermove', flytt); addEventListener('pointerup', slipp); addEventListener('pointercancel', avbryt); addEventListener('keydown', tast, true);
  });
}
const data = (l: Last) => ({ type: l.type, storrelse: l.storrelse, reagens: l.reagens });
const stopp = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
const overPanel = (m: PointerEvent) => { const e = document.elementFromPoint(m.clientX, m.clientY); return !!e?.closest('.kl .panel, .kl .skinne, .kl .topp, .kl .inspektor, .kl .bunn > *'); };

function plasser(k: Kontekst, l: Last, x: number, y: number): void {
  const at = k.t.benkPunkt?.(x, y) ?? undefined, under = k.t.objektVed?.(x, y) ?? null, o = under ? k.t.lab.hent(under) : undefined;
  if (l.reagens) {
    if (o?.mix) { if (k.utfor({ a: 'tilsett', til: o.id, hva: l.reagens })) k.velg(o.id); return; }
    const id = k.nyId('reagensflaske');
    if (k.utfor({ a: 'ta-fram', type: 'reagensflaske', id, storrelse: (l.reagens.mL ?? 0) > 100 ? '500' : '100', at, etikett: reagensNavn(k.t.kjemi.stoff(l.reagens.sub), l.reagens), innhold: [l.reagens] })) k.velg(id);
    return;
  }
  if (!l.type) return;
  const id = k.nyId(l.type), def = k.t.lab.katalog().find((d) => d.id === l.type);
  // Slippes tingen over noe som har plass til den, settes den på plass der
  const spor = o && def && k.def(o)?.slots.find((s) => s.accepts.some((t) => def.tags.includes(t)));
  if (spor) { if (k.t.lab.utfor({ a: 'ta-fram', type: l.type, id, storrelse: l.storrelse }, { alene: true }).avbrutt) return; }
  else if (!k.utfor({ a: 'ta-fram', type: l.type, id, storrelse: l.storrelse, at })) return;
  if (spor) k.utfor({ a: 'plasser', id, i: o.id, slot: spor.id });
  k.velg(id);
}
