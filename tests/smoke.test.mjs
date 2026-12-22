import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { createAppServer, validateAnchorInput, validateMeasurementInput } from '../server.mjs';
import {
  clipSegmentToNear,
  computeFaceNormal,
  createOrbitCamera,
  dot,
  projectPoint,
  screenRayToFloor,
  sub
} from '../public/js/math3d.js';
import { buildModelGeometry } from '../public/js/models.js';
import {
  createAnnulusMesh,
  createBoxMesh,
  createCylinderMesh,
  createHelixTubeMesh,
  createIcosahedronMesh,
  createProminenceArcMesh,
  createSphereMesh,
  createSubdividedFloor,
  createTorusMesh
} from '../public/js/gl-meshes.js';
import { mat3NormalFromMat4, mat4FromBasis, mat4Multiply, mat4Perspective, mat4TRS } from '../public/js/gl-math.js';
import { computeSolarSystemState, solveKepler, SOLAR_BODIES } from '../public/js/solar-system.js';
import {
  CONSTELLATIONS,
  SKY_QUIZ,
  TOUR_STOPS,
  computeConstellationStage,
  computeConstellationWorld,
  raDecToVec3,
  spectralToRgb
} from '../public/js/constellations.js';
import {
  HAND_CONNECTIONS,
  HandGestureController,
  analyzeHandsFrame,
  classifyHandGesture
} from '../public/js/hand-gestures.js';
import {
  EPHEMERIS_ELEMENTS,
  EPHEMERIS_PRESETS,
  SIZE_COMPARE_RADII,
  computeSizeCompareLayout,
  daysSinceJ2000,
  getMeanAnomaliesForDate
} from '../public/js/ephemeris.js';
import { SKY_MISSIONS, getMedalForScore } from '../public/js/missions.js';

// PNG 1x1 válido mínimo (8 bytes mágicos + IHDR + IDAT + IEND)
const TINY_PNG_BASE64 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('math3d: projeção e ray-plane são inversos consistentes no plano y=0', () => {
  const cam = createOrbitCamera({
    target: { x: 0, y: 0.7, z: 0 },
    distance: 4.5,
    yaw: 0.4,
    pitch: 0.35,
    width: 1280,
    height: 720
  });
  const worldPt = { x: 1.2, y: 0, z: -0.7 };
  const sp = projectPoint(worldPt, cam);
  assert.ok(sp, 'Ponto à frente da câmara deve projetar.');

  const hit = screenRayToFloor(sp.x, sp.y, cam, 0, 10);
  assert.ok(hit, 'Raio deve intersetar plano y=0.');
  assert.ok(Math.abs(hit.x - worldPt.x) < 0.02, `x esperado ${worldPt.x}, obtido ${hit.x}`);
  assert.ok(Math.abs(hit.z - worldPt.z) < 0.02, `z esperado ${worldPt.z}, obtido ${hit.z}`);
});

test('math3d: clipping descarta segmentos inteiramente atrás da câmara', () => {
  const cam = createOrbitCamera({ target: { x: 0, y: 0, z: 0 }, distance: 4, yaw: 0, pitch: 0.3 });
  const behindA = { x: cam.pos.x - cam.forward.x * 2, y: cam.pos.y, z: cam.pos.z - cam.forward.z * 2 };
  const behindB = { x: cam.pos.x - cam.forward.x * 4, y: cam.pos.y, z: cam.pos.z - cam.forward.z * 4 };
  assert.equal(clipSegmentToNear(behindA, behindB, cam), null);
});

test('models: todos os 4 modelos geram geometria válida com callouts e esferas com normais externas', () => {
  for (const id of ['solar', 'dna', 'pavilion', 'crystal']) {
    const geo = buildModelGeometry(id, 1.25, 0.5);
    assert.ok(geo.faces.length > 20, `${id} deve ter faces suficientes.`);
    assert.ok(geo.callouts.length >= 2, `${id} deve expor callouts 3D.`);
  }
  // Valida que as faces emissivas do Sol apontam para fora do seu centro.
  const solar = buildModelGeometry('solar', 0, 0);
  const sunCenter = { x: 0, y: 0.88, z: 0 };
  const emissiveFaces = solar.faces.filter((f) => f.emissive);
  assert.ok(emissiveFaces.length > 20);
  for (const face of emissiveFaces) {
    const normal = computeFaceNormal(face.verts);
    const outDir = sub(face.verts[0], sunCenter);
    assert.ok(dot(normal, outDir) > 0, 'Normal de esfera deve apontar para fora.');
  }
});

