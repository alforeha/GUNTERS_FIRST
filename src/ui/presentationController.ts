import { useAppStore } from '../state/store';
import { engineHolder } from './engineHolder';
import {
  applyAllDisplays, applyAllDxfDisplays, redrapeDxf, setExaggeration,
  setPointCloudGeotiffSource, setSun,
} from './importController';
import {
  capturePresentationView, matchPresentationSources, parsePresentationView,
  type PresentationView,
} from './presentationView';

const store = useAppStore;

export function currentPresentationView(name?: string): PresentationView {
  const engine = engineHolder.current;
  if (!engine) throw new Error('Viewer is not ready.');
  const state = store.getState();
  if (state.importJob) throw new Error('Finish importing files before saving a view.');
  return capturePresentationView(state, engine.getPresentationCamera(), name);
}

export function downloadPresentationView(name?: string): string {
  const view = currentPresentationView(name);
  const blob = new Blob([JSON.stringify(view, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${view.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'presentation-view'}.gunters-view.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  return link.download;
}

export function restorePresentationView(view: PresentationView): void {
  const engine = engineHolder.current;
  if (!engine) throw new Error('Viewer is not ready.');
  const state = store.getState();
  if (state.importJob) throw new Error('Finish importing files before loading a view.');
  if (state.editSurfaceHandle) throw new Error('Exit surface edit mode before loading a view.');
  const handles = matchPresentationSources(view, state);
  const handle = (source: string): string => {
    const found = handles.get(source);
    if (!found) throw new Error('A view source is missing.');
    return found;
  };
  const target = (source: string | null): string | null => source ? handle(source) : null;

  state.returnToWorldScene();
  setExaggeration(view.scene.exaggeration);
  setSun(view.scene.sunAzimuth, view.scene.sunAltitude);
  for (const [kind, on] of Object.entries(view.scene.masterGates)) {
    state.setMasterGate(kind as keyof typeof view.scene.masterGates, on);
  }
  state.setDxfMasterOn(view.scene.dxfMasterOn);
  state.setDxfDensify(view.scene.dxfDensify);
  if (view.scene.activeSurface) {
    const active = handle(view.scene.activeSurface);
    state.setActive(active);
    engine.setActiveSurface(active);
  }

  for (const entry of view.surfaces) state.patchDisplay(handle(entry.source), entry.display);
  applyAllDisplays();

  for (const entry of view.dxfs) {
    const h = handle(entry.source);
    redrapeDxf(h, entry.zMode === 'drape' ? target(entry.drapeTarget) : null);
    state.patchDxfEntry(h, { visible: entry.visible, zMode: entry.zMode });
    for (const layer of entry.layers) {
      state.patchDxfLayer(h, layer.name, { on: layer.on, color: layer.color, opacity: layer.opacity });
    }
  }
  applyAllDxfDisplays();

  for (const entry of view.geotiffs) {
    const h = handle(entry.source);
    const drapeTarget = target(entry.drapeTarget);
    state.patchGeotiffEntry(h, { visible: entry.visible, opacity: entry.opacity, drapeTarget });
    engine.setGeotiffTarget(h, drapeTarget);
    engine.setGeotiffDisplay(h, entry.visible, entry.opacity);
  }

  for (const entry of view.pdfs) {
    const h = handle(entry.source);
    const drapeTargetSurfaceId = target(entry.drapeTarget);
    state.patchPdfSheet(h, {
      visible: entry.visible, opacityPct: entry.opacityPct,
      whiteThreshold: entry.whiteThreshold, calibration: entry.calibration,
      orientation: entry.orientation, placement: entry.placement,
      relativeLayoutPx: entry.relativeLayoutPx, borderCrop: entry.borderCrop,
      blockOuts: entry.blockOuts, markups: entry.markups,
      northArrow: entry.northArrow, scaleBar: entry.scaleBar,
      knownDistance: entry.knownDistance, markupOpacity: entry.markupOpacity,
      markupColor: entry.markupColor, edgeVisible: entry.edgeVisible,
      edgeColor: entry.edgeColor, drapeTargetSurfaceId,
      draped: drapeTargetSurfaceId !== null,
    });
    const sheet = store.getState().pdfSheets.find((item) => item.handle === h);
    if (sheet) engine.updatePdfSheet(sheet);
    engine.setPdfDrapeTarget(h, drapeTargetSurfaceId);
    engine.setPdfDisplay(h, entry.visible, entry.opacityPct);
    engine.setPdfRenderOrder(h, entry.renderOrder);
  }

  for (const entry of view.pointClouds) {
    const h = handle(entry.source);
    const geotiffSource = target(entry.geotiffSource);
    state.patchPointCloudEntry(h, {
      visible: entry.visible, pointSize: entry.pointSize, density: entry.density,
      displayMode: entry.displayMode, classFilter: entry.classFilter,
      returnsFilter: entry.returnsFilter, geotiffSource,
    });
    engine.setPointCloudDisplay(h, entry.visible, entry.pointSize);
    engine.setPointCloudDensity(h, entry.density / 100);
    engine.setPointCloudDisplayMode(h, entry.displayMode);
    engine.setPointCloudFilter(h, { classes: entry.classFilter, returns: entry.returnsFilter });
    setPointCloudGeotiffSource(h, geotiffSource);
  }

  state.setCameraMode(view.camera.mode);
  engine.applyPresentationCamera(view.camera);
}

export async function loadPresentationViewFile(file: File): Promise<string> {
  if (file.size > 2_000_000) throw new Error('View file is too large; select a .gunters-view.json preset.');
  const view = parsePresentationView(await file.text());
  restorePresentationView(view);
  return view.name;
}
