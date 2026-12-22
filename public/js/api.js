// Cliente de persistência AR com sincronização ao servidor Node.js e fallback local (localStorage).

const LOCAL_KEY = 'aurora_ar_state_v1';

const FALLBACK_STATE = {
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
  snapshots: []
};

function readLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return structuredClone(FALLBACK_STATE);
    const parsed = JSON.parse(raw);
    return {
      anchors: Array.isArray(parsed.anchors) ? parsed.anchors : [],
      measurements: Array.isArray(parsed.measurements) ? parsed.measurements : [],
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : []
    };
  } catch {
    return structuredClone(FALLBACK_STATE);
  }
}

function writeLocal(state) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
  } catch {
    // Quota ou modo privado sem escrita: ignora silenciosamente.
  }
}

async function fetchJson(url, options = {}) {
  if (location.protocol === 'file:') {
    throw new Error('offline-file-protocol');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const err = new Error(errBody.error || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

export class ArApiClient {
  constructor() {
    this.online = false;
  }

  async loadState() {
    try {
      const data = await fetchJson('/api/state', { method: 'GET' });
      this.online = true;
      writeLocal(data);
      return { state: data, online: true };
    } catch {
      this.online = false;
      return { state: readLocal(), online: false };
    }
  }

  async createAnchor(anchor) {
    if (this.online) {
      try {
        const res = await fetchJson('/api/anchors', { method: 'POST', body: JSON.stringify(anchor) });
        return res.anchor;
      } catch (err) {
        if (err.status && err.status < 500) throw err;
        this.online = false;
      }
    }
    const local = readLocal();
    const created = {
      ...anchor,
      id: anchor.id || `anc_${Date.now().toString(36)}`,
      updatedAt: new Date().toISOString()
    };
    local.anchors.push(created);
    writeLocal(local);
    return created;
  }

  async updateAnchor(id, patch) {
    if (this.online) {
      try {
        const res = await fetchJson(`/api/anchors/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(patch)
        });
        return res.anchor;
      } catch (err) {
        if (!err.status || err.status >= 500) this.online = false;
        if (err.status === 404) return null;
      }
    }
    const local = readLocal();
    const idx = local.anchors.findIndex((a) => a.id === id);
    if (idx >= 0) {
      local.anchors[idx] = { ...local.anchors[idx], ...patch, updatedAt: new Date().toISOString() };
      writeLocal(local);
      return local.anchors[idx];
    }
    return null;
  }

  async deleteAnchor(id) {
    if (this.online) {
      try {
        await fetchJson(`/api/anchors/${encodeURIComponent(id)}`, { method: 'DELETE' });
        return true;
      } catch (err) {
        if (err.status === 404) return false;
        if (!err.status || err.status >= 500) this.online = false;
      }
    }
    const local = readLocal();
    local.anchors = local.anchors.filter((a) => a.id !== id);
    writeLocal(local);
    return true;
  }

  async saveMeasurement(measurement) {
    if (this.online) {
      try {
        const res = await fetchJson('/api/measurements', {
          method: 'POST',
          body: JSON.stringify(measurement)
        });
        return res.measurement;
      } catch (err) {
        if (err.status && err.status < 500) throw err;
        this.online = false;
      }
    }
    const local = readLocal();
    const dist = Math.hypot(measurement.b.x - measurement.a.x, measurement.b.z - measurement.a.z);
    const created = {
      id: `msr_${Date.now().toString(36)}`,
      a: measurement.a,
      b: measurement.b,
      distanceMeters: Number(dist.toFixed(3)),
      label: `${Math.round(dist * 100)} cm`,
      createdAt: new Date().toISOString()
    };
    local.measurements.push(created);
    writeLocal(local);
    return created;
  }

  async clearMeasurements() {
    if (this.online) {
      try {
        await fetchJson('/api/measurements', { method: 'DELETE' });
        return true;
      } catch (err) {
        if (err.status && err.status < 500) return false;
        this.online = false;
      }
    }
    const local = readLocal();
    local.measurements = [];
    writeLocal(local);
    return true;
  }

  async uploadSnapshot({ dataUrl, label, mode }) {
    if (this.online) {
      try {
        const res = await fetchJson('/api/snapshots', {
          method: 'POST',
          body: JSON.stringify({ dataUrl, label, mode })
        });
        return res.snapshot;
      } catch (err) {
        if (!err.status || err.status >= 500) this.online = false;
      }
    }
    return {
      id: `local_${Date.now().toString(36)}`,
      url: dataUrl,
      label,
      mode,
      createdAt: new Date().toISOString(),
      localOnly: true
    };
  }

  async saveSettings(settings) {
    if (this.online) {
      try {
        const res = await fetchJson('/api/settings', {
          method: 'PUT',
          body: JSON.stringify(settings)
        });
        return res.settings;
      } catch (err) {
        if (!err.status || err.status >= 500) this.online = false;
      }
    }
    const local = readLocal();
    local.settings = { ...(local.settings || {}), ...settings };
    writeLocal(local);
    return local.settings;
  }

  async deleteSnapshot(id) {
    if (this.online && !id.startsWith('local_')) {
      try {
        await fetchJson(`/api/snapshots/${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch (err) {
        if (!err.status || err.status >= 500) this.online = false;
      }
    }
  }
}
