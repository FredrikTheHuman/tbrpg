/**
 * Henting av 3D-modeller og lyskart (.glb, .exr).
 *
 * Noen nettsteder deler bare ut kjente filtyper. Bygget «npm run build:lenke» legger derfor de samme dataene i JSON-filer
 * (`rom.glb.json` med feltene `filtype` og `base64`), og her pakkes de ut igjen. I vanlig bygg og utvikling leses filene rett fram.
 */
import { DefaultLoadingManager } from 'three';

const PAKKET = import.meta.env.MODE === 'lenke';

export async function lastFra<T>(sti: string, last: (url: string) => Promise<T>): Promise<T> {
  if (!PAKKET) return last(sti);
  const navn = sti + '.json';
  DefaultLoadingManager.itemStart(navn);
  try {
    const svar = await fetch(navn);
    if (!svar.ok) throw new Error(`${navn}: ${svar.status}`);
    const { base64 } = (await svar.json()) as { base64: string };
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))]));
    try { return await last(url); } finally { URL.revokeObjectURL(url); }
  } finally { DefaultLoadingManager.itemEnd(navn); }
}
