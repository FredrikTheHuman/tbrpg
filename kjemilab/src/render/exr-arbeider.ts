/** Henter og pakker ut lyskart (.exr) i en egen tråd. Det er flere sekunders regning, og på hovedtråden ville bildet stått stille så lenge. */
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { hentBuffer } from './base64.ts';

export interface Lyskartsvar { nr: number; feil?: string; data?: Record<string, unknown> }
const meg = self as unknown as { onmessage: ((e: MessageEvent<{ nr: number; url: string; pakket: boolean }>) => void) | null; postMessage(m: Lyskartsvar, flytt?: Transferable[]): void };

meg.onmessage = async ({ data: { nr, url, pakket } }) => {
  try {
    const { header: _ikke, ...d } = new EXRLoader().parse(await hentBuffer(url, pakket)) as unknown as { header: unknown; data: Uint16Array<ArrayBuffer> };
    meg.postMessage({ nr, data: d }, [d.data.buffer]);
  } catch (e) { meg.postMessage({ nr, feil: String(e) }); }
};
