// Geradores procedurais de geometria 3D para o laboratório AURORA AR.
// Todos os modelos retornam: { faces: [...], lines: [...], glowPoints: [...], callouts: [...] }

import { add, rotateY, rotateX, scale } from './math3d.js';

function pushSphereFaces(faces, center, radius, color, latSeg = 7, lonSeg = 11, opts = {}) {
  const { emissive = false, alpha = 1, twoSided = false, stroke = null } = opts;
  for (let i = 0; i < latSeg; i += 1) {
    const t0 = -Math.PI * 0.5 + (i / latSeg) * Math.PI;
    const t1 = -Math.PI * 0.5 + ((i + 1) / latSeg) * Math.PI;
    for (let j = 0; j < lonSeg; j += 1) {
      const p0 = (j / lonSeg) * Math.PI * 2;
      const p1 = ((j + 1) / lonSeg) * Math.PI * 2;
      const v0 = pt(center, radius, t0, p0);
      const v1 = pt(center, radius, t0, p1);
      const v2 = pt(center, radius, t1, p1);
      const v3 = pt(center, radius, t1, p0);
      faces.push({ verts: [v0, v3, v2, v1], color, emissive, alpha, twoSided, stroke });
    }
  }
}

function pt(c, r, lat, lon) {
  const cl = Math.cos(lat);
  return {
    x: c.x + r * cl * Math.cos(lon),
    y: c.y + r * Math.sin(lat),
    z: c.z + r * cl * Math.sin(lon)
  };
}

function pushBoxFaces(faces, center, w, h, d, color, opts = {}) {
  const { rotY = 0, alpha = 1, emissive = false, stroke = null, topColor = color } = opts;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  const raw = [
    { x: -hw, y: -hh, z: -hd },
    { x: hw, y: -hh, z: -hd },
    { x: hw, y: hh, z: -hd },
    { x: -hw, y: hh, z: -hd },
    { x: -hw, y: -hh, z: hd },
    { x: hw, y: -hh, z: hd },
    { x: hw, y: hh, z: hd },
    { x: -hw, y: hh, z: hd }
  ].map((v) => add(center, rotateY(v, rotY)));

  const defs = [
    { idx: [0, 3, 2, 1], c: color },
    { idx: [4, 5, 6, 7], c: color },
    { idx: [0, 1, 5, 4], c: color },
    { idx: [2, 3, 7, 6], c: topColor },
    { idx: [0, 4, 7, 3], c: color },
    { idx: [1, 2, 6, 5], c: color }
  ];
  for (const def of defs) {
    faces.push({
      verts: def.idx.map((i) => raw[i]),
      color: def.c,
      alpha,
      emissive,
      stroke,
      twoSided: alpha < 0.99
    });
  }
}

function pushRing(faces, lines, center, innerR, outerR, color, segs = 28, tiltX = 0.25, opts = {}) {
  const { alpha = 0.85, outline = null } = opts;
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const q = [
      { x: Math.cos(a0) * innerR, y: 0, z: Math.sin(a0) * innerR },
      { x: Math.cos(a0) * outerR, y: 0, z: Math.sin(a0) * outerR },
      { x: Math.cos(a1) * outerR, y: 0, z: Math.sin(a1) * outerR },
      { x: Math.cos(a1) * innerR, y: 0, z: Math.sin(a1) * innerR }
    ].map((v) => add(center, rotateX(v, tiltX)));
    faces.push({ verts: q, color, alpha, twoSided: true, emissive: false });
    if (outline) {
      lines.push({ a: q[1], b: q[2], color: outline, width: 1 });
    }
  }
}

function pushOrbitLine(lines, center, radius, color, segs = 40, alpha = 0.4) {
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    lines.push({
      a: { x: center.x + Math.cos(a0) * radius, y: center.y, z: center.z + Math.sin(a0) * radius },
      b: { x: center.x + Math.cos(a1) * radius, y: center.y, z: center.z + Math.sin(a1) * radius },
      color,
      width: 1,
      alpha
    });
  }
}

