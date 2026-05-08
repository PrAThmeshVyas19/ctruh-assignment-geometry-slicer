import { vec3 } from 'gl-matrix';
import type { GeometryData } from './Primitives';

export interface Plane {
  normal: vec3;
  point: vec3;
}

export class MeshCutter {
  /**
   * Slices a geometry by a plane, returning two separate GeometryData objects.
   */
  static cut(geo: GeometryData, plane: Plane): { above: GeometryData, below: GeometryData } {
    const { positions, normals, indices } = geo;
    const planeNormal = plane.normal;
    const planePoint  = plane.point;

    const abovePos: number[] = [];
    const aboveNor: number[] = [];
    const aboveIdx: number[] = [];
    const aboveMap = new Map<string, number>();

    const belowPos: number[] = [];
    const belowNor: number[] = [];
    const belowIdx: number[] = [];
    const belowMap = new Map<string, number>();

    const capPoints: vec3[] = [];

    const addV = (posArr: number[], norArr: number[], map: Map<string, number>, x: number, y: number, z: number, nx: number, ny: number, nz: number, key: string) => {
      if (map.has(key)) return map.get(key)!;
      const idx = posArr.length / 3;
      posArr.push(x, y, z);
      norArr.push(nx, ny, nz);
      map.set(key, idx);
      return idx;
    };

    const distances = new Float32Array(positions.length / 3);
    for (let i = 0; i < positions.length / 3; i++) {
      const p: vec3 = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
      const v: vec3 = vec3.sub(vec3.create(), p, planePoint) as vec3;
      distances[i] = vec3.dot(v, planeNormal);
    }

    for (let i = 0; i < indices.length; i += 3) {
      const vIdx = [indices[i], indices[i + 1], indices[i + 2]];
      const above: number[] = [];
      const below: number[] = [];

      for (const idx of vIdx) {
        if (distances[idx] >= 0) above.push(idx);
        else below.push(idx);
      }

      if (above.length === 3) {
        const i0 = addV(abovePos, aboveNor, aboveMap, positions[vIdx[0]*3], positions[vIdx[0]*3+1], positions[vIdx[0]*3+2], normals[vIdx[0]*3], normals[vIdx[0]*3+1], normals[vIdx[0]*3+2], `o${vIdx[0]}`);
        const i1 = addV(abovePos, aboveNor, aboveMap, positions[vIdx[1]*3], positions[vIdx[1]*3+1], positions[vIdx[1]*3+2], normals[vIdx[1]*3], normals[vIdx[1]*3+1], normals[vIdx[1]*3+2], `o${vIdx[1]}`);
        const i2 = addV(abovePos, aboveNor, aboveMap, positions[vIdx[2]*3], positions[vIdx[2]*3+1], positions[vIdx[2]*3+2], normals[vIdx[2]*3], normals[vIdx[2]*3+1], normals[vIdx[2]*3+2], `o${vIdx[2]}`);
        aboveIdx.push(i0, i1, i2);
      } else if (below.length === 3) {
        const i0 = addV(belowPos, belowNor, belowMap, positions[vIdx[0]*3], positions[vIdx[0]*3+1], positions[vIdx[0]*3+2], normals[vIdx[0]*3], normals[vIdx[0]*3+1], normals[vIdx[0]*3+2], `o${vIdx[0]}`);
        const i1 = addV(belowPos, belowNor, belowMap, positions[vIdx[1]*3], positions[vIdx[1]*3+1], positions[vIdx[1]*3+2], normals[vIdx[1]*3], normals[vIdx[1]*3+1], normals[vIdx[1]*3+2], `o${vIdx[1]}`);
        const i2 = addV(belowPos, belowNor, belowMap, positions[vIdx[2]*3], positions[vIdx[2]*3+1], positions[vIdx[2]*3+2], normals[vIdx[2]*3], normals[vIdx[2]*3+1], normals[vIdx[2]*3+2], `o${vIdx[2]}`);
        belowIdx.push(i0, i1, i2);
      } else {
        this.clipTriangle(
          vIdx, distances, positions, normals,
          abovePos, aboveNor, aboveIdx, aboveMap,
          belowPos, belowNor, belowIdx, belowMap,
          capPoints, addV
        );
      }
    }

    if (capPoints.length > 2) {
      this.addCap(capPoints, planeNormal, abovePos, aboveNor, aboveIdx, belowPos, belowNor, belowIdx);
    }

    return {
      above: { positions: new Float32Array(abovePos), normals: new Float32Array(aboveNor), indices: new Uint32Array(aboveIdx) },
      below: { positions: new Float32Array(belowPos), normals: new Float32Array(belowNor), indices: new Uint32Array(belowIdx) }
    };
  }

