import type { PresentationCamera } from '../core/presentation/camera';
import type {
  DisplaySettings, DxfLayerState, GeotiffEntry, MasterGates, PdfSheetEntry,
  PointCloudEntry,
} from '../state/store';
import { useAppStore } from '../state/store';

type AppState = ReturnType<typeof useAppStore.getState>;
export type PresentationSourceKind = 'surface' | 'dxf' | 'geotiff' | 'pdf' | 'pointCloud';

export interface PresentationSource {
  id: string;
  kind: PresentationSourceKind;
  sourceName: string;
  name: string;
  sizeBytes: number | null;
  pageIndex: number | null;
  shape: string;
  occurrence: number;
}

export interface PresentationView {
  format: 'gunters-presentation-view';
  version: 1;
  name: string;
  camera: PresentationCamera;
  sources: PresentationSource[];
  scene: {
    exaggeration: number;
    sunAzimuth: number;
    sunAltitude: number;
    masterGates: MasterGates;
    dxfMasterOn: boolean;
    dxfDensify: number;
    activeSurface: string | null;
  };
  surfaces: Array<{ source: string; display: DisplaySettings }>;
  dxfs: Array<{
    source: string;
    visible: boolean;
    drapeTarget: string | null;
    zMode: 'drape' | 'native';
    layers: Array<Pick<DxfLayerState, 'name' | 'on' | 'color' | 'opacity'>>;
  }>;
  geotiffs: Array<{
    source: string;
    visible: boolean;
    opacity: number;
    drapeTarget: string | null;
  }>;
  pdfs: Array<{
    source: string;
    visible: boolean;
    opacityPct: number;
    whiteThreshold: number;
    calibration: PdfSheetEntry['calibration'];
    orientation: PdfSheetEntry['orientation'];
    placement: PdfSheetEntry['placement'];
    relativeLayoutPx: PdfSheetEntry['relativeLayoutPx'];
    borderCrop: PdfSheetEntry['borderCrop'];
    blockOuts: PdfSheetEntry['blockOuts'];
    markups: PdfSheetEntry['markups'];
    northArrow: PdfSheetEntry['northArrow'];
    scaleBar: PdfSheetEntry['scaleBar'];
    knownDistance: PdfSheetEntry['knownDistance'];
    markupOpacity: number;
    markupColor: string;
    edgeVisible: boolean;
    edgeColor: string;
    drapeTarget: string | null;
    renderOrder: number;
  }>;
  pointClouds: Array<{
    source: string;
    visible: boolean;
    pointSize: number;
    density: number;
    displayMode: PointCloudEntry['displayMode'];
    classFilter: PointCloudEntry['classFilter'];
    returnsFilter: PointCloudEntry['returnsFilter'];
    geotiffSource: string | null;
  }>;
}

interface SourceInput {
  kind: PresentationSourceKind;
  handle: string;
  sourceName: string;
  name: string;
  sizeBytes: number | null;
  pageIndex: number | null;
  shape: string;
}

export function presentationInventory(state: AppState): Array<PresentationSource & { handle: string }> {
  const inputs: SourceInput[] = [
    ...state.surfaces.map((entry) => ({
      kind: 'surface' as const, handle: entry.handle,
      sourceName: state.importNotes[entry.handle]?.fileName ?? entry.name,
      name: entry.name, sizeBytes: entry.sizeBytes, pageIndex: null,
      shape: `${entry.points}:${entry.faces}`,
    })),
    ...state.dxfs.map((entry) => ({
      kind: 'dxf' as const, handle: entry.handle,
      sourceName: state.importNotes[entry.handle]?.fileName ?? entry.name,
      name: entry.name, sizeBytes: entry.sizeBytes, pageIndex: null,
      shape: `${entry.entityCount}:${entry.pointCount}`,
    })),
    ...state.geotiffs.map((entry: GeotiffEntry) => ({
      kind: 'geotiff' as const, handle: entry.handle,
      sourceName: state.importNotes[entry.handle]?.fileName ?? entry.name,
      name: entry.name, sizeBytes: entry.sizeBytes, pageIndex: null,
      shape: `${entry.width}:${entry.height}`,
    })),
    ...state.pdfSheets.map((entry) => ({
      kind: 'pdf' as const, handle: entry.handle,
      sourceName: state.importNotes[entry.handle]?.fileName ?? entry.label,
      name: entry.label, sizeBytes: null, pageIndex: entry.pageIndex,
      shape: `${entry.widthPx150}:${entry.heightPx150}`,
    })),
    ...state.pointClouds.map((entry) => ({
      kind: 'pointCloud' as const, handle: entry.handle,
      sourceName: state.importNotes[entry.handle]?.fileName ?? entry.name,
      name: entry.name, sizeBytes: entry.sizeBytes, pageIndex: null,
      shape: `${entry.pointCount}:${entry.pointFormat}`,
    })),
  ];
  const occurrences = new Map<string, number>();
  return inputs.map((input) => {
    const base = JSON.stringify([input.kind, input.sourceName, input.name, input.sizeBytes, input.pageIndex, input.shape]);
    const occurrence = occurrences.get(base) ?? 0;
    occurrences.set(base, occurrence + 1);
    return { ...input, occurrence, id: JSON.stringify([base, occurrence]) };
  });
}

