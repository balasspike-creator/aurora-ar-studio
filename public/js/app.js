// Orquestração principal do AURORA AR Studio v2.0 (WebGL2 PBR + Bloom + HUD Canvas 2D).

import { ArApiClient } from './api.js';
import { spatialAudio } from './audio.js';
import { RoomLightingProbe } from './lighting-probe.js';
import { clamp, createOrbitCamera, projectPoint, screenRayToFloor } from './math3d.js';
import { MODEL_CATALOG } from './models.js';
import { ArRenderer } from './renderer.js';
import { COMETS, SOLAR_BODIES, SOLAR_FOCUS_LIST, computeSolarSystemState } from './solar-system.js';
import { CONSTELLATIONS, SKY_QUIZ, TOUR_STOPS } from './constellations.js';
import { EPHEMERIS_PRESETS, computeSizeCompareLayout, getMeanAnomaliesForDate } from './ephemeris.js';
import { SKY_MISSIONS, getMedalForScore } from './missions.js';
import { generateConstellationPosterDataUrl, generateSolarPosterDataUrl } from './poster-generator.js';
import { HandTracker } from './hand-tracker.js';
import { WebglArEngine } from './webgl-engine.js';

const el = {
  video: document.getElementById('camera-video'),
  glCanvas: document.getElementById('gl-canvas'),
  canvas: document.getElementById('ar-canvas'),
  syncDot: document.getElementById('sync-dot'),
  modeStatus: document.getElementById('mode-status'),
  probeSwatch: document.getElementById('probe-swatch'),
  btnTour: document.getElementById('btn-tour'),
  tourHud: document.getElementById('tour-hud'),
  tourStep: document.getElementById('tour-step'),
  tourBadge: document.getElementById('tour-badge'),
  tourTitle: document.getElementById('tour-title'),
  tourCaption: document.getElementById('tour-caption'),
  tourProgressFill: document.getElementById('tour-progress-fill'),
  tourDots: document.getElementById('tour-dots'),
  btnTourPrev: document.getElementById('btn-tour-prev'),
  btnTourPause: document.getElementById('btn-tour-pause'),
  btnTourNext: document.getElementById('btn-tour-next'),
  btnTourClose: document.getElementById('btn-tour-close'),
  btnQuiz: document.getElementById('btn-quiz'),
  btnMission: document.getElementById('btn-mission'),
  btnMeteors: document.getElementById('btn-meteors'),
  missionHud: document.getElementById('mission-hud'),
  missionStep: document.getElementById('mission-step'),
  missionScore: document.getElementById('mission-score'),
  missionPrompt: document.getElementById('mission-prompt'),
  missionFeedback: document.getElementById('mission-feedback'),
  missionStreak: document.getElementById('mission-streak'),
  btnMissionHint: document.getElementById('btn-mission-hint'),
  btnMissionSkip: document.getElementById('btn-mission-skip'),
  btnMissionClose: document.getElementById('btn-mission-close'),
  btnCompareSizes: document.getElementById('btn-compare-sizes'),
  btnSolarPoster: document.getElementById('btn-solar-poster'),
  btnEphemResume: document.getElementById('btn-ephem-resume'),
  ephemStatus: document.getElementById('ephem-status'),
  inputEphemDate: document.getElementById('input-ephem-date'),
  ephemPresets: document.getElementById('ephem-presets'),
  btnCinema: document.getElementById('btn-cinema'),
  btnHands: document.getElementById('btn-hands'),
  handsHud: document.getElementById('hands-hud'),
  handsPipVideo: document.getElementById('hands-pip-video'),
  handsStatus: document.getElementById('hands-status'),
  handCursor: document.getElementById('hand-cursor'),
  handDwellRing: document.getElementById('hand-dwell-ring'),
  handCursorLabel: document.getElementById('hand-cursor-label'),
  btnCamera: document.getElementById('btn-camera'),
  btnGyro: document.getElementById('btn-gyro'),
  btnMarker: document.getElementById('btn-marker'),
  btnGallery: document.getElementById('btn-gallery'),
  galleryCount: document.getElementById('gallery-count'),
  inspector: document.getElementById('inspector'),
  btnToggleInspector: document.getElementById('btn-toggle-inspector'),
  inspTitle: document.getElementById('insp-title'),
  inspLabel: document.getElementById('insp-label'),
  slScale: document.getElementById('sl-scale'),
  valScale: document.getElementById('val-scale'),
  slRot: document.getElementById('sl-rot'),
  valRot: document.getElementById('val-rot'),
  slExplode: document.getElementById('sl-explode'),
  valExplode: document.getElementById('val-explode'),
  btnCallouts: document.getElementById('btn-callouts'),
  btnGrid: document.getElementById('btn-grid'),
  btnPause: document.getElementById('btn-pause'),
  btnAudio: document.getElementById('btn-audio'),
  btnAmbience: document.getElementById('btn-ambience'),
  btnResetCam: document.getElementById('btn-reset-cam'),
  btnDeleteAnchor: document.getElementById('btn-delete-anchor'),
  solarPanel: document.getElementById('solar-panel'),
  obsKicker: document.getElementById('obs-kicker'),
  solarFocusTitle: document.getElementById('solar-focus-title'),
  btnSolarWide: document.getElementById('btn-solar-wide'),
  tabPlanets: document.getElementById('tab-planets'),
  tabConstellations: document.getElementById('tab-constellations'),
  obsPlanetsView: document.getElementById('obs-planets-view'),
  obsConstView: document.getElementById('obs-const-view'),
  solarChips: document.getElementById('solar-chips'),
  solarTelemetry: document.getElementById('solar-telemetry'),
  constChips: document.getElementById('const-chips'),
  slDepth3d: document.getElementById('sl-depth3d'),
  valDepth3d: document.getElementById('val-depth3d'),
  btnConstShow: document.getElementById('btn-const-show'),
  btnConstArt: document.getElementById('btn-const-art'),
  btnConstLines: document.getElementById('btn-const-lines'),
  constStory: document.getElementById('const-story'),
  modalQuiz: document.getElementById('modal-quiz'),
  quizBody: document.getElementById('quiz-body'),
  solarControls: document.getElementById('solar-controls'),
  slSpeed: document.getElementById('sl-speed'),
  valSpeed: document.getElementById('val-speed'),
  btnOptOrbits: document.getElementById('btn-opt-orbits'),
  btnOptBelts: document.getElementById('btn-opt-belts'),
  btnOptMoons: document.getElementById('btn-opt-moons'),
  btnOptComets: document.getElementById('btn-opt-comets'),
  btnOptGravity: document.getElementById('btn-opt-gravity'),
  btnOptHelio: document.getElementById('btn-opt-helio'),
  telFps: document.getElementById('tel-fps'),
  telAnchors: document.getElementById('tel-anchors'),
  telMode: document.getElementById('tel-mode'),
  btnClearRuler: document.getElementById('btn-clear-ruler'),
  btnCapture: document.getElementById('btn-capture'),
  toast: document.getElementById('toast'),
  modalMarker: document.getElementById('modal-marker'),
  btnDownloadMarker: document.getElementById('btn-download-marker'),
  fiducialSvg: document.getElementById('fiducial-svg'),
  modalGallery: document.getElementById('modal-gallery'),
  galleryGrid: document.getElementById('gallery-grid')
};

const api = new ArApiClient();
const glEngine = new WebglArEngine(el.glCanvas);
const renderer = new ArRenderer(el.canvas);
const lightProbe = new RoomLightingProbe();
const handTracker = new HandTracker();

const state = {
  anchors: [],
  measurements: [],
  snapshots: [],
  selectedId: null,
  activeModel: 'solar',
  tool: 'orbit',
  renderMode: 'solid',
  showCallouts: true,
  showGrid: true,
  inspectorCollapsed: false,
  paused: false,
  pausedTime: 0,
  cinema: false,
  ambience: false,
  mood: 'cosmos',
  cameraActive: false,
  handsActive: false,
  handsStream: null,
  handResult: null,
  gyroActive: false,
  trackingStatus: 'locked',
  reticle: null,
  rulerPending: null,
  cameraStream: null,
  online: false,
  focusBodyId: null,
  focusConstellationId: null,
  obsTab: 'planets',
  tourActive: false,
  tourPaused: false,
  tourIndex: 0,
  tourElapsed: 0,
  compareSizes: false,
  ephemerisDate: null,
  ephemerisAngles: null,
  missionActive: false,
  missionIdx: 0,
  missionScore: 0,
  missionStreak: 0,
  missionMisses: 0,
  missionHintStarId: null,
  missionHintPlanetId: null,
  missionHintPlanetPos: null,
  solarTime: 0,
  solarSpeed: 1.0,
  constOpts: {
    show: true,
    showLines: true,
    showArt: true,
    depth3D: 0
  },
  solarOpts: {
    showOrbits: true,
    showBelts: true,
    showMoons: true,
    showComets: true,
    gravityWell: true,
    showHeliosphere: false
  },
  cam: {
    target: { x: 0, y: 1.0, z: 0 },
    desiredDist: 6.4,
    distance: 6.4,
    yaw: 0.52,
    pitch: 0.36,
    roll: 0,
    fovDeg: 52
  },
  gyroBase: null
};

const pointer = {
  down: false,
  moved: false,
  mode: null, // 'orbit' | 'drag-anchor'
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  dragAnchorId: null,
  pointers: new Map(),
  pinchDist: 0
};

let lastCamMatrix = null;
let lastSolarMap = {};
let lastConstMap = {};
let handMouse = {
  hoverEl: null,
  dragSlider: null,
  orbitActive: false,
  hoverBodyId: null,
  dwellKey: null,
  dwellStart: 0,
  dwellFired: false,
  downX: 0,
  downY: 0,
  downBodyId: null,
  moved: false
};
const DWELL_MS = 900;
const DWELL_CIRC = 119.38;
let quizState = { idx: 0, score: 0, answered: false };
let missionAdvanceTimer = null;
let ephemEventNote = 'Órbitas Keplerianas • Tempo real';
let lastFrameMs = performance.now();
let toastTimer = null;
let persistTimers = new Map();
let startTime = performance.now();
let fpsFrames = 0;
let fpsLastCheck = performance.now();

function showToast(msg, duration = 2400) {
  if (state.tourActive) return;
  el.toast.textContent = msg;
  el.toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
  }, duration);
}

function getSelectedAnchor() {
  return state.anchors.find((a) => a.id === state.selectedId) || null;
}

function scheduleAnchorPersist(anchor) {
  const existing = persistTimers.get(anchor.id);
  if (existing) clearTimeout(existing);
  persistTimers.set(
    anchor.id,
    setTimeout(async () => {
      persistTimers.delete(anchor.id);
      await api.updateAnchor(anchor.id, anchor);
      updateTelemetry();
    }, 280)
  );
}

