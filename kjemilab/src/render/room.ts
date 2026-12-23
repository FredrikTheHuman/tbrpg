/**
 * Rommet: skolelaboratorium modellert og belyst i Blender (tools/blender/rom.py).
 *
 * Alt fast inventar er forhåndsbelyst: diffust lys ligger i lysmap/hjørner (dag og mørkt), speilinger tas fra
 * omgivelseskartet med boksprojeksjon. Dynamiske objekter lyses av `env` + `nokkellys`. Vindusandelen av lyset
 * er delt mellom de to, så ingenting telles dobbelt. På benkeplaten fjerner `benkSkygge` akkurat det lyset
 * objektene stenger for, retning for retning, slik at kontaktskygge, halvskygge og farget gjennomskinn følger av ett regnestykke.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { lastFra, lastLyskart, slippTraader } from './hent.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leser, RETTET } from './vessel/omgivelse.ts';
import { FX } from './effects/felles.ts';
import { UTLOP } from './scene/legging.ts';
import { delOpp } from './delopp.ts';

export type RomModus = 'dag' | 'mørkt';

export interface Rom {
  group: THREE.Group;
  /** PMREM til scene.environment. Samme teksturobjekt hele tiden; innholdet endres når modus skifter. */
  env: THREE.Texture;
  /** Skarp equirektangulær HDR (2048 × 1024, med mipmaps) sett fra (0, 0,15, 0). Til glass og blanke flater. */
  envSharp: THREE.Texture;
  /** Kildene til envSharp med pikseldata på CPU (HalfFloat, RGBA), til kode som integrerer over omgivelsen. */
  envKilder: Record<RomModus, THREE.DataTexture>;
  /** Vindusretningen. Lyser bare dynamiske objekter; det bakte rommet ser bort fra retningslys. */
  nokkellys: THREE.DirectionalLight;
  benkSkygge: BenkSkygge;
  /** Veggklokka, som går hvert sekund. */ klokke: THREE.Vector3;
  modus: RomModus;
  /** Hvor langt overgangen er kommet: 0 = dag, 1 = mørkt. */
  andel: number;
  /** Speiling av gjenstandene i benkeplaten. Tegner dem en gang til i halv oppløsning; slå av på «lav». */
  speiling: boolean;
  /** Anbefalt toneMappingExposure for modusen, følger overgangen. */
  eksponering: number;
  /** overgang i sekunder. 0 = straks. */
  setMode(m: RomModus, overgang?: number): void;
  /** Kalles én gang per bilde, før scenen tegnes. */
  oppdater(dt: number): void;
  /** Et ark som ligger på plata, lyses opp av lyset plata får, med de samme skyggene. loft = 1: arket holdes eller ligger på noe, og er lyst som resten av utstyret. */
  arklys(m: THREE.MeshStandardMaterial, loft: THREE.IUniform<number>): void;
  /** Dreier håndtaket på et av utløpene på gasskranene (rekkefølgen i UTLOP, scene/legging.ts): 0 = stengt på tvers av stussen, 1 = åpent langs den. */
  settKran(nr: number, aapen: number): void;
  /** Setter skjermkortet i gang med programmene skyggen og speilbildet av disse nettene trenger, uten å vente. medSpeil: også når speilbildet er slått av nå. */
  start(L: THREE.Object3D[], medSpeil?: boolean): void;
  /** WebGL-konteksten har vært borte: alt som bare fantes på skjermkortet, lages på nytt. */
  gjenopprett(): void;
  dispose(): void;
}

interface Lysdata {
  nokkel: { retning: [number, number, number]; farge: [number, number, number]; intensitet: number };
  /** Retninger mot lyset, viktighetssamplet etter L·cosθ. [x, y, z, r, g, b], summen av vektene er 1 per kanal. */
  prover: number[][];
}
interface Romdata { andel: number; lmax: number; /** Mørke kart er lagret ganget med dette. */ gevinst: { kart: number; hjorne: number }; vinduer: { x: number; y: [number, number]; z: [number, number][] }; utsikt: { rot: number; maks: number; styrke: number; mork: [number, number, number] }; dag: Lysdata; morkt: Lysdata; led: Record<string, [number, number]>; /** Lyset gjennom rullegardinene i mørk modus. */ gardin?: [number, number, number] }

const A = import.meta.env.BASE_URL + 'assets/';
const SONDE = new THREE.Vector3(0, 0.15, 0), BOKS0 = new THREE.Vector3(-4.4, -0.9, -3.4), BOKS1 = new THREE.Vector3(4.4, 1.95, 4.6);
const PLATE = { x0: -1.1, z0: -0.42, b: 2.2, d: 0.8 };

// ------------------------------------------------------------------ GLSL

const UTEN_RETNINGSLYS = THREE.ShaderChunk.lights_fragment_begin.replaceAll('NUM_DIR_LIGHTS > 0', '0 > 1');

const FELLES = /* glsl */`
uniform float uMork; uniform vec3 uBoks0, uBoks1, uSonde;
varying vec3 vVerden;
float lysstyrke( vec3 c ) { return dot( c, vec3( .2126, .7152, .0722 ) ); }
#ifdef USE_ENVMAP
vec3 boksRefleks( vec3 V, vec3 N, float ru ) {
  vec3 r = reflect( - V, N ); r = normalize( mix( r, N, pow4( ru ) ) ); r = transformDirectionByInverseViewMatrix( r, viewMatrix );
  vec3 q = max( ( uBoks1 - vVerden ) / r, ( uBoks0 - vVerden ) / r ); float t = max( min( min( q.x, q.y ), q.z ), 0. );
  return textureLod( envMap, envMapRotation * ( vVerden + r * t - uSonde ), roughnessToMip( ru ) ).rgb * envMapIntensity;
}
// Hvor mye mørkere punktet er enn sonden over benken: demper speilinger i kroker og under skap.
float speilskygge( vec3 lys, vec3 N ) {
  float e = lysstyrke( textureLod( envMap, envMapRotation * transformDirectionByInverseViewMatrix( N, viewMatrix ), ENVMAP_MAX_LOD ).rgb );
  return clamp( 1.5 * lysstyrke( lys ) / max( e, 1e-4 ), 0., 1. );
}
#endif
`;

