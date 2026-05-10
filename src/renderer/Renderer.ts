import { mat4, vec3 } from 'gl-matrix';
import { createProgram } from './Shader';
import type { ScenePart } from '../scene/ScenePart';

// Import shaders as raw strings
import phongVert from '../shaders/Common/PhongShader/phong.vs?raw';
import phongFrag from '../shaders/Common/PhongShader/phong.fs?raw';
import gridVert  from '../shaders/Common/GridShader/grid.vs?raw';
import gridFrag  from '../shaders/Common/GridShader/grid.fs?raw';
import lineVert  from '../shaders/Common/LineShader/line.vs?raw';
import lineFrag  from '../shaders/Common/LineShader/line.fs?raw';

/**
 * Manages the WebGL2 rendering pipeline, including shader programs,
 * buffer management, and the main draw loop.
 */
export class Renderer {
  public readonly gl: WebGL2RenderingContext;
  
  private meshProgram!: WebGLProgram;
  private gridProgram!: WebGLProgram;
  private lineProgram!: WebGLProgram;

  public readonly projMatrix = mat4.create();
  public readonly viewMatrix = mat4.create();

  public eye:    vec3 = [0, 2, 6];
  public target: vec3 = [0, 0, 0];
  public up:     vec3 = [0, 1, 0];
  private lightPosition: vec3 = [5, 8, 5];

  private gridVAO!: WebGLVertexArrayObject;
  private gridCount = 0;

  private lineVAO!: WebGLVertexArrayObject;
  private lineVBO!: WebGLBuffer;
  private isShowingLine = false;
  private lineVertices: Float32Array = new Float32Array(6);