test('validação: sanitiza etiquetas contra HTML/controlo e rejeita modelos inválidos', () => {
  const cleaned = validateAnchorInput({
    model: 'dna',
    label: '<script>alert(1)</script> DNA',
    x: 999,
    scale: 10
  });
  assert.equal(cleaned.x, 8);
  assert.equal(cleaned.scale, 2.5);
  assert.ok(!cleaned.label.includes('<') && !cleaned.label.includes('>'));

  assert.throws(() => validateAnchorInput({ model: 'invalido' }));
  assert.throws(() => validateMeasurementInput({ a: { x: 0, z: 0 }, b: { x: 0.005, z: 0 } }));
});

test('gl-meshes & gl-math: malhas indexadas sem NaN, normais unitárias e matrizes válidas', () => {
  const meshes = [
    ['sphere', createSphereMesh(1, 20, 28)],
    ['torus', createTorusMesh(1, 0.05, 32, 12)],
    ['annulus', createAnnulusMesh(1.3, 2.3, 40)],
    ['cylinder', createCylinderMesh(0.8, 1.0, 1.2, 18)],
    ['box', createBoxMesh(1, 1, 1)],
    ['ico', createIcosahedronMesh(1)],
    ['helix', createHelixTubeMesh({ pathSegs: 40, radialSegs: 10 })],
    ['subFloor', createSubdividedFloor(12, 24)],
    ['prominence', createProminenceArcMesh(0.24, 0.015, 20, 8)]
  ];
  for (const [name, m] of meshes) {
    assert.ok(m.positions.length > 0 && m.indices.length > 0, `${name} vazia.`);
    const vertCount = m.positions.length / 3;
    for (const v of m.positions) assert.ok(Number.isFinite(v), `${name} tem NaN/Inf em positions.`);
    for (let i = 0; i < vertCount; i += 1) {
      const nl = Math.hypot(m.normals[i * 3], m.normals[i * 3 + 1], m.normals[i * 3 + 2]);
      assert.ok(Math.abs(nl - 1) < 0.02, `${name} normal ${i} não unitária (${nl}).`);
    }
    for (const idx of m.indices) assert.ok(idx < vertCount, `${name} índice fora de gama.`);
  }

  // Valida que a esfera WebGL2 tem normais externas (dot(n, p) > 0)
  const sp = createSphereMesh(1, 16, 24);
  for (let i = 0; i < sp.positions.length / 3; i += 1) {
    const d = sp.positions[i * 3] * sp.normals[i * 3] + sp.positions[i * 3 + 1] * sp.normals[i * 3 + 1] + sp.positions[i * 3 + 2] * sp.normals[i * 3 + 2];
    assert.ok(d > 0.98, 'Normal da esfera WebGL2 deve apontar para fora.');
  }

  // Valida composição de matrizes WebGL2
  const cam = createOrbitCamera({ target: { x: 0, y: 0.7, z: 0 }, distance: 4.5, yaw: 0.4, pitch: 0.3 });
  const vp = mat4Multiply(mat4Perspective((52 * Math.PI) / 180, 16 / 9, 0.1, 40), mat4FromBasis(cam));
  const nm = mat3NormalFromMat4(mat4TRS(1, 2, 3, 0.2, 0.5, 0.1, 1.5));
  for (const x of vp) assert.ok(Number.isFinite(x));
  for (const x of nm) assert.ok(Number.isFinite(x));
});

