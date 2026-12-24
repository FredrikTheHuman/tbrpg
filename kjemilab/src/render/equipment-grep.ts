/** Små ting man griper til med hendene, og verneskjoldet. De er bygd her og ikke hentet fra en GLB: tusj, sandpapir, tørkepapir, glassplate, dott og skjold. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CustomBlending, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, IcosahedronGeometry, LatheGeometry, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RepeatWrapping, ShaderMaterial, Shape,
  SRGBColorSpace, Vector2, Vector3, Vector4, type Material, type Object3D,
} from 'three';
import { DOTT, SKJERM } from '../lab/catalog-fag.ts';
import { utstyrsglass } from './equipment-glass.ts';
import type { Kontekst, Tilstand, UtstyrInstans } from './equipment.ts';
import { METALL } from './equipment-elektrode.ts';
import { FELLES } from './vessel/omgivelse.ts';

/** Glasset i pipelinen, som i equipment.ts, og det som bare legges oppå bildet. */
const GLASSLAG = 1, EFFEKTLAG = 2;

export const BYGDE = ['tusj', 'sandpapir', 'torkepapir', 'glassplate', 'bomullsdott', 'verneskjold_plate'] as const;
export const erBygd = (m: string): boolean => (BYGDE as readonly string[]).includes(m);

const slump = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lager = new Map<string, CanvasTexture>();
/** Et bilde som tegnes én gang og deles av alle eksemplarene. */
function bilde(navn: string, b: number, h: number, tegn: (c: CanvasRenderingContext2D, b: number, h: number) => void, gjenta = false, rom: string = SRGBColorSpace): CanvasTexture {
  let t = lager.get(navn); if (t) return t;
  const l = document.createElement('canvas'); l.width = b; l.height = h; tegn(l.getContext('2d', { willReadFrequently: true })!, b, h);
  t = new CanvasTexture(l); t.colorSpace = rom; t.anisotropy = 8; if (gjenta) t.wrapS = t.wrapT = RepeatWrapping; lager.set(navn, t); return t;
}
const korn = (c: CanvasRenderingContext2D, b: number, h: number, styrke: number, fro = 1) => { const d = c.getImageData(0, 0, b, h); for (let i = 0; i < b * h; i++) { const s = 1 + styrke * (slump(i * 1.37 + fro) - 0.5); for (let k = 0; k < 3; k++) d.data[i * 4 + k] = Math.min(255, d.data[i * 4 + k] * s); } c.putImageData(d, 0, 0); };
const std = (v: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial(v);

/** Tusjen: tuppen i origo og skaftet mot +y. Hetta sitter bakpå mens det skrives. */
function tusj(g: Group): (s: Tilstand) => void {
  const plast = std({ name: 'tusjplast', color: 0x101215, roughness: 0.34 }), filt = std({ name: 'tusjfilt', color: 0x050506, roughness: 0.95 });
  const etikett = std({ name: 'tusjetikett', roughness: 0.42, map: bilde('tusj', 512, 256, (c, b, h) => {
    c.fillStyle = '#e6e9ea'; c.fillRect(0, 0, b, h); c.fillStyle = '#15181c'; c.fillRect(0, 0, b, 26); c.fillRect(0, h - 26, b, 26); c.fillStyle = '#1d4f91'; c.fillRect(0, 34, b, 8);
    for (const x of [b * 0.25, b * 0.75]) { c.save(); c.translate(x, h / 2 + 6); c.fillStyle = '#15181c'; c.textAlign = 'center'; c.font = '700 40px Arial, sans-serif'; c.fillText('VANNFAST', 0, -8); c.font = '400 27px Arial, sans-serif'; c.fillText('svart · 1 mm', 0, 30); c.restore(); }
  }) });
  const p = (l: [number, number][]) => l.map(([r, y]) => new Vector2(r * 1e-3, y * 1e-3));
  const kropp = new Mesh(new LatheGeometry(p([[0.9, 5.5], [1.7, 6], [2.3, 12], [4.2, 17], [4.8, 19], [4.9, 34], [5.6, 36], [5.6, 130], [5.2, 132.4], [0, 132.8]]), 28), plast), nib = new Mesh(new LatheGeometry(p([[0, 0], [0.45, 0.1], [0.62, 0.8], [0.9, 2.6], [0.95, 8]]), 14), filt);
  const lapp = new Mesh(new CylinderGeometry(0.00566, 0.00566, 0.062, 28, 1, true), etikett); lapp.position.y = 0.078; const hette = new Mesh(new LatheGeometry(p([[0, -1.6], [4.6, -1.2], [5.3, 0], [5.95, 37], [5.95, 38], [5.4, 38]]), 28), plast), klips = new Mesh(new BoxGeometry(0.0026, 0.03, 0.0013), plast); klips.position.set(0, 0.022, 0.0068); hette.add(klips);
  g.add(kropp, nib, lapp, hette); return (s) => { hette.position.y = s.apen ? 0.1335 : 0; hette.rotation.x = 0; if (s.apen) hette.scale.y = -1; else hette.scale.y = 1; };
}

/** Et lite, bøyd ark: xz er flaten, y er opp. */
function flak(b: number, d: number, n: number, m: number, y: (x: number, z: number) => number): PlaneGeometry { const g = new PlaneGeometry(b, d, n, m); g.rotateX(-Math.PI / 2); const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) P.setY(i, y(P.getX(i), P.getZ(i))); g.computeVertexNormals(); return g; }

