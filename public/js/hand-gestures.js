// Classificador puro de gestos de mão (21 landmarks MediaPipe Hands).
// Suporta: cursor com alcance confortável, Pinça (rodar/clicar), Swipe (próximo/anterior),
// Sinal de Paz (ciclo Sólido/Raio-X/Explodido), Punho (pausa) e 2 Mãos (zoom).
// Zero dependências DOM/WebGL — 100% testável em Node.js.

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Polegar
  [0, 5], [5, 6], [6, 7], [7, 8],       // Indicador
  [5, 9], [9, 10], [10, 11], [11, 12],  // Médio
  [9, 13], [13, 14], [14, 15], [15, 16],// Anelar
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20] // Mindinho & palma
];

export function lmDist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

export function lmDist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function mirrorLandmarks(landmarks) {
  return landmarks.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z || 0 }));
}

function mapReach(v, min = 0.14, max = 0.86) {
  return Math.max(0, Math.min(1, (v - min) / (max - min)));
}

export function classifyHandGesture(rawLandmarks, { mirror = true } = {}) {
  if (!Array.isArray(rawLandmarks) || rawLandmarks.length < 21) {
    return { gesture: 'none', palm: null, pointer: null, pinchCenter: null, pinchRatio: 1, extendedCount: 0, landmarks: [] };
  }
  const lm = mirror ? mirrorLandmarks(rawLandmarks) : rawLandmarks;
  const wrist = lm[0];
  const thumbTip = lm[4];
  const indexTip = lm[8];
  const middleMcp = lm[9];
  const palmSize = Math.max(0.04, lmDist2D(wrist, middleMcp));

  const isExt = (tipIdx, pipIdx) => lmDist2D(lm[tipIdx], wrist) > lmDist2D(lm[pipIdx], wrist) * 1.13;
  const isCurledTight = (tipIdx, pipIdx) => lmDist2D(lm[tipIdx], wrist) < lmDist2D(lm[pipIdx], wrist) * 1.07;

  const indexExt = isExt(8, 6);
  const middleExt = isExt(12, 10);
  const ringExt = isExt(16, 14);
  const pinkyExt = isExt(20, 18);
  const thumbExt = lmDist2D(thumbTip, lm[5]) > palmSize * 0.54;
  const extendedCount = [thumbExt, indexExt, middleExt, ringExt, pinkyExt].filter(Boolean).length;

  const pinchDist = lmDist2D(thumbTip, indexTip);
  const pinchRatio = pinchDist / palmSize;
  const palm = { x: (wrist.x + lm[5].x + lm[17].x) / 3, y: (wrist.y + lm[5].y + lm[17].y) / 3 };
  const pinchCenter = { x: (thumbTip.x + indexTip.x) * 0.5, y: (thumbTip.y + indexTip.y) * 0.5 };
  const pointer = { x: indexTip.x, y: indexTip.y };

  // Critério rigoroso de punho (todos os 4 dedos fechados), para não confundir pinça de lado com punho!
  const allCurled =
    isCurledTight(8, 6) &&
    isCurledTight(12, 10) &&
    isCurledTight(16, 14) &&
    isCurledTight(20, 18);

  let gesture = 'open';
  if (allCurled) {
    gesture = 'fist';
  } else if (pinchRatio < 0.42 && !(!indexExt && !middleExt && !ringExt && !pinkyExt)) {
    gesture = 'pinch';
  } else if (indexExt && middleExt && !ringExt && !pinkyExt && pinchRatio > 0.52) {
    gesture = 'peace';
  } else if (indexExt && !middleExt && !ringExt && !pinkyExt) {
    gesture = 'point';
  } else if (extendedCount >= 4) {
    gesture = 'open';
  }

  return { gesture, palm, pointer, pinchCenter, pinchRatio, extendedCount, palmSize, landmarks: lm };
}

export function analyzeHandsFrame(multiHandLandmarks, { mirror = true } = {}) {
  if (!Array.isArray(multiHandLandmarks) || multiHandLandmarks.length === 0) {
    return { count: 0, mode: 'idle', primary: null, secondary: null, twoHandSpan: null, hands: [] };
  }
  const hands = multiHandLandmarks.slice(0, 2).map((h) => classifyHandGesture(h, { mirror }));
  const primary = hands[0];
  const secondary = hands[1] || null;
  if (secondary) {
    const span = lmDist2D(primary.palm, secondary.palm);
    return { count: 2, mode: 'two-hand-zoom', primary, secondary, twoHandSpan: span, hands };
  }
  return { count: 1, mode: primary.gesture, primary, secondary: null, twoHandSpan: null, hands };
}

export class HandGestureController {
  constructor() {
    this.smoothCursor = null;
    this.prevCursor = null;
    this.prevSpan = null;
    this.prevPalmX = null;
    this.prevPalmTime = 0;
    this.wasPinching = false;
    this.lastFistAt = -Infinity;
    this.lastPeaceAt = -Infinity;
    this.lastSwipeAt = -Infinity;
    this.peaceFrames = 0;
    this.fistFrames = 0;
  }

