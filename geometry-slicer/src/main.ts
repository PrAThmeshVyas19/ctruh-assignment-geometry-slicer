import { Renderer }   from './renderer/Renderer';
import { ScenePart }  from './scene/ScenePart';
import { CutManager } from './scene/CutManager';
import { HUD }        from './ui/HUD';
import { makeCube, makeSphere, makeCylinder, makeTorus } from './geometry/Primitives';
import { mat4, vec3 } from 'gl-matrix';
/**
 * Entry point for the Geometry Slicer application.
 * Orchestrates the relationship between the Renderer, Scene Logic (CutManager), and UI (HUD).
 */

// Global workaround for circular dependencies during dynamic part creation
(window as any).__scenePart__ = { ScenePart };



const canvas   = document.getElementById('canvas') as HTMLCanvasElement;
const renderer = new Renderer(canvas);
const hud      = new HUD();
const cutMgr   = new CutManager(renderer, canvas);

// Inject WebGL context for legacy GLTFLoader
(window as any).gl = renderer.gl;



const startBtn    = document.getElementById('start-btn');
const titleScreen = document.getElementById('title-screen');

if (startBtn && titleScreen) {
  startBtn.addEventListener('click', () => {
    titleScreen.style.display = 'none';
  });
}

/**
 * Factory to create geometry parts based on shape name.
 */
function createMeshPart(shapeName: string): ScenePart {
  const geometries: Record<string, () => any> = {
    cube:     () => makeCube(1.5),
    sphere:   () => makeSphere(1.0, 32, 32),
    cylinder: () => makeCylinder(0.7, 2),
    torus:    () => makeTorus(0.8, 0.3),
  };
  
  const geometryData = (geometries[shapeName] ?? geometries.cube)();
  const part = new ScenePart(renderer.gl, geometryData, [0.6, 0.75, 0.9]);
  
  // Attach raw data for future slicing operations
  part.geoData = geometryData;
  return part;
}

cutMgr.setParts([createMeshPart('cube')]);

cutMgr.onModeChange = (mode) => hud.setMode(mode);

cutMgr.onPartsChange = (parts) => {
  hud.updateOutliner(parts, cutMgr.getSelectedPart());
};

cutMgr.onSelectionChange = (selectedPart) => {
  hud.updateOutliner(cutMgr.getParts(), selectedPart);
  hud.updateProperties(selectedPart);
};



hud.bindShapeSwitcher((shape) => {
  cutMgr.setParts([createMeshPart(shape)]);
});

hud.bindToolSwitcher((mode) => {
  cutMgr.setMode(mode as any);
});

hud.bindColorPicker((newColor) => {
  const selected = cutMgr.getSelectedPart();
  if (selected) {
    selected.color = newColor;
  }
});

hud.setMode('NAVIGATE');
hud.updateOutliner(cutMgr.getParts(), null);




function animate(time: number) {
  renderer.render(cutMgr.getParts());

  
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