test('solar-system: Kepler converge, todos os 10 corpos + 12 luas + cometas com cauda anti-solar', () => {
  // Verifica convergência da equação de Kepler M = E - e*sin(E)
  for (const e of [0, 0.09, 0.25, 0.72]) {
    for (const M of [-2.4, -0.8, 0.3, 1.5, 2.9]) {
      const E = solveKepler(M, e);
      const residual = Math.abs(E - e * Math.sin(E) - M);
      assert.ok(residual < 1e-4, `Kepler não convergiu (e=${e}, M=${M}, res=${residual})`);
    }
  }

  const snap = computeSolarSystemState(2.5, 0, 1.05);
  assert.equal(snap.bodies.length, 10, 'Deve conter Sol + 8 planetas + Plutão.');
  const totalMoons = snap.bodies.reduce((acc, b) => acc + (b.moons?.length || 0), 0);
  assert.equal(totalMoons, 12, 'Deve conter 12 luas orbitais.');
  assert.equal(snap.comets.length, 2, 'Deve conter Halley e Hale-Bopp.');
  assert.equal(snap.wells.length, 6, 'Deve expor 6 poços gravitacionais.');

  // Valida que a cauda iónica de cada cometa aponta diretamente no sentido oposto ao Sol (dot ~ +1)
  for (const c of snap.comets) {
    const rx = c.pos.x;
    const ry = c.pos.y - snap.centerY;
    const rz = c.pos.z;
    const rl = Math.hypot(rx, ry, rz);
    const dotAntiSun = (rx / rl) * c.ionDir.x + (ry / rl) * c.ionDir.y + (rz / rl) * c.ionDir.z;
    assert.ok(dotAntiSun > 0.999, `${c.id} cauda iónica deve apontar para fora do Sol.`);
  }
  assert.equal(SOLAR_BODIES.find((b) => b.id === 'uranus').axialTiltDeg, 97.8);
});

test('constellations: RA/Dec J2000, cores espectrais, profundidade 3D real, quiz e tour válidos', () => {
  assert.equal(CONSTELLATIONS.length, 10, 'Deve conter 10 constelações.');
  const ids = new Set(CONSTELLATIONS.map((c) => c.id));

  for (const spec of ['O', 'B', 'A', 'F', 'G', 'K', 'M']) {
    const rgb = spectralToRgb(spec);
    assert.equal(rgb.length, 3);
    assert.ok(rgb.every((v) => v >= 0 && v <= 1));
  }

  for (const c of CONSTELLATIONS) {
    const flat = computeConstellationWorld(c, { radius: 10, depthFactor: 0 });
    const deep = computeConstellationWorld(c, { radius: 10, depthFactor: 1 });
    assert.equal(flat.stars.length, c.stars.length);
    assert.equal(flat.edges.length, c.edges.length, `${c.id} tem arestas inválidas.`);

    // Na vista da Terra (0%), todas as estrelas ficam na mesma esfera R=10
    for (const st of flat.stars) {
      const dist = Math.hypot(st.pos.x, st.pos.y - 1.05, st.pos.z);
      assert.ok(Math.abs(dist - 10) < 0.01, `${c.id}:${st.id} não está na esfera celeste.`);
    }

    // Em Profundidade 3D (100%), estrelas em distâncias distintas separam-se radialmente
    const radii = deep.stars.map((st) => Math.hypot(st.pos.x, st.pos.y - 1.05, st.pos.z));
    assert.ok(Math.max(...radii) - Math.min(...radii) > 4.0, `${c.id} deve revelar profundidade em anos-luz.`);

    // Palco face-on: zero esmagamento polar em todas as 10 constelações!
    const stageFlat = computeConstellationStage(c, { scale: 1.15, depthFactor: 0 });
    const stageDeep = computeConstellationStage(c, { scale: 1.15, depthFactor: 1 });
    const xs = stageFlat.stars.map((s) => s.nx);
    const ys = stageFlat.stars.map((s) => s.ny);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    assert.ok(spanX >= 0.9 && spanY >= 0.7, `${c.id} está esmagada no palco (${spanX.toFixed(2)}×${spanY.toFixed(2)}).`);
    const zs = stageDeep.stars.map((s) => s.pos.z);
    assert.ok(Math.max(...zs) - Math.min(...zs) >= 2.4, `${c.id} sem separação Z suficiente no palco 3D.`);
    assert.ok(stageFlat.artLoops.length >= 1, `${c.id} sem silhueta ilustrativa.`);
  }

  // Confirma Ursa Menor inconfundível (Polaris topo-direita, taça à esquerda)
  const umi = computeConstellationStage(CONSTELLATIONS.find((c) => c.id === 'ursa_minor'), { scale: 1, depthFactor: 0 });
  assert.ok(umi.starMap.polaris.nx > 0.8 && umi.starMap.polaris.ny > 0.5);
  assert.ok(umi.starMap.kochab.nx < -0.7 && umi.starMap.pherkad.nx < -0.7);

  // Verifica que raDecToVec3 devolve vetor unitário
  const u = raDecToVec3(5.6, -1.2, 1);
  assert.ok(Math.abs(Math.hypot(u.x, u.y, u.z) - 1) < 1e-6);

  // Quiz e Tour referenciam IDs existentes
  for (const q of SKY_QUIZ) {
    assert.ok(ids.has(q.constellationId), `Quiz aponta para constelação inexistente: ${q.constellationId}`);
    assert.ok(q.answer >= 0 && q.answer < q.options.length);
  }
  const planetIds = new Set(SOLAR_BODIES.map((b) => b.id));
  assert.ok(TOUR_STOPS.length >= 9, 'Tour deve ter pelo menos 9 paragens.');
  for (const stop of TOUR_STOPS) {
    assert.ok(stop.duration > 3 && stop.badge && stop.caption, `Paragem inválida: ${stop.id}`);
    if (stop.kind === 'constellation') assert.ok(ids.has(stop.id));
    else assert.ok(planetIds.has(stop.id), `Planeta inexistente no tour: ${stop.id}`);
  }
});