function pushCylinderFaces(faces, pA, pB, r, color, segs = 6, opts = {}) {
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const dz = pB.z - pA.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;
  // Base ortonormal perpendicular ao eixo do cilindro
  const ref = Math.abs(uy) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const bx = ref.y * uz - ref.z * uy;
  const by = ref.z * ux - ref.x * uz;
  const bz = ref.x * uy - ref.y * ux;
  const bl = Math.hypot(bx, by, bz) || 1;
  const n1 = { x: bx / bl, y: by / bl, z: bz / bl };
  const n2 = {
    x: uy * n1.z - uz * n1.y,
    y: uz * n1.x - ux * n1.z,
    z: ux * n1.y - uy * n1.x
  };

  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const o0 = { x: (n1.x * Math.cos(a0) + n2.x * Math.sin(a0)) * r, y: (n1.y * Math.cos(a0) + n2.y * Math.sin(a0)) * r, z: (n1.z * Math.cos(a0) + n2.z * Math.sin(a0)) * r };
    const o1 = { x: (n1.x * Math.cos(a1) + n2.x * Math.sin(a1)) * r, y: (n1.y * Math.cos(a1) + n2.y * Math.sin(a1)) * r, z: (n1.z * Math.cos(a1) + n2.z * Math.sin(a1)) * r };
    faces.push({
      verts: [add(pA, o0), add(pA, o1), add(pB, o1), add(pB, o0)],
      color,
      alpha: opts.alpha ?? 1,
      emissive: Boolean(opts.emissive),
      twoSided: false
    });
  }
}

export function buildSolarSystem(time, explode = 0) {
  const faces = [];
  const lines = [];
  const glowPoints = [];
  const callouts = [];

  const centerY = 0.88 + explode * 0.12;
  const spread = 1 + explode * 0.62;
  const sunCenter = { x: 0, y: centerY, z: 0 };

  // Pedestal holográfico de ancoragem no plano y = 0
  pushRing(faces, lines, { x: 0, y: 0.015, z: 0 }, 0.24, 0.34, '#38bdf8', 24, 0, { alpha: 0.35, outline: '#7dd3fc' });
  lines.push({ a: { x: 0, y: 0.02, z: 0 }, b: { x: 0, y: centerY - 0.26, z: 0 }, color: '#38bdf8', width: 1, alpha: 0.45 });

  // Sol central
  pushSphereFaces(faces, sunCenter, 0.27, '#fb923c', 8, 12, { emissive: true, alpha: 1 });
  glowPoints.push({ pos: sunCenter, color: '#fbbf24', radius: 0.48, alpha: 0.38 });
  callouts.push({ pos: { x: 0, y: centerY + 0.33, z: 0 }, title: 'Sol', detail: 'Estrela tipo G • 5.778 K', color: '#fbbf24' });

  const planets = [
    { name: 'Mercúrio', r: 0.46, size: 0.048, speed: 1.5, phase: 0.4, color: '#94a3b8', detail: 'Órbita 88 dias' },
    { name: 'Vénus', r: 0.66, size: 0.068, speed: 1.08, phase: 2.0, color: '#eab308', detail: 'Atmosfera CO₂' },
    { name: 'Terra', r: 0.90, size: 0.082, speed: 0.82, phase: 3.4, color: '#3b82f6', detail: '1 satélite natural', moon: true },
    { name: 'Marte', r: 1.13, size: 0.066, speed: 0.62, phase: 5.1, color: '#ef4444', detail: 'Óxido de ferro' },
    { name: 'Júpiter', r: 1.44, size: 0.135, speed: 0.36, phase: 0.9, color: '#d97706', detail: 'Gigante gasoso' },
    { name: 'Saturno', r: 1.82, size: 0.112, speed: 0.24, phase: 2.8, color: '#f5deb3', detail: 'Anéis de gelo', rings: true }
  ];

  for (let idx = 0; idx < planets.length; idx += 1) {
    const p = planets[idx];
    const orbitR = p.r * spread;
    const planeLift = explode * (idx - 2.2) * 0.14;
    const orbitCenter = { x: 0, y: centerY + planeLift, z: 0 };
    pushOrbitLine(lines, orbitCenter, orbitR, p.color, 44, 0.34);

    const angle = p.phase + time * p.speed * 0.48;
    const pos = {
      x: Math.cos(angle) * orbitR,
      y: orbitCenter.y,
      z: Math.sin(angle) * orbitR
    };
    pushSphereFaces(faces, pos, p.size, p.color, 6, 9);

    if (p.moon) {
      const mAngle = time * 2.1;
      const mPos = {
        x: pos.x + Math.cos(mAngle) * (0.14 + explode * 0.05),
        y: pos.y + Math.sin(mAngle * 0.7) * 0.04,
        z: pos.z + Math.sin(mAngle) * (0.14 + explode * 0.05)
      };
      pushOrbitLine(lines, pos, 0.14 + explode * 0.05, '#cbd5e1', 18, 0.32);
      pushSphereFaces(faces, mPos, 0.025, '#e2e8f0', 4, 6);
    }

    if (p.rings) {
      pushRing(faces, lines, pos, p.size * 1.42, p.size * 2.35, '#fde68a', 26, 0.44, { alpha: 0.72, outline: '#fef3c7' });
    }

    if (p.name === 'Terra' || p.name === 'Saturno' || p.name === 'Júpiter') {
      callouts.push({
        pos: { x: pos.x, y: pos.y + p.size + 0.08, z: pos.z },
        title: p.name,
        detail: p.detail,
        color: p.color
      });
    }
  }

  return { faces, lines, glowPoints, callouts };
}