/** Benkeplaten: ved lav vinkel er speilbildet av rommet strukket i høyden og smalt i bredden, og gjenstandene på platen speiles med. */
const BENKSPEIL = /* glsl */`
uniform sampler2D uSpeil; uniform highp sampler2D uSpeilD; uniform vec4 uSpeilP; uniform vec2 uSpeilNF;
#ifdef USE_ENVMAP
float speilZ( vec2 u ) { return uSpeilNF.x * uSpeilNF.y / ( uSpeilNF.y - textureLod( uSpeilD, u, 0. ).r * ( uSpeilNF.y - uSpeilNF.x ) ); }
vec3 benkRefleks( vec3 V, vec3 N, float ru ) {
  float c = max( dot( N, V ), .04 ), a = ru * ru, smal = sqrt( a * mix( .3, 1., c ) ), strekk = 1.3 * a * ( 1. - c );
  vec3 r = transformDirectionByInverseViewMatrix( reflect( - V, N ), viewMatrix ), sum = vec3( 0. );
  for ( int i = 0; i < 4; i ++ ) {
    float d = ( float( i ) - 1.5 ) / 1.5; vec3 q = normalize( vec3( r.x, max( r.y + d * strekk, .012 ), r.z ) );
    vec3 k = max( ( uBoks1 - vVerden ) / q, ( uBoks0 - vVerden ) / q ); sum += textureLod( envMap, envMapRotation * ( vVerden + q * max( min( min( k.x, k.y ), k.z ), 0. ) - uSonde ), roughnessToMip( smal ) ).rgb * ( abs( d ) > .5 ? .18 : .32 );
  }
  if ( uSpeilP.w > 0. ) {     // speilbildet av gjenstandene: skarpt der de står, mykere jo høyere opp treffet er
    vec2 u = gl_FragCoord.xy * uSpeilP.xy; float zB = vViewPosition.z, z0 = speilZ( u ), v = 0., R = .075, f0 = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) * 6.2831853;
    #define SPREDNING( z ) clamp( ( ( z ) - zB ) * a * uSpeilP.w / ( z ), .0015, R )
    // flammer og andre effekter skriver ikke dybde: regn dem som litt over benken
    #define HOYDE( z, c ) ( z > uSpeilNF.y * .9 && dot( c, vec3( 1. ) ) > .003 ? zB * 1.25 : z )
    vec4 s = textureLod( uSpeil, u, 0. ), g5 = textureLod( uSpeil, u, 5. ); z0 = HOYDE( z0, s.rgb ); float r0 = SPREDNING( z0 ); v = 1.;
    #define NIVA( z, r ) ( z > uSpeilNF.y * .9 ? 0. : clamp( log2( r * .25 / uSpeilP.y ), 0., 3.5 ) )      // tomme piksler leses skarpt, ellers lekker nabolyset ut
    s = textureLod( uSpeil, u, NIVA( z0, r0 ) );
    if ( g5.a < .999 || s.a < .999 || dot( g5.rgb, vec3( 1. ) ) > 1e-4 ) for ( int i = 0; i < 14; i ++ ) {
      float w = f0 + float( i ) * 2.3999632, q = sqrt( ( float( i ) + .5 ) / 14. ) * R; vec2 o = vec2( cos( w ) * mix( .35, 1., c ) * uSpeilP.y / uSpeilP.x * uSpeilP.z, sin( w ) ) * q;
      float zi = speilZ( u + o ); zi = HOYDE( zi, textureLod( uSpeil, u + o, 2. ).rgb ); float ri = SPREDNING( zi ); if ( zi > z0 ) ri = min( ri, r0 );
      float g = smoothstep( q * .75, q * 1.25, ri ); s += textureLod( uSpeil, u + o, NIVA( zi, ri ) ) * g; v += g;
    }
    s /= v; sum = sum * min( s.a, 1. ) + s.rgb;
  }
  return sum * envMapIntensity;
}
#endif
`;

const bakt = (lys: string, skygge = '1.', refleks = 'boksRefleks') => /* glsl */`
#if defined( RE_IndirectDiffuse )
  vec3 bakLys = ${lys};
  // det mørke lyset er bakt uten gardinene: karmen bak dem, karmen foran og kanten av vinduskarmen får mindre lys
  bakLys *= mix( 1., vVerden.x < -4.487 ? .02 : vVerden.x < -4.402 ? .15 : vVerden.x > -4.398 && vVerden.x < -4.33 && abs( vVerden.y - .12 ) < .07 ? .3 : 1., uMork );
  irradiance += bakLys * PI;
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  radiance += ${refleks}( geometryViewDir, geometryNormal, material.roughness ) * speilskygge( bakLys, geometryNormal ) * ${skygge};
#endif
`;

/** Så mye lysere enn det bakte skumringslyset er det mørke rommet: nok til at øyet, som har vent seg til mørket, finner glass og utstyr på benken. Flammer og lysende væsker er ikke med. */
const MORKLYS = 1.8;

