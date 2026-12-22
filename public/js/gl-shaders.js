// Shaders GLSL (WebGL2 / ES 3.00) do AURORA AR Studio v2.0:
// - Sky dome atmosférico procedural
// - PBR GGX + reflexo de estúdio + materiais procedurais (Sol, Terra, Júpiter, Saturno, DNA, Núcleo)
// - Modo Holograma/Raio-X com scanlines e fresnel elétrico + beam de materialização
// - Plano refletivo infinito com grelha anti-aliased e sombras de contacto dinâmicas
// - Partículas/coronas aditivas e pós-processamento Bloom multi-pass + ACES Filmic

export const FULLSCREEN_VERT = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = pos;
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const SKY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uAccent;
uniform float uTime;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float snoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * snoise(p);
    p *= 2.08;
    a *= 0.5;
  }
  return v;
}

float starLayer(vec3 dir, float density, float threshold, float time, float seedOff) {
  // Estrelas circulares suaves com falloff gaussiano (ZERO quadrados pixelizados!)
  vec2 sph = vec2(atan(dir.z, dir.x), asin(clamp(dir.y, -0.9999, 0.9999))) * (density / 3.1415926);
  vec2 cell = floor(sph);
  vec2 f = fract(sph);
  float rnd = hash(cell + seedOff);
  if (rnd < threshold) return 0.0;
  vec2 center = vec2(0.25 + 0.5 * hash(cell + 13.7 + seedOff), 0.25 + 0.5 * hash(cell + 41.3 + seedOff));
  vec2 d = f - center;
  // Compensa estiramento horizontal perto dos polos
  d.x *= max(0.18, cos(asin(clamp(dir.y, -0.99, 0.99))));
  float r = length(d);
  float core = exp(-r * r * 145.0);
  float halo = exp(-r * r * 26.0) * 0.28;
  float twinkle = 0.72 + 0.28 * sin(time * 2.1 + rnd * 97.3);
  return (core + halo) * twinkle;
}

void main() {
  vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec4 world = uInvViewProj * ndc;
  vec3 dir = normalize(world.xyz / world.w - uCamPos);

  // Céu noturno profundo de planetário (contraste máximo para estrelas e constelações!)
  float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  float horizonBand = exp(-abs(dir.y + 0.04) * 6.0);
  vec3 deepZenith = uSkyZenith * 0.42;
  vec3 deepHorizon = uSkyHorizon * 0.34;
  vec3 col = mix(deepHorizon, deepZenith, smoothstep(0.32, 0.95, h));
  col += uAccent * horizonBand * 0.08;

  // Faixa delicada da Via Láctea
  vec3 galNormal = normalize(vec3(0.42, 0.72, -0.55));
  float galLat = dot(dir, galNormal);
  float galBand = exp(-galLat * galLat * 20.0);
  vec2 galUv = vec2(atan(dir.z, dir.x) * 2.4, galLat * 6.5);
  float dust = fbm2(galUv * 2.2);
  float darkRift = smoothstep(0.44, 0.74, fbm2(galUv * 4.5 + vec2(1.8, -0.9)));
  vec3 mwColor = mix(vec3(0.08, 0.14, 0.30), vec3(0.28, 0.22, 0.20), smoothstep(0.38, 0.80, dust));
  col += mwColor * galBand * (0.22 + dust * 0.34) * (1.0 - darkRift * 0.58);

  // Aurora muito sutil (sem lavar o contraste das estrelas!)
  float auroraMask = smoothstep(0.10, 0.48, dir.y) * (1.0 - smoothstep(0.60, 0.96, dir.y));
  float wave = sin(dir.x * 5.2 + dir.z * 2.6 + uTime * 0.24) * 0.5 + 0.5;
  float ribbonBase = max(0.0001, sin(dir.x * 3.0 - dir.z * 4.0 + wave * 1.4 - uTime * 0.15) * 0.5 + 0.5);
  col += mix(uAccent, vec3(0.45, 0.32, 1.0), wave) * auroraMask * pow(ribbonBase, 3.6) * 0.06;

  // Duas camadas de estrelas circulares finas (poeira + estrelas médias com cor espectral)
  float sSmall = starLayer(dir, 140.0, mix(0.955, 0.89, galBand), uTime, 1.7);
  float sMed = starLayer(dir, 64.0, 0.972, uTime * 0.8, 9.3);
  float tempHash = hash(floor(vec2(atan(dir.z, dir.x), dir.y) * 28.0));
  vec3 starTint = mix(vec3(0.72, 0.85, 1.0), vec3(1.0, 0.86, 0.68), tempHash);
  col += starTint * (sSmall * 0.62 + sMed * 1.15);

  fragColor = vec4(col, 1.0);
}
`;

export const PBR_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat3 uNormalMat;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec2 vUv;

void main() {
  vec4 wp = uModel * vec4(aPosition, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPosition;
  vNormal = normalize(uNormalMat * aNormal);
  vUv = aUv;
  gl_Position = uViewProj * wp;
}
`;

