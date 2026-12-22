import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_PORT = Number(process.env.PORT || 3080);
export const HOST = process.env.HOST || '0.0.0.0';
const MAX_JSON_BYTES = 64 * 1024;
const MAX_SNAPSHOT_BYTES = 5 * 1024 * 1024;
const MAX_ANCHORS = 50;
const MAX_MEASUREMENTS = 30;
const MAX_SNAPSHOTS = 24;

export const ALLOWED_MODELS = new Set(['solar', 'dna', 'pavilion', 'crystal']);
export const ALLOWED_RENDER_MODES = new Set(['solid', 'hologram', 'exploded']);
export const ALLOWED_MOODS = new Set(['cosmos', 'cyber', 'aurora']);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream'
};

export const SCENE_PRESETS = [
  {
    id: 'solar',
    title: 'Observatório Solar',
    category: 'Astronomia',
    description: '8 planetas + Plutão, 12 luas, 2 cometas com cauda anti-solar, 420 asteroides, Cintura de Kuiper (320), Voyager 1, sombra nos anéis e Poço Gravitacional.',
    defaultScale: 1.0,
    recommendedMode: 'solid'
  },
  {
    id: 'dna',
    title: 'Hélice de DNA',
    category: 'Biologia',
    description: 'Dupla hélice tubular bio-luminescente com pares de bases pulsantes e partículas iónicas em espiral.',
    defaultScale: 1.05,
    recommendedMode: 'solid'
  },
  {
    id: 'pavilion',
    title: 'Pavilhão Espacial',
    category: 'Arquitetura',
    description: 'Atrium arquitetónico em titânio escovado com núcleo energético, cúpula geodésica e vista explodida.',
    defaultScale: 1.0,
    recommendedMode: 'solid'
  },
  {
    id: 'crystal',
    title: 'Astrolábio Armilar',
    category: 'Astro-Física',
    description: 'Esfera de Dyson com 3 anéis armilares dourados contra-rotativos, cápsula icosaédrica e singularidade quântica.',
    defaultScale: 1.1,
    recommendedMode: 'solid'
  }
];

function sanitizeText(value, maxLen = 48, fallback = 'Âncora AR') {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function clampNumber(value, min, max, fallback) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function validateAnchorInput(raw, existingId = null) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Payload de âncora inválido.');
  }
  const model = typeof raw.model === 'string' && ALLOWED_MODELS.has(raw.model) ? raw.model : null;
  if (!model) {
    throw new Error(`Modelo inválido. Permitidos: ${Array.from(ALLOWED_MODELS).join(', ')}`);
  }
  const mode = typeof raw.mode === 'string' && ALLOWED_RENDER_MODES.has(raw.mode) ? raw.mode : 'solid';
  const id = existingId || (typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{4,48}$/.test(raw.id)
    ? raw.id
    : `anc_${crypto.randomBytes(6).toString('hex')}`);

  return {
    id,
    model,
    label: sanitizeText(raw.label, 48, SCENE_PRESETS.find((p) => p.id === model)?.title || 'Âncora AR'),
    x: Number(clampNumber(raw.x, -8, 8, 0).toFixed(3)),
    y: Number(clampNumber(raw.y, 0, 4, 0).toFixed(3)),
    z: Number(clampNumber(raw.z, -8, 8, 0).toFixed(3)),
    scale: Number(clampNumber(raw.scale, 0.35, 2.5, 1).toFixed(3)),
    rotY: Number(clampNumber(raw.rotY, -Math.PI * 4, Math.PI * 4, 0).toFixed(4)),
    explode: Number(clampNumber(raw.explode, 0, 1, 0).toFixed(3)),
    mode,
    updatedAt: new Date().toISOString()
  };
}