test('hand-gestures: classifica pinça, apontar, punho, 2 mãos zoom e cooldown', () => {
  const makeHand = ({ pinch = false, fist = false, point = false, peace = false, offsetX = 0 } = {}) => {
    const lm = Array.from({ length: 21 }, () => ({ x: 0.5 + offsetX, y: 0.6, z: 0 }));
    lm[0] = { x: 0.5 + offsetX, y: 0.80, z: 0 }; // wrist
    lm[5] = { x: 0.45 + offsetX, y: 0.58, z: 0 }; // index MCP
    lm[9] = { x: 0.50 + offsetX, y: 0.56, z: 0 }; // middle MCP (palmSize ~0.24)
    lm[17] = { x: 0.56 + offsetX, y: 0.60, z: 0 }; // pinky MCP

    // PIPs
    lm[6] = { x: 0.45 + offsetX, y: 0.50, z: 0 };
    lm[10] = { x: 0.50 + offsetX, y: 0.48, z: 0 };
    lm[14] = { x: 0.54 + offsetX, y: 0.50, z: 0 };
    lm[18] = { x: 0.58 + offsetX, y: 0.54, z: 0 };

    if (fist) {
      lm[4] = { x: 0.46 + offsetX, y: 0.62, z: 0 };
      lm[8] = { x: 0.46 + offsetX, y: 0.70, z: 0 };
      lm[12] = { x: 0.50 + offsetX, y: 0.70, z: 0 };
      lm[16] = { x: 0.54 + offsetX, y: 0.70, z: 0 };
      lm[20] = { x: 0.57 + offsetX, y: 0.72, z: 0 };
    } else if (pinch) {
      lm[4] = { x: 0.44 + offsetX, y: 0.42, z: 0 };
      lm[8] = { x: 0.45 + offsetX, y: 0.43, z: 0 };
      lm[12] = { x: 0.50 + offsetX, y: 0.30, z: 0 };
      lm[16] = { x: 0.54 + offsetX, y: 0.34, z: 0 };
      lm[20] = { x: 0.59 + offsetX, y: 0.40, z: 0 };
    } else if (peace) {
      lm[4] = { x: 0.46 + offsetX, y: 0.62, z: 0 };
      lm[8] = { x: 0.43 + offsetX, y: 0.28, z: 0 };
      lm[12] = { x: 0.51 + offsetX, y: 0.27, z: 0 };
      lm[16] = { x: 0.54 + offsetX, y: 0.69, z: 0 };
      lm[20] = { x: 0.57 + offsetX, y: 0.71, z: 0 };
    } else if (point) {
      lm[4] = { x: 0.45 + offsetX, y: 0.62, z: 0 };
      lm[8] = { x: 0.44 + offsetX, y: 0.28, z: 0 };
      lm[12] = { x: 0.50 + offsetX, y: 0.68, z: 0 };
      lm[16] = { x: 0.54 + offsetX, y: 0.69, z: 0 };
      lm[20] = { x: 0.57 + offsetX, y: 0.71, z: 0 };
    } else {
      lm[4] = { x: 0.32 + offsetX, y: 0.56, z: 0 };
      lm[8] = { x: 0.44 + offsetX, y: 0.30, z: 0 };
      lm[12] = { x: 0.50 + offsetX, y: 0.28, z: 0 };
      lm[16] = { x: 0.55 + offsetX, y: 0.32, z: 0 };
      lm[20] = { x: 0.61 + offsetX, y: 0.38, z: 0 };
    }
    return lm;
  };

  assert.equal(HAND_CONNECTIONS.length, 21);
  assert.equal(classifyHandGesture(makeHand({ pinch: true })).gesture, 'pinch');
  assert.equal(classifyHandGesture(makeHand({ peace: true })).gesture, 'peace');
  assert.equal(classifyHandGesture(makeHand({ point: true })).gesture, 'point');
  assert.equal(classifyHandGesture(makeHand({ fist: true })).gesture, 'fist');
  assert.equal(classifyHandGesture(makeHand()).gesture, 'open');

  // Swipe rápido com palma aberta (espelhado: offsetX negativo -> +x no ecrã)
  const sw = new HandGestureController();
  sw.update(analyzeHandsFrame([makeHand({ offsetX: 0.12 })]), 100);
  const swOut = sw.update(analyzeHandsFrame([makeHand({ offsetX: -0.06 })]), 180);
  assert.equal(swOut.swipeDir, 1, 'Swipe para a direita deve emitir +1.');

  // Sinal de paz exige 3 frames seguidos para evitar falsos disparos
  const pz = new HandGestureController();
  assert.equal(pz.update(analyzeHandsFrame([makeHand({ peace: true })]), 100).cycleMode, false);
  assert.equal(pz.update(analyzeHandsFrame([makeHand({ peace: true })]), 140).cycleMode, false);
  assert.equal(pz.update(analyzeHandsFrame([makeHand({ peace: true })]), 180).cycleMode, true);

  // Cooldown do punho evita alternâncias repetidas no mesmo segundo
  const ctrl = new HandGestureController();
  const r1 = ctrl.update(analyzeHandsFrame([makeHand({ fist: true })]), 1000);
  const r2 = ctrl.update(analyzeHandsFrame([makeHand({ fist: true })]), 1400);
  const r3 = ctrl.update(analyzeHandsFrame([makeHand({ fist: true })]), 2600);
  assert.equal(r1.togglePause, true);
  assert.equal(r2.togglePause, false);
  assert.equal(r3.togglePause, true);

  // Duas mãos afastando produzem zoom negativo (aproximação)
  const ctrl2 = new HandGestureController();
  ctrl2.update(analyzeHandsFrame([makeHand({ offsetX: -0.15 }), makeHand({ offsetX: 0.15 })]), 100);
  const z = ctrl2.update(analyzeHandsFrame([makeHand({ offsetX: -0.25 }), makeHand({ offsetX: 0.25 })]), 200);
  assert.equal(z.mode, 'two-hand-zoom');
  assert.ok(z.deltaZoom < -1.0, `Esperado zoom negativo ao afastar mãos, obtido ${z.deltaZoom}`);

  // Rato no ar: cursor contínuo + pinchDown (clique) -> pinching -> pinchUp
  const mouse = new HandGestureController();
  const hover = mouse.update(analyzeHandsFrame([makeHand()]), 300);
  assert.ok(hover.cursorNorm, 'Mão aberta deve mover o cursor virtual.');
  assert.equal(hover.pinchDown, false);
  const pDown = mouse.update(analyzeHandsFrame([makeHand({ pinch: true })]), 330);
  assert.equal(pDown.pinchDown, true);
  assert.equal(pDown.pinching, true);
  const pHold = mouse.update(analyzeHandsFrame([makeHand({ pinch: true })]), 360);
  assert.equal(pHold.pinchDown, false);
  assert.equal(pHold.pinching, true);
  const pUp = mouse.update(analyzeHandsFrame([makeHand()]), 390);
  assert.equal(pUp.pinchUp, true);
  assert.equal(pUp.pinching, false);
});

