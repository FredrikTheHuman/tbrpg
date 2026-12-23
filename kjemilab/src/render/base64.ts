/** Base64 til byte. Nettleserens egen dekoder når den finnes, ellers en enkel løkke. `Uint8Array.from` med funksjon er 30 ganger tregere. */
export function fraBase64(s: string): Uint8Array<ArrayBuffer> {
  const innebygd = (Uint8Array as unknown as { fromBase64?: (s: string) => Uint8Array<ArrayBuffer> }).fromBase64; if (innebygd) return innebygd.call(Uint8Array, s);
  const b = atob(s), ut = new Uint8Array(b.length); for (let i = 0; i < ut.length; i++) ut[i] = b.charCodeAt(i); return ut;
}

/** Innholdet i en fil, eller i JSON-utgaven av den (se hent.ts). */
export async function hentBuffer(url: string, pakket: boolean): Promise<ArrayBuffer> {
  const svar = await fetch(url); if (!svar.ok) throw new Error(`${url}: ${svar.status}`);
  return pakket ? fraBase64(((await svar.json()) as { base64: string }).base64).buffer : svar.arrayBuffer();
}