export function buildDnaHelix(time, explode = 0) {
  const faces = [];
  const lines = [];
  const glowPoints = [];
  const callouts = [];

  const steps = 16;
  const height = 1.62 + explode * 0.38;
  const baseRadius = 0.34 + explode * 0.24;
  const spin = time * 0.55;

  pushRing(faces, lines, { x: 0, y: 0.015, z: 0 }, 0.32, 0.45, '#22d3ee', 24, 0, { alpha: 0.32, outline: '#67e8f9' });

  const pairColors = [
    ['#38bdf8', '#fb7185', 'A–T'],
    ['#34d399', '#fbbf24', 'C–G']
  ];

  let prevA = null;
  let prevB = null;
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const y = 0.16 + t * height;
    const angle = t * Math.PI * 3.1 + spin;
    const a = { x: Math.cos(angle) * baseRadius, y, z: Math.sin(angle) * baseRadius };
    const b = { x: Math.cos(angle + Math.PI) * baseRadius, y, z: Math.sin(angle + Math.PI) * baseRadius };
    const mid = scale(add(a, b), 0.5);

    const [col1, col2, label] = pairColors[i % 2];
    const gap = explode * 0.09;
    const dirAB = { x: b.x - a.x, y: 0, z: b.z - a.z };
    const dLen = Math.hypot(dirAB.x, dirAB.z) || 1;
    const ux = dirAB.x / dLen;
    const uz = dirAB.z / dLen;
    const midA = { x: mid.x - ux * gap, y: mid.y, z: mid.z - uz * gap };
    const midB = { x: mid.x + ux * gap, y: mid.y, z: mid.z + uz * gap };

    pushCylinderFaces(faces, a, midA, 0.022, col1, 5);
    pushCylinderFaces(faces, midB, b, 0.022, col2, 5);
    pushSphereFaces(faces, a, 0.056, '#0ea5e9', 5, 7);
    pushSphereFaces(faces, b, 0.056, '#a78bfa', 5, 7);

    if (prevA && prevB) {
      pushCylinderFaces(faces, prevA, a, 0.028, '#38bdf8', 5);
      pushCylinderFaces(faces, prevB, b, 0.028, '#c084fc', 5);
    }

    if (i === 5) {
      callouts.push({ pos: mid, title: `Par ${label}`, detail: 'Ponte de hidrogénio', color: col1 });
    }
    if (i === 12) {
      callouts.push({ pos: a, title: 'Cadeia Açúcar-Fosfato', detail: 'Estrutura helicoidal dupla', color: '#38bdf8' });
    }

    prevA = a;
    prevB = b;
  }

  glowPoints.push({ pos: { x: 0, y: 0.95, z: 0 }, color: '#22d3ee', radius: 0.55, alpha: 0.16 });
  return { faces, lines, glowPoints, callouts };
}

