// Núcleo astronómico e mecânica orbital Kepleriana do Observatório AURORA AR v3.0.
// Puro JS/ESM (sem DOM nem WebGL) — 100% testável em Node.js.

export const PLANET_KINDS = {
  GENERIC: 0,
  SUN: 1,
  EARTH: 2,
  JUPITER: 3,
  MARS: 4,
  VENUS: 5,
  MERCURY: 6,
  URANUS: 7,
  NEPTUNE: 8,
  PLUTO: 9,
  IO: 10,
  EUROPA: 11,
  SATURN: 12
};

export const SOLAR_BODIES = [
  {
    id: 'sun',
    name: 'Sol',
    type: 'Estrela Anã Amarela (G2V)',
    radius: 0.34,
    semiMajor: 0,
    eccentricity: 0,
    inclinationDeg: 0,
    ascNodeDeg: 0,
    orbitalSpeed: 0,
    spinSpeed: 0.14,
    axialTiltDeg: 7.25,
    phase: 0,
    massWell: 0.56,
    planetKind: PLANET_KINDS.SUN,
    accent: '#fbbf24',
    color: [1.0, 0.65, 0.2],
    colorB: [1.0, 0.92, 0.55],
    stats: {
      distanceAU: '0.00 UA',
      period: '230 M anos (galáctico)',
      radiusKm: '696 340 km',
      temp: '5 778 K (fotosfera)',
      moons: '8 planetas • 5 anões',
      tilt: '7.25°',
      velocity: '220 km/s (Via Láctea)'
    }
  },
  {
    id: 'mercury',
    name: 'Mercúrio',
    type: 'Planeta Telúrico',
    radius: 0.048,
    semiMajor: 0.56,
    eccentricity: 0.18,
    inclinationDeg: 7.0,
    ascNodeDeg: 48,
    orbitalSpeed: 1.52,
    spinSpeed: 0.32,
    axialTiltDeg: 0.03,
    phase: 0.4,
    massWell: 0.015,
    planetKind: PLANET_KINDS.MERCURY,
    accent: '#94a3b8',
    color: [0.52, 0.50, 0.48],
    colorB: [0.76, 0.72, 0.68],
    stats: {
      distanceAU: '0.39 UA',
      period: '88 dias',
      radiusKm: '2 439 km',
      temp: '-180 °C a +430 °C',
      moons: '0',
      tilt: '0.03°',
      velocity: '47.4 km/s'
    }
  },
  {
    id: 'venus',
    name: 'Vénus',
    type: 'Planeta Telúrico',
    radius: 0.072,
    semiMajor: 0.78,
    eccentricity: 0.01,
    inclinationDeg: 3.4,
    ascNodeDeg: 76,
    orbitalSpeed: 1.12,
    spinSpeed: -0.18, // Rotação retrógrada real
    axialTiltDeg: 177.4,
    phase: 2.0,
    massWell: 0.035,
    planetKind: PLANET_KINDS.VENUS,
    accent: '#eab308',
    color: [0.82, 0.62, 0.30],
    colorB: [0.98, 0.86, 0.56],
    stats: {
      distanceAU: '0.72 UA',
      period: '225 dias',
      radiusKm: '6 052 km',
      temp: '+465 °C',
      moons: '0',
      tilt: '177.4° (retrógrado)',
      velocity: '35.0 km/s'
    }
  },
  {
    id: 'earth',
    name: 'Terra',
    type: 'Planeta Oceânico Vivo',
    radius: 0.095,
    semiMajor: 1.06,
    eccentricity: 0.017,
    inclinationDeg: 0.0,
    ascNodeDeg: 0,
    orbitalSpeed: 0.84,
    spinSpeed: 1.15,
    axialTiltDeg: 23.4,
    phase: 3.55,
    massWell: 0.055,
    planetKind: PLANET_KINDS.EARTH,
    accent: '#38bdf8',
    color: [0.16, 0.48, 0.92],
    colorB: [0.16, 0.58, 0.28],
    moons: [
      { id: 'moon', name: 'Lua', radius: 0.026, orbitR: 0.175, speed: 2.8, incDeg: 5.1, phase: 1.1, kind: PLANET_KINDS.MERCURY, col: [0.68, 0.69, 0.72], colB: [0.90, 0.90, 0.92] }
    ],
    stats: {
      distanceAU: '1.00 UA',
      period: '365.25 dias',
      radiusKm: '6 371 km',
      temp: '+15 °C (média)',
      moons: '1 (Lua)',
      tilt: '23.44°',
      velocity: '29.8 km/s'
    }
  },
  {
    id: 'mars',
    name: 'Marte',
    type: 'Planeta Telúrico',
    radius: 0.070,
    semiMajor: 1.34,
    eccentricity: 0.093,
    inclinationDeg: 1.85,
    ascNodeDeg: 49,
    orbitalSpeed: 0.64,
    spinSpeed: 1.08,
    axialTiltDeg: 25.2,
    phase: 5.05,
    massWell: 0.032,
    planetKind: PLANET_KINDS.MARS,
    accent: '#ef4444',
    color: [0.76, 0.28, 0.16],
    colorB: [0.94, 0.52, 0.28],
    moons: [
      { id: 'phobos', name: 'Fobos', radius: 0.014, orbitR: 0.115, speed: 4.5, incDeg: 1.1, phase: 0.2, kind: PLANET_KINDS.MERCURY, col: [0.46, 0.40, 0.36], colB: [0.64, 0.56, 0.50] },
      { id: 'deimos', name: 'Deimos', radius: 0.011, orbitR: 0.155, speed: 2.9, incDeg: 1.8, phase: 2.4, kind: PLANET_KINDS.MERCURY, col: [0.54, 0.48, 0.44], colB: [0.70, 0.64, 0.58] }
    ],
    stats: {
      distanceAU: '1.52 UA',
      period: '687 dias',
      radiusKm: '3 390 km',
      temp: '-63 °C',
      moons: '2 (Fobos, Deimos)',
      tilt: '25.19°',
      velocity: '24.1 km/s'
    }
  },
  {
    id: 'jupiter',
    name: 'Júpiter',
    type: 'Gigante Gasoso',
    radius: 0.185,
    semiMajor: 1.98,
    eccentricity: 0.049,
    inclinationDeg: 1.3,
    ascNodeDeg: 100,
    orbitalSpeed: 0.34,
    spinSpeed: 2.1,
    axialTiltDeg: 3.1,
    phase: 1.05,
    massWell: 0.26,
    planetKind: PLANET_KINDS.JUPITER,
    accent: '#d97706',
    color: [0.76, 0.54, 0.36],
    colorB: [0.96, 0.84, 0.68],
    faintRing: { inner: 1.28, outer: 1.54, col: [0.72, 0.60, 0.48], colB: [0.48, 0.38, 0.30], alpha: 0.22 },
    moons: [
      { id: 'io', name: 'Io', radius: 0.022, orbitR: 0.28, speed: 3.8, incDeg: 0.4, phase: 0.4, kind: PLANET_KINDS.IO, col: [0.95, 0.82, 0.22], colB: [0.85, 0.34, 0.12] },
      { id: 'europa', name: 'Europa', radius: 0.020, orbitR: 0.34, speed: 2.8, incDeg: 0.9, phase: 2.2, kind: PLANET_KINDS.EUROPA, col: [0.82, 0.88, 0.94], colB: [0.62, 0.48, 0.38] },
      { id: 'ganymede', name: 'Ganimedes', radius: 0.028, orbitR: 0.41, speed: 2.0, incDeg: 1.3, phase: 4.1, kind: PLANET_KINDS.MERCURY, col: [0.58, 0.54, 0.48], colB: [0.78, 0.74, 0.68] },
      { id: 'callisto', name: 'Calisto', radius: 0.024, orbitR: 0.48, speed: 1.4, incDeg: 1.9, phase: 5.4, kind: PLANET_KINDS.MERCURY, col: [0.36, 0.34, 0.32], colB: [0.56, 0.52, 0.48] }
    ],
    stats: {
      distanceAU: '5.20 UA',
      period: '11.86 anos',
      radiusKm: '69 911 km',
      temp: '-110 °C',
      moons: '95 (4 Galileanas)',
      tilt: '3.13°',
      velocity: '13.1 km/s'
    }
  },
  {
    id: 'saturn',
    name: 'Saturno',
    type: 'Gigante Anelado',
    radius: 0.152,
    semiMajor: 2.68,
    eccentricity: 0.056,
    inclinationDeg: 2.49,
    ascNodeDeg: 113,
    orbitalSpeed: 0.22,
    spinSpeed: 1.95,
    axialTiltDeg: 26.7,
    phase: 2.85,
    massWell: 0.19,
    planetKind: PLANET_KINDS.SATURN,
    accent: '#fde68a',
    color: [0.86, 0.76, 0.56],
    colorB: [0.98, 0.92, 0.74],
    rings: { inner: 1.36, outer: 2.46, col: [0.96, 0.88, 0.72], colB: [0.68, 0.56, 0.42], alpha: 0.94 },
    moons: [
      { id: 'enceladus', name: 'Encélado', radius: 0.017, orbitR: 0.42, speed: 3.1, incDeg: 0.8, phase: 0.9, kind: PLANET_KINDS.EUROPA, col: [0.90, 0.95, 1.0], colB: [0.62, 0.82, 0.96] },
      { id: 'titan', name: 'Titã', radius: 0.030, orbitR: 0.51, speed: 1.7, incDeg: 2.1, phase: 3.6, kind: PLANET_KINDS.VENUS, col: [0.88, 0.62, 0.24], colB: [0.96, 0.78, 0.42] }
    ],
    stats: {
      distanceAU: '9.58 UA',
      period: '29.45 anos',
      radiusKm: '58 232 km',
      temp: '-140 °C',
      moons: '146 (Titã, Encélado)',
      tilt: '26.73°',
      velocity: '9.7 km/s'
    }
  },
  {
    id: 'uranus',
    name: 'Úrano',
    type: 'Gigante Gelado',
    radius: 0.108,
    semiMajor: 3.32,
    eccentricity: 0.047,
    inclinationDeg: 0.77,
    ascNodeDeg: 74,
    orbitalSpeed: 0.15,
    spinSpeed: -1.35,
    axialTiltDeg: 97.8, // Roda literalmente "deitado"
    phase: 4.35,
    massWell: 0.09,
    planetKind: PLANET_KINDS.URANUS,
    accent: '#67e8f9',
    color: [0.46, 0.86, 0.92],
    colorB: [0.66, 0.94, 0.98],
    rings: { inner: 1.48, outer: 1.98, col: [0.62, 0.88, 0.96], colB: [0.32, 0.52, 0.66], alpha: 0.44 },
    moons: [
      { id: 'titania', name: 'Titânia', radius: 0.018, orbitR: 0.28, speed: 2.3, incDeg: 97.8, phase: 1.4, kind: PLANET_KINDS.MERCURY, col: [0.66, 0.70, 0.74], colB: [0.84, 0.86, 0.88] }
    ],
    stats: {
      distanceAU: '19.2 UA',
      period: '84.0 anos',
      radiusKm: '25 362 km',
      temp: '-195 °C',
      moons: '28 (Titânia, Miranda)',
      tilt: '97.77°',
      velocity: '6.8 km/s'
    }
  },
  {
    id: 'neptune',
    name: 'Neptuno',
    type: 'Gigante Gelado',
    radius: 0.105,
    semiMajor: 3.88,
    eccentricity: 0.009,
    inclinationDeg: 1.77,
    ascNodeDeg: 131,
    orbitalSpeed: 0.115,
    spinSpeed: 1.48,
    axialTiltDeg: 28.3,
    phase: 0.15,
    massWell: 0.11,
    planetKind: PLANET_KINDS.NEPTUNE,
    accent: '#60a5fa',
    color: [0.16, 0.36, 0.92],
    colorB: [0.38, 0.68, 1.0],
    moons: [
      { id: 'triton', name: 'Tritão', radius: 0.020, orbitR: 0.26, speed: -2.1, incDeg: 23, phase: 2.8, kind: PLANET_KINDS.EUROPA, col: [0.76, 0.72, 0.78], colB: [0.92, 0.86, 0.90] }
    ],
    stats: {
      distanceAU: '30.1 UA',
      period: '164.8 anos',
      radiusKm: '24 622 km',
      temp: '-200 °C',
      moons: '16 (Tritão retrógrado)',
      tilt: '28.32°',
      velocity: '5.4 km/s'
    }
  },
  {
    id: 'pluto',
    name: 'Plutão',
    type: 'Planeta Anão (Kuiper)',
    radius: 0.044,
    semiMajor: 4.46,
    eccentricity: 0.248,
    inclinationDeg: 17.16,
    ascNodeDeg: 110,
    orbitalSpeed: 0.088,
    spinSpeed: -0.65,
    axialTiltDeg: 122.5,
    phase: 2.15,
    massWell: 0.012,
    planetKind: PLANET_KINDS.PLUTO,
    accent: '#e2e8f0',
    color: [0.68, 0.56, 0.48],
    colorB: [0.90, 0.86, 0.82],
    moons: [
      { id: 'charon', name: 'Caronte', radius: 0.022, orbitR: 0.105, speed: 3.0, incDeg: 17, phase: 0.5, kind: PLANET_KINDS.MERCURY, col: [0.56, 0.52, 0.50], colB: [0.72, 0.68, 0.66] }
    ],
    stats: {
      distanceAU: '39.5 UA',
      period: '247.9 anos',
      radiusKm: '1 188 km',
      temp: '-229 °C',
      moons: '5 (sistema binário Caronte)',
      tilt: '122.5°',
      velocity: '4.7 km/s'
    }
  }
];