function updateTelemetry() {
  el.syncDot.classList.toggle('online', api.online);
  el.telMode.textContent = api.online ? 'Servidor' : 'Local';
  el.telAnchors.textContent = state.anchors.length === 1 ? '1 âncora' : `${state.anchors.length} âncoras`;
  el.galleryCount.textContent = String(state.snapshots.length);
  el.btnClearRuler.hidden = state.measurements.length === 0 && !state.rulerPending;
  const engineTag = glEngine.ready ? 'WebGL2 PBR' : 'Canvas 2D';
  const sourceLabel = state.cameraActive ? 'Câmara Real' : (state.handsActive ? 'Mãos AR' : 'Planetário 3D');
  const trackLabel = state.tourActive ? 'Tour' : (state.cinema ? 'Cinema' : (state.gyroActive ? 'Giroscópio' : sourceLabel));
  el.modeStatus.textContent = `${engineTag} • ${trackLabel}`;
  el.probeSwatch.hidden = !state.cameraActive;
  document.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mood === state.mood);
  });
}

function getFocusBodyMeta(id) {
  if (!id) return null;
  return SOLAR_BODIES.find((b) => b.id === id) || COMETS.find((c) => c.id === id) || null;
}

function renderSolarChips() {
  el.solarChips.replaceChildren();
  for (const item of SOLAR_FOCUS_LIST) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'planet-chip';
    btn.dataset.body = item.id;
    btn.textContent = item.name;
    btn.addEventListener('click', () => setSolarFocus(item.id));
    el.solarChips.appendChild(btn);
  }
}

function renderConstellationChips() {
  el.constChips.replaceChildren();
  for (const c of CONSTELLATIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'planet-chip';
    btn.dataset.constellation = c.id;
    btn.textContent = c.name;
    btn.addEventListener('click', () => setConstellationFocus(c.id));
    el.constChips.appendChild(btn);
  }
}

function setObsTab(tab) {
  state.obsTab = tab;
  const isConst = tab === 'constellations';
  el.tabPlanets.classList.toggle('active', !isConst);
  el.tabPlanets.setAttribute('aria-selected', String(!isConst));
  el.tabConstellations.classList.toggle('active', isConst);
  el.tabConstellations.setAttribute('aria-selected', String(isConst));
  el.obsPlanetsView.hidden = isConst;
  el.obsConstView.hidden = !isConst;
  el.obsKicker.textContent = isConst ? 'ATLAS DE CONSTELAÇÕES J2000' : 'OBSERVATÓRIO HELIOCÊNTRICO';
  if (!isConst && state.focusConstellationId) {
    setConstellationFocus(null);
  } else if (isConst && !state.focusConstellationId) {
    el.solarFocusTitle.textContent = 'Esfera Celeste';
  }
}

function setConstellationFocus(constId, { keepTour = false } = {}) {
  if (!keepTour && state.tourActive) stopTour();
  state.focusConstellationId = constId;
  if (constId) {
    state.compareSizes = false;
    el.btnCompareSizes.classList.remove('active');
    state.focusBodyId = null;
    el.solarChips.querySelectorAll('.planet-chip').forEach((b) => b.classList.remove('active'));
    el.solarTelemetry.hidden = true;
    state.constOpts.show = true;
    el.btnConstShow.classList.add('active');
    if (state.obsTab !== 'constellations') setObsTab('constellations');
  }
  el.constChips.querySelectorAll('.planet-chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.constellation === constId);
  });

  const meta = CONSTELLATIONS.find((c) => c.id === constId);
  if (!meta) {
    el.constStory.hidden = true;
    el.solarFocusTitle.textContent = state.obsTab === 'constellations' ? 'Esfera Celeste' : 'Vista Geral';
    state.cam.desiredDist = 6.4;
    if (state.cam.pitch < 0.2) state.cam.pitch = 0.36;
    return;
  }

  el.solarFocusTitle.textContent = `${meta.name} • ${meta.subtitle}`;
  // Palco 3D face-on: zero distorção polar, 100% reconhecível de imediato!
  state.cam.yaw = state.constOpts.depth3D > 0.2 ? 0.56 : 0.0;
  state.cam.pitch = 0.04;
  state.cam.desiredDist = 4.6;
  state.cam.distance = 4.6;
  state.cam.target = { x: 0, y: 1.35, z: 0 };
  state.cinema = false;
  el.btnCinema.classList.remove('active');

  el.constStory.replaceChildren();
  const metaRow = document.createElement('div');
  metaRow.className = 'story-meta';
  const season = document.createElement('span');
  season.textContent = meta.season;
  const hemi = document.createElement('span');
  hemi.textContent = meta.hemisphere;
  metaRow.append(season, hemi);

  const myth = document.createElement('p');
  myth.style.margin = '0';
  myth.textContent = meta.myth;

  const fact = document.createElement('div');
  fact.className = 'story-fact';
  const factTitle = document.createElement('strong');
  factTitle.textContent = 'Sabias que? ';
  fact.append(factTitle, document.createTextNode(meta.fact));

  const bright = document.createElement('div');
  bright.className = 'tel-row';
  const bl = document.createElement('span');
  bl.textContent = 'Mais brilhante';
  const bv = document.createElement('strong');
  bv.textContent = meta.brightest;
  bright.append(bl, bv);

  const actions = document.createElement('div');
  actions.className = 'story-actions';
  const depthBtn = document.createElement('button');
  depthBtn.type = 'button';
  depthBtn.className = 'mini-toggle active';
  depthBtn.textContent = state.constOpts.depth3D > 0.2 ? 'Vista da Terra (0%)' : 'Quebrar Ilusão 3D';
  depthBtn.addEventListener('click', () => {
    const next = state.constOpts.depth3D > 0.2 ? 0 : 1;
    state.constOpts.depth3D = next;
    el.slDepth3d.value = String(next * 100);
    el.valDepth3d.textContent = `${Math.round(next * 100)}%`;
    depthBtn.textContent = next > 0.2 ? 'Vista da Terra (0%)' : 'Quebrar Ilusão 3D';
    state.cam.yaw = next > 0.2 ? 0.62 : 0.0;
    state.cam.pitch = next > 0.2 ? 0.14 : 0.04;
    state.cam.desiredDist = next > 0.2 ? 5.2 : 4.6;
    spatialAudio.playSelect();
    showToast(next > 0.2 ? 'Arrasta para rodar em 3D e ver as distâncias reais em anos-luz!' : 'Alinhado face-on à vista da Terra.');
  });

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'mini-toggle';
  nextBtn.textContent = 'Próxima →';
  nextBtn.addEventListener('click', () => {
    const idx = CONSTELLATIONS.findIndex((c) => c.id === meta.id);
    setConstellationFocus(CONSTELLATIONS[(idx + 1) % CONSTELLATIONS.length].id);
  });

  const posterBtn = document.createElement('button');
  posterBtn.type = 'button';
  posterBtn.className = 'mini-toggle toggle-span';
  posterBtn.textContent = '🖼 Gerar Poster HD (PNG 1200×1600)';
  posterBtn.addEventListener('click', () => {
    const dataUrl = generateConstellationPosterDataUrl(meta, { showArt: state.constOpts.showArt });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `aurora-poster-${meta.id}.png`;
    a.click();
    spatialAudio.playShutter();
    showToast(`Poster HD de ${meta.name} descarregado!`);
  });
  actions.append(depthBtn, nextBtn, posterBtn);

  el.constStory.append(metaRow, myth, fact, bright, actions);
  if (meta.deepSky) {
    const dsRow = document.createElement('div');
    dsRow.className = 'tel-row';
    const dsl = document.createElement('span');
    dsl.textContent = 'Céu profundo';
    const dsv = document.createElement('strong');
    dsv.textContent = meta.deepSky.name;
    dsRow.append(dsl, dsv);
    el.constStory.insertBefore(dsRow, actions);
  }
  el.constStory.hidden = false;
  spatialAudio.playSelect();
}

function stopTour() {
  state.tourActive = false;
  state.tourPaused = false;
  state.tourElapsed = 0;
  el.btnTour.classList.remove('active');
  el.tourHud.hidden = true;
  el.btnTourPause.textContent = '⏸';
  updateTelemetry();
}

function renderTourDots() {
  el.tourDots.replaceChildren();
  TOUR_STOPS.forEach((s, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'tour-dot';
    dot.title = `${i + 1}. ${s.title}`;
    dot.setAttribute('aria-label', `Ir para paragem ${i + 1}: ${s.title}`);
    dot.addEventListener('click', () => {
      state.tourIndex = i;
      applyTourStop(i);
    });
    el.tourDots.appendChild(dot);
  });
}

function updateTourHud(stop, idx) {
  el.tourStep.textContent = `PARAGEM ${idx + 1} / ${TOUR_STOPS.length}`;
  el.tourBadge.textContent = stop.badge || (stop.kind === 'planet' ? 'Planeta' : 'Constelação');
  el.tourTitle.textContent = stop.title;
  el.tourCaption.textContent = stop.caption;
  el.tourProgressFill.style.width = '0%';
  el.btnTourPause.textContent = state.tourPaused ? '▶' : '⏸';
  el.tourDots.querySelectorAll('.tour-dot').forEach((d, i) => {
    d.classList.toggle('active', i === idx);
    d.classList.toggle('done', i < idx);
  });
  el.tourHud.hidden = false;
  el.toast.hidden = true;
}

function applyTourStop(idx) {
  const safeIdx = ((idx % TOUR_STOPS.length) + TOUR_STOPS.length) % TOUR_STOPS.length;
  state.tourIndex = safeIdx;
  state.tourElapsed = 0;
  const stop = TOUR_STOPS[safeIdx];

  // Se for paragem planetária e não estiver com âncora Solar selecionada, seleciona/muda para Solar
  if (stop.kind === 'planet') {
    const current = getSelectedAnchor();
    if (!current || current.model !== 'solar') {
      const existingSolar = state.anchors.find((a) => a.model === 'solar');
      if (existingSolar) {
        state.selectedId = existingSolar.id;
        syncInspector();
      } else if (current) {
        current.model = 'solar';
        current.label = 'Observatório Solar';
        setActiveModel('solar');
        syncInspector();
        scheduleAnchorPersist(current);
      }
    }
    setConstellationFocus(null, { keepTour: true });
    setObsTab('planets');
    setSolarFocus(stop.id, { keepTour: true });
    state.cam.yaw = 0.35 + safeIdx * 0.4;
    state.cam.pitch = 0.24;
  } else {
    // Começa sempre nítido face-on (0% profundidade, silhueta ligada)
    state.constOpts.depth3D = 0;
    state.constOpts.showArt = true;
    state.constOpts.showLines = true;
    el.slDepth3d.value = '0';
    el.valDepth3d.textContent = '0%';
    el.btnConstArt.classList.add('active');
    el.btnConstLines.classList.add('active');
    setConstellationFocus(stop.id, { keepTour: true });
    state.cam.yaw = 0;
    state.cam.pitch = 0.04;
    state.cam.desiredDist = 4.65;
  }

  updateTourHud(stop, safeIdx);
  spatialAudio.playTourStep();
}

