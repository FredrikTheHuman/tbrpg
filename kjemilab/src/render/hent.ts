/**
 * Henting av 3D-modeller og lyskart (.glb, .exr).
 *
 * Noen nettsteder deler bare ut kjente filtyper. Bygget «npm run build:lenke» legger derfor de samme dataene i JSON-filer
 * (`rom.glb.json` med feltene `filtype` og `base64`), og her pakkes de ut igjen. I vanlig bygg og utvikling leses filene rett fram.
 */
import { DefaultLoadingManager, type DataTexture, type DataTextureLoaderTexData } from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { filvekt } from '../ui/ventetid.ts';
import { fraBase64, hentBuffer } from './base64.ts';
import type { Lyskartsvar } from './exr-arbeider.ts';

const PAKKET = import.meta.env.MODE === 'lenke';

export async function lastFra<T>(sti: string, last: (url: string) => Promise<T>): Promise<T> {
  if (!PAKKET) return last(sti);
  const navn = sti + '.json';
  DefaultLoadingManager.itemStart(navn);
  try {
    const svar = await fetch(navn);
    if (!svar.ok) throw new Error(`${navn}: ${svar.status}`);
    const { base64 } = (await svar.json()) as { base64: string };
    const url = URL.createObjectURL(new Blob([fraBase64(base64)]));
    try { return await last(url); } finally { URL.revokeObjectURL(url); }
  } finally { DefaultLoadingManager.itemEnd(navn); }
}

/** Tråder som pakker ut lyskart. Tom liste når nettleseren ikke tillater dem; da pakkes kartene ut på hovedtråden. */
let traader: { w: Worker; /** Arbeidet den har fått til nå. */ ute: number }[] | null = null, nr = 0; const venter = new Map<number, { ja: (d: DataTextureLoaderTexData) => void; nei: (e: unknown) => void; hos: Worker }>();
function traad() {
  if (!traader) {
    traader = []; const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    try {
      for (let i = 0; i < n; i++) {
        const w = new Worker(new URL('./exr-arbeider.ts', import.meta.url), { type: 'module' }), t = { w, ute: 0 };
        w.onmessage = (e: MessageEvent<Lyskartsvar>) => { const v = venter.get(e.data.nr); if (!v) return; venter.delete(e.data.nr); e.data.data ? v.ja(e.data.data as DataTextureLoaderTexData) : v.nei(new Error(e.data.feil)); };
        w.onerror = () => { traader = traader!.filter((x) => x !== t); for (const [k, v] of venter) if (v.hos === w) { venter.delete(k); v.nei(new Error('tråden kom ikke i gang')); } };
        traader.push(t);
      }
    } catch { /* ikke lov her */ }
  }
  return traader.length ? traader.reduce((a, b) => (b.ute < a.ute ? b : a)) : null;
}
/** Et lyskart (.exr) som tekstur. */
export async function lastLyskart(sti: string): Promise<DataTexture> {
  const url = new URL(PAKKET ? sti + '.json' : sti, document.baseURI).href, l = new EXRLoader(), t = traad();
  DefaultLoadingManager.itemStart(url);
  try {
    let d: DataTextureLoaderTexData | null = null;
    if (t) try { t.ute += filvekt(url); d = await new Promise<DataTextureLoaderTexData>((ja, nei) => { const k = nr++; venter.set(k, { ja, nei, hos: t.w }); t.w.postMessage({ nr: k, url, pakket: PAKKET }); }); } catch { /* prøves på hovedtråden */ }
    d ??= l.parse(await hentBuffer(url, PAKKET)); l.parse = () => d!; return l.createDataTexture(new ArrayBuffer(0));
  } finally { DefaultLoadingManager.itemEnd(url); }
}
/** Trådene trengs ikke når rommet er på plass. */
export function slippTraader() { traader?.forEach((t) => t.w.terminate()); traader = null; }
