// Integração local do MediaPipe HandLandmarker (zero CDN, WASM + modelo servidos por server.mjs).

import { FilesetResolver, HandLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';
import { HandGestureController, analyzeHandsFrame } from './hand-gestures.js';

export class HandTracker {
  constructor() {
    this.landmarker = null;
    this.loading = false;
    this.active = false;
    this.controller = new HandGestureController();
    this.lastVideoTime = -1;
    this.lastResult = null;
    this.lastAnalysis = { count: 0, mode: 'idle', hands: [] };
  }

  async ensureLoaded(onStatus = () => {}) {
    if (this.landmarker) return this.landmarker;
    if (this.loading) return null;
    this.loading = true;
    try {
      onStatus('A carregar modelo local de mãos (MediaPipe)...');
      const vision = await FilesetResolver.forVisionTasks('/vendor/mediapipe/wasm');
      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/vendor/mediapipe/hand_landmarker.task',
            delegate: 'GPU'
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5
        });
      } catch {
        // Fallback automático para CPU caso o driver WebGL recuse delegate GPU
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/vendor/mediapipe/hand_landmarker.task',
            delegate: 'CPU'
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5
        });
      }
      return this.landmarker;
    } finally {
      this.loading = false;
    }
  }

  detect(videoEl, nowMs) {
    if (!this.active || !this.landmarker || !videoEl || videoEl.readyState < 2 || videoEl.paused) {
      return null;
    }
    if (videoEl.currentTime === this.lastVideoTime) {
      return this.lastResult;
    }
    this.lastVideoTime = videoEl.currentTime;
    try {
      const res = this.landmarker.detectForVideo(videoEl, nowMs);
      const analysis = analyzeHandsFrame(res.landmarks || [], { mirror: true });
      this.lastAnalysis = analysis;
      this.lastResult = this.controller.update(analysis, nowMs);
      return this.lastResult;
    } catch {
      return null;
    }
  }

  reset() {
    this.lastVideoTime = -1;
    this.lastResult = null;
    this.lastAnalysis = { count: 0, mode: 'idle', hands: [] };
    this.controller.reset();
  }
}
