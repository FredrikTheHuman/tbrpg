/**
 * Strålesporing gjennom én beholder, i lokale centimeter. Glasset er en ekte dielektrisk kropp:
 * yttervegg, innervegg, bunn og kant er kjeglestubber som skjæres analytisk, og væskene ligger inni med
 * hver sin overflate: et høydefelt med bølger, virvel og menisk over det vannrette planet. Deles av fragmentskyggeleggeren (det man ser)
 * og fotonskyggeleggeren (skygge og kaustikk på benken).
 */
import { KROPP_GLSL } from './kropper.ts';

export const KJERNE = /* glsl */ `
#define PI 3.14159265
#define N_GLASS 1.474
uniform vec4 uS[MAKS_SEG];   // y0, y1, a, k der r = a + k·y. Flatt segment: y0 = y1, a = rmin, k = rmax
uniform vec4 uNo[MAKS_SEG];  // glatte normaler (r, y) i hver ende, ut av glasset
uniform ivec2 uAnt;          // yttersegmenter (med kant), alle segmenter
uniform vec3 uForm;          // kasse: halv side, vegg, bunn · u: a, r, R
uniform float uTopp;         // høyden til munningsplanet
uniform int uNL;
uniform vec3 uOpp;           // væskeflatens normal, lokalt
uniform vec4 uLag[3];        // flatens høyde langs uOpp, radius ved flaten, menisk (cm), brytningsindeks
uniform float uMenL;
uniform highp sampler2D uFelt; // høydefelt over (x, z): overflate, grenseflate, overflatens helning i x og z (cm)
uniform vec3 uFeltK;         // 1/bredden av feltet for overflate og grenseflate (0 = blikkstille), rutestørrelse
uniform vec4 uFeltG;         // laveste og høyeste utslag: overflate, grenseflate
uniform vec4 uAbs[3];        // absorpsjon per cm, spredning per cm
uniform vec3 uDag[3];        // dagslys som blir tatt opp og sendt ut igjen, i forhold til en hvit flate
#ifdef UROR
uniform vec4 uAbsH;          // det samme i høyre arm (x > 0). uAbs gjelder den venstre
#endif
uniform vec4 uSed;           // høyde i midten (<0: ingen), kuvning, radius, kornhøyde
uniform vec3 uGlassAbs;

const float EPS = 2e-4;
float gKrum = 0.;            // krumning (1/cm) i siste treff: krappe buer sprer strålebunten i pikselen

void kjegle(int i, vec3 o, vec3 d, float s, inout float tB, inout float fB, inout int iB) {
  vec4 S = uS[i], N = uNo[i];
  if (S.y - S.x < 1e-4) {
    if (d.y * (N.y + N.w) * s <= 0.) return;
    float t = (S.x - o.y) / d.y;
    if (!(t > EPS && t < tB)) return;
    float r = length(o.xz + d.xz * t);
    if (r < S.z || r > S.w) return;
    tB = t; iB = i; fB = (r - S.z) / max(S.w - S.z, 1e-5);
    return;
  }
  float rr = S.z + S.w * o.y, dr = S.w * d.y;
  float A = dot(d.xz, d.xz) - dr * dr, B = dot(o.xz, d.xz) - rr * dr, C = dot(o.xz, o.xz) - rr * rr;
  float disc = B * B - A * C;
  if (disc < 0.) return;
  float q = -(B + (B < 0. ? -1. : 1.) * sqrt(disc)), side = (N.x + N.z) * s;
  for (int j = 0; j < 2; j++) {
    float t = j == 0 ? q / A : C / q, y = o.y + d.y * t, r = rr + dr * t;
    if (!(t > EPS && t < tB) || y < S.x || y > S.y || r < 0.) continue;
    if ((dot(o.xz + d.xz * t, d.xz) - r * dr) * side <= 0.) continue;
    tB = t; iB = i; fB = (y - S.x) / (S.y - S.x);
  }
}
vec3 segNormal(int i, float f, vec3 p) {
  vec4 S = uS[i]; float dy = S.y - S.x;
  gKrum = length(uNo[i].xy - uNo[i].zw) / max(dy < 1e-4 ? S.w - S.z : dy * sqrt(1. + S.w * S.w), .01);
  vec2 n = mix(uNo[i].xy, uNo[i].zw, f);
  return normalize(vec3(p.xz / max(length(p.xz), 1e-5) * n.x, n.y).xzy);
}

#ifdef KASSE
float boks(vec3 o, vec3 d, vec3 a, vec3 b, bool inne, out vec3 n) {
  vec3 v = 1. / d, t0 = (a - o) * v, t1 = (b - o) * v, lo = min(t0, t1), hi = max(t0, t1);
  float inn = max(lo.x, max(lo.y, lo.z)), ut = min(hi.x, min(hi.y, hi.z));
  if (inne) { n = ut == hi.x ? vec3(sign(d.x), 0., 0.) : ut == hi.y ? vec3(0., sign(d.y), 0.) : vec3(0., 0., sign(d.z)); return ut > EPS ? ut : 1e9; }
  if (inn > ut || inn < EPS) return 1e9;
  n = inn == lo.x ? vec3(-sign(d.x), 0., 0.) : inn == lo.y ? vec3(0., -sign(d.y), 0.) : vec3(0., 0., -sign(d.z));
  return inn;
}
bool treffGlass(vec3 o, vec3 d, out float t, out vec3 n, out bool ytre) {
  float h = uForm.x, H = h + uForm.y; vec3 n1, n2;
  float a = boks(o, d, vec3(-H, 0., -H), vec3(H, uTopp, H), true, n1);
  float b = boks(o, d, vec3(-h, uForm.z, -h), vec3(h, uTopp + 1., h), false, n2);
  ytre = a <= b; t = min(a, b); n = ytre ? n1 : -n2;
  return t < 1e8;
}
bool treffVegg(vec3 o, vec3 d, out float t, out vec3 n) {
  float h = uForm.x;
  t = boks(o, d, vec3(-h, uForm.z, -h), vec3(h, uTopp + 50., h), true, n); n = -n;
  return t < 1e8 && o.y + d.y * t < uTopp;
}
#elif defined(UROR)
// Senterlinjen: to loddrette bein i x = ±a over buen med sentrum (0, a + R).
float uAvst(vec3 p, out vec3 q) {
  float a = uForm.x, yc = a + uForm.z;
  vec3 c = p.y > yc ? vec3(p.x < 0. ? -a : a, p.y, 0.) : vec3(0., yc, 0.) + a * normalize(vec3(p.x, min(p.y - yc, -1e-4), 0.));
  q = p - c; return length(q);
}
/** 0 i venstre arm, 1 i høyre. Løsningene går mykt over i hverandre gjennom buen. */
float armVed(vec3 p) { float x = p.x / uForm.x, l = clamp((p.y - uForm.x - uForm.z) * .5, 0., 1.); return smoothstep(-.8, .8, mix(x, sign(x), l)); }
bool treffU(vec3 o, vec3 d, float r, float s, out float t, out vec3 n) {
  // Avstandsfeltet er eksakt, så kulesporing trenger få steg. s = +1: vi er på utsiden av radien r.
  vec3 q; t = 1e-3;
  for (int i = 0; i < 40; i++) {
    vec3 p = o + d * t; float e = (uAvst(p, q) - r) * s;
    if (e < 4e-4) { n = q / max(length(q), 1e-5); if (dot(d, n) * s < 0.) return true; e = 2e-3; }
    t += e; if (t > 40.) break;
    if (p.y > uTopp + .05) break;
  }
  t = 1e9; return false;
}
bool treffGlass(vec3 o, vec3 d, out float t, out vec3 n, out bool ytre) {
  float a, b; vec3 n1, n2;
  treffU(o, d, uForm.z, -1., a, n1); treffU(o, d, uForm.y, 1., b, n2);
  float c = d.y > 0. ? (uTopp - o.y) / d.y : 1e9;
  if (c < a) { a = c; n1 = vec3(0., 1., 0.); }
  ytre = a <= b; t = min(a, b); n = ytre ? n1 : -n2;
  return t < 1e8;
}
bool treffVegg(vec3 o, vec3 d, out float t, out vec3 n) {
  bool ok = treffU(o, d, uForm.y, -1., t, n); n = -n;
  return ok && o.y + d.y * t < uTopp;
}
#else
bool treffGlass(vec3 o, vec3 d, out float t, out vec3 n, out bool ytre) {
  t = 1e9; float f = 0.; int k = -1;
  for (int i = 0; i < uAnt.y; i++) kjegle(i, o, d, 1., t, f, k);
  if (k < 0) return false;
  ytre = k < uAnt.x; n = segNormal(k, f, o + d * t);
  return true;
}
bool treffVegg(vec3 o, vec3 d, out float t, out vec3 n) {
  t = 1e9; float f = 0.; int k = -1;
  for (int i = uAnt.x; i < uAnt.y; i++) kjegle(i, o, d, -1., t, f, k);
  if (k < 0) return false;
  n = segNormal(k, f, o + d * t);
  return true;
}
#endif

// ---------------------------------------------------------------- væskeflater

/** Absorpsjon og spredning i lag k ved punktet p. */
vec4 absVed(int k, vec3 p) {
#ifdef UROR
  return mix(uAbs[k], uAbsH, armVed(p));
#else
  return uAbs[k];
#endif
}

float forskyv(int k, vec3 p) {
  float D = uLag[k].z * exp(min(0., (length(p.xz) - uLag[k].y) / uMenL));
  if (uFeltK.x > 0.) D += k == uNL - 1 ? textureLod(uFelt, p.xz * uFeltK.x + .5, 0.).r : textureLod(uFelt, p.xz * uFeltK.y + .5, 0.).g;
  return D;
}
float flate(int k, vec3 p) { return dot(p, uOpp) - uLag[k].x - forskyv(k, p); }

/** Hvilket lag punktet ligger i. uNL = luftrommet over væsken. */
int lagVed(vec3 p) { int k = 0; for (int i = 0; i < uNL; i++) if (flate(i, p) > 0.) k = i + 1; return k; }
float brytning(int k) { return k >= uNL ? 1. : uLag[k].w; }

/** Skjæring med flate k. over: om vi er på oversiden. Bare skiven der flaten kan ligge, marsjeres. */
float treffFlate(int k, vec3 o, vec3 d, float over, float tMaks) {
  float s0 = dot(o, uOpp) - uLag[k].x, ds = dot(d, uOpp);
  vec2 g = k == uNL - 1 ? uFeltG.xy : uFeltG.zw;
  float lav = g.x - 1e-3, hoy = uLag[k].z + g.y + 1e-3;
  float iv = 1. / (abs(ds) < 1e-6 ? 1e-6 : ds), a = (lav - s0) * iv, b = (hoy - s0) * iv;
  float t0 = max(min(a, b), 0.), t1 = min(max(a, b), tMaks);
  if (t0 >= t1) return -1.;
  float tF = t0, fF = over * flate(k, o + d * t0);
  if (fF < 0.) return t0 > EPS ? t0 : -1.;
  // Høye bølger og dype virvler trenger tettere steg enn en flat overflate med menisk.
  int n = g.y - g.x > .35 ? FLATESTEG + FLATESTEG / 2 : FLATESTEG;
  for (int i = 1; i <= FLATESTEG + FLATESTEG / 2; i++) {
    if (i > n) break;
    float t = mix(t0, t1, .5 - .5 * cos(PI * float(i) / float(n)));
    float f = over * flate(k, o + d * t);
    if (f < 0.) {
      for (int j = 0; j < 3; j++) { float m = mix(tF, t, clamp(fF / (fF - f), .05, .95)), g = over * flate(k, o + d * m); if (g < 0.) { t = m; f = g; } else { tF = m; fF = g; } }
      return max(t, EPS);
    }
    tF = t; fF = f;
  }
  return -1.;
}
vec3 flateNormal(int k, vec3 p) {
  float r = max(length(p.xz), 1e-4), dD = uLag[k].z / uMenL * exp(min(0., (r - uLag[k].y) / uMenL));
  vec3 h = vec3(p.x, 0., p.z) / r * dD;
  if (uFeltK.x > 0.) {
    if (k == uNL - 1) h.xz += textureLod(uFelt, p.xz * uFeltK.x + .5, 0.).ba;
    else {
      vec2 u = p.xz * uFeltK.y + .5, e = vec2(uFeltK.z, 0.);
      h.xz += vec2(textureLod(uFelt, u + e.xy, 0.).g - textureLod(uFelt, u - e.xy, 0.).g, textureLod(uFelt, u + e.yx, 0.).g - textureLod(uFelt, u - e.yx, 0.).g) * uFeltK.y / (2. * uFeltK.z);
    }
  }
  return normalize(uOpp - h);
}

/** Upolarisert Fresnel. c = cos inn (>0), e = n1/n2. ct = cos ut. */
float fresnel(float c, float e, out float ct) {
  float s2 = e * e * (1. - c * c);
  if (s2 >= 1.) { ct = 0.; return 1.; }
  ct = sqrt(1. - s2);
  float a = (e * c - ct) / (e * c + ct), b = (c - e * ct) / (c + e * ct);
  return .5 * (a * a + b * b);
}
`;