function sandpapir(g: Group): void {
  const t = bilde('sandpapir', 256, 256, (c, b, h) => { c.fillStyle = '#3c3a38'; c.fillRect(0, 0, b, h); korn(c, b, h, 1.1); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(210,205,196,${0.12 + 0.4 * slump(i)})`; c.fillRect(slump(i + 0.3) * b, slump(i + 0.7) * h, 1.2, 1.2); } }, true), k = t.clone(); k.repeat.set(3, 1.8); k.needsUpdate = true;
  const korna = std({ name: 'sandkorn', map: k, roughness: 0.78 }), bak = std({ name: 'sandbakside', color: new Color(0.42, 0.29, 0.17), roughness: 0.9 });
  const y = (x: number, z: number) => 0.0012 + 0.9 * Math.max(0, x - 0.016) ** 1.5 + 0.25 * Math.max(0, -x - 0.02) ** 1.4 + 0.0004 * Math.sin(z * 160), topp = new Mesh(flak(0.052, 0.03, 26, 8, y), korna), under = new Mesh(flak(0.052, 0.03, 26, 8, (x, z) => y(x, z) - 0.0004), bak);
  bak.side = DoubleSide; g.add(topp, under);
}

function torkepapir(g: Group): (s: Tilstand) => void {
  const t = bilde('torkepapir', 256, 192, (c, b, h) => { c.fillStyle = '#f3f3f1'; c.fillRect(0, 0, b, h); for (let j = 0; j < 24; j++) for (let i = 0; i < 32; i++) { const x = i * 8 + (j % 2) * 4, y = j * 8; c.fillStyle = 'rgba(120,124,130,0.20)'; c.beginPath(); c.arc(x + 0.7, y + 0.8, 1.7, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(x, y, 1.4, 0, 7); c.fill(); } korn(c, b, h, 0.05); });
  const m = std({ name: 'torkepapir', map: t, roughness: 0.97, side: DoubleSide }), bolge = (f: number, a: number) => (x: number, z: number) => a + 0.0009 * Math.sin(x * 120 + f) * Math.cos(z * 90 + f * 2) + 0.0006 * Math.sin((x + z) * 210 + f);
  const lag = [0.0004, 0.0016, 0.0028, 0.0041].map((y, i) => new Mesh(flak(0.062 - 0.002 * (i % 2), 0.046 - 0.0015 * ((i + 1) % 2), 22, 16, bolge(i * 1.7, y)), m)); g.add(...lag);
  // Det som smitter av, sitter på begge sidene av flaten som har vært mot metallet.
  const smuss = std({ name: 'flekk', transparent: true, depthWrite: false, roughness: 0.9, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, alphaMap: bilde('gnidd', 128, 96, (c, b, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, b, h); for (let i = 0; i < 260; i++) { const x = b * (0.5 + 0.38 * (slump(i) - 0.5) * 2 * (0.4 + 0.6 * slump(i + 9))), y = h * (0.5 + 0.22 * (slump(i + 3) - 0.5) * 2); c.strokeStyle = `rgba(255,255,255,${0.1 + 0.35 * slump(i + 5)})`; c.lineWidth = 1 + 3 * slump(i + 7); c.beginPath(); c.moveTo(x - 9 * slump(i + 11), y); c.lineTo(x + 9 * slump(i + 13), y + 3 * (slump(i + 17) - 0.5)); c.stroke(); } }) });
  const under = new Mesh(flak(0.058, 0.043, 22, 16, (x, z) => bolge(0, 0.0004)(x, z) - 0.00025), smuss), over = new Mesh(flak(0.058, 0.043, 22, 16, (x, z) => bolge(5.1, 0.0041)(x, z) + 0.00025), smuss); under.visible = over.visible = false; under.renderOrder = over.renderOrder = 1; g.add(under, over);
  return (s) => { const f = s.flekk as string | null | undefined, a = f ? Math.min(1, (s.mengde as number) ?? 1) : 0; under.visible = a > 0.02; if (!f) return; const c = METALL[f]?.[0] ?? [0.1, 0.08, 0.07]; smuss.color.setRGB(c[0] * 0.42, c[1] * 0.3, c[2] * 0.26); smuss.opacity = 0.95 * a; };
}

function glassplate(g: Group): void { const m = utstyrsglass({ bryt: true }), kant = utstyrsglass({ farge: new Color(0.35, 0.72, 0.6), matt: 0.55 }), p = new Mesh(new CylinderGeometry(0.03, 0.03, 0.0016, 48, 1, false), [kant, m, m]); p.layers.set(GLASSLAG); p.renderOrder = 2; g.add(p); }

/** Dotten: en ujevn propp av løse fibrer. Nederst i origo, med det meste nede i åpningen. */
function bomullsdott(g: Group, k: Kontekst, ull: boolean): (k: Kontekst) => void {
  const farge = ull ? new Color(0.9, 0.92, 0.88) : new Color(0.95, 0.945, 0.93), m = std({ name: 'bomull', color: farge, roughness: 1, emissive: farge, emissiveIntensity: 0.05 }), H = DOTT.ned + DOTT.opp;
  const geo = new IcosahedronGeometry(1, 5), P = geo.getAttribute('position'), v = new Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = 0.05 * Math.sin(v.x * 7 + 1) * Math.cos(v.y * 6 + v.z * 5) + 0.035 * Math.sin(v.z * 13 + v.x * 9) + 0.02 * Math.sin(v.y * 23 + v.x * 17); v.multiplyScalar(1 + n); P.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals();
  const kropp = new Mesh(geo, m), n = ull ? 900 : 700, F = new Float32Array(n * 4 * 6); let q = 0; const a = new Vector3(), b = new Vector3(), d = new Vector3();
  for (let i = 0; i < n; i++) { // hver fiber er en bue på fire biter ut fra flaten
    a.set(slump(i) - 0.5, slump(i + 0.31) - 0.5, slump(i + 0.67) - 0.5).normalize(); d.set(slump(i + 1.1) - 0.5, slump(i + 1.4) - 0.5, slump(i + 1.8) - 0.5).normalize().cross(a).normalize(); const L = ull ? 0.7 : 0.45, h = 0.06 + (ull ? 0.2 : 0.13) * slump(i + 2.2);
    for (let s = 0; s < 4; s++) for (const u of [s / 4, (s + 1) / 4]) { b.copy(a).multiplyScalar(0.98 + h * Math.sin(Math.PI * u)).addScaledVector(d, L * (u - 0.5)); F[q++] = b.x; F[q++] = b.y; F[q++] = b.z; }
  }
  const fg = new BufferGeometry(); fg.setAttribute('position', new BufferAttribute(F, 3)); const fm = new LineBasicMaterial({ color: ull ? 0xeef3ee : 0xffffff, transparent: true, opacity: ull ? 0.5 : 0.36, depthWrite: false }), fib = new LineSegments(fg, fm); fib.name = 'fibrer'; fib.raycast = () => {}; fib.userData.skygge = false;
  const alt = new Group(); alt.add(kropp, fib); g.add(alt); let sist = -1;
  const legg = (kk: Kontekst) => { const D = kk.holdt ?? 0; if (D === sist) return; sist = D; if (D) { alt.scale.set((D / 2) * 0.985, H / 2, (D / 2) * 0.985); alt.position.y = H / 2; } else { alt.scale.set(0.0125, 0.0095, 0.0115); alt.position.y = 0.0088; } };
  legg(k); return legg;
}

/** Den ene av de to materialgruppene i en utdratt form: flatene (0) eller kanten (1). */
function del(g: BufferGeometry, i: number): BufferGeometry { const ut = new BufferGeometry(), G = g.groups[i]; for (const n of ['position', 'normal', 'uv']) { const a = g.getAttribute(n), k = a.itemSize; ut.setAttribute(n, new BufferAttribute((a.array as Float32Array).slice(G.start * k, (G.start + G.count) * k), k)); } return ut; }
/** Riper (rød) og striper etter kluten (grønn) i polykarbonat som er tørket mange ganger. */
const riper = () => bilde('riper', 1024, 1024, (c, b, h) => {
  c.fillStyle = '#000'; c.fillRect(0, 0, b, h); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  const buer = (n: number, fro: number, farge: (a: number) => string, bredde: (a: number) => number, bue: number) => { for (let i = 0; i < n; i++) { // en klut går i buer, mest på tvers
    const q = (k: number) => slump(i * 7.13 + fro + k * 0.37), x = q(1) * b, y = q(2) * h, v = (q(3) - 0.5) * 1.5 + (q(4) > 0.8 ? 1.4 : 0), L = (0.03 + 0.3 * q(5) ** 3) * b, k = (q(6) - 0.5) * bue * L, dx = Math.cos(v), dy = Math.sin(v);
    c.strokeStyle = farge(q(7)); c.lineWidth = bredde(q(8)); c.beginPath(); c.moveTo(x - dx * L, y - dy * L); c.quadraticCurveTo(x - dy * k, y + dx * k, x + dx * L, y + dy * L); c.stroke();
  } };
  buer(420, 1, (a) => `rgba(255,0,0,${0.08 + 0.3 * a * a})`, () => 1, 0.5); buer(26, 51, (a) => `rgba(255,0,0,${0.45 + 0.5 * a})`, (a) => 1 + 0.7 * a, 0.3);
  for (let k = 1; k <= 8; k++) buer(70, 83, (a) => `rgba(0,255,0,${0.012 + 0.03 * a})`, (a) => (10 + 44 * a) * (k / 5), 0.9); // mange tynne lag oppå hverandre gir myke kanter
}, false, NoColorSpace);
/**
 * Plata i polykarbonat. Hver av de to flatene speiler 5 % av rommet når man ser rett på, og mer på skrå. Kantene er slipt blanke og samler lyset som går inne i plata,
 * så de er lyse, og nær kanten ses de også gjennom flaten. Ripene sprer litt lys, mest rundt speilbildet av et vindu.
 */
function skjoldplate(b: number, h: number, t: number, y0: number, r: number): ShaderMaterial {
  return new ShaderMaterial({
    name: 'skjoldplate', transparent: true, depthWrite: false, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: { uKube: FELLES.uKube, uSH: FELLES.uSH, uOpptak: FELLES.uOpptak, uBoksMin: FELLES.uBoksMin, uBoksMaks: FELLES.uBoksMaks, uMiljoStyrke: FELLES.uMiljoStyrke, uRiper: { value: riper() }, uPl: { value: new Vector4(b / 2, h, t, y0) }, uHj: { value: r } },
    vertexShader: 'varying vec3 vP, vW; varying mat3 vR; void main() { vP = position; vR = mat3( modelMatrix ); vec4 w = modelMatrix * vec4( position, 1. ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform samplerCube uKube; uniform vec3 uSH[9]; uniform vec3 uOpptak, uBoksMin, uBoksMaks; uniform float uMiljoStyrke, uHj; uniform sampler2D uRiper; uniform vec4 uPl; varying vec3 vP, vW; varying mat3 vR;
      vec3 irr( vec3 n ) { return max( uSH[0] * .282095 + ( uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x ) * .325735 + ( uSH[4] * n.x * n.y + uSH[5] * n.y * n.z + uSH[7] * n.x * n.z ) * .273137 + uSH[6] * .078848 * ( 3. * n.z * n.z - 1. ) + uSH[8] * .136569 * ( n.x * n.x - n.y * n.y ), vec3( 0. ) ); }
      vec3 miljo( vec3 d, float lod ) { vec3 v = 1. / d, m = max( ( uBoksMin - vW ) * v, ( uBoksMaks - vW ) * v ); return textureLod( uKube, vW + d * max( min( m.x, min( m.y, m.z ) ), 0. ) - uOpptak, lod ).rgb * uMiljoStyrke; }
      /* Avstanden inn til kanten av plata, med runde hjørner øverst, m. */
      float inn( vec2 p ) { vec2 q = vec2( uPl.x - abs( p.x ), uPl.y - p.y ); float e = min( q.x, q.y ); if ( q.x < uHj && q.y < uHj ) e = uHj - length( uHj - q ); return min( e, p.y - uPl.w ); }
      void main() {
        vec3 V = normalize( cameraPosition - vW ), v = V * vR; float s = sign( v.z ), c = max( abs( v.z ), .02 );
        // Støpte plater er aldri helt plane, så speilbildet av vinduet buer seg litt.
        vec3 n = normalize( vec3( .006 * sin( vP.x * 21. + 1. ) * cos( vP.y * 13. ), .007 * sin( vP.y * 17. + vP.x * 9. ), s ) ), N = vR * n;
        float g = sqrt( 1.585 * 1.585 - 1. + c * c ), a = ( g - c ) / ( g + c ), q = ( ( g + c ) * c - 1. ) / ( ( g - c ) * c + 1. ), F = .5 * a * a * ( 1. + q * q ), R = 2. * F / ( 1. + F );
        vec4 rp = texture2D( uRiper, vP.xy * vec2( 1. / ( 2. * uPl.x ), 1. / uPl.y ) + vec2( .5, 0. ) );
        vec3 rf = reflect( - V, N ), sp = miljo( rf, .6 + 2.5 * rp.g ), rundt = miljo( rf, 4.6 ); float mx = max( sp.r, max( sp.g, sp.b ) );
        vec3 lys = irr( N ) * .5 + irr( - N ) * .5, col = sp / ( 1. + .10 * mx ) * R; // blenderen i øyet: et vindu skal ikke dekke det som står bak
        col += ( rp.r * .10 + rp.g * .035 + .006 ) * ( lys * .7 + min( rundt, vec3( 3. ) ) * .5 );
        float al = R + rp.r * .06 + rp.g * .03 + .025;
        // Lyset inne i plata: der strålen når kanten før baksiden, ses den blanke kanten innenfra.
        vec2 d = - v.xy / 1.585, u = d / sqrt( max( 1. - dot( d, d ), .1 ) ) * uPl.z; float px = length( fwidth( vP.xy ) ) * .7, e0 = inn( vP.xy ), e1 = inn( vP.xy + u ); if ( e0 < 0. ) discard;
        float k = max( smoothstep( px, - px, e1 ), .8 * smoothstep( max( .0011, 1.6 * px ), max( .0004, .5 * px ), e0 ) );
        vec3 kant = ( irr( vec3( 0., 1., 0. ) ) * .55 + irr( N ) * .45 ) * vec3( .74, .9, .95 ) + .05 * rundt;
        gl_FragColor = vec4( mix( col, kant * .85, k ), mix( al, .85, k ) );
      }`,
  });
}
function skjold(g: Group, pick: Mesh[]): void {
  const { b, h, d, t } = SKJERM, r = 0.014, y0 = 0.012, f = 0.0007, s = new Shape(); s.moveTo(-b / 2, y0); s.lineTo(b / 2, y0); s.lineTo(b / 2, h - r); s.quadraticCurveTo(b / 2, h, b / 2 - r, h); s.lineTo(-b / 2 + r, h); s.quadraticCurveTo(-b / 2, h, -b / 2, h - r); s.closePath();
  const geo = new ExtrudeGeometry(s, { depth: t - 2 * f, bevelEnabled: true, bevelThickness: f, bevelSize: f, bevelOffset: -f, bevelSegments: 1, curveSegments: 8 }); geo.translate(0, 0, f - t / 2);
  // Plata er én flate midt i tykkelsen. Den regner ut speilingen fra begge sider selv, og trenger ikke bildet bak.
  const plan = new PlaneGeometry(b, h - y0), plate = new Mesh(plan, skjoldplate(b, h, t, y0, r)); plan.translate(0, (h + y0) / 2, 0); (plate.material as ShaderMaterial).side = DoubleSide; plate.layers.set(EFFEKTLAG); plate.renderOrder = 2; plate.raycast = () => {}; // man klikker gjennom plata på det som står bak
  const kant = new Mesh(del(geo, 1), std({ name: 'skjoldkant', color: 0xc9dfe6, roughness: 0.16 })); geo.dispose(); g.add(plate, kant);
  const fot = std({ name: 'skjoldfot', color: 0x2b2f34, roughness: 0.5, metalness: 0.1 }), stal = std({ name: 'skjoldskrue', color: 0xb9bdc0, roughness: 0.3, metalness: 1 });
  for (const x of [-1, 1]) {
    const f = new Mesh(new BoxGeometry(0.026, 0.012, d), fot), vegg = (z: number) => { const q = new Mesh(new BoxGeometry(0.026, 0.036, 0.005), fot); q.position.set(x * (b / 2 - 0.045), 0.03, z); return q; }; f.position.set(x * (b / 2 - 0.045), 0.006, 0);
    const v = [vegg(t / 2 + 0.0026), vegg(-t / 2 - 0.0026)], skru = new Mesh(new CylinderGeometry(0.0036, 0.0036, t + 0.018, 16), stal); skru.rotation.x = Math.PI / 2; skru.position.set(x * (b / 2 - 0.045), 0.036, 0); g.add(f, ...v, skru); pick.push(f, ...v, skru);
  }
  pick.push(kant);
}