function toggleTour() {
  if (state.tourActive) {
    stopTour();
    showToast('Tour Guiado terminado.');
    return;
  }
  stopMission();
  state.compareSizes = false;
  el.btnCompareSizes.classList.remove('active');
  state.tourActive = true;
  state.tourPaused = false;
  state.cinema = false;
  el.btnCinema.classList.remove('active');
  el.btnTour.classList.add('active');
  el.modalQuiz.hidden = true;
  updateTelemetry();
  applyTourStop(0);
}

function renderEphemerisPresets() {
  el.ephemPresets.replaceChildren();
  const todayIso = new Date().toISOString().slice(0, 10);
  el.inputEphemDate.value = todayIso;
  for (const preset of EPHEMERIS_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-chip';
    btn.dataset.preset = preset.id;
    btn.title = preset.note;
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      const iso = preset.iso || new Date().toISOString().slice(0, 10);
      el.inputEphemDate.value = iso;
      applyEphemerisDate(iso, preset.id);
    });
    el.ephemPresets.appendChild(btn);
  }
}

function applyEphemerisDate(isoDate, presetId = null) {
  state.ephemerisDate = isoDate;
  state.ephemerisAngles = getMeanAnomaliesForDate(isoDate);
  state.solarTime = 0;
  state.solarSpeed = 0;
  el.slSpeed.value = '0';
  el.valSpeed.textContent = '0.0×';
  state.compareSizes = false;
  el.btnCompareSizes.classList.remove('active');
  setConstellationFocus(null);
  setSolarFocus(null);
  el.ephemPresets.querySelectorAll('.preset-chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.preset === presetId);
  });
  const note = EPHEMERIS_PRESETS.find((p) => p.id === presetId)?.note || `Data astronómica: ${isoDate}`;
  ephemEventNote = note;
  el.ephemStatus.textContent = `⏱ ${isoDate} • ${note}`;
  spatialAudio.playTourStep();
  showToast(`⏱ ${note} — posições reais aproximadas J2000!`);
}

function resumeFreeOrbit() {
  state.ephemerisDate = null;
  state.ephemerisAngles = null;
  state.solarSpeed = 1.0;
  el.slSpeed.value = '1';
  el.valSpeed.textContent = '1.0×';
  el.ephemPresets.querySelectorAll('.preset-chip').forEach((b) => b.classList.remove('active'));
  ephemEventNote = 'Órbitas Keplerianas • Tempo real';
  el.ephemStatus.textContent = 'Modo: Simulação orbital livre';
  spatialAudio.playSelect();
  showToast('Simulação orbital retomada (1.0×).');
}

function toggleMission() {
  if (state.missionActive) {
    stopMission();
    return;
  }
  stopTour();
  state.compareSizes = false;
  el.btnCompareSizes.classList.remove('active');
  state.missionActive = true;
  state.missionIdx = 0;
  state.missionScore = 0;
  state.missionStreak = 0;
  state.missionMisses = 0;
  state.missionHintStarId = null;
  el.btnMission.classList.add('active');
  el.modalQuiz.hidden = true;
  el.missionHud.hidden = false;
  showMissionTarget();
}

function stopMission() {
  if (missionAdvanceTimer) {
    clearTimeout(missionAdvanceTimer);
    missionAdvanceTimer = null;
  }
  state.missionActive = false;
  state.missionHintStarId = null;
  state.missionHintPlanetId = null;
  state.missionHintPlanetPos = null;
  el.btnMission.classList.remove('active');
  el.missionHud.hidden = true;
}

function showMissionTarget() {
  if (state.missionIdx >= SKY_MISSIONS.length) {
    const medal = getMedalForScore(state.missionScore, SKY_MISSIONS.length);
    el.missionStep.textContent = 'MISSÃO CONCLUÍDA';
    el.missionScore.textContent = `${state.missionScore} pts`;
    el.missionPrompt.textContent = `${medal.icon} ${medal.title}`;
    el.missionFeedback.textContent = `${medal.note} Clica em "Reiniciar" para jogar novamente.`;
    el.missionStreak.textContent = `Final • ${state.missionScore} pontos`;
    el.btnMissionSkip.textContent = 'Reiniciar';
    state.missionHintStarId = null;
    renderer.triggerMeteorShower(16);
    spatialAudio.playPlace();
    return;
  }
  const m = SKY_MISSIONS[state.missionIdx];
  state.missionMisses = 0;
  state.missionHintStarId = null;
  state.missionHintPlanetId = null;
  state.missionHintPlanetPos = null;
  el.btnMissionSkip.textContent = 'Saltar';
  el.missionStep.textContent = `MISSÃO ${state.missionIdx + 1} / ${SKY_MISSIONS.length}`;
  el.missionScore.textContent = `${state.missionScore} pts`;
  el.missionPrompt.textContent = m.prompt;
  el.missionFeedback.textContent = 'Clica no alvo diretamente no espaço 3D (rato ou Mãos AR)!';
  el.missionStreak.textContent = `Sequência: ${state.missionStreak}×`;

  if (m.kind === 'star') {
    setConstellationFocus(m.constellationId);
  } else {
    setConstellationFocus(null);
    setObsTab('planets');
    setSolarFocus(null);
    state.cam.desiredDist = 6.2;
  }
}

function showMissionHint() {
  if (state.missionIdx >= SKY_MISSIONS.length) return;
  const m = SKY_MISSIONS[state.missionIdx];
  el.missionFeedback.textContent = `💡 Dica: ${m.hint}`;
  if (m.kind === 'star') {
    state.missionHintStarId = m.targetId;
  } else {
    state.missionHintPlanetId = m.targetId;
  }
  spatialAudio.playSelect();
}

function advanceMission(skipped = false) {
  if (missionAdvanceTimer) {
    clearTimeout(missionAdvanceTimer);
    missionAdvanceTimer = null;
  }
  if (state.missionIdx >= SKY_MISSIONS.length) {
    state.missionIdx = 0;
    state.missionScore = 0;
    state.missionStreak = 0;
    showMissionTarget();
    return;
  }
  state.missionIdx += 1;
  if (skipped) {
    showMissionTarget();
  } else {
    missionAdvanceTimer = setTimeout(() => {
      missionAdvanceTimer = null;
      if (state.missionActive) showMissionTarget();
    }, 1050);
  }
}

function checkMissionAttempt(kind, id, label, sx, sy) {
  if (!state.missionActive || state.missionIdx >= SKY_MISSIONS.length) return;
  const m = SKY_MISSIONS[state.missionIdx];
  if (m.kind === kind && m.targetId === id) {
    state.missionStreak += 1;
    const pts = 10 + Math.min(20, (state.missionStreak - 1) * 5);
    state.missionScore += pts;
    el.missionScore.textContent = `${state.missionScore} pts`;
    el.missionStreak.textContent = `Sequência: ${state.missionStreak}×`;
    el.missionFeedback.textContent = `✅ Acerto! ${label} (+${pts} pts)!`;
    spawnHandRipple(sx, sy);
    renderer.triggerMeteorShower(10);
    spatialAudio.playPlace();
    advanceMission(false);
  } else {
    state.missionMisses += 1;
    state.missionStreak = 0;
    el.missionStreak.textContent = 'Sequência: 0×';
    el.missionFeedback.textContent = state.missionMisses >= 2
      ? `❌ Clicaste em ${label}. 💡 ${m.hint}`
      : `❌ Isso é ${label}. Tenta outra vez!`;
    if (state.missionMisses >= 2 && m.kind === 'star') state.missionHintStarId = m.targetId;
    if (state.missionMisses >= 2 && m.kind === 'planet') state.missionHintPlanetId = m.targetId;
    spatialAudio.playDelete();
  }
}

function openQuiz() {
  quizState = { idx: 0, score: 0, answered: false };
  renderQuiz();
  el.modalQuiz.hidden = false;
}

function renderQuiz() {
  el.quizBody.replaceChildren();
  if (quizState.idx >= SKY_QUIZ.length) {
    const done = document.createElement('div');
    done.className = 'quiz-question';
    done.textContent = `Concluído! Acertaste ${quizState.score} de ${SKY_QUIZ.length} curiosidades do céu.`;
    const hint = document.createElement('div');
    hint.className = 'quiz-reveal';
    hint.textContent = quizState.score >= 5
      ? 'Excelente olhar astronómico! Experimenta agora "Profundidade 3D" em Órion.'
      : 'Boa viagem pelo cosmos! Explora cada constelação para descobrir os segredos de cada estrela.';
    const row = document.createElement('div');
    row.className = 'modal-actions';
    const restart = document.createElement('button');
    restart.type = 'button';
    restart.className = 'btn-primary';
    restart.textContent = 'Jogar novamente';
    restart.addEventListener('click', openQuiz);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'btn-ghost';
    close.textContent = 'Explorar céu';
    close.addEventListener('click', () => {
      el.modalQuiz.hidden = true;
    });
    row.append(close, restart);
    el.quizBody.append(done, hint, row);
    return;
  }

  const item = SKY_QUIZ[quizState.idx];
  const prog = document.createElement('div');
  prog.className = 'quiz-progress';
  const step = document.createElement('span');
  step.textContent = `PERGUNTA ${quizState.idx + 1} / ${SKY_QUIZ.length}`;
  const score = document.createElement('span');
  score.textContent = `Pontos: ${quizState.score}`;
  prog.append(step, score);

  const qEl = document.createElement('div');
  qEl.className = 'quiz-question';
  qEl.textContent = item.q;

  const optsWrap = document.createElement('div');
  optsWrap.className = 'quiz-options';

  const revealBox = document.createElement('div');
  revealBox.className = 'quiz-reveal';
  revealBox.hidden = true;

  const nextRow = document.createElement('div');
  nextRow.className = 'modal-actions';
  nextRow.hidden = true;
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'btn-primary';
  nextBtn.textContent = quizState.idx + 1 === SKY_QUIZ.length ? 'Ver resultado' : 'Próxima pergunta →';
  nextBtn.addEventListener('click', () => {
    quizState.idx += 1;
    quizState.answered = false;
    renderQuiz();
  });
  nextRow.appendChild(nextBtn);

  item.options.forEach((label, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quiz-opt';
    btn.textContent = label;
    btn.addEventListener('click', () => {
      if (quizState.answered) return;
      quizState.answered = true;
      const right = i === item.answer;
      if (right) {
        quizState.score += 1;
        spatialAudio.playPlace();
      } else {
        spatialAudio.playDelete();
      }
      optsWrap.querySelectorAll('.quiz-opt').forEach((ob, idx) => {
        ob.disabled = true;
        if (idx === item.answer) ob.classList.add('correct');
        else if (idx === i) ob.classList.add('wrong');
      });
      revealBox.textContent = `${right ? 'Correto! ' : 'Quase! '}${item.reveal}`;
      revealBox.hidden = false;
      nextRow.hidden = false;
      score.textContent = `Pontos: ${quizState.score}`;
      setConstellationFocus(item.constellationId);
    });
    optsWrap.appendChild(btn);
  });

  el.quizBody.append(prog, qEl, optsWrap, revealBox, nextRow);
}