export function capturePresentationView(
  state: AppState,
  camera: PresentationCamera,
  name = 'Presentation view',
): PresentationView {
  if (state.sceneMode !== 'world3d') throw new Error('Return to the world view before saving.');
  if (state.editSurfaceHandle) throw new Error('Exit surface edit mode before saving.');
  const inventory = presentationInventory(state);
  if (inventory.length === 0) throw new Error('Load a dataset before saving a view.');
  if (inventory.some((source) => source.occurrence > 0)) {
    throw new Error('Remove duplicate imports before saving; identical sources cannot be matched safely.');
  }
  const byHandle = new Map(inventory.map(({ handle, id }) => [handle, id]));
  const id = (handle: string): string => {
    const found = byHandle.get(handle);
    if (!found) throw new Error('A saved view references a missing dataset.');
    return found;
  };
  const target = (handle: string | null): string | null => handle ? id(handle) : null;
  return {
    format: 'gunters-presentation-view', version: 1, name: name.trim() || 'Presentation view',
    camera,
    sources: inventory.map((source) => ({
      id: source.id, kind: source.kind, sourceName: source.sourceName,
      name: source.name, sizeBytes: source.sizeBytes, pageIndex: source.pageIndex,
      shape: source.shape, occurrence: source.occurrence,
    })),
    scene: {
      exaggeration: state.exaggeration, sunAzimuth: state.sunAzimuth,
      sunAltitude: state.sunAltitude, masterGates: { ...state.masterGates },
      dxfMasterOn: state.dxfMasterOn, dxfDensify: state.dxfDensify,
      activeSurface: target(state.activeHandle),
    },
    surfaces: state.surfaces.map((entry) => ({ source: id(entry.handle), display: structuredClone(entry.display) })),
    dxfs: state.dxfs.map((entry) => ({
      source: id(entry.handle), visible: entry.visible, drapeTarget: target(entry.drapeTarget),
      zMode: entry.zMode,
      layers: entry.layers.map(({ name, on, color, opacity }) => ({ name, on, color, opacity })),
    })),
    geotiffs: state.geotiffs.map((entry) => ({
      source: id(entry.handle), visible: entry.visible, opacity: entry.opacity,
      drapeTarget: target(entry.drapeTarget),
    })),
    pdfs: state.pdfSheets.map((entry, renderOrder) => ({
      source: id(entry.handle), visible: entry.visible, opacityPct: entry.opacityPct,
      whiteThreshold: entry.whiteThreshold, calibration: structuredClone(entry.calibration),
      orientation: entry.orientation, placement: structuredClone(entry.placement),
      relativeLayoutPx: { ...entry.relativeLayoutPx }, borderCrop: structuredClone(entry.borderCrop),
      blockOuts: structuredClone(entry.blockOuts), markups: structuredClone(entry.markups),
      northArrow: structuredClone(entry.northArrow), scaleBar: structuredClone(entry.scaleBar),
      knownDistance: structuredClone(entry.knownDistance), markupOpacity: entry.markupOpacity,
      markupColor: entry.markupColor, edgeVisible: entry.edgeVisible, edgeColor: entry.edgeColor,
      drapeTarget: target(entry.drapeTargetSurfaceId), renderOrder,
    })),
    pointClouds: state.pointClouds.map((entry) => ({
      source: id(entry.handle), visible: entry.visible, pointSize: entry.pointSize,
      density: entry.density, displayMode: entry.displayMode,
      classFilter: { ...entry.classFilter }, returnsFilter: { ...entry.returnsFilter },
      geotiffSource: target(entry.geotiffSource),
    })),
  };
}