export function validateMeasurementInput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Payload de medição inválido.');
  }
  const a = raw.a;
  const b = raw.b;
  if (!a || !b || typeof a.x !== 'number' || typeof a.z !== 'number' || typeof b.x !== 'number' || typeof b.z !== 'number') {
    throw new Error('Coordenadas A e B são obrigatórias.');
  }
  const ax = Number(clampNumber(a.x, -12, 12, 0).toFixed(3));
  const az = Number(clampNumber(a.z, -12, 12, 0).toFixed(3));
  const bx = Number(clampNumber(b.x, -12, 12, 0).toFixed(3));
  const bz = Number(clampNumber(b.z, -12, 12, 0).toFixed(3));
  const distanceMeters = Number(Math.hypot(bx - ax, bz - az).toFixed(3));
  if (distanceMeters < 0.02) {
    throw new Error('Distância mínima de medição: 2 cm.');
  }
  return {
    id: `msr_${crypto.randomBytes(6).toString('hex')}`,
    label: sanitizeText(raw.label, 36, `${(distanceMeters * 100).toFixed(0)} cm`),
    a: { x: ax, y: 0, z: az },
    b: { x: bx, y: 0, z: bz },
    distanceMeters,
    createdAt: new Date().toISOString()
  };
}

function defaultState() {
  return {
    anchors: [
      {
        id: 'anc_solar_default',
        model: 'solar',
        label: 'Sistema Solar',
        x: 0,
        y: 0,
        z: 0,
        scale: 1.0,
        rotY: 0.35,
        explode: 0,
        mode: 'solid',
        updatedAt: new Date().toISOString()
      }
    ],
    measurements: [],
    snapshots: [],
    settings: { mood: 'cosmos' }
  };
}

function createStorage(dataDir) {
  const statePath = path.join(dataDir, 'ar-state.json');
  const snapshotsDir = path.join(dataDir, 'snapshots');
  let queue = Promise.resolve();

  function withLock(task) {
    const run = queue.then(task, task);
    queue = run.catch(() => {});
    return run;
  }

  async function ensureDirs() {
    await fs.mkdir(snapshotsDir, { recursive: true });
  }

  async function readState() {
    await ensureDirs();
    try {
      const content = await fs.readFile(statePath, 'utf8');
      const parsed = JSON.parse(content);
      return {
        anchors: Array.isArray(parsed.anchors) ? parsed.anchors : [],
        measurements: Array.isArray(parsed.measurements) ? parsed.measurements : [],
        snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
        settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : { mood: 'cosmos' }
      };
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        const initial = defaultState();
        await writeState(initial);
        return initial;
      }
      throw err;
    }
  }

  async function writeState(state) {
    await ensureDirs();
    const tmpPath = `${statePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    await fs.rename(tmpPath, statePath);
  }

  async function mutate(fn) {
    return withLock(async () => {
      const state = await readState();
      const result = await fn(state);
      if (result?.commit !== false) {
        await writeState(state);
      }
      return result;
    });
  }

  return { statePath, snapshotsDir, ensureDirs, readState, writeState, mutate };
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin'
  });
  res.end(body);
}

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), xr-spatial-tracking=(self), accelerometer=(self), gyroscope=(self)');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; media-src 'self' blob:;"
  );
}

async function readBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > limitBytes) {
        settled = true;
        reject(Object.assign(new Error('Payload excede o limite permitido.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function safeResolve(baseDir, requestPath) {
  const decoded = decodeURIComponent(requestPath);
  if (decoded.includes('\0')) return null;
  const normalized = path.posix.normalize(decoded).replace(/^\/+/, '');
  const fullPath = path.resolve(baseDir, normalized);
  const baseWithSep = path.resolve(baseDir) + path.sep;
  if (fullPath !== path.resolve(baseDir) && !fullPath.startsWith(baseWithSep)) {
    return null;
  }
  return fullPath;
}

function getLanUrls(port) {
  const urls = [];
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        urls.push(`http://${info.address}:${port}`);
      }
    }
  }
  return urls;
}

