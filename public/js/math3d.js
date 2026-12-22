// Motor matemático 3D sem dependências (sistema destro, eixo +Y para cima, plano do chão em y = 0).

export const NEAR_PLANE = 0.15;

export function vec3(x = 0, y = 0, z = 0) {
  return { x, y, z };
}

export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(v, s) {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

export function length(v) {
  return Math.hypot(v.x, v.y, v.z);
}

export function normalize(v) {
  const len = length(v);
  if (len < 1e-8) return { x: 0, y: 0, z: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function rotateY(v, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
}

export function rotateX(v, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x, y: v.y * c - v.z * s, z: v.y * s + v.z * c };
}

export function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

export function createCameraBasis({ pos, yaw, pitch, roll = 0, fovDeg = 52, width = 1280, height = 720 }) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);

  // Direção forward: yaw=0 olha para -Z, pitch positivo olha para cima.
  const forward = normalize({ x: sy * cp, y: sp, z: -cy * cp });
  const worldUp = { x: 0, y: 1, z: 0 };
  let right = normalize(cross(forward, worldUp));
  if (length(right) < 1e-5) {
    right = { x: 1, y: 0, z: 0 };
  }
  let up = normalize(cross(right, forward));

  if (Math.abs(roll) > 1e-4) {
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const newRight = add(scale(right, cr), scale(up, sr));
    const newUp = sub(scale(up, cr), scale(right, sr));
    right = newRight;
    up = newUp;
  }

  const focal = (Math.max(height, 1) * 0.5) / Math.tan(((fovDeg * Math.PI) / 180) * 0.5);
  return { pos, forward, right, up, focal, width, height };
}

export function createOrbitCamera({
  target = { x: 0, y: 0.72, z: 0 },
  distance = 4.5,
  yaw = 0.58,
  pitch = 0.34,
  roll = 0,
  fovDeg = 52,
  width = 1280,
  height = 720
}) {
  const safePitch = clamp(pitch, target.y > 1.2 ? -0.95 : 0.06, 1.38);
  const safeDist = clamp(distance, 0.36, 22);
  const cp = Math.cos(safePitch);
  const sp = Math.sin(safePitch);
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);

  const pos = {
    x: target.x + safeDist * cp * sy,
    y: Math.max(0.28, target.y + safeDist * sp),
    z: target.z + safeDist * cp * cy
  };

  // Calcula yaw/pitch exatos para olhar da câmara até target.
  const lookDir = normalize(sub(target, pos));
  const lookPitch = Math.asin(clamp(lookDir.y, -0.999, 0.999));
  const lookYaw = Math.atan2(lookDir.x, -lookDir.z);

  return createCameraBasis({
    pos,
    yaw: lookYaw,
    pitch: lookPitch,
    roll,
    fovDeg,
    width,
    height
  });
}

export function worldToCamera(p, cam) {
  const d = sub(p, cam.pos);
  return {
    x: dot(d, cam.right),
    y: dot(d, cam.up),
    z: dot(d, cam.forward)
  };
}

export function cameraToScreen(c, cam) {
  const invZ = 1 / c.z;
  return {
    x: cam.width * 0.5 + c.x * cam.focal * invZ,
    y: cam.height * 0.5 - c.y * cam.focal * invZ,
    z: c.z
  };
}

export function projectPoint(p, cam) {
  const c = worldToCamera(p, cam);
  if (c.z < NEAR_PLANE) return null;
  return cameraToScreen(c, cam);
}

export function clipSegmentToNear(aWorld, bWorld, cam, near = NEAR_PLANE) {
  const a = worldToCamera(aWorld, cam);
  const b = worldToCamera(bWorld, cam);
  if (a.z < near && b.z < near) return null;
  let p0 = a;
  let p1 = b;
  if (a.z < near) {
    const t = (near - a.z) / (b.z - a.z);
    p0 = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: near };
  } else if (b.z < near) {
    const t = (near - b.z) / (a.z - b.z);
    p1 = { x: b.x + (a.x - b.x) * t, y: b.y + (a.y - b.y) * t, z: near };
  }
  return [cameraToScreen(p0, cam), cameraToScreen(p1, cam)];
}

export function clipPolygonToNear(worldVerts, cam, near = NEAR_PLANE) {
  const input = worldVerts.map((v) => worldToCamera(v, cam));
  const out = [];
  for (let i = 0; i < input.length; i += 1) {
    const cur = input[i];
    const prev = input[(i + input.length - 1) % input.length];
    const curIn = cur.z >= near;
    const prevIn = prev.z >= near;
    if (curIn) {
      if (!prevIn) {
        const t = (near - prev.z) / (cur.z - prev.z);
        out.push({
          x: prev.x + (cur.x - prev.x) * t,
          y: prev.y + (cur.y - prev.y) * t,
          z: near
        });
      }
      out.push(cur);
    } else if (prevIn) {
      const t = (near - prev.z) / (cur.z - prev.z);
      out.push({
        x: prev.x + (cur.x - prev.x) * t,
        y: prev.y + (cur.y - prev.y) * t,
        z: near
      });
    }
  }
  if (out.length < 3) return null;
  return out.map((c) => cameraToScreen(c, cam));
}

export function screenRayToFloor(sx, sy, cam, planeY = 0, maxDistance = 12) {
  const ndcX = (sx - cam.width * 0.5) / cam.focal;
  const ndcY = (cam.height * 0.5 - sy) / cam.focal;
  const dir = normalize(
    add(add(scale(cam.right, ndcX), scale(cam.up, ndcY)), cam.forward)
  );
  if (Math.abs(dir.y) < 1e-4) return null;
  const t = (planeY - cam.pos.y) / dir.y;
  if (t <= 0.08 || t > maxDistance * 2.5) return null;
  const hit = add(cam.pos, scale(dir, t));
  if (Math.hypot(hit.x, hit.z) > maxDistance) return null;
  return { x: hit.x, y: planeY, z: hit.z, distance: t };
}

export function transformLocalToWorld(local, anchor) {
  const scaled = scale(local, anchor.scale);
  const rotated = rotateY(scaled, anchor.rotY);
  return {
    x: rotated.x + anchor.x,
    y: rotated.y + anchor.y,
    z: rotated.z + anchor.z
  };
}

export function computeFaceNormal(verts) {
  if (verts.length < 3) return { x: 0, y: 1, z: 0 };
  // Método de Newell: imune a arestas degeneradas (ex.: polos de esfera).
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let i = 0; i < verts.length; i += 1) {
    const cur = verts[i];
    const next = verts[(i + 1) % verts.length];
    nx += (cur.y - next.y) * (cur.z + next.z);
    ny += (cur.z - next.z) * (cur.x + next.x);
    nz += (cur.x - next.x) * (cur.y + next.y);
  }
  return normalize({ x: nx, y: ny, z: nz });
}

export function parseHexColor(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0
  };
}

export function shadeColor(hex, intensity, alpha = 1, rim = 0) {
  const { r, g, b } = parseHexColor(hex);
  const factor = clamp(intensity, 0.16, 1.45);
  const nr = Math.round(clamp(r * factor + 215 * rim, 0, 255));
  const ng = Math.round(clamp(g * factor + 245 * rim, 0, 255));
  const nb = Math.round(clamp(b * factor + 255 * rim, 0, 255));
  return alpha >= 0.999 ? `rgb(${nr},${ng},${nb})` : `rgba(${nr},${ng},${nb},${alpha.toFixed(3)})`;
}