export function parsePresentationView(json: string): PresentationView {
  const value: unknown = JSON.parse(json);
  if (!value || typeof value !== 'object') throw new Error('This is not a presentation view.');
  const view = value as Partial<PresentationView>;
  if (view.format !== 'gunters-presentation-view' || view.version !== 1) {
    throw new Error('Unsupported presentation view file.');
  }
  if (
    typeof view.name !== 'string' || !view.camera || !view.scene ||
    !Array.isArray(view.sources) || !Array.isArray(view.surfaces) || !Array.isArray(view.dxfs) ||
    !Array.isArray(view.geotiffs) || !Array.isArray(view.pdfs) || !Array.isArray(view.pointClouds)
  ) throw new Error('Presentation view is incomplete.');
  const scene = view.scene;
  if (
    !Number.isFinite(scene.exaggeration) || !Number.isFinite(scene.sunAzimuth) ||
    !Number.isFinite(scene.sunAltitude) || !Number.isFinite(scene.dxfDensify) ||
    typeof scene.dxfMasterOn !== 'boolean' || !scene.masterGates ||
    !['faces', 'edges', 'vertices', 'breaklines', 'boundary', 'labels']
      .every((key) => typeof scene.masterGates?.[key as keyof MasterGates] === 'boolean') ||
    (scene.activeSurface !== null && typeof scene.activeSurface !== 'string')
  ) throw new Error('Presentation view has invalid scene settings.');
  const camera = view.camera;
  if (
    (camera.mode !== 'orbit' && camera.mode !== 'top') ||
    !Array.isArray(camera.positionWorld) || camera.positionWorld.length !== 3 ||
    !Array.isArray(camera.targetWorld) || camera.targetWorld.length !== 3 ||
    ![...camera.positionWorld, ...camera.targetWorld, camera.framing].every(Number.isFinite) ||
    camera.framing <= 0
  ) throw new Error('Presentation view has an invalid camera.');
  if (view.sources.some((source) => {
    if (!source || typeof source !== 'object') return true;
    const { id, kind, sourceName, name, sizeBytes, pageIndex, shape, occurrence } = source;
    if (
      typeof id !== 'string' || !['surface', 'dxf', 'geotiff', 'pdf', 'pointCloud'].includes(kind) ||
      typeof sourceName !== 'string' || typeof name !== 'string' || typeof shape !== 'string' ||
      (sizeBytes !== null && (!Number.isFinite(sizeBytes) || sizeBytes < 0)) ||
      (pageIndex !== null && (!Number.isInteger(pageIndex) || pageIndex < 0)) ||
      !Number.isInteger(occurrence) || occurrence < 0
    ) return true;
    const base = JSON.stringify([kind, sourceName, name, sizeBytes, pageIndex, shape]);
    return id !== JSON.stringify([base, occurrence]);
  })) throw new Error('Presentation view has invalid source identities.');
  const entries = [...view.surfaces, ...view.dxfs, ...view.geotiffs, ...view.pdfs, ...view.pointClouds];
  if (entries.some((entry) => !entry || typeof entry.source !== 'string')) {
    throw new Error('Presentation view has invalid source settings.');
  }
  const validColor = (color: unknown) => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);
  const validElement = (element: unknown): boolean => {
    if (!element || typeof element !== 'object') return false;
    const item = element as { on?: unknown; color?: unknown; opacity?: unknown };
    return typeof item.on === 'boolean' && validColor(item.color) &&
      typeof item.opacity === 'number' && item.opacity >= 0 && item.opacity <= 1;
  };
  if (view.surfaces.some(({ display }) =>
    !display || typeof display.visible !== 'boolean' ||
    !['auto', 'never', 'always'].includes(display.mute) ||
    !['z', 'nez'].includes(display.labelContent) ||
    ![display.faces, display.edges, display.breaklines, display.boundary, display.vertices, display.labels]
      .every(validElement) || !Number.isFinite(display.vertices?.size)
  )) throw new Error('Presentation view has invalid surface display settings.');
  if (view.dxfs.some((entry) =>
    typeof entry.visible !== 'boolean' || !['drape', 'native'].includes(entry.zMode) ||
    !Array.isArray(entry.layers) || entry.layers.some((layer) =>
      !layer || typeof layer.name !== 'string' || typeof layer.on !== 'boolean' ||
      !validColor(layer.color) || !Number.isFinite(layer.opacity) ||
      layer.opacity < 0 || layer.opacity > 1)
  )) throw new Error('Presentation view has invalid DXF display settings.');
  if (view.geotiffs.some((entry) =>
    typeof entry.visible !== 'boolean' || !Number.isFinite(entry.opacity) ||
    entry.opacity < 0 || entry.opacity > 1
  )) throw new Error('Presentation view has invalid image display settings.');
  if (view.pdfs.some((entry) =>
    typeof entry.visible !== 'boolean' || !Number.isFinite(entry.opacityPct) ||
    entry.opacityPct < 0 || entry.opacityPct > 100 || !Number.isFinite(entry.whiteThreshold) ||
    !entry.relativeLayoutPx || !Number.isFinite(entry.relativeLayoutPx.x) ||
    !Number.isFinite(entry.relativeLayoutPx.y) || !Array.isArray(entry.markups) ||
    !Array.isArray(entry.blockOuts) || !Number.isInteger(entry.renderOrder)
  )) throw new Error('Presentation view has invalid PDF display settings.');
  if (view.pointClouds.some((entry) =>
    typeof entry.visible !== 'boolean' || !Number.isFinite(entry.pointSize) ||
    !Number.isFinite(entry.density) ||
    !['rgb', 'intensity', 'elevation', 'geotiff'].includes(entry.displayMode) ||
    !entry.classFilter || typeof entry.classFilter !== 'object' ||
    Object.values(entry.classFilter).some((on) => typeof on !== 'boolean') ||
    !entry.returnsFilter ||
    ['first', 'last', 'intermediate'].some((key) =>
      typeof entry.returnsFilter[key as keyof PointCloudEntry['returnsFilter']] !== 'boolean')
  )) throw new Error('Presentation view has invalid point-cloud settings.');
  return view as PresentationView;
}