export const PBR_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNormal;
in vec2 vUv;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform vec3 uAmbientColor;
uniform vec3 uFogColor;
uniform float uTime;
uniform float uCameraActive;

uniform vec3 uBaseColor;
uniform vec3 uColorB;
uniform vec3 uEmissive;
uniform float uMetallic;
uniform float uRoughness;
uniform float uAlpha;
uniform int uMatType;
uniform float uHoloMix;
uniform float uBuildProgress;
uniform float uSelected;
uniform float uAnchorLocalY;
uniform float uModelHeight;
uniform vec3 uSunPos;
uniform float uHasSunLight;
uniform int uPlanetKind;
uniform vec3 uRingCenter;
uniform float uRingPlanetRadius;

// Ruído 3D compacto para superfícies planetárias, plasma solar e vidro bio-luminescente
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p *= 2.07;
    a *= 0.48;
  }
  return v;
}

vec3 studioEnv(vec3 r) {
  vec3 sky = mix(vec3(0.05, 0.09, 0.16), vec3(0.14, 0.28, 0.48), clamp(r.y * 0.5 + 0.5, 0.0, 1.0));
  float keyBox = pow(max(0.0001, dot(r, normalize(vec3(0.55, 0.72, 0.42)))), 14.0);
  float rimBox = pow(max(0.0001, dot(r, normalize(vec3(-0.72, 0.36, -0.58)))), 10.0);
  float floorStrip = exp(-abs(r.y + 0.18) * 10.0) * 0.35;
  return sky + uLightColor * keyBox * 1.45 + vec3(0.18, 0.85, 1.0) * rimBox * 0.9 + vec3(0.12, 0.45, 0.65) * floorStrip;
}

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = uHasSunLight > 0.5 ? normalize(uSunPos - vWorldPos) : normalize(uLightDir);
  vec3 H = normalize(V + L);

  // Beam de materialização (quando uma nova âncora nasce no plano)
  float normH = clamp(uAnchorLocalY / max(uModelHeight, 0.5), 0.0, 1.0);
  float scanLineEdge = 0.0;
  if (uBuildProgress < 0.999) {
    float cut = uBuildProgress * 1.18;
    if (normH > cut) discard;
    scanLineEdge = exp(-abs(normH - cut) * 32.0);
  }

  vec3 base = uBaseColor;
  vec3 emissive = uEmissive;
  float rough = clamp(uRoughness, 0.06, 0.98);
  float metal = clamp(uMetallic, 0.0, 1.0);
  float alpha = uAlpha;

  vec3 pn = normalize(vLocalPos + vec3(0.0001));
  float ndv = max(0.0, dot(N, V));
  float invNdv = max(0.0001, 1.0 - ndv);
  float fresnelBase = pow(invNdv, 3.0);

  if (uMatType == 1) {
    // Sol: plasma turbulento fBm em ebulição
    float n1 = fbm(pn * 3.8 + vec3(uTime * 0.22, -uTime * 0.15, uTime * 0.18));
    float n2 = fbm(pn * 8.0 - vec3(uTime * 0.35, uTime * 0.24, 0.0));
    float plasma = clamp(n1 * 0.72 + n2 * 0.48, 0.0, 1.0);
    vec3 cHot = vec3(1.55, 1.28, 0.65);
    vec3 cMid = vec3(1.28, 0.52, 0.08);
    vec3 cCool = vec3(0.62, 0.12, 0.02);
    emissive = mix(cCool, mix(cMid, cHot, smoothstep(0.35, 0.85, plasma)), smoothstep(0.15, 0.75, plasma));
    emissive += vec3(1.2, 0.65, 0.18) * pow(invNdv, 2.1) * 0.85;
    base = vec3(0.0);
  } else if (uMatType == 2) {
    // Terra: continentes, oceanos, gelo polar, nuvens, atmosfera e luzes noturnas das cidades!
    float land = fbm(pn * 3.2 + vec3(1.7, 0.4, 2.1));
    float ice = smoothstep(0.76, 0.90, abs(pn.y) + (land - 0.5) * 0.2);
    float isLand = smoothstep(0.50, 0.54, land);
    vec3 ocean = mix(vec3(0.02, 0.14, 0.40), vec3(0.04, 0.30, 0.64), smoothstep(0.28, 0.52, land));
    vec3 continent = mix(vec3(0.08, 0.35, 0.14), vec3(0.46, 0.38, 0.22), smoothstep(0.56, 0.74, land));
    base = mix(ocean, continent, isLand);
    base = mix(base, vec3(0.88, 0.93, 0.98), ice);
    rough = mix(0.18, 0.80, isLand);
    // Nuvens em movimento suave
    float clouds = smoothstep(0.54, 0.79, fbm(pn * 4.5 + vec3(uTime * 0.06, 0.0, -uTime * 0.04)));
    base = mix(base, vec3(0.92, 0.95, 1.0), clouds * 0.56);
    // Luzes douradas de cidades no lado noturno (onde dot(N, L) < 0)
    float nightMask = smoothstep(0.10, -0.22, dot(N, L)) * isLand * (1.0 - ice) * (1.0 - clouds * 0.65);
    float cityClusters = smoothstep(0.68, 0.82, noise3(pn * 22.0)) * smoothstep(0.45, 0.78, noise3(pn * 46.0));
    emissive += vec3(1.35, 0.88, 0.36) * nightMask * cityClusters * 1.4;
    // Atmosfera azulada Rayleigh nos bordos (mais intensa no lado diurno)
    float dayRim = 0.35 + 0.65 * smoothstep(-0.25, 0.35, dot(N, L));
    emissive += vec3(0.18, 0.58, 1.25) * pow(invNdv, 3.1) * 0.95 * dayRim;
  } else if (uMatType == 3) {
    // Gigantes Gasosos & Gelados diferenciados por uPlanetKind
    if (uPlanetKind == 3) {
      // Júpiter: faixas turbulentas + Grande Mancha Vermelha (oval sul)
      float turb = fbm(pn * vec3(2.8, 5.8, 2.8) + vec3(uTime * 0.05, 0.0, 0.0));
      float band = sin(pn.y * 17.0 + turb * 3.6) * 0.5 + 0.5;
      float fine = sin(pn.y * 38.0 - turb * 2.1) * 0.5 + 0.5;
      base = mix(uBaseColor, uColorB, band * 0.72 + fine * 0.28);
      vec2 spotCoord = vec2((atan(pn.z, pn.x) - 0.6) * 3.2, (pn.y + 0.34) * 5.6);
      float spot = exp(-dot(spotCoord, spotCoord) * 3.5);
      base = mix(base, vec3(0.76, 0.24, 0.14), spot * 0.88);
      rough = 0.60;
    } else if (uPlanetKind == 7) {
      // Úrano: ciano gelado sedoso com faixas muito subtis
      float band = sin(pn.y * 9.0 + noise3(pn * 3.2) * 0.6) * 0.5 + 0.5;
      base = mix(uBaseColor, uColorB, band * 0.45);
      emissive += vec3(0.18, 0.58, 0.72) * pow(invNdv, 3.4) * 0.45;
      rough = 0.42;
    } else if (uPlanetKind == 8) {
      // Neptuno: cobalto profundo, cirrus brancos e Grande Mancha Escura
      float turb = fbm(pn * vec3(3.2, 6.2, 3.2));
      float band = sin(pn.y * 13.0 + turb * 2.5) * 0.5 + 0.5;
      base = mix(uBaseColor, uColorB, band * 0.65);
      float cirrus = smoothstep(0.68, 0.82, fbm(pn * vec3(6.0, 12.0, 6.0) + vec3(uTime * 0.08, 0.0, 0.0)));
      base = mix(base, vec3(0.84, 0.94, 1.0), cirrus * 0.42);
      vec2 dSpot = vec2((atan(pn.z, pn.x) + 0.5) * 3.4, (pn.y + 0.22) * 5.8);
      base *= 1.0 - exp(-dot(dSpot, dSpot) * 3.6) * 0.55;
      emissive += vec3(0.16, 0.42, 1.15) * pow(invNdv, 3.2) * 0.55;
      rough = 0.45;
    } else {
      // Saturno / Vénus
      float turb = fbm(pn * vec3(2.5, 5.0, 2.5) + vec3(uTime * 0.06, 0.0, 0.0));
      float band = sin(pn.y * 15.0 + turb * 2.8) * 0.5 + 0.5;
      base = mix(uBaseColor, uColorB, band * 0.7 + 0.15);
      rough = 0.55;
    }
  } else if (uMatType == 4) {
    // Rochosos / Luas diferenciadas por uPlanetKind
    if (uPlanetKind == 4) {
      // Marte: óxido de ferro + calotes polares + rim âmbar
      float n = fbm(pn * 5.4 + vec3(2.2, 1.1, 0.5));
      float ice = smoothstep(0.82, 0.93, abs(pn.y) + (n - 0.5) * 0.15);
      base = mix(uBaseColor * 0.68, uColorB * 1.12, n);
      base = mix(base, vec3(0.92, 0.90, 0.88), ice);
      emissive += vec3(0.92, 0.42, 0.20) * pow(invNdv, 3.5) * 0.35;
      rough = 0.86;
    } else if (uPlanetKind == 10) {
      // Io: enxofre vulcânico + caldeiras incandescentes
      float v = fbm(pn * 5.8);
      float lava = smoothstep(0.76, 0.86, noise3(pn * 12.0));
      base = mix(uBaseColor, uColorB, v);
      emissive += vec3(1.2, 0.36, 0.08) * lava * 0.8;
      rough = 0.82;
    } else if (uPlanetKind == 11) {
      // Europa: gelo branco-azulado com fraturas avermelhadas
      float ridge = 1.0 - smoothstep(0.02, 0.09, abs(fbm(pn * 8.0) - 0.5));
      base = mix(uBaseColor, uColorB, ridge * 0.75);
      rough = 0.25;
    } else if (uPlanetKind == 9) {
      // Plutão: terreno tholin + planície clara de azoto (Tombaugh Regio)
      float n = fbm(pn * 4.5);
      base = mix(uBaseColor * 0.78, uColorB, n);
      vec2 heart = vec2(atan(pn.z, pn.x) * 2.2, (pn.y + 0.08) * 3.0);
      float patchHeart = exp(-dot(heart, heart) * 3.2);
      base = mix(base, vec3(0.95, 0.90, 0.84), patchHeart * 0.72);
      rough = 0.78;
    } else {
      float n = fbm(pn * 5.6 + vec3(2.2, 1.1, 0.5));
      float craters = smoothstep(0.65, 0.78, noise3(pn * 11.0));
      base = mix(uBaseColor * 0.72, uColorB * 1.1, n) * (1.0 - craters * 0.24);
      rough = 0.88;
    }
  } else if (uMatType == 5) {
    // Anéis (Saturno/Úrano): Cassini + Encke + SOMBRA ANALÍTICA DO PLANETA
    float radial = vUv.x;
    float r1 = sin(radial * 95.0) * 0.5 + 0.5;
    float r2 = sin(radial * 240.0) * 0.5 + 0.5;
    float cassini = 1.0 - smoothstep(0.015, 0.052, abs(radial - 0.63));
    float encke = 1.0 - smoothstep(0.008, 0.022, abs(radial - 0.84));
    float edgeFade = smoothstep(0.0, 0.06, radial) * (1.0 - smoothstep(0.92, 1.0, radial));
    base = mix(uColorB, uBaseColor, r1 * 0.62 + r2 * 0.38);
    alpha *= edgeFade * (1.0 - cassini * 0.90) * (1.0 - encke * 0.68);
    rough = 0.42;
    if (alpha < 0.025) discard;
  } else if (uMatType == 9) {
    // Arco de proeminência magnética solar
    float pulse = 0.65 + 0.35 * sin(vUv.x * 16.0 - uTime * 5.0);
    emissive = mix(vec3(1.25, 0.38, 0.04), vec3(1.6, 0.95, 0.32), pulse);
    alpha *= sin(vUv.x * 3.14159265) * 0.82;
    base = vec3(0.0);
  } else if (uMatType == 10) {
    // Bolha da Heliosfera translúcida
    float rim = pow(invNdv, 2.6);
    float ripple = sin(pn.x * 10.0 + pn.y * 8.0 - uTime * 1.4) * 0.5 + 0.5;
    emissive = mix(vec3(0.10, 0.52, 0.95), vec3(0.28, 0.92, 1.0), ripple * 0.45 + rim * 0.55);
    alpha = clamp(rim * 0.52 + 0.03, 0.0, 0.62);
    base = vec3(0.0);
  } else if (uMatType == 6) {
    // Bio-luminescência (DNA): pulso energético a subir pela hélice
    float wave = pow(max(0.0001, sin(vLocalPos.y * 8.0 - uTime * 3.4) * 0.5 + 0.5), 5.0);
    emissive += base * (0.28 + wave * 0.95) + vec3(0.35, 0.95, 1.0) * fresnelBase * 0.42;
    rough = 0.18;
  } else if (uMatType == 8) {
    // Núcleo Quântico / Singularidade
    float q = fbm(pn * 4.4 + vec3(uTime * 0.8, -uTime * 0.6, uTime * 0.5));
    float vein = smoothstep(0.42, 0.62, abs(q - 0.5) * 4.0);
    emissive = mix(uColorB * 1.5, uBaseColor * 1.65, vein) + vec3(1.0, 0.95, 1.2) * pow(invNdv, 1.8) * 0.65;
    base = vec3(0.02);
  }

  // PBR GGX simplificado com ambiente de estúdio procedural
  float ndl = max(0.0, dot(N, L));
  float ndh = max(0.0001, dot(N, H));
  float specPow = mix(140.0, 6.0, rough * rough);
  float spec = pow(ndh, specPow) * mix(0.25, 1.25, metal + (1.0 - rough) * 0.45);
  vec3 F0 = mix(vec3(0.04), base, metal);
  vec3 F = F0 + (1.0 - F0) * pow(invNdv, 5.0);

  vec3 R = reflect(-V, N);
  vec3 env = studioEnv(R) * (1.0 - rough * 0.65);

  vec3 kD = (1.0 - F) * (1.0 - metal);
  // Sombra cilíndrica analítica projetada pelo planeta sobre os seus próprios anéis
  float ringShadow = 1.0;
  if (uMatType == 5 && uRingPlanetRadius > 0.001) {
    vec3 toSunDir = normalize(uSunPos - uRingCenter);
    vec3 rel = vWorldPos - uRingCenter;
    float along = dot(rel, toSunDir);
    if (along < 0.0) {
      float perpDist = length(rel - toSunDir * along);
      ringShadow = smoothstep(uRingPlanetRadius * 0.90, uRingPlanetRadius * 1.08, perpDist) * 0.86 + 0.14;
    }
  }
  vec3 ambient = uAmbientColor * (0.55 + 0.45 * max(0.0, N.y)) * base;
  float diffuseTerm = (uMatType == 5 ? 0.82 : ndl * 1.25) * ringShadow;
  vec3 lit = ambient * kD + base * kD * uLightColor * diffuseTerm + spec * uLightColor * (0.35 + 0.65 * F) * ringShadow;
  lit += env * (F * 0.65 + metal * 0.32) * (uHasSunLight > 0.5 && uMatType != 0 ? 0.42 : 1.0);
  lit += emissive;

  // Destaque sutil para objeto selecionado
  if (uSelected > 0.5 && uMatType != 1 && uMatType != 8) {
    lit += vec3(0.95, 0.72, 0.20) * fresnelBase * 0.26;
  }

  // Modo Holograma / Raio-X elétrico
  if (uHoloMix > 0.01) {
    float scan = sin(vWorldPos.y * 55.0 - uTime * 7.5) * 0.5 + 0.5;
    float fineGrid = step(0.88, fract(vWorldPos.x * 16.0)) + step(0.88, fract(vWorldPos.z * 16.0));
    float holoEdge = pow(invNdv, 1.75);
    vec3 holoCol = mix(vec3(0.03, 0.52, 0.78), vec3(0.24, 0.98, 1.0), holoEdge * 0.75 + scan * 0.35);
    holoCol += vec3(0.62, 0.35, 1.0) * fresnelBase * 0.38;
    holoCol += vec3(0.18, 0.95, 1.0) * clamp(fineGrid, 0.0, 1.0) * 0.16;
    if (uSelected > 0.5) holoCol = mix(holoCol, vec3(1.0, 0.82, 0.32), holoEdge * 0.35);
    lit = mix(lit, holoCol * 1.18, uHoloMix);
    alpha = mix(alpha, clamp(0.18 + holoEdge * 0.78 + scan * 0.14, 0.0, 0.96), uHoloMix);
  }

  // Borda incandescente da varredura de materialização
  lit += vec3(0.28, 0.96, 1.25) * scanLineEdge * 2.2;

  // Fog atmosférico (desativado quando a câmara real está visível)
  float dist = length(uCamPos - vWorldPos);
  float fog = (1.0 - exp(-dist * dist * 0.0085)) * (1.0 - uCameraActive);
  lit = mix(lit, uFogColor, fog);

  // Em modo Câmara Real (sem FBO Bloom), aplica ACES + gamma diretamente
  if (uCameraActive > 0.5) {
    lit = clamp((lit * (2.51 * lit + 0.03)) / (lit * (2.43 * lit + 0.59) + 0.14), 0.0, 1.0);
    lit = pow(lit, vec3(1.0 / 2.2));
  }

  fragColor = vec4(lit, alpha);
}
`;

export const FLOOR_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
uniform mat4 uViewProj;
uniform float uGravityOn;
uniform int uWellCount;
uniform vec4 uWells[6]; // xz = posição, w = força gravitacional
out vec3 vWorldPos;
out float vWellDepth;
void main() {
  vec3 pos = aPosition;
  float depth = 0.0;
  if (uGravityOn > 0.5) {
    for (int i = 0; i < 6; i++) {
      if (i >= uWellCount) break;
      float d = length(pos.xz - uWells[i].xz);
      depth += uWells[i].w / (d * d * 0.95 + 0.42);
    }
    depth = min(depth, 1.55);
    pos.y -= depth;
  }
  vWellDepth = depth;
  vWorldPos = pos;
  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

export const FLOOR_FRAG = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in float vWellDepth;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uAccent;
uniform vec3 uFogColor;
uniform float uTime;
uniform float uCameraActive;
uniform float uShowGrid;
uniform float uGravityOn;
uniform float uFloorFade;
uniform int uShadowCount;
uniform vec4 uShadows[8]; // xyz = pos, w = radius

void main() {
  vec2 p = vWorldPos.xz;
  float dist = length(p);
  float radialFade = 1.0 - smoothstep(4.2, 12.6, dist);
  if (radialFade <= 0.005) discard;

  // Grelha anti-aliased com derivadas de ecrã (fwidth)
  vec2 minorUv = p * 2.0;
  vec2 minorGrid = abs(fract(minorUv - 0.5) - 0.5) / max(fwidth(minorUv), vec2(0.001));
  float minorLine = 1.0 - min(min(minorGrid.x, minorGrid.y), 1.0);

  vec2 majorUv = p;
  vec2 majorGrid = abs(fract(majorUv - 0.5) - 0.5) / max(fwidth(majorUv), vec2(0.001));
  float majorLine = 1.0 - min(min(majorGrid.x, majorGrid.y), 1.0);

  // Linhas de contorno quando o poço gravitacional está ativo
  float wellGlow = clamp(vWellDepth * 1.15, 0.0, 1.0) * uGravityOn;
  vec3 wellTint = mix(uAccent, vec3(1.0, 0.56, 0.16), smoothstep(0.25, 0.92, wellGlow));

  // Eixos de origem X e Z
  float xAxis = 1.0 - smoothstep(0.0, max(fwidth(p.y) * 1.4, 0.015), abs(p.y));
  float zAxis = 1.0 - smoothstep(0.0, max(fwidth(p.x) * 1.4, 0.015), abs(p.x));

  // Ondas concêntricas de radar espacial
  float pulseR = mod(uTime * 0.62, 4.6) + 0.35;
  float pulse = exp(-abs(dist - pulseR) * 8.0) * (1.0 - smoothstep(0.35, 4.95, pulseR));

  // Sombras suaves de contacto sob todas as âncoras
  float shadow = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= uShadowCount) break;
    float d = length(p - uShadows[i].xz);
    float r = max(0.25, uShadows[i].w);
    shadow = max(shadow, exp(-(d * d) / (r * r * 0.62)) * 0.58);
  }

  vec3 floorBase = mix(vec3(0.012, 0.026, 0.052), vec3(0.0), uCameraActive);
  vec3 gridCol = mix(mix(vec3(0.20, 0.32, 0.50), uAccent, majorLine), wellTint, wellGlow * 0.85);
  vec3 col = floorBase + wellTint * wellGlow * 0.14;
  float gridVis = uShowGrid * (minorLine * 0.24 + majorLine * 0.64);
  col += gridCol * gridVis;
  col += vec3(0.95, 0.32, 0.32) * xAxis * step(0.0, p.x) * (1.0 - smoothstep(0.9, 1.4, p.x)) * uShowGrid * (1.0 - uGravityOn * 0.6);
  col += uAccent * zAxis * step(0.0, p.y) * (1.0 - smoothstep(0.9, 1.4, p.y)) * uShowGrid * (1.0 - uGravityOn * 0.6);
  col += uAccent * pulse * 0.72 * uShowGrid;

  col *= (1.0 - shadow * (1.0 - uGravityOn * 0.65) * 0.78);

  float camFade = 1.0 - smoothstep(6.5, 16.5, length(uCamPos - vWorldPos));
  float alphaStudio = radialFade * camFade * (0.68 + gridVis * 0.26 + pulse * 0.2 + wellGlow * 0.22);
  float alphaCamera = radialFade * clamp(gridVis * 0.92 + pulse * 0.55 + shadow * 0.68 + wellGlow * 0.45, 0.0, 0.90);
  float alpha = mix(alphaStudio, alphaCamera, uCameraActive) * clamp(uFloorFade, 0.0, 1.0);

  col = mix(col, uFogColor, (1.0 - radialFade) * (1.0 - uCameraActive));
  if (uCameraActive > 0.5) {
    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  }
  fragColor = vec4(col, alpha);
}
`;

