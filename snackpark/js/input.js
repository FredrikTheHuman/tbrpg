// Styring: berøring, tastatur og mus blir til tre brytere (venstre, høyre, hopp).
//
//   const input = createInput(area, { onChange, onDevice });
//   input.active = true;        // slipp styringen gjennom. false = alt er sluppet
//   onChange({left,right,jump}) // bare når noe endrer seg
//   onDevice('touch' | 'keys')  // hva spilleren brukte nå
//
// Berøring: hele venstre side styrer retning og hele høyre side er hopp, ikke bare selve knappene.
// Fingeren kan gli mellom venstre og høyre. Alt regnes ut på nytt fra listen over fingre som er
// på skjermen (event.touches), så en finger som forsvinner uten beskjed kan ikke bli hengende.

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump',
};
const NOT_PAD = '.hud button, .scores, .swap, .overlay, .rotate, .toast';
export const isTyping = (el) => !!el?.closest?.('input, select, textarea');

export function createInput(area, { onChange, onDevice } = {}) {
  const pad = Object.fromEntries(['left', 'right', 'jump'].map((k) => [k, area.querySelector(`.pad__btn--${k}`)]));
  const keys = new Set();
  const fingers = new Map(); // id -> { jump, x }
  let mouse = null;
  let split = 0; // skillet mellom venstre og høyre
  let active = false;
  let now = { left: false, right: false, jump: false };

  function update() {
    const next = { left: false, right: false, jump: false };
    if (active) {
      for (const code of keys) next[KEYS[code]] = true;
      for (const f of fingers.values()) next[f.jump ? 'jump' : f.x < split ? 'left' : 'right'] = true;
      if (mouse) next[mouse] = true;
    }
    if (['left', 'right', 'jump'].every((k) => next[k] === now[k])) return;
    now = next;
    for (const k in pad) pad[k]?.classList.toggle('is-down', now[k]);
    onChange?.({ ...now });
  }

  function onTouch(e) {
    if (e.type === 'touchstart') {
      if (e.target.closest?.(NOT_PAD)) return;
      onDevice?.('touch'); // viser knappene, så de kan måles
      const [l, r, j] = [pad.left, pad.right, pad.jump].map((b) => b.getBoundingClientRect());
      split = (l.right + r.left) / 2;
      const middle = (r.right + j.left) / 2;
      for (const t of e.changedTouches) fingers.set(t.identifier, { jump: t.clientX > middle, x: t.clientX });
    }
    // Ingen rulling, zoom, lupe eller etterlignede museklikk. Fingre på de andre knappene er ikke våre.
    if (e.cancelable && Array.from(e.changedTouches).some((t) => fingers.has(t.identifier))) e.preventDefault();
    const down = new Map(Array.from(e.touches, (t) => [t.identifier, t]));
    for (const [id, f] of fingers) {
      const t = down.get(id);
      if (t) f.x = t.clientX;
      else fingers.delete(id);
    }
    update();
  }
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) area.addEventListener(type, onTouch, { passive: false });

  for (const k in pad) pad[k]?.addEventListener('mousedown', (e) => { e.preventDefault(); mouse = k; update(); });
  addEventListener('mouseup', () => { mouse = null; update(); });
  area.addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    keys.add(e.code);
    if (active) {
      e.preventDefault(); // siden skal ikke rulle, og mellomrom skal ikke trykke på en knapp
      if (!e.repeat) onDevice?.('keys');
    }
    update();
  });
  addEventListener('keyup', (e) => {
    if (e.key === 'Meta') keys.clear(); // Mac melder ikke fra om taster som slippes mens Cmd er nede
    keys.delete(e.code);
    if (active && KEYS[e.code] && !isTyping(e.target)) e.preventDefault();
    update();
  });

  function reset() {
    keys.clear();
    fingers.clear();
    mouse = null;
    update();
  }
  addEventListener('blur', reset);
  addEventListener('pagehide', reset);
  document.addEventListener('visibilitychange', () => document.hidden && reset());

  return {
    get now() { return now; },
    get active() { return active; },
    set active(v) { active = !!v; update(); },
    reset,
  };
}
