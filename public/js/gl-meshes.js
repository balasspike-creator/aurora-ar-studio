// Geradores de malhas 3D indexadas de alta densidade para WebGL2 (zero dependências).
// Formato de cada malha: { positions: Float32Array, normals: Float32Array, uvs: Float32Array, indices: Uint16Array }

export function createSphereMesh(radius = 1, latSeg = 26, lonSeg = 38) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= latSeg; i += 1) {
    const v = i / latSeg;
    const lat = -Math.PI * 0.5 + v * Math.PI;
    const cl = Math.cos(lat);
    const sl = Math.sin(lat);
    for (let j = 0; j <= lonSeg; j += 1) {
      const u = j / lonSeg;
      const lon = u * Math.PI * 2;
      const nx = cl * Math.cos(lon);
      const ny = sl;
      const nz = cl * Math.sin(lon);
      positions.push(nx * radius, ny * radius, nz * radius);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
    }
  }

  const row = lonSeg + 1;
  for (let i = 0; i < latSeg; i += 1) {
    for (let j = 0; j < lonSeg; j += 1) {
      const a = i * row + j;
      const b = a + row;
      const c = b + 1;
      const d = a + 1;
      // Winding anti-horário externo (CCW)
      indices.push(a, b, c, a, c, d);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices)
  };
}

export function createTorusMesh(majorR = 1, minorR = 0.06, majorSeg = 52, minorSeg = 16) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= majorSeg; i += 1) {
    const u = i / majorSeg;
    const theta = u * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    for (let j = 0; j <= minorSeg; j += 1) {
      const v = j / minorSeg;
      const phi = v * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const r = majorR + minorR * cp;
      positions.push(r * ct, minorR * sp, r * st);
      normals.push(cp * ct, sp, cp * st);
      uvs.push(u, v);
    }
  }

  const row = minorSeg + 1;
  for (let i = 0; i < majorSeg; i += 1) {
    for (let j = 0; j < minorSeg; j += 1) {
      const a = i * row + j;
      const b = a + row;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, c, b, a, d, c);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices)
  };
}

export function createAnnulusMesh(innerR = 1.35, outerR = 2.35, segs = 72) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const a = t * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Vértice interior (u=0) e exterior (u=1) para faixas radiais no shader de Saturno
    positions.push(ca * innerR, 0, sa * innerR);
    normals.push(0, 1, 0);
    uvs.push(0, t);

    positions.push(ca * outerR, 0, sa * outerR);
    normals.push(0, 1, 0);
    uvs.push(1, t);
  }

  for (let i = 0; i < segs; i += 1) {
    const i0 = i * 2;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const i3 = i0 + 3;
    indices.push(i0, i1, i3, i0, i3, i2);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices)
  };
}

export function createCylinderMesh(radiusTop = 1, radiusBot = 1, height = 1, segs = 24) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const hh = height * 0.5;
  const slope = (radiusBot - radiusTop) / Math.max(height, 0.001);
  const invLen = 1 / Math.hypot(1, slope);

  // Lateral
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const a = u * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    positions.push(ca * radiusBot, -hh, sa * radiusBot);
    normals.push(ca * invLen, slope * invLen, sa * invLen);
    uvs.push(u, 0);

    positions.push(ca * radiusTop, hh, sa * radiusTop);
    normals.push(ca * invLen, slope * invLen, sa * invLen);
    uvs.push(u, 1);
  }
  for (let i = 0; i < segs; i += 1) {
    const i0 = i * 2;
    indices.push(i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2);
  }

  // Tampa superior
  const topCenter = positions.length / 3;
  positions.push(0, hh, 0);
  normals.push(0, 1, 0);
  uvs.push(0.5, 0.5);
  for (let i = 0; i <= segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    positions.push(Math.cos(a) * radiusTop, hh, Math.sin(a) * radiusTop);
    normals.push(0, 1, 0);
    uvs.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  for (let i = 0; i < segs; i += 1) {
    indices.push(topCenter, topCenter + i + 2, topCenter + i + 1);
  }

  // Tampa inferior
  const botCenter = positions.length / 3;
  positions.push(0, -hh, 0);
  normals.push(0, -1, 0);
  uvs.push(0.5, 0.5);
  for (let i = 0; i <= segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    positions.push(Math.cos(a) * radiusBot, -hh, Math.sin(a) * radiusBot);
    normals.push(0, -1, 0);
    uvs.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  for (let i = 0; i < segs; i += 1) {
    indices.push(botCenter, botCenter + i + 1, botCenter + i + 2);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices)
  };
}

export function createBoxMesh(w = 1, h = 1, d = 1) {
  const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
  const faces = [
    // +Z
    { n: [0, 0, 1], v: [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]] },
    // -Z
    { n: [0, 0, -1], v: [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]] },
    // +Y
    { n: [0, 1, 0], v: [[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]] },
    // -Y
    { n: [0, -1, 0], v: [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]] },
    // +X
    { n: [1, 0, 0], v: [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]] },
    // -X
    { n: [-1, 0, 0], v: [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]] }
  ];
  const positions = [], normals = [], uvs = [], indices = [];
  let offset = 0;
  for (const f of faces) {
    for (let i = 0; i < 4; i += 1) {
      positions.push(...f.v[i]);
      normals.push(...f.n);
    }
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
    offset += 4;
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices)
  };
}

