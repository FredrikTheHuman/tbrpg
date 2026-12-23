// Filmskjermen: lerretet, «Hopp over» hos verten, og lydene. main.js viser den når romtilstanden er i fasen 'film'.
//
//   const film = createFilmScreen({ audio, onSkip });     lager HTML-en sin selv (#film)
//   film.show({ host })                                   hver gang romtilstanden kommer. main.js skjuler #film med go()
//   film.draw(clock, { host, meId })                      hver bilderute. clock: { name, at, cast } fra session.film(now)
import { drawFilm } from './player.js';
import { FILMS } from './filmer.js';

export function createFilmScreen({ audio, onSkip, onMute }) {
  const root = document.createElement('div');
  root.id = 'film'; root.className = 'film'; root.hidden = true;
  root.innerHTML = `<canvas class="film__canvas" id="film-canvas" aria-hidden="true"></canvas>
  <p class="film__read" id="film-read" aria-live="polite"></p>
  <div class="film__bar"><p class="film__guest" id="film-guest" hidden>Verten kan hoppe over</p>
    <button class="icon-btn icon-btn--small" id="film-mute" aria-label="Lyd av eller på"><span class="ico ico--sound"></span></button>
    <button class="btn film__skip" id="film-skip" hidden>Hopp over</button></div>`;
  document.getElementById('play').after(root);
  const $ = (id) => root.querySelector(`#film-${id}`), canvas = $('canvas'), ctx = canvas.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let said = '', broken = '', quality = 1, slow = 0, lastDraw = 0;

  // Et raskt trykk nummer to skal ikke treffe det som nettopp kom under fingeren. «Hopp over» ligger oppå «Start spillet», og
  // knappene for omstart og hjem ligger under «Hopp over». Så knappene her toner inn, og de i spillet venter et øyeblikk etterpå.
  let open = false, wake = 0; const { classList } = document.body, fresh = () => root.classList.contains('is-fresh');
  const skip = () => { if (!fresh()) onSkip(); };
  new MutationObserver(() => {
    if (root.hidden) audio.film.stop(); // hoppet over, slutt, eller ute av rommet: stille
    if (open === !root.hidden) return;
    open = !root.hidden; clearTimeout(wake); root.classList.toggle('is-fresh', open); classList.toggle('after-film', !open);
    wake = setTimeout(() => { root.classList.remove('is-fresh'); classList.remove('after-film'); }, open ? 1000 : 700);
  }).observe(root, { attributes: true, attributeFilter: ['hidden'] });

  $('skip').addEventListener('click', skip);
  $('mute').addEventListener('click', () => { onMute(); muteIcon(); });
  const muteIcon = () => { $('mute').firstElementChild.className = `ico ico--${audio.muted ? 'muted' : 'sound'}`; };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !root.hidden && !$('skip').hidden && !e.repeat) skip(); });

  function size() { // samme tak på oppløsningen som i render.js, og litt lavere hvis telefonen ikke henger med
    const w = Math.max(1, root.clientWidth), h = Math.max(1, root.clientHeight), dpr = Math.max(1, Math.min(2, devicePixelRatio || 1, Math.sqrt(3.7e6 / (w * h)))) * quality;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    return { w, h, dpr };
  }
  return {
    show({ host }) {
      $('skip').hidden = !host; $('guest').hidden = host;
      muteIcon();
    },
    draw(clock, { host, meId, still = false }) {
      const film = FILMS[clock?.name];
      if (!film || root.hidden) return;
      if (root.dataset.film !== clock.name) root.dataset.film = clock.name;      // film.css
      const now = performance.now(), gap = now - lastDraw; lastDraw = now;
      if (gap < 900) { slow = Math.max(0, slow + (gap > 42 ? gap : -gap)); if (slow > 1100 && quality > 0.5) { quality *= 0.75; slow = 0; } } // i tid, ikke i antall bilder. En telefon i strømsparing viser 30 i sekundet, og det går fint
      const { w, h, dpr } = size(), t = Math.min(clock.at, film.seconds);
      // En feil i tegningen skal aldri stoppe spillet: verten teller videre, og filmen tar slutt av seg selv.
      try { drawFilm(ctx, clock.name, t, clock.cast.map((p) => (p.id === meId ? { ...p, me: true } : p)), { w, h, dpr, calm: calm.matches }); } catch (err) { if (broken !== clock.name) { broken = clock.name; console.warn('film', clock.name, err); } }
      root.classList.toggle('is-clean', t >= (film.clean ?? Infinity));
      const line = film.lines?.find((q) => t >= q.from && t < q.to)?.text || '';
      if (line !== said) $('read').textContent = said = line; // for skjermlesere
      if (!still) audio.film.follow(clock.name, t, { host });
    },
  };
}