  private static clipTriangle(
    vIdx: number[], distances: Float32Array, positions: Float32Array, normals: Float32Array,
    abovePos: number[], aboveNor: number[], aboveIdx: number[], aboveMap: Map<string, number>,
    belowPos: number[], belowNor: number[], belowIdx: number[], belowMap: Map<string, number>,
    capPoints: vec3[], addV: Function
  ) {
    const above: number[] = [];
    const below: number[] = [];
    for (const idx of vIdx) {
      if (distances[idx] >= 0) above.push(idx);
      else below.push(idx);
    }

    const intersect = (i0: number, i1: number) => {
      const p0: vec3 = [positions[i0*3], positions[i0*3+1], positions[i0*3+2]];
      const p1: vec3 = [positions[i1*3], positions[i1*3+1], positions[i1*3+2]];
      const n0: vec3 = [normals[i0*3], normals[i0*3+1], normals[i0*3+2]];
      const n1: vec3 = [normals[i1*3], normals[i1*3+1], normals[i1*3+2]];

      const t = distances[i0] / (distances[i0] - distances[i1]);
      const p = vec3.lerp(vec3.create(), p0, p1, t) as vec3;
      const n = vec3.normalize(vec3.create(), vec3.lerp(vec3.create(), n0, n1, t)) as vec3;
      return { p, n, key: `ix_${Math.min(i0,i1)}_${Math.max(i0,i1)}` };
    };

    if (above.length === 1) {
      const ix0 = intersect(above[0], below[0]);
      const ix1 = intersect(above[0], below[1]);
      capPoints.push(ix0.p, ix1.p);

      const va  = addV(abovePos, aboveNor, aboveMap, positions[above[0]*3], positions[above[0]*3+1], positions[above[0]*3+2], normals[above[0]*3], normals[above[0]*3+1], normals[above[0]*3+2], `o${above[0]}`);
      const vi0 = addV(abovePos, aboveNor, aboveMap, ix0.p[0], ix0.p[1], ix0.p[2], ix0.n[0], ix0.n[1], ix0.n[2], ix0.key);
      const vi1 = addV(abovePos, aboveNor, aboveMap, ix1.p[0], ix1.p[1], ix1.p[2], ix1.n[0], ix1.n[1], ix1.n[2], ix1.key);
      aboveIdx.push(va, vi0, vi1);

      const vb0 = addV(belowPos, belowNor, belowMap, positions[below[0]*3], positions[below[0]*3+1], positions[below[0]*3+2], normals[below[0]*3], normals[below[0]*3+1], normals[below[0]*3+2], `o${below[0]}`);
      const vb1 = addV(belowPos, belowNor, belowMap, positions[below[1]*3], positions[below[1]*3+1], positions[below[1]*3+2], normals[below[1]*3], normals[below[1]*3+1], normals[below[1]*3+2], `o${below[1]}`);
      const wi0 = addV(belowPos, belowNor, belowMap, ix0.p[0], ix0.p[1], ix0.p[2], ix0.n[0], ix0.n[1], ix0.n[2], ix0.key);
      const wi1 = addV(belowPos, belowNor, belowMap, ix1.p[0], ix1.p[1], ix1.p[2], ix1.n[0], ix1.n[1], ix1.n[2], ix1.key);
      belowIdx.push(vb0, wi0, vb1,  vb1, wi0, wi1);
    } else {
      const ix0 = intersect(below[0], above[0]);
      const ix1 = intersect(below[0], above[1]);
      capPoints.push(ix0.p, ix1.p);

      const va0 = addV(abovePos, aboveNor, aboveMap, positions[above[0]*3], positions[above[0]*3+1], positions[above[0]*3+2], normals[above[0]*3], normals[above[0]*3+1], normals[above[0]*3+2], `o${above[0]}`);
      const va1 = addV(abovePos, aboveNor, aboveMap, positions[above[1]*3], positions[above[1]*3+1], positions[above[1]*3+2], normals[above[1]*3], normals[above[1]*3+1], normals[above[1]*3+2], `o${above[1]}`);
      const wi0 = addV(abovePos, aboveNor, aboveMap, ix0.p[0], ix0.p[1], ix0.p[2], ix0.n[0], ix0.n[1], ix0.n[2], ix0.key);
      const wi1 = addV(abovePos, aboveNor, aboveMap, ix1.p[0], ix1.p[1], ix1.p[2], ix1.n[0], ix1.n[1], ix1.n[2], ix1.key);
      aboveIdx.push(va0, wi0, va1,  va1, wi0, wi1);

      const vb  = addV(belowPos, belowNor, belowMap, positions[below[0]*3], positions[below[0]*3+1], positions[below[0]*3+2], normals[below[0]*3], normals[below[0]*3+1], normals[below[0]*3+2], `o${below[0]}`);
      const vi0 = addV(belowPos, belowNor, belowMap, ix0.p[0], ix0.p[1], ix0.p[2], ix0.n[0], ix0.n[1], ix0.n[2], ix0.key);
      const vi1 = addV(belowPos, belowNor, belowMap, ix1.p[0], ix1.p[1], ix1.p[2], ix1.n[0], ix1.n[1], ix1.n[2], ix1.key);
      belowIdx.push(vi0, vb, vi1);
    }
  }