function isPngBuffer(buf) {
  if (!buf || buf.length < 24) return false;
  return (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

export function createAppServer({
  publicDir = path.join(__dirname, 'public'),
  dataDir = path.join(__dirname, 'data'),
  docsDir = path.join(__dirname, 'docs')
} = {}) {
  const storage = createStorage(dataDir);

  const server = http.createServer(async (req, res) => {
    try {
      applySecurityHeaders(res);
      let url;
      try {
        url = new URL(req.url || '/', 'http://localhost');
      } catch {
        return sendJson(res, 400, { error: 'URL inválida.' });
      }
      const pathname = url.pathname;
      const method = (req.method || 'GET').toUpperCase();

      if (pathname === '/api/health' && method === 'GET') {
        const state = await storage.readState();
        return sendJson(res, 200, {
          status: 'ok',
          runtime: `node ${process.version}`,
          anchors: state.anchors.length,
          measurements: state.measurements.length,
          snapshots: state.snapshots.length,
          timestamp: new Date().toISOString()
        });
      }

      if (pathname === '/api/scenes' && method === 'GET') {
        return sendJson(res, 200, { scenes: SCENE_PRESETS });
      }

      if (pathname === '/api/state' && method === 'GET') {
        const state = await storage.readState();
        return sendJson(res, 200, state);
      }

      if (pathname === '/api/settings' && method === 'PUT') {
        const rawText = await readBody(req, MAX_JSON_BYTES);
        let parsed;
        try {
          parsed = JSON.parse(rawText || '{}');
        } catch {
          return sendJson(res, 400, { error: 'JSON inválido.' });
        }
        const mood = typeof parsed.mood === 'string' && ALLOWED_MOODS.has(parsed.mood) ? parsed.mood : null;
        if (!mood) {
          return sendJson(res, 400, { error: `Ambiente inválido. Permitidos: ${Array.from(ALLOWED_MOODS).join(', ')}` });
        }
        const out = await storage.mutate((state) => {
          state.settings = { ...(state.settings || {}), mood };
          return { status: 200, body: { settings: state.settings } };
        });
        return sendJson(res, out.status, out.body);
      }

      if (pathname === '/api/anchors' && method === 'GET') {
        const state = await storage.readState();
        return sendJson(res, 200, { anchors: state.anchors });
      }

      if (pathname === '/api/anchors' && method === 'POST') {
        const rawText = await readBody(req, MAX_JSON_BYTES);
        let parsed;
        try {
          parsed = JSON.parse(rawText || '{}');
        } catch {
          return sendJson(res, 400, { error: 'JSON inválido.' });
        }
        let anchor;
        try {
          anchor = validateAnchorInput(parsed);
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
        const out = await storage.mutate((state) => {
          const existingIdx = state.anchors.findIndex((a) => a.id === anchor.id);
          if (existingIdx < 0 && state.anchors.length >= MAX_ANCHORS) {
            return { commit: false, status: 409, body: { error: `Limite máximo de ${MAX_ANCHORS} âncoras atingido.` } };
          }
          if (existingIdx >= 0) {
            state.anchors[existingIdx] = anchor;
          } else {
            state.anchors.push(anchor);
          }
          return { status: 201, body: { anchor } };
        });
        return sendJson(res, out.status, out.body);
      }

      const anchorMatch = pathname.match(/^\/api\/anchors\/([a-zA-Z0-9_-]{4,48})$/);
      if (anchorMatch) {
        const anchorId = anchorMatch[1];
        if (method === 'PUT') {
          const rawText = await readBody(req, MAX_JSON_BYTES);
          let parsed;
          try {
            parsed = JSON.parse(rawText || '{}');
          } catch {
            return sendJson(res, 400, { error: 'JSON inválido.' });
          }
          const out = await storage.mutate((state) => {
            const idx = state.anchors.findIndex((a) => a.id === anchorId);
            if (idx < 0) return { commit: false, status: 404, body: { error: 'Âncora não encontrada.' } };
            let updated;
            try {
              updated = validateAnchorInput({ ...state.anchors[idx], ...parsed }, anchorId);
            } catch (err) {
              return { commit: false, status: 400, body: { error: err.message } };
            }
            state.anchors[idx] = updated;
            return { status: 200, body: { anchor: updated } };
          });
          return sendJson(res, out.status, out.body);
        }
        if (method === 'DELETE') {
          const out = await storage.mutate((state) => {
            const next = state.anchors.filter((a) => a.id !== anchorId);
            if (next.length === state.anchors.length) {
              return { commit: false, status: 404, body: { error: 'Âncora não encontrada.' } };
            }
            state.anchors = next;
            return { status: 200, body: { deleted: anchorId } };
          });
          return sendJson(res, out.status, out.body);
        }
      }

      if (pathname === '/api/anchors' && method === 'DELETE') {
        await storage.mutate((state) => {
          state.anchors = [];
        });
        return sendJson(res, 200, { cleared: true });
      }

      if (pathname === '/api/measurements' && method === 'GET') {
        const state = await storage.readState();
        return sendJson(res, 200, { measurements: state.measurements });
      }

      if (pathname === '/api/measurements' && method === 'POST') {
        const rawText = await readBody(req, MAX_JSON_BYTES);
        let parsed;
        try {
          parsed = JSON.parse(rawText || '{}');
        } catch {
          return sendJson(res, 400, { error: 'JSON inválido.' });
        }
        let measurement;
        try {
          measurement = validateMeasurementInput(parsed);
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
        const out = await storage.mutate((state) => {
          if (state.measurements.length >= MAX_MEASUREMENTS) {
            return { commit: false, status: 409, body: { error: `Limite máximo de ${MAX_MEASUREMENTS} medições atingido.` } };
          }
          state.measurements.push(measurement);
          return { status: 201, body: { measurement } };
        });
        return sendJson(res, out.status, out.body);
      }

      if (pathname === '/api/measurements' && method === 'DELETE') {
        await storage.mutate((state) => {
          state.measurements = [];
        });
        return sendJson(res, 200, { cleared: true });
      }

      if (pathname === '/api/snapshots' && method === 'GET') {
        const state = await storage.readState();
        return sendJson(res, 200, { snapshots: state.snapshots });
      }

      if (pathname === '/api/snapshots' && method === 'POST') {
        const rawText = await readBody(req, MAX_SNAPSHOT_BYTES + 8192);
        let parsed;
        try {
          parsed = JSON.parse(rawText || '{}');
        } catch {
          return sendJson(res, 400, { error: 'JSON inválido.' });
        }
        if (typeof parsed.dataUrl !== 'string' || !parsed.dataUrl.startsWith('data:image/png;base64,')) {
          return sendJson(res, 400, { error: 'Formato inválido. Esperado PNG em base64.' });
        }
        const base64 = parsed.dataUrl.slice('data:image/png;base64,'.length);
        const buf = Buffer.from(base64, 'base64');
        if (buf.length > MAX_SNAPSHOT_BYTES) {
          return sendJson(res, 413, { error: 'Imagem excede o limite de 5 MB.' });
        }
        if (!isPngBuffer(buf)) {
          return sendJson(res, 400, { error: 'Cabeçalho PNG inválido.' });
        }

        const id = `snap_${crypto.randomBytes(6).toString('hex')}`;
        const fileName = `${id}.png`;
        await storage.ensureDirs();
        await fs.writeFile(path.join(storage.snapshotsDir, fileName), buf);

        const meta = {
          id,
          fileName,
          url: `/api/snapshots/${fileName}`,
          label: sanitizeText(parsed.label, 48, 'Captura AR'),
          mode: sanitizeText(parsed.mode, 24, 'studio'),
          sizeBytes: buf.length,
          createdAt: new Date().toISOString()
        };
        await storage.mutate(async (state) => {
          state.snapshots.unshift(meta);
          while (state.snapshots.length > MAX_SNAPSHOTS) {
            const evicted = state.snapshots.pop();
            if (evicted?.fileName && /^[a-zA-Z0-9_-]+\.png$/.test(evicted.fileName)) {
              await fs.unlink(path.join(storage.snapshotsDir, evicted.fileName)).catch(() => {});
            }
          }
        });
        return sendJson(res, 201, { snapshot: meta });
      }

      const snapMatch = pathname.match(/^\/api\/snapshots\/([a-zA-Z0-9_-]+\.png)$/);
      if (snapMatch && method === 'GET') {
        const snapPath = safeResolve(storage.snapshotsDir, snapMatch[1]);
        if (!snapPath) return sendJson(res, 400, { error: 'Caminho inválido.' });
        try {
          const img = await fs.readFile(snapPath);
          res.writeHead(200, {
            'Content-Type': 'image/png',
            'Content-Length': img.length,
            'Cache-Control': 'public, max-age=3600'
          });
          res.end(img);
          return;
        } catch (err) {
          if (err?.code === 'ENOENT') return sendJson(res, 404, { error: 'Captura não encontrada.' });
          throw err;
        }
      }

      const snapDelMatch = pathname.match(/^\/api\/snapshots\/([a-zA-Z0-9_-]{4,48})$/);
      if (snapDelMatch && method === 'DELETE') {
        const id = snapDelMatch[1];
        const out = await storage.mutate(async (state) => {
          const found = state.snapshots.find((s) => s.id === id);
          if (!found) return { commit: false, status: 404, body: { error: 'Captura não encontrada.' } };
          state.snapshots = state.snapshots.filter((s) => s.id !== id);
          await fs.unlink(path.join(storage.snapshotsDir, found.fileName)).catch(() => {});
          return { status: 200, body: { deleted: id } };
        });
        return sendJson(res, out.status, out.body);
      }

      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: 'Endpoint de API não encontrado.' });
      }

      if (method !== 'GET' && method !== 'HEAD') {
        return sendJson(res, 405, { error: 'Método não permitido.' });
      }

      if (pathname === '/docs/RELATORIO_AR.md') {
        const docPath = safeResolve(docsDir, 'RELATORIO_AR.md');
        if (!docPath) return sendJson(res, 400, { error: 'Caminho inválido.' });
        const doc = await fs.readFile(docPath);
        res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Length': doc.length });
        if (method === 'HEAD') return res.end();
        return res.end(doc);
      }

      const targetRel = pathname === '/' ? 'index.html' : pathname;
      let filePath;
      try {
        filePath = safeResolve(publicDir, targetRel);
      } catch {
        return sendJson(res, 400, { error: 'URL malformada.' });
      }
      if (!filePath) return sendJson(res, 403, { error: 'Acesso negado.' });

      let stat;
      try {
        stat = await fs.stat(filePath);
      } catch (err) {
        if (err?.code === 'ENOENT') return sendJson(res, 404, { error: 'Recurso não encontrado.' });
        throw err;
      }

      if (stat.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
        stat = await fs.stat(filePath).catch(() => null);
        if (!stat) return sendJson(res, 404, { error: 'Recurso não encontrado.' });
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const content = await fs.readFile(filePath);
      const isVendor = pathname.startsWith('/vendor/');
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': content.length,
        'Cache-Control': isVendor
          ? 'public, max-age=604800, immutable'
          : 'no-store, no-cache, must-revalidate'
      });
      if (method === 'HEAD') return res.end();
      res.end(content);
    } catch (err) {
      const status = err?.statusCode || 500;
      sendJson(res, status, { error: status === 500 ? 'Erro interno do servidor.' : err.message });
    }
  });

  return server;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const server = createAppServer();
  server.listen(DEFAULT_PORT, HOST, () => {
    const lan = getLanUrls(DEFAULT_PORT);
    console.log('\n=========================================');
    console.log('  AURORA AR v8.1 — Servidor WebGL2 / WebAR');
    console.log('=========================================');
    console.log(`  Local:  http://localhost:${DEFAULT_PORT}`);
    if (lan.length) {
      for (const u of lan) console.log(`  Rede:   ${u} (HTTP)`);
      console.log('  Nota:   Para câmara no telemóvel, use túnel HTTPS ou localhost.');
    }
    console.log('  Mãos:   MediaPipe Hands local (WASM em /vendor/mediapipe)');
    console.log('  API:    /api/health, /api/scenes, /api/anchors, /api/measurements, /api/snapshots');
    console.log('=========================================\n');
  });
}
