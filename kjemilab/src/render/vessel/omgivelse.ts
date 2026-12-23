/**
 * Rommets lys slik glasset trenger det: skarpt kubekart med mipmaps, SH-irradians og en tabell med
 * lysretninger trukket etter bidraget til benkeplatens belysning (til skygge og kaustikk).
 */
import {
  Matrix4, Vector2, DataTexture, DataUtils, EquirectangularReflectionMapping, FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RGBAFormat, Vector3, Vector4,
  WebGLCubeRenderTarget, type Matrix3, type PointLight, type Texture, type WebGLRenderer,
} from 'three';

const tomKube = new WebGLCubeRenderTarget(1);
/** Delte uniforms i alle beholdermaterialer. Pipelinen setter bilde, dybde og kamera. */
export const FELLES = {
  uKube: { value: tomKube.texture as Texture },
  uSH: { value: Array.from({ length: 9 }, () => new Vector3()) },
  uOpptak: { value: new Vector3(0, 0.25, 0) },
  uBoksMin: { value: new Vector3(-4, 0, -4) },
  uBoksMaks: { value: new Vector3(4, 2.2, 4) },
  uBenk: { value: new Vector4(-1.1, 1.1, -0.4, 0.45) },
  uKubePix: { value: 512 / 1.57 },
  uMiljoStyrke: { value: 1 },
  /** Benkens farge der panoramaet ikke viser den. w = 1: bruk denne for stråler som treffer benken utenfor bildet. */
  uBenkF: { value: new Vector4(0, 0, 0, 0) },
  uRetninger: { value: null as Texture | null },
  /** Kopi av bildet bak beholderen (med mipmaps) og dybden som hører til. */
  uBak: { value: null as Texture | null },
  uDybde: { value: null as Texture | null },
  uVP: { value: new Matrix4() },
  uNF: { value: new Vector2(0.02, 20) },
};

export interface OmgivelseValg {
  /** Der panoramaet er tatt fra, i meter. */
  opptak?: Vector3;
  /** Rommets vegger, gulv (benkehøyde y = 0) og tak for parallaksekorrigering. */
  boks?: { min: Vector3; maks: Vector3 };
  /** Benkeplatens utstrekning: xMin, xMaks, zMin, zMaks. */
  benk?: [number, number, number, number];
  /** Benkens albedo når panoramaet er tatt uten benken i bildet. */
  benkfarge?: [number, number, number];
  styrke?: number;
  kubestorrelse?: number;
}

/**
 * Lyset på benken trekkes etter radians^RETTET i stedet for radians. Vinduene teller da mer enn tak og vegger, og skyggene får
 * retning slik de har på et fotografi tatt nær vinduet. Summen av lyset på benken er den samme.
 */
export const RETTET = 1.9;

/** Leser lineær radians fra et ekvirektangulært kart i halv- eller flyttall. */
export function leser(t: DataTexture): (u: number, v: number, ut: Vector3) => void {
  const { data, width: w, height: h } = t.image as unknown as { data: Float32Array | Uint16Array; width: number; height: number };
  const halv = t.type === HalfFloatType, n = data.length / (w * h);
  return (u, v, ut) => {
    const i = (Math.min(h - 1, Math.floor(v * h)) * w + (Math.floor(u * w) % w)) * n;
    halv ? ut.set(DataUtils.fromHalfFloat(data[i]), DataUtils.fromHalfFloat(data[i + 1]), DataUtils.fromHalfFloat(data[i + 2])) : ut.set(data[i], data[i + 1], data[i + 2]);
  };
}

const _l = new Vector3();
/**
 * Legger lyset fra flammer, pærer og andre lyspunkter til romlyset rundt ett kar, så streker, etikett og grumsete væske blir belyst som alt annet på benken.
 * `sh` er karets egen utgave av uSH. Høyden er karets, og lyset regnes som snittet over den. Lys som står inne i karet, er med i væsken selv.
 */
export function belysKar(sh: Vector3[], lys: readonly PointLight[], iKar: Matrix4, rot: Matrix3, radius: number, hoyde: number) {
  for (let b = 0; b < 9; b++) sh[b].copy(FELLES.uSH.value[b]);
  for (const l of lys) {
    if (l.intensity < 1e-5) continue;
    _l.setFromMatrixPosition(l.matrixWorld).applyMatrix4(iKar); const r = Math.hypot(_l.x, _l.z), y0 = -_l.y, y1 = hoyde - _l.y; if (r < radius && y0 < 0 && y1 > 0) continue;
    const a = Math.max(r, radius, 0.02), E = (l.intensity * (Math.atan(y1 / a) - Math.atan(y0 / a))) / (a * hoyde); // snittet av 1/avstand² oppover karet
    _l.y -= Math.min(hoyde, Math.max(0, _l.y)); const { x, y, z } = _l.normalize().applyMatrix3(rot), Y = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
    // Vektene gjør lyset til ((1 + cos v) / 2)², som aldri blir negativt. Uten dem ville baksiden av et glass ved en rødlig pære mistet rødt og blitt turkis.
    for (let b = 0; b < 9; b++) { const w = E * Y[b] * (b === 0 ? 4 / 3 : b < 4 ? 1 : 8 / 15); sh[b].x += l.color.r * w; sh[b].y += l.color.g * w; sh[b].z += l.color.b * w; }
  }
}