  private static addCap(
    capPoints: vec3[], planeNormal: vec3,
    abovePos: number[], aboveNor: number[], aboveIdx: number[],
    belowPos: number[], belowNor: number[], belowIdx: number[]
  ) {
    const centroid: vec3 = [0, 0, 0];
    for (const p of capPoints) vec3.add(centroid, centroid, p);
    vec3.scale(centroid, centroid, 1 / capPoints.length);

    for (let i = 0; i < capPoints.length; i += 2) {
      if (i + 1 >= capPoints.length) break;
      const p0 = capPoints[i];
      const p1 = capPoints[i + 1];

      let iC = abovePos.length / 3; abovePos.push(centroid[0], centroid[1], centroid[2]); aboveNor.push(planeNormal[0], planeNormal[1], planeNormal[2]);
      let i0 = abovePos.length / 3; abovePos.push(p0[0], p0[1], p0[2]); aboveNor.push(planeNormal[0], planeNormal[1], planeNormal[2]);
      let i1 = abovePos.length / 3; abovePos.push(p1[0], p1[1], p1[2]); aboveNor.push(planeNormal[0], planeNormal[1], planeNormal[2]);
      aboveIdx.push(iC, i0, i1);

      const invNormal: vec3 = vec3.scale(vec3.create(), planeNormal, -1) as vec3;
      iC = belowPos.length / 3; belowPos.push(centroid[0], centroid[1], centroid[2]); belowNor.push(invNormal[0], invNormal[1], invNormal[2]);
      i0 = belowPos.length / 3; belowPos.push(p0[0], p0[1], p0[2]); belowNor.push(invNormal[0], invNormal[1], invNormal[2]);
      i1 = belowPos.length / 3; belowPos.push(p1[0], p1[1], p1[2]); belowNor.push(invNormal[0], invNormal[1], invNormal[2]);
      belowIdx.push(iC, i1, i0);
    }
  }
}