/** Det som bare fragmentskyggeleggeren trenger: omgivelse, bakgrunn, spredning, bunnfall, trykk. */
export const SYN = /* glsl */ `
uniform samplerCube uKube;
uniform vec3 uSH[9];
uniform vec3 uOpptak, uBoksMin, uBoksMaks;
uniform float uMiljoStyrke, uKubePix, uTrykkPix, uKeramLod;
uniform vec3 uKeram, uGlod;
uniform vec4 uBenkF;
uniform sampler2D uBak;
uniform highp sampler2D uDybde;
uniform mat4 uVP;
uniform vec2 uNF;
uniform vec4 uBenk;          // xMin, xMaks, zMin, zMaks
uniform sampler3D uStoy;
uniform float uTid;
uniform mat4 uL2W;
uniform mat3 uRot;
uniform float uInnhold;      // tykkelsen (m) på løse biter i beholderen, 0 = ingen
uniform vec2 uInnY;          // bitene ligger mellom disse høydene (cm)
uniform vec4 uSpr[3];        // albedo for det svevende, ujevnhet 0..1
#ifdef UROR
uniform vec3 uSprH;          // albedo i høyre arm
#endif
uniform vec3 uEmi[3];
uniform vec4 uPl[6];         // fargeskyer: posisjon, radius
uniform vec3 uPlF[6];        // absorpsjon per cm
uniform int uNP, uNS;         // skyer i alt, og hvor mange av dem som er væske på vei inn
uniform vec4 uGass;          // absorpsjon per cm, tetthetsprofil
uniform float uDamp, uDugg, uBolge;
uniform sampler2D uFilm;     // fukten på veggen rundt karet: høyde, alder, tykkelse, mengde
uniform vec2 uFilmK;         // viskositet/g (0 = tørr vegg), punkter rundt
uniform vec3 uSedA, uSedB;
uniform vec4 uSedC;          // fargen når kornene er godt blandet, og hvor blandet de er (0–1)
uniform vec4 uSedM;          // andel B, kornstørrelse cm, fuktig, glød
uniform vec4 uSpeil;         // farge, dekning
uniform vec2 uSpeilY;
uniform float uSpeilM;        // 1 = blankt metall, 0 = matt film (svovel)
uniform sampler2D uTrykk, uEtikett;
uniform vec4 uTrykkR, uEtikettR; // fi0, fi1, y0, y1
uniform vec4 uTrykkF;        // farge, hvor mørk kanten rundt er
uniform float uHarEtikett;

vec4 stoy(vec3 p) { return texture(uStoy, p); }
vec3 irr(vec3 n) {
  vec3 e = uSH[0] * .282095 + (uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x) * .325735
    + (uSH[4] * n.x * n.y + uSH[5] * n.y * n.z + uSH[7] * n.x * n.z) * .273137
    + uSH[6] * .078848 * (3. * n.z * n.z - 1.) + uSH[8] * .136569 * (n.x * n.x - n.y * n.y);
  return max(e, vec3(0.));
}
vec3 tilVerden(vec3 p) { return (uL2W * vec4(p * .01, 1.)).xyz; }

/** Omgivelsen sett fra p i retning d, parallakserettet mot rommets boks. */
vec3 miljo(vec3 p, vec3 d, float lod) {
  vec3 v = 1. / d, a = (uBoksMin - p) * v, b = (uBoksMaks - p) * v, m = max(a, b);
  if (uBenkF.w > .5 && d.y < 0.) {
    vec2 q = p.xz - d.xz * max(p.y, 0.) / d.y;
    if (q.x > uBenk.x && q.x < uBenk.y && q.y > uBenk.z && q.y < uBenk.w) {
      vec3 r = vec3(d.x, -d.y, d.z); // matt glans i benkeplaten
      return uBenkF.rgb * irr(vec3(0., 1., 0.)) + (.03 + .5 * pow(1. + d.y, 5.)) * textureLod(uKube, r, 4.5).rgb * uMiljoStyrke;
    }
  }
  float t = max(min(m.x, min(m.y, m.z)), 0.);
  return textureLod(uKube, p + d * t - uOpptak, max(lod, 0.)).rgb * uMiljoStyrke;
}
float linZ(float z) { return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }
vec3 flis(vec4 c) { return vec3(c.xy / c.w * .5 + .5, c.w); }
vec3 skjerm(vec3 p) { return flis(uVP * vec4(p, 1.)); }
float kant(vec2 u) { vec2 e = smoothstep(vec2(0.), vec2(.04), min(u, 1. - u)); return e.x * e.y; }

/**
 * Noe som står i karet, skjuler det strålen ser bak karet. Et par millimeter til siden er bakgrunnen nesten alltid den samme
 * (benken, veggen), så den hentes derfra. zMin og zMaks er dybden bakgrunnen kan ha.
 */
vec3 forbi(vec3 q, float zMin, float zMaks) {
  vec3 h = cross(q - cameraPosition, vec3(0., 1., 0.)); h /= max(length(h), 1e-4); float a = .0035;
  for (int i = 0; i < 12; i++) {
    vec3 s = skjerm(q + h * ((i & 1) == 0 ? a : -a)); if ((i & 1) == 1) a *= 1.5;
    if (kant(s.xy) <= 0.) continue;
    float z = linZ(textureLod(uDybde, s.xy, 0.).r); if (z > zMin && z < zMaks) return vec3(s.xy, kant(s.xy));
  }
  return vec3(0.);
}

float dybde(vec2 u) { return linZ(textureLod(uDybde, u, 0.).r); }
/** Følger strålen ut i rommet. Gir skjermkoordinat og vekt; vekt 0 = bruk omgivelseskartet. */
vec3 utIRommet(vec3 p, vec3 d) {
  vec3 s0 = skjerm(p), benk = vec3(0.); float zP = linZ(textureLod(uDybde, clamp(s0.xy, 0., 1.), 0.).r), tM = 1e9; // zP < s0.z: noe står foran punktet der strålen slipper ut
  if (d.y < -1e-3 && p.y > -.002) {
    float t = max(p.y, 0.) / -d.y; vec3 q = p + d * t;
    if (q.x > uBenk.x && q.x < uBenk.y && q.z > uBenk.z && q.z < uBenk.w && t < 4.) {
      vec3 s = skjerm(q);
      if (s.z > uNF.x && kant(s.xy) > 0.) {
        float z = linZ(textureLod(uDybde, s.xy, 0.).r), tol = .004 + .015 * s.z;
        if (abs(z - s.z) < tol) { benk = vec3(s.xy, kant(s.xy)); tM = min(t, .06); } // men noe rett ved karet, som sida på et stativ, kan stå i veien
        else if (z < s0.z) { vec3 r = forbi(q, s.z - tol, s.z + tol); if (r.z > 0.) return r; }
      }
    }
  }
  // Bare en overgang fra foran til bak er et treff. Det som står i karet, er foran strålen helt fra start og hoppes over.
  // Er det fortsatt langt igjen til flata etter halveringen, gikk strålen bak kanten av noe. Da ser vi ved siden av, for benk, slange og vegg fortsetter bak det som skjuler dem.
  float t = .012, tF = 0., g = pow(700., 1. / float(UTSTEG)), zF = zP; bool foran = s0.z < zP + .0015, skjult = false, lett = false; vec3 sist = p; vec2 o = vec2(0.);
  for (int i = 0; i < UTSTEG && t < tM; i++) {
    vec3 q = p + d * t, s = skjerm(q); vec2 u = s.xy;
    if (s.z < uNF.x || kant(u) <= 0.) return benk;
    float z = dybde(u); skjult = false;
    for (int k = 0; k < 2; k++) {
      if (s.z <= z) { foran = true; break; }
      if (foran || z > zF + .15) {
        float a = tF, b = t, dz = s.z - z; vec2 v = u;
        for (int j = 0; j < 5; j++) { float m = .5 * (a + b); vec3 r = skjerm(p + d * m); vec2 w = r.xy + u - s.xy; float zr = dybde(w); if (r.z > zr) { b = m; v = w; dz = r.z - zr; } else a = m; }
        if (dz < .003 + 3. * (b - a)) return vec3(v, kant(v));
      }
      if (k == 0) {
        skjult = z < s0.z;
        if (!lett) {
          lett = true; vec3 h = cross(q - cameraPosition, vec3(0., 1., 0.)); vec2 e = skjerm(q + h / max(length(h), 1e-4) * .0035 * max(1., s.z * 1.6)).xy - s.xy; float a = 1.;
          for (int j = 0; j < 12; j++) { vec2 w = s.xy + e * ((j & 1) == 0 ? a : -a); if ((j & 1) == 1) a *= 1.6; if (kant(w) > 0. && dybde(w) > s.z - (t - tF) * 1.2 - .02) { o = w - s.xy; break; } }
        }
        if (o == vec2(0.)) { foran = false; break; }
        u = s.xy + o; z = dybde(u);
      } else foran = false;
    }
    zF = z; tF = t; t *= g; sist = q;
  }
  return benk.z > 0. ? benk : skjult ? forbi(sist, s0.z + .03, 1e9) : vec3(0.);
}

float igs() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }

/** Gjenstander nede i beholderen, funnet mot dybdebildet langs den brutte strålen. */
bool treffTing(vec3 o0, vec3 d, float L0, out float t, out vec2 uv) {
  float iv = 1. / (abs(d.y) < 1e-5 ? 1e-5 : d.y), ya = (uInnY.x - o0.y) * iv, yb = (uInnY.y - o0.y) * iv, tA = max(min(ya, yb), 0.), L = min(max(ya, yb), L0) - tA;
  if (L <= 0.) return false;
  vec3 o = o0 + d * tA;
  vec4 a = uVP * vec4(tilVerden(o), 1.), b = uVP * vec4(tilVerden(o + d * L), 1.); // projiser endene én gang; imellom er det bare å blande
  float f0 = 0., j = igs(); bool foran = true;
  for (int i = 0; i <= TINGSTEG; i++) {
    float f = i == TINGSTEG ? 1. : (float(i) + .15 + .7 * j) / float(TINGSTEG);
    vec3 s = flis(mix(a, b, f)); float z = linZ(textureLod(uDybde, s.xy, 0.).r);
    bool bak = s.z > z + 1e-4;
    if (bak && foran && kant(s.xy) > 0.) {
      float f1 = f, dz = s.z - z;
      for (int k = 0; k < 5; k++) { float m = .5 * (f0 + f1); vec3 r = flis(mix(a, b, m)); float zr = linZ(textureLod(uDybde, r.xy, 0.).r); if (r.z > zr + 1e-4) { f1 = m; s = r; dz = r.z - zr; } else f0 = m; }
      // Avstand igjen etter halveringen betyr at strålen går bak kanten av gjenstanden, ikke inn i den.
      if (dz < min(uInnhold, .0007 + gPiksCm * .04) + 2. * (f1 - f0) * L * .01) { t = tA + f1 * L; uv = s.xy; return true; }
    }
    foran = !bak; f0 = f;
  }
  return false;
}

/** Diffus refleksjon fra et tykt, spredende medium med enkeltspredningsalbedo w (van de Hulst). */
vec3 tykk(vec3 w) { vec3 s = sqrt(max(1. - w, 0.)); return (1. - s) * (1. - .139 * s) / (1. + 1.17 * s); }

/** Lyset som når inn til p i væsken: fra siden gjennom veggen og ovenfra gjennom flaten. */
vec3 lysI(vec3 p, int k) {
  float R = max(uLag[k].y, .3), r = length(p.xz) / R;
  vec3 n = normalize(uRot * vec3(p.xz / R * (.35 + r), .55).xzy);
  return irr(n);
}

${KROPP_GLSL}

/**
 * Lyset en selvlysende væske sender ut over strekningen L i cm. Jo tykkere laget er, jo sterkere lyser det. Farget væske tar opp noe på veien, men lyset er
 * nesten bare én farge, så det blir svakere og ikke hvitere.
 */
vec3 egenlys(int k, float L) { float m = .12 + min(.3, dot(uAbs[k].rgb, uEmi[k]) / max(dot(uEmi[k], vec3(1.)), 1e-5)); return uEmi[k] * .034 * (1. - exp(-m * L)) / m; }

/** Lyset som kommer ut av væsken nederst når den er grumsete eller lyser selv. Klar væske slipper dagslyset gjennom i stedet, og det er med i kaustikken. */
vec3 innholdLys() {
  if (uNL == 0) return vec3(0.);
  vec4 a = uAbs[0]; return tykk(a.a * uSpr[0].rgb / (a.rgb + a.a + 1e-4)) * (1. - exp(-a.a * 1.5)) * irr(vec3(0., 1., 0.)) * .55 + egenlys(0, uLag[0].x) + uDag[0] * irr(vec3(0., 1., 0.)).b * .6;
}

/** Absorpsjon, spredning og egenlys over en strekning L i lag k. */
void medium(int k, vec3 p, vec3 d, float L, inout vec3 thr, inout vec3 col) {
  if (k >= uNL) {
    if (uGass.x + uGass.y + uGass.z + uDamp <= 0.) return;
    float y = (p.y + .5 * d.y * L) / uTopp, c = mix(1., exp(-3. * y) * 2.2, uGass.w);
    c *= .75 + .5 * stoy(vec3((p + d * L * .5) * .09 + vec3(0., -uTid * .03, uTid * .01))).x;
    vec3 T = exp(-uGass.rgb * c * L); float D = 1. - exp(-uDamp * c * L);
    thr *= T; col += thr * D * irr(uRot * vec3(0., 1., 0.)) * .8; thr *= 1. - D;
    return;
  }
  vec4 ab = absVed(k, p + d * L * .5); vec3 sa = ab.rgb, alb = uSpr[k].rgb, inn = thr; float tb = ab.a, uj = uSpr[k].a;
#ifdef UROR
  alb = mix(alb, uSprH, armVed(p + d * L * .5));
#endif
  if ((uj > .01 && tb > .001) || uNP > 0) {
    float h = L / float(SKYSTEG), j = igs();
    for (int i = 0; i < SKYSTEG; i++) {
      vec3 q = p + d * h * (float(i) + j), sp = sa, sky = vec3(0.), tak = vec3(0.);
      vec4 s1 = stoy(q * .085 + vec3(0., uTid * .017, uTid * .006)), s2 = stoy(q * .31 + s1.xyz * .35 + vec3(0., uTid * .05, 0.));
      float ty = tb * mix(1., clamp((s1.x * .62 + s2.y * .38 - .36) * 5.5, 0., 3.2), uj);
      for (int m = 0; m < uNP; m++) {
        vec3 e = q - uPl[m].xyz; e += (vec3(s2.x, s1.y, s2.z) - .5) * uPl[m].w * 1.9;
        e.y *= e.y > 0. ? .55 : .9;
        vec3 b = uPlF[m] * exp(-dot(e, e) / (uPl[m].w * uPl[m].w) * 1.6) * (.45 + 1.1 * s2.y);
        if (m < uNS) { sky += b; tak = max(tak, uPlF[m]); } else sp += b;
      }
      sp = max(sp + min(sky, tak), 0.); // flere skyer oppå hverandre blir ikke mørkere enn væsken som kom
      vec3 st = sp + ty, T = exp(-st * h), w = ty * alb / max(st, 1e-5);
      col += thr * (1. - T) * tykk(w) * lysI(q, k);
      thr *= T;
    }
  } else {
    vec3 st = sa + tb, T = exp(-st * L);
    if (tb > .001) {
      vec3 w = tb * alb / st, R = mix(w, tykk(w), 1. - exp(-st * L * .5));
      float dyp = min(L * .5, 1. / tb);
      col += thr * (1. - T) * R * lysI(p + d * dyp, k);
    }
    thr *= T;
  }
  col += inn * egenlys(k, L);
  // Det blå lyset blir tatt opp i de første millimeterne, så det er laget nærmest øyet som lyser.
  if (uDag[k].g > 0.) col += inn * uDag[k] * (1. - exp(-1.8 * L)) * dot(lysI(p + d * min(L * .5, .4), k), vec3(0., .35, .65));
}

// ---------------------------------------------------------------- bunnfall

float sedH(vec3 p) {
  float r = length(p.xz) / uSed.z;
  vec4 s = stoy(vec3(p.x, 0., p.z) * .11 + .3);
  return uSed.x + uSed.y * (.5 - r * r) + uSed.y * (s.x - .5) * .9 + (stoy(vec3(p.x, 0., p.z) * .55).y - .5) * uSed.w * 2.;
}
float treffSed(vec3 o, vec3 d, float tMaks) {
  float e = abs(uSed.y) * 1. + uSed.w + .01, lav = uSed.x - e, hoy = uSed.x + e, iv = 1. / (abs(d.y) < 1e-5 ? -1e-5 : d.y);
  float a = (lav - o.y) * iv, b = (hoy - o.y) * iv, t0 = max(min(a, b), 0.), t1 = min(max(a, b), tMaks);
  if (t0 >= t1) return -1.;
  float tF = t0;
  for (int i = 0; i <= 8; i++) {
    float t = mix(t0, t1, float(i) / 8.); vec3 p = o + d * t;
    if (p.y < sedH(p)) { for (int j = 0; j < 4; j++) { float m = .5 * (t + tF); vec3 q = o + d * m; if (q.y < sedH(q)) t = m; else tF = m; } return max(t, EPS); }
    tF = t;
  }
  return -1.;
}
/** Kornet flate. mot: normalen ut av pulveret (oppover, eller mot glasset når det ligger an mot veggen). */
vec3 pulver(vec3 p, vec3 mot, bool vegg) {
  // Hvert korn er en celle med egen helning og lyshet. Langt unna glir kornene over i en jevn, matt flate.
  float ks = uSedM.y; vec4 a = stoy(p * .9), c = stoy(p * .13);
  vec3 kc = floor(p / ks + (a.xyz - .5) * 2.4), h = fract(sin(vec3(dot(kc, vec3(127.1, 311.7, 74.7)), dot(kc, vec3(269.5, 183.3, 246.1)), dot(kc, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
  float nar = clamp(ks / (gPiksCm * 1.6), 0., 1.); vec4 b = mix(vec4(.5), vec4(h, h.x), nar);
  vec3 g = (b.xyz - .5) * 1.7 + (a.xyz - .5) * .7;
  vec3 n = normalize(uRot * (mot + g * (vegg ? .55 : .9)));
  vec3 alb = mix(uSedA, uSedB, smoothstep(1. - uSedM.x - .22, 1. - uSedM.x + .22, .62 * a.x + .38 * c.y) * step(.004, uSedM.x));
  // Fine korn som er blandet, ses hver for seg bare på nært hold. Lyset går innom begge slag på veien ut, så det mørke stoffet preger blandingen.
  if (uSedC.w > 0.) alb = mix(alb, uSedC.rgb * (.9 + .2 * a.x) + (mix(uSedA, uSedB, step(h.z, uSedM.x)) - uSedC.rgb) * .28 * nar, uSedC.w);
  alb *= .78 + .44 * b.w;
  float hul = smoothstep(.15, .6, b.y + a.w * .4);
  vec3 e = irr(n) * mix(.55, 1., hul) * (vegg ? .85 : 1.);
  // Lyset har gått ned gjennom væsken. Grums sprer det og svekker det jevnt. Det som ligger mot glasset, får lys rett gjennom veggen.
  int k = lagVed(p); 
  // En væske som lyser selv, lyser på bunnfallet også. Ellers blir det en svart flekk i den.
  if (k < uNL) { vec4 ab = absVed(k, p); float dyp = clamp(uLag[uNL - 1].x - dot(p, uOpp), 0., 4.), dl = dyp; dyp = min(dyp, uLag[k].y) * .8; e *= vegg ? exp(-ab.rgb * dyp * .35) : exp(-ab.rgb * dyp) / (1. + .75 * ab.a * dyp); e += egenlys(k, max(dl, .4) * 1.7) * (vegg ? .7 : 1.); }
  return alb * e + alb * uSedM.w;
}

/**
 * Emaljen er tett og et par tideler tykk. skygge: lyset kanten og slagskyggen tar fra glasset rett ved siden av. Den demper det som er bak,
 * så streken står fram også mot lys vegg og melk, og langt unna, der strek og skygge flyter sammen, er den fortsatt mørkere enn bakgrunnen.
 * motLys: 1 der det er like lyst bak som i trykket. Da er hvit emalje mørk mot lyset. En skygge i tillegg ville tettet åpningene i tallene, så 5 lignet 6.
 */
vec4 trykkVed(vec3 p, bool bak, float motLys, out float skygge) {
  float fi = atan(p.x, p.z); vec4 ut = vec4(0.); skygge = 0.;
  vec2 u = vec2((fi - uTrykkR.x) / (uTrykkR.y - uTrykkR.x), (p.y - uTrykkR.z) / (uTrykkR.w - uTrykkR.z));
  if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) {
    float L = uTrykkLod(), a = textureLod(uTrykk, u, L).r; ut = vec4(uTrykkF.rgb, min(1., a * (1.2 + .1 * L)));
    vec2 e = vec2(.03 / max(length(p.xz) * (uTrykkR.y - uTrykkR.x), .1), .04 / (uTrykkR.w - uTrykkR.z));
    skygge = uTrykkF.a * min(1., 1.7 * textureLod(uTrykk, u, max(L, .6) + 1.4).r + 1.1 * textureLod(uTrykk, u + vec2(-e.x, e.y), max(L, 1.) + 1.).r) * (1. - ut.a);
    if (motLys > 0.) { float q = motLys * (1. - smoothstep(.3, .6, textureLod(uTrykk, u, L + 2.5).r)); ut.rgb *= 1. - .6 * q; skygge *= 1. - .8 * q * q; } // ikke skrivefeltet
  }
  if (uHarEtikett > .5) {
    vec2 e = vec2((fi - uEtikettR.x) / (uEtikettR.y - uEtikettR.x), (p.y - uEtikettR.z) / (uEtikettR.w - uEtikettR.z));
    if (e.x > 0. && e.x < 1. && e.y > 0. && e.y < 1.) { vec4 c = textureLod(uEtikett, e, max(uTrykkLod() + log2(float(textureSize(uEtikett, 0).x) / max((uEtikettR.y - uEtikettR.x) * length(p.xz) * uTrykkPix, 1.)) - .2, 0.)); if (bak) c.rgb = vec3(.80, .79, .755); /* baksiden av papiret er blank */ ut = mix(ut, vec4(c.rgb * 1.13, .88), c.a); /* litt av lyset bak skinner gjennom papiret */ }
  }
  return ut;
}
`;

