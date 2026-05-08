import { mat4, vec3 } from 'gl-matrix';
import type { GeometryData } from '../geometry/Primitives';

export class ScenePart {
  private gl: WebGL2RenderingContext;
  vao:        WebGLVertexArrayObject | null = null;
  indexCount: number = 0;
  color:      vec3;
  position:   vec3 = [0, 0, 0];
  isDragging: boolean = false;

  constructor(gl: WebGL2RenderingContext, geo: GeometryData, color?: vec3) {
    this.gl = gl;
    this.color = color ?? [0.6, 0.75, 0.9];
    this.upload(geo);
  }

  upload(geo: GeometryData) {
    const gl = this.gl;
    if (this.vao) gl.deleteVertexArray(this.vao);

    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);

    // Interleave positions + normals: [x,y,z, nx,ny,nz, ...]
    const interleaved = new Float32Array(geo.positions.length * 2);
    for (let i = 0; i < geo.positions.length / 3; i++) {
      interleaved[i*6+0] = geo.positions[i*3+0];
      interleaved[i*6+1] = geo.positions[i*3+1];
      interleaved[i*6+2] = geo.positions[i*3+2];
      interleaved[i*6+3] = geo.normals[i*3+0];
      interleaved[i*6+4] = geo.normals[i*3+1];
      interleaved[i*6+5] = geo.normals[i*3+2];
    }

    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW);

    // a_position = location 0, a_normal = location 1
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);

    const ebo = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);

    this.indexCount = geo.indices.length;
    gl.bindVertexArray(null);
  }

  getModelMatrix(): mat4 {
    const m = mat4.create();
    mat4.translate(m, m, this.position);
    return m;
  }

  // Store raw GeometryData for cutting (world-space positions needed)
  geoData: GeometryData | null = null;
}