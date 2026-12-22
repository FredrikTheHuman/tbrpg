// Byggeklossene for brettene i verden 2. x og y er i ruter på 40 px, y vokser nedover, og tider er i tikk (60 i sekundet).
// De vanlige (ground, button, gate ...) gjør det samme som i levels.js. De slemme svarer til js/hazards.js.
// more: alt som ikke har en plass i navnet på byggeklossen, i piksler og tikk rett fra hazards.js.
// Soner (near, zone, run, remains) lages med area(), så de også er i ruter.
export const T = 40;
const px = v => Math.round(v * T);
export const by = (n, ...v) => v[Math.min(n, v.length) - 1];   // by(n, for1, for2, for3, ...)
export const box = (kind, x, y, w, h) => ({ x: px(x), y: px(y), w: px(w), h: px(h), kind });
export const area = (x, y, w, h) => ({ x: px(x), y: px(y), w: px(w), h: px(h) });
export const ground = (x, y, w, H) => box('ground', x, y, w, H - y);
export const brick = (x, y, w, h) => box('brick', x, y, w, h);
export const thin = (x, y, w) => box('thin', x, y, w, 0.4);
export const choco = (x, y, w, H) => box('choco', x, y, w, H - y);
export const button = (id, color, x, y, more) => ({ id, type: 'button', color, x: px(x) - 20, y: px(y) - 8, w: 40, h: 8, ...more });   // sentrert på x
export const row = (id, color, xs, y, k = xs.length) => xs.slice(0, k).map((x, i) => button(id + i, color, x, y));
export const gate = (id, color, x, y, w, h, more) => ({ id, type: 'gate', color, ...area(x, y, w, h), ...more });
export const bridge = (id, color, x, y, w, more) => gate(id, color, x, y, w, 0.5, { mode: 'bridge', ...more });
export const mover = (id, x, y, w, tx, ty, more) => ({ id, type: 'mover', color: YEL, x: px(x), y: px(y), w: px(w), h: 16, tx: px(tx), ty: px(ty), speed: 85, pause: 60, ...more });
// Sjekkpunkt: man starter i (x, y), og det gjelder for alle når noen står på fast grunn mellom x0 og x1.
export const cp = (x, y, x0, x1, y0 = -99, y1 = y + 1) => ({ x: px(x), y: px(y - 1), x0: px(x0), x1: px(x1), y0: px(y0), y1: px(y1) });
export const key = (x, y, more) => ({ x: px(x) - 14, y: px(y) - 34, ...more });
export const door = (x, y, more) => ({ ...at(x, y), w: 60, h: 80, ...more });
export const at = (x, y) => ({ x: px(x), y: px(y - 2) });       // en dør som står på gulvet y: også stedene den flykter til
export const sign = (x, y, text) => ({ x: px(x), y: px(y), text });   // foten av skiltet. | foran et ord gir ny linje der
export const RED = '#E5322D', TEAL = '#1F9E9A', PINK = '#FF8FA3', YEL = '#FFC531', BLUE = '#2F7FE0', GREEN = '#27A35A';

// ---------- det slemme ----------
// Pigger på gulvet y (eller i taket y med dir 'down'). len: hvor mange ruter bredt, 0.5 rute høye.
export const spikes = (id, x, y, len, more = {}) => ({ id, type: 'spike', ...area(x, more.dir === 'down' ? y : y - 0.5, len, 0.5), ...more });
// Pigger på en vegg ved x. dir 'left' peker mot venstre ut fra en vegg som begynner i x, 'right' mot høyre.
export const wallSpikes = (id, x, y, len, dir, more) => ({ id, type: 'spike', dir, ...area(dir === 'left' ? x - 0.5 : x, y, 0.5, len), ...more });
export const crumble = (id, x, y, w, more) => ({ id, type: 'crumble', ...area(x, y, w, 0.5), ...more });
export const fake = (id, x, y, w, more) => crumble(id, x, y, w, { fake: true, ...more });
export const crusher = (skin, id, x, y, w, h, drop, more) => ({ id, type: 'crusher', skin, ...area(x, y, w, h), drop: px(drop), ...more });
export const hammer = (id, x, y, drop, more) => crusher('hammer', id, x, y, 2.4, 1.6, drop, more);
export const pinner = (id, x, y, drop, more) => crusher('pinner', id, x, y, 1.4, 4, drop, more);
export const istapp = (id, x, y, drop, more) => crusher('istapp', id, x, y, 0.8, 1.6, drop, { warn: 24, back: 90, ...more });
export const belt = (id, x, y, w, v, more) => ({ id, type: 'belt', v, ...area(x, y, w, 1), ...more });
export const shot = (id, x, y, dir, more) => ({ id, type: 'shot', skin: 'ert', dir, ...area(x, y, 1, 1), ...more });
export const pad = (id, x, y, more) => ({ id, type: 'pad', ...area(x, y - 0.4, 1.6, 0.4), ...more });
// Riskula ruller på gulvet y fra x til tx. Tidevannet stiger fra y til ty og dekker bredden w.
export const ball = (id, x, y, tx, more = {}) => { const d = more.size || 3; return { id, type: 'chaser', skin: 'ball', ...area(x, y - d, d, d), tx: px(tx), ...more }; };
export const tide = (id, x, y, w, ty, more) => ({ id, type: 'chaser', skin: 'tide', speed: 40, ...area(x, y, w, y - ty + 2), ty: px(ty), ...more });
export const mimic = (id, x, y, more) => ({ id, type: 'mimic', ...at(x, y), w: 60, h: 80, ...more });