export const VERTEKS = /* glsl */ `
attribute vec3 aHvile;
attribute float aDel;
varying vec3 vHvile, vVerden, vNorm;
varying float vDel, vTut;
void main() {
  vHvile = aHvile; vDel = aDel; vTut = length(position * 100. - aHvile); vNorm = normal;
  vec4 w = modelMatrix * vec4(position, 1.);
  vVerden = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const FRAGMENT = /* glsl */ `
uniform ivec3 uStegA, uStegB;
varying vec3 vHvile, vVerden, vNorm;
varying float vDel, vTut;
float gTrykkLod, gPiksCm, gBunt = 0., gKrev = 0.;
float uTrykkLod() { return gTrykkLod; }
${KJERNE}
${SYN}

/** Mipnivå etter treff i en krum flate; bunten blir bare bredere utover i strålegangen. */
float bunt(float lod) { gBunt = max(gBunt, min(gPiksCm * gKrum * 2., 1.)); gKrev = max(gKrev, gPiksCm * gKrum); return max(lod, min(log2(gBunt * uKubePix + 1e-4) - .4, 6.)); }

vec3 keramikk(vec3 p, vec3 n, vec3 d, float ao) {
  vec3 nW = normalize(uRot * n), dW = uRot * d;
#ifdef ISOPOR
  // Sammenpressede isoporkuler: fuger mellom celler på et par millimeter.
  vec4 s = stoy(p * .34); float fuge = smoothstep(.0, .34, 1. - s.w);
  vec3 m = normalize(nW + (stoy(p * .34 + .37).xyz - .5) * .35 * n.zxy.xyz);
  return vec3(.86, .865, .855) * irr(m) * ao * mix(.88, 1., fuge);
#else
  float c = max(-dot(nW, dW), 0.), F = .045 + .955 * pow(1. - c, 5.);
  vec4 s = stoy(p * .05);
  vec3 m = normalize(nW + (s.xyz - .5) * .02);
  vec3 b = uKeram * irr(m) * ao * (1. - F);
  return b + F * miljo(tilVerden(p), reflect(dW, m), uKeramLod) * mix(ao, 1., .3) + uGlod;
#endif
}

