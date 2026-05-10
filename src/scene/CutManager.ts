import { vec3, vec4, mat4 } from 'gl-matrix';
import { MeshCutter, type Plane } from '../geometry/MeshCutter';
import type { ScenePart } from './ScenePart';
import type { Renderer } from '../renderer/Renderer';

type InteractionMode = 'NAVIGATE' | 'CUT_READY' | 'CUTTING';

/**
 * Manages user interactions, camera orbiting, mesh selection, 
 * dragging, and the slicing execution logic.
 */
export class CutManager {
  private mode: InteractionMode = 'NAVIGATE';
  private parts: ScenePart[] = [];
  private renderer: Renderer;
  private selectedPart: ScenePart | null = null;

  // Interaction State
  private cutStartNDC: [number, number] = [0, 0];
  private cutEndNDC:   [number, number] = [0, 0];
  private draggingPart: ScenePart | null = null;
  private dragOffset:   vec3 = [0, 0, 0];

  // Orbit Settings
  private azimuth   = 0.5;
  private elevation = 0.4;
  private orbitDist = 6;
  private isOrbiting = false;

  // Callbacks for UI Synchronization
  public onModeChange?:      (mode: string) => void;
  public onPartsChange?:     (parts: ScenePart[]) => void;
  public onSelectionChange?: (part: ScenePart | null) => void;