export const COMETS = [
  {
    id: 'halley',
    name: 'Cometa Halley',
    type: 'Cometa Periódico',
    semiMajor: 2.95,
    eccentricity: 0.72,
    inclinationDeg: 22.0,
    ascNodeDeg: 35,
    orbitalSpeed: 0.24,
    phase: 0.9,
    accent: '#22d3ee',
    stats: {
      distanceAU: '0.6 – 35.1 UA',
      period: '75.3 anos',
      radiusKm: '11 km (núcleo)',
      temp: '-200 °C a +70 °C',
      moons: 'Cauda iónica + poeira',
      tilt: '162.3° (retrógrado)',
      velocity: '54 km/s (periélio)'
    }
  },
  {
    id: 'halebopp',
    name: 'Hale-Bopp',
    type: 'Cometa de Longo Período',
    semiMajor: 3.55,
    eccentricity: 0.66,
    inclinationDeg: 34.0,
    ascNodeDeg: 215,
    orbitalSpeed: 0.14,
    phase: 3.8,
    accent: '#fbbf24',
    stats: {
      distanceAU: '0.9 – 370 UA',
      period: '2 533 anos',
      radiusKm: '30 km (núcleo)',
      temp: '-230 °C a +40 °C',
      moons: 'Dupla cauda azul/dourada',
      tilt: '89.4°',
      velocity: '44 km/s (periélio)'
    }
  }
];