/**
 * Væske som henger igjen på veggen etter at en bølge har trukket seg tilbake: en tynn hinne med tykkere kant øverst,
 * som renner i striper og samler seg i dråper. n er flatens normal og skråstilles der hinnen er ujevn.
 */
void fukt(vec3 p, vec3 d, inout vec3 n, inout vec3 thr) {
  float fi = atan(p.z, p.x) / (2. * PI); vec4 F = textureLod(uFilm, vec2(fi + .5 / uFilmK.y, .5), 0.);
  float dyp = F.x - p.y; if (dyp < 0. || F.w <= 0.) return;
  float fin = smoothstep(.07, .02, gPiksCm); if (fin <= 0.) return;
  float R = length(p.xz), a = F.y; vec3 tv = vec3(-p.z, 0., p.x) / max(R, 1e-3);
  vec3 q = vec3(p.x * 1.1, p.y * .16 + a * .03, p.z * 1.1); vec4 s = stoy(q), s2 = stoy(q * 2.3 + .3);
  dyp += (s2.z - .5) * .5 * smoothstep(.1, 2., a); if (dyp < 0.) return;
  float jevn = min(F.z, sqrt(uFilmK.x * dyp / max(a, .02))), T = jevn * (.35 + 1.3 * s.x) * smoothstep(0., .05, dyp);
  // Kanten øverst og stripene bryter lyset, selve hinnen er for tynn til å synes.
  float liv = F.w * smoothstep(0., .25, a), kant = exp(-pow((dyp - .05) / .035, 2.)) * F.w * smoothstep(.75, .35, s.y * smoothstep(0., 3., a) + .1);
  vec2 g = vec2((s2.x - .5) * .16 + (s2.y - .5) * .1, (dyp - .05) * -9. * kant) * smoothstep(.0002, .003, jevn + .002 * F.w);
  float nC = floor(2. * PI * R / .4), dr = 0.;
  for (int j = 0; j < 2; j++) {
    float x = fract(fi) * nC + float(j) * .5, c = mod(floor(x), nC); vec3 h = fract(sin(vec3(c, c + 57.3, c + 113.7) * (12.9898 + float(j) * 3.7)) * 43758.5453);
    float rad = (.05 + .07 * h.y * h.y) * smoothstep(.1, .7, a - h.x) * min(1., F.w * 1.6) * step(h.z, .72);
    float y = F.x - .08 - h.x * .5 - (.5 + 2.6 * h.z) * (1. - exp(-max(a - h.x, 0.) * (.12 + .3 * h.y)));
    vec2 v = vec2((fract(x) - .5) * .4 + (h.y - .5) * .14, p.y - y); v.y *= v.y > 0. ? .45 : 1.;
    float e = length(v); if (rad > .008 && e < rad) { g = v / rad * .8; T = 2. * sqrt(rad * rad - e * e) * .6; dr = 1.; }
  }
  n = normalize(n + (tv * g.x + vec3(0., g.y, 0.)) * mix(liv + kant, 1., dr) * fin * sign(dot(d, n)));
  vec4 ab = absVed(uNL - 1, p); thr *= exp(-(ab.rgb + ab.a * .5) * T * 1.8);
}