export async function loadRoom(renderer: THREE.WebGLRenderer, valg: { skyggekvalitet?: number; speil?: boolean } = {}): Promise<Rom> {
  const tl = new THREE.TextureLoader();
  const hdr = (n: string, equirect = false) => lastLyskart(A + n).then((t) => {
    t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    if (equirect) { t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = THREE.RepeatWrapping; }
    return t;
  });
  const bilde = (n: string, farge: boolean, gjenta = true) => tl.loadAsync(A + n).then((t) => {
    t.colorSpace = farge ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
    if (gjenta) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
  const [glb, data, omgDag, omgMork, lysDag, lysMork, benkDag, benkMork, bFarge, bNormal, bRuhet, bSlit, utsikt] = await Promise.all([
    lastFra(A + 'rom.glb', (u) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(u)),
    fetch(A + 'rom.json').then((r) => r.json() as Promise<Romdata>),
    hdr('rom-omgivelse-dag.exr', true), hdr('rom-omgivelse-morkt.exr', true), hdr('rom-lys-dag.exr'), hdr('rom-lys-morkt.exr'), hdr('rom-benk-dag.exr'), hdr('rom-benk-morkt.exr'),
    bilde('rom-benk-farge.webp', true), bilde('rom-benk-normal.webp', false), bilde('rom-benk-ruhet.webp', false, false), bilde('rom-benk-slitasje.webp', false, false), bilde('rom-utsikt.webp', true, false),
  ]); slippTraader();

  data.gevinst.kart /= MORKLYS; data.gevinst.hjorne /= MORKLYS; data.morkt.nokkel.intensitet *= MORKLYS;
  skaler(omgMork, 1 / data.gevinst.kart);
  rettLyset(omgDag, data.dag.prover); rettLyset(omgMork, data.morkt.prover);
  const omg = new Omgivelse(renderer, omgDag, omgMork, data);
  const benkSkygge = new BenkSkygge(renderer, data, valg.skyggekvalitet ?? 8);
  const speil = new Speil(omg.full.texture);
  const U = {
    uMork: { value: 0 }, uBoks0: { value: BOKS0 }, uBoks1: { value: BOKS1 }, uSonde: { value: SONDE },
    uLysDag: { value: lysDag }, uLysMork: { value: lysMork }, uBenkDag: { value: benkDag }, uBenkMork: { value: benkMork },
    uSkygge: { value: benkSkygge.tekstur }, uPlate: { value: new THREE.Vector4(PLATE.x0, PLATE.z0, PLATE.b, PLATE.d) },
    uSlit: { value: bSlit }, uRuhetP: { value: bRuhet }, ...speil.u, uGardin: { value: new THREE.Color(...(data.gardin ?? [0, 0, 0])).multiplyScalar(0.5) },
  };

  const patch = (m: THREE.MeshStandardMaterial, type: 'kart' | 'hjorne' | 'benk' | 'gardin') => {
    m.envMap = omg.full.texture; m.lightMap = null;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      const v = { kart: 'attribute vec2 uv1; centroid varying vec2 vLysUv;', hjorne: 'attribute vec3 _lysdag, _lysmorkt; centroid varying vec3 vLysD, vLysM;', benk: '', gardin: '' }[type];
      const vm = { kart: 'vLysUv = vec2( uv1.x, 1. - uv1.y );', hjorne: `vLysD = _lysdag; vLysM = _lysmorkt;`, benk: '', gardin: '' }[type];
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vVerden; ${v}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\nvVerden = ( modelMatrix * vec4( transformed, 1. ) ).xyz; ${vm}`);
      const f = {
        kart: ['centroid varying vec2 vLysUv; uniform sampler2D uLysDag, uLysMork;', 'mix( texture2D( uLysDag, vLysUv ).rgb, texture2D( uLysMork, vLysUv ).rgb * GEVINST, uMork )', '1.'],
        // hjørnelys er lagret som sqrt(D / lmax)
        hjorne: ['centroid varying vec3 vLysD, vLysM;', `mix( vLysD * vLysD, vLysM * vLysM * ${(1 / data.gevinst.hjorne).toFixed(4)}, uMork ) * ${data.lmax.toFixed(3)}`, '1.'],
        benk: ['uniform sampler2D uBenkDag, uBenkMork, uSkygge, uSlit, uRuhetP; uniform vec4 uPlate;', 'mix( texture2D( uBenkDag, plateUv ).rgb, texture2D( uBenkMork, plateUv ).rgb * GEVINST, uMork ) * skygge', '1.', 'benkRefleks'],
        gardin: ['uniform vec3 uGardin;', 'mix( vec3( .55 ), vec3( .004 ), uMork )', '1.'],
      }[type];
      s.fragmentShader = s.fragmentShader
        .replace('#include <envmap_physical_pars_fragment>', `#include <envmap_physical_pars_fragment>\n#define GEVINST ${(1 / data.gevinst.kart).toFixed(7)}\n${FELLES}\n${f[0]}${type === 'benk' ? BENKSPEIL : ''}`)
        .replace('#include <lights_fragment_begin>', UTEN_RETNINGSLYS)
        .replace('#include <lights_fragment_maps>', bakt(f[1], f[2], f[3]));
      // duken slipper litt skumring gjennom
      if (type === 'gardin') s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = uGardin * uMork;');
      if (m.userData.flettet) {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 _rm; varying vec2 vRM;').replace('#include <project_vertex>', '#include <project_vertex>\nvRM = _rm;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
      }
      if (type === 'benk') s.fragmentShader = s.fragmentShader
        // flammer og lamper ses alt i speilbildet; et eget glimt fra punktlyset ville kommet i tillegg
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif ( uSpeilP.w > 0. ) reflectedLight.directSpecular *= 0.;')
        .replace('#include <map_fragment>', `vec2 plateUv = vec2( ( vVerden.x - uPlate.x ) / uPlate.z, 1. - ( vVerden.z - uPlate.y ) / uPlate.w );\nvec3 skygge = texture2D( uSkygge, plateUv ).rgb;\n#include <map_fragment>\ndiffuseColor.rgb *= texture2D( uSlit, plateUv ).rgb;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = texture2D( uRuhetP, plateUv ).r;');
    };
    m.customProgramCacheKey = () => 'rom-' + type + (m.userData.flettet ? 'f' : '');
    m.needsUpdate = true;
  };

  // ---------------------------------------------------------------- materialer
  const group = glb.scene; group.name = 'rom'; flett(group); const kraner = losneHandtak(group);
  const lysende: { m: THREE.MeshBasicMaterial; dag: number; mork: number }[] = [], gardiner: THREE.Mesh[] = [], gjort = new Map<string, THREE.Material>();
  const glass = glassMateriale(omg.full.texture, U), rute = ruteMateriale(omg.full.texture, utsikt, data, U);
  const ny = (m: THREE.MeshStandardMaterial, mesh: THREE.Mesh): THREE.Material => {
    const navn = m.name, hjorne = !!mesh.geometry.attributes._lysdag;
    if (navn === 'glass') return glass;
    if (navn === 'glassrute') return rute;
    if (data.led[navn]) {
      const b = new THREE.MeshBasicMaterial({ color: 0xffffff, map: m.map }); if (!m.map) b.color.copy(m.color);
      lysende.push({ m: b, dag: data.led[navn][0], mork: data.led[navn][1] }); b.userData.farge = b.color.clone(); return b;
    }
    if (navn === 'benkeplate') {
      const b = new THREE.MeshStandardMaterial({ name: navn, map: bFarge, normalMap: bNormal, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 1, metalness: 0 });
      patch(b, 'benk'); return b;
    }
    if (m.normalMap) m.normalMap.anisotropy = 4;
    if (m.map) m.map.anisotropy = 8;
    patch(m, mesh.name.startsWith('gardin') ? 'gardin' : hjorne ? 'hjorne' : 'kart'); return m;
  };
  group.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
    const m = mesh.material as THREE.MeshStandardMaterial, k = m.name + (mesh.geometry.attributes._lysdag ? '/h' : mesh.name.startsWith('gardin') ? '/g' : '/k');
    if (!gjort.has(k)) gjort.set(k, ny(gjort.size && [...gjort.keys()].some((q) => q.startsWith(m.name + '/')) ? m.clone() : m, mesh));
    mesh.material = gjort.get(k)!; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    if (m.name === 'benkeplate') { const g = mesh.geometry; mesh.geometry = delOpp(g, 0.16); g.dispose(); }
    if (m.name === 'benkeplate') mesh.onBeforeRender = (r, _s, kam) => speil.tegn(r, rom.speiling ? benkSkygge.kast : undefined, kam as THREE.PerspectiveCamera);
    if (m.name === 'glass') mesh.renderOrder = -1;
    if (m.name === 'glassrute') mesh.renderOrder = -2;
    if (mesh.name.startsWith('gardin')) { gardiner.push(mesh); mesh.material.side = THREE.DoubleSide; mesh.geometry.computeBoundingBox(); mesh.userData.sy = mesh.scale.y; mesh.userData.topp = mesh.position.y + mesh.scale.y * mesh.geometry.boundingBox!.max.y; }
  });

  const nokkellys = new THREE.DirectionalLight(); nokkellys.name = 'nokkellys';
  nokkellys.castShadow = true; nokkellys.shadow.mapSize.set(1024, 1024); nokkellys.shadow.bias = -0.0004; nokkellys.shadow.normalBias = 0.004; nokkellys.shadow.radius = 6;
  Object.assign(nokkellys.shadow.camera, { left: -1.3, right: 1.3, top: 1.0, bottom: -0.5, near: 1, far: 7 });
  group.add(nokkellys, nokkellys.target);

  // Veggklokka går: viserne settes etter klokka på maskinen.
  const visere = ([[0.0055, 0.082, 0x0d0e10, 0], [0.004, 0.122, 0x0d0e10, 0.0012], [0.0014, 0.128, 0xb01c14, 0.0024]] as const).map(([b, l, farge, dz]) => {
    const g = new THREE.BoxGeometry(b * 2, l + 0.022, 0.0008); g.translate(0, l / 2 - 0.011, 0);
    const v = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: farge })); v.name = 'viser'; v.position.set(1.86, 1.57, -3.4 + 0.0325 + dz); v.userData.skygge = false; group.add(v); return v;
  });
  const stillKlokka = () => { const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60, h = d.getHours() + m / 60; [h / 12, m / 60, s / 60].forEach((a, i) => { visere[i].rotation.z = -a * 2 * Math.PI; }); };
  stillKlokka();

  let t = 0, maal = 0, fart = 0, sekund = 0;
  const e = [1.0, 7.0];
  const bruk = () => {
    const q = t * t * (3 - 2 * t), s = 1 - (1 - q) ** 3; rom.andel = s; // dagslyset avtar jevnt for øyet, ikke i sprang til slutt
    U.uMork.value = s; omg.bland(s); benkSkygge.sett(s);
    visere[2].material.color.setHex(0xb01c14).multiplyScalar(1 - 0.99 * s);
    // slukkede lamper er hvit plast i blått skumringslys
    for (const l of lysende) { const k = Math.min(1, s * 1.6), v = THREE.MathUtils.lerp(l.dag, l.mork, k), av = l.mork < 0.05 ? k : 0; l.m.color.copy(l.m.userData.farge).multiplyScalar(v); if (av) l.m.color.multiply(new THREE.Color(1 - 0.5 * av, 1 - 0.2 * av, 1 + 0.15 * av)); }
    for (const g of gardiner) { const k = Math.max(1e-3, Math.min(1, t * 1.15)), { sy, topp } = g.userData as { sy: number; topp: number }; g.visible = t > 0.001; g.scale.y = sy * k; g.position.y = topp - g.geometry.boundingBox!.max.y * sy * k; g.updateMatrix(); }
    const n = [data.dag.nokkel, data.morkt.nokkel], r = new THREE.Vector3(...n[0].retning).lerp(new THREE.Vector3(...n[1].retning), s).normalize();
    nokkellys.position.copy(r).multiplyScalar(4); nokkellys.color.setRGB(...n[0].farge).lerp(new THREE.Color().setRGB(...n[1].farge), s); nokkellys.intensity = THREE.MathUtils.lerp(n[0].intensitet, n[1].intensitet, s);
    rom.eksponering = e[0] * Math.pow(e[1] / e[0], q * q);
  };
  const rom: Rom = {
    group, env: omg.env.texture, envSharp: omg.skarp.texture, envKilder: { dag: omgDag, 'mørkt': omgMork }, nokkellys, benkSkygge, klokke: visere[0].position, modus: 'dag', andel: 0, speiling: valg.speil !== false, eksponering: 1,
    setMode(m, overgang = 1.6) { rom.modus = m; maal = m === 'dag' ? 0 : 1; fart = overgang > 0 ? 1 / overgang : 0; if (!fart) { t = maal; bruk(); } },
    oppdater(dt) {
      if (t !== maal) { t = maal > t ? Math.min(maal, t + dt * fart) : Math.max(maal, t - dt * fart); bruk(); }
      if ((sekund += dt) >= 1 || dt === 0) { sekund = 0; stillKlokka(); }
      benkSkygge.oppdater();
    },
    arklys(m, loft) {
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { uMork: U.uMork, uBenkDag: U.uBenkDag, uBenkMork: U.uBenkMork, uSkygge: U.uSkygge, uPlate: U.uPlate, uLoft: loft });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vVerden;').replace('#include <project_vertex>', '#include <project_vertex>\nvVerden = ( modelMatrix * vec4( transformed, 1. ) ).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vVerden; uniform sampler2D uBenkDag, uBenkMork, uSkygge; uniform vec4 uPlate; uniform float uMork, uLoft;')
          .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= uLoft;'))
          .replace('#include <lights_fragment_maps>', `vec2 plateUv = vec2( ( vVerden.x - uPlate.x ) / uPlate.z, 1. - ( vVerden.z - uPlate.y ) / uPlate.w ); vec3 foer = irradiance;
            #include <lights_fragment_maps>
            irradiance = mix( foer + PI * texture2D( uSkygge, plateUv ).rgb * mix( texture2D( uBenkDag, plateUv ).rgb, texture2D( uBenkMork, plateUv ).rgb * ${(1 / data.gevinst.kart).toFixed(7)}, uMork ), irradiance, uLoft );`);
      };
      m.customProgramCacheKey = () => 'rom-ark'; m.needsUpdate = true;
    },
    start(L, medSpeil = rom.speiling) { benkSkygge.start(L); if (medSpeil) speil.start(renderer, L); },
    settKran(nr, aapen) { const k = kraner[nr]; if (k) { k.rotation.y = k.userData.side * aapen * Math.PI / 2; k.updateMatrix(); k.updateMatrixWorld(true); } },
    gjenopprett() { omg.lagKilder(); benkSkygge.forfra(); bruk(); },
    dispose() {
      omg.dispose(); benkSkygge.dispose(); speil.dispose(); for (const x of [lysDag, lysMork, benkDag, benkMork, bFarge, bNormal, bRuhet, bSlit, utsikt]) x.dispose();
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    },
  };
  bruk();
  return rom;
}

/** Prøveretningene er trukket etter radians. Her vektes de på nytt, likt med fotonene i kaustikken (RETTET i vessel/omgivelse.ts). */
function rettLyset(kart: THREE.DataTexture, prover: number[][]) {
  const les = leser(kart), c = new THREE.Vector3(), L = prover.map(([x, y, z]) => {
    let s = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const v = Math.acos(Math.min(1, Math.max(-1, y))) / Math.PI + i * 0.008, u = Math.atan2(z, x) / (2 * Math.PI) + 0.5 + j * 0.008; les(((u % 1) + 1) % 1, kart.flipY ? 1 - v : v, c); s += (0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z) / 9; } return Math.max(1e-6, s);
  }), m = L.reduce((a, b) => a + b, 0) / L.length;
  prover.forEach((p, i) => { const k = Math.min(12, Math.pow(L[i] / m, RETTET - 1)); p[3] *= k; p[4] *= k; p[5] *= k; });
}
function skaler(t: THREE.DataTexture, k: number) {
  const d = t.image.data as Uint16Array, U = THREE.DataUtils, tab = new Uint16Array(32768);
  for (let i = 0; i < 31744; i++) tab[i] = U.toHalfFloat(U.fromHalfFloat(i) * k);
  for (let i = 0; i < d.length; i++) if ((i & 3) !== 3) d[i] = tab[d[i] & 32767];
}

/** Slår sammen småting uten teksturer til ett mesh: farge, ruhet og metall flyttes til hjørnene. */
function flett(rot: THREE.Object3D) {
  const ta: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  rot.traverse((o) => {
    const m = o as (typeof ta)[0]; if (!m.isMesh || !m.geometry.attributes._lysdag) return;
    const q = m.material; if (!q.map && !q.normalMap && !q.roughnessMap && !q.transparent) ta.push(m);
  });
  if (ta.length < 2) return;
  const g = mergeGeometries(ta.map((m) => {
    const e = m.geometry, n = e.attributes.position.count, q = m.material, c = new Float32Array(n * 3), r = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { q.color.toArray(c, i * 3); r[i * 2] = q.roughness; r[i * 2 + 1] = q.metalness; }
    for (const k of Object.keys(e.attributes)) if (!['position', 'normal', '_lysdag', '_lysmorkt'].includes(k)) e.deleteAttribute(k);
    e.setAttribute('color', new THREE.BufferAttribute(c, 3)); e.setAttribute('_rm', new THREE.BufferAttribute(r, 2)); return e;
  }));
  const f = ta[0], mat = new THREE.MeshStandardMaterial({ name: 'smatt', vertexColors: true }); mat.userData.flettet = true;
  const ny = new THREE.Mesh(g, mat); ny.name = 'rom_V_flettet'; f.matrix.decompose(ny.position, ny.quaternion, ny.scale); f.parent!.add(ny);
  for (const m of ta) { m.removeFromParent(); m.geometry.dispose(); }
}

/** Håndtakene på gasskranene ligger i det sammenslåtte nettet. De tas ut som egne nett med dreiepunkt i ventilen, og beholder det bakte lyset. */
function losneHandtak(rot: THREE.Object3D): THREE.Object3D[] {
  rot.updateMatrixWorld(true); const nett = rot.getObjectByName('rom_V_flettet') as THREE.Mesh | undefined, idx = nett?.geometry.index; if (!nett || !idx) return [];
  const P = nett.geometry.attributes.position, v = new THREE.Vector3(), hvor = new Int8Array(P.count).fill(-1), deler: number[][] = UTLOP.map(() => []), rest: number[] = [], ventil = UTLOP.map((u) => new THREE.Vector3(u.x - u.side * 0.05, 0.09, u.z));
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(nett.matrixWorld); if (v.y > 0.0885 && v.y < 0.098) hvor[i] = ventil.findIndex((p) => Math.abs(v.x - p.x) < 0.0075 && v.z > p.z - 0.0095 && v.z < p.z + 0.0355); }
  for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2), k = hvor[a]; (k >= 0 && hvor[b] === k && hvor[c] === k ? deler[k] : rest).push(a, b, c); }
  nett.geometry.setIndex(rest); nett.updateMatrix();
  return deler.map((d, i) => { // felles hjørner, eget utvalg av trekanter
    const g = new THREE.BufferGeometry(), dreie = new THREE.Group(), m = new THREE.Mesh(g, nett.material); for (const [k, a] of Object.entries(nett.geometry.attributes)) g.setAttribute(k, a); g.setIndex(d); m.name = 'rom_V_kran'; m.frustumCulled = false;
    dreie.name = 'gasskran'; dreie.userData.side = UTLOP[i].side; dreie.position.copy(ventil[i]); dreie.matrixAutoUpdate = false; dreie.updateMatrix(); new THREE.Matrix4().copy(dreie.matrix).invert().multiply(nett.matrixWorld).decompose(m.position, m.quaternion, m.scale); dreie.add(m); rot.add(dreie); return dreie;
  });
}

// ------------------------------------------------------------------ tynt glass og vindu

function glassMateriale(env: THREE.Texture, U: Record<string, THREE.IUniform>) {
  // Én vegg per flate: to grenseflater speiler, resten slipper gjennom. Ytterst i omrisset går strålen på langs i veggen
  // (totalrefleksjon mot innsiden) og henter lyset fra siden; det er de mørke strekene som gjør at man ser glasset.
  return new THREE.ShaderMaterial({
    name: 'rom-glass', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
    uniforms: { ...U, env: { value: env } },
    vertexShader: /* glsl */`varying vec3 vP, vN; void main() { vec4 p = modelMatrix * vec4( position, 1. ); vP = p.xyz; vN = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */`varying vec3 vP, vN; uniform samplerCube env; uniform vec3 uBoks0, uBoks1, uSonde;
      vec3 omg( vec3 r, float lod ) { vec3 q = max( ( uBoks1 - vP ) / r, ( uBoks0 - vP ) / r ); return textureLod( env, vP + r * max( min( min( q.x, q.y ), q.z ), 0. ) - uSonde, lod ).rgb; }
      void main() { vec3 V = normalize( cameraPosition - vP ), N = normalize( vN ); if ( dot( N, V ) < 0. ) N = - N; float c = clamp( dot( N, V ), .02, 1. ), s = sqrt( 1. - c * c );
        float F = .042 + .958 * pow( 1. - c, 5. ); F = 2. * F / ( 1. + F ); float k = smoothstep( .90, .985, s );
        vec3 C = omg( reflect( - V, N ), .4 ) * F + omg( normalize( N * .45 - V ), 2. ) * vec3( .20, .225, .22 ) * k * ( 1. - F );
        gl_FragColor = vec4( C, ( 1. - F ) * mix( .98, .42, pow( 1. - c, 1.7 ) ) * mix( 1., .55, k ) );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function ruteMateriale(env: THREE.Texture, utsikt: THREE.Texture, d: Romdata, U: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    name: 'rom-vindu', side: THREE.DoubleSide, uniforms: { ...U, env: { value: env }, kart: { value: utsikt }, uUt: { value: d.utsikt.maks * d.utsikt.styrke }, uSkumring: { value: new THREE.Vector3(...d.utsikt.mork) } },
    vertexShader: /* glsl */`varying vec3 vP; void main() { vec4 p = modelMatrix * vec4( position, 1. ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    // Utsikten ligger uendelig langt unna: slås opp på synsretning. Kartet dekker ±90° om vinduets normal og ±45° i høyden.
    fragmentShader: /* glsl */`varying vec3 vP; uniform samplerCube env; uniform sampler2D kart; uniform vec3 uSkumring, uBoks0, uBoks1, uSonde; uniform float uUt, uMork;
      void main() { vec3 V = normalize( vP - cameraPosition ); float az = atan( - V.z, - V.x ), el = asin( V.y ); vec2 uv = vec2( az / 3.14159265 + .5, el / 1.5707963 + .5 );
        vec3 c = texture2D( kart, uv ).rgb * uUt * mix( vec3( 1. ), uSkumring, uMork ); float F = .04 + .96 * pow( 1. - abs( V.x ), 5. ); vec3 r = vec3( - V.x, V.yz );
        vec3 q = max( ( uBoks1 - vP ) / r, ( uBoks0 - vP ) / r ); float t = max( min( min( q.x, q.y ), q.z ), 0. ); c = c * ( 1. - F ) + F * textureLod( env, vP + r * t - uSonde, .4 ).rgb;
        gl_FragColor = vec4( c, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ------------------------------------------------------------------ omgivelse

const HELSKJERM = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }`;
/** Ber skjermkortet lage programmene til disse nettene med disse materialene, uten å vente på dem. */
function startMed(r: THREE.WebGLRenderer, maal: THREE.WebGLRenderTarget, L: [THREE.Mesh, THREE.Material][], k: THREE.Camera, utenom?: THREE.Material) {
  L = L.filter(([m, q]) => m.isMesh && q !== utenom); if (!L.length) return; const f = r.getRenderTarget(), eget = L.map(([m]) => m.material); L.forEach(([m, q]) => (m.material = q)); r.setRenderTarget(maal);
  try { r.compile({ traverse: (g: (o: THREE.Object3D) => void) => L.forEach(([m]) => g(m)), traverseVisible() {} } as unknown as THREE.Scene, k); } finally { r.setRenderTarget(f); L.forEach(([m], i) => (m.material = eget[i])); }
}
class Pass {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: HELSKJERM, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra })); this.mesh.frustumCulled = false;
  }
  get u() { return this.mesh.material.uniforms; }
  tegn(r: THREE.WebGLRenderer, maal: THREE.WebGLRenderTarget | null, rens = false) {
    const f = r.getRenderTarget(), a = r.autoClear; r.setRenderTarget(maal); r.autoClear = rens; r.render(this.mesh, this.cam); r.setRenderTarget(f); r.autoClear = a;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Dag/mørkt-omgivelsen. PMREM-ene lages én gang per modus og blandes deretter mip for mip. */
class Omgivelse {
  skarp: THREE.WebGLRenderTarget; full: THREE.WebGLCubeRenderTarget; env: THREE.WebGLCubeRenderTarget;
  private kilder: THREE.WebGLCubeRenderTarget[][] = []; private blander: Pass; private kube: THREE.CubeCamera; private boks: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  constructor(private r: THREE.WebGLRenderer, private dag: THREE.Texture, private mork: THREE.Texture, private d: Romdata) {
    const { width: w, height: h } = dag.image as { width: number; height: number };
    this.skarp = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, anisotropy: 4 });
    this.skarp.texture.mapping = THREE.EquirectangularReflectionMapping; this.skarp.texture.name = 'rom-omgivelse';
    this.blander = new Pass(/* glsl */`varying vec2 vUv; uniform sampler2D a, b; uniform float t; void main() { gl_FragColor = vec4( mix( texture2D( a, vUv ).rgb, texture2D( b, vUv ).rgb, t ), 1. ); }`, { a: { value: dag }, b: { value: mork }, t: { value: 0 } });
    [this.full, this.env] = this.lagKilder(true)!;
    this.boks = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.ShaderMaterial({
      side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, t: { value: 0 }, lod: { value: 0 } }, vertexShader: THREE.ShaderChunk.cube_vert,
      fragmentShader: 'varying vec3 vWorldDirection; uniform samplerCube a, b; uniform float t, lod; void main() { gl_FragColor = vec4( mix( textureLod( a, vWorldDirection, lod ).rgb, textureLod( b, vWorldDirection, lod ).rgb, t ), 1. ); }',
    }));
    this.kube = new THREE.CubeCamera(1, 10, this.full);
  }
  /** Filtrerer kartene til hver modus. Med `maal` også målene de blandes til, som beholdes hele tiden fordi materialene viser til dem. */
  lagKilder(maal = false): [THREE.WebGLCubeRenderTarget, THREE.WebGLCubeRenderTarget] | null {
    const { r, dag, mork, d } = this; this.kilder.flat().forEach((k) => k.dispose()); this.kilder = [];
    // Vindusandelen som nøkkellyset overtar, tas ut av omgivelsen til dynamiske objekter.
    const maske = new Pass(/* glsl */`varying vec2 vUv; uniform sampler2D a; uniform float andel; uniform vec4 v[4];
      void main() { float az = ( vUv.x - .5 ) * 6.2831853, el = ( vUv.y - .5 ) * 3.14159265; vec3 d = vec3( cos( el ) * cos( az ), sin( el ), cos( el ) * sin( az ) ); vec3 c = texture2D( a, vUv ).rgb;
        if ( d.x < - .05 ) { float t = ${(d.vinduer.x).toFixed(3)} / d.x; vec2 p = vec2( .15 + d.y * t, d.z * t ); for ( int i = 0; i < 4; i ++ ) if ( p.x > v[i].x && p.x < v[i].y && p.y > v[i].z && p.y < v[i].w ) c *= 1. - andel; }
        gl_FragColor = vec4( c, 1. ); }`, { a: { value: null }, andel: { value: 0 }, v: { value: d.vinduer.z.map((z) => new THREE.Vector4(d.vinduer.y[0], d.vinduer.y[1], z[0], z[1])) } });
    const tmp = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }); tmp.texture.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(r);
    for (const andel of [0, d.andel]) this.kilder.push([dag, mork].map((k) => { maske.u.a.value = k; maske.u.andel.value = andel; maske.tegn(r, tmp); return pm.fromEquirectangular(tmp.texture); }));
    maske.u.a.value = dag; maske.u.andel.value = 0; maske.tegn(r, tmp); const ut: [THREE.WebGLCubeRenderTarget, THREE.WebGLCubeRenderTarget] | null = maal ? [pm.fromEquirectangular(tmp.texture), pm.fromEquirectangular(tmp.texture)] : null;
    pm.dispose(); tmp.dispose(); maske.dispose();
    return ut;
  }
  bland(t: number) {
    this.blander.u.t.value = t; this.blander.tegn(this.r, this.skarp);
    [this.full, this.env].forEach((maal, i) => {
      const u = this.boks.material.uniforms; u.a.value = this.kilder[i][0].texture; u.b.value = this.kilder[i][1].texture; u.t.value = t;
      const n = maal.texture.mipmaps!.length; this.kube.renderTarget = maal;
      for (let lod = 0; lod < n; lod++) { const s = maal.width >> lod; u.lod.value = lod; this.kube.activeMipmapLevel = lod; maal.viewport.set(0, 0, s, s); this.kube.update(this.r, this.boks as unknown as THREE.Scene); }
      maal.viewport.set(0, 0, maal.width, maal.height);
    });
  }
  dispose() { this.skarp.dispose(); this.full.dispose(); this.env.dispose(); this.kilder.flat().forEach((k) => k.dispose()); this.blander.dispose(); this.boks.geometry.dispose(); this.boks.material.dispose(); this.dag.dispose(); this.mork.dispose(); }
}

