// Motor WebGL2 cinematográfico zero-dependências para AURORA AR Studio v2.0.
// Inclui: sky dome aurora, PBR procedural, 4 cenas de alta densidade,
// cinto de asteroides, bio-partículas, beam de materialização e Bloom multi-pass ACES.

import {
  hexToRgbNorm,
  mat3NormalFromMat4,
  mat4FromBasis,
  mat4Multiply,
  mat4Perspective,
  mat4TRS
} from './gl-math.js';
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
} from './gl-meshes.js';
import { computeSolarSystemState, getOrbitalPointAtAngle } from './solar-system.js';
import { CONSTELLATIONS, computeConstellationWorld } from './constellations.js';
import { EPHEMERIS_ELEMENTS, computeSizeCompareLayout } from './ephemeris.js';
import {
  BLOOM_EXTRACT_FRAG,
  BLUR_FRAG,
  COMPOSITE_FRAG,
  FLOOR_FRAG,
  FLOOR_VERT,
  FULLSCREEN_VERT,
  GLOW_FRAG,
  GLOW_VERT,
  LINE_FRAG,
  LINE_VERT,
  PBR_FRAG,
  PBR_VERT,
  SKY_FRAG
} from './gl-shaders.js';

export const LIGHTING_MOODS = {
  cosmos: {
    id: 'cosmos',
    label: 'Noite Cósmica',
    zenith: [0.02, 0.04, 0.10],
    horizon: [0.06, 0.14, 0.26],
    accent: [0.16, 0.84, 1.0],
    fog: [0.03, 0.06, 0.13],
    lightDir: [0.55, 0.78, 0.42],
    lightColor: [1.18, 1.08, 0.96],
    ambient: [0.22, 0.30, 0.46],
    bloomStrength: 0.78
  },
  cyber: {
    id: 'cyber',
    label: 'Lab Ciano',
    zenith: [0.01, 0.05, 0.08],
    horizon: [0.03, 0.19, 0.26],
    accent: [0.12, 0.98, 0.84],
    fog: [0.02, 0.09, 0.13],
    lightDir: [-0.45, 0.82, 0.50],
    lightColor: [0.85, 1.15, 1.25],
    ambient: [0.18, 0.38, 0.46],
    bloomStrength: 0.86
  },
  aurora: {
    id: 'aurora',
    label: 'Aurora Dourada',
    zenith: [0.04, 0.03, 0.09],
    horizon: [0.20, 0.11, 0.16],
    accent: [1.0, 0.68, 0.24],
    fog: [0.08, 0.05, 0.10],
    lightDir: [0.68, 0.62, 0.36],
    lightColor: [1.38, 1.02, 0.68],
    ambient: [0.30, 0.24, 0.32],
    bloomStrength: 0.82
  }
};

function invertMat4(m) {
  const out = new Float32Array(16);
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
  const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
  const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
  const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (Math.abs(det) < 1e-10) return out;
  det = 1 / det;

  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${info}`);
  }
  return shader;
}

function createProgram(gl, vertSrc, fragSrc) {
  const program = gl.createProgram();
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Program link error: ${info}`);
  }
  return program;
}