export const LINE_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec4 aColor;
uniform mat4 uViewProj;
out vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}
`;

export const LINE_FRAG = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 fragColor;
void main() {
  fragColor = vColor;
}
`;

export const GLOW_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in float aSize;
layout(location = 2) in vec4 aColor;
uniform mat4 uViewProj;
uniform float uProjScale;
out vec4 vColor;
void main() {
  vec4 clip = uViewProj * vec4(aPosition, 1.0);
  gl_Position = clip;
  float dist = max(0.45, clip.w);
  // aSize é o diâmetro em metros no espaço do mundo
  gl_PointSize = clamp(aSize * uProjScale / dist, 1.5, 520.0);
  vColor = aColor;
}
`;

export const GLOW_FRAG = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 fragColor;
void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r = length(uv);
  if (r > 1.0) discard;
  float core = exp(-r * r * 5.8);
  float halo = pow(max(0.0001, 1.0 - r), 2.4) * 0.45;
  float a = clamp((core + halo) * vColor.a, 0.0, 1.0);
  // RGB não pré-multiplicado para funcionar sobre câmara transparente e FBO Bloom
  fragColor = vec4(vColor.rgb, a);
}
`;

export const BLOOM_EXTRACT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSceneTex;
uniform float uThreshold;
void main() {
  vec3 col = texture(uSceneTex, vUv).rgb;
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float soft = smoothstep(uThreshold - 0.14, uThreshold + 0.35, luma);
  fragColor = vec4(col * soft, 1.0);
}
`;

export const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform vec2 uDir;
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += texture(uTex, vUv + uDir * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv - uDir * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv + uDir * 3.230769).rgb * 0.070270;
  sum += texture(uTex, vUv - uDir * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}
`;

export const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSceneTex;
uniform sampler2D uBloomTex;
uniform float uBloomStrength;

vec3 acesToneMap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec3 scene = texture(uSceneTex, vUv).rgb;
  vec3 bloom = texture(uBloomTex, vUv).rgb;
  vec3 hdr = scene + bloom * uBloomStrength;
  vec3 mapped = acesToneMap(hdr);
  // Vignette cinematográfica sutil
  vec2 d = vUv - 0.5;
  float vig = 1.0 - dot(d, d) * 0.38;
  mapped *= clamp(vig, 0.72, 1.0);
  // Gamma sRGB
  fragColor = vec4(pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2)), 1.0);
}
`;