function setSolarFocus(bodyId, { keepTour = false } = {}) {
  if (!keepTour && state.tourActive) stopTour();
  state.focusBodyId = bodyId;
  if (bodyId) {
    state.compareSizes = false;
    el.btnCompareSizes.classList.remove('active');
    state.focusConstellationId = null;
    el.constChips.querySelectorAll('.planet-chip').forEach((b) => b.classList.remove('active'));
    el.constStory.hidden = true;
  }
  const meta = getFocusBodyMeta(bodyId);
  el.solarChips.querySelectorAll('.planet-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.body === bodyId);
  });

  if (!meta) {
    el.solarFocusTitle.textContent = 'Vista Geral';
    el.solarTelemetry.hidden = true;
    state.cam.desiredDist = 6.4;
    return;
  }

  el.solarFocusTitle.textContent = meta.name;
  const anchorScale = getSelectedAnchor()?.scale || 1;
  state.cam.desiredDist = meta.radius ? Math.max(0.58, meta.radius * 5.8 * anchorScale) : 1.15;
  state.cinema = false;
  el.btnCinema.classList.remove('active');

  el.solarTelemetry.replaceChildren();
  const typeEl = document.createElement('div');
  typeEl.className = 'tel-type';
  typeEl.textContent = meta.type;
  el.solarTelemetry.appendChild(typeEl);

  const rows = [
    ['Distância', meta.stats.distanceAU],
    ['Período', meta.stats.period],
    ['Raio', meta.stats.radiusKm],
    ['Temp.', meta.stats.temp],
    ['Luas', meta.stats.moons],
    ['Inclinação', meta.stats.tilt],
    ['Velocidade', meta.stats.velocity]
  ];
  for (const [k, v] of rows) {
    const row = document.createElement('div');
    row.className = 'tel-row';
    const sp = document.createElement('span');
    sp.textContent = k;
    const st = document.createElement('strong');
    st.textContent = v;
    row.append(sp, st);
    el.solarTelemetry.appendChild(row);
  }
  el.solarTelemetry.hidden = false;
  spatialAudio.playSelect();
}

function syncInspector() {
  const anchor = getSelectedAnchor();
  const isSolar = anchor?.model === 'solar';
  // Painel Observatório fica visível sempre para permitir explorar Constelações em qualquer cena
  el.solarPanel.hidden = false;
  el.solarControls.hidden = !isSolar;
  state.solarPanelOpen = true;
  if (!isSolar && state.focusBodyId) {
    setSolarFocus(null);
  }
  if (!isSolar && state.obsTab === 'planets') {
    setObsTab('constellations');
  }
  if (!anchor) {
    el.inspTitle.textContent = 'Sem seleção';
    el.inspLabel.value = '';
    el.inspLabel.disabled = true;
    el.slScale.disabled = true;
    el.slRot.disabled = true;
    el.slExplode.disabled = true;
    el.btnDeleteAnchor.disabled = true;
    return;
  }

  el.inspTitle.textContent = anchor.label;
  if (document.activeElement !== el.inspLabel) {
    el.inspLabel.value = anchor.label;
  }
  el.inspLabel.disabled = false;
  el.slScale.disabled = false;
  el.slRot.disabled = false;
  el.slExplode.disabled = false;
  el.btnDeleteAnchor.disabled = false;

  el.slScale.value = String(anchor.scale);
  el.valScale.textContent = `${anchor.scale.toFixed(2)}×`;

  const deg = Math.round((((anchor.rotY * 180) / Math.PI + 540) % 360) - 180);
  el.slRot.value = String(deg);
  el.valRot.textContent = `${deg}°`;

  const expPct = Math.round((anchor.explode || 0) * 100);
  el.slExplode.value = String(expPct);
  el.valExplode.textContent = `${expPct}%`;

  document.querySelectorAll('[data-render]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.render === anchor.mode);
  });
}

function setTool(tool) {
  state.tool = tool;
  if (tool !== 'ruler') {
    state.rulerPending = null;
  }
  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
  el.canvas.style.cursor = tool === 'orbit' ? 'grab' : 'crosshair';
  updateTelemetry();
  if (tool === 'place') {
    showToast('Toque no plano para ancorar o modelo escolhido.');
  } else if (tool === 'ruler') {
    showToast('Clique em dois pontos no plano para medir a distância.');
  }
}

function setActiveModel(modelId) {
  state.activeModel = modelId;
  document.querySelectorAll('[data-model]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.model === modelId);
  });
}

async function toggleHands() {
  if (state.handsActive) {
    stopHands();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Webcam indisponível neste browser.', 3500);
    return;
  }
  el.btnHands.disabled = true;
  el.handsHud.hidden = false;
  el.handsPipVideo.hidden = state.cameraActive;
  try {
    const model = await handTracker.ensureLoaded((msg) => {
      el.handsStatus.textContent = msg;
    });
    if (!model) {
      throw new Error('Não foi possível carregar o modelo de mãos.');
    }

    let stream = state.cameraStream;
    if (!stream) {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      state.handsStream = stream;
    }
    el.handsPipVideo.srcObject = stream;
    await el.handsPipVideo.play();

    state.handsActive = true;
    handTracker.active = true;
    handTracker.reset();
    el.btnHands.classList.add('active');
    el.handsStatus.textContent = 'Ativo — mostra a mão à câmara';
    updateTelemetry();
    showToast('Mãos AR ativo! Pinça para rodar, 2 mãos para zoom, punho para pausa.', 4200);
  } catch (err) {
    el.handsHud.hidden = true;
    el.handsStatus.textContent = 'Erro ao iniciar';
    showToast(`Mãos AR falhou: ${err?.message || err?.name || 'erro'}`, 4200);
  } finally {
    el.btnHands.disabled = false;
  }
}

function stopHands() {
  state.handsActive = false;
  state.handResult = null;
  handTracker.active = false;
  handTracker.reset();
  if (state.handsStream) {
    state.handsStream.getTracks().forEach((t) => t.stop());
    state.handsStream = null;
  }
  el.handsPipVideo.pause();
  el.handsPipVideo.srcObject = null;
  el.handsHud.hidden = true;
  el.handCursor.hidden = true;
  clearHandHover();
  setDwellProgress(0);
  handMouse.dwellKey = null;
  handMouse.dragSlider = null;
  handMouse.orbitActive = false;
  el.btnHands.classList.remove('active');
  updateTelemetry();
  showToast('Mãos AR desligado.');
}

function clearHandHover() {
  if (handMouse.hoverEl) {
    handMouse.hoverEl.classList.remove('hand-hover');
    handMouse.hoverEl = null;
  }
}

function spawnHandRipple(x, y) {
  const r = document.createElement('div');
  r.className = 'hand-ripple';
  r.style.left = `${x}px`;
  r.style.top = `${y}px`;
  document.body.appendChild(r);
  setTimeout(() => r.remove(), 460);
}

function pickNearestSolarBody(sx, sy) {
  if (!lastCamMatrix || state.focusConstellationId) return null;
  let best = null;
  let bestDist = 46;
  for (const [id, entry] of Object.entries(lastSolarMap)) {
    if (!entry?.worldPos) continue;
    const sp = projectPoint(entry.worldPos, lastCamMatrix);
    if (!sp) continue;
    const dist = Math.hypot(sx - sp.x, sy - sp.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = { id, name: entry.body?.name || id, x: sp.x, y: sp.y };
    }
  }
  return best;
}

function getInteractiveTarget(x, y) {
  const raw = document.elementFromPoint(x, y);
  if (!raw) return null;
  if (raw.matches?.('input[type="range"]')) return raw;
  const clickable = raw.closest?.('button, a, [role="tab"], input[type="range"]');
  if (clickable && !clickable.disabled) return clickable;
  return null;
}

function setSliderFromX(slider, clientX) {
  const rect = slider.getBoundingClientRect();
  const min = Number(slider.min || 0);
  const max = Number(slider.max || 100);
  const step = Number(slider.step || 1);
  const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
  const rawVal = min + ratio * (max - min);
  const snapped = Math.round(rawVal / step) * step;
  slider.value = String(clamp(snapped, min, max));
  slider.dispatchEvent(new Event('input', { bubbles: true }));
}

function setDwellProgress(ratio) {
  const clamped = clamp(ratio, 0, 1);
  el.handDwellRing.style.strokeDashoffset = String((DWELL_CIRC * (1 - clamped)).toFixed(2));
}

function findMagneticTarget(x, y) {
  // Primeiro verifica acerto direto
  const direct = getInteractiveTarget(x, y);
  if (direct) return { el: direct, snapX: x, snapY: y };
  // Assistência magnética (56 px): facilita acertar botões pequenos no ar sem esforço
  const candidates = document.querySelectorAll('button:not(:disabled):not([hidden]), a, [role="tab"]');
  let best = null;
  let bestDist = 48;
  for (const cand of candidates) {
    const rect = cand.getBoundingClientRect();
    if (cand.closest('[hidden]') || rect.width < 4 || rect.height < 4) continue;
    const cx = Math.max(rect.left, Math.min(rect.right, x));
    const cy = Math.max(rect.top, Math.min(rect.bottom, y));
    const d = Math.hypot(x - cx, y - cy);
    if (d < bestDist) {
      bestDist = d;
      best = { el: cand, snapX: rect.left + rect.width * 0.5, snapY: rect.top + rect.height * 0.5 };
    }
  }
  return best;
}

function handleHandSwipe(dir) {
  if (state.tourActive) {
    applyTourStop(state.tourIndex + dir);
    return;
  }
  if (state.obsTab === 'constellations' || state.focusConstellationId) {
    const idx = Math.max(0, CONSTELLATIONS.findIndex((c) => c.id === state.focusConstellationId));
    const nextIdx = (idx + dir + CONSTELLATIONS.length) % CONSTELLATIONS.length;
    setConstellationFocus(CONSTELLATIONS[nextIdx].id);
    spatialAudio.playTourStep();
    return;
  }
  const ids = SOLAR_FOCUS_LIST.map((b) => b.id);
  const idx = state.focusBodyId ? ids.indexOf(state.focusBodyId) : -1;
  const nextIdx = (idx + dir + ids.length) % ids.length;
  setSolarFocus(ids[nextIdx]);
  spatialAudio.playTourStep();
}