/** kart: ekvirektangulært HDR-bilde (HDRLoader/EXRLoader), med data på CPU. */
export function settOmgivelse(r: WebGLRenderer, kart: DataTexture, o: OmgivelseValg = {}) {
  const styrke = o.styrke ?? 1, F = FELLES;
  F.uMiljoStyrke.value = styrke;
  if (o.opptak) F.uOpptak.value.copy(o.opptak);
  if (o.boks) { F.uBoksMin.value.copy(o.boks.min); F.uBoksMaks.value.copy(o.boks.maks); }
  if (o.benk) F.uBenk.value.set(...o.benk);
  F.uBenkF.value.set(...(o.benkfarge ?? [0, 0, 0]), o.benkfarge ? 1 : 0);
  kart.mapping = EquirectangularReflectionMapping;
  const les = leser(kart), flip = kart.flipY, W = 256, H = 128, c = new Vector3(), sh = F.uSH.value.map((v) => v.set(0, 0, 0));
  // SH-projeksjon og fordelingsfunksjon for cosinusvektet innstråling mot benken, på et grovt rutenett.
  const cdf = new Float64Array(W * H), midt = (kart.image as { height: number }).height / H, under = Math.max(1, Math.round(midt / 2));
  let sum = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = (j + 0.5) / H, th = Math.PI * v, fi = ((i + 0.5) / W - 0.5) * 2 * Math.PI, y = Math.cos(th), st = Math.sin(th), x = st * Math.cos(fi), z = st * Math.sin(fi);
    let R = 0, G = 0, B = 0;
    for (let q = 0; q < under; q++) for (let p = 0; p < under; p++) { const vv = (j + (q + 0.5) / under) / H; les((i + (p + 0.5) / under) / W, flip ? 1 - vv : vv, c); R += c.x; G += c.y; B += c.z; }
    const k = styrke / (under * under), dw = ((2 * Math.PI) / W) * (Math.PI / H) * st; R *= k; G *= k; B *= k;
    const Y = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
    for (let b = 0; b < 9; b++) { sh[b].x += R * Y[b] * dw; sh[b].y += G * Y[b] * dw; sh[b].z += B * Y[b] * dw; }
    if (y > 0.05) sum += Math.pow(Math.max(0, 0.2126 * R + 0.7152 * G + 0.0722 * B), RETTET) * dw * y;
    cdf[j * W + i] = sum;
  }
  const M = 64, d = new Float32Array(M * M * 4);
  let k = 0;
  for (let s = 0; s < M * M; s++) {
    const m = ((s + 0.5) / (M * M)) * sum; while (k < W * H - 1 && cdf[k] < m) k++;
    const a = (Math.sin(s * 12.9898) * 43758.5453) % 1, b = (Math.sin(s * 78.233) * 12543.123) % 1;
    const v = (Math.floor(k / W) + Math.abs(a)) / H, u = ((k % W) + Math.abs(b)) / W, th = Math.PI * v, fi = (u - 0.5) * 2 * Math.PI;
    d.set([Math.sin(th) * Math.cos(fi), Math.max(0.05, Math.cos(th)), Math.sin(th) * Math.sin(fi), 1], s * 4);
  }
  F.uRetninger.value?.dispose();
  const t = new DataTexture(d, M, M, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true; F.uRetninger.value = t;

  const N = o.kubestorrelse ?? 512, kube = new WebGLCubeRenderTarget(N, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  const tm = r.toneMapping; r.toneMapping = 0; kart.minFilter = LinearMipmapLinearFilter; kart.generateMipmaps = true;
  kube.fromEquirectangularTexture(r, kart); r.toneMapping = tm; r.setRenderTarget(null);
  if (F.uKube.value !== tomKube.texture) (F.uKube.value as Texture & { renderTarget?: { dispose(): void } }).renderTarget?.dispose();
  F.uKube.value = kube.texture; F.uKubePix.value = N / 1.57;
  return kube;
}
