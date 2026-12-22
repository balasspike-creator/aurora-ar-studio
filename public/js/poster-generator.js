// Gerador de Poster Espacial HD (1200×1600 PNG) para impressão ou partilha.

import { computeConstellationStage } from './constellations.js';
import { EPHEMERIS_ELEMENTS } from './ephemeris.js';

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(/\s+/);
  let line = '';
  let curY = y;
  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, curY);
  return curY + lineHeight;
}

function drawPosterStar(ctx, x, y, r, rgb) {
  const cr = Math.round(rgb[0] * 255);
  const cg = Math.round(rgb[1] * 255);
  const cb = Math.round(rgb[2] * 255);
  const halo = ctx.createRadialGradient(x, y, 0.5, x, y, r * 2.4);
  halo.addColorStop(0, 'rgba(255,255,255,0.98)');
  halo.addColorStop(0.24, `rgba(${cr},${cg},${cb},0.85)`);
  halo.addColorStop(0.6, `rgba(${cr},${cg},${cb},0.2)`);
  halo.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
  ctx.fill();

  const len = r * 2.1;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.beginPath();
  ctx.moveTo(x - len, y);
  ctx.lineTo(x + len, y);
  ctx.moveTo(x, y - len);
  ctx.lineTo(x, y + len);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, Math.max(3, r * 0.34), 0, Math.PI * 2);
  ctx.fill();
}

export function generateConstellationPosterDataUrl(constellation, { showArt = true } = {}) {
  const W = 1200;
  const H = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Fundo noturno de museu
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#02050f');
  bg.addColorStop(0.5, '#071226');
  bg.addColorStop(1, '#030712');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Brilho central suave na cor da constelação
  const aura = ctx.createRadialGradient(W * 0.5, 620, 40, W * 0.5, 620, 560);
  aura.addColorStop(0, `${constellation.accent}24`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, W, H);

  // Estrelas decorativas circulares determinísticas
  let seed = constellation.id.split('').reduce((a, ch) => a + ch.charCodeAt(0) * 31, 17);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 240; i += 1) {
    const sx = rand() * W;
    const sy = rand() * H;
    const sr = 0.6 + rand() * 1.9;
    const alpha = 0.25 + rand() * 0.65;
    ctx.fillStyle = i % 5 === 0 ? `rgba(186,230,253,${alpha.toFixed(2)})` : `rgba(255,250,240,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moldura dupla dourada/ciano elegante
  ctx.strokeStyle = 'rgba(148,163,184,0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  ctx.strokeStyle = constellation.accent;
  ctx.globalAlpha = 0.45;
  ctx.strokeRect(54, 54, W - 108, H - 108);
  ctx.globalAlpha = 1;

  // Cabeçalho
  ctx.fillStyle = constellation.accent;
  ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`ATLAS CELESTE J2000  •  ${constellation.hemisphere.toUpperCase()}`, W * 0.5, 118);

  // Palco circular com a constelação
  const cx = W * 0.5;
  const cy = 610;
  const mapR = 390;
  ctx.save();
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, mapR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, mapR - 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const stage = computeConstellationStage(constellation, { scale: 235, depthFactor: 0, center: { x: 0, y: 0, z: 0 } });
  const toScreen = (p) => ({ x: cx + p.x, y: cy - p.y });

  if (showArt) {
    for (const loop of stage.artLoops) {
      if (loop.pts.length < 2) continue;
      ctx.beginPath();
      const s0 = toScreen(loop.pts[0]);
      ctx.moveTo(s0.x, s0.y);
      for (let i = 1; i < loop.pts.length; i += 1) {
        const sp = toScreen(loop.pts[i]);
        ctx.lineTo(sp.x, sp.y);
      }
      if (loop.closed) {
        ctx.closePath();
        ctx.fillStyle = `${constellation.accent}18`;
        ctx.fill();
      }
      ctx.strokeStyle = `${constellation.accent}55`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 9]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  if (stage.deepSky) {
    const ds = toScreen(stage.deepSky.pos);
    const dg = ctx.createRadialGradient(ds.x, ds.y, 4, ds.x, ds.y, 72);
    dg.addColorStop(0, 'rgba(240,171,252,0.65)');
    dg.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(ds.x, ds.y, 72, 0, Math.PI * 2);
    ctx.fill();
  }

  // Linhas luminosas
  ctx.lineCap = 'round';
  for (const e of stage.edges) {
    const a = toScreen(e.a.pos);
    const b = toScreen(e.b.pos);
    ctx.strokeStyle = `${constellation.accent}55`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Estrelas com picos de difração e nomes limpos
  for (const st of stage.stars) {
    const p = toScreen(st.pos);
    const magNorm = Math.max(0.25, Math.min(1, (4.8 - st.mag) / 4.8));
    drawPosterStar(ctx, p.x, p.y, 10 + magNorm * 14, st.rgb);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(st.name, p.x, p.y + 38);
  }
  ctx.restore();

  // Título principal
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 84px Georgia, "Times New Roman", serif';
  ctx.fillText(constellation.name.toUpperCase(), W * 0.5, 1110);

  ctx.fillStyle = constellation.accent;
  ctx.font = '600 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${constellation.subtitle}  •  ${constellation.season}`, W * 0.5, 1162);

  // Mitologia + Curiosidade
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '400 22px system-ui, -apple-system, sans-serif';
  const afterMyth = wrapText(ctx, constellation.myth, W * 0.5, 1234, W - 220, 32);

  ctx.fillStyle = 'rgba(251,191,36,0.12)';
  ctx.strokeStyle = 'rgba(251,191,36,0.55)';
  ctx.lineWidth = 2;
  ctx.fillRect(110, afterMyth + 12, W - 220, 130);
  ctx.strokeRect(110, afterMyth + 12, W - 220, 130);

  ctx.fillStyle = '#fde68a';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  wrapText(ctx, `Sabias que? ${constellation.fact}`, W * 0.5, afterMyth + 56, W - 270, 28);

  // Rodapé
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`AURORA AR v8.1  •  Mais brilhante: ${constellation.brightest}  •  ${new Date().toLocaleDateString('pt-PT')}`, W * 0.5, H - 84);

  return canvas.toDataURL('image/png');
}

