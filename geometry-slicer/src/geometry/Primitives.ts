export interface GeometryData {
  positions: Float32Array;
  normals:   Float32Array;
  indices:   Uint32Array;
}

// ── Cube ──────────────────────────────────────────────────────────────────────
export function makeCube(size = 1): GeometryData {
  const h = size / 2;
  // 6 faces × 4 verts = 24 verts
  const positions: number[] = [];
  const normals:   number[] = [];
  const indices:   number[] = [];

  const faces = [
    { n: [ 0, 0, 1], corners: [[-h,-h, h],[h,-h, h],[h, h, h],[-h, h, h]] },
    { n: [ 0, 0,-1], corners: [[ h,-h,-h],[-h,-h,-h],[-h, h,-h],[ h, h,-h]] },
    { n: [ 0, 1, 0], corners: [[-h, h, h],[h, h, h],[h, h,-h],[-h, h,-h]] },
    { n: [ 0,-1, 0], corners: [[-h,-h,-h],[h,-h,-h],[h,-h, h],[-h,-h, h]] },
    { n: [ 1, 0, 0], corners: [[ h,-h, h],[h,-h,-h],[h, h,-h],[ h, h, h]] },
    { n: [-1, 0, 0], corners: [[-h,-h,-h],[-h,-h, h],[-h, h, h],[-h, h,-h]] },
  ];

  let vi = 0;
  for (const face of faces) {
    for (const c of face.corners) {
      positions.push(...c);
      normals.push(...face.n);
    }
    indices.push(vi,vi+1,vi+2, vi,vi+2,vi+3);
    vi += 4;
  }

  return {
    positions: new Float32Array(positions),
    normals:   new Float32Array(normals),
    indices:   new Uint32Array(indices),
  };
}

// ── Sphere ────────────────────────────────────────────────────────────────────
export function makeSphere(radius = 1, stacks = 24, slices = 24): GeometryData {
  const positions: number[] = [];
  const normals:   number[] = [];
  const indices:   number[] = [];

  for (let i = 0; i <= stacks; i++) {
    const phi = (Math.PI * i) / stacks;
    for (let j = 0; j <= slices; j++) {
      const theta = (2 * Math.PI * j) / slices;
      const x = Math.sin(phi) * Math.cos(theta);
      const y = Math.cos(phi);
      const z = Math.sin(phi) * Math.sin(theta);
      positions.push(x * radius, y * radius, z * radius);
      normals.push(x, y, z);
    }
  }

  for (let i = 0; i < stacks; i++) {
    for (let j = 0; j < slices; j++) {
      const a = i * (slices + 1) + j;
      const b = a + slices + 1;
      indices.push(a, b, a+1, b, b+1, a+1);
    }
  }

  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices) };
}

// ── Cylinder ──────────────────────────────────────────────────────────────────
export function makeCylinder(radius = 0.6, height = 2, slices = 32): GeometryData {
  const positions: number[] = [];
  const normals:   number[] = [];
  const indices:   number[] = [];
  const h = height / 2;

  // Side
  for (let i = 0; i <= slices; i++) {
    const theta = (2 * Math.PI * i) / slices;
    const cos = Math.cos(theta), sin = Math.sin(theta);
    positions.push(cos*radius, -h, sin*radius);
    normals.push(cos, 0, sin);
    positions.push(cos*radius,  h, sin*radius);
    normals.push(cos, 0, sin);
  }
  for (let i = 0; i < slices; i++) {
    const b = i * 2;
    indices.push(b, b+1, b+2, b+1, b+3, b+2);
  }

  // Caps
  const addCap = (y: number, ny: number) => {
    const ci = positions.length / 3;
    positions.push(0, y, 0); normals.push(0, ny, 0);
    for (let i = 0; i <= slices; i++) {
      const theta = (2 * Math.PI * i) / slices;
      positions.push(Math.cos(theta)*radius, y, Math.sin(theta)*radius);
      normals.push(0, ny, 0);
    }
    for (let i = 0; i < slices; i++) {
      if (ny > 0) indices.push(ci, ci+i+1, ci+i+2);
      else        indices.push(ci, ci+i+2, ci+i+1);
    }
  };
  addCap(-h, -1);
  addCap( h,  1);

  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices) };
}

// ── Torus ─────────────────────────────────────────────────────────────────────
export function makeTorus(R = 0.8, r = 0.3, segs = 32, sides = 16): GeometryData {
  const positions: number[] = [];
  const normals:   number[] = [];
  const indices:   number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = (2 * Math.PI * i) / segs;
    const cosu = Math.cos(u), sinu = Math.sin(u);
    for (let j = 0; j <= sides; j++) {
      const v = (2 * Math.PI * j) / sides;
      const cosv = Math.cos(v), sinv = Math.sin(v);
      const x = (R + r * cosv) * cosu;
      const y = r * sinv;
      const z = (R + r * cosv) * sinu;
      positions.push(x, y, z);
      normals.push(cosv * cosu, sinv, cosv * sinu);
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      indices.push(a, b, a+1, b, b+1, a+1);
    }
  }

  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices) };
}