  private locations = new Map<WebGLProgram, Record<string, WebGLUniformLocation>>();

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2');
    if (!gl) throw new Error('WebGL2 not supported');
    this.gl = gl;
    this.initialize();
  }

  /**
   * Initializes WebGL state, compiles shaders, and sets up static buffers.
   */
  private initialize() {
    const gl = this.gl;
    
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    this.meshProgram = createProgram(gl, phongVert, phongFrag);
    this.gridProgram = createProgram(gl, gridVert, gridFrag);
    this.lineProgram = createProgram(gl, lineVert, lineFrag);

    this.cacheUniforms(this.meshProgram, ['u_view', 'u_proj', 'u_model', 'u_normalMatrix', 'u_color', 'u_lightPos', 'u_viewPos']);
    this.cacheUniforms(this.gridProgram, ['u_view', 'u_proj']);
    this.cacheUniforms(this.lineProgram, ['u_view', 'u_proj']);

    this.setupGrid();
    this.setupLineBuffers();
    
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
  }

  private cacheUniforms(program: WebGLProgram, names: string[]) {
    const dict: Record<string, WebGLUniformLocation> = {};
    for (const name of names) {
      const loc = this.gl.getUniformLocation(program, name);
      if (loc) dict[name] = loc;
    }
    this.locations.set(program, dict);
  }

  private getLoc(program: WebGLProgram, name: string): WebGLUniformLocation {
    return this.locations.get(program)?.[name] ?? null as any;
  }

  /**
   * Updates viewport and projection matrix on window resize.
   */
  public handleResize() {
    const canvas = this.gl.canvas as HTMLCanvasElement;
    canvas.width  = canvas.clientWidth  * devicePixelRatio;
    canvas.height = canvas.clientHeight * devicePixelRatio;
    
    this.gl.viewport(0, 0, canvas.width, canvas.height);
    mat4.perspective(this.projMatrix, Math.PI / 4, canvas.width / canvas.height, 0.1, 100);
  }

  private setupGrid() {
    const gl = this.gl;
    const verts: number[] = [];
    const size = 8, step = 1;
    
    for (let i = -size; i <= size; i += step) {
      verts.push(i, 0, -size,  i, 0, size);
      verts.push(-size, 0, i,  size, 0, i);
    }
    
    this.gridCount = verts.length / 3;
    this.gridVAO   = gl.createVertexArray()!;
    gl.bindVertexArray(this.gridVAO);
    
    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    
    const posLoc = gl.getAttribLocation(this.gridProgram, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  private setupLineBuffers() {
    const gl = this.gl;
    this.lineVAO = gl.createVertexArray()!;
    gl.bindVertexArray(this.lineVAO);
    
    this.lineVBO = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVBO);
    gl.bufferData(gl.ARRAY_BUFFER, this.lineVertices, gl.DYNAMIC_DRAW);
    
    const posLoc = gl.getAttribLocation(this.lineProgram, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  /**
   * Sets the points for the 3D cut preview line.
   */
  public setPreviewLine(start: vec3, end: vec3) {
    this.lineVertices = new Float32Array([...start, ...end]);
    this.isShowingLine = true;
    
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.lineVBO);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, this.lineVertices, this.gl.DYNAMIC_DRAW);
  }

  public clearPreviewLine() {
    this.isShowingLine = false;
  }

  /**
   * Main render pass.
   */
  public render(parts: ScenePart[]) {
    const gl = this.gl;
    
    gl.clearColor(0.22, 0.22, 0.22, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    mat4.lookAt(this.viewMatrix, this.eye, this.target, this.up);

    this.renderGrid();
    this.renderSceneParts(parts);
    if (this.isShowingLine) this.renderPreviewLine();

    gl.bindVertexArray(null);
  }

  private renderGrid() {
    const gl = this.gl;
    gl.useProgram(this.gridProgram);
    gl.uniformMatrix4fv(this.getLoc(this.gridProgram, 'u_view'), false, this.viewMatrix);
    gl.uniformMatrix4fv(this.getLoc(this.gridProgram, 'u_proj'), false, this.projMatrix);
    
    gl.bindVertexArray(this.gridVAO);
    gl.drawArrays(gl.LINES, 0, this.gridCount);
  }

  private renderSceneParts(parts: ScenePart[]) {
    const gl = this.gl;
    gl.useProgram(this.meshProgram);
    
    gl.uniformMatrix4fv(this.getLoc(this.meshProgram, 'u_view'), false, this.viewMatrix);
    gl.uniformMatrix4fv(this.getLoc(this.meshProgram, 'u_proj'), false, this.projMatrix);
    gl.uniform3fv(this.getLoc(this.meshProgram, 'u_lightPos'), this.lightPosition);
    gl.uniform3fv(this.getLoc(this.meshProgram, 'u_viewPos'), this.eye);

    for (const part of parts) {
      const model = part.getModelMatrix();
      gl.uniformMatrix4fv(this.getLoc(this.meshProgram, 'u_model'), false, model);

      // Normal matrix calculation (mat3)
      const normalMat = mat4.create();
      mat4.invert(normalMat, model);
      mat4.transpose(normalMat, normalMat);
      const nm3 = [
        normalMat[0], normalMat[1], normalMat[2],
        normalMat[4], normalMat[5], normalMat[6],
        normalMat[8], normalMat[9], normalMat[10]
      ];
      
      gl.uniformMatrix3fv(this.getLoc(this.meshProgram, 'u_normalMatrix'), false, nm3);
      gl.uniform3fv(this.getLoc(this.meshProgram, 'u_color'), part.color);

      gl.bindVertexArray(part.vao!);
      gl.drawElements(gl.TRIANGLES, part.indexCount, gl.UNSIGNED_INT, 0);
    }
  }

  private renderPreviewLine() {
    const gl = this.gl;
    gl.useProgram(this.lineProgram);
    gl.uniformMatrix4fv(this.getLoc(this.lineProgram, 'u_view'), false, this.viewMatrix);
    gl.uniformMatrix4fv(this.getLoc(this.lineProgram, 'u_proj'), false, this.projMatrix);
    
    gl.bindVertexArray(this.lineVAO);
    gl.lineWidth(3);
    gl.drawArrays(gl.LINES, 0, 2);
  }
}