export function generateSolarPosterDataUrl(solarSnap, { dateLabel = 'Simulação livre', eventNote = 'Sistema Solar Kepleriano' } = {}) {
  const W = 1200;
  const H = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Fundo cósmico de museu
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#02050f');
  bg.addColorStop(0.45, '#07142b');
  bg.addColorStop(1, '#030712');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Estrelas circulares determinísticas
  let seed = 812026;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 260; i += 1) {
    const sx = rand() * W;
    const sy = rand() * H;
    const sr = 0.6 + rand() * 1.8;
    const alpha = 0.25 + rand() * 0.68;
    ctx.fillStyle = i % 6 === 0 ? `rgba(253,230,138,${alpha.toFixed(2)})` : `rgba(224,242,254,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moldura dupla
  ctx.strokeStyle = 'rgba(148,163,184,0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  ctx.strokeStyle = 'rgba(251,191,36,0.52)';
  ctx.strokeRect(54, 54, W - 108, H - 108);

  // Cabeçalho
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`OBSERVATÓRIO HELIOCÊNTRICO J2000  •  ${dateLabel.toUpperCase()}`, W * 0.5, 118);

  // Diagrama orbital visto de topo
  const cx = W * 0.5;
  const cy = 590;
  const scale = 92;

  const sunAura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 130);
  sunAura.addColorStop(0, 'rgba(255,245,190,0.98)');
  sunAura.addColorStop(0.28, 'rgba(251,146,60,0.68)');
  sunAura.addColorStop(1, 'rgba(251,146,60,0)');
  ctx.fillStyle = sunAura;
  ctx.beginPath();
  ctx.arc(cx, cy, 130, 0, Math.PI * 2);
  ctx.fill();

  const sunCore = ctx.createRadialGradient(cx - 6, cy - 6, 4, cx, cy, 34);
  sunCore.addColorStop(0, '#fffbeb');
  sunCore.addColorStop(0.7, '#f59e0b');
  sunCore.addColorStop(1, '#ea580c');
  ctx.fillStyle = sunCore;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();

  const bodies = solarSnap?.bodies || [];
  for (const b of bodies) {
    if (b.id === 'sun') continue;
    const rx = (b.semiMajor || 1) * scale;
    const e = b.eccentricity || 0;
    ctx.strokeStyle = `${b.accent || '#38bdf8'}44`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx - rx * e * 0.65, cy, rx, rx * Math.sqrt(Math.max(0.2, 1 - e * e)), 0, 0, Math.PI * 2);
    ctx.stroke();

    const px = cx + b.pos.x * scale;
    const py = cy + b.pos.z * scale;
    const pr = Math.max(5.5, b.radius * 92);

    if (b.id === 'saturn') {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(253,230,138,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 2.15, pr * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = b.accent || '#38bdf8';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 15px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.name, px, py + pr + 19);
  }

  // Faixa de comparação de escala relativa à Terra
  const barY = 1045;
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.strokeStyle = 'rgba(56,189,248,0.35)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(100, barY, W - 200, 128);
  ctx.strokeRect(100, barY, W - 200, 128);
  ctx.fillStyle = '#67e8f9';
  ctx.font = '700 14px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DIÂMETRO RELATIVO À TERRA (SOL = 109×)', 124, barY + 26);

  const cmpOrder = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
  const cmpNames = { mercury: 'Mer', venus: 'Vén', earth: 'Ter', mars: 'Mar', jupiter: 'Júp', saturn: 'Sat', uranus: 'Úra', neptune: 'Nep', pluto: 'Plu' };
  const cmpColors = { mercury: '#94a3b8', venus: '#eab308', earth: '#38bdf8', mars: '#ef4444', jupiter: '#d97706', saturn: '#fde68a', uranus: '#67e8f9', neptune: '#60a5fa', pluto: '#e2e8f0' };
  cmpOrder.forEach((id, i) => {
    const cxItem = 165 + i * 108;
    const rel = EPHEMERIS_ELEMENTS[id]?.relEarth || 1;
    const rr = Math.max(3, Math.min(28, rel * 2.5));
    ctx.fillStyle = cmpColors[id];
    ctx.beginPath();
    ctx.arc(cxItem, barY + 72, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${cmpNames[id]} ${rel >= 1 ? rel.toFixed(1) : rel.toFixed(2)}×`, cxItem, barY + 114);
  });

  // Título principal
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 80px Georgia, "Times New Roman", serif';
  ctx.fillText('SISTEMA SOLAR', W * 0.5, 1290);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 27px system-ui, -apple-system, sans-serif';
  ctx.fillText(eventNote, W * 0.5, 1344);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '400 21px system-ui, -apple-system, sans-serif';
  wrapText(ctx, 'Órbitas Keplerianas • 8 Planetas + Plutão • 12 Luas • Cometas Halley & Hale-Bopp • Cintura Principal & Kuiper', W * 0.5, 1412, W - 220, 30);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`AURORA AR v8.1  •  Efemérides didáticas J2000  •  ${new Date().toLocaleDateString('pt-PT')}`, W * 0.5, H - 84);

  return canvas.toDataURL('image/png');
}
