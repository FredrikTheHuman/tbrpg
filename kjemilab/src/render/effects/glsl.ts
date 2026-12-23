/** GLSL-biter som effektene deler. GLSL3 (WebGL2) gjennom three.js sin ShaderMaterial. */

/** Støytekstur, dybde, miljørefleksjon og småverktøy. Forutsetter `fxUniforms()` på materialet. */
export const FELLES = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uStoy;
uniform sampler2D uDybde; uniform float uHarDybde; uniform vec2 uNF; uniform vec2 uOppl;
uniform sampler2D uFarge; uniform float uHarFarge;
uniform sampler2D uMiljo; uniform float uHarMiljo; uniform float uMiljoStyrke; uniform float uMiljoRot; uniform float uMiljoLod;
uniform float uLysskala;
#define PI 3.14159265

float saturate1(float x){ return clamp(x,0.,1.); }
/* fortegnsstøy i [-1,1], tre uavhengige kanaler. Teksturen gjentar seg hver 1. */
vec3 stoy3(vec3 p){ return texture(uStoy,p).rgb*2.-1.; }
float stoy1(vec3 p){ return texture(uStoy,p).r*2.-1.; }
float celler(vec3 p){ return texture(uStoy,p).a; }
/* «Interleaved gradient noise»: jevn, fast rasterforskyvning som skjuler stegene i strålefølgingen. */
float raster(vec2 f){ return fract(52.9829189*fract(dot(f,vec2(.06711056,.00583715)))); }

/* Lineær avstand langs kameraets synsakse til det ugjennomsiktige bildet bak. */
float sceneZ(vec2 frag){
  float z=texture(uDybde,frag/uOppl).x;
  return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));
}
/* Omgivelse i retning d. lod 0 = skarp. Uten miljøkart: et rom med lyst vindu og grått tak. */
vec3 miljo(vec3 d, float lod){
  if(uHarMiljo>.5){
    float a=atan(d.z,d.x)+uMiljoRot;
    vec2 uv=vec2(fract(a/(2.*PI)+.5), asin(clamp(d.y,-1.,1.))/PI+.5);
    return textureLod(uMiljo,uv,lod+uMiljoLod).rgb*uMiljoStyrke;
  }
  vec3 c=mix(vec3(.10,.095,.09),vec3(.42,.43,.45),smoothstep(-.3,.9,d.y));
  vec2 w=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
  float k=.03+.05*lod;
  float v=smoothstep(.45+k,.45-k,abs(abs(w.x)-1.1))*smoothstep(.33+k,.33-k,abs(w.y-.42));
  return (c+v*vec3(5.2,5.6,6.2))*uMiljoStyrke;
}
float fresnel(float c, float n){
  /* eksakt upolarisert Fresnel for overgang luft→n sett utenfra */
  float g=sqrt(max(n*n-1.+c*c,0.));
  float a=(g-c)/(g+c), b=((g+c)*c-1.)/((g-c)*c+1.);
  return .5*a*a*(1.+b*b);
}
/* ∫ exp(-x²) fra 0 til x, skalert til [-1,1] */
float erf1(float x){ float s=sign(x), a=abs(x); float t=1.+a*(.278393+a*(.230389+a*(.000972+a*.078108))); t*=t; return s*(1.-1./(t*t)); }
/* Middelverdien av exp(-(d/w)²) når d går lineært fra a til b: tynne flammefronter uten bånd. */
float skall(float a, float b, float w){
  float h=b-a;
  if(abs(h)<w*.08){ float m=.5*(a+b)/w; return exp(-m*m); }
  return .886227*w*(erf1(b/w)-erf1(a/w))/h;
}
`;

export const VOLUM_VERT = /* glsl */ `
uniform vec3 uSenter;
varying vec3 vL;
void main(){
  vL=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  /* Dybden er volumets midtplan, så effekten kan dybdetestes også uten dybdetekstur. */
  vec4 c=projectionMatrix*modelViewMatrix*vec4(uSenter,1.);
  gl_Position.z=clamp(c.z/c.w,-1.,1.)*gl_Position.w;
}`;

/**
 * Effekter i en beholder tegnes etter glasset (FX_ORDEN), så de må selv vite hva som dekker dem: hele veggen når den er av porselen
 * eller plast, ellers skrivefeltet eller etiketten. uDekke = munningens høyde og radius, tett vegg (0/1), ytterradius. uMerke = fi0, fi1, y0, y1.
 */
export const DEKKE_GLSL = /* glsl */ `
uniform vec4 uDekke, uMerke;
bool skjult(vec3 kam, vec3 p){
  if(uDekke.z>.5){ if(p.y>=uDekke.x) return false; if(kam.y<=uDekke.x) return true; return length(mix(p,kam,(uDekke.x-p.y)/(kam.y-p.y)).xz)>uDekke.y; }
  if(uMerke.w<=uMerke.z) return false;
  vec3 d=kam-p; float a=dot(d.xz,d.xz), b=dot(p.xz,d.xz), c=dot(p.xz,p.xz)-uDekke.w*uDekke.w, h=b*b-a*c; if(h<=0.) return false;
  vec3 q=p+d*((sqrt(h)-b)/max(a,1e-9)); float fi=atan(q.x,q.z); return fi>uMerke.x&&fi<uMerke.y&&q.y>uMerke.z&&q.y<uMerke.w;
}`;

/** Rammen rundt et strålefulgt volum. `kropp` definerer vec4 volum(ro, rd, t0, t1, jitter). */
export const volumFrag = (kropp: string) => /* glsl */ `
uniform vec3 uKam, uFrem, uBMin, uBMaks;
uniform float uTid, uStegF, uStegN;
varying vec3 vL;
${FELLES}${DEKKE_GLSL}
/* Skjæring stråle–sylinder om y-aksen. Returnerer tomt intervall ved bom. */
vec2 sylinder(vec3 ro, vec3 rd, float R){
  float a=dot(rd.xz,rd.xz), b=dot(ro.xz,rd.xz), c=dot(ro.xz,ro.xz)-R*R, h=b*b-a*c;
  if(h<0.) return vec2(1.,-1.);
  h=sqrt(h); return vec2(-b-h,-b+h)/max(a,1e-9);
}
${kropp}
void main(){
  vec3 rd=normalize(vL-uKam);
  vec3 inv=1./(rd+vec3(1e-9)), a=(uBMin-uKam)*inv, b=(uBMaks-uKam)*inv, lo=min(a,b), hi=max(a,b);
  float t0=max(max(lo.x,max(lo.y,lo.z)),0.), t1=min(hi.x,min(hi.y,hi.z));
  if(uHarDybde>.5) t1=min(t1,sceneZ(gl_FragCoord.xy)/max(dot(rd,uFrem),1e-4));
  if(t1<=t0||skjult(uKam,uKam+rd*mix(t0,t1,.5))) discard;
  gl_FragColor=volum(uKam,rd,t0,t1,raster(gl_FragCoord.xy));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
