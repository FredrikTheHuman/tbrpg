// Liv på skjermene rundt spillet: logoen, de nysgjerrige på forsiden, snøen som sklir av når skjermen skifter, og dansen
// på toppen av vinnerkortet. Bare pynt, som js/flair.js: alt kan trykkes på med en gang, og ingenting venter på det.
import { $, el, portrait, setDance } from './ui.js';
import { CHARS } from './sprites.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const replay = (e, cls) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };

// ---------- snøen som sklir av. Den nye skjermen er alt på plass under, og kan brukes ----------
let sheet = null;
export function swish() {
  if (calm.matches) return;
  if (!sheet) { sheet = el('div', 'swish'); sheet.setAttribute('aria-hidden', 'true'); sheet.addEventListener('animationend', () => { sheet.hidden = true; }); document.body.append(sheet); }
  sheet.hidden = false;
  replay(sheet, 'is-on');
}

// ---------- alle som er med, danser på kanten av vinnerkortet. Er det ikke plass, danser de på lista ----------
let row = null, on = '';
export function winDance(chars) {
  const panel = document.querySelector('.panel--win');
  if (!row) { row = el('div', 'win-dance'); row.setAttribute('aria-hidden', 'true'); panel.append(row); }
  if ($('win').hidden) { row.hidden = true; on = ''; return; }
  row.hidden = false;
  const room = panel.offsetTop - $('win').scrollTop, size = Math.floor(Math.min(84, room / 1.16, (panel.clientWidth - 36) / chars.length)), fits = size >= 40, key = fits ? `${chars}/${size}` : '';
  row.hidden = !fits;
  if (!fits) for (const c of $('win-board').querySelectorAll('canvas')) setDance(c, 0.2);
  else if (key !== on) row.replaceChildren(...chars.map((id) => { const c = portrait(el('canvas'), id, { size, dance: Math.min(0.34, room / size - 0.95) }); c.style.width = c.style.height = `${size}px`; return c; }));
  on = key;
}

// ---------- forsiden ----------
export function startPage({ mine }) {
  const start = $('start'), form = $('start-form'), logo = form.querySelector('.logo');
  let n = 0;
  for (const word of logo.children) { const text = word.textContent; word.setAttribute('aria-label', text); word.replaceChildren(...[...text].map((ch) => { const i = el('i', '', ch); i.style.setProperty('--n', n++); return i; })); }
  logo.addEventListener('pointerdown', () => replay(logo, 'is-glad'));
  logo.classList.add('is-in');

  // Noen kikker opp bak kanten. Trykker man på dem, dukker de.
  const hole = el('div', 'peek'); hole.setAttribute('aria-hidden', 'true'); start.append(hole);
  const out = new Set();
  function look() {
    if (start.hidden || document.hidden || calm.matches || out.size > 1 || !$('loading').hidden) return;
    const air = form.offsetTop - start.scrollTop; if (air < 26) return; // ikke plass over kortet
    const size = Math.round(Math.max(44, Math.min(112, air / 0.72))), taken = new Set([mine(), ...[...out].map((c) => c.char)]), free = CHARS.map((c) => c.id).filter((id) => !taken.has(id));
    const c = el('canvas'), span = form.offsetWidth - size - 24, lane = out.size ? ([...out][0].lane + 0.35 + Math.random() * 0.3) % 1 : Math.random();
    c.char = free[Math.floor(Math.random() * free.length)]; c.lane = lane;
    portrait(c, c.char, { size, live: true });
    c.style.cssText = `width:${size}px;height:${size}px;left:${form.offsetLeft + 12 + lane * span}px;top:${form.offsetTop - size * 0.93}px;--ned:${Math.round(size * 0.95)}px;--lut:${(Math.random() * 16 - 8).toFixed(1)}deg`;
    const away = () => { c.classList.remove('is-up'); clearTimeout(c.timer); setTimeout(() => { c.remove(); out.delete(c); }, 260); };
    c.addEventListener('pointerdown', away);
    out.add(c); hole.append(c); void c.offsetWidth; c.classList.add('is-up');
    c.timer = setTimeout(away, 2200 + Math.random() * 1400);
  }
  addEventListener('resize', () => { for (const c of out) c.remove(); out.clear(); });
  setTimeout(look, 1100);
  setInterval(() => { if (Math.random() < 0.75) look(); }, 1900);
}
