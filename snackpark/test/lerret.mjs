// Et lerret som ikke tegner, men skriver ned alt som blir bedt om. Er to nedtegnelser like, er bildene like.
// Kalles før js/render.js hentes. logg.start() tømmer, logg.slutt() gir teksten.
import assert from 'node:assert/strict';
export const logg = { linjer: null, start() { this.linjer = []; }, slutt() { const t = this.linjer.join('\n'); this.linjer = null; return t; } };
const grad = { addColorStop(...a) { logg.linjer?.push('stopp ' + a); } }, vis = v => (v && v.nr ? '#' + v.nr : typeof v === 'object' && v ? '*' : typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
let nr = 0, baner = 0;
export function lerret() {
  const c = { width: 844, height: 390, style: {}, getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, width: 844, height: 390 }) };
  const base = { canvas: c, getTransform: () => ({ a: 1, b: 0 }), measureText: s => ({ width: String(s).length * 8, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 }), createLinearGradient: () => grad, createRadialGradient: () => grad, createPattern: () => ({ setTransform() {} }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
  let hash = 7; const say = t => { for (let i = 0; i < t.length; i++) hash = Math.imul(hash ^ t.charCodeAt(i), 16777619); logg.linjer?.push(t); };
  Object.defineProperty(c, 'nr', { get: () => 'c' + (hash >>> 0).toString(36) + c.width + 'x' + c.height });                 // et bilde kjennes igjen på det som er tegnet i det
  const ctx = new Proxy(base, {
    get(o, k) { if (typeof k === 'symbol' || k === 'canvas') return o[k]; if (k in o && typeof o[k] !== 'function') return o[k]; const f = o[k]; return (...a) => { for (const v of a) if (typeof v === 'number') assert(Number.isFinite(v), `${k}(${a})`); if (!f) say(k + ' ' + a.map(vis)); return f ? f(...a) : undefined; }; },
    set(o, k, v) { o[k] = v; if (k !== 'canvas') say(k + '=' + vis(v)); return true; },
  });
  c.getContext = () => ctx; return c;
}
globalThis.document = { createElement: lerret, documentElement: {}, body: { classList: { contains: () => false } } };
globalThis.window = globalThis; globalThis.innerWidth = 844; globalThis.innerHeight = 390; globalThis.devicePixelRatio = 1;
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '0' });
globalThis.Path2D = class { constructor() { let h = 7; const p = new Proxy({}, { get: (o, k) => (k === 'nr' ? 'p' + (h >>> 0).toString(36) : typeof k === 'symbol' ? undefined : (...a) => { const t = k + a.map(vis); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); }) }); baner++; return p; } };
// Tegnerens tilfeldighet, lik hver gang
export function fast(seed = 1) { let a = seed; Math.random = () => { a = Math.imul(a ^ a >>> 15, a | 1) + 0x6D2B79F5 | 0; return (a >>> 0) / 4294967296; }; }
