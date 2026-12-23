/** Rim på utsiden av et glass som er kaldere enn 0 °C: et tynt, hvitt lag av iskrystaller, tettest der glasset er kaldest. */
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, type IUniform } from 'three';
import { FX_LAG, FX_ORDEN } from '../effects/felles.ts';
import { profileRadius, type GlassProfile } from '../../lab/profiles.ts';

const N = 72;
export class Rim {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>; private u: { uRim: IUniform<number>; uY: IUniform<number>; uY0: IUniform<number> } = { uRim: { value: 0 }, uY: { value: 0 }, uY0: { value: 0 } };
  constructor(p: GlassProfile) {
    const ytre = p.outer.slice(1), H = p.height, n = 40, pos: number[] = [], nor: number[] = [], ix: number[] = [];
    for (let i = 0; i <= n; i++) {
      const y = 0.05 + ((H - 0.1) * i) / n, R = profileRadius(ytre, y) * 0.01 + 0.00016, a = 0.02, s = (profileRadius(ytre, Math.min(H, y + a)) - profileRadius(ytre, Math.max(0.03, y - a))) / (2 * a), l = Math.hypot(1, s);
      for (let k = 0; k <= N; k++) { const v = (2 * Math.PI * k) / N, c = Math.cos(v), q = Math.sin(v); pos.push(c * R, y * 0.01, q * R); nor.push(c / l, -s / l, q / l); if (i && k) { const j = i * (N + 1) + k; ix.push(j - N - 2, j - 1, j, j - N - 2, j, j - N - 1); } }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(ix);
    const m = new MeshStandardMaterial({ name: 'rim', color: 0xf2f6fa, roughness: 0.85, transparent: true, depthWrite: false }); m.customProgramCacheKey = () => 'rim';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRim;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRim = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vRim; uniform float uRim, uY, uY0;
        float rh( vec2 p ){ return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5 ); }
        float rn( vec2 p ){ vec2 i = floor( p ), f = p - i; f *= f * ( 3.0 - 2.0 * f ); return mix( mix( rh( i ), rh( i + vec2( 1, 0 ) ), f.x ), mix( rh( i + vec2( 0, 1 ) ), rh( i + 1.0 ), f.x ), f.y ); }`)
        .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        { // Buelengden rundt glasset og høyden, i mm. Kornene er nåler som gror i klynger, og kanten øverst er ujevn.
          vec2 q = vec2( atan( vRim.z, vRim.x ) * length( vRim.xz ), vRim.y ) * 1000.0; float klyng = rn( q * 0.16 ) * 0.6 + rn( q * 0.42 + 9.0 ) * 0.4, korn = rn( q * vec2( 3.4, 2.3 ) + 4.0 * rn( q * 1.1 ) ) * 0.6 + rn( q * 6.5 ) * 0.4;
          float kant = smoothstep( uY + 0.007, uY - 0.012, vRim.y + ( klyng - 0.5 ) * 0.022 ) * smoothstep( uY0 - 0.001, uY0 + 0.003, vRim.y + ( korn - 0.5 ) * 0.003 );
          float dekke = smoothstep( 1.02 - 1.05 * uRim, 1.45 - 0.95 * uRim, klyng * 0.62 + korn * 0.62 ); diffuseColor.a = kant * uRim * ( 0.16 + 0.74 * dekke ); diffuseColor.rgb *= 0.86 + 0.18 * korn; }`);
    };
    this.mesh = new Mesh(g, m); this.mesh.name = 'rim'; this.mesh.raycast = () => {}; this.mesh.userData.skygge = false; this.mesh.layers.set(FX_LAG.effekt); this.mesh.renderOrder = FX_ORDEN.utenfor; // tegnes etter glasset det sitter på, se pipeline.ts
  }
  /** mengde 0–1, y = væskeflata inne, y0 = væska utenfor (m over bunnen). */
  sett(mengde: number, y: number, y0: number): void { this.mesh.visible = mengde > 0.01; this.u.uRim.value = mengde; this.u.uY.value = y; this.u.uY0.value = y0; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