test('ephemeris & missions: datas J2000 reais, proporções planetárias e missões válidas', () => {
  assert.ok(Math.abs(daysSinceJ2000('2000-01-01')) < 1e-3);
  const a2000 = getMeanAnomaliesForDate('2000-01-01');
  const a2026 = getMeanAnomaliesForDate('2026-08-12');
  const a2040 = getMeanAnomaliesForDate('2040-09-08');
  for (const id of Object.keys(EPHEMERIS_ELEMENTS)) {
    assert.ok(Number.isFinite(a2000[id]) && a2000[id] >= 0 && a2000[id] < Math.PI * 2);
    assert.ok(Number.isFinite(a2026[id]) && Number.isFinite(a2040[id]));
    assert.ok(SIZE_COMPARE_RADII[id] > 0);
  }
  assert.ok(SIZE_COMPARE_RADII.jupiter > SIZE_COMPARE_RADII.earth * 5);
  assert.ok(EPHEMERIS_PRESETS.length >= 4);

  // Override de datas no solver Kepleriano altera posição dos planetas
  const s1 = computeSolarSystemState(0, 0, 1.05, a2000);
  const s2 = computeSolarSystemState(0, 0, 1.05, a2026);
  const dx = Math.abs(s1.lookup.earth.pos.x - s2.lookup.earth.pos.x);
  const dz = Math.abs(s1.lookup.earth.pos.z - s2.lookup.earth.pos.z);
  assert.ok(Math.hypot(dx, dz) > 0.1, 'Datas distintas devem mover a Terra.');

  // Layout do Comparador de Tamanhos: ZERO colisões entre anéis de Saturno e planetas vizinhos,
  // e 100% enquadrado entre os painéis laterais num viewport 1280×720.
  const layout = computeSizeCompareLayout();
  assert.equal(layout.items.length, 9);
  for (let i = 1; i < layout.items.length; i += 1) {
    const gap = layout.items[i].left - layout.items[i - 1].right;
    assert.ok(gap > 0.05, `Colisão no comparador entre ${layout.items[i - 1].id} e ${layout.items[i].id}: gap=${gap.toFixed(3)}`);
  }
  const cmpCam = createOrbitCamera({
    target: { x: layout.midX, y: layout.yMid, z: 0 },
    distance: layout.camDistance,
    yaw: 0,
    pitch: layout.camPitch,
    fovDeg: 52,
    width: 1280,
    height: 720
  });
  for (const item of layout.items) {
    const pl = projectPoint({ x: item.left, y: layout.yMid, z: 0 }, cmpCam);
    const pr = projectPoint({ x: item.right, y: layout.yMid, z: 0 }, cmpCam);
    assert.ok(pl && pr && pl.x >= 272 && pr.x <= 996, `${item.id} sai do corredor central 1280×720: [${pl?.x.toFixed(1)}, ${pr?.x.toFixed(1)}]`);
  }

  // Todos os presets produzem posições planetárias distintas dos outros presets com data fixa
  const isoEarth = EPHEMERIS_PRESETS.filter((p) => p.iso).map((p) => computeSolarSystemState(0, 0, 1.05, getMeanAnomaliesForDate(p.iso)).lookup.earth.pos);
  for (let i = 1; i < isoEarth.length; i += 1) {
    assert.ok(Math.hypot(isoEarth[i].x - isoEarth[0].x, isoEarth[i].z - isoEarth[0].z) > 0.2);
  }

  // Missões referenciam alvos reais
  const planetIds = new Set(SOLAR_BODIES.map((b) => b.id));
  const constMap = new Map(CONSTELLATIONS.map((c) => [c.id, new Set(c.stars.map((s) => s.id))]));
  assert.ok(SKY_MISSIONS.length >= 6);
  for (const m of SKY_MISSIONS) {
    if (m.kind === 'planet') assert.ok(planetIds.has(m.targetId), `Planeta inválido na missão: ${m.targetId}`);
    else assert.ok(constMap.get(m.constellationId)?.has(m.targetId), `Estrela inválida na missão: ${m.constellationId}:${m.targetId}`);
  }
  assert.equal(getMedalForScore(8, 8).title, 'Mestre do Cosmos');
  assert.equal(getMedalForScore(5, 8).title, 'Navegador dos Mares');
  assert.equal(getMedalForScore(2, 8).title, 'Explorador Estelar');
});