/** Én stråle fra kameraet, fra punktet p der den treffer glasset. Gir lyset underveis og hvor den forlater beholderen. */
void spor(vec3 p, vec3 d, vec3 n0, float lod, out vec3 col, out vec3 thr, out vec3 sluttP, out vec3 sluttD, out float slutt, out float uskarp, out vec2 tingUv) {
  vec3 pW = tilVerden(p), dW = uRot * d, nW0 = uRot * n0, r0 = reflect(dW, nW0);
  col = vec3(0.); thr = vec3(1.); sluttP = pW; sluttD = dW; slutt = 0.; uskarp = 0.; tingUv = vec2(-1.); gBunt = 0.;
  bool iGlass = false; int k = 0, fanget = 0; float ct, nK; vec3 dL = d;

  if (vDel < .5) {
#ifdef OPAK
    col = keramikk(p, n0, d, mix(.62, 1., smoothstep(0., 2.2, p.y + .25))); slutt = 2.;
#else
    float c = -dot(d, n0), F = fresnel(c, 1. / N_GLASS, ct);
    col += thr * F * miljo(pW, r0, lod);
    thr *= 1. - F;
    if (vTut > .05) {
      // Tuten er ikke rotasjonssymmetrisk: tynn, bøyd vegg som leder lys langs kanten.
      float kv = smoothstep(0., .42, c); thr *= mix(vec3(.3, .36, .33), vec3(.93), kv); slutt = 1.; sluttD = normalize(dW - nW0 * (.05 + .3 * (1. - kv)));
      col += thr * fresnel(max(c, .1), 1. / N_GLASS, ct) * miljo(pW, reflect(dW, normalize(nW0 + vec3(0., .25, 0.))), lod + 1.);
    }
    d = refract(d, n0, 1. / N_GLASS); iGlass = true;
#endif
  } else k = lagVed(p);

  for (int b = 0; b < SPRETT && slutt < .5; b++) {
    float t; vec3 n;
    if (iGlass) {
      bool ytre;
      if (!treffGlass(p, d, t, n, ytre)) { slutt = 1.; sluttP = tilVerden(p); sluttD = uRot * dL; break; }
      p += d * t; thr *= exp(-uGlassAbs * t); lod = bunt(lod);
      float c = dot(d, n);
      if (ytre) {
        float F = fresnel(c, N_GLASS, ct);
        if (F >= 1.) { d = reflect(d, n); fanget++; continue; }
        vec3 q = tilVerden(p);
        col += thr * F * miljo(q, uRot * reflect(dL, n), lod);
        float sk; vec4 tr = trykkVed(p, true, 0., sk);
        if (tr.a > 0.) { vec3 nW = uRot * n; col += thr * tr.a * tr.rgb * (irr(-nW) * .75 + irr(nW) * .22); thr *= 1. - tr.a; }
        thr *= 1. - F; d = normalize(N_GLASS * d + (ct - N_GLASS * c) * n);
        if (n.y < -.6 && p.y < .4) col += thr * innholdLys() * .3; // benken rett under glasset får lys fra innholdet
        sluttP = q; sluttD = uRot * d; slutt = 1.;
      } else {
        if (uSed.x >= 0. && p.y < sedH(p)) { col += thr * pulver(p, -n, true); slutt = 2.; break; }
        if (uSpeil.a > 0. && p.y < uSpeilY.y && p.y > uSpeilY.x) {
          float m = smoothstep(1. - uSpeil.a - .12, 1. - uSpeil.a + .12, stoy(p * .1).x * .6 + stoy(p * .37).y * .4) * smoothstep(0., .35, uSpeilY.y - p.y + (stoy(p * .21).z - .5) * .5);
          col += thr * m * uSpeil.rgb * mix(irr(-(uRot * n)) * .8 + irr(uRot * n) * .15, miljo(tilVerden(p), uRot * reflect(dL, n), lod + .5), uSpeilM);
          thr *= (1. - m) * mix(vec3(1.), vec3(.60, .44, .28), 2.4 * m * (1. - m) * uSpeilM); // der metallet er tynt, slipper det brunt lys gjennom
          if (uSpeil.a > .97 && m > .98) { slutt = 2.; break; }
        }
        k = lagVed(p); nK = brytning(k);
        if (k == uNL && uFilmK.x > 0.) { fukt(p, d, n, thr); c = max(dot(d, n), .02); }
        if (k == uNL && uDugg > 0.) {
          // Fin dis med klare dråper i to størrelser; hver dråpe er en liten linse.
          vec3 u1 = normalize(vec3(-p.z, 0., p.x)); vec2 f = vec2(atan(p.z, p.x) * length(p.xz), p.y); float m = uDugg * smoothstep(-.3, .5, stoy(p * .21).x * 1.4 - .55 + uDugg), drp = 0.;
          for (int q = 0; q < 2; q++) {
            float st = q == 0 ? .3 : .12; vec2 g = f / st, i = floor(g), h = fract(sin(vec2(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)))) * 43758.5453), v = (g - i - .5 - (h - .5) * .5) / vec2(1., 1. + h.x * .3);
            float R = (.14 + .24 * h.y) * step(h.x, uDugg * (q == 0 ? .45 : .6)) * step(gPiksCm * 5., st), e = length(v);
            if (e < R && drp == 0.) { drp = 1.; n = normalize(n + (u1 * v.x + vec3(0., v.y, 0.)) / R * .75); }
          }
          float a = clamp(m * .62, 0., .8) * (1. - drp * .85); col += thr * a * irr(uRot * normalize(-dL + n * .3)) * .85; thr *= 1. - a; uskarp += m * 3.5 * (1. - drp);
          c = max(dot(d, n), .02);
        }
        float e = N_GLASS / nK, F = fresnel(c, e, ct);
        if (F >= 1.) { d = reflect(d, n); fanget++; continue; }
        col += thr * F * miljo(tilVerden(p), uRot * reflect(dL, n), lod);
        thr *= 1. - F; d = normalize(e * d + (ct - e * c) * n); iGlass = false; dL = d;
      }
      continue;
    }
    // Inne i beholderen
    vec3 nV; bool vegg = treffVegg(p, d, t, nV);
    int hva = 0; // 0 vegg, 1 munning, 2 flate, 3 bunnfall, 4 gjenstand
    if (!vegg) { t = d.y > 1e-5 ? max((uTopp - p.y) / d.y, 0.) : 60.; hva = 1; }
    int kF = -1;
    if (k < uNL) { float s = treffFlate(k, p, d, -1., t); if (s > 0.) { t = s; hva = 2; kF = k; } }
    if (k > 0) { float s = treffFlate(k - 1, p, d, 1., t); if (s > 0.) { t = s; hva = 2; kF = k - 1; } }
    if (uSed.x >= 0.) { float s = treffSed(p, d, t); if (s > 0.) { t = s; hva = 3; } }
    float tVegg = t; int nr = -1; vec3 nK2;
    // Der en elektrode går gjennom munningsplanet, starter strålen i eller helt inntil den. Søket begynner derfor 1 mm før planet, ellers går strålen rett gjennom.
    if (uNG > 0) { float fo = b == 0 && vDel > .5 ? .1 : 0., s = t + fo; if (treffKropp(p - d * fo, d, s, nK2, nr)) { t = max(s - fo, EPS); hva = 5; } }
    if (uInnhold > 0.) { float s; vec2 uv; if (treffTing(p, d, t, s, uv)) { t = s; hva = 4; tingUv = uv; } }
    // Ut gjennom munningen uten å ha møtt flaten: strålen gikk så vidt over en bølgetopp, og har ikke vært i væsken.
    medium(hva == 1 ? uNL : k, p, d, hva == 1 ? min(t, 2. * uTopp) : t, thr, col);
    p += d * t;
    if (hva == 5) {
      vec3 P = tilVerden(p), s = skjerm(P); float z = linZ(textureLod(uDybde, clamp(s.xy, 0., 1.), 0.).r), tol = .0014 + .006 * s.z; bool inni = kant(s.xy) > 0.;
      if (uGF[nr].w >= 2.) { // glass i væsken: det er alt tegnet, med det som er inni det
        if (k < uNL) { vec4 ab = absVed(k, p); thr *= exp(-(ab.rgb + ab.a) * max(tVegg - t - uGA[nr].w * 1.6, 0.)); }
        if (inni && z > s.z - tol - uGA[nr].w * .01) { tingUv = s.xy; slutt = 3.; } else { slutt = 1.; sluttP = P; sluttD = uRot * d; }
      } else {
        // Lyset som treffer tingen, har også gått gjennom væsken.
        if (k < uNL) { float dl = min(max(uLag[uNL - 1].x - dot(p, uOpp), 0.), max(uLag[uNL - 1].y - length(p.xz), .3)); vec4 ab = absVed(k, p); thr *= exp(-(ab.rgb + ab.a * .3) * dl * .7); }
        if (inni && abs(z - s.z) < tol) { tingUv = s.xy; slutt = 3.; }
        else {
          vec3 nW = uRot * nK2, rW = reflect(uRot * d, nW), f = uGF[nr].rgb; bool me = uGF[nr].w >= 1.;
          col += thr * (me ? f * miljo(P, rW, 3.5) * .8 + f * irr(nW) * .12 : f * irr(nW) + .04 * miljo(P, rW, 3.)); slutt = 2.;
        }
      }
      break;
    }
    if (hva == 0) {
      lod = bunt(lod);
#ifdef OPAK
      float dyp = max(uTopp - p.y, 0.), R = max(length(p.xz), uSed.z), ao = sqrt(R * R / (R * R + dyp * dyp * .8));
      vec3 lys = vec3(1.);
      if (k < uNL) { float D = clamp(uLag[uNL - 1].x - dot(p, uOpp), 0., 5.); lys = exp(-(uAbs[k].rgb + uAbs[k].a * .3) * D); }
      col += thr * lys * keramikk(p, nV, d, ao); slutt = 2.;
#else
      if (uSpeil.a > .5 && p.y < uSpeilY.y) { float m = smoothstep(1. - uSpeil.a - .12, 1. - uSpeil.a + .12, stoy(p * .1).x * .6 + stoy(p * .37).y * .4); col += thr * m * uSpeil.rgb * mix(irr(uRot * nV) * .8, .7 * miljo(tilVerden(p), uRot * reflect(d, nV), 2.), uSpeilM); thr *= 1. - m; }
      if (k == uNL && uFilmK.x > 0.) fukt(p, d, nV, thr);
      float e = brytning(k) / N_GLASS, c = max(-dot(d, nV), .02), F = fresnel(c, e, ct);
      col += thr * F * miljo(tilVerden(p), uRot * reflect(d, nV), lod);
      thr *= 1. - F; dL = d; d = normalize(e * d + (e * c - ct) * nV); iGlass = true;
#endif
    } else if (hva == 1) { slutt = 1.; sluttP = tilVerden(p); sluttD = uRot * d; }
    else if (hva == 2) {
      bool over = kF == k - 1; int k2 = over ? k - 1 : k + 1;
      vec3 m = flateNormal(kF, p);
      if (abs(length(p.xz) - uLag[kF].y) < uMenL * 1.5) gKrev = max(gKrev, gPiksCm * 2.);
      if (kF == uNL - 1 && uBolge > 0.) { vec4 s = stoy(vec3(p.xz * .16, uTid * .22).xzy); m = normalize(m + vec3(s.x - .5, 0., s.y - .5) * uBolge); }
      if (!over) m = -m;
      float c = -dot(d, m); if (c < .01) { m = normalize(m - d * (.01 - c)); c = .01; }
      float e = brytning(k) / brytning(k2), F = fresnel(c, e, ct);
      if (F >= 1.) { d = reflect(d, m); dL = d; continue; }
      vec3 rf = uRot * reflect(d, m);
      if (F > .003) col += thr * F * miljo(tilVerden(p), rf, lod);
      thr *= 1. - F; d = normalize(e * d + (e * c - ct) * m); dL = d; k = k2;
    } else if (hva == 3) {
      col += thr * pulver(p, vec3(0., 1., 0.), false); slutt = 2.;
      if (uSedM.z > .5 && lagVed(p) >= uNL) { // vått og over flaten: en blank hinne av væske mellom kornene
        vec3 dW2 = uRot * d, m = normalize(uRot * (vec3(0., 1., 0.) + (stoy(p * 1.1).xyz - .5) * .45)); col += thr * (.03 + .6 * pow(1. - clamp(-dot(dW2, m), 0., 1.), 5.)) * miljo(tilVerden(p), reflect(dW2, m), 2.5);
      }
    }
    else slutt = 3.;
  }
  float opp = d.y * (iGlass ? N_GLASS : brytning(k));
  if (slutt < .5 && fanget < 3 && abs(opp) < .995) {
    // Strålen var på vei ut da den slapp opp for steg. Gjennom loddrette vegger er n·d.y den samme inne og ute, så retningen ute er kjent.
    vec2 h = d.xz / max(length(d.xz), 1e-4); vec3 dU = uRot * vec3(h * sqrt(1. - opp * opp), opp).xzy;
    col += thr * exp(-uGlassAbs * .5) * miljo(tilVerden(p), dU, lod + 1.); slutt = 2.;
  } else if (slutt < .5) {
    // Fanget av totalrefleksjon: lyset ledes nedover i veggen og slipper sent ut. Derfor er glasskanter mørke og grønnlige.
    if (iGlass) { col += thr * exp(-uGlassAbs * 7.) * irr(normalize(vec3(sluttD.x, -.35, sluttD.z))) * mix(.62, .3, smoothstep(.3, 1.6, p.y)); slutt = 2.; }
    else { sluttP = tilVerden(p); sluttD = uRot * dL; }
  }
}