function uploadMesh(gl, data) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const normBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  const uvBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.uvs, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return { vao, count: data.indices.length };
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class WebglArEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.ready = false;
    this.dpr = 1;
    this.width = 1280;
    this.height = 720;
    this.fboWidth = 0;
    this.fboHeight = 0;
    this.bloomEnabled = true;

    try {
      const gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        depth: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true
      });
      if (!gl) return;
      this.gl = gl;
      this.initResources();
      this.ready = true;
      canvas.addEventListener('webglcontextlost', (ev) => {
        ev.preventDefault();
        this.ready = false;
      });
      canvas.addEventListener('webglcontextrestored', () => {
        try {
          this.initResources();
          this.sceneFbo = null;
          this.bloomA = null;
          this.bloomB = null;
          this.fboWidth = 0;
          this.fboHeight = 0;
          this.resize();
          this.ready = true;
        } catch {
          this.ready = false;
        }
      });
    } catch (err) {
      console.warn('AURORA AR WebGL2 fallback para Canvas 2D:', err);
      this.ready = false;
    }
  }

  initResources() {
    const gl = this.gl;

    // Shaders & Programs
    this.progSky = createProgram(gl, FULLSCREEN_VERT, SKY_FRAG);
    this.progPbr = createProgram(gl, PBR_VERT, PBR_FRAG);
    this.progFloor = createProgram(gl, FLOOR_VERT, FLOOR_FRAG);
    this.progLine = createProgram(gl, LINE_VERT, LINE_FRAG);
    this.progGlow = createProgram(gl, GLOW_VERT, GLOW_FRAG);
    this.progExtract = createProgram(gl, FULLSCREEN_VERT, BLOOM_EXTRACT_FRAG);
    this.progBlur = createProgram(gl, FULLSCREEN_VERT, BLUR_FRAG);
    this.progComposite = createProgram(gl, FULLSCREEN_VERT, COMPOSITE_FRAG);

    this.uSky = this.getUniforms(this.progSky, ['uInvViewProj', 'uCamPos', 'uSkyZenith', 'uSkyHorizon', 'uAccent', 'uTime']);
    this.uPbr = this.getUniforms(this.progPbr, [
      'uViewProj', 'uModel', 'uNormalMat', 'uCamPos', 'uLightDir', 'uLightColor', 'uAmbientColor', 'uFogColor',
      'uTime', 'uCameraActive', 'uBaseColor', 'uColorB', 'uEmissive', 'uMetallic', 'uRoughness', 'uAlpha',
      'uMatType', 'uHoloMix', 'uBuildProgress', 'uSelected', 'uAnchorLocalY', 'uModelHeight',
      'uSunPos', 'uHasSunLight', 'uPlanetKind', 'uRingCenter', 'uRingPlanetRadius'
    ]);
    this.uFloor = this.getUniforms(this.progFloor, [
      'uViewProj', 'uCamPos', 'uAccent', 'uFogColor', 'uTime', 'uCameraActive', 'uShowGrid',
      'uGravityOn', 'uFloorFade', 'uWellCount', 'uWells', 'uShadowCount', 'uShadows'
    ]);
    this.uLine = this.getUniforms(this.progLine, ['uViewProj']);
    this.uGlow = this.getUniforms(this.progGlow, ['uViewProj', 'uProjScale']);
    this.uExtract = this.getUniforms(this.progExtract, ['uSceneTex', 'uThreshold']);
    this.uBlur = this.getUniforms(this.progBlur, ['uTex', 'uDir']);
    this.uComp = this.getUniforms(this.progComposite, ['uSceneTex', 'uBloomTex', 'uBloomStrength']);

    // VAO vazio para passes fullscreen
    this.emptyVao = gl.createVertexArray();

    // Malhas partilhadas de alta densidade
    this.meshes = {
      sphereHi: uploadMesh(gl, createSphereMesh(1, 28, 42)),
      sphereMid: uploadMesh(gl, createSphereMesh(1, 18, 28)),
      torusThin: uploadMesh(gl, createTorusMesh(1, 0.028, 64, 14)),
      torusBand: uploadMesh(gl, createTorusMesh(1, 0.052, 64, 16)),
      ringSaturn: uploadMesh(gl, createAnnulusMesh(1.38, 2.38, 72)),
      ringBase: uploadMesh(gl, createAnnulusMesh(0.76, 1.0, 56)),
      cyl: uploadMesh(gl, createCylinderMesh(1, 1, 1, 20)),
      cylTaper: uploadMesh(gl, createCylinderMesh(0.72, 1.0, 1, 24)),
      box: uploadMesh(gl, createBoxMesh(1, 1, 1)),
      ico: uploadMesh(gl, createIcosahedronMesh(1)),
      prominence: uploadMesh(gl, createProminenceArcMesh(0.24, 0.016, 26, 8)),
      helixA: uploadMesh(gl, createHelixTubeMesh({ phaseOffset: 0 })),
      helixB: uploadMesh(gl, createHelixTubeMesh({ phaseOffset: Math.PI })),
      floor: uploadMesh(gl, createSubdividedFloor(13.0, 68))
    };

    // Buffers dinâmicos de linhas e glow/partículas
    this.lineVao = gl.createVertexArray();
    this.lineBuf = gl.createBuffer();
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);

    this.glowVao = gl.createVertexArray();
    this.glowBuf = gl.createBuffer();
    gl.bindVertexArray(this.glowVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);

    // Sementes determinísticas: Cintura Principal (420), Cintura de Kuiper (320) e poeira espacial
    const rand = seededRand(42026);
    this.asteroids = Array.from({ length: 420 }, () => ({
      r: 1.50 + rand() * 0.24,
      angle: rand() * Math.PI * 2,
      yOff: (rand() - 0.5) * 0.11,
      speed: 0.20 + rand() * 0.14,
      size: 0.020 + rand() * 0.036,
      tint: 0.56 + rand() * 0.36
    }));
    this.kuiper = Array.from({ length: 320 }, () => ({
      r: 4.10 + rand() * 0.90,
      angle: rand() * Math.PI * 2,
      yOff: (rand() - 0.5) * 0.38,
      speed: 0.04 + rand() * 0.04,
      size: 0.024 + rand() * 0.040,
      tint: 0.65 + rand() * 0.35
    }));
    this.ambientDust = Array.from({ length: 160 }, () => ({
      x: (rand() - 0.5) * 14,
      y: 0.25 + rand() * 4.5,
      z: (rand() - 0.5) * 14,
      phase: rand() * Math.PI * 2,
      size: 0.03 + rand() * 0.06,
      hue: rand()
    }));
    this.bursts = [];
  }

  getUniforms(prog, names) {
    const map = {};
    for (const n of names) {
      map[n] = this.gl.getUniformLocation(prog, n) || this.gl.getUniformLocation(prog, `${n}[0]`);
    }
    return map;
  }

  triggerBurst(x, y, z, colorHex = '#22d3ee') {
    const rgb = hexToRgbNorm(colorHex);
    const rand = seededRand(Math.floor(performance.now() * 100));
    const particles = Array.from({ length: 34 }, () => {
      const a = rand() * Math.PI * 2;
      const spd = 0.65 + rand() * 1.4;
      return {
        vx: Math.cos(a) * spd,
        vy: 0.4 + rand() * 1.35,
        vz: Math.sin(a) * spd,
        size: 0.05 + rand() * 0.08
      };
    });
    this.bursts.push({ x, y: y + 0.08, z, rgb, bornAt: performance.now() * 0.001, particles });
  }

  createFbo(width, height) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    const depthBuf = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuf);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuf);

    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return ok ? { fbo, tex, depthBuf, width, height } : null;
  }

  deleteFbo(target) {
    if (!target) return;
    const gl = this.gl;
    gl.deleteFramebuffer(target.fbo);
    gl.deleteTexture(target.tex);
    gl.deleteRenderbuffer(target.depthBuf);
  }

  ensureFbos(w, h) {
    if (this.fboWidth === w && this.fboHeight === h && this.sceneFbo) return;
    this.deleteFbo(this.sceneFbo);
    this.deleteFbo(this.bloomA);
    this.deleteFbo(this.bloomB);
    this.fboWidth = w;
    this.fboHeight = h;
    const bw = Math.max(2, Math.floor(w * 0.5));
    const bh = Math.max(2, Math.floor(h * 0.5));
    this.sceneFbo = this.createFbo(w, h);
    this.bloomA = this.createFbo(bw, bh);
    this.bloomB = this.createFbo(bw, bh);
    this.bloomEnabled = Boolean(this.sceneFbo && this.bloomA && this.bloomB);
  }

  resize() {
    if (!this.ready) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const pxW = Math.max(2, Math.round(width * dpr));
    const pxH = Math.max(2, Math.round(height * dpr));
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
    this.dpr = dpr;
    this.width = width;
    this.height = height;
    this.ensureFbos(pxW, pxH);
  }

  render(state, cam, time, envProbe = null) {
    if (!this.ready) return [];
    const gl = this.gl;
    const mood = LIGHTING_MOODS[state.mood] || LIGHTING_MOODS.cosmos;
    const useBloom = this.bloomEnabled && !state.cameraActive;

    const aspect = this.width / Math.max(this.height, 1);
    const proj = mat4Perspective((cam.fovDeg || 52) * Math.PI / 180, aspect, 0.12, 48);
    const view = mat4FromBasis(cam);
    const viewProj = mat4Multiply(proj, view);
    const invViewProj = invertMat4(viewProj);

    const ambientCol = envProbe?.color || mood.ambient;
    const lightCol = envProbe
      ? [
        mood.lightColor[0] * (0.65 + envProbe.luminance * 0.65),
        mood.lightColor[1] * (0.65 + envProbe.luminance * 0.65),
        mood.lightColor[2] * (0.65 + envProbe.luminance * 0.65)
      ]
      : mood.lightColor;

    // 1. Coleta draw calls, linhas orbitais, partículas/coronas e callouts 3D
    const opaqueQueue = [];
    const transQueue = [];
    const lineVerts = [];
    const glowVerts = [];
    const callouts = [];
    const solarBodiesMap = {};
    const constellationMap = {};
    let gravityWells = [];

    const baseTime = state.paused ? state.pausedTime : time;
    const solarTime = state.solarTime ?? baseTime;
    const nowWall = performance.now() * 0.001;
    const solarOpts = state.solarOpts || {
      showOrbits: true,
      showBelts: true,
      showMoons: true,
      showComets: true,
      gravityWell: true,
      showHeliosphere: false
    };
    const constOpts = state.constOpts || {
      show: true,
      showLines: true,
      showArt: true,
      depth3D: 0
    };
    const isConstStage = Boolean(state.focusConstellationId);

    if (!isConstStage) {
      for (const anchor of state.anchors) {
        const bornAt = anchor.bornAt || 0;
        const buildRaw = bornAt > 0 ? Math.min(1, Math.max(0, (nowWall - bornAt) / 0.85)) : 1;
        // Spring settle leve na escala quando a âncora nasce
        const spring = buildRaw < 1 ? 0.82 + 0.18 * (1 - Math.pow(1 - buildRaw, 3)) + Math.sin(buildRaw * Math.PI) * 0.06 : 1;
        const effectiveMode = anchor.mode || 'solid';
        const holoMix = effectiveMode === 'hologram' ? 1.0 : 0.0;
        const explode = effectiveMode === 'exploded' ? Math.max(0.76, anchor.explode || 0) : (anchor.explode || 0);
        const isSel = state.selectedId === anchor.id ? 1.0 : 0.0;
        const anchorMat = mat4TRS(anchor.x, anchor.y, anchor.z, 0, anchor.rotY || 0, 0, anchor.scale * spring);

        const ctx = {
          anchorMat,
          anchor,
          simTime: anchor.model === 'solar' ? solarTime : baseTime,
          explode,
          holoMix,
          buildProgress: buildRaw,
          isSel,
          solarOpts,
          compareSizes: Boolean(state.compareSizes),
          ephemerisAngles: state.ephemerisAngles || null,
          hideLabels: Boolean(state.missionActive),
          opaqueQueue,
          transQueue,
          lineVerts,
          glowVerts,
          callouts: state.showCallouts && (isSel > 0.5 || state.anchors.length === 1) ? callouts : null,
          focusBodyId: state.focusBodyId || null,
          solarBodiesMap: isSel > 0.5 || state.anchors.length === 1 ? solarBodiesMap : null
        };

        if (anchor.model === 'dna') this.buildDna(ctx);
        else if (anchor.model === 'pavilion') this.buildPavilion(ctx);
        else if (anchor.model === 'crystal') this.buildDysonArmillary(ctx);
        else {
          const wells = this.buildSolar(ctx);
          if (isSel > 0.5 || !gravityWells.length) gravityWells = wells;
        }
      }
    }

    // Esfera Celeste 3D no fundo (quando NÃO estamos no Palco focado de constelação)
    if (constOpts.show && !state.cameraActive && !isConstStage) {
      const skyCenter = { x: 0, y: 1.05, z: 0 };
      const skyCallouts = this.buildConstellations({
        center: skyCenter,
        time,
        depth3D: constOpts.depth3D || 0,
        showLines: constOpts.showLines !== false,
        focusId: null,
        showCallouts: state.showCallouts,
        lineVerts,
        glowVerts,
        constellationMap
      });
      if (state.showCallouts && skyCallouts.length && callouts.length < 4) {
        callouts.push(...skyCallouts.slice(0, 2));
      }
    }

    // Poeira espacial de estúdio (parallax suave)
    if (!state.cameraActive) {
      for (const d of this.ambientDust) {
        const y = 0.25 + ((d.y + time * 0.05) % 3.8);
        const col = d.hue > 0.5 ? mood.accent : [0.75, 0.86, 1.0];
        const a = 0.22 + 0.14 * Math.sin(time * 1.4 + d.phase);
        glowVerts.push(d.x, y, d.z, d.size, col[0], col[1], col[2], a);
      }
    }

    // Shockwave bursts ao ancorar objetos
    const aliveBursts = [];
    for (const b of this.bursts) {
      const age = nowWall - b.bornAt;
      if (age > 1.2) continue;
      aliveBursts.push(b);
      const fade = Math.pow(1 - age / 1.2, 1.8);
      for (const p of b.particles) {
        const px = b.x + p.vx * age;
        const py = Math.max(0.03, b.y + p.vy * age - 0.9 * age * age);
        const pz = b.z + p.vz * age;
        glowVerts.push(px, py, pz, p.size * (0.6 + fade * 0.7), b.rgb[0], b.rgb[1], b.rgb[2], fade * 0.9);
      }
    }
    this.bursts = aliveBursts;

    // 2. Render target principal (FBO com bloom ou default framebuffer transparente)
    gl.bindFramebuffer(gl.FRAMEBUFFER, useBloom ? this.sceneFbo.fbo : null);
    gl.viewport(0, 0, useBloom ? this.fboWidth : this.canvas.width, useBloom ? this.fboHeight : this.canvas.height);
    gl.clearColor(0, 0, 0, state.cameraActive ? 0 : 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Sky dome apenas no modo estúdio
    if (!state.cameraActive) {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(this.progSky);
      gl.uniformMatrix4fv(this.uSky.uInvViewProj, false, invViewProj);
      gl.uniform3f(this.uSky.uCamPos, cam.pos.x, cam.pos.y, cam.pos.z);
      gl.uniform3fv(this.uSky.uSkyZenith, mood.zenith);
      gl.uniform3fv(this.uSky.uSkyHorizon, mood.horizon);
      gl.uniform3fv(this.uSky.uAccent, mood.accent);
      gl.uniform1f(this.uSky.uTime, time);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Plano do chão infinito com grelha anti-aliased e sombras de contacto
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.progFloor);
    gl.uniformMatrix4fv(this.uFloor.uViewProj, false, viewProj);
    gl.uniform3f(this.uFloor.uCamPos, cam.pos.x, cam.pos.y, cam.pos.z);
    gl.uniform3fv(this.uFloor.uAccent, mood.accent);
    gl.uniform3fv(this.uFloor.uFogColor, mood.fog);
    gl.uniform1f(this.uFloor.uTime, time);
    gl.uniform1f(this.uFloor.uCameraActive, state.cameraActive ? 1 : 0);
    gl.uniform1f(this.uFloor.uShowGrid, state.showGrid ? 1 : 0);
    const useGravity = !state.compareSizes && solarOpts.gravityWell && gravityWells.length > 0;
    gl.uniform1f(this.uFloor.uGravityOn, useGravity ? 1 : 0);
    gl.uniform1f(this.uFloor.uFloorFade, isConstStage ? 0.0 : (state.compareSizes ? 0.16 : 1.0));
    const wellCount = useGravity ? Math.min(6, gravityWells.length) : 0;
    const wellFlat = new Float32Array(24);
    for (let i = 0; i < wellCount; i += 1) {
      wellFlat[i * 4] = gravityWells[i].x;
      wellFlat[i * 4 + 1] = 0;
      wellFlat[i * 4 + 2] = gravityWells[i].z;
      wellFlat[i * 4 + 3] = gravityWells[i].strength;
    }
    gl.uniform1i(this.uFloor.uWellCount, wellCount);
    gl.uniform4fv(this.uFloor.uWells, wellFlat);
    const shadowCount = Math.min(8, state.anchors.length);
    const shadowFlat = new Float32Array(32);
    for (let i = 0; i < shadowCount; i += 1) {
      const a = state.anchors[i];
      shadowFlat[i * 4] = a.x;
      shadowFlat[i * 4 + 1] = 0;
      shadowFlat[i * 4 + 2] = a.z;
      shadowFlat[i * 4 + 3] = 0.78 * a.scale;
    }
    gl.uniform1i(this.uFloor.uShadowCount, shadowCount);
    gl.uniform4fv(this.uFloor.uShadows, shadowFlat);
    gl.bindVertexArray(this.meshes.floor.vao);
    gl.drawElements(gl.TRIANGLES, this.meshes.floor.count, gl.UNSIGNED_SHORT, 0);

    // Linhas orbitais
    if (lineVerts.length > 0) {
      gl.depthMask(false);
      gl.useProgram(this.progLine);
      gl.uniformMatrix4fv(this.uLine.uViewProj, false, viewProj);
      gl.bindVertexArray(this.lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineVerts), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.LINES, 0, lineVerts.length / 7);
    }

    // Objetos PBR opacos
    gl.useProgram(this.progPbr);
    gl.uniformMatrix4fv(this.uPbr.uViewProj, false, viewProj);
    gl.uniform3f(this.uPbr.uCamPos, cam.pos.x, cam.pos.y, cam.pos.z);
    gl.uniform3fv(this.uPbr.uLightDir, mood.lightDir);
    gl.uniform3fv(this.uPbr.uLightColor, lightCol);
    gl.uniform3fv(this.uPbr.uAmbientColor, ambientCol);
    gl.uniform3fv(this.uPbr.uFogColor, mood.fog);
    gl.uniform1f(this.uPbr.uTime, time);
    gl.uniform1f(this.uPbr.uCameraActive, state.cameraActive ? 1 : 0);

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    for (const d of opaqueQueue) {
      this.drawPbrItem(d);
    }

    // Objetos translúcidos (anéis de Saturno, vidro, modo Holograma/Raio-X)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    // Ordena do mais distante ao mais próximo pela posição do centro
    transQueue.sort((a, b) => this.depthDist(b.worldMat, cam.pos) - this.depthDist(a.worldMat, cam.pos));
    for (const d of transQueue) {
      this.drawPbrItem(d);
    }

    // Coronas volumétricas, asteroides brilhantes e partículas aditivas
    if (glowVerts.length > 0) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(this.progGlow);
      const vpH = useBloom ? this.fboHeight : this.canvas.height;
      const projScale = (vpH * 0.5) / Math.tan(((cam.fovDeg || 52) * Math.PI) / 360);
      gl.uniformMatrix4fv(this.uGlow.uViewProj, false, viewProj);
      gl.uniform1f(this.uGlow.uProjScale, projScale);
      gl.bindVertexArray(this.glowVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(glowVerts), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, glowVerts.length / 8);
    }

    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);

    // 3. Pós-processamento Bloom multi-pass + ACES Filmic
    if (useBloom) {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(this.emptyVao);

      // Extract brights -> bloomA
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
      gl.viewport(0, 0, this.bloomA.width, this.bloomA.height);
      gl.useProgram(this.progExtract);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.tex);
      gl.uniform1i(this.uExtract.uSceneTex, 0);
      gl.uniform1f(this.uExtract.uThreshold, 0.56);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Blur horizontal -> bloomB
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fbo);
      gl.useProgram(this.progBlur);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
      gl.uniform1i(this.uBlur.uTex, 0);
      gl.uniform2f(this.uBlur.uDir, 1.5 / this.bloomA.width, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Blur vertical -> bloomA
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomB.tex);
      gl.uniform2f(this.uBlur.uDir, 0, 1.5 / this.bloomA.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 2ª passagem suave para glow mais sedoso
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fbo);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
      gl.uniform2f(this.uBlur.uDir, 2.8 / this.bloomA.width, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomB.tex);
      gl.uniform2f(this.uBlur.uDir, 0, 2.8 / this.bloomA.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Composite para ecrã principal
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.progComposite);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.tex);
      gl.uniform1i(this.uComp.uSceneTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
      gl.uniform1i(this.uComp.uBloomTex, 1);
      gl.uniform1f(this.uComp.uBloomStrength, mood.bloomStrength);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.bindVertexArray(null);
    return { callouts, solarBodiesMap, constellationMap };
  }

  buildConstellations({ center, time, depth3D, showLines, focusId, showCallouts, lineVerts, glowVerts, constellationMap }) {
    const outCallouts = [];
    for (const c of CONSTELLATIONS) {
      const isFocus = focusId === c.id;
      const geo = computeConstellationWorld(c, {
        radius: 10.6,
        depthFactor: isFocus ? depth3D : depth3D * 0.35,
        center
      });
      constellationMap[c.id] = { data: c, geo };
      const accent = hexToRgbNorm(c.accent);
      const dim = focusId ? (isFocus ? 1.0 : 0.24) : 0.65;

      // Linhas de ligação da constelação
      if (showLines) {
        for (const e of geo.edges) {
          const alpha = (isFocus ? 0.92 : 0.34) * dim;
          lineVerts.push(e.a.pos.x, e.a.pos.y, e.a.pos.z, accent[0], accent[1], accent[2], alpha);
          lineVerts.push(e.b.pos.x, e.b.pos.y, e.b.pos.z, accent[0], accent[1], accent[2], alpha);
        }
      }

      // Quando Profundidade 3D > 0 na constelação focada, desenha raios de deslocamento real em anos-luz!
      if (isFocus && depth3D > 0.06) {
        for (const st of geo.stars) {
          lineVerts.push(st.flatPos.x, st.flatPos.y, st.flatPos.z, 1.0, 0.78, 0.32, 0.35 * depth3D);
          lineVerts.push(st.pos.x, st.pos.y, st.pos.z, 0.22, 0.88, 1.0, 0.65 * depth3D);
        }
      }

      // Estrelas reais com cor espectral (O/B/A/F/G/K/M) e tamanho por magnitude
      for (const st of geo.stars) {
        const magNorm = Math.max(0.1, Math.min(1.0, (4.8 - st.mag) / 4.8));
        const twinkle = 0.82 + 0.18 * Math.sin(time * 2.8 + st.ra * 4.3 + st.dec);
        const size = (0.14 + magNorm * 0.26) * (isFocus ? 1.38 : 0.95);
        glowVerts.push(st.pos.x, st.pos.y, st.pos.z, size, st.rgb[0], st.rgb[1], st.rgb[2], (0.55 + magNorm * 0.45) * dim * twinkle);
        if (magNorm > 0.55 || isFocus) {
          glowVerts.push(st.pos.x, st.pos.y, st.pos.z, size * 2.3, accent[0], accent[1], accent[2], 0.26 * dim * twinkle);
        }
      }

      // Objeto de céu profundo (M42 Nebulosa de Órion, M45 Plêiades, M31 Andrómeda)
      if (geo.deepSky) {
        const ds = geo.deepSky;
        const dsAlpha = (isFocus ? 0.62 : 0.24) * dim;
        glowVerts.push(ds.pos.x, ds.pos.y, ds.pos.z, ds.size * 1.4, ds.color[0], ds.color[1], ds.color[2], dsAlpha * 0.72);
        glowVerts.push(ds.pos.x, ds.pos.y, ds.pos.z, ds.size * 0.7, 1.0, 0.94, 1.0, dsAlpha * 0.45);
        if (showCallouts && isFocus) {
          outCallouts.push({ pos: ds.pos, title: ds.name, detail: `${ds.ly.toLocaleString('pt-PT')} anos-luz`, color: '#f0abfc' });
        }
      }

      // Etiquetas 3D das estrelas quando a constelação está focada
      if (showCallouts && isFocus) {
        const sorted = [...geo.stars].sort((a, b) => a.mag - b.mag).slice(0, 5);
        for (const st of sorted) {
          outCallouts.push({
            pos: st.pos,
            title: st.name,
            detail: `${st.ly.toLocaleString('pt-PT')} a.l. • Tipo ${st.spec}`,
            color: c.accent
          });
        }
      } else if (showCallouts && !focusId && (c.id === 'orion' || c.id === 'ursa_major' || c.id === 'crux')) {
        outCallouts.push({ pos: geo.centroid, title: c.name, detail: c.subtitle, color: c.accent });
      }
    }
    return outCallouts;
  }

  drawPbrItem(d) {
    const gl = this.gl;
    gl.uniformMatrix4fv(this.uPbr.uModel, false, d.worldMat);
    gl.uniformMatrix3fv(this.uPbr.uNormalMat, false, mat3NormalFromMat4(d.worldMat));
    gl.uniform3fv(this.uPbr.uBaseColor, d.color);
    gl.uniform3fv(this.uPbr.uColorB, d.colorB || d.color);
    gl.uniform3fv(this.uPbr.uEmissive, d.emissive || [0, 0, 0]);
    gl.uniform1f(this.uPbr.uMetallic, d.metallic ?? 0.15);
    gl.uniform1f(this.uPbr.uRoughness, d.roughness ?? 0.45);
    gl.uniform1f(this.uPbr.uAlpha, d.alpha ?? 1);
    gl.uniform1i(this.uPbr.uMatType, d.matType ?? 0);
    gl.uniform1f(this.uPbr.uHoloMix, d.holoMix ?? 0);
    gl.uniform1f(this.uPbr.uBuildProgress, d.buildProgress ?? 1);
    gl.uniform1f(this.uPbr.uSelected, d.isSel ?? 0);
    gl.uniform1f(this.uPbr.uAnchorLocalY, d.localY ?? 0.5);
    gl.uniform1f(this.uPbr.uModelHeight, d.modelHeight ?? 1.8);
    if (d.sunPos) {
      gl.uniform3f(this.uPbr.uSunPos, d.sunPos.x, d.sunPos.y, d.sunPos.z);
      gl.uniform1f(this.uPbr.uHasSunLight, 1.0);
    } else {
      gl.uniform3f(this.uPbr.uSunPos, 4, 8, 5);
      gl.uniform1f(this.uPbr.uHasSunLight, 0.0);
    }
    gl.uniform1i(this.uPbr.uPlanetKind, d.planetKind ?? 0);
    if (d.ringCenter) {
      gl.uniform3f(this.uPbr.uRingCenter, d.ringCenter.x, d.ringCenter.y, d.ringCenter.z);
      gl.uniform1f(this.uPbr.uRingPlanetRadius, d.ringPlanetRadius ?? 0);
    } else {
      gl.uniform3f(this.uPbr.uRingCenter, 0, 0, 0);
      gl.uniform1f(this.uPbr.uRingPlanetRadius, 0);
    }
    gl.bindVertexArray(d.mesh.vao);
    gl.drawElements(gl.TRIANGLES, d.mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  depthDist(m, camPos) {
    const dx = m[12] - camPos.x;
    const dy = m[13] - camPos.y;
    const dz = m[14] - camPos.z;
    return dx * dx + dy * dy + dz * dz;
  }

  pushMesh(ctx, mesh, localMat, opts) {
    const worldMat = mat4Multiply(ctx.anchorMat, localMat);
    const alpha = opts.alpha ?? 1;
    const item = {
      mesh,
      worldMat,
      localY: opts.localY ?? localMat[13],
      modelHeight: opts.modelHeight ?? 1.85,
      color: opts.color || [0.7, 0.8, 0.9],
      colorB: opts.colorB,
      emissive: opts.emissive,
      metallic: opts.metallic,
      roughness: opts.roughness,
      alpha,
      matType: opts.matType ?? 0,
      holoMix: ctx.holoMix,
      buildProgress: ctx.buildProgress,
      isSel: ctx.isSel,
      sunPos: opts.sunPos || null,
      planetKind: opts.planetKind ?? 0,
      ringCenter: opts.ringCenter || null,
      ringPlanetRadius: opts.ringPlanetRadius ?? 0
    };
    if (alpha < 0.98 || ctx.holoMix > 0.05 || opts.transparent) {
      ctx.transQueue.push(item);
    } else {
      ctx.opaqueQueue.push(item);
    }
  }

  transformPoint(mat, x, y, z) {
    return {
      x: mat[0] * x + mat[4] * y + mat[8] * z + mat[12],
      y: mat[1] * x + mat[5] * y + mat[9] * z + mat[13],
      z: mat[2] * x + mat[6] * y + mat[10] * z + mat[14]
    };
  }

  pushOrbit(ctx, cx, cy, cz, r, rgb, alpha = 0.42, segs = 72) {
    for (let i = 0; i < segs; i += 1) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = this.transformPoint(ctx.anchorMat, cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r);
      const p1 = this.transformPoint(ctx.anchorMat, cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r);
      ctx.lineVerts.push(p0.x, p0.y, p0.z, rgb[0], rgb[1], rgb[2], alpha);
      ctx.lineVerts.push(p1.x, p1.y, p1.z, rgb[0], rgb[1], rgb[2], alpha);
    }
  }

  pushGlow(ctx, lx, ly, lz, size, rgb, alpha = 0.8) {
    const p = this.transformPoint(ctx.anchorMat, lx, ly, lz);
    ctx.glowVerts.push(p.x, p.y, p.z, size * ctx.anchor.scale, rgb[0], rgb[1], rgb[2], alpha);
  }

  pushCallout(ctx, lx, ly, lz, title, detail, color) {
    if (!ctx.callouts) return;
    ctx.callouts.push({ pos: this.transformPoint(ctx.anchorMat, lx, ly, lz), title, detail, color });
  }

  // ---- CENA 1: Observatório Heliocêntrico + Comparador de Tamanhos (v8.0) ----
  buildSolar(ctx) {
    const t = ctx.simTime;
    const exp = ctx.explode;
    const opts = ctx.solarOpts;
    const centerY = 1.05 + exp * 0.12;
    const snap = computeSolarSystemState(t, exp, centerY, ctx.ephemerisAngles);

    if (ctx.compareSizes) {
      return this.buildSizeComparator(ctx, snap, t);
    }

    const sunWorld = this.transformPoint(ctx.anchorMat, 0, centerY, 0);

    // Pedestal metálico discreto apenas se Poço Gravitacional estiver desligado
    if (!opts.gravityWell) {
      this.pushMesh(ctx, this.meshes.cylTaper, mat4TRS(0, 0.025, 0, 0, 0, 0, 0.48, 0.05, 0.48), {
        color: [0.12, 0.17, 0.26], metallic: 0.85, roughness: 0.28, localY: 0.03
      });
      this.pushMesh(ctx, this.meshes.torusThin, mat4TRS(0, 0.055, 0, 0, t * 0.4, 0, 0.47, 0.47, 0.47), {
        color: [0.18, 0.86, 1.0], emissive: [0.12, 0.65, 1.0], localY: 0.05
      });
    }

    // Sol com shader de plasma turbulento + 4 arcos magnéticos de proeminência + corona dupla
    const sun = snap.lookup.sun;
    this.pushMesh(ctx, this.meshes.sphereHi, mat4TRS(0, centerY, 0, 0, sun.spin, 0, sun.radius), {
      matType: 1, color: sun.color, localY: centerY, modelHeight: 2.0
    });
    for (let i = 0; i < 4; i += 1) {
      const phi = i * Math.PI * 0.5 + t * 0.12;
      const tilt = (i % 2 === 0 ? 0.55 : -0.45);
      const pm = mat4TRS(
        Math.cos(phi) * (sun.radius * 0.88),
        centerY + Math.sin(i * 1.9 + t * 0.2) * 0.08,
        Math.sin(phi) * (sun.radius * 0.88),
        tilt,
        -phi,
        Math.PI * 0.5 - tilt * 0.4,
        0.58 + Math.sin(t * 1.5 + i) * 0.08
      );
      this.pushMesh(ctx, this.meshes.prominence, pm, {
        matType: 9, color: [1.0, 0.55, 0.12], alpha: 0.9, transparent: true, localY: centerY, modelHeight: 2.0
      });
    }
    this.pushGlow(ctx, 0, centerY, 0, 1.85, [1.0, 0.50, 0.10], 0.42);
    this.pushGlow(ctx, 0, centerY, 0, 1.15, [1.0, 0.90, 0.55], 0.52);

    if (ctx.solarBodiesMap) {
      ctx.solarBodiesMap.sun = { worldPos: sunWorld, body: sun };
    }
    if (!ctx.focusBodyId || ctx.focusBodyId === 'sun') {
      this.pushCallout(ctx, 0, centerY + sun.radius + 0.09, 0, 'Sol (G2V)', 'Plasma fBm • Proeminências magnéticas', '#fbbf24');
    }

    // Todos os 8 planetas + Plutão com órbitas Keplerianas inclinadas
    for (const p of snap.bodies) {
      if (p.id === 'sun') continue;

      if (opts.showOrbits) {
        this.pushEllipticalOrbit(ctx, p, snap.spread, centerY, p.color, p.id === ctx.focusBodyId ? 0.85 : 0.34, 88);
      }

      const worldP = this.transformPoint(ctx.anchorMat, p.pos.x, p.pos.y, p.pos.z);
      if (ctx.solarBodiesMap) {
        ctx.solarBodiesMap[p.id] = { worldPos: worldP, body: p };
      }

      // Planeta com iluminação real do Sol (uSunPos) + inclinação axial + rotação própria
      const matType = p.planetKind === 2 ? 2 : ([3, 5, 7, 8, 12].includes(p.planetKind) ? 3 : 4);
      this.pushMesh(ctx, this.meshes.sphereHi, mat4TRS(p.pos.x, p.pos.y, p.pos.z, p.tiltRad, p.spin, 0, p.radius), {
        matType,
        planetKind: p.planetKind,
        sunPos: sunWorld,
        color: p.color,
        colorB: p.colorB,
        roughness: p.id === 'earth' ? 0.32 : 0.72,
        localY: p.pos.y,
        modelHeight: 2.2
      });

      // Atmosfera / halo suave nos gigantes e Terra
      if (p.id === 'earth') {
        this.pushGlow(ctx, p.pos.x, p.pos.y, p.pos.z, p.radius * 4.2, [0.22, 0.62, 1.0], 0.34);
        // JWST no ponto Lagrange L2 exterior à Terra
        const l2x = p.pos.x * 1.14;
        const l2z = p.pos.z * 1.14;
        this.pushGlow(ctx, l2x, p.pos.y + 0.02, l2z, 0.048, [1.0, 0.86, 0.38], 0.92);
      } else if (p.id === 'neptune' || p.id === 'uranus') {
        this.pushGlow(ctx, p.pos.x, p.pos.y, p.pos.z, p.radius * 3.6, p.colorB, 0.24);
      }

      // Anéis (Saturno com sombra real + Encke/Cassini, Úrano vertical 97.8°, Júpiter ténue)
      const ringSpec = p.rings || p.faintRing;
      if (ringSpec) {
        this.pushMesh(
          ctx,
          this.meshes.ringSaturn,
          mat4TRS(p.pos.x, p.pos.y, p.pos.z, p.tiltRad, 0, 0.08, p.radius * (ringSpec.outer / 2.38)),
          {
            matType: 5,
            sunPos: sunWorld,
            ringCenter: worldP,
            ringPlanetRadius: p.radius * ctx.anchor.scale,
            color: ringSpec.col,
            colorB: ringSpec.colB,
            alpha: ringSpec.alpha,
            transparent: true,
            localY: p.pos.y,
            modelHeight: 2.2
          }
        );
      }

      // Luas (Lua, Fobos, Deimos, 4 Galileanas, Encélado, Titã, Titânia, Tritão, Caronte)
      if (opts.showMoons && p.moons?.length) {
        for (const m of p.moons) {
          if (opts.showOrbits && (p.id === ctx.focusBodyId || p.id === 'earth' || p.id === 'jupiter' || p.id === 'saturn')) {
            this.pushOrbit(ctx, p.pos.x, p.pos.y, p.pos.z, m.orbitR * (1 + exp * 0.25), m.colB, 0.25, 36);
          }
          this.pushMesh(ctx, this.meshes.sphereMid, mat4TRS(m.pos.x, m.pos.y, m.pos.z, 0, t * 0.9, 0, m.radius), {
            matType: 4,
            planetKind: m.kind,
            sunPos: sunWorld,
            color: m.col,
            colorB: m.colB,
            localY: m.pos.y,
            modelHeight: 2.2
          });
        }
      }

      // Etiquetas 3D seletivas (escondidas durante Missão Caça ao Céu para desafio real!)
      const showLabel = !ctx.hideLabels && (ctx.focusBodyId === p.id || (!ctx.focusBodyId && ['earth', 'jupiter', 'saturn', 'neptune', 'pluto'].includes(p.id)));
      if (showLabel) {
        this.pushCallout(ctx, p.pos.x, p.pos.y + p.radius + 0.08, p.pos.z, p.name, `${p.stats.distanceAU} • ${p.stats.period}`, p.accent);
      }
    }

    // Cinturas de Asteroides (420) e de Kuiper (320)
    if (opts.showBelts) {
      for (const ast of this.asteroids) {
        const a = ast.angle + t * ast.speed * 0.42;
        const r = ast.r * snap.spread;
        this.pushGlow(ctx, Math.cos(a) * r, centerY + ast.yOff, Math.sin(a) * r, ast.size, [ast.tint, ast.tint * 0.9, ast.tint * 0.8], 0.62);
      }
      for (const kp of this.kuiper) {
        const a = kp.angle + t * kp.speed * 0.42;
        const r = kp.r * snap.spread;
        this.pushGlow(ctx, Math.cos(a) * r, centerY + kp.yOff, Math.sin(a) * r, kp.size, [0.58 * kp.tint, 0.78 * kp.tint, 1.0], 0.48);
      }
    }

    // Cometas Halley & Hale-Bopp com dupla cauda (iónica anti-solar azul + poeira curva dourada)
    if (opts.showComets) {
      for (const c of snap.comets) {
        if (opts.showOrbits) {
          this.pushEllipticalOrbit(ctx, c, snap.spread, centerY, c.id === 'halley' ? [0.18, 0.86, 1.0] : [1.0, 0.76, 0.24], 0.28, 92);
        }
        const wc = this.transformPoint(ctx.anchorMat, c.pos.x, c.pos.y, c.pos.z);
        if (ctx.solarBodiesMap) {
          ctx.solarBodiesMap[c.id] = { worldPos: wc, body: c };
        }
        // Núcleo e coma luminosa
        this.pushMesh(ctx, this.meshes.ico, mat4TRS(c.pos.x, c.pos.y, c.pos.z, t, t * 0.8, 0, 0.032), {
          color: [0.88, 0.95, 1.0], emissive: [0.45, 0.88, 1.2], localY: c.pos.y, modelHeight: 2.2
        });
        this.pushGlow(ctx, c.pos.x, c.pos.y, c.pos.z, 0.22 * c.activity, [0.45, 0.95, 1.0], 0.68);
        // Cauda iónica (SEMPRE aponta no sentido oposto ao Sol!)
        for (let k = 1; k <= 12; k += 1) {
          const f = k / 12;
          const dist = f * 0.78 * c.activity;
          this.pushGlow(
            ctx,
            c.pos.x + c.ionDir.x * dist,
            c.pos.y + c.ionDir.y * dist,
            c.pos.z + c.ionDir.z * dist,
            (0.065 + f * 0.14) * c.activity,
            [0.20, 0.88, 1.0],
            (1 - f) * 0.56
          );
        }
        // Cauda de poeira dourada curva
        for (let k = 1; k <= 9; k += 1) {
          const f = k / 9;
          const dist = f * 0.52 * c.activity;
          this.pushGlow(
            ctx,
            c.pos.x + c.dustDir.x * dist,
            c.pos.y + c.dustDir.y * dist,
            c.pos.z + c.dustDir.z * dist,
            (0.055 + f * 0.12) * c.activity,
            [1.0, 0.82, 0.42],
            (1 - f) * 0.42
          );
        }
        if (!ctx.hideLabels && (ctx.focusBodyId === c.id || !ctx.focusBodyId)) {
          this.pushCallout(ctx, c.pos.x, c.pos.y + 0.08, c.pos.z, c.name, 'Cauda iónica anti-solar', c.accent);
        }
      }
    }

    // Sonda Voyager 1 no espaço interestelar + pulso de telemetria
    const v = snap.voyager;
    this.pushMesh(ctx, this.meshes.ico, mat4TRS(v.pos.x, v.pos.y, v.pos.z, t * 0.5, t, 0, 0.024), {
      color: [0.95, 0.85, 0.45], emissive: [0.9, 0.75, 0.25], localY: v.pos.y, modelHeight: 2.2
    });
    this.pushGlow(ctx, v.pos.x, v.pos.y, v.pos.z, 0.09 + v.pulse * 0.18, [0.35, 1.0, 0.68], (1 - v.pulse) * 0.75);

    // Heliosfera translúcida (bolha magnética que envolve todo o Sistema Solar)
    if (opts.showHeliosphere) {
      this.pushMesh(ctx, this.meshes.sphereHi, mat4TRS(0, centerY, 0, 0, t * 0.04, 0, 5.25 * snap.spread), {
        matType: 10, color: [0.22, 0.78, 1.0], alpha: 0.25, transparent: true, localY: centerY, modelHeight: 6.0
      });
    }

    // Devolve posições dos poços gravitacionais no espaço do mundo
    return snap.wells.map((w) => {
      const wp = this.transformPoint(ctx.anchorMat, w.x, 0, w.z);
      return { x: wp.x, y: 0, z: wp.z, strength: w.strength * ctx.anchor.scale };
    });
  }

  buildSizeComparator(ctx, snap, t) {
    // Layout partilhado com os testes automatizados: ZERO colisões entre Saturno/Júpiter/Úrano!
    const layout = computeSizeCompareLayout();
    const { yMid, sun } = layout;
    const sunWorld = this.transformPoint(ctx.anchorMat, sun.x, yMid, sun.z);
    this.pushMesh(ctx, this.meshes.sphereHi, mat4TRS(sun.x, yMid, sun.z, 0, t * 0.08, 0, sun.radius), {
      matType: 1, color: [1.0, 0.65, 0.2], localY: yMid, modelHeight: 4.0
    });
    this.pushGlow(ctx, sun.x + 1.25, yMid, sun.z, 3.6, [1.0, 0.52, 0.14], 0.34);
    this.pushCallout(ctx, sun.limbX + 0.08, yMid + 0.92, 0, 'Sol (Limbo)', '109× a Terra', '#fbbf24');

    // Régua base horizontal luminosa com marcas verticais em cada planeta
    const ruleY = yMid - 0.56;
    const lineA = this.transformPoint(ctx.anchorMat, layout.minEdge, ruleY, 0);
    const lineB = this.transformPoint(ctx.anchorMat, layout.maxEdge + 0.10, ruleY, 0);
    ctx.lineVerts.push(lineA.x, lineA.y, lineA.z, 0.22, 0.88, 1.0, 0.72);
    ctx.lineVerts.push(lineB.x, lineB.y, lineB.z, 0.98, 0.78, 0.28, 0.72);

    for (const slot of layout.items) {
      const p = snap.lookup[slot.id];
      const { r, x: curX } = slot;
      const worldP = this.transformPoint(ctx.anchorMat, curX, yMid, 0);
      if (ctx.solarBodiesMap) {
        ctx.solarBodiesMap[slot.id] = { worldPos: worldP, body: { ...p, radius: r } };
      }

      // Marca de escala vertical sob o centro do planeta
      const tickTop = this.transformPoint(ctx.anchorMat, curX, ruleY + 0.045, 0);
      const tickBot = this.transformPoint(ctx.anchorMat, curX, ruleY - 0.045, 0);
      ctx.lineVerts.push(tickTop.x, tickTop.y, tickTop.z, p.color[0], p.color[1], p.color[2], 0.75);
      ctx.lineVerts.push(tickBot.x, tickBot.y, tickBot.z, p.color[0], p.color[1], p.color[2], 0.75);

      const matType = p.planetKind === 2 ? 2 : ([3, 5, 7, 8, 12].includes(p.planetKind) ? 3 : 4);
      this.pushMesh(ctx, this.meshes.sphereHi, mat4TRS(curX, yMid, 0, p.tiltRad, t * p.spinSpeed * 0.5, 0, r), {
        matType,
        planetKind: p.planetKind,
        sunPos: sunWorld,
        color: p.color,
        colorB: p.colorB,
        roughness: slot.id === 'earth' ? 0.32 : 0.72,
        localY: yMid,
        modelHeight: 3.0
      });
      if (p.rings) {
        this.pushMesh(
          ctx,
          this.meshes.ringSaturn,
          mat4TRS(curX, yMid, 0, p.tiltRad, 0, 0.08, r * (p.rings.outer / 2.38)),
          {
            matType: 5,
            sunPos: sunWorld,
            ringCenter: worldP,
            ringPlanetRadius: r * ctx.anchor.scale,
            color: p.rings.col,
            colorB: p.rings.colB,
            alpha: p.rings.alpha,
            transparent: true,
            localY: yMid,
            modelHeight: 3.0
          }
        );
      }
      const rel = EPHEMERIS_ELEMENTS[slot.id]?.relEarth ?? 1;
      const ratioStr = rel >= 1 ? `${rel.toFixed(1)}× Terra` : `${rel.toFixed(2)}× Terra`;
      if (!ctx.hideLabels && ['earth', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].includes(slot.id)) {
        this.pushCallout(ctx, curX, yMid + r + 0.12, 0, p.name, ratioStr, p.accent);
      }
    }
    return [];
  }

  pushEllipticalOrbit(ctx, body, spread, centerY, rgb, alpha = 0.34, segs = 88) {
    for (let i = 0; i < segs; i += 1) {
      const m0 = (i / segs) * Math.PI * 2;
      const m1 = ((i + 1) / segs) * Math.PI * 2;
      const l0 = getOrbitalPointAtAngle(body, m0, spread, centerY);
      const l1 = getOrbitalPointAtAngle(body, m1, spread, centerY);
      const p0 = this.transformPoint(ctx.anchorMat, l0.x, l0.y, l0.z);
      const p1 = this.transformPoint(ctx.anchorMat, l1.x, l1.y, l1.z);
      ctx.lineVerts.push(p0.x, p0.y, p0.z, rgb[0], rgb[1], rgb[2], alpha);
      ctx.lineVerts.push(p1.x, p1.y, p1.z, rgb[0], rgb[1], rgb[2], alpha);
    }
  }

  // ---- CENA 2: Hélice de DNA Bio-Luminescente ----
  buildDna(ctx) {
    const t = ctx.simTime;
    const exp = ctx.explode;
    const spin = t * 0.55;

    // Base de contenção iluminada
    this.pushMesh(ctx, this.meshes.cylTaper, mat4TRS(0, 0.04, 0, 0, 0, 0, 0.56, 0.08, 0.56), {
      color: [0.08, 0.14, 0.22], metallic: 0.88, roughness: 0.24, localY: 0.04
    });
    this.pushMesh(ctx, this.meshes.torusThin, mat4TRS(0, 0.08, 0, 0, -t * 0.7, 0, 0.55, 0.55, 0.55), {
      color: [0.15, 0.95, 1.0], emissive: [0.15, 0.9, 1.2], localY: 0.08
    });

    const scaleXZ = 1 + exp * 0.52;
    const scaleY = 1 + exp * 0.16;

    // Duas cadeias helicoidais tubulares contínuas
    this.pushMesh(ctx, this.meshes.helixA, mat4TRS(0, 0, 0, 0, spin, 0, scaleXZ, scaleY, scaleXZ), {
      matType: 6, color: [0.08, 0.76, 1.0], metallic: 0.35, roughness: 0.18, localY: 1.0, modelHeight: 2.0
    });
    this.pushMesh(ctx, this.meshes.helixB, mat4TRS(0, 0, 0, 0, spin, 0, scaleXZ, scaleY, scaleXZ), {
      matType: 6, color: [0.76, 0.28, 1.0], metallic: 0.35, roughness: 0.18, localY: 1.0, modelHeight: 2.0
    });

    // Pares de bases (A-T / C-G) com separação radial na vista explodida
    const pairs = 18;
    const r = 0.36 * scaleXZ;
    const h = 1.75 * scaleY;
    const turns = 1.65;
    for (let i = 0; i < pairs; i += 1) {
      const u = i / (pairs - 1);
      const y = 0.14 + u * h;
      const ang = u * Math.PI * 2 * turns + spin;
      const isAT = i % 2 === 0;
      const c1 = isAT ? [0.16, 0.86, 1.0] : [0.18, 0.95, 0.62];
      const c2 = isAT ? [1.0, 0.34, 0.58] : [1.0, 0.78, 0.22];

      const sep = exp * 0.11;
      const halfLen = Math.max(0.06, r - sep);
      const midOff = sep + halfLen * 0.5;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const yaw = -ang + Math.PI * 0.5;

      // Metade A
      this.pushMesh(ctx, this.meshes.cyl, mat4TRS(dx * midOff, y, dz * midOff, Math.PI * 0.5, yaw, 0, 0.022, halfLen, 0.022), {
        matType: 6, color: c1, roughness: 0.2, localY: y, modelHeight: 2.0
      });
      // Metade B
      this.pushMesh(ctx, this.meshes.cyl, mat4TRS(-dx * midOff, y, -dz * midOff, Math.PI * 0.5, yaw, 0, 0.022, halfLen, 0.022), {
        matType: 6, color: c2, roughness: 0.2, localY: y, modelHeight: 2.0
      });

      // Nós nucleotídeos
      this.pushMesh(ctx, this.meshes.sphereMid, mat4TRS(dx * r, y, dz * r, 0, 0, 0, 0.052), {
        matType: 6, color: [0.22, 0.92, 1.0], localY: y, modelHeight: 2.0
      });
      this.pushMesh(ctx, this.meshes.sphereMid, mat4TRS(-dx * r, y, -dz * r, 0, 0, 0, 0.052), {
        matType: 6, color: [0.85, 0.38, 1.0], localY: y, modelHeight: 2.0
      });

      if (i === 7) this.pushCallout(ctx, 0, y, 0, `Par ${isAT ? 'A–T' : 'C–G'}`, 'Ligação de hidrogénio', isAT ? '#38bdf8' : '#34d399');
      if (i === 13) this.pushCallout(ctx, dx * r, y, dz * r, 'Esqueleto Fosfato', 'Dupla hélice bio-luminescente', '#c084fc');
    }

    // Partículas iónicas em espiral
    for (let k = 0; k < 42; k += 1) {
      const f = k / 42;
      const ang = f * Math.PI * 6 + t * 0.9;
      const rr = (0.58 + Math.sin(t * 2 + k) * 0.08) * scaleXZ;
      const yy = 0.2 + ((f * 1.85 + t * 0.16) % 1.85);
      const col = k % 2 === 0 ? [0.16, 0.95, 1.0] : [0.78, 0.38, 1.0];
      this.pushGlow(ctx, Math.cos(ang) * rr, yy, Math.sin(ang) * rr, 0.08, col, 0.58);
    }
    this.pushGlow(ctx, 0, 1.02, 0, 1.35, [0.14, 0.72, 1.0], 0.22);
  }

  // ---- CENA 3: Pavilhão Espacial Arquitetónico ----
  buildPavilion(ctx) {
    const t = ctx.simTime;
    const exp = ctx.explode;
    const lift = exp * 0.44;

    // Plataforma multi-camada em titânio escuro
    this.pushMesh(ctx, this.meshes.cylTaper, mat4TRS(0, 0.055, 0, 0, 0, 0, 1.08, 0.11, 1.08), {
      color: [0.14, 0.19, 0.28], metallic: 0.86, roughness: 0.32, localY: 0.06
    });
    this.pushMesh(ctx, this.meshes.torusThin, mat4TRS(0, 0.11, 0, 0, 0, 0, 0.98, 0.98, 0.98), {
      color: [0.15, 0.90, 1.0], emissive: [0.15, 0.85, 1.2], localY: 0.11
    });
    this.pushMesh(ctx, this.meshes.cylTaper, mat4TRS(0, 0.15, 0, 0, 0, 0, 0.78, 0.08, 0.78), {
      color: [0.22, 0.28, 0.38], metallic: 0.82, roughness: 0.26, localY: 0.15
    });

    // Núcleo de energia central levitante
    const coreY = 0.62 + lift * 0.3 + Math.sin(t * 1.8) * 0.03;
    this.pushMesh(ctx, this.meshes.cyl, mat4TRS(0, coreY, 0, 0, t * 0.4, 0, 0.16, 0.68, 0.16), {
      matType: 8, color: [0.22, 0.96, 1.0], colorB: [0.45, 0.28, 1.0], localY: coreY, modelHeight: 2.0
    });
    this.pushGlow(ctx, 0, coreY, 0, 1.05, [0.18, 0.88, 1.0], 0.40);

    // 6 Costelas arquitetónicas radiais em titânio escovado
    const ribCount = 6;
    for (let i = 0; i < ribCount; i += 1) {
      const ang = (i / ribCount) * Math.PI * 2;
      const rad = 0.68 + exp * 0.30;
      const rx = Math.cos(ang) * rad;
      const rz = Math.sin(ang) * rad;
      this.pushMesh(ctx, this.meshes.box, mat4TRS(rx, 0.60 + lift * 0.35, rz, 0, -ang, -0.18, 0.09, 0.92, 0.16), {
        color: [0.72, 0.78, 0.88], metallic: 0.9, roughness: 0.24, localY: 0.6, modelHeight: 2.1
      });
    }

    // Cilindro de vidro translúcido
    this.pushMesh(ctx, this.meshes.cyl, mat4TRS(0, 0.58 + lift * 0.25, 0, 0, 0, 0, 0.52, 0.72, 0.52), {
      color: [0.18, 0.72, 0.98], metallic: 0.25, roughness: 0.12, alpha: 0.24, transparent: true, localY: 0.58, modelHeight: 2.1
    });

    // Anel superior flutuante
    const roofY = 1.08 + lift * 0.85;
    this.pushMesh(ctx, this.meshes.torusBand, mat4TRS(0, roofY, 0, 0, -t * 0.25, 0, 0.82, 0.82, 0.82), {
      color: [0.16, 0.22, 0.32], metallic: 0.88, roughness: 0.22, localY: roofY, modelHeight: 2.2
    });
    this.pushMesh(ctx, this.meshes.torusThin, mat4TRS(0, roofY + 0.02, 0, 0, t * 0.6, 0, 0.88, 0.88, 0.88), {
      color: [0.22, 0.96, 1.0], emissive: [0.22, 0.96, 1.3], localY: roofY, modelHeight: 2.2
    });

    // Cúpula geodésica em vidro/cristal
    const domeY = roofY + 0.18 + lift * 0.45;
    this.pushMesh(ctx, this.meshes.ico, mat4TRS(0, domeY, 0, 0, t * 0.28, 0, 0.36), {
      color: [0.25, 0.82, 1.0], metallic: 0.3, roughness: 0.10, alpha: 0.66, transparent: true, localY: domeY, modelHeight: 2.2
    });

    // Anéis giroscópicos de telemetria
    this.pushMesh(ctx, this.meshes.torusThin, mat4TRS(0, roofY + 0.18, 0, 0.22, t * 0.45, 0.15, 1.05, 1.05, 1.05), {
      color: [0.96, 0.72, 0.22], emissive: [0.95, 0.68, 0.18], localY: roofY, modelHeight: 2.2
    });

    this.pushCallout(ctx, 0, domeY + 0.36, 0, 'Átrio Geodésico', 'Cúpula solar fotocrómica', '#38bdf8');
    this.pushCallout(ctx, 0.74, 0.60 + lift * 0.35, 0.2, 'Exo-Estrutura', '6 arcos em titânio escovado', '#cbd5e1');
    this.pushCallout(ctx, 0, coreY, 0, 'Núcleo Térmico', 'Reator modular central', '#22d3ee');
  }

  // ---- CENA 4: Esfera de Dyson / Astrolábio Armilar ----
  buildDysonArmillary(ctx) {
    const t = ctx.simTime;
    const exp = ctx.explode;
    const cy = 0.96 + Math.sin(t * 1.4) * 0.04;

    // Base gravitacional
    this.pushMesh(ctx, this.meshes.cylTaper, mat4TRS(0, 0.04, 0, 0, 0, 0, 0.54, 0.08, 0.54), {
      color: [0.16, 0.13, 0.22], metallic: 0.9, roughness: 0.26, localY: 0.04
    });
    this.pushMesh(ctx, this.meshes.torusThin, mat4TRS(0, 0.085, 0, 0, t * 0.8, 0, 0.50, 0.50, 0.50), {
      color: [0.92, 0.45, 1.0], emissive: [0.85, 0.35, 1.2], localY: 0.085
    });

    // Singularidade quântica central
    this.pushMesh(ctx, this.meshes.sphereHi, mat4TRS(0, cy, 0, t * 0.4, t * 0.6, 0, 0.22 + Math.sin(t * 2.8) * 0.015), {
      matType: 8, color: [1.0, 0.48, 0.98], colorB: [0.18, 0.86, 1.0], localY: cy, modelHeight: 2.0
    });
    this.pushGlow(ctx, 0, cy, 0, 1.45, [0.85, 0.35, 1.0], 0.44);
    this.pushGlow(ctx, 0, cy, 0, 0.88, [0.35, 0.92, 1.0], 0.48);

    // Cápsula icosaédrica de diamante facetado
    this.pushMesh(ctx, this.meshes.ico, mat4TRS(0, cy, 0, t * 0.22, -t * 0.35, 0.18, 0.40 + exp * 0.14), {
      color: [0.58, 0.78, 1.0], metallic: 0.55, roughness: 0.08, alpha: 0.36, transparent: true, localY: cy, modelHeight: 2.0
    });

    // 3 Anéis armilares dourados contra-rotativos
    const rings = [
      { r: 0.58 + exp * 0.14, rx: t * 0.45, ry: t * 0.25, rz: 0.2, col: [0.96, 0.76, 0.36], em: [0.22, 0.12, 0.02] },
      { r: 0.74 + exp * 0.22, rx: -t * 0.32 + 0.8, ry: t * 0.4, rz: -0.35, col: [0.88, 0.62, 0.28], em: [0.14, 0.08, 0.02] },
      { r: 0.90 + exp * 0.30, rx: 0.42 + Math.sin(t * 0.5) * 0.3, ry: -t * 0.28, rz: t * 0.38, col: [0.22, 0.86, 1.0], em: [0.18, 0.75, 1.1] }
    ];
    rings.forEach((rg, idx) => {
      const rm = mat4TRS(0, cy, 0, rg.rx, rg.ry, rg.rz, rg.r, rg.r, rg.r);
      this.pushMesh(ctx, idx === 2 ? this.meshes.torusThin : this.meshes.torusBand, rm, {
        color: rg.col, emissive: rg.em, metallic: idx === 2 ? 0.5 : 0.96, roughness: idx === 2 ? 0.15 : 0.18, localY: cy, modelHeight: 2.1
      });
    });

    // Satélites de captura de energia
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2 + t * 0.8;
      const rr = 0.74 + exp * 0.22;
      const sx = Math.cos(ang) * rr;
      const sy = cy + Math.sin(ang * 2 + t) * 0.26;
      const sz = Math.sin(ang) * rr;
      this.pushMesh(ctx, this.meshes.ico, mat4TRS(sx, sy, sz, t, t * 1.4, 0, 0.055), {
        color: i % 2 === 0 ? [0.22, 0.95, 1.0] : [1.0, 0.82, 0.38], emissive: i % 2 === 0 ? [0.12, 0.75, 1.1] : [0.95, 0.62, 0.15], localY: sy, modelHeight: 2.1
      });
      this.pushGlow(ctx, sx, sy, sz, 0.22, i % 2 === 0 ? [0.22, 0.95, 1.0] : [1.0, 0.78, 0.32], 0.62);
    }

    this.pushCallout(ctx, 0, cy + 0.90 + exp * 0.26, 0, 'Astrolábio Armilar', '3 anéis giroscópicos em ouro', '#fbbf24');
    this.pushCallout(ctx, 0, cy, 0, 'Singularidade', 'Núcleo quântico pulsante', '#e879f9');
  }

  captureSnapshotDataUrl(overlayCanvas, videoEl, metaLabel) {
    const out = document.createElement('canvas');
    out.width = this.canvas.width;
    out.height = this.canvas.height;
    const octx = out.getContext('2d');

    if (videoEl && videoEl.readyState >= 2 && !videoEl.paused) {
      const vw = videoEl.videoWidth || out.width;
      const vh = videoEl.videoHeight || out.height;
      const cover = Math.max(out.width / vw, out.height / vh);
      const dw = vw * cover;
      const dh = vh * cover;
      octx.drawImage(videoEl, (out.width - dw) * 0.5, (out.height - dh) * 0.5, dw, dh);
    }

    octx.drawImage(this.canvas, 0, 0);
    if (overlayCanvas) octx.drawImage(overlayCanvas, 0, 0);

    const h = Math.round(32 * this.dpr);
    octx.fillStyle = 'rgba(2,6,23,0.72)';
    octx.fillRect(0, out.height - h, out.width, h);
    octx.fillStyle = '#e2e8f0';
    octx.font = `600 ${Math.round(12 * this.dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    octx.textBaseline = 'middle';
    octx.fillText(`AURORA AR v8.1  •  ${metaLabel}  •  ${new Date().toLocaleString('pt-PT')}`, 14 * this.dpr, out.height - h * 0.5);
    return out.toDataURL('image/png');
  }
}