test('API REST: CRUD de âncoras, medições, snapshots e bloqueio de path traversal', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aurora-ar-test-'));
  const server = createAppServer({ dataDir: tmpDir });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // Health
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    assert.equal(health.status, 'ok');
    assert.equal(health.anchors, 1);

    // Criar âncora
    const createRes = await fetch(`${baseUrl}/api/anchors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'pavilion', label: 'Pavilhão <b>Teste</b>', x: 1.5, z: -0.8, scale: 1.2, mode: 'exploded' })
    });
    assert.equal(createRes.status, 201);
    const { anchor } = await createRes.json();
    assert.equal(anchor.model, 'pavilion');
    assert.ok(!anchor.label.includes('<b>'));

    // Atualizar âncora
    const putRes = await fetch(`${baseUrl}/api/anchors/${anchor.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scale: 1.45, mode: 'hologram' })
    });
    assert.equal(putRes.status, 200);
    const putJson = await putRes.json();
    assert.equal(putJson.anchor.scale, 1.45);
    assert.equal(putJson.anchor.mode, 'hologram');

    // Medição
    const msrRes = await fetch(`${baseUrl}/api/measurements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ a: { x: 0, z: 0 }, b: { x: 3, z: 4 } })
    });
    assert.equal(msrRes.status, 201);
    const { measurement } = await msrRes.json();
    assert.equal(measurement.distanceMeters, 5);

    // Snapshot inválido (não é PNG)
    const badSnap = await fetch(`${baseUrl}/api/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: 'data:image/png;base64,aGVsbG8=', label: 'falso' })
    });
    assert.equal(badSnap.status, 400);

    // Snapshot PNG válido
    const okSnap = await fetch(`${baseUrl}/api/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: TINY_PNG_BASE64, label: 'Teste PNG', mode: 'studio' })
    });
    assert.equal(okSnap.status, 201);
    const { snapshot } = await okSnap.json();
    const imgRes = await fetch(`${baseUrl}${snapshot.url}`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/png');

    // Apagar âncora e snapshot
    assert.equal((await fetch(`${baseUrl}/api/anchors/${anchor.id}`, { method: 'DELETE' })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/snapshots/${snapshot.id}`, { method: 'DELETE' })).status, 200);

    // Escrita concorrente sem perda de âncoras (mutex)
    const burst = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        fetch(`${baseUrl}/api/anchors`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'crystal', label: `Burst ${i}`, x: i * 0.4, z: 0 })
        })
      )
    );
    assert.ok(burst.every((r) => r.status === 201));
    const afterBurst = await fetch(`${baseUrl}/api/anchors`).then((r) => r.json());
    assert.equal(afterBurst.anchors.length, 7);

    // Path traversal bloqueado
    const travRes = await fetch(`${baseUrl}/%2e%2e/server.mjs`);
    assert.ok(travRes.status === 403 || travRes.status === 404, `Esperado 403/404, obtido ${travRes.status}`);

    // Cabeçalhos de segurança + anti-cache em dev + imutável em /vendor + relatório servido
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    assert.ok(htmlRes.headers.get('content-security-policy'));
    assert.equal(htmlRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(htmlRes.headers.get('cache-control'), 'no-store, no-cache, must-revalidate');

    const jsRes = await fetch(`${baseUrl}/js/app.js`, { method: 'HEAD' });
    assert.equal(jsRes.status, 200);
    assert.equal(jsRes.headers.get('cache-control'), 'no-store, no-cache, must-revalidate');

    const cssRes = await fetch(`${baseUrl}/styles.css`, { method: 'HEAD' });
    assert.equal(cssRes.status, 200);
    assert.equal(cssRes.headers.get('cache-control'), 'no-store, no-cache, must-revalidate');

    const vendorRes = await fetch(`${baseUrl}/vendor/mediapipe/hand_landmarker.task`, { method: 'HEAD' });
    assert.equal(vendorRes.status, 200);
    assert.equal(vendorRes.headers.get('cache-control'), 'public, max-age=604800, immutable');

    const docRes = await fetch(`${baseUrl}/docs/RELATORIO_AR.md`);
    assert.equal(docRes.status, 200);

    // Definições de ambiente (mood) persistidas
    const badMood = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mood: 'invalido' })
    });
    assert.equal(badMood.status, 400);

    const okMood = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mood: 'aurora' })
    });
    assert.equal(okMood.status, 200);
    const stateCheck = await fetch(`${baseUrl}/api/state`).then((r) => r.json());
    assert.equal(stateCheck.settings.mood, 'aurora');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