/** Verify every saved source before changing any display state. Runtime handles may differ. */
export function matchPresentationSources(
  view: PresentationView,
  state: AppState,
): Map<string, string> {
  const current = presentationInventory(state);
  const byId = new Map(current.map(({ id, handle }) => [id, handle]));
  const expectedIds = view.sources.map((source) => source.id);
  if (new Set(expectedIds).size !== expectedIds.length) throw new Error('Presentation view has duplicate sources.');
  const expectedCounts = {
    surface: view.surfaces.length, dxf: view.dxfs.length, geotiff: view.geotiffs.length,
    pdf: view.pdfs.length, pointCloud: view.pointClouds.length,
  };
  for (const kind of Object.keys(expectedCounts) as PresentationSourceKind[]) {
    if (view.sources.filter((source) => source.kind === kind).length !== expectedCounts[kind]) {
      throw new Error('Presentation view has incomplete source settings.');
    }
  }
  const settingsByKind = {
    surface: view.surfaces, dxf: view.dxfs, geotiff: view.geotiffs,
    pdf: view.pdfs, pointCloud: view.pointClouds,
  };
  for (const kind of Object.keys(settingsByKind) as PresentationSourceKind[]) {
    const sourceIds = view.sources.filter((source) => source.kind === kind).map((source) => source.id);
    const settingsIds = settingsByKind[kind].map((entry) => entry.source);
    if (new Set(settingsIds).size !== settingsIds.length ||
      sourceIds.some((id) => !settingsIds.includes(id))) {
      throw new Error('Presentation view has mismatched source settings.');
    }
  }
  const missing = view.sources.filter((source) => !byId.has(source.id));
  const extra = current.filter((source) => !expectedIds.includes(source.id));
  if (missing.length || extra.length) {
    const detail = [
      missing.length ? `${missing.length} saved source(s) missing` : null,
      extra.length ? `${extra.length} extra source(s) loaded` : null,
    ].filter(Boolean).join('; ');
    throw new Error(`Load the same source files before restoring this view (${detail}).`);
  }
  const referenced = [
    ...view.surfaces.map((entry) => entry.source), ...view.dxfs.map((entry) => entry.source),
    ...view.geotiffs.map((entry) => entry.source), ...view.pdfs.map((entry) => entry.source),
    ...view.pointClouds.map((entry) => entry.source), view.scene.activeSurface,
    ...view.dxfs.map((entry) => entry.drapeTarget),
    ...view.geotiffs.map((entry) => entry.drapeTarget),
    ...view.pdfs.map((entry) => entry.drapeTarget),
    ...view.pointClouds.map((entry) => entry.geotiffSource),
  ].filter((id): id is string => id !== null);
  if (referenced.some((id) => !byId.has(id))) throw new Error('Presentation view refers to an unknown source.');
  const kindById = new Map(view.sources.map(({ id, kind }) => [id, kind]));
  const hasKind = (id: string | null, kind: PresentationSourceKind) => id === null || kindById.get(id) === kind;
  if (
    !hasKind(view.scene.activeSurface, 'surface') ||
    view.dxfs.some((entry) => !hasKind(entry.drapeTarget, 'surface')) ||
    view.geotiffs.some((entry) => !hasKind(entry.drapeTarget, 'surface')) ||
    view.pdfs.some((entry) => !hasKind(entry.drapeTarget, 'surface')) ||
    view.pointClouds.some((entry) => !hasKind(entry.geotiffSource, 'geotiff'))
  ) throw new Error('Presentation view has an invalid layer target.');
  for (const entry of view.dxfs) {
    const currentDxf = state.dxfs.find((item) => item.handle === byId.get(entry.source));
    if (!currentDxf ||
      entry.layers.length !== currentDxf.layers.length ||
      entry.layers.some((layer) => !currentDxf.layers.some((currentLayer) => currentLayer.name === layer.name))
    ) throw new Error('DXF layers do not match the saved view.');
  }
  return byId;
}