export function solveKepler(meanAnomaly, eccentricity) {
  // Normaliza para [-PI, PI] para convergência rápida de Newton-Raphson
  let M = ((meanAnomaly + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  let E = eccentricity > 0.6 ? Math.PI * Math.sign(M || 1) : M;
  for (let i = 0; i < 6; i += 1) {
    const f = E - eccentricity * Math.sin(E) - M;
    const fp = 1 - eccentricity * Math.cos(E);
    E -= f / Math.max(0.05, fp);
  }
  return E;
}

export function getOrbitalPointAtAngle(body, meanAnomaly, spread = 1, centerY = 1.05) {
  if (!body.semiMajor) {
    return { x: 0, y: centerY, z: 0 };
  }
  const a = body.semiMajor * spread;
  const e = body.eccentricity || 0;
  const E = solveKepler(meanAnomaly, e);
  const b = a * Math.sqrt(Math.max(0.01, 1 - e * e));

  // Foco no Sol em (0, 0)
  const ox = a * (Math.cos(E) - e);
  const oz = b * Math.sin(E);

  const inc = ((body.inclinationDeg || 0) * Math.PI) / 180;
  const node = ((body.ascNodeDeg || 0) * Math.PI) / 180;

  // Inclinação orbital em torno de X
  const y1 = oz * Math.sin(inc);
  const z1 = oz * Math.cos(inc);

  // Longitude do nó ascendente em torno de Y
  const cn = Math.cos(node);
  const sn = Math.sin(node);
  const x2 = ox * cn + z1 * sn;
  const z2 = -ox * sn + z1 * cn;

  return { x: x2, y: centerY + y1, z: z2 };
}

export function computeSolarSystemState(simTime, explode = 0, centerY = 1.05, overrideAngles = null) {
  const spread = 1 + explode * 0.36;
  const bodies = [];
  const lookup = {};

  for (const b of SOLAR_BODIES) {
    const baseAngle = overrideAngles && typeof overrideAngles[b.id] === 'number' ? overrideAngles[b.id] : b.phase;
    const meanAnom = baseAngle + simTime * b.orbitalSpeed * 0.42;
    const pos = getOrbitalPointAtAngle(b, meanAnom, spread, centerY);
    const spin = simTime * b.spinSpeed;
    const tiltRad = (b.axialTiltDeg * Math.PI) / 180;

    const moons = (b.moons || []).map((m) => {
      const mAng = m.phase + simTime * m.speed * 0.45;
      const mInc = (m.incDeg * Math.PI) / 180;
      const mr = m.orbitR * (1 + explode * 0.25);
      return {
        ...m,
        pos: {
          x: pos.x + Math.cos(mAng) * mr,
          y: pos.y + Math.sin(mAng) * mr * Math.sin(mInc),
          z: pos.z + Math.sin(mAng) * mr * Math.cos(mInc)
        }
      };
    });

    const entry = { ...b, pos, spin, tiltRad, spread, moons };
    bodies.push(entry);
    lookup[b.id] = entry;
  }

  const comets = COMETS.map((c) => {
    const M = c.phase + simTime * c.orbitalSpeed * 0.42;
    const pos = getOrbitalPointAtAngle(c, M, spread, centerY);
    const prevPos = getOrbitalPointAtAngle(c, M - 0.05, spread, centerY);
    // Vetor anti-solar (do Sol para o cometa) para a cauda iónica real
    const sx = pos.x;
    const sy = pos.y - centerY;
    const sz = pos.z;
    const sLen = Math.hypot(sx, sy, sz) || 1;
    const ionDir = { x: sx / sLen, y: sy / sLen, z: sz / sLen };
    // Vetor oposto ao movimento para a cauda de poeira curva
    const vx = prevPos.x - pos.x;
    const vy = prevPos.y - pos.y;
    const vz = prevPos.z - pos.z;
    const vLen = Math.hypot(vx, vy, vz) || 1;
    const dustDir = {
      x: ionDir.x * 0.58 + (vx / vLen) * 0.42,
      y: ionDir.y * 0.58 + (vy / vLen) * 0.42,
      z: ionDir.z * 0.58 + (vz / vLen) * 0.42
    };
    const dLen = Math.hypot(dustDir.x, dustDir.y, dustDir.z) || 1;
    // Intensidade da cauda cresce no periélio (mais perto do Sol!)
    const activity = Math.max(0.28, Math.min(1.0, 2.2 / Math.max(0.6, sLen)));
    return {
      ...c,
      pos,
      ionDir,
      dustDir: { x: dustDir.x / dLen, y: dustDir.y / dLen, z: dustDir.z / dLen },
      activity,
      distanceFromSun: sLen
    };
  });

  // Poços gravitacionais principais (Sol + Júpiter + Saturno + Terra + Neptuno)
  const wells = [
    { x: 0, y: 0, z: 0, strength: 0.72 },
    { x: lookup.jupiter.pos.x, y: 0, z: lookup.jupiter.pos.z, strength: 0.28 },
    { x: lookup.saturn.pos.x, y: 0, z: lookup.saturn.pos.z, strength: 0.20 },
    { x: lookup.earth.pos.x, y: 0, z: lookup.earth.pos.z, strength: 0.08 },
    { x: lookup.neptune.pos.x, y: 0, z: lookup.neptune.pos.z, strength: 0.12 },
    { x: lookup.uranus.pos.x, y: 0, z: lookup.uranus.pos.z, strength: 0.10 }
  ];

  // Sonda Voyager 1 em afastamento exterior com sinal de rádio
  const vAng = 0.85 + simTime * 0.03;
  const vR = (4.65 + (simTime * 0.04) % 0.65) * spread;
  const voyager = {
    id: 'voyager',
    name: 'Voyager 1',
    pos: { x: Math.cos(vAng) * vR, y: centerY + 0.62, z: Math.sin(vAng) * vR },
    pulse: (simTime * 1.4) % 1
  };

  return { bodies, lookup, comets, wells, voyager, centerY, spread };
}

export const SOLAR_FOCUS_LIST = [
  ...SOLAR_BODIES.map((b) => ({ id: b.id, name: b.name, accent: b.accent })),
  ...COMETS.map((c) => ({ id: c.id, name: c.name.replace('Cometa ', ''), accent: c.accent }))
];