export function buildPavilion(time, explode = 0) {
  const faces = [];
  const lines = [];
  const glowPoints = [];
  const callouts = [];

  const lift = explode * 0.48;
  // Base / Fundação
  pushBoxFaces(faces, { x: 0, y: 0.06, z: 0 }, 1.65, 0.12, 1.65, '#334155', { topColor: '#475569', stroke: '#64748b' });
  pushBoxFaces(faces, { x: 0, y: 0.15, z: 0 }, 1.32, 0.06, 1.32, '#475569', { topColor: '#64748b' });

  // Colunas perimetrais
  const colPositions = [
    [-0.52, -0.52],
    [0.52, -0.52],
    [0.52, 0.52],
    [-0.52, 0.52]
  ];
  for (const [cx, cz] of colPositions) {
    const outX = cx * (1 + explode * 0.32);
    const outZ = cz * (1 + explode * 0.32);
    pushBoxFaces(faces, { x: outX, y: 0.55 + lift * 0.35, z: outZ }, 0.12, 0.78, 0.12, '#cbd5e1', { topColor: '#f1f5f9', stroke: '#94a3b8' });
  }

  // Núcleo envidraçado interior
  pushBoxFaces(faces, { x: 0, y: 0.52 + lift * 0.18, z: 0 }, 0.62, 0.66, 0.62, '#38bdf8', {
    alpha: 0.52,
    topColor: '#7dd3fc',
    stroke: '#bae6fd'
  });

  // Laje superior flutuante
  const roofY = 0.98 + lift * 0.92;
  pushBoxFaces(faces, { x: 0, y: roofY, z: 0 }, 1.56, 0.09, 1.56, '#1e293b', { topColor: '#0ea5e9', stroke: '#38bdf8' });

  // Cúpula geodésica / claraboia superior
  const domeY = roofY + 0.08 + lift * 0.6;
  const r = 0.46;
  const segs = 8;
  const apex = { x: 0, y: domeY + 0.34, z: 0 };
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * Math.PI * 2 + time * 0.08;
    const a1 = ((i + 1) / segs) * Math.PI * 2 + time * 0.08;
    const p0 = { x: Math.cos(a0) * r, y: domeY, z: Math.sin(a0) * r };
    const p1 = { x: Math.cos(a1) * r, y: domeY, z: Math.sin(a1) * r };
    faces.push({
      verts: [p0, p1, apex],
      color: i % 2 === 0 ? '#38bdf8' : '#0284c7',
      alpha: 0.72,
      twoSided: true,
      stroke: '#e0f2fe'
    });
  }

  // Anel luminoso orbital do pavilhão
  pushRing(faces, lines, { x: 0, y: roofY + 0.05, z: 0 }, 0.88, 0.94, '#22d3ee', 28, Math.sin(time * 0.6) * 0.05, {
    alpha: 0.45,
    outline: '#a5f3fc'
  });

  glowPoints.push({ pos: { x: 0, y: 0.52 + lift * 0.18, z: 0 }, color: '#38bdf8', radius: 0.44, alpha: 0.28 });

  callouts.push({ pos: apex, title: 'Claraboia Geodésica', detail: 'Vidro solar fotocrómico', color: '#38bdf8' });
  callouts.push({ pos: { x: 0.58, y: 0.55 + lift * 0.35, z: 0.58 }, title: 'Pilar Modular', detail: 'Estrutura desmontável em aço', color: '#cbd5e1' });
  callouts.push({ pos: { x: -0.78, y: 0.14, z: 0.78 }, title: 'Base Ancorada', detail: 'Plano y = 0 • Escala 1:20', color: '#94a3b8' });

  return { faces, lines, glowPoints, callouts };
}

