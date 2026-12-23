/** Omgivelsen til glass og væske mens lyset i rommet slukkes eller tennes. Uten denne ble glasset svart med det samme, mens rommet ennå var lyst. */
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RepeatWrapping, RGBAFormat } from 'three';

/** Blanding av to HDR-panoramaer (HalfFloat, RGBA) i lav oppløsning. s = 0 gir a, og s = 1 gir b. */
export function blandKart(a: DataTexture, b: DataTexture, s: number, W = 256): DataTexture {
  const ia = a.image as { data: Uint16Array; width: number; height: number }, ib = b.image as { data: Uint16Array; width: number; height: number }, H = W / 2, ut = new Uint16Array(W * H * 4), en = DataUtils.toHalfFloat(1), fra = DataUtils.fromHalfFloat;
  const snitt = (I: typeof ia, x: number, y: number, c: number) => { // fire prøver i ruta er nok når bildet bare vises et øyeblikk
    const n = I.width / W, x0 = Math.floor((x + 0.25) * n), x1 = Math.floor((x + 0.75) * n), y0 = Math.floor((y + 0.25) * n), y1 = Math.floor((y + 0.75) * n), D = I.data, w = I.width;
    return (fra(D[(y0 * w + x0) * 4 + c]) + fra(D[(y0 * w + x1) * 4 + c]) + fra(D[(y1 * w + x0) * 4 + c]) + fra(D[(y1 * w + x1) * 4 + c])) / 4;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; for (let c = 0; c < 3; c++) ut[k + c] = DataUtils.toHalfFloat(Math.min(65000, snitt(ia, x, y, c) * (1 - s) + snitt(ib, x, y, c) * s)); ut[k + 3] = en; }
  const t = new DataTexture(ut, W, H, RGBAFormat, HalfFloatType); t.colorSpace = a.colorSpace; t.flipY = a.flipY; t.mapping = a.mapping; t.wrapS = RepeatWrapping; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t;
}
