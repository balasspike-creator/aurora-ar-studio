// Renderizador 3D AR em Canvas 2D: projeção perspetiva, shading direcional,
// modo holográfico/raio-X, sombras de contacto, grelha espacial, régua AR e callouts 3D.

import {
  add,
  clipPolygonToNear,
  clipSegmentToNear,
  computeFaceNormal,
  dot,
  normalize,
  projectPoint,
  scale,
  shadeColor,
  sub,
  transformLocalToWorld
} from './math3d.js';
import { buildModelGeometry } from './models.js';
import { CONSTELLATIONS, computeConstellationStage } from './constellations.js';
import { HAND_CONNECTIONS } from './hand-gestures.js';

const LIGHT_DIR = normalize({ x: 0.45, y: 0.85, z: 0.35 });

export class ArRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.width = 1280;
    this.height = 720;
    this.lastHitBounds = [];
    this.lastStageStars = [];
    this.meteors = [];
    this.nextAutoMeteor = 5;
  }

  triggerMeteorShower(count = 28) {
    // Primeiros 8 bólidos saem IMEDIATAMENTE atravessando o centro do ecrã!
    for (let i = 0; i < count; i += 1) {
      const immediate = i < 8;
      this.spawnMeteor(immediate ? i * 0.04 : (i - 7) * 0.14 + Math.random() * 0.25, true, immediate);
    }
  }

  spawnMeteor(delaySec = 0, bright = false, centered = false) {
    const angle = Math.PI * (0.14 + Math.random() * 0.12);
    const speed = (bright ? 660 : 480) + Math.random() * 280;
    const startX = centered
      ? this.width * (0.18 + Math.random() * 0.36)
      : Math.random() * this.width * 0.72 - 40;
    const startY = centered
      ? this.height * (0.06 + Math.random() * 0.24)
      : Math.random() * this.height * 0.28 - 20;
    this.meteors.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      len: (bright ? 190 : 105) + Math.random() * 95,
      age: -delaySec,
      life: (bright ? 0.92 : 0.72) + Math.random() * 0.36,
      bright
    });
  }

  drawMeteors(ctx, dt, cameraActive, time) {
    if (time >= this.nextAutoMeteor && !cameraActive) {
      this.spawnMeteor(0, false, false);
      this.nextAutoMeteor = time + 6 + Math.random() * 7;
    }
    if (!this.meteors.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    const alive = [];
    for (const m of this.meteors) {
      m.age += dt;
      if (m.age < 0) {
        alive.push(m);
        continue;
      }
      if (m.age >= m.life) continue;
      alive.push(m);
      const t = m.age / m.life;
      const alpha = Math.sin(t * Math.PI) * (m.bright ? 1.0 : 0.78);
      const hx = m.x + m.vx * m.age;
      const hy = m.y + m.vy * m.age;
      const spd = Math.hypot(m.vx, m.vy) || 1;
      const tx = hx - (m.vx / spd) * m.len * (0.65 + (1 - t) * 0.35);
      const ty = hy - (m.vy / spd) * m.len * (0.65 + (1 - t) * 0.35);

      // Halo largo ionizado
      if (m.bright) {
        const hg = ctx.createLinearGradient(tx, ty, hx, hy);
        hg.addColorStop(0, 'rgba(56,189,248,0)');
        hg.addColorStop(0.65, `rgba(251,191,36,${(alpha * 0.34).toFixed(2)})`);
        hg.addColorStop(1, `rgba(255,245,210,${(alpha * 0.58).toFixed(2)})`);
        ctx.strokeStyle = hg;
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();
      }

      // Núcleo incandescente
      const g = ctx.createLinearGradient(tx, ty, hx, hy);
      g.addColorStop(0, 'rgba(56,189,248,0)');
      g.addColorStop(0.55, `rgba(186,230,253,${(alpha * 0.78).toFixed(2)})`);
      g.addColorStop(1, `rgba(255,255,255,${alpha.toFixed(2)})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = m.bright ? 3.2 : 1.9;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      // Cabeça luminosa
      const head = ctx.createRadialGradient(hx, hy, 0.5, hx, hy, m.bright ? 14 : 6);
      head.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(2)})`);
      head.addColorStop(0.35, `rgba(253,230,138,${(alpha * 0.78).toFixed(2)})`);
      head.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.arc(hx, hy, m.bright ? 14 : 6, 0, Math.PI * 2);
      ctx.fill();
    }
    this.meteors = alive;
    ctx.restore();
  }

  pickStageStar(sx, sy) {
    let best = null;
    let bestDist = 42;
    for (const s of this.lastStageStars) {
      const d = Math.hypot(sx - s.x, sy - s.y);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    if (this.canvas.width !== width * dpr || this.canvas.height !== height * dpr) {
      this.canvas.width = width * dpr;
      this.canvas.height = height * dpr;
    }
    this.dpr = dpr;
    this.width = width;
    this.height = height;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Camada HUD pura (quando WebGL2 está a renderizar a cena 3D por baixo)
  renderOverlay(state, cam, time, worldCallouts = [], dt = 0.016) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    this.lastStageStars = [];

    // Estrelas cadentes & chuvas de meteoros (Perseidas / Geminídeas)
    this.drawMeteors(ctx, dt, state.cameraActive, time);

    // Bounds projetados para picking exato
    this.lastHitBounds = [];
    for (const anchor of state.anchors) {
      const centerProj = projectPoint({ x: anchor.x, y: anchor.y + 0.78 * anchor.scale, z: anchor.z }, cam);
      if (centerProj) {
        this.lastHitBounds.push({
          id: anchor.id,
          x: centerProj.x,
          y: centerProj.y,
          radius: Math.max(40, (120 * anchor.scale * (cam.focal / 520)) / Math.max(1.2, centerProj.z)),
          depth: centerProj.z
        });
      }
    }

    // Medições (Régua Espacial AR)
    this.drawMeasurements(ctx, state.measurements, state.rulerPending, state.reticle, cam, time);

    // Retículo de colocação / deteção de plano
    if (state.reticle && (state.tool === 'place' || state.tool === 'ruler')) {
      this.drawReticle(ctx, state.reticle, cam, time, state.tool);
    }

    // Anel discreto de seleção no chão
    const sel = state.anchors.find((a) => a.id === state.selectedId);
    if (sel && state.anchors.length > 1) {
      this.drawSelectionRing(ctx, sel, cam, time);
    }

    // Se uma constelação está focada, renderiza o Palco 3D nítido face-on (zero distorção polar!)
    if (state.focusConstellationId) {
      const cMeta = CONSTELLATIONS.find((c) => c.id === state.focusConstellationId);
      if (cMeta) {
        this.drawFocusedConstellationStage(ctx, cMeta, state, cam, time);
      }
      if (state.handResult?.active) {
        this.drawHandOverlay(ctx, state.handResult);
      }
      this.drawTrackingFrame(ctx, state.trackingStatus, time);
      return;
    }

    // Anel de dica pulsante para Missão Caça ao Céu (planetas!)
    if (state.missionActive && state.missionHintPlanetPos) {
      const hp = projectPoint(state.missionHintPlanetPos, cam);
      if (hp) {
        const pulse = 28 + Math.sin(time * 6) * 7;
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Callouts 3D vindos do motor WebGL2
    if (state.showCallouts && worldCallouts.length) {
      const projected = [];
      for (const c of worldCallouts) {
        const sp = projectPoint(c.pos, cam);
        if (!sp || sp.x < 16 || sp.x > this.width - 16 || sp.y < 16 || sp.y > this.height - 16) continue;
        projected.push({ title: c.title, detail: c.detail, color: c.color, sx: sp.x, sy: sp.y, depth: sp.z });
      }
      this.drawCallouts(ctx, projected, !state.inspectorCollapsed, state.solarPanelOpen);
    }

    if (state.handResult?.active) {
      this.drawHandOverlay(ctx, state.handResult);
    }

    this.drawTrackingFrame(ctx, state.trackingStatus, time);
  }

  drawHandOverlay(ctx, handResult) {
    const hands = handResult.hands || [];
    if (!hands.length) return;
    ctx.save();
    for (const h of hands) {
      const lms = h.landmarks;
      if (!lms || lms.length < 21) continue;
      const isPinch = h.gesture === 'pinch';

      // Esqueleto holográfico subtil (não tapa botões nem o cursor "rato no ar")
      ctx.strokeStyle = isPinch ? 'rgba(251,191,36,0.52)' : 'rgba(34,211,238,0.28)';
      ctx.lineWidth = isPinch ? 2.0 : 1.3;
      ctx.lineCap = 'round';
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = lms[a];
        const pb = lms[b];
        ctx.beginPath();
        ctx.moveTo(pa.x * this.width, pa.y * this.height);
        ctx.lineTo(pb.x * this.width, pb.y * this.height);
        ctx.stroke();
      }
      for (let i = 0; i < lms.length; i += 1) {
        const p = lms[i];
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.fillStyle = isPinch && (i === 4 || i === 8) ? '#fde68a' : (isTip ? '#cffafe' : 'rgba(56,189,248,0.85)');
        ctx.beginPath();
        ctx.arc(p.x * this.width, p.y * this.height, isTip ? 4.2 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (isPinch && h.pinchCenter) {
        const cx = h.pinchCenter.x * this.width;
        const cy = h.pinchCenter.y * this.height;
        ctx.strokeStyle = 'rgba(251,191,36,0.95)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (h.gesture === 'point' && h.pointer) {
        const px = h.pointer.x * this.width;
        const py = h.pointer.y * this.height;
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (hands.length === 2) {
      const a = hands[0].palm;
      const b = hands[1].palm;
      ctx.strokeStyle = 'rgba(168,85,247,0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(a.x * this.width, a.y * this.height);
      ctx.lineTo(b.x * this.width, b.y * this.height);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  drawFocusedConstellationStage(ctx, cMeta, state, cam, time) {
    const depth3D = state.constOpts?.depth3D || 0;
    const showLines = state.constOpts?.showLines !== false;
    const showArt = state.constOpts?.showArt !== false;
    const stage = computeConstellationStage(cMeta, {
      scale: 1.18,
      depthFactor: depth3D,
      center: { x: 0, y: 1.35, z: 0 }
    });

    // 1. Silhueta ilustrativa translúcida (evoca imediatamente o urso, caçador, escorpião, cisne...)
    const artFade = showArt ? Math.max(0, 1 - depth3D * 1.4) : 0;
    if (artFade > 0.02 && stage.artLoops.length) {
      ctx.save();
      for (const loop of stage.artLoops) {
        const pts = loop.pts.map((p) => projectPoint(p, cam)).filter(Boolean);
        if (pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
        if (loop.closed) {
          ctx.closePath();
          ctx.fillStyle = shadeColor(cMeta.accent, 0.9, 0.08 * artFade, 0);
          ctx.fill();
        }
        ctx.strokeStyle = shadeColor(cMeta.accent, 1.0, 0.28 * artFade, 0.15);
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2. Objeto de céu profundo (M42 nebulosa, M45 Plêiades, M31 espiral de Andrómeda)
    if (stage.deepSky) {
      const ds = stage.deepSky;
      const sp = projectPoint(ds.pos, cam);
      if (sp) {
        const r = Math.max(24, (ds.size * cam.focal) / sp.z);
        ctx.save();
        if (ds.kind === 'galaxy') {
          ctx.translate(sp.x, sp.y);
          ctx.rotate(-0.48);
          ctx.scale(1.9, 0.62);
          const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.72);
          g.addColorStop(0, 'rgba(255,244,224,0.88)');
          g.addColorStop(0.28, 'rgba(196,181,253,0.48)');
          g.addColorStop(0.68, 'rgba(96,165,250,0.16)');
          g.addColorStop(1, 'rgba(30,41,59,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else if (ds.kind === 'cluster') {
          const g = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, r * 0.85);
          g.addColorStop(0, 'rgba(125,211,252,0.45)');
          g.addColorStop(1, 'rgba(14,165,233,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r * 0.85, 0, Math.PI * 2);
          ctx.fill();
          const sisters = [[-0.22, -0.14], [0.16, -0.22], [0.02, 0.04], [0.28, 0.12], [-0.14, 0.24], [-0.34, 0.06], [0.08, -0.08]];
          for (const [ox, oy] of sisters) {
            this.drawDiffractionStar(ctx, sp.x + ox * r * 0.65, sp.y + oy * r * 0.65, 5.2, [0.70, 0.90, 1.0], 0.92);
          }
        } else {
          // Nebulosa M42 em camadas magenta/ciano
          const g = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, r * 0.85);
          g.addColorStop(0, 'rgba(255,214,245,0.72)');
          g.addColorStop(0.32, 'rgba(232,121,249,0.42)');
          g.addColorStop(0.68, 'rgba(56,189,248,0.18)');
          g.addColorStop(1, 'rgba(15,23,42,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 3. Linhas de deslocamento em anos-luz (só quando Profundidade 3D > 4%)
    if (depth3D > 0.04) {
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1.15;
      for (const st of stage.stars) {
        const seg = clipSegmentToNear(st.flatPos, st.pos, cam);
        if (!seg) continue;
        ctx.strokeStyle = 'rgba(251,191,36,0.42)';
        ctx.beginPath();
        ctx.moveTo(seg[0].x, seg[0].y);
        ctx.lineTo(seg[1].x, seg[1].y);
        ctx.stroke();
        ctx.fillStyle = 'rgba(251,191,36,0.55)';
        ctx.beginPath();
        ctx.arc(seg[0].x, seg[0].y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 4. Linhas luminosas grossas e nítidas da constelação (halo + núcleo brilhante!)
    if (showLines) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const e of stage.edges) {
        const seg = clipSegmentToNear(e.a.pos, e.b.pos, cam);
        if (!seg) continue;
        // Halo externo colorido
        ctx.strokeStyle = shadeColor(cMeta.accent, 1.1, 0.34, 0.25);
        ctx.lineWidth = 6.2;
        ctx.beginPath();
        ctx.moveTo(seg[0].x, seg[0].y);
        ctx.lineTo(seg[1].x, seg[1].y);
        ctx.stroke();
        // Traço principal ciano/branco
        ctx.strokeStyle = shadeColor(cMeta.accent, 1.35, 0.92, 0.55);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(seg[0].x, seg[0].y);
        ctx.lineTo(seg[1].x, seg[1].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Guias astronómicas (ex.: "5× → Norte (Polaris)", "Três Marias", "Polo Sul Celeste")
    ctx.save();
    for (const g of stage.guides) {
      if (g.kind === 'arrow') {
        const seg = clipSegmentToNear(g.a, g.b, cam);
        if (!seg) continue;
        const dx = seg[1].x - seg[0].x;
        const dy = seg[1].y - seg[0].y;
        const ang = Math.atan2(dy, dx);
        ctx.strokeStyle = 'rgba(251,191,36,0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(seg[0].x, seg[0].y);
        ctx.lineTo(seg[1].x, seg[1].y);
        ctx.stroke();
        ctx.setLineDash([]);
        // Ponta da seta
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.moveTo(seg[1].x, seg[1].y);
        ctx.lineTo(seg[1].x - Math.cos(ang - 0.45) * 10, seg[1].y - Math.sin(ang - 0.45) * 10);
        ctx.lineTo(seg[1].x - Math.cos(ang + 0.45) * 10, seg[1].y - Math.sin(ang + 0.45) * 10);
        ctx.closePath();
        ctx.fill();
        this.drawPillBadge(ctx, seg[1].x + Math.cos(ang) * 18, seg[1].y + Math.sin(ang) * 18, g.text, '#fbbf24');
      } else if (g.kind === 'badge') {
        const sp = projectPoint(g.pos, cam);
        if (sp) this.drawPillBadge(ctx, sp.x, sp.y, g.text, cMeta.accent);
      }
    }
    ctx.restore();

    // 6. Estrelas com picos de difração 4 pontas (estilo fotografia astronómica!)
    const avoidStars = [];
    const calloutItems = [];
    for (const st of stage.stars) {
      const sp = projectPoint(st.pos, cam);
      if (!sp) continue;
      const magNorm = Math.max(0.18, Math.min(1.0, (4.8 - st.mag) / 4.8));
      const twinkle = 0.88 + 0.12 * Math.sin(time * 2.6 + st.ra * 4.7 + st.dec);
      const sizePx = (7.5 + magNorm * 13.5) * twinkle;
      this.drawDiffractionStar(ctx, sp.x, sp.y, sizePx, st.rgb, 1.0);
      this.lastStageStars.push({ id: st.id, name: st.name, x: sp.x, y: sp.y });
      if (state.missionHintStarId === st.id) {
        const pulse = 22 + Math.sin(time * 6) * 6;
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      avoidStars.push({ x: sp.x, y: sp.y, r: sizePx + 10 });
      // Na Missão Caça ao Céu esconde os nomes das estrelas para não dar a resposta de graça!
      if (state.showCallouts && !state.missionActive) {
        calloutItems.push({
          title: st.name,
          detail: `${st.ly.toLocaleString('pt-PT')} a.l. • Tipo ${st.spec}`,
          color: cMeta.accent,
          sx: sp.x,
          sy: sp.y,
          depth: sp.z
        });
      }
    }
    if (stage.deepSky && state.showCallouts) {
      const dsp = projectPoint(stage.deepSky.pos, cam);
      if (dsp) {
        calloutItems.push({
          title: stage.deepSky.name,
          detail: `${stage.deepSky.ly.toLocaleString('pt-PT')} anos-luz`,
          color: '#f0abfc',
          sx: dsp.x,
          sy: dsp.y,
          depth: dsp.z
        });
      }
    }

    // 7. Etiquetas resolvidas sem QUALQUER sobreposição!
    if (state.showCallouts && calloutItems.length) {
      this.drawCallouts(ctx, calloutItems, !state.inspectorCollapsed, state.solarPanelOpen, avoidStars);
    }
  }

  drawDiffractionStar(ctx, x, y, size, rgb, alpha = 1) {
    const r = Math.round(rgb[0] * 255);
    const g = Math.round(rgb[1] * 255);
    const b = Math.round(rgb[2] * 255);
    ctx.save();
    // Halo suave espectral
    const halo = ctx.createRadialGradient(x, y, 0.5, x, y, size * 1.9);
    halo.addColorStop(0, `rgba(255,255,255,${(0.95 * alpha).toFixed(2)})`);
    halo.addColorStop(0.22, `rgba(${r},${g},${b},${(0.75 * alpha).toFixed(2)})`);
    halo.addColorStop(0.6, `rgba(${r},${g},${b},${(0.16 * alpha).toFixed(2)})`);
    halo.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, size * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Picos finos de difração (cruz de 4 pontas de telescópio!)
    const spikeLen = size * 1.65;
    const drawSpike = (dx, dy) => {
      const sg = ctx.createLinearGradient(x - dx * spikeLen, y - dy * spikeLen, x + dx * spikeLen, y + dy * spikeLen);
      sg.addColorStop(0, `rgba(${r},${g},${b},0)`);
      sg.addColorStop(0.5, `rgba(255,255,255,${(0.92 * alpha).toFixed(2)})`);
      sg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.strokeStyle = sg;
      ctx.lineWidth = Math.max(1.0, size * 0.1);
      ctx.beginPath();
      ctx.moveTo(x - dx * spikeLen, y - dy * spikeLen);
      ctx.lineTo(x + dx * spikeLen, y + dy * spikeLen);
      ctx.stroke();
    };
    drawSpike(1, 0);
    drawSpike(0, 1);

    // Núcleo branco nítido
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2.0, size * 0.28), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPillBadge(ctx, cx, cy, text, accent) {
    ctx.save();
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    const w = ctx.measureText(text).width + 16;
    const h = 21;
    const x = Math.max(14, Math.min(this.width - w - 14, cx - w * 0.5));
    const y = Math.max(68, Math.min(this.height - 94 - h, cy - h * 0.5));
    ctx.fillStyle = 'rgba(7,14,27,0.88)';
    ctx.strokeStyle = accent || '#fbbf24';
    ctx.lineWidth = 1;
    this.roundRect(ctx, x, y, w, h, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w * 0.5, y + h * 0.5 + 0.5);
    ctx.restore();
  }

  drawSelectionRing(ctx, anchor, cam, time) {
    const r = 0.86 * anchor.scale + Math.sin(time * 3.5) * 0.025;
    ctx.save();
    ctx.strokeStyle = 'rgba(251,191,36,0.75)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      const p = projectPoint({ x: anchor.x + Math.cos(a) * r, y: 0.012, z: anchor.z + Math.sin(a) * r }, cam);
      if (!p) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  render(state, cam, time, dt = 0.016) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Fundo de estúdio espacial (transparente quando a câmara real está ativa)
    if (!state.cameraActive) {
      this.drawStudioBackdrop(ctx, cam, time);
    } else {
      this.drawCameraVignette(ctx);
    }

    this.drawMeteors(ctx, dt, state.cameraActive, time);

    // Grelha espacial no plano y = 0
    if (state.showGrid) {
      this.drawFloorGrid(ctx, cam, time, state.cameraActive);
    }

    // Sombras de contacto dos objetos no plano do chão
    for (const anchor of state.anchors) {
      this.drawContactShadow(ctx, anchor, cam, state.selectedId === anchor.id, time);
    }

    // Medições (Régua Espacial AR)
    this.drawMeasurements(ctx, state.measurements, state.rulerPending, state.reticle, cam, time);

    // Retículo de colocação / deteção de plano
    if (state.reticle && (state.tool === 'place' || state.tool === 'ruler')) {
      this.drawReticle(ctx, state.reticle, cam, time, state.tool);
    }

    // Geometria 3D ordenada por profundidade (painter's algorithm)
    const drawList = [];
    const glowQueue = [];
    const calloutQueue = [];
    this.lastHitBounds = [];

    for (const anchor of state.anchors) {
      const effectiveMode = anchor.mode || state.renderMode;
      const effectiveExplode = effectiveMode === 'exploded' ? Math.max(0.75, anchor.explode || 0) : (anchor.explode || 0);
      const geo = buildModelGeometry(anchor.model, state.paused ? state.pausedTime : time, effectiveExplode);
      const isSelected = state.selectedId === anchor.id;

      // Bounding box projetada aproximada para clique/seleção
      const centerProj = projectPoint({ x: anchor.x, y: anchor.y + 0.72 * anchor.scale, z: anchor.z }, cam);
      if (centerProj) {
        this.lastHitBounds.push({
          id: anchor.id,
          x: centerProj.x,
          y: centerProj.y,
          radius: Math.max(38, (115 * anchor.scale * (cam.focal / 520)) / Math.max(1.2, centerProj.z)),
          depth: centerProj.z
        });
      }

      for (const face of geo.faces) {
        const worldVerts = face.verts.map((v) => transformLocalToWorld(v, anchor));
        const normal = computeFaceNormal(worldVerts);
        let centroid = { x: 0, y: 0, z: 0 };
        for (const v of worldVerts) centroid = add(centroid, v);
        centroid = scale(centroid, 1 / worldVerts.length);

        const toCam = normalize(sub(cam.pos, centroid));
        const facing = dot(normal, toCam);
        if (!face.twoSided && facing < -0.15 && effectiveMode !== 'hologram') continue;

        const screenPoly = clipPolygonToNear(worldVerts, cam);
        if (!screenPoly) continue;

        const depth = dot(sub(centroid, cam.pos), cam.forward);
        if (depth < 0.08) continue;

        const diffuse = Math.max(0, dot(normal, LIGHT_DIR));
        const rim = Math.pow(1 - Math.max(0, Math.abs(facing)), 2.2) * (effectiveMode === 'hologram' ? 0.55 : 0.16);
        const light = face.emissive ? 1.18 : 0.34 + diffuse * 0.72;

        drawList.push({
          kind: 'face',
          depth,
          poly: screenPoly,
          color: face.color,
          alpha: face.alpha ?? 1,
          light,
          rim,
          emissive: face.emissive,
          stroke: face.stroke,
          mode: effectiveMode,
          selected: isSelected
        });
      }

      for (const line of geo.lines) {
        const wa = transformLocalToWorld(line.a, anchor);
        const wb = transformLocalToWorld(line.b, anchor);
        const clipped = clipSegmentToNear(wa, wb, cam);
        if (!clipped) continue;
        const mid = scale(add(wa, wb), 0.5);
        const depth = dot(sub(mid, cam.pos), cam.forward);
        drawList.push({
          kind: 'line',
          depth,
          p0: clipped[0],
          p1: clipped[1],
          color: effectiveMode === 'hologram' ? '#22d3ee' : line.color,
          width: line.width || 1,
          alpha: effectiveMode === 'hologram' ? Math.max(0.5, line.alpha || 0.4) : (line.alpha ?? 0.5)
        });
      }

      for (const gp of geo.glowPoints) {
        const wp = transformLocalToWorld(gp.pos, anchor);
        const sp = projectPoint(wp, cam);
        if (!sp) continue;
        glowQueue.push({
          x: sp.x,
          y: sp.y,
          radius: Math.max(12, (gp.radius * anchor.scale * cam.focal) / sp.z),
          color: effectiveMode === 'hologram' ? '#22d3ee' : gp.color,
          alpha: gp.alpha ?? 0.25
        });
      }

      if (state.showCallouts && (isSelected || state.anchors.length === 1)) {
        for (const c of geo.callouts) {
          const wp = transformLocalToWorld(c.pos, anchor);
          const sp = projectPoint(wp, cam);
          if (!sp || sp.x < 16 || sp.x > this.width - 16 || sp.y < 16 || sp.y > this.height - 16) continue;
          calloutQueue.push({ ...c, sx: sp.x, sy: sp.y, depth: sp.z });
        }
      }
    }

    // Halos luminosos em plano posterior suave
    for (const g of glowQueue) {
      const grad = ctx.createRadialGradient(g.x, g.y, 1, g.x, g.y, g.radius);
      grad.addColorStop(0, shadeColor(g.color, 1.3, g.alpha, 0.25));
      grad.addColorStop(1, shadeColor(g.color, 1, 0, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Desenho ordenado do mais distante ao mais próximo
    drawList.sort((a, b) => b.depth - a.depth);
    for (const item of drawList) {
      if (item.kind === 'line') {
        ctx.save();
        ctx.strokeStyle = item.color;
        ctx.globalAlpha = item.alpha;
        ctx.lineWidth = item.width;
        ctx.beginPath();
        ctx.moveTo(item.p0.x, item.p0.y);
        ctx.lineTo(item.p1.x, item.p1.y);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.moveTo(item.poly[0].x, item.poly[0].y);
        for (let i = 1; i < item.poly.length; i += 1) {
          ctx.lineTo(item.poly[i].x, item.poly[i].y);
        }
        ctx.closePath();

        if (item.mode === 'hologram') {
          ctx.fillStyle = shadeColor('#06b6d4', item.light * 0.9, Math.min(0.28, item.alpha * 0.3), item.rim * 0.8);
          ctx.fill();
          ctx.strokeStyle = item.selected ? 'rgba(251,191,36,0.9)' : 'rgba(56,189,248,0.78)';
          ctx.lineWidth = item.selected ? 1.25 : 0.85;
          ctx.stroke();
        } else {
          ctx.fillStyle = shadeColor(item.color, item.light, item.alpha, item.rim);
          ctx.fill();
          if (item.stroke) {
            ctx.strokeStyle = item.stroke;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          } else if (item.selected) {
            ctx.strokeStyle = 'rgba(251,191,36,0.22)';
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }
    }

    // Efeito sutil de scanline holográfica quando algum objeto selecionado está em modo Raio-X
    const selectedAnchor = state.anchors.find((a) => a.id === state.selectedId);
    if (selectedAnchor && selectedAnchor.mode === 'hologram') {
      this.drawHologramScanline(ctx, time);
    }

    // Callouts científicos 3D com leader lines
    if (state.showCallouts) {
      this.drawCallouts(ctx, calloutQueue, !state.inspectorCollapsed);
    }

    // Mira de tracking espacial AR nos cantos
    this.drawTrackingFrame(ctx, state.trackingStatus, time);
  }

  drawStudioBackdrop(ctx, cam, time) {
    const w = this.width;
    const h = this.height;
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, h * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, '#102138');
    bg.addColorStop(0.55, '#091220');
    bg.addColorStop(1, '#040812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Horizonte sutil alinhado ao plano do chão y = 0 na direção da câmara
    const horizonPoint = projectPoint({ x: cam.pos.x + cam.forward.x * 16, y: 0, z: cam.pos.z + cam.forward.z * 16 }, cam);
    if (horizonPoint) {
      const hy = Math.max(0, Math.min(h, horizonPoint.y));
      const glow = ctx.createLinearGradient(0, hy - 90, 0, hy + 140);
      glow.addColorStop(0, 'rgba(56,189,248,0)');
      glow.addColorStop(0.45, 'rgba(56,189,248,0.12)');
      glow.addColorStop(1, 'rgba(15,23,42,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, hy - 90, w, 230);
    }

    // Partículas de profundidade (parallax leve)
    ctx.save();
    for (let i = 0; i < 24; i += 1) {
      const seed = i * 19.37;
      const wx = Math.sin(seed) * 6.5;
      const wz = Math.cos(seed * 1.3) * 6.5;
      const wy = 0.4 + ((i * 0.43 + time * 0.04) % 3.2);
      const sp = projectPoint({ x: wx, y: wy, z: wz }, cam);
      if (!sp) continue;
      const alpha = Math.max(0.06, Math.min(0.45, 1.4 / sp.z));
      ctx.fillStyle = `rgba(125,211,252,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(0.8, 2.2 / Math.max(1, sp.z * 0.35)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawCameraVignette(ctx) {
    const w = this.width;
    const h = this.height;
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.32, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,6,23,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  drawFloorGrid(ctx, cam, time, cameraActive) {
    const half = 4.5;
    const step = 0.5;
    const lineAlpha = cameraActive ? 0.28 : 0.22;
    ctx.save();

    for (let i = -half; i <= half + 0.001; i += step) {
      const isMajor = Math.abs(i % 1) < 0.01;
      const color = isMajor
        ? `rgba(56,189,248,${(lineAlpha * 1.4).toFixed(2)})`
        : `rgba(148,163,184,${(lineAlpha * 0.7).toFixed(2)})`;
      ctx.strokeStyle = color;
      ctx.lineWidth = isMajor ? 1.15 : 0.75;

      const s1 = clipSegmentToNear({ x: i, y: 0, z: -half }, { x: i, y: 0, z: half }, cam);
      if (s1) {
        ctx.beginPath();
        ctx.moveTo(s1[0].x, s1[0].y);
        ctx.lineTo(s1[1].x, s1[1].y);
        ctx.stroke();
      }
      const s2 = clipSegmentToNear({ x: -half, y: 0, z: i }, { x: half, y: 0, z: i }, cam);
      if (s2) {
        ctx.beginPath();
        ctx.moveTo(s2[0].x, s2[0].y);
        ctx.lineTo(s2[1].x, s2[1].y);
        ctx.stroke();
      }
    }

    // Eixos de origem X (vermelho suave) e Z (azul suave)
    const xAxis = clipSegmentToNear({ x: 0, y: 0.002, z: 0 }, { x: 0.85, y: 0.002, z: 0 }, cam);
    if (xAxis) {
      ctx.strokeStyle = 'rgba(248,113,113,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(xAxis[0].x, xAxis[0].y);
      ctx.lineTo(xAxis[1].x, xAxis[1].y);
      ctx.stroke();
    }
    const zAxis = clipSegmentToNear({ x: 0, y: 0.002, z: 0 }, { x: 0, y: 0.002, z: 0.85 }, cam);
    if (zAxis) {
      ctx.strokeStyle = 'rgba(56,189,248,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(zAxis[0].x, zAxis[0].y);
      ctx.lineTo(zAxis[1].x, zAxis[1].y);
      ctx.stroke();
    }

    // Pulso concêntrico de deteção de superfície no centro
    const pulseR = 0.4 + ((time * 0.6) % 2.4);
    const fade = Math.max(0, 1 - pulseR / 2.8) * 0.35;
    ctx.strokeStyle = `rgba(34,211,238,${fade.toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    let started = false;
    for (let k = 0; k <= 36; k += 1) {
      const a = (k / 36) * Math.PI * 2;
      const p = projectPoint({ x: Math.cos(a) * pulseR, y: 0.003, z: Math.sin(a) * pulseR }, cam);
      if (!p) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  drawContactShadow(ctx, anchor, cam, isSelected, time) {
    const segs = 26;
    const baseR = 0.72 * anchor.scale;
    const pts = [];
    for (let i = 0; i < segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      const p = projectPoint({ x: anchor.x + Math.cos(a) * baseR, y: 0.004, z: anchor.z + Math.sin(a) * baseR }, cam);
      if (p) pts.push(p);
    }
    if (pts.length < 6) return;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(2,6,23,0.38)';
    ctx.fill();

    if (isSelected) {
      const pulse = 0.65 + Math.sin(time * 4) * 0.25;
      ctx.strokeStyle = `rgba(251,191,36,${pulse.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawReticle(ctx, hit, cam, time, tool) {
    const r = tool === 'ruler' ? 0.14 : 0.28 + Math.sin(time * 5) * 0.025;
    const color = tool === 'ruler' ? '#fbbf24' : '#22d3ee';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 28; i += 1) {
      const a = (i / 28) * Math.PI * 2;
      const p = projectPoint({ x: hit.x + Math.cos(a) * r, y: 0.01, z: hit.z + Math.sin(a) * r }, cam);
      if (!p) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();

    const c = projectPoint({ x: hit.x, y: 0.01, z: hit.z }, cam);
    if (c) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawMeasurements(ctx, measurements, pending, hoverHit, cam, time) {
    const list = [...measurements];
    if (pending && hoverHit) {
      const d = Math.hypot(hoverHit.x - pending.x, hoverHit.z - pending.z);
      list.push({
        a: pending,
        b: { x: hoverHit.x, y: 0, z: hoverHit.z },
        distanceMeters: d,
        label: `${Math.round(d * 100)} cm`,
        preview: true
      });
    }

    for (const m of list) {
      const seg = clipSegmentToNear({ x: m.a.x, y: 0.025, z: m.a.z }, { x: m.b.x, y: 0.025, z: m.b.z }, cam);
      if (!seg) continue;
      ctx.save();
      ctx.strokeStyle = m.preview ? `rgba(251,191,36,${0.65 + Math.sin(time * 7) * 0.25})` : '#fbbf24';
      ctx.lineWidth = m.preview ? 2 : 2.5;
      if (m.preview) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(seg[0].x, seg[0].y);
      ctx.lineTo(seg[1].x, seg[1].y);
      ctx.stroke();
      ctx.setLineDash([]);

      for (const pt2d of seg) {
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(pt2d.x, pt2d.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const mid = { x: (m.a.x + m.b.x) * 0.5, y: 0.11, z: (m.a.z + m.b.z) * 0.5 };
      const sp = projectPoint(mid, cam);
      if (sp) {
        const text = m.distanceMeters >= 1 ? `${m.distanceMeters.toFixed(2)} m` : `${Math.round(m.distanceMeters * 100)} cm`;
        ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        const tw = ctx.measureText(text).width + 16;
        const bx = sp.x - tw * 0.5;
        const by = sp.y - 12;
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.strokeStyle = 'rgba(251,191,36,0.85)';
        ctx.lineWidth = 1;
        this.roundRect(ctx, bx, by, tw, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, sp.x, by + 11);
      }
      ctx.restore();
    }
  }

  drawCallouts(ctx, callouts, avoidRightInspector = false, avoidLeftSolar = false, avoidStars = []) {
    const maxCallouts = callouts.slice(0, 8);
    const leftMargin = avoidLeftSolar && this.width > 900 ? 276 : 14;
    const rightMargin = avoidRightInspector && this.width > 760 ? 292 : 14;
    const minY = 72;
    const maxY = this.height - 98;
    const boxH = 34;

    // 1. Posição inicial empurrada radialmente para fora do centroide das estrelas
    let midX = this.width * 0.5;
    let midY = this.height * 0.5;
    if (maxCallouts.length > 0) {
      midX = maxCallouts.reduce((acc, c) => acc + c.sx, 0) / maxCallouts.length;
      midY = maxCallouts.reduce((acc, c) => acc + c.sy, 0) / maxCallouts.length;
    }

    const boxes = maxCallouts.map((c) => {
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      const wTitle = ctx.measureText(c.title).width;
      ctx.font = '400 10px system-ui, -apple-system, sans-serif';
      const wDetail = ctx.measureText(c.detail).width;
      const w = Math.max(wTitle, wDetail) + 18;
      let dx = c.sx - midX;
      let dy = c.sy - midY;
      const len = Math.hypot(dx, dy);
      if (len < 12) {
        dx = c.sx < this.width * 0.5 ? -1 : 1;
        dy = -0.35;
      } else {
        dx /= len;
        dy /= len;
      }
      const dist = 54;
      return {
        c,
        w,
        h: boxH,
        x: c.sx + dx * dist - w * 0.5,
        y: c.sy + dy * dist - boxH * 0.5
      };
    });

    // 2. Relaxamento iterativo anti-colisão (caixas vs caixas, caixas vs estrelas e margens)
    const pad = 8;
    for (let iter = 0; iter < 18; iter += 1) {
      for (let i = 0; i < boxes.length; i += 1) {
        const a = boxes[i];
        // Repulsão caixa vs caixa
        for (let j = i + 1; j < boxes.length; j += 1) {
          const b = boxes[j];
          const ox = Math.min(a.x + a.w + pad, b.x + b.w + pad) - Math.max(a.x, b.x);
          const oy = Math.min(a.y + a.h + pad, b.y + b.h + pad) - Math.max(a.y, b.y);
          if (ox > 0 && oy > 0) {
            if (oy <= ox) {
              const push = oy * 0.52;
              if (a.y + a.h * 0.5 <= b.y + b.h * 0.5) { a.y -= push; b.y += push; }
              else { a.y += push; b.y -= push; }
            } else {
              const push = ox * 0.52;
              if (a.x + a.w * 0.5 <= b.x + b.w * 0.5) { a.x -= push; b.x += push; }
              else { a.x += push; b.x -= push; }
            }
          }
        }
        // Repulsão suave contra as próprias estrelas
        for (const st of avoidStars) {
          const cx = Math.max(a.x, Math.min(a.x + a.w, st.x));
          const cy = Math.max(a.y, Math.min(a.y + a.h, st.y));
          const dx = cx - st.x;
          const dy = cy - st.y;
          const dist = Math.hypot(dx, dy);
          if (dist < st.r + 6) {
            const push = (st.r + 6 - dist) * 0.65;
            const ux = dist > 0.5 ? dx / dist : (a.x + a.w * 0.5 >= st.x ? 1 : -1);
            const uy = dist > 0.5 ? dy / dist : -0.4;
            a.x += ux * push;
            a.y += uy * push;
          }
        }
        // Clamp final dentro das margens seguras
        const maxX = Math.max(leftMargin, this.width - rightMargin - a.w);
        a.x = Math.max(leftMargin, Math.min(maxX, a.x));
        a.y = Math.max(minY, Math.min(maxY - a.h, a.y));
      }
    }

    // 3. Desenho das linhas-guia e etiquetas limpas
    ctx.save();
    for (const b of boxes) {
      const c = b.c;
      const anchorEdgeX = Math.max(b.x, Math.min(b.x + b.w, c.sx));
      const anchorEdgeY = Math.max(b.y, Math.min(b.y + b.h, c.sy));

      ctx.strokeStyle = c.color || '#38bdf8';
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c.sx, c.sy);
      ctx.lineTo(anchorEdgeX, anchorEdgeY);
      ctx.stroke();

      ctx.fillStyle = c.color || '#38bdf8';
      ctx.beginPath();
      ctx.arc(c.sx, c.sy, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(5,10,22,0.88)';
      ctx.strokeStyle = c.color || 'rgba(56,189,248,0.65)';
      ctx.lineWidth = 1;
      this.roundRect(ctx, b.x, b.y, b.w, b.h, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(c.title, b.x + 9, b.y + 5);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '400 10px system-ui, -apple-system, sans-serif';
      ctx.fillText(c.detail, b.x + 9, b.y + 19);
    }
    ctx.restore();
  }

  drawHologramScanline(ctx, time) {
    const y = ((time * 120) % (this.height + 160)) - 80;
    const grad = ctx.createLinearGradient(0, y - 36, 0, y + 36);
    grad.addColorStop(0, 'rgba(34,211,238,0)');
    grad.addColorStop(0.5, 'rgba(34,211,238,0.09)');
    grad.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y - 36, this.width, 72);
  }

  drawTrackingFrame(ctx, status, time) {
    const pad = 18;
    const len = 18;
    const alpha = status === 'locked' ? 0.55 : 0.25 + Math.sin(time * 4) * 0.15;
    ctx.save();
    ctx.strokeStyle = status === 'locked' ? `rgba(34,211,238,${alpha})` : `rgba(251,191,36,${alpha})`;
    ctx.lineWidth = 1.6;
    const corners = [
      [pad, pad, 1, 1],
      [this.width - pad, pad, -1, 1],
      [pad, this.height - pad, 1, -1],
      [this.width - pad, this.height - pad, -1, -1]
    ];
    for (const [x, y, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + dx * len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  pickAnchor(sx, sy) {
    let best = null;
    for (const b of this.lastHitBounds) {
      const dist = Math.hypot(sx - b.x, sy - b.y);
      if (dist <= b.radius && (!best || b.depth < best.depth)) {
        best = b;
      }
    }
    return best ? best.id : null;
  }

  captureSnapshotDataUrl(videoEl, metaLabel) {
    const out = document.createElement('canvas');
    out.width = this.canvas.width;
    out.height = this.canvas.height;
    const octx = out.getContext('2d');

    if (videoEl && videoEl.readyState >= 2 && !videoEl.paused) {
      const vw = videoEl.videoWidth || out.width;
      const vh = videoEl.videoHeight || out.height;
      const scaleCover = Math.max(out.width / vw, out.height / vh);
      const dw = vw * scaleCover;
      const dh = vh * scaleCover;
      octx.drawImage(videoEl, (out.width - dw) * 0.5, (out.height - dh) * 0.5, dw, dh);
    }

    octx.drawImage(this.canvas, 0, 0);

    // Selo discreto no rodapé
    const h = Math.round(30 * this.dpr);
    octx.fillStyle = 'rgba(2,6,23,0.68)';
    octx.fillRect(0, out.height - h, out.width, h);
    octx.fillStyle = '#e2e8f0';
    octx.font = `600 ${Math.round(12 * this.dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    octx.textBaseline = 'middle';
    octx.fillText(`AURORA AR  •  ${metaLabel}  •  ${new Date().toLocaleString('pt-PT')}`, 14 * this.dpr, out.height - h * 0.5);

    return out.toDataURL('image/png');
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