  reset() {
    this.smoothCursor = null;
    this.prevCursor = null;
    this.prevSpan = null;
    this.prevPalmX = null;
    this.prevPalmTime = 0;
    this.wasPinching = false;
    this.peaceFrames = 0;
    this.fistFrames = 0;
  }

  smoothPoint(prev, cur, alpha = 0.36) {
    if (!prev) return { x: cur.x, y: cur.y };
    return { x: prev.x + (cur.x - prev.x) * alpha, y: prev.y + (cur.y - prev.y) * alpha };
  }

  update(analysis, nowMs = Date.now()) {
    const out = {
      active: analysis.count > 0,
      mode: analysis.mode,
      cursorNorm: null,
      pinching: false,
      pinchDown: false,
      pinchUp: false,
      deltaX: 0,
      deltaY: 0,
      deltaYaw: 0,
      deltaPitch: 0,
      deltaZoom: 0,
      swipeDir: 0, // -1 esquerda, +1 direita
      cycleMode: false, // Sinal de paz ✌️
      togglePause: false, // Punho fechado ✊
      pointerNorm: null,
      hands: analysis.hands
    };

    if (analysis.count === 0) {
      if (this.wasPinching) out.pinchUp = true;
      this.reset();
      return out;
    }

    if (analysis.mode === 'two-hand-zoom' && analysis.twoHandSpan != null) {
      if (this.wasPinching) {
        out.pinchUp = true;
        this.wasPinching = false;
      }
      if (this.prevSpan != null) {
        const dSpan = analysis.twoHandSpan - this.prevSpan;
        if (Math.abs(dSpan) > 0.004) {
          out.deltaZoom = -dSpan * 10.5;
        }
      }
      this.prevSpan = analysis.twoHandSpan;
      this.prevCursor = null;
      this.prevPalmX = null;
      return out;
    }

    this.prevSpan = null;
    const h = analysis.primary;

    // Swipe rápido horizontal com palma aberta -> próximo/anterior planeta ou constelação!
    if (h.gesture === 'open' && !this.wasPinching) {
      if (this.prevPalmX != null && nowMs - this.prevPalmTime > 16 && nowMs - this.prevPalmTime < 180) {
        const dtSec = (nowMs - this.prevPalmTime) / 1000;
        const velX = (h.palm.x - this.prevPalmX) / dtSec;
        if (Math.abs(velX) > 1.35 && nowMs - this.lastSwipeAt > 950) {
          out.swipeDir = velX > 0 ? 1 : -1;
          this.lastSwipeAt = nowMs;
        }
      }
      this.prevPalmX = h.palm.x;
      this.prevPalmTime = nowMs;
    } else {
      this.prevPalmX = null;
    }

    // Mapeia a zona central confortável da webcam [0.14..0.86] para todo o ecrã [0..1]
    const isPinch = this.wasPinching ? h.pinchRatio < 0.50 && h.gesture !== 'fist' : h.gesture === 'pinch';
    const rawTarget = isPinch ? h.pinchCenter : h.pointer;
    const mapped = {
      x: mapReach(rawTarget.x, 0.14, 0.86),
      y: mapReach(rawTarget.y, 0.12, 0.84)
    };
    const alpha = isPinch && !this.wasPinching ? 0.16 : 0.34;
    const cur = this.smoothPoint(this.smoothCursor, mapped, alpha);
    this.smoothCursor = cur;
    out.cursorNorm = cur;
    out.pointerNorm = cur;

    if (this.prevCursor) {
      out.deltaX = cur.x - this.prevCursor.x;
      out.deltaY = cur.y - this.prevCursor.y;
    }
    this.prevCursor = cur;

    out.pinching = isPinch;
    out.pinchDown = isPinch && !this.wasPinching;
    out.pinchUp = !isPinch && this.wasPinching;
    this.wasPinching = isPinch;

    if (isPinch) {
      this.peaceFrames = 0;
      this.fistFrames = 0;
      out.mode = 'pinch';
      out.deltaYaw = out.deltaX * 5.2;
      out.deltaPitch = out.deltaY * 3.6;
      return out;
    }

    if (h.gesture === 'peace') {
      this.peaceFrames += 1;
      if (this.peaceFrames >= 3 && nowMs - this.lastPeaceAt > 1200) {
        out.cycleMode = true;
        this.lastPeaceAt = nowMs;
      }
      this.fistFrames = 0;
      return out;
    }
    this.peaceFrames = 0;

    if (h.gesture === 'fist') {
      this.fistFrames += 1;
      if (this.fistFrames >= 1 && nowMs - this.lastFistAt > 1400) {
        out.togglePause = true;
        this.lastFistAt = nowMs;
      }
      return out;
    }
    this.fistFrames = 0;
    return out;
  }
}