  constructor(renderer: Renderer, canvas: HTMLCanvasElement) {
    this.renderer = renderer;
    this.updateCamera();
    this.initializeInput(canvas);
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  public setParts(parts: ScenePart[]) { 
    this.parts = parts; 
    this.onPartsChange?.(this.parts);
  }

  public getParts(): ScenePart[] { return this.parts; }
  
  public getSelectedPart(): ScenePart | null { return this.selectedPart; }

  public setMode(mode: InteractionMode) {
    this.mode = mode;
    this.onModeChange?.(mode);
  }

  // ── Camera Management ──────────────────────────────────────────────────────

  private updateCamera() {
    const r = this.orbitDist;
    const { azimuth: az, elevation: el } = this;
    
    // Spherical to Cartesian conversion for camera eye position
    this.renderer.eye = [
      r * Math.cos(el) * Math.sin(az),
      r * Math.sin(el),
      r * Math.cos(el) * Math.cos(az),
    ];
  }

  // ── Input Handling ─────────────────────────────────────────────────────────

  private initializeInput(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => this.handleKeyDown(e));
    canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e, canvas));
    canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e, canvas));
    canvas.addEventListener('mouseup',   ()  => this.handleMouseUp());
    canvas.addEventListener('wheel',     (e) => this.handleWheel(e));
  }

  private handleKeyDown(e: KeyboardEvent) {
    // Toggle Cut Mode
    if (e.key.toLowerCase() === 'c') {
      const nextMode = this.mode === 'NAVIGATE' ? 'CUT_READY' : 'NAVIGATE';
      this.setMode(nextMode);
      this.renderer.clearPreviewLine();
    }
  }

  private handleMouseDown(e: MouseEvent, canvas: HTMLCanvasElement) {
    const ndc = this.getNDC(e, canvas);

    if (this.mode === 'NAVIGATE') {
      if (e.button !== 0) return; // Left click only for selection/drag
      
      const hit = this.raycastParts(ndc);
      this.selectedPart = hit;
      this.draggingPart = hit;
      this.onSelectionChange?.(this.selectedPart);

      if (this.draggingPart) {
        // Prepare for dragging - calculate offset on the intersection plane
        const worldPos = this.unprojectNDC(ndc, [0, 1, 0], this.draggingPart.position);
        vec3.sub(this.dragOffset, this.draggingPart.position, worldPos);
        this.isOrbiting = false;
      } else {
        this.isOrbiting = true;
      }
    } 
    else if (this.mode === 'CUT_READY') {
      this.setMode('CUTTING');
      this.cutStartNDC = ndc;
      this.cutEndNDC   = [...ndc];
    }
  }

  private handleMouseMove(e: MouseEvent, canvas: HTMLCanvasElement) {
    const ndc = this.getNDC(e, canvas);

    if (this.mode === 'NAVIGATE') {
      if (this.draggingPart) {
        this.performDrag(ndc, e.shiftKey);
        this.onSelectionChange?.(this.selectedPart);
      } else if (this.isOrbiting) {
        this.performOrbit(e.movementX, e.movementY);
      }
    } 
    else if (this.mode === 'CUTTING') {
      this.cutEndNDC = ndc;
      const pStart = this.unprojectNDC(this.cutStartNDC);
      const pEnd   = this.unprojectNDC(this.cutEndNDC);
      this.renderer.setPreviewLine(pStart, pEnd);
    }
  }

  private handleMouseUp() {
    this.isOrbiting = false;
    this.draggingPart = null;

    if (this.mode === 'CUTTING') {
      this.executeCut();
      this.renderer.clearPreviewLine();
      this.setMode('NAVIGATE');
    }
  }

  private handleWheel(e: WheelEvent) {
    if (this.mode !== 'NAVIGATE') return;
    this.orbitDist = Math.max(1.5, Math.min(20, this.orbitDist + e.deltaY * 0.01));
    this.updateCamera();
  }

  // ── Logic Helpers ──────────────────────────────────────────────────────────

  private performOrbit(mx: number, my: number) {
    this.azimuth   -= mx * 0.005;
    this.elevation  = Math.max(-1.3, Math.min(1.3, this.elevation + my * 0.005));
    this.updateCamera();
  }

  private performDrag(ndc: [number, number], isVertical: boolean) {
    if (!this.draggingPart) return;

    if (isVertical) {
      // Calculate a plane facing the camera to slide along the Y axis
      const camToObj = vec3.sub(vec3.create(), this.draggingPart.position, this.renderer.eye);
      const planeNormal: vec3 = [camToObj[0], 0, camToObj[2]];
      vec3.normalize(planeNormal, planeNormal);

      const world = this.unprojectNDC(ndc, planeNormal, this.draggingPart.position);
      this.draggingPart.position[1] = world[1] + this.dragOffset[1];
    } else {
      // Horizontal XZ plane dragging
      const world = this.unprojectNDC(ndc, [0, 1, 0], this.draggingPart.position);
      this.draggingPart.position[0] = world[0] + this.dragOffset[0];
      this.draggingPart.position[2] = world[2] + this.dragOffset[2];
    }
  }

  private getNDC(e: MouseEvent, canvas: HTMLCanvasElement): [number, number] {
    const rect = canvas.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -(((e.clientY - rect.top) / rect.height) * 2 - 1),
    ];
  }

  /**
   * Projects a point from NDC screen space back into World space.
   */
  private unprojectNDC(ndc: [number, number], planeNormal: vec3 = [0, 1, 0], planePoint: vec3 = [0, 0, 0]): vec3 {
    const invVP = mat4.create();
    const vp    = mat4.create();
    mat4.multiply(vp, this.renderer.projMatrix, this.renderer.viewMatrix);
    mat4.invert(invVP, vp);

    // NDC to Homogeneous World Space
    const near4 = vec4.transformMat4(vec4.create(), [ndc[0], ndc[1], -1, 1], invVP);
    const far4  = vec4.transformMat4(vec4.create(), [ndc[0], ndc[1],  1, 1], invVP);
    
    // Perspective Divide
    const near3: vec3 = [near4[0]/near4[3], near4[1]/near4[3], near4[2]/near4[3]];
    const far3:  vec3 = [far4[0]/far4[3],   far4[1]/far4[3],   far4[2]/far4[3]];

    const rayDir: vec3 = vec3.sub(vec3.create(), far3, near3) as vec3;
    
    // Ray-Plane Intersection
    const denom = vec3.dot(rayDir, planeNormal);
    if (Math.abs(denom) < 0.0001) return near3; 
    
    const t = vec3.dot(vec3.sub(vec3.create(), planePoint, near3), planeNormal) / denom;
    return vec3.scaleAndAdd(vec3.create(), near3, rayDir, t) as vec3;
  }

  private raycastParts(ndc: [number, number]): ScenePart | null {
    // Basic proximity-based raycasting on the floor plane
    const worldPoint = this.unprojectNDC(ndc, [0, 1, 0], [0, 0, 0]);
    let bestHit: ScenePart | null = null;
    let minDist = Infinity;

    for (const part of this.parts) {
      const dist = vec3.dist(worldPoint, part.position);
      if (dist < 1.5 && dist < minDist) {
        minDist = dist;
        bestHit = part;
      }
    }
    return bestHit;
  }

  // ── Slicing Execution ──────────────────────────────────────────────────────

  private executeCut() {
    if (this.parts.length === 0) return;

    const pStart = this.unprojectNDC(this.cutStartNDC);
    const pEnd   = this.unprojectNDC(this.cutEndNDC);

    // Calculate cut plane normal (Cross of drag direction and Up)
    const dragDir: vec3 = vec3.sub(vec3.create(), pEnd, pStart) as vec3;
    const upDir:   vec3 = [0, 1, 0];
    const normal:  vec3 = vec3.normalize(vec3.create(), vec3.cross(vec3.create(), dragDir, upDir)) as vec3;

    const cutPlane: Plane = { normal, point: pStart };

    const resultParts: ScenePart[] = [];
    let splitOccurred = false;

    for (const part of this.parts) {
      if (!part.geoData) { resultParts.push(part); continue; }

      // Convert local geo to world space for the cutter
      const worldGeo = this.getGeometryInWorldSpace(part);
      const split    = MeshCutter.cut(worldGeo, cutPlane);

      if (split.above.indices.length > 0 && split.below.indices.length > 0) {
        const { ScenePart: SP } = (window as any).__scenePart__;
        const colorAbove: vec3 = [0.7, 0.8, 1.0];
        const colorBelow: vec3 = [1.0, 0.75, 0.6];
        
        const partA = new SP(this.renderer.gl, split.above, colorAbove);
        const partB = new SP(this.renderer.gl, split.below, colorBelow);
        
        partA.geoData = split.above;
        partB.geoData = split.below;
        
        resultParts.push(partA, partB);
        splitOccurred = true;
      } else {
        resultParts.push(part);
      }
    }

    if (splitOccurred) {
      this.setParts(resultParts);
      this.selectedPart = null;
      this.onSelectionChange?.(null);
    }
  }

  private getGeometryInWorldSpace(part: ScenePart) {
    const geo = part.geoData!;
    const worldPositions = new Float32Array(geo.positions.length);
    
    for (let i = 0; i < geo.positions.length / 3; i++) {
      worldPositions[i*3+0] = geo.positions[i*3+0] + part.position[0];
      worldPositions[i*3+1] = geo.positions[i*3+1] + part.position[1];
      worldPositions[i*3+2] = geo.positions[i*3+2] + part.position[2];
    }
    
    return { ...geo, positions: worldPositions };
  }
}