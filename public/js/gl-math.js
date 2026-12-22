// Matemática matricial WebGL2 em Float32Array (column-major, compatível com GLSL).

export function mat4Identity() {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
}

export function mat4Multiply(a, b, out = new Float32Array(16)) {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  for (let i = 0; i < 4; i += 1) {
    const b0 = b[i * 4];
    const b1 = b[i * 4 + 1];
    const b2 = b[i * 4 + 2];
    const b3 = b[i * 4 + 3];
    out[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  }
  return out;
}

export function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / Math.max(aspect, 0.01);
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4FromBasis(cam) {
  // Constrói View Matrix diretamente a partir da base (right, up, forward, pos) de math3d.js
  // para garantir alinhamento pixel-a-pixel com o overlay HUD Canvas 2D!
  const { right: r, up: u, forward: f, pos: p } = cam;
  const out = new Float32Array(16);
  // Em view space OpenGL, a câmara olha para -Z.
  out[0] = r.x;  out[4] = r.y;  out[8]  = r.z;  out[12] = -(r.x * p.x + r.y * p.y + r.z * p.z);
  out[1] = u.x;  out[5] = u.y;  out[9]  = u.z;  out[13] = -(u.x * p.x + u.y * p.y + u.z * p.z);
  out[2] = -f.x; out[6] = -f.y; out[10] = -f.z; out[14] = (f.x * p.x + f.y * p.y + f.z * p.z);
  out[3] = 0;    out[7] = 0;    out[11] = 0;    out[15] = 1;
  return out;
}

export function mat4TRS(tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);

  // Ordem Y * X * Z
  const r00 = (cy * cz + syr * sxr * szr) * sx;
  const r01 = (cx * szr) * sx;
  const r02 = (-syr * cz + cy * sxr * szr) * sx;

  const r10 = (-cy * szr + syr * sxr * cz) * sy;
  const r11 = (cx * cz) * sy;
  const r12 = (syr * szr + cy * sxr * cz) * sy;

  const r20 = (syr * cx) * sz;
  const r21 = (-sxr) * sz;
  const r22 = (cy * cx) * sz;

  const out = new Float32Array(16);
  out[0] = r00; out[4] = r10; out[8]  = r20; out[12] = tx;
  out[1] = r01; out[5] = r11; out[9]  = r21; out[13] = ty;
  out[2] = r02; out[6] = r12; out[10] = r22; out[14] = tz;
  out[3] = 0;   out[7] = 0;   out[11] = 0;   out[15] = 1;
  return out;
}

export function mat3NormalFromMat4(m) {
  const a00 = m[0], a01 = m[1], a02 = m[2];
  const a10 = m[4], a11 = m[5], a12 = m[6];
  const a20 = m[8], a21 = m[9], a22 = m[10];

  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;

  let det = a00 * b01 + a01 * b11 + a02 * b21;
  if (Math.abs(det) < 1e-8) {
    return new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  }
  det = 1.0 / det;
  return new Float32Array([
    b01 * det,
    (-a22 * a01 + a02 * a21) * det,
    (a12 * a01 - a02 * a11) * det,
    b11 * det,
    (a22 * a00 - a02 * a20) * det,
    (-a12 * a00 + a02 * a10) * det,
    b21 * det,
    (-a21 * a00 + a01 * a20) * det,
    (a11 * a00 - a01 * a10) * det
  ]);
}

export function hexToRgbNorm(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    (parseInt(full.slice(0, 2), 16) || 0) / 255,
    (parseInt(full.slice(2, 4), 16) || 0) / 255,
    (parseInt(full.slice(4, 6), 16) || 0) / 255
  ];
}