export function buildCrystalCore(time, explode = 0) {
  const faces = [];
  const lines = [];
  const glowPoints = [];
  const callouts = [];

  const center = { x: 0, y: 0.94 + Math.sin(time * 1.4) * 0.05, z: 0 };
  const spin = time * 0.52;
  const tilt = 0.22 + Math.sin(time * 0.7) * 0.08;

  // Base em anel duplo
  pushRing(faces, lines, { x: 0, y: 0.015, z: 0 }, 0.28, 0.38, '#a78bfa', 24, 0, { alpha: 0.36, outline: '#ddd6fe' });

  // Octaedro / Bipirâmide externa expandível
  const radius = 0.54;
  const topY = 0.68;
  const sides = 6;
  const sep = explode * 0.22;

  const makeRing = (y, rad, phase) => {
    const arr = [];
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2 + phase;
      arr.push(add(center, rotateX(rotateY({ x: Math.cos(a) * rad, y, z: Math.sin(a) * rad }, spin), tilt)));
    }
    return arr;
  };

  const upperRing = makeRing(0.14, radius, 0);
  const lowerRing = makeRing(-0.14, radius, Math.PI / sides);
  const topApex = add(center, rotateX(rotateY({ x: 0, y: topY + sep, z: 0 }, spin), tilt));
  const botApex = add(center, rotateX(rotateY({ x: 0, y: -topY - sep, z: 0 }, spin), tilt));

  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const shiftOut = scale(
      {
        x: Math.cos(((i + 0.5) / sides) * Math.PI * 2 + spin),
        y: 0,
        z: Math.sin(((i + 0.5) / sides) * Math.PI * 2 + spin)
      },
      sep
    );
    faces.push({
      verts: [add(upperRing[i], shiftOut), add(upperRing[j], shiftOut), add(topApex, shiftOut)],
      color: i % 2 === 0 ? '#a855f7' : '#38bdf8',
      alpha: 0.68,
      twoSided: true,
      stroke: '#e9d5ff'
    });
    faces.push({
      verts: [add(lowerRing[j], shiftOut), add(lowerRing[i], shiftOut), add(botApex, shiftOut)],
      color: i % 2 === 0 ? '#6366f1' : '#06b6d4',
      alpha: 0.68,
      twoSided: true,
      stroke: '#cffafe'
    });
    faces.push({
      verts: [add(upperRing[i], shiftOut), add(lowerRing[i], shiftOut), add(upperRing[j], shiftOut)],
      color: '#8b5cf6',
      alpha: 0.58,
      twoSided: true,
      stroke: '#ddd6fe'
    });
    faces.push({
      verts: [add(upperRing[j], shiftOut), add(lowerRing[i], shiftOut), add(lowerRing[j], shiftOut)],
      color: '#22d3ee',
      alpha: 0.58,
      twoSided: true,
      stroke: '#a5f3fc'
    });
  }

  // Núcleo interior pulsante
  pushSphereFaces(faces, center, 0.16 + Math.sin(time * 2.4) * 0.015, '#f0abfc', 6, 9, { emissive: true, alpha: 0.96 });
  glowPoints.push({ pos: center, color: '#c084fc', radius: 0.64, alpha: 0.32 });

  // Anéis giroscópicos orbitais
  pushRing(faces, lines, center, 0.72 + explode * 0.18, 0.76 + explode * 0.18, '#38bdf8', 32, time * 0.6, { alpha: 0.55, outline: '#bae6fd' });
  pushRing(faces, lines, center, 0.86 + explode * 0.25, 0.89 + explode * 0.25, '#e879f9', 32, -time * 0.45 + 1.1, { alpha: 0.48, outline: '#f5d0fe' });

  callouts.push({ pos: topApex, title: 'Vértice Prisma', detail: 'Refração multifacetada', color: '#e879f9' });
  callouts.push({ pos: center, title: 'Núcleo Energético', detail: 'Oscilação harmónica', color: '#f0abfc' });

  return { faces, lines, glowPoints, callouts };
}

export function buildModelGeometry(modelId, time, explode = 0) {
  switch (modelId) {
    case 'dna':
      return buildDnaHelix(time, explode);
    case 'pavilion':
      return buildPavilion(time, explode);
    case 'crystal':
      return buildCrystalCore(time, explode);
    case 'solar':
    default:
      return buildSolarSystem(time, explode);
  }
}

export const MODEL_CATALOG = [
  { id: 'solar', label: 'Sistema Solar', short: 'Solar', accent: '#fbbf24' },
  { id: 'dna', label: 'Hélice de DNA', short: 'DNA', accent: '#22d3ee' },
  { id: 'pavilion', label: 'Pavilhão Espacial', short: 'Pavilhão', accent: '#38bdf8' },
  { id: 'crystal', label: 'Astrolábio Armilar', short: 'Astrolábio', accent: '#c084fc' }
];
