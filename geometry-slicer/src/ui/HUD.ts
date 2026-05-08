import type { ScenePart } from '../scene/ScenePart';
import { vec3 } from 'gl-matrix';

/**
 * Manages the Blender-inspired UI panels, including the Outliner,
 * Properties panel, and Toolbars.
 */
export class HUD {
  // Mode & Toolbar Elements
  private modeBadge: HTMLElement;
  private toolNav:   HTMLElement;
  private toolCut:   HTMLElement;

  // Scene Elements
  private outliner:  HTMLElement;

  // Property Inputs
  private inputPosX: HTMLInputElement;
  private inputPosY: HTMLInputElement;
  private inputPosZ: HTMLInputElement;
  private inputColor: HTMLInputElement;

  constructor() {
    // Mode UI
    this.modeBadge = this.getElement('mode-badge');
    this.toolNav   = this.getElement('tool-nav');
    this.toolCut   = this.getElement('tool-cut');

    // Scene UI
    this.outliner  = this.getElement('outliner');

    // Properties UI
    this.inputPosX  = this.getElement('prop-pos-x') as HTMLInputElement;
    this.inputPosY  = this.getElement('prop-pos-y') as HTMLInputElement;
    this.inputPosZ  = this.getElement('prop-pos-z') as HTMLInputElement;
    this.inputColor = this.getElement('prop-color') as HTMLInputElement;
  }

  private getElement(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Required UI element #${id} not found.`);
    return el;
  }

  /**
   * Updates the visual state of the mode badge and toolbar buttons.
   */
  public setMode(mode: string) {
    const isNavigate = mode === 'NAVIGATE';
    
    this.modeBadge.textContent = isNavigate ? 'Object Mode' : 'Edit Mode (Cut)';
    this.modeBadge.style.background = isNavigate ? '#4d90d1' : '#ff6450';
    
    this.toolNav.classList.toggle('active', isNavigate);
    this.toolCut.classList.toggle('active', !isNavigate);
  }

  /**
   * Synchronizes the Outliner panel with the current scene parts.
   */
  public updateOutliner(parts: ScenePart[], selected: ScenePart | null) {
    this.outliner.innerHTML = '';
    
    parts.forEach((part, index) => {
      const item = document.createElement('div');
      const isSelected = part === selected;
      
      item.className = `outliner-item ${isSelected ? 'selected' : ''}`;
      item.innerHTML = `<i data-lucide="box" style="width:14px"></i> MeshPart_${index}`;
      
      this.outliner.appendChild(item);
    });

    // Re-initialize icons from Lucide
    (window as any).lucide?.createIcons();
  }

  /**
   * Synchronizes the Properties panel with the currently selected part.
   */
  public updateProperties(part: ScenePart | null) {
    if (!part) {
      this.resetPropertyInputs();
      return;
    }

    this.inputPosX.value = part.position[0].toFixed(2);
    this.inputPosY.value = part.position[1].toFixed(2);
    this.inputPosZ.value = part.position[2].toFixed(2);
    
    this.inputColor.value = this.rgbToHex(part.color);
  }

  private resetPropertyInputs() {
    this.inputPosX.value = '0.00';
    this.inputPosY.value = '0.00';
    this.inputPosZ.value = '0.00';
  }

  // ── Event Binding ──────────────────────────────────────────────────────────

  public bindShapeSwitcher(onShapeChange: (shape: string) => void) {
    const container = document.getElementById('controls');
    if (!container) return;

    container.querySelectorAll<HTMLButtonElement>('button').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        onShapeChange(btn.dataset.shape!);
      });
    });
  }

  public bindToolSwitcher(onToolSwitch: (tool: string) => void) {
    this.toolNav.addEventListener('click', () => onToolSwitch('NAVIGATE'));
    this.toolCut.addEventListener('click', () => onToolSwitch('CUT_READY'));
  }

  public bindColorPicker(onColorUpdate: (color: vec3) => void) {
    this.inputColor.addEventListener('input', () => {
      onColorUpdate(this.hexToRgb(this.inputColor.value));
    });
  }

  // ── Color Utilities ────────────────────────────────────────────────────────

  private rgbToHex(rgb: vec3): string {
    const toHex = (c: number) => {
      const val = Math.max(0, Math.min(255, Math.floor(c * 255)));
      return val.toString(16).padStart(2, '0');
    };
    return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
  }

  private hexToRgb(hex: string): vec3 {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    return [r, g, b];
  }
}