function handleHandPeace() {
  if (state.focusConstellationId) {
    const next = state.constOpts.depth3D > 0.2 ? 0 : 1;
    state.constOpts.depth3D = next;
    el.slDepth3d.value = String(next * 100);
    el.valDepth3d.textContent = `${Math.round(next * 100)}%`;
    state.cam.yaw = next > 0.2 ? 0.62 : 0.0;
    state.cam.pitch = next > 0.2 ? 0.14 : 0.04;
    state.cam.desiredDist = next > 0.2 ? 5.2 : 4.6;
    spatialAudio.playPlace();
    showToast(next > 0.2 ? '✌️ Profundidade 3D ativada!' : '✌️ Vista da Terra restaurada.');
    return;
  }
  const anchor = getSelectedAnchor();
  if (!anchor) return;
  const modes = ['solid', 'hologram', 'exploded'];
  const nextMode = modes[(modes.indexOf(anchor.mode) + 1) % modes.length];
  anchor.mode = nextMode;
  anchor.explode = nextMode === 'exploded' ? 0.8 : (nextMode === 'solid' ? 0 : anchor.explode);
  syncInspector();
  scheduleAnchorPersist(anchor);
  spatialAudio.playPlace();
  showToast(`✌️ Modo alterado para: ${nextMode === 'solid' ? 'Sólido' : (nextMode === 'hologram' ? 'Raio-X' : 'Explodido')}`);
}

function processHandAirMouse(hr) {
  const nowMs = performance.now();
  if (!hr?.active) {
    el.handCursor.hidden = true;
    clearHandHover();
    setDwellProgress(0);
    handMouse.dwellKey = null;
    handMouse.dragSlider = null;
    handMouse.orbitActive = false;
    el.handsStatus.textContent = 'A procurar mão...';
    return;
  }

  if (hr.togglePause) el.btnPause.click();
  if (hr.swipeDir) handleHandSwipe(hr.swipeDir);
  if (hr.cycleMode) handleHandPeace();

  if (hr.mode === 'two-hand-zoom') {
    el.handCursor.hidden = true;
    clearHandHover();
    setDwellProgress(0);
    el.handsStatus.textContent = '👐 2 mãos • A fazer zoom';
    if (hr.deltaZoom) {
      state.cam.desiredDist = clamp(state.cam.desiredDist + hr.deltaZoom, 0.48, 12.5);
      state.cam.distance = clamp(state.cam.distance + hr.deltaZoom * 0.55, 0.48, 12.5);
    }
    return;
  }

  if (!hr.cursorNorm) {
    el.handCursor.hidden = true;
    return;
  }

  const rawX = clamp(hr.cursorNorm.x * window.innerWidth, 4, window.innerWidth - 4);
  const rawY = clamp(hr.cursorNorm.y * window.innerHeight, 4, window.innerHeight - 4);
  const mag = !handMouse.dragSlider && !handMouse.orbitActive ? findMagneticTarget(rawX, rawY) : null;
  const cx = mag ? rawX + (mag.snapX - rawX) * 0.72 : rawX;
  const cy = mag ? rawY + (mag.snapY - rawY) * 0.72 : rawY;

  el.handCursor.hidden = false;
  el.handCursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
  el.handCursor.classList.toggle('pinching', hr.pinching);

  // 1. Arrastar slider ativo diretamente com a mão
  if (handMouse.dragSlider && hr.pinching) {
    setSliderFromX(handMouse.dragSlider, rawX);
    setDwellProgress(0);
    el.handCursor.classList.add('hovering');
    el.handCursorLabel.textContent = 'A ajustar barra';
    el.handCursorLabel.hidden = false;
    el.handsStatus.textContent = '🤏 A arrastar controlo';
    return;
  }

  if (hr.pinchUp) {
    if (handMouse.dragSlider) {
      handMouse.dragSlider = null;
    } else if (handMouse.orbitActive && !handMouse.moved && handMouse.downBodyId) {
      if (state.missionActive) {
        if (handMouse.downBodyKind === 'star') {
          checkMissionAttempt('star', handMouse.downBodyId, handMouse.downBodyName || handMouse.downBodyId, cx, cy);
        } else {
          const meta = lastSolarMap[handMouse.downBodyId]?.body;
          checkMissionAttempt('planet', handMouse.downBodyId, meta?.name || handMouse.downBodyId, cx, cy);
        }
      } else {
        setSolarFocus(handMouse.downBodyId);
        spawnHandRipple(cx, cy);
        spatialAudio.playPlace();
      }
    }
    handMouse.orbitActive = false;
    handMouse.downBodyId = null;
    handMouse.downBodyKind = null;
    handMouse.downBodyName = null;
    handMouse.moved = false;
  }

  // 2. Deteta botão/slider (magnético!), planeta 3D OU estrela da Missão
  const domTarget = mag?.el || null;
  const starTarget = !domTarget && state.missionActive && state.focusConstellationId ? renderer.pickStageStar(rawX, rawY) : null;
  const bodyTarget = !domTarget && !starTarget ? pickNearestSolarBody(rawX, rawY) : null;
  clearHandHover();
  let labelText = '';
  let nextDwellKey = null;

  if (domTarget) {
    domTarget.classList.add('hand-hover');
    handMouse.hoverEl = domTarget;
    el.handCursor.classList.add('hovering');
    const name = (domTarget.textContent || domTarget.title || 'Controlo').trim().replace(/\s+/g, ' ').slice(0, 22);
    const isSlider = domTarget.matches('input[type="range"]');
    labelText = isSlider ? 'Pinça: ajustar barra' : `${name} • espera 0.9s ou pinça`;
    el.handsStatus.textContent = `Mira: ${name}`;
    if (!isSlider && !hr.pinching) nextDwellKey = domTarget;
  } else if (starTarget) {
    el.handCursor.classList.add('hovering');
    labelText = 'Estrela • espera ou pinça';
    el.handsStatus.textContent = 'Mira: Estrela selecionável';
    if (!hr.pinching) nextDwellKey = `star:${starTarget.id}:${starTarget.name}`;
  } else if (bodyTarget) {
    el.handCursor.classList.add('hovering');
    labelText = state.missionActive ? 'Planeta • espera ou pinça' : `${bodyTarget.name} • espera ou pinça`;
    el.handsStatus.textContent = state.missionActive ? 'Mira: Planeta' : `Mira: ${bodyTarget.name}`;
    if (!hr.pinching) nextDwellKey = `body:${bodyTarget.id}`;
  } else {
    el.handCursor.classList.remove('hovering');
    el.handsStatus.textContent = hr.pinching ? '🤏 A rodar cena 3D' : '👋 Swipe troca • ✌️ Modo • Pinça roda';
  }

  // 3. Clique automático sem esforço por permanência (Dwell 0.9s — sem precisar de pinça!)
  if (nextDwellKey) {
    if (handMouse.dwellKey !== nextDwellKey) {
      handMouse.dwellKey = nextDwellKey;
      handMouse.dwellStart = nowMs;
      handMouse.dwellFired = false;
    }
    const elapsed = nowMs - handMouse.dwellStart;
    if (!handMouse.dwellFired) {
      setDwellProgress(elapsed / DWELL_MS);
      if (elapsed >= DWELL_MS) {
        handMouse.dwellFired = true;
        setDwellProgress(0);
        spawnHandRipple(cx, cy);
        if (typeof nextDwellKey === 'string' && nextDwellKey.startsWith('star:')) {
          const [, sId, sName] = nextDwellKey.split(':');
          checkMissionAttempt('star', sId, sName, cx, cy);
        } else if (typeof nextDwellKey === 'string' && nextDwellKey.startsWith('body:')) {
          const bId = nextDwellKey.slice(5);
          if (state.missionActive) {
            const meta = lastSolarMap[bId]?.body;
            checkMissionAttempt('planet', bId, meta?.name || bId, cx, cy);
          } else {
            setSolarFocus(bId);
            spatialAudio.playPlace();
          }
        } else if (domTarget && domTarget.isConnected) {
          domTarget.click();
          spatialAudio.playSelect();
        }
      }
    } else {
      setDwellProgress(0);
    }
  } else {
    handMouse.dwellKey = null;
    handMouse.dwellFired = false;
    setDwellProgress(0);
  }

  if (labelText) {
    el.handCursorLabel.textContent = labelText;
    const flipLeft = cx > window.innerWidth - 220;
    el.handCursorLabel.style.left = flipLeft ? 'auto' : '30px';
    el.handCursorLabel.style.right = flipLeft ? '30px' : 'auto';
    el.handCursorLabel.hidden = false;
  } else {
    el.handCursorLabel.hidden = true;
  }

  // 4. Clique imediato / Início de arrasto com Pinça
  if (hr.pinchDown) {
    setDwellProgress(0);
    handMouse.dwellFired = true;
    spawnHandRipple(cx, cy);
    if (domTarget) {
      if (domTarget.matches('input[type="range"]')) {
        handMouse.dragSlider = domTarget;
        setSliderFromX(domTarget, rawX);
        spatialAudio.playSelect();
      } else {
        domTarget.click();
      }
      return;
    }
    handMouse.orbitActive = true;
    handMouse.downX = rawX;
    handMouse.downY = rawY;
    if (starTarget) {
      handMouse.downBodyId = starTarget.id;
      handMouse.downBodyKind = 'star';
      handMouse.downBodyName = starTarget.name;
    } else {
      handMouse.downBodyId = bodyTarget?.id || null;
      handMouse.downBodyKind = bodyTarget ? 'planet' : null;
      handMouse.downBodyName = bodyTarget?.name || null;
    }
    handMouse.moved = false;
  }

  // 5. Arrastar no vazio roda a câmara 3D
  if (handMouse.orbitActive && hr.pinching) {
    if (Math.hypot(rawX - handMouse.downX, rawY - handMouse.downY) > 16) {
      handMouse.moved = true;
    }
    if (handMouse.moved && (hr.deltaYaw || hr.deltaPitch)) {
      if (state.cinema) {
        state.cinema = false;
        el.btnCinema.classList.remove('active');
      }
      const minPitch = state.focusConstellationId ? -0.85 : 0.08;
      state.cam.yaw -= hr.deltaYaw;
      state.cam.pitch = clamp(state.cam.pitch + hr.deltaPitch, minPitch, 1.35);
    }
  }
}

async function toggleCamera() {
  if (state.cameraActive) {
    stopCamera();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Câmara indisponível neste navegador ou contexto HTTP.', 3600);
    return;
  }
  try {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
    state.cameraStream = stream;
    el.video.srcObject = stream;
    el.video.hidden = false;
    await el.video.play();
    state.cameraActive = true;
    el.btnCamera.classList.add('active');
    if (state.handsActive) {
      el.handsPipVideo.hidden = true;
    }
    updateTelemetry();
    showToast('Câmara real ativa! Arraste ou ancore os objetos no plano.');
  } catch (err) {
    showToast(`Permissão de câmara recusada ou ausente (${err?.name || 'erro'}).`, 3600);
  }
}

function stopCamera() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((t) => t.stop());
    state.cameraStream = null;
  }
  el.video.pause();
  el.video.srcObject = null;
  el.video.hidden = true;
  state.cameraActive = false;
  el.btnCamera.classList.remove('active');
  if (state.handsActive) {
    if (state.handsStream) {
      el.handsPipVideo.srcObject = state.handsStream;
      el.handsPipVideo.hidden = false;
    } else {
      stopHands();
    }
  }
  updateTelemetry();
  showToast('Câmara desligada. Regressado ao modo Estúdio 3D.');
}

function onDeviceOrientation(ev) {
  if (!state.gyroActive || ev.alpha == null || ev.beta == null) return;
  if (!state.gyroBase) {
    state.gyroBase = { alpha: ev.alpha, beta: ev.beta, gamma: ev.gamma || 0 };
  }
  const dAlpha = ((ev.alpha - state.gyroBase.alpha) * Math.PI) / 180;
  const dBeta = ((ev.beta - state.gyroBase.beta) * Math.PI) / 180;
  const dGamma = (((ev.gamma || 0) - state.gyroBase.gamma) * Math.PI) / 180;
  state.cam.yaw = 0.52 - dAlpha * 0.85;
  state.cam.pitch = clamp(0.34 + dBeta * 0.55, 0.1, 1.3);
  state.cam.roll = clamp(dGamma * 0.25, -0.35, 0.35);
}

async function toggleGyro() {
  if (state.gyroActive) {
    state.gyroActive = false;
    state.gyroBase = null;
    state.cam.roll = 0;
    window.removeEventListener('deviceorientation', onDeviceOrientation);
    el.btnGyro.classList.remove('active');
    updateTelemetry();
    showToast('Giroscópio desativado.');
    return;
  }
  if (typeof DeviceOrientationEvent === 'undefined') {
    showToast('Este dispositivo não expõe sensores de orientação.');
    return;
  }
  try {
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      const permission = await DeviceOrientationEvent.requestPermission();
      if (permission !== 'granted') {
        showToast('Permissão de giroscópio negada.');
        return;
      }
    }
    state.gyroBase = null;
    state.gyroActive = true;
    window.addEventListener('deviceorientation', onDeviceOrientation);
    el.btnGyro.classList.add('active');
    updateTelemetry();
    showToast('Giroscópio ligado. Mova o dispositivo suavemente.');
  } catch {
    showToast('Não foi possível ativar o giroscópio.');
  }
}

function getCanvasPoint(ev) {
  const rect = el.canvas.getBoundingClientRect();
  return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
}

function renderGallery() {
  el.galleryGrid.replaceChildren();
  if (!state.snapshots.length) {
    const empty = document.createElement('div');
    empty.className = 'gallery-empty';
    empty.textContent = 'Ainda não há capturas AR. Use o botão circular branco na barra inferior para guardar uma imagem.';
    el.galleryGrid.appendChild(empty);
    return;
  }

  for (const snap of state.snapshots) {
    const card = document.createElement('article');
    card.className = 'gallery-card';

    const img = document.createElement('img');
    img.src = snap.url;
    img.alt = snap.label || 'Captura AR';
    img.loading = 'lazy';

    const meta = document.createElement('div');
    meta.className = 'gallery-meta';

    const label = document.createElement('span');
    label.textContent = snap.label || 'Captura AR';
    label.title = snap.createdAt || '';

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '4px';

    const dl = document.createElement('a');
    dl.href = snap.url;
    dl.download = `${snap.id || 'aurora-ar'}.png`;
    dl.className = 'icon-btn';
    dl.style.display = 'grid';
    dl.style.placeItems = 'center';
    dl.style.textDecoration = 'none';
    dl.textContent = '↓';
    dl.title = 'Descarregar PNG';

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn';
    del.textContent = '✕';
    del.title = 'Eliminar captura';
    del.addEventListener('click', async () => {
      await api.deleteSnapshot(snap.id);
      state.snapshots = state.snapshots.filter((s) => s.id !== snap.id);
      updateTelemetry();
      renderGallery();
      showToast('Captura removida.');
    });

    actions.append(dl, del);
    meta.append(label, actions);
    card.append(img, meta);
    el.galleryGrid.appendChild(card);
  }
}

