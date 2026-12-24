/**
 * Klar vannslange. Den ser ut som en massiv glassaktig stav når den er full av vann, og en ser vannet på luftboblene som følger med.
 * `aLangs`: retningen langs slangen og avstanden fra stussen på kjøleren, m.
 */
import { BufferAttribute, CylinderGeometry, Mesh, MeshStandardMaterial, type IUniform } from 'three';
import { MILJO } from '../equipment-glass.ts';
import { koble } from '../equipment-material.ts';

export interface Vannmat { mat: MeshStandardMaterial; /** Hvor langt vannet har rent, m, målt fra stussen. Fra og til. */ uVann: IUniform<[number, number]>; uStrom: IUniform<number> }
export function vannmateriale(r: number): Vannmat {
  const mat = new MeshStandardMaterial({ name: 'kabel:vann', color: 0xe6eeee, roughness: 0.16, metalness: 0, transparent: true }), uVann = { value: [0, 0] as [number, number] }, uStrom = { value: 0 }, uTykk = { value: r };
  koble(mat, 'vannslange', (s) => {
    Object.assign(s.uniforms, { uVann, uStrom, uTykk });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLangs; varying vec4 vLangs;').replace('#include <project_vertex>', '#include <project_vertex>\nvLangs = vec4( mat3( modelViewMatrix ) * aLangs.xyz, aLangs.w );');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uVann[2]; uniform float uStrom, uTykk; varying vec4 vLangs;\nfloat slump( float n ) { return fract( sin( n * 91.17 ) * 4375.85 ); }\n${MILJO}\nvoid main() {`)
      .replace('#include <opaque_fragment>', /* glsl */`
        vec3 vR = normalize( vViewPosition ); float nv = saturate( dot( normal, vR ) ), x = sqrt( 1.0 - nv * nv ), s = vLangs.w;
        float c = dot( normal, normalize( cross( vR, vLangs.xyz ) ) ), vann = smoothstep( uVann[0] - 0.002, uVann[0] + 0.002, s ) * smoothstep( uVann[1] + 0.002, uVann[1] - 0.002, s );
        // Full slange er en linse og snur bildet. I en tom slange ses veggen for seg.
        vec3 d = refract( - vR, normal, 0.72 ); d = normalize( d - 1.2 * normal * dot( d, normal ) * ( 1.0 - nv ) );
        vec3 inn = mix( totalDiffuse, uMiljoRetn( d, 0.22 ), 0.5 ) * mix( vec3( 0.93, 0.96, 0.95 ), vec3( 0.80, 0.89, 0.92 ), vann );
        float vegg = smoothstep( 0.62, 0.7, x ) * smoothstep( 0.86, 0.74, x ), kant = smoothstep( 0.7, 0.98, x ), a = mix( 0.2 + 0.28 * vegg, 0.34, vann );
        a = mix( a, 0.93, kant ); inn = mix( inn, totalDiffuse * mix( vec3( 0.9, 0.94, 0.93 ), vec3( 0.66, 0.76, 0.79 ), vann ), kant * 0.75 );
        // Bobler, lange av farten. De trekkes mot midten av strømmen.
        float q = ( s - uStrom ) / 0.021, n = floor( q ), e = 9.0; for ( float j = -1.0; j < 1.5; j += 1.0 ) { float h = slump( n + j ), rb = 0.13 + 0.2 * slump( n + j + 0.37 ); if ( h < 0.42 ) continue;
          vec2 b = vec2( ( q - n - j - 0.2 - 0.6 * slump( n + j + 0.71 ) ) * 0.021 / ( uTykk * rb * ( 1.6 + 1.6 * h ) ), ( c * 1.12 - ( slump( n + j + 0.13 ) - 0.5 ) * 0.7 ) / rb ); e = min( e, dot( b, b ) ); }
        float ring = smoothstep( 1.0, 0.72, e ) * smoothstep( 0.25, 0.7, e ), kjerne = smoothstep( 0.75, 0.1, e );
        inn = mix( inn, inn * 0.45, ring * vann ); inn = mix( inn, totalDiffuse * 1.15 + uMiljoRetn( normal, 0.3 ) * 0.25, kjerne * vann * 0.85 ); a = mix( a, 0.85, max( ring, kjerne ) * vann );
        gl_FragColor = vec4( inn + totalSpecular, clamp( a + max( totalSpecular.r, totalSpecular.g ), 0.0, 1.0 ) );`);
  });
  return { mat, uVann, uStrom };
}
/** Et lite stykke, så skjermkortet får lage programmet før kjøleren settes opp. */
export function vannprove(): { object: Mesh; dispose(): void } {
  const m = vannmateriale(0.0055), g = new CylinderGeometry(0.0055, 0.0055, 0.05, 8, 1, true), n = g.getAttribute('position').count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4 + 1] = 1; a[i * 4 + 3] = i / n; }
  g.deleteAttribute('uv'); g.setAttribute('aLangs', new BufferAttribute(a, 4)); const object = new Mesh(g, m.mat); object.castShadow = object.receiveShadow = true; return { object, dispose: () => { g.dispose(); m.mat.dispose(); } };
}