export function createIcosahedronMesh(radius = 1) {
  const t = (1 + Math.sqrt(5)) * 0.5;
  const rawVerts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
  ].map((v) => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [(v[0] / l) * radius, (v[1] / l) * radius, (v[2] / l) * radius];
  });

  const tris = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
  ];

  // Flat-shaded faceted diamond normals
  const positions = [], normals = [], uvs = [], indices = [];
  let idx = 0;
  for (const [a, b, c] of tris) {
    const va = rawVerts[a], vb = rawVerts[b], vc = rawVerts[c];
    const e1 = [vb[0] - va[0], vb[1] - va[1], vb[2] - va[2]];
    const e2 = [vc[0] - va[0], vc[1] - va[1], vc[2] - va[2]];
    const nx = e1[1] * e2[2] - e1[2] * e2[1];
    const ny = e1[2] * e2[0] - e1[0] * e2[2];
    const nz = e1[0] * e2[1] - e1[1] * e2[0];
    const nl = Math.hypot(nx, ny, nz) || 1;
    positions.push(...va, ...vb, ...vc);
    normals.push(nx / nl, ny / nl, nz / nl, nx / nl, ny / nl, nz / nl, nx / nl, ny / nl, nz / nl);
    uvs.push(0, 0, 1, 0, 0.5, 1);
    indices.push(idx, idx + 1, idx + 2);
    idx += 3;
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices)
  };
}

export function createHelixTubeMesh({
  radius = 0.36,
  height = 1.75,
  turns = 1.65,
  tubeRadius = 0.036,
  phaseOffset = 0,
  pathSegs = 68,
  radialSegs = 12
} = {}) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= pathSegs; i += 1) {
    const t = i / pathSegs;
    const angle = t * Math.PI * 2 * turns + phaseOffset;
    const cx = Math.cos(angle) * radius;
    const cy = 0.14 + t * height;
    const cz = Math.sin(angle) * radius;

    // Tangente analítica da hélice
    const dTheta = Math.PI * 2 * turns;
    const tx = -Math.sin(angle) * radius * dTheta;
    const ty = height;
    const tz = Math.cos(angle) * radius * dTheta;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const T = [tx / tLen, ty / tLen, tz / tLen];

    // Normal radial apontando para fora do eixo Y
    const N0 = [-Math.cos(angle), 0, -Math.sin(angle)];
    // Binormal B = T x N0
    const bx = T[1] * N0[2] - T[2] * N0[1];
    const by = T[2] * N0[0] - T[0] * N0[2];
    const bz = T[0] * N0[1] - T[1] * N0[0];
    const bLen = Math.hypot(bx, by, bz) || 1;
    const B = [bx / bLen, by / bLen, bz / bLen];
    // Re-ortogonaliza N = B x T
    const N = [
      B[1] * T[2] - B[2] * T[1],
      B[2] * T[0] - B[0] * T[2],
      B[0] * T[1] - B[1] * T[0]
    ];

    for (let j = 0; j <= radialSegs; j += 1) {
      const v = j / radialSegs;
      const phi = v * Math.PI * 2;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const nx = N[0] * cp + B[0] * sp;
      const ny = N[1] * cp + B[1] * sp;
      const nz = N[2] * cp + B[2] * sp;
      positions.push(cx + nx * tubeRadius, cy + ny * tubeRadius, cz + nz * tubeRadius);
      normals.push(nx, ny, nz);
      uvs.push(t, v);
    }
  }

  const row = radialSegs + 1;
  for (let i = 0; i < pathSegs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * row + j;
      const b = a + row;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, c, b, a, d, c);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices)
  };
}

export function createFloorQuad(halfSize = 11.5) {
  return {
    positions: new Float32Array([
      -halfSize, 0, -halfSize,
      -halfSize, 0, halfSize,
      halfSize, 0, halfSize,
      halfSize, 0, -halfSize
    ]),
    normals: new Float32Array([
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
      0, 1, 0
    ]),
    uvs: new Float32Array([0, 0, 0, 1, 1, 1, 1, 0]),
    indices: new Uint16Array([0, 1, 2, 0, 2, 3])
  };
}

export function createSubdividedFloor(halfSize = 13.0, segs = 68) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const row = segs + 1;

  for (let i = 0; i <= segs; i += 1) {
    const v = i / segs;
    const z = -halfSize + v * halfSize * 2;
    for (let j = 0; j <= segs; j += 1) {
      const u = j / segs;
      const x = -halfSize + u * halfSize * 2;
      positions.push(x, 0, z);
      normals.push(0, 1, 0);
      uvs.push(u, v);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < segs; j += 1) {
      const a = i * row + j;
      const b = a + row;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, c, a, c, d);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices)
  };
}

export function createProminenceArcMesh(majorR = 0.24, tubeR = 0.014, arcSegs = 28, radialSegs = 8) {
  // Arco semicircular de plasma (proeminência magnética solar)
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= arcSegs; i += 1) {
    const u = i / arcSegs;
    const theta = u * Math.PI;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const cx = ct * majorR;
    const cy = st * majorR;
    // Afila levemente nas extremidades
    const rScale = tubeR * (0.45 + 0.55 * Math.sin(u * Math.PI));

    for (let j = 0; j <= radialSegs; j += 1) {
      const v = j / radialSegs;
      const phi = v * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const nx = ct * cp;
      const ny = st * cp;
      const nz = sp;
      positions.push(cx + nx * rScale, cy + ny * rScale, nz * rScale);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
    }
  }
  const row = radialSegs + 1;
  for (let i = 0; i < arcSegs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * row + j;
      const b = a + row;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, c, b, a, d, c);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices)
  };
}