// ------------------------------------------------------------------ skygge på benken

/**
 * Lyset på benken er en sum over retninger. For hver retning projiseres de dynamiske objektene ned på platen med
 * multiplikativ gjennomskinn, og resultatet vektes med lyset derfra (retningene er samplet fra omgivelseskartet).
 * Ringen har BOLKER deler; én del tegnes på nytt per bilde så lenge noe beveger seg. Står alt stille, går ringen noen runder til med
 * retningene litt forskjøvet, så skyggene blir myke uten striper, og deretter tegnes ingenting.
 *
 * Styring per mesh: userData.skygge = false (ingen skygge) | tall 0..1 | THREE.Color (gjennomskinn ved rett innfall).
 * Uten angivelse: gjennomsiktige materialer slipper 0,93 per flate gjennom, alt annet er tett.
 * Bare lag 0 er med: glasset (VesselView, lag 1) har egen fotonskygge («kaustikk») som ganges oppå denne.
 */
export class BenkSkygge {
  tekstur: THREE.Texture;
  private static BOLKER = 8;
  kast?: THREE.Object3D; private bolk: THREE.WebGLRenderTarget[]; private ut: THREE.WebGLRenderTarget; private en: THREE.WebGLRenderTarget;
  private legg: Pass; private demp: Pass; private runde = 0; runder = 6; private sum: Pass; private cam = new THREE.OrthographicCamera(); private mats = new Map<string, THREE.ShaderMaterial>(); private skjult = new THREE.MeshBasicMaterial({ visible: false });
  private nummer = 0; private rester = 0; private merke = ''; private t = 0; private lys = { value: new THREE.Vector3(0, 1, 0) };
  /** n = retninger per bolk: 4 (lav) … 16 (ultra). */
  constructor(private r: THREE.WebGLRenderer, private d: Romdata, public n: number) {
    const W = 1024, H = 372, o = { depthBuffer: false, type: THREE.HalfFloatType };
    this.en = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); this.bolk = Array.from({ length: BenkSkygge.BOLKER }, () => new THREE.WebGLRenderTarget(W, H, o)); this.ut = new THREE.WebGLRenderTarget(W, H, o); this.tekstur = this.ut.texture;
    this.legg = new Pass('varying vec2 vUv; uniform sampler2D a; uniform vec3 w; void main() { gl_FragColor = vec4( texture2D( a, vUv ).rgb * w, 1. ); }', { a: { value: this.en.texture }, w: { value: new THREE.Vector3() } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    this.demp = new Pass('uniform float k; void main() { gl_FragColor = vec4( k ); }', { k: { value: 0 } }, { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendEquation: THREE.AddEquation });
    const N = BenkSkygge.BOLKER;
    this.sum = new Pass(/* glsl */`varying vec2 vUv; uniform sampler2D b[${N}]; uniform vec2 p; vec3 s( vec2 u ) { return ${Array.from({ length: N }, (_, i) => `texture2D( b[${i}], u ).rgb`).join(' + ')}; }
      void main() { vec3 c = s( vUv + p * vec2( .5, .5 ) ) + s( vUv + p * vec2( -.5, .5 ) ) + s( vUv + p * vec2( .5, -.5 ) ) + s( vUv - p * .5 ); gl_FragColor = vec4( c * .25, 1. ); }`, { b: { value: this.bolk.map((q) => q.texture) }, p: { value: new THREE.Vector2(1 / W, 1 / H) } });
    Object.assign(this.cam, { left: PLATE.x0, right: PLATE.x0 + PLATE.b, top: -PLATE.z0, bottom: -(PLATE.z0 + PLATE.d), near: 0, far: 10 }); this.cam.position.set(0, 5, 0); this.cam.rotation.x = -Math.PI / 2; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    for (const b of this.bolk) this.fyll(b, 1 / N); this.sum.tegn(r, this.ut);
  }
  /** Setter i gang programmene skyggen av disse tegnes med, uten å vente på dem. */
  start(L: THREE.Object3D[]) { startMed(this.r, this.en, L.filter((o) => o.layers.test(this.cam.layers)).map((o) => [o as THREE.Mesh, this.skyggemat(o as THREE.Mesh)]), this.cam, this.skjult); for (const p of [this.legg, this.demp]) startMed(this.r, this.bolk[0], [[p.mesh, p.mesh.material]], p.cam); }
  /** Roten til alt som står på benken. */
  sett(tilstand: THREE.Object3D | number) {
    if (typeof tilstand === 'number') { if (Math.abs(tilstand - this.t) > 0.02 || tilstand === 0 || tilstand === 1) { this.t = tilstand; this.endret(); } } else { this.kast = tilstand; this.endret(); }
  }
  /** Meld fra når geometri endres uten at noe flytter seg (væskenivå, form). */
  endret() { this.rester = BenkSkygge.BOLKER * this.runder; this.runde = 0; }
  /** Målene er tomme etter at WebGL-konteksten har vært borte. */
  forfra() { for (const b of this.bolk) this.fyll(b, 1 / BenkSkygge.BOLKER); this.sum.tegn(this.r, this.ut); this.endret(); }
  /** Skyggene er ikke ferdig regnet etter at noe flyttet seg. */
  get aktiv() { return this.rester > 0; }
  /** Regn hele ringen nå (stillbilder, første bilde). */
  fullfor() { if (!this.kast) return; for (let i = 0; i < BenkSkygge.BOLKER; i++) this.enBolk(); this.rester = 0; this.sum.tegn(this.r, this.ut); }
  oppdater() {
    if (!this.kast) return;
    let h = 0, k = 0; this.kast.updateWorldMatrix(true, true);
    this.kast.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) { const e = o.matrixWorld.elements; const kabel = o.name === 'kabel' ? ((o as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute).version : 0; h = (h * 31 + kabel * 37 + e[12] * 7919 + e[13] * 104729 + e[14] * 1299709 + e[0] * 611 + e[5] * 937 + e[1] * 173 + e[8] * 291) % 1e9; k++; } });
    const m = k + ':' + h.toFixed(3); if (m !== this.merke) { this.merke = m; this.endret(); }
    if (this.rester > 0) { this.enBolk(this.runde); this.rester--; this.sum.tegn(this.r, this.ut); if (this.rester % BenkSkygge.BOLKER === 0) this.runde++; }
  }
  private fyll(b: THREE.WebGLRenderTarget, v: number) { const c = this.r.getClearColor(new THREE.Color()), a = this.r.getClearAlpha(), f = this.r.getRenderTarget(); this.r.setRenderTarget(b); this.r.setClearColor(new THREE.Color().setRGB(v, v, v, THREE.LinearSRGBColorSpace), 1); this.r.clear(true, false, false); this.r.setClearColor(c, a); this.r.setRenderTarget(f); }
  /** Første runde (0) erstatter delen, de neste blandes inn i snittet. */
  private enBolk(runde = 0) {
    const b = this.bolk[this.nummer], start = this.nummer, r = this.r; this.nummer = (this.nummer + 1) % BenkSkygge.BOLKER;
    const alle = (this.t < 0.5 ? this.d.dag : this.d.morkt).prover, tot = Math.min(alle.length, this.n * BenkSkygge.BOLKER), sum = [0, 0, 0];
    for (let i = 0; i < tot; i++) for (let c = 0; c < 3; c++) sum[c] += alle[i][3 + c];
    const bytt: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    this.kast!.traverseVisible((o) => { const m = o as THREE.Mesh; if (m.material && o.layers.test(this.cam.layers)) { bytt.push([m, m.material]); m.material = this.skyggemat(m); } });
    if (runde) { this.demp.u.k.value = runde / (runde + 1); this.demp.tegn(r, b); } else this.fyll(b, 0);
    const del = 1 / (runde + 1), auto = r.shadowMap.autoUpdate, foer = r.getRenderTarget(), rens = r.autoClear; r.shadowMap.autoUpdate = false;
    for (let i = start; i < tot; i += BenkSkygge.BOLKER) {
      const p = alle[i]; this.lys.value.set(p[0], p[1], p[2]); if (runde) { const a = i * 2.4 + runde * 1.9, q = 0.05 + 0.03 * ((i * 7 + runde * 3) % 4); this.lys.value.x += Math.cos(a) * q; this.lys.value.z += Math.sin(a) * q; this.lys.value.y = Math.max(0.06, this.lys.value.y + Math.sin(a * 1.7) * q * 0.7); this.lys.value.normalize(); } this.fyll(this.en, 1); r.setRenderTarget(this.en); r.autoClear = false; r.render(this.kast as THREE.Scene, this.cam);
      this.legg.u.w.value.set(p[3] / sum[0] * del, p[4] / sum[1] * del, p[5] / sum[2] * del); this.legg.tegn(r, b);
    }
    r.shadowMap.autoUpdate = auto; r.autoClear = rens; r.setRenderTarget(foer);
    for (const [m, mat] of bytt) m.material = mat;
  }
  private skyggemat(m: THREE.Mesh): THREE.Material {
    if (!m.isMesh || m.userData.skygge === false || m.name === 'kaustikk') return this.skjult;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshPhysicalMaterial, v = m.userData.skygge as number | THREE.Color | undefined;
    if (v === undefined && (!mat.visible || mat.blending === THREE.AdditiveBlending)) return this.skjult;
    const glass = mat.transparent || mat.transmission > 0, c = v instanceof THREE.Color ? v : new THREE.Color().setScalar(v ?? (glass ? 0.93 : 0)), k = c.getHexString() + (m as THREE.InstancedMesh).isInstancedMesh;
    let s = this.mats.get(k);
    if (!s) this.mats.set(k, s = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, uniforms: { lys: this.lys, T: { value: new THREE.Vector3(c.r, c.g, c.b) } },
      vertexShader: /* glsl */`uniform vec3 lys; varying vec3 vN; varying float vY; void main() { mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = M * instanceMatrix;
        #endif
        vec4 p = M * vec4( position, 1. ); vN = mat3( M ) * normal; vY = p.y; p.xz -= lys.xz / lys.y * max( p.y, 0. ); p.y = clamp( p.y, 0., 4. ); gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: /* glsl */`uniform vec3 lys, T; varying vec3 vN; varying float vY; void main() { if ( vY < - .004 ) discard; float c = max( abs( dot( normalize( vN ), lys ) ), .12 ); gl_FragColor = vec4( T.r + T.g + T.b > 0. ? pow( T, vec3( 1. / c ) ) : vec3( 0. ), 1. ); }`,
    }));
    return s;
  }
  dispose() { [this.en, this.ut, ...this.bolk].forEach((q) => q.dispose()); this.legg.dispose(); this.demp.dispose(); this.sum.dispose(); this.mats.forEach((m) => m.dispose()); this.skjult.dispose(); }
}

// ------------------------------------------------------------------ speiling i benken

type Kar = { flate: { y: number }; radius: number; visual?: { lag: { sigma: number[]; turbiditet: number; spredfarge: number[]; emisjon: number[] }[] } };

/**
 * Gjenstandene på benken, tegnet speilvendt om platen i halv oppløsning med enkel lyssetting. rgb = lys, a = andel av rommets
 * speiling som slipper forbi. Effekter på lag 2 (flammer, damp) tegnes oppå med sine egne materialer.
 */
class Speil {
  private mal: THREE.WebGLRenderTarget; private kam = new THREE.PerspectiveCamera(); private mats = new WeakMap<THREE.Material, THREE.ShaderMaterial>(); private kar = new WeakMap<THREE.Object3D, THREE.ShaderMaterial>(); private alle = new Set<THREE.ShaderMaterial>(); private varianter = new Set<string>(); private skjult = new THREE.MeshBasicMaterial({ visible: false });
  private flip = new THREE.Matrix4().makeScale(1, -1, 1); private e: { value: THREE.Texture };
  u = { uSpeil: { value: null as THREE.Texture | null }, uSpeilD: { value: null as THREE.Texture | null }, uSpeilP: { value: new THREE.Vector4() }, uSpeilNF: { value: new THREE.Vector2(0.02, 20) } };
  constructor(env: THREE.Texture) {
    this.e = { value: env }; this.mal = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const d = this.mal.depthTexture = new THREE.DepthTexture(8, 8, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.u.uSpeil.value = this.mal.texture; this.u.uSpeilD.value = d;
    this.kam.matrixAutoUpdate = this.kam.matrixWorldAutoUpdate = false;
    this.kam.updateWorldMatrix = () => false;     // getWorldDirection() i effektene ville regnet ut den inverse på nytt uten speilingen
  }
  /** Setter i gang programmene speilbildet av disse tegnes med, uten å vente på dem. */
  start(r: THREE.WebGLRenderer, L: THREE.Object3D[]) { startMed(r, this.mal, L.filter((o) => o.layers.mask & 3).map((o) => [o as THREE.Mesh, this.materiale(o as THREE.Mesh)]), this.kam, this.skjult); }
  tegn(r: THREE.WebGLRenderer, kast: THREE.Object3D | undefined, k: THREE.PerspectiveCamera) {
    const P = this.u.uSpeilP.value, m0 = r.getRenderTarget(); P.w = 0; if (!kast || k.matrixWorld.elements[13] < 0.01) return;
    const v = r.getDrawingBufferSize(new THREE.Vector2()), b = m0?.width ?? v.x, h = m0?.height ?? v.y, bytt: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    let effekter = false;
    kast.traverseVisible((o) => { const m = o as THREE.Mesh; if (m.material && m.layers.mask & 3) { bytt.push([m, m.material]); m.material = this.materiale(m); } else if (m.material && m.layers.mask & 4) effekter = true; });
    if (bytt.length || effekter) {
      if (this.mal.width !== b >> 1 || this.mal.height !== h >> 1) this.mal.setSize(Math.max(2, b >> 1), Math.max(2, h >> 1));
      this.kam.matrixWorld.multiplyMatrices(this.flip, k.matrixWorld); this.kam.matrixWorldInverse.multiplyMatrices(k.matrixWorldInverse, this.flip); this.kam.projectionMatrix.copy(k.projectionMatrix); this.kam.projectionMatrixInverse.copy(k.projectionMatrixInverse); this.kam.near = k.near; this.kam.far = k.far;
      const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(), rens = r.autoClear, sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = false;
      r.setRenderTarget(this.mal); r.setClearColor(0, 1); r.clear(); this.kam.layers.mask = 3; r.render(kast as THREE.Scene, this.kam); if (effekter) { const d = FX.uHarDybde.value; FX.uHarDybde.value = 0; this.kam.layers.mask = 4; r.render(kast as THREE.Scene, this.kam); FX.uHarDybde.value = d; }
      r.setRenderTarget(m0); r.setClearColor(c, a); r.autoClear = rens; r.shadowMap.autoUpdate = sm;
      P.set(1 / b, 1 / h, h / b, k.projectionMatrix.elements[5]); this.u.uSpeilNF.value.set(k.near, k.far);
    }
    for (const [m, q] of bytt) m.material = q;
  }
  private materiale(m: THREE.Mesh): THREE.Material {
    if (!m.isMesh || m.name === 'kaustikk' || m.name === 'viser' || m.userData.speil === false) return this.skjult;
    const kar = m.userData.kar as Kar | undefined, q = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshPhysicalMaterial;
    if (kar) {
      let s = this.kar.get(m); if (!s) { s = this.lag(null, true, m.material as THREE.Material); this.kar.set(m, s); }
      const l = kar.visual?.lag[0], x = s.uniforms; x.uNiva.value = l ? kar.flate.y : -1; x.uR.value = kar.radius * 100; if (l) { x.uSigma.value.set(...(l.sigma as [number, number, number]), l.turbiditet); x.uSpred.value.setRGB(...(l.spredfarge as [number, number, number])); x.uEmi.value.setRGB(...(l.emisjon as [number, number, number])).multiplyScalar(0.028); }
      return s;
    }
    if (!q.visible || q.blending === THREE.AdditiveBlending || q.blending === THREE.MultiplyBlending || (m.layers.mask & 1 && q.transparent && !q.color)) return this.skjult;
    let s = this.mats.get(q); if (!s) { s = this.lag(q, q.transparent || q.transmission > 0, q); this.mats.set(q, s); }
    if (q.emissive) s.uniforms.uEmi.value.copy(q.emissive).multiplyScalar(q.emissiveIntensity); return s;
  }
  private lag(q: THREE.MeshPhysicalMaterial | null, glass: boolean, kilde: THREE.Material) {
    const kart = !glass && q?.map ? q.map : null, s = new THREE.ShaderMaterial({
      name: 'speil', side: THREE.DoubleSide, transparent: glass, depthWrite: true, blending: glass ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor,
      defines: { MAKS_LOD: `${this.e.value.mipmaps!.length - 1}.`, ...(glass ? { GLASS: '' } : {}), ...(kart ? { KART: '' } : {}), ...(q?.vertexColors ? { HFARGE: '' } : {}) },
      uniforms: { env: this.e, kart: { value: kart }, uFarge: { value: q?.color?.clone() ?? new THREE.Color(1, 1, 1) }, uRM: { value: new THREE.Vector2(q?.roughness ?? 0.4, q?.metalness ?? 0) }, uOp: { value: q ? (q.transmission > 0 ? 0.15 : q.opacity) : 0 }, uNiva: { value: -1 }, uR: { value: 3 }, uSigma: { value: new THREE.Vector4() }, uSpred: { value: new THREE.Color() }, uEmi: { value: new THREE.Color(0, 0, 0) } },
      vertexShader: /* glsl */`varying vec3 vP, vN, vL; varying vec2 vU;
        #ifdef HFARGE
          attribute vec3 color; varying vec3 vF;
        #endif
        void main() { mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = M * instanceMatrix;
        #endif
        #ifdef HFARGE
          vF = color;
        #endif
        vec4 p = M * vec4( position, 1. ); vP = p.xyz; vL = position; vN = mat3( M ) * normal; vU = uv; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: /* glsl */`varying vec3 vP, vN, vL; varying vec2 vU; uniform samplerCube env; uniform sampler2D kart; uniform vec3 uFarge, uSpred, uEmi; uniform vec2 uRM; uniform float uOp, uNiva, uR; uniform vec4 uSigma;
        #ifdef HFARGE
          varying vec3 vF;
        #endif
        void main() { if ( vP.y < - .001 ) discard; vec3 V = normalize( cameraPosition - vP ), N = normalize( vN ); if ( dot( N, V ) < 0. ) N = - N; float c = max( dot( N, V ), 0. );
          vec3 irr = textureLod( env, N, MAKS_LOD ).rgb, sp = textureLod( env, reflect( - V, N ), MAKS_LOD * uRM.x * ( 2. - uRM.x ) ).rgb, f = uFarge;
          #ifdef KART
            f *= texture2D( kart, vU ).rgb;
          #endif
          #ifdef HFARGE
            f *= vF;
          #endif
          #ifdef GLASS
            float F = .08 + .92 * pow( 1. - c, 5. ), T = ( 1. - F ) * ( 1. - .55 * smoothstep( .85, 1., 1. - c * c ) ) * ( 1. - uOp ); vec3 C = sp * F + f * irr * uOp;
            if ( vL.y < uNiva && uNiva > 0. ) { float l = uR * c; vec3 t = exp( - uSigma.rgb * 2.303 * l ); float u = exp( - uSigma.w * l ); C += uSpred * irr * ( 1. - u ) * .5 + irr * t * u * .35 + uEmi * l; T *= .5 * u * dot( t, vec3( .333 ) ); }
            gl_FragColor = vec4( C, T );
          #else
            vec3 F0 = mix( vec3( .04 ), f, uRM.y ); gl_FragColor = vec4( f * ( 1. - uRM.y ) * irr + sp * ( F0 + ( 1. - F0 ) * pow( 1. - c, 5. ) * ( 1. - uRM.x ) ) + uEmi, 0. );
          #endif
        }`,
    }); this.alle.add(s);
    // Slettes sammen med det det speiler. Ett eksempel av hvert slag beholdes, ellers kastes programmet og må lages på nytt.
    const v = JSON.stringify(s.defines) + glass; if (!this.varianter.has(v)) this.varianter.add(v); else kilde.addEventListener('dispose', () => { s.dispose(); this.alle.delete(s); }); return s;
  }
  dispose() { this.mal.depthTexture?.dispose(); this.mal.dispose(); this.alle.forEach((m) => m.dispose()); this.skjult.dispose(); }
}