void main() {
  vec3 p = vHvile, pW = vVerden, dW = normalize(pW - cameraPosition), d = normalize(pW - cameraPosition) * uRot;
  vec3 n0 = normalize(vNorm);
#if !defined(KASSE) && !defined(UROR)
  // Nettet er kantet; legg punkt og normal på den runde flaten så speilinger ikke får fasetter.
  float rH = length(p.xz);
  if (vDel < .5 && rH > .05 && vTut < .02) {
    vec2 e = p.xz / rH; n0 = normalize(vec3(e * dot(vNorm.xz, e), vNorm.y).xzy);
  }
#endif
  vec3 nW0 = normalize(uRot * n0);
  // Silhuetter: normalen skal aldri peke bort fra kameraet.
  float sn = dot(nW0, dW); if (vDel < .5 && sn > -.02) { nW0 = normalize(nW0 - dW * (sn + .02)); n0 = nW0 * uRot; }
  vec3 r0 = reflect(dW, nW0);
  float lod0 = clamp(log2(length(fwidth(r0)) * uKubePix + 1e-4) - .4, 0., 5.);
  gPiksCm = length(fwidth(p)) * .7;
  gTrykkLod = clamp(log2(length(fwidth(p)) * uTrykkPix + 1e-4) - .8, 0., 4.);
  vec3 dpx = dFdx(vHvile), dpy = dFdy(vHvile), dnx = dFdx(n0), dny = dFdy(n0), sum = vec3(0.), u = vec3(0.);
  float glattN = step(dot(dnx, dnx) + dot(dny, dny), .3), slutt = 0., uskarp = 0., ant = 1.;
  vec3 col, thr, sluttP, sluttD;
  // Hælen, kantene og menisken bøyer lyset så brått at ett punkt per piksel gir en prikkete strek. Der, og bare der, følges
  // flere stråler. Alt går gjennom samme løkke, så programmet ikke blir større enn med én.
  for (int i = 0; i < PROVER; i++) {
    if (i > 0 && (gKrev < .015 || vDel > .5 || vTut > .02)) break;
    vec3 q = p, e = d, n = n0, c1, t1, sP, sD, u1; float s1, us; vec2 tuv;
    if (i > 0) {
      vec2 o = i == 1 ? vec2(.375, .125) : i == 2 ? vec2(-.375, -.125) : i == 3 ? vec2(-.125, .375) : vec2(.125, -.375);
      q += dpx * o.x + dpy * o.y; n = normalize(n0 + (dnx * o.x + dny * o.y) * glattN);
      e = normalize(tilVerden(q) - cameraPosition) * uRot; if (dot(e, n) > -.01) n = normalize(n - e * (dot(e, n) + .01));
    }
    spor(q, e, n, lod0, c1, t1, sP, sD, s1, us, tuv);
    u1 = s1 > 2.5 ? vec3(tuv, 1.) : s1 < 1.5 ? utIRommet(sP, sD) : vec3(0.);
    if (i == 0) { col = min(c1, vec3(60.)); thr = t1; sluttP = sP; sluttD = sD; slutt = s1; uskarp = us; u = u1; }
    else {
      if (s1 < 1.5 || s1 > 2.5) {
        vec3 bak = u1.z > 0. ? textureLod(uBak, u1.xy, 1. + us).rgb : vec3(0.);
        if (u1.z < 1.) bak = mix(miljo(sP, sD, 2. + us), bak, u1.z);
        c1 += t1 * bak;
      }
      sum += min(c1, vec3(12.)); ant += 1.;
    }
  }
  // Oppslag i bakgrunnen for hovedstrålen gjøres her, i jevn kontrollflyt, så skjermderiverte kan velge mipnivå.
  vec2 px = fwidth(u.xy) * vec2(textureSize(uBak, 0)); float lB = clamp(log2(max(px.x, px.y) + 1e-4) - .6, 0., slutt > 2.5 ? 1. : 2.5) + uskarp;
  float lE = clamp(log2(length(fwidth(sluttD)) * uKubePix + 1e-4) - .4, 0., 4.) + uskarp;
  if (slutt < 1.5 || slutt > 2.5) {
    vec3 bak = u.z > 0. ? textureLod(uBak, u.xy, lB).rgb : vec3(0.);
    if (u.z < 1.) bak = mix(miljo(sluttP, sluttD, lE), bak, u.z);
    col += thr * bak;
  }
  if (ant > 1.5) col = (sum + min(col, vec3(12.))) / ant;
#ifndef OPAK
  if (vDel < .5) { // trykket på den siden av glasset man ser
    vec3 e = irr(normalize(nW0 + vec3(0., .25, 0.))) + irr(-nW0) * .12, Y = vec3(.2126, .7152, .0722);
    float sk; vec4 tr = trykkVed(p, false, uTrykkF.g > .5 ? smoothstep(.62, .7, dot(col, Y) / max(dot(uTrykkF.rgb * e, Y), 1e-4)) : 0., sk); col = mix(col * (1. - sk), tr.rgb * e, tr.a);
  }
#endif
  // Nederst i hælen spretter strålene kaotisk og blir til glitter uansett hvor mange man tar. Det øyet ser der, er snittet.
  float kaos = vDel < .5 ? smoothstep(.02, .10, gKrev) * smoothstep(.55, .22, vHvile.y) * smoothstep(.05, .5, length(vHvile.xz)) : 0.;
  if (kaos > 0.) { vec3 snitt = exp(-uGlassAbs * 4.) * (irr(normalize(vec3(nW0.x, .4, nW0.z))) * .55 + irr(vec3(0., 1., 0.)) * .22 + innholdLys() * .6); col = mix(col, mix(snitt, min(col, snitt * 1.25), .3), kaos * .8); }
  gl_FragColor = vec4(min(col, vec3(60.)), 1.);
}
`;