export class Bygdmodell implements UtstyrInstans {
  readonly object = new Group(); readonly pick: Mesh[] = []; readonly lys = null; private opp: ((s: Tilstand, k: Kontekst) => void) | null = null; private k: Kontekst;
  constructor(readonly modell: string, s: Tilstand, k: Kontekst) {
    const g = this.object; this.k = k; g.name = modell; g.userData.modell = modell;
    if (modell === 'tusj') this.opp = tusj(g); else if (modell === 'sandpapir') sandpapir(g); else if (modell === 'torkepapir') this.opp = torkepapir(g); else if (modell === 'glassplate') glassplate(g);
    else if (modell === 'bomullsdott') { const f = bomullsdott(g, k, k.storrelse === 'glassull'); this.opp = (_s, q) => f(q); } else skjold(g, this.pick);
    g.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const mat = [m.material].flat() as Material[], klar = mat.every((q) => q.transparent || !q.visible); m.castShadow = !klar; m.receiveShadow = !klar; if (modell !== 'verneskjold_plate' && !klar) this.pick.push(m); });
    this.opp?.(s, k);
  }
  update(s: Tilstand, _a?: unknown, _dt?: number, k?: Kontekst): void { if (k) this.k = { ...this.k, ...k }; this.opp?.(s, this.k); }
  naarKlar(f: () => void): void { f(); }
  anker(): Object3D | undefined { return undefined; }
  settKontakt(): void { /* små ting og føttene får skyggen sin av lyset i rommet */ }
  dispose(): void { this.object.removeFromParent(); this.object.traverse((o) => { const m = o as Mesh; if (!m.geometry) return; m.geometry.dispose(); for (const q of [m.material].flat()) q.dispose(); }); }
}