function bindEvents() {
  window.addEventListener('resize', () => {
    glEngine.resize();
    renderer.resize();
  });

  el.btnTour.addEventListener('click', toggleTour);
  el.btnTourClose.addEventListener('click', () => {
    stopTour();
    showToast('Tour Guiado fechado.');
  });
  el.btnTourPrev.addEventListener('click', () => applyTourStop(state.tourIndex - 1));
  el.btnTourNext.addEventListener('click', () => applyTourStop(state.tourIndex + 1));
  el.btnTourPause.addEventListener('click', () => {
    state.tourPaused = !state.tourPaused;
    el.btnTourPause.textContent = state.tourPaused ? '▶' : '⏸';
  });
  el.btnQuiz.addEventListener('click', openQuiz);
  el.btnMission.addEventListener('click', toggleMission);
  el.btnMissionClose.addEventListener('click', stopMission);
  el.btnMissionSkip.addEventListener('click', () => {
    state.missionStreak = 0;
    advanceMission(true);
  });
  el.btnMissionHint.addEventListener('click', showMissionHint);
  el.btnMeteors.addEventListener('click', () => {
    renderer.triggerMeteorShower(28);
    spatialAudio.playTourStep();
    showToast('☄ Chuva de 28 meteoros lançada!');
  });
  el.btnCompareSizes.addEventListener('click', () => {
    state.compareSizes = !state.compareSizes;
    el.btnCompareSizes.classList.toggle('active', state.compareSizes);
    if (state.compareSizes) {
      stopTour();
      stopMission();
      setConstellationFocus(null);
      setSolarFocus(null);
      const layout = computeSizeCompareLayout();
      state.cam.yaw = 0.0;
      state.cam.pitch = layout.camPitch;
      state.cam.desiredDist = layout.camDistance;
      state.cam.distance = layout.camDistance;
      state.cam.target = { x: layout.midX, y: layout.yMid, z: 0 };
      showToast('Comparador ativo: todos os 9 corpos + limbo solar à escala!');
    } else {
      state.cam.desiredDist = 6.4;
      state.cam.target = { x: 0, y: 1.0, z: 0 };
      showToast('Regressado ao Orrey Kepleriano.');
    }
    spatialAudio.playSelect();
  });
  el.btnSolarPoster.addEventListener('click', () => {
    const snap = computeSolarSystemState(state.solarTime, 0, 1.05, state.ephemerisAngles);
    const dateLabel = state.ephemerisDate || 'Simulação Livre';
    const dataUrl = generateSolarPosterDataUrl(snap, { dateLabel, eventNote: ephemEventNote });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `aurora-poster-sistema-solar-${state.ephemerisDate || 'hoje'}.png`;
    a.click();
    spatialAudio.playShutter();
    showToast('Poster HD do Sistema Solar (1200×1600) descarregado!');
  });
  el.btnEphemResume.addEventListener('click', resumeFreeOrbit);
  el.inputEphemDate.addEventListener('change', () => {
    if (el.inputEphemDate.value) {
      applyEphemerisDate(el.inputEphemDate.value, 'custom');
    }
  });
  el.tabPlanets.addEventListener('click', () => setObsTab('planets'));
  el.tabConstellations.addEventListener('click', () => setObsTab('constellations'));

  el.slDepth3d.addEventListener('input', () => {
    const pct = Number(el.slDepth3d.value);
    state.constOpts.depth3D = pct / 100;
    el.valDepth3d.textContent = `${pct}%`;
  });

  el.btnConstShow.addEventListener('click', () => {
    state.constOpts.show = !state.constOpts.show;
    el.btnConstShow.classList.toggle('active', state.constOpts.show);
  });

  el.btnConstArt.addEventListener('click', () => {
    state.constOpts.showArt = !state.constOpts.showArt;
    el.btnConstArt.classList.toggle('active', state.constOpts.showArt);
  });

  el.btnConstLines.addEventListener('click', () => {
    state.constOpts.showLines = !state.constOpts.showLines;
    el.btnConstLines.classList.toggle('active', state.constOpts.showLines);
  });

  el.btnCinema.addEventListener('click', () => {
    state.cinema = !state.cinema;
    el.btnCinema.classList.toggle('active', state.cinema);
    updateTelemetry();
    showToast(state.cinema ? 'Modo Cinema ativo: órbita automática.' : 'Modo Cinema desligado.');
  });

  document.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.mood = btn.dataset.mood;
      updateTelemetry();
      spatialAudio.playSelect();
      await api.saveSettings({ mood: state.mood });
    });
  });

  el.btnAmbience.addEventListener('click', () => {
    state.ambience = !state.ambience;
    el.btnAmbience.classList.toggle('active', state.ambience);
    spatialAudio.toggleAmbience(state.ambience);
    showToast(state.ambience ? 'Som ambiente espacial ligado.' : 'Som ambiente desligado.');
  });

  el.btnHands.addEventListener('click', toggleHands);
  el.btnCamera.addEventListener('click', toggleCamera);
  el.btnGyro.addEventListener('click', toggleGyro);

  el.btnMarker.addEventListener('click', () => {
    el.modalMarker.hidden = false;
  });

  el.btnGallery.addEventListener('click', () => {
    renderGallery();
    el.modalGallery.hidden = false;
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.close);
      if (target) target.hidden = true;
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) backdrop.hidden = true;
    });
  });

  el.btnDownloadMarker.addEventListener('click', () => {
    const svgText = el.fiducialSvg.outerHTML;
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aurora-ar-marcador-042.svg';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Marcador fiducial SVG descarregado.');
  });

  el.btnToggleInspector.addEventListener('click', () => {
    const collapsed = el.inspector.classList.toggle('collapsed');
    state.inspectorCollapsed = collapsed;
    el.btnToggleInspector.textContent = collapsed ? '+' : '−';
  });

  document.querySelectorAll('[data-tool]').forEach((btn) => {
    if (!btn.dataset.tool) return;
    btn.addEventListener('click', () => setTool(btn.dataset.tool));
  });

  document.querySelectorAll('[data-model]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modelId = btn.dataset.model;
      setActiveModel(modelId);
      const selected = getSelectedAnchor();
      if (state.tool === 'orbit' && selected) {
        const meta = MODEL_CATALOG.find((m) => m.id === modelId);
        selected.model = modelId;
        selected.label = meta ? meta.label : modelId;
        selected.bornAt = performance.now() * 0.001;
        glEngine.triggerBurst(selected.x, selected.y, selected.z, meta?.accent || '#22d3ee');
        syncInspector();
        scheduleAnchorPersist(selected);
        spatialAudio.playPlace();
        showToast(`Âncora materializada: ${selected.label}.`);
      }
    });
  });

  el.inspLabel.addEventListener('input', () => {
    const anchor = getSelectedAnchor();
    if (!anchor) return;
    anchor.label = el.inspLabel.value.slice(0, 48);
    el.inspTitle.textContent = anchor.label || 'Âncora AR';
    scheduleAnchorPersist(anchor);
  });

  document.querySelectorAll('[data-render]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const anchor = getSelectedAnchor();
      if (!anchor) return;
      anchor.mode = btn.dataset.render;
      if (anchor.mode === 'exploded' && (anchor.explode || 0) < 0.7) {
        anchor.explode = 0.8;
      } else if (anchor.mode === 'solid' && anchor.explode > 0.75) {
        anchor.explode = 0;
      }
      syncInspector();
      scheduleAnchorPersist(anchor);
      spatialAudio.playSelect();
    });
  });

  el.slScale.addEventListener('input', () => {
    const anchor = getSelectedAnchor();
    if (!anchor) return;
    anchor.scale = Number(el.slScale.value);
    el.valScale.textContent = `${anchor.scale.toFixed(2)}×`;
    scheduleAnchorPersist(anchor);
  });

  el.slRot.addEventListener('input', () => {
    const anchor = getSelectedAnchor();
    if (!anchor) return;
    const deg = Number(el.slRot.value);
    anchor.rotY = (deg * Math.PI) / 180;
    el.valRot.textContent = `${deg}°`;
    scheduleAnchorPersist(anchor);
  });

  el.slExplode.addEventListener('input', () => {
    const anchor = getSelectedAnchor();
    if (!anchor) return;
    const pct = Number(el.slExplode.value);
    anchor.explode = pct / 100;
    el.valExplode.textContent = `${pct}%`;
    scheduleAnchorPersist(anchor);
  });

  el.btnCallouts.addEventListener('click', () => {
    state.showCallouts = !state.showCallouts;
    el.btnCallouts.classList.toggle('active', state.showCallouts);
  });

  el.btnGrid.addEventListener('click', () => {
    state.showGrid = !state.showGrid;
    el.btnGrid.classList.toggle('active', state.showGrid);
  });

  el.btnPause.addEventListener('click', () => {
    state.paused = !state.paused;
    if (state.paused) {
      state.pausedTime = (performance.now() - startTime) * 0.001;
    }
    el.btnPause.classList.toggle('active', state.paused);
    el.btnPause.textContent = state.paused ? 'Retomar' : 'Pausar';
  });

  el.btnAudio.addEventListener('click', () => {
    spatialAudio.enabled = !spatialAudio.enabled;
    el.btnAudio.classList.toggle('active', spatialAudio.enabled);
  });

  el.btnResetCam.addEventListener('click', () => {
    state.compareSizes = false;
    el.btnCompareSizes.classList.remove('active');
    setSolarFocus(null);
    state.cam.yaw = 0.52;
    state.cam.pitch = 0.36;
    state.cam.distance = getSelectedAnchor()?.model === 'solar' ? 6.4 : 4.5;
    state.cam.desiredDist = state.cam.distance;
    state.cam.roll = 0;
    state.cam.target = { x: 0, y: getSelectedAnchor()?.model === 'solar' ? 1.0 : 0.72, z: 0 };
    state.gyroBase = null;
    showToast('Câmara centrada na vista geral.');
  });

  el.btnSolarWide.addEventListener('click', () => {
    stopTour();
    state.compareSizes = false;
    el.btnCompareSizes.classList.remove('active');
    setConstellationFocus(null);
    setSolarFocus(null);
    state.cam.desiredDist = 6.4;
    state.cam.target = { x: 0, y: 1.0, z: 0 };
    spatialAudio.playSelect();
  });

  el.slSpeed.addEventListener('input', () => {
    state.solarSpeed = Number(el.slSpeed.value);
    el.valSpeed.textContent = `${state.solarSpeed.toFixed(1)}×`;
  });

  const bindSolarToggle = (btn, key) => {
    btn.addEventListener('click', () => {
      state.solarOpts[key] = !state.solarOpts[key];
      btn.classList.toggle('active', state.solarOpts[key]);
      spatialAudio.playSelect();
    });
  };
  bindSolarToggle(el.btnOptOrbits, 'showOrbits');
  bindSolarToggle(el.btnOptBelts, 'showBelts');
  bindSolarToggle(el.btnOptMoons, 'showMoons');
  bindSolarToggle(el.btnOptComets, 'showComets');
  bindSolarToggle(el.btnOptGravity, 'gravityWell');
  bindSolarToggle(el.btnOptHelio, 'showHeliosphere');

  el.btnDeleteAnchor.addEventListener('click', async () => {
    const anchor = getSelectedAnchor();
    if (!anchor) return;
    await api.deleteAnchor(anchor.id);
    state.anchors = state.anchors.filter((a) => a.id !== anchor.id);
    state.selectedId = state.anchors[0]?.id || null;
    syncInspector();
    updateTelemetry();
    spatialAudio.playDelete();
    showToast('Âncora removida.');
  });

  el.btnClearRuler.addEventListener('click', async () => {
    await api.clearMeasurements();
    state.measurements = [];
    state.rulerPending = null;
    updateTelemetry();
    showToast('Medições limpas.');
  });

  el.btnCapture.addEventListener('click', async () => {
    const label = getSelectedAnchor()?.label || 'Cena Espacial';
    const dataUrl = glEngine.ready
      ? glEngine.captureSnapshotDataUrl(el.canvas, state.cameraActive ? el.video : null, label)
      : renderer.captureSnapshotDataUrl(state.cameraActive ? el.video : null, label);
    spatialAudio.playShutter();
    const saved = await api.uploadSnapshot({
      dataUrl,
      label,
      mode: state.cameraActive ? 'camera' : 'studio'
    });
    state.snapshots.unshift(saved);
    updateTelemetry();

    // Download direto no dispositivo para uso imediato
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `aurora-ar-${Date.now()}.png`;
    a.click();
    showToast(saved.localOnly ? 'Captura PNG descarregada.' : 'Captura guardada na galeria e descarregada.');
  });

  // Gestos de rato/toque no canvas
  el.canvas.addEventListener('pointerdown', (ev) => {
    el.canvas.setPointerCapture(ev.pointerId);
    const p = getCanvasPoint(ev);
    pointer.pointers.set(ev.pointerId, p);
    if (pointer.pointers.size === 2) {
      const [a, b] = Array.from(pointer.pointers.values());
      pointer.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      pointer.mode = 'pinch';
      return;
    }

    pointer.down = true;
    pointer.moved = false;
    pointer.startX = p.x;
    pointer.startY = p.y;
    pointer.lastX = p.x;
    pointer.lastY = p.y;

    if (state.tool === 'orbit') {
      const hitId = renderer.pickAnchor(p.x, p.y);
      if (hitId && (ev.shiftKey || hitId === state.selectedId)) {
        pointer.mode = 'drag-anchor';
        pointer.dragAnchorId = hitId;
      } else {
        pointer.mode = 'orbit';
      }
    } else {
      pointer.mode = 'orbit';
    }
  });

  el.canvas.addEventListener('pointermove', (ev) => {
    const p = getCanvasPoint(ev);
    if (pointer.pointers.has(ev.pointerId)) {
      pointer.pointers.set(ev.pointerId, p);
    }

    if (lastCamMatrix) {
      state.reticle = screenRayToFloor(p.x, p.y, lastCamMatrix, 0, 6);
    }

    if (pointer.pointers.size === 2) {
      const [a, b] = Array.from(pointer.pointers.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pointer.pinchDist > 10) {
        const delta = pointer.pinchDist - dist;
        state.cam.distance = clamp(state.cam.distance + delta * 0.012, 0.48, 12.5);
        state.cam.desiredDist = state.cam.distance;
      }
      pointer.pinchDist = dist;
      return;
    }

    if (!pointer.down) return;
    const dx = p.x - pointer.lastX;
    const dy = p.y - pointer.lastY;
    pointer.lastX = p.x;
    pointer.lastY = p.y;

    if (Math.hypot(p.x - pointer.startX, p.y - pointer.startY) > 6) {
      pointer.moved = true;
    }

    if (pointer.mode === 'drag-anchor' && pointer.moved && lastCamMatrix) {
      const anchor = state.anchors.find((a) => a.id === pointer.dragAnchorId);
      const hit = screenRayToFloor(p.x, p.y, lastCamMatrix, 0, 5.5);
      if (anchor && hit) {
        anchor.x = Number(hit.x.toFixed(3));
        anchor.z = Number(hit.z.toFixed(3));
        scheduleAnchorPersist(anchor);
      }
      return;
    }

    if (state.tool === 'orbit' && !state.gyroActive) {
      if (state.cinema) {
        state.cinema = false;
        el.btnCinema.classList.remove('active');
        updateTelemetry();
      }
      state.cam.yaw -= dx * 0.0072;
      const minPitch = state.focusConstellationId ? -0.85 : 0.08;
      state.cam.pitch = clamp(state.cam.pitch + dy * 0.0062, minPitch, 1.35);
    }
  });

  const endPointer = async (ev) => {
    const p = getCanvasPoint(ev);
    pointer.pointers.delete(ev.pointerId);
    if (pointer.pointers.size > 0) return;

    const wasClick = pointer.down && !pointer.moved;
    pointer.down = false;
    pointer.mode = null;
    pointer.dragAnchorId = null;

    if (!wasClick || !lastCamMatrix) return;

    if (state.tool === 'place') {
      const hit = screenRayToFloor(p.x, p.y, lastCamMatrix, 0, 5.5);
      if (!hit) {
        showToast('Aponte para o plano da grelha para posicionar a âncora.');
        return;
      }
      const meta = MODEL_CATALOG.find((m) => m.id === state.activeModel);
      const created = await api.createAnchor({
        model: state.activeModel,
        label: meta ? meta.label : state.activeModel,
        x: Number(hit.x.toFixed(3)),
        y: 0,
        z: Number(hit.z.toFixed(3)),
        scale: 0.9,
        rotY: 0,
        explode: 0,
        mode: 'solid'
      });
      created.bornAt = performance.now() * 0.001;
      glEngine.triggerBurst(created.x, created.y, created.z, meta?.accent || '#22d3ee');
      state.anchors.push(created);
      state.selectedId = created.id;
      syncInspector();
      updateTelemetry();
      spatialAudio.playPlace();
      showToast(`${created.label} ancorado em (${created.x.toFixed(1)} m, ${created.z.toFixed(1)} m).`);
      return;
    }

    if (state.tool === 'ruler') {
      const hit = screenRayToFloor(p.x, p.y, lastCamMatrix, 0, 6);
      if (!hit) {
        showToast('Toque dentro da grelha espacial para marcar o ponto.');
        return;
      }
      if (!state.rulerPending) {
        state.rulerPending = { x: hit.x, y: 0, z: hit.z };
        spatialAudio.playMeasure();
        updateTelemetry();
        showToast('Ponto A fixado. Clique no Ponto B para medir.');
      } else {
        const dist = Math.hypot(hit.x - state.rulerPending.x, hit.z - state.rulerPending.z);
        if (dist < 0.04) {
          showToast('Escolha um segundo ponto mais afastado.');
          return;
        }
        const saved = await api.saveMeasurement({
          a: state.rulerPending,
          b: { x: hit.x, y: 0, z: hit.z }
        });
        state.measurements.push(saved);
        state.rulerPending = null;
        spatialAudio.playMeasure();
        updateTelemetry();
        showToast(`Distância medida: ${saved.distanceMeters >= 1 ? `${saved.distanceMeters.toFixed(2)} m` : `${Math.round(saved.distanceMeters * 100)} cm`}`);
      }
      return;
    }

    // Na Missão Caça ao Céu: cliques nas estrelas ou planetas pontuam!
    if (state.missionActive) {
      const hitStar = state.focusConstellationId ? renderer.pickStageStar(p.x, p.y) : null;
      if (hitStar) {
        checkMissionAttempt('star', hitStar.id, hitStar.name, p.x, p.y);
        return;
      }
      const hitBody = !state.focusConstellationId ? pickNearestSolarBody(p.x, p.y) : null;
      if (hitBody) {
        checkMissionAttempt('planet', hitBody.id, hitBody.name, p.x, p.y);
        return;
      }
    }

    const hitId = renderer.pickAnchor(p.x, p.y);
    if (hitId) {
      state.selectedId = hitId;
      const anchor = getSelectedAnchor();
      if (anchor) setActiveModel(anchor.model);
      syncInspector();
      spatialAudio.playSelect();
    }
  };

  el.canvas.addEventListener('pointerup', endPointer);
  el.canvas.addEventListener('pointercancel', endPointer);

  el.canvas.addEventListener(
    'wheel',
    (ev) => {
      ev.preventDefault();
      state.cam.distance = clamp(state.cam.distance + ev.deltaY * 0.0028, 0.48, 12.5);
      state.cam.desiredDist = state.cam.distance;
    },
    { passive: false }
  );

  window.addEventListener('keydown', (ev) => {
    const typing = document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA';
    if (ev.key === 'Escape') {
      el.modalMarker.hidden = true;
      el.modalGallery.hidden = true;
      el.modalQuiz.hidden = true;
      stopTour();
      stopMission();
      if (state.focusConstellationId) setConstellationFocus(null);
      if (state.focusBodyId) {
        setSolarFocus(null);
      }
      if (state.rulerPending) {
        state.rulerPending = null;
        updateTelemetry();
      }
      return;
    }
    if (typing) return;
    if (state.tourActive && ev.key === 'ArrowRight') {
      applyTourStop(state.tourIndex + 1);
      return;
    }
    if (state.tourActive && ev.key === 'ArrowLeft') {
      applyTourStop(state.tourIndex - 1);
      return;
    }
    if (ev.key === 'r' || ev.key === 'R') {
      el.btnResetCam.click();
    } else if (ev.key === ' ') {
      ev.preventDefault();
      el.btnPause.click();
    } else if (ev.key === 'Delete') {
      if (state.anchors.length > 1 && getSelectedAnchor()) {
        el.btnDeleteAnchor.click();
      } else if (state.anchors.length === 1) {
        showToast('Usa o botão "Remover" no inspetor se quiseres apagar a única âncora.');
      }
    } else if (['1', '2', '3', '4'].includes(ev.key)) {
      const target = MODEL_CATALOG[Number(ev.key) - 1];
      if (target) setActiveModel(target.id);
    }
  });

  // Pausa automática suave do Tour ao mudar de separador para não perder paragens
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.tourActive && !state.tourPaused) {
      state.tourPaused = true;
      el.btnTourPause.textContent = '▶';
    }
  });
}

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastFrameMs) * 0.001));
  lastFrameMs = now;
  const t = (now - startTime) * 0.001;

  if (!state.paused) {
    state.solarTime += dt * state.solarSpeed;
  }

  // Diretor cinematográfico do Tour Guiado (barra de progresso, órbita suave e efeito 3D em Órion!)
  if (state.tourActive && !state.tourPaused) {
    const stop = TOUR_STOPS[state.tourIndex];
    const dur = stop.duration || 6.2;
    state.tourElapsed += dt;
    const progress = Math.min(1, state.tourElapsed / dur);
    el.tourProgressFill.style.width = `${(progress * 100).toFixed(1)}%`;

    if (!pointer.down) {
      if (stop.kind === 'planet') {
        state.cam.yaw += dt * 0.36;
        state.cam.pitch = 0.22 + Math.sin(progress * Math.PI) * 0.16;
      } else if (stop.animateDepth) {
        // 0–30%: mostra Órion nítido face-on; 30–78%: revela Profundidade 3D em anos-luz reais!
        const raw = Math.max(0, Math.min(1, (progress - 0.30) / 0.48));
        const eased = raw * raw * (3 - 2 * raw);
        state.constOpts.depth3D = eased;
        el.slDepth3d.value = String(Math.round(eased * 100));
        el.valDepth3d.textContent = `${Math.round(eased * 100)}%`;
        state.cam.yaw = eased * 0.72;
        state.cam.pitch = 0.04 + eased * 0.14;
        state.cam.desiredDist = 4.65 + eased * 0.65;
      } else {
        state.cam.yaw = Math.sin(progress * Math.PI * 2) * 0.12;
        state.cam.pitch = 0.04 + Math.sin(progress * Math.PI) * 0.05;
      }
    }

    if (state.tourElapsed >= dur) {
      applyTourStop(state.tourIndex + 1);
    }
  }

  // Tracking suave da câmara ao corpo celeste OU ao Palco 3D face-on da constelação
  const trackedBody = state.focusBodyId ? lastSolarMap[state.focusBodyId] : null;
  if (state.focusConstellationId) {
    const lerpT = 1 - Math.exp(-dt * 5.0);
    state.cam.target.x += (0 - state.cam.target.x) * lerpT;
    state.cam.target.y += (1.35 - state.cam.target.y) * lerpT;
    state.cam.target.z += (0 - state.cam.target.z) * lerpT;
    if (!pointer.down) {
      state.cam.distance += (state.cam.desiredDist - state.cam.distance) * lerpT;
    }
  } else if (trackedBody?.worldPos) {
    const lerpT = 1 - Math.exp(-dt * 5.2);
    state.cam.target.x += (trackedBody.worldPos.x - state.cam.target.x) * lerpT;
    state.cam.target.y += (trackedBody.worldPos.y - state.cam.target.y) * lerpT;
    state.cam.target.z += (trackedBody.worldPos.z - state.cam.target.z) * lerpT;
    state.cam.distance += (state.cam.desiredDist - state.cam.distance) * lerpT;
  } else if (getSelectedAnchor()?.model === 'solar' && !state.compareSizes) {
    const anchor = getSelectedAnchor();
    const lerpT = 1 - Math.exp(-dt * 3.8);
    state.cam.target.x += (anchor.x - state.cam.target.x) * lerpT;
    state.cam.target.y += ((anchor.y + 1.0) - state.cam.target.y) * lerpT;
    state.cam.target.z += (anchor.z - state.cam.target.z) * lerpT;
    if (!pointer.down) {
      state.cam.distance += (state.cam.desiredDist - state.cam.distance) * lerpT * 0.5;
    }
  }

  if (state.cinema && !state.gyroActive && !pointer.down) {
    state.cam.yaw += 0.0038;
    state.cam.pitch = 0.36 + Math.sin(t * 0.34) * 0.16;
    if (!state.focusBodyId) {
      state.cam.desiredDist = 6.2 + Math.sin(t * 0.22) * 0.7;
    }
  }

  // Rastreamento de mãos em tempo real — "Rato no Ar" completo (UI + sliders + planetas + órbita)
  if (state.handsActive) {
    const activeVid = state.cameraActive ? el.video : el.handsPipVideo;
    const hr = handTracker.detect(activeVid, now);
    state.handResult = hr;
    processHandAirMouse(hr);
  } else {
    state.handResult = null;
  }

  lastCamMatrix = createOrbitCamera({
    target: state.cam.target,
    distance: state.cam.distance,
    yaw: state.cam.yaw,
    pitch: state.cam.pitch,
    roll: state.cam.roll,
    fovDeg: state.cam.fovDeg,
    width: renderer.width,
    height: renderer.height
  });

  if (glEngine.ready) {
    const probe = state.cameraActive ? lightProbe.sample(el.video, now) : null;
    if (probe) {
      const [r, g, b] = probe.color.map((v) => Math.round(clamp(v * 255, 0, 255)));
      el.probeSwatch.style.background = `rgb(${r},${g},${b})`;
    }
    const result = glEngine.render(state, lastCamMatrix, t, probe);
    lastSolarMap = result.solarBodiesMap || {};
    lastConstMap = result.constellationMap || {};
    state.missionHintPlanetPos = state.missionActive && state.missionHintPlanetId
      ? (lastSolarMap[state.missionHintPlanetId]?.worldPos || null)
      : null;
    renderer.renderOverlay(state, lastCamMatrix, t, result.callouts || [], dt);
  } else {
    renderer.render(state, lastCamMatrix, t, dt);
  }

  fpsFrames += 1;
  if (now - fpsLastCheck >= 600) {
    const fps = Math.round((fpsFrames * 1000) / (now - fpsLastCheck));
    el.telFps.textContent = `${fps} FPS`;
    fpsFrames = 0;
    fpsLastCheck = now;
  }

  requestAnimationFrame(frame);
}

