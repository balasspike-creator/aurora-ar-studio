// Efemérides J2000 simplificadas (longitudes médias reais, períodos e diâmetros relativos à Terra).
// Puro JS/ESM (sem DOM nem WebGL) — 100% testável em Node.js.

const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const DAY_MS = 86400000;

// Fonte: elementos médios J2000 (NASA JPL aproximados para visualização didática)
export const EPHEMERIS_ELEMENTS = {
  mercury: { L0: 252.25, n: 4.09233445, w: 77.46,  relEarth: 0.383, radiusKm: 2440 },
  venus:   { L0: 181.98, n: 1.60213034, w: 131.53, relEarth: 0.949, radiusKm: 6052 },
  earth:   { L0: 100.46, n: 0.98560911, w: 102.95, relEarth: 1.000, radiusKm: 6371 },
  mars:    { L0: 355.45, n: 0.52402068, w: 336.04, relEarth: 0.532, radiusKm: 3390 },
  jupiter: { L0: 34.40,  n: 0.08309121, w: 14.75,  relEarth: 11.21, radiusKm: 69911 },
  saturn:  { L0: 49.94,  n: 0.03345965, w: 92.43,  relEarth: 9.45,  radiusKm: 58232 },
  uranus:  { L0: 313.23, n: 0.01172834, w: 170.96, relEarth: 4.01,  radiusKm: 25362 },
  neptune: { L0: 304.88, n: 0.00598103, w: 44.97,  relEarth: 3.88,  radiusKm: 24622 },
  pluto:   { L0: 238.93, n: 0.00396400, w: 224.07, relEarth: 0.186, radiusKm: 1188 }
};

export const EPHEMERIS_PRESETS = [
  { id: 'today', label: 'Hoje', iso: null, note: 'Posição aproximada atual' },
  { id: 'eclipse2026', label: 'Ago 2026', iso: '2026-08-12', note: 'Eclipse Solar Total (Ibéria/Islândia)' },
  { id: 'align2040', label: 'Set 2040', iso: '2040-09-08', note: 'Grande Alinhamento Planetário' },
  { id: 'y2k', label: 'Jan 2000', iso: '2000-01-01', note: 'Época astronómica J2000' }
];

export function daysSinceJ2000(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(`${String(dateInput)}T12:00:00Z`);
  const ms = Number.isFinite(d.getTime()) ? d.getTime() : Date.now();
  return (ms - J2000_MS) / DAY_MS;
}

export function getMeanAnomaliesForDate(dateInput) {
  const days = daysSinceJ2000(dateInput);
  const angles = {};
  for (const [id, el] of Object.entries(EPHEMERIS_ELEMENTS)) {
    const meanLongDeg = el.L0 + el.n * days;
    const meanAnomDeg = ((meanLongDeg - el.w) % 360 + 360) % 360;
    angles[id] = (meanAnomDeg * Math.PI) / 180;
  }
  return angles;
}

// Ordem de alinhamento do Comparador de Tamanhos (escala visual fiel entre planetas)
export const SIZE_COMPARE_RADII = {
  mercury: 0.040,
  venus:   0.092,
  earth:   0.097,
  mars:    0.054,
  jupiter: 0.540,
  saturn:  0.455,
  uranus:  0.205,
  neptune: 0.198,
  pluto:   0.028
};

export const SIZE_COMPARE_ORDER = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

// Layout matematicamente sem colisões (incluindo anéis completos de Saturno 2.46× e Úrano)
// e enquadrado no corredor central de 1280×720 entre os painéis laterais ([272, 996] px).
export function computeSizeCompareLayout() {
  const k = 0.70;
  const gap = 0.095;
  const sun = { radius: 2.55, x: -4.60, z: -0.15, limbX: -2.05 };
  const items = [];
  let curEdge = -1.84;
  for (const id of SIZE_COMPARE_ORDER) {
    const r = SIZE_COMPARE_RADII[id] * k;
    const halfWidth = id === 'saturn' ? r * 2.46 : (id === 'uranus' ? r * 1.12 : r);
    const x = curEdge + halfWidth;
    items.push({ id, x, r, halfWidth, left: x - halfWidth, right: x + halfWidth });
    curEdge = x + halfWidth + gap;
  }
  const minEdge = sun.limbX;
  const maxEdge = items[items.length - 1].right;
  const midX = (minEdge + maxEdge) * 0.5;
  return { sun, items, midX, minEdge, maxEdge, camDistance: 4.95, camPitch: 0.06, yMid: 1.18 };
}