async function init() {
  glEngine.resize();
  renderer.resize();
  renderSolarChips();
  renderConstellationChips();
  renderTourDots();
  renderEphemerisPresets();
  bindEvents();

  const { state: loaded, online } = await api.loadState();
  state.online = online;
  state.anchors = (loaded.anchors || []).map((a) => ({ ...a, bornAt: performance.now() * 0.001 }));
  state.measurements = loaded.measurements || [];
  state.snapshots = loaded.snapshots || [];
  if (loaded.settings?.mood && ['cosmos', 'cyber', 'aurora'].includes(loaded.settings.mood)) {
    state.mood = loaded.settings.mood;
  }

  if (!state.anchors.length) {
    // Corrige bug de âncora fantasma: persiste a âncora inicial no servidor / localStorage
    const defaultPayload = {
      model: 'solar',
      label: 'Observatório Solar',
      x: 0,
      y: 0,
      z: 0,
      scale: 1,
      rotY: 0.35,
      explode: 0,
      mode: 'solid'
    };
    let created = defaultPayload;
    try {
      created = await api.createAnchor(defaultPayload);
    } catch {
      created = { ...defaultPayload, id: 'anc_solar_default' };
    }
    state.anchors.push({ ...created, bornAt: performance.now() * 0.001 });
  }
  // Leve abertura cinematográfica no primeiro carregamento
  if (glEngine.ready) {
    glEngine.triggerBurst(state.anchors[0].x, state.anchors[0].y, state.anchors[0].z, '#22d3ee');
  }
  state.selectedId = state.anchors[0].id;
  setActiveModel(state.anchors[0].model);
  syncInspector();
  updateTelemetry();

  if (window.innerWidth <= 760) {
    el.inspector.classList.add('collapsed');
    state.inspectorCollapsed = true;
    el.btnToggleInspector.textContent = '+';
  }

  requestAnimationFrame(frame);
}

init();
