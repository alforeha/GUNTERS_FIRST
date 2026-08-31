import { useRef, useState } from 'react';
import { createWorkspaceObjectId, workspaceObjectIdsEqual, type WorkspaceObjectKind } from '../core/workspace/identity';
import { useAppStore, type PdfSheetEntry } from '../state/store';
import { enqueueFiles } from './importController';
import { DatasetSection } from './left-panel/DatasetSection';
import { TopSection } from './left-panel/TopSection';
import { SurfaceMasterBar } from './left-panel/SurfaceMasterBar';
import { SurfaceRow } from './left-panel/SurfaceRow';
import { DxfMasterBar } from './left-panel/DxfMasterBar';
import { DxfRow } from './left-panel/DxfRow';
import { GeotiffGroupRow } from './left-panel/GeotiffGroupRow';
import { GeotiffRow } from './left-panel/GeotiffRow';
import { PdfGroupRow } from './left-panel/PdfGroupRow';
import { PdfSheetRow } from './left-panel/PdfSheetRow';
import { PointCloudRow } from './left-panel/PointCloudRow';
import { GeotiffBatchModal } from './left-panel/modals/GeotiffBatchModal';
import { PdfGroupModal } from './left-panel/modals/PdfGroupModal';
import styles from './App.module.css';

const ACCEPT = '.xml,.landxml,.dxf,.dwg,.tin,.tif,.tiff,.geotiff,.tfw,.pdf,.las';
const PDF_TYPE_COLOR = '#d4380d';

export function LeftPanel({ sizeClass }: { sizeClass: string }) {
  const open = useAppStore((s) => s.leftOpen);
  const toggleLeft = useAppStore((s) => s.toggleLeft);
  const surfaces = useAppStore((s) => s.surfaces);
  const dxfs = useAppStore((s) => s.dxfs);
  const geotiffs = useAppStore((s) => s.geotiffs);
  const geotiffGroups = useAppStore((s) => s.geotiffGroups);
  const pdfSheets = useAppStore((s) => s.pdfSheets);
  const pdfGroups = useAppStore((s) => s.pdfGroups);
  const pointClouds = useAppStore((s) => s.pointClouds);
  const selection = useAppStore((s) => s.selection);
  const setSelection = useAppStore((s) => s.setSelection);
  const clearSelection = useAppStore((s) => s.clearSelection);
  const [batchOpen, setBatchOpen] = useState(false);
  const [pdfGroupOpen, setPdfGroupOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const groupedHandles = new Set(geotiffGroups.flatMap((group) => group.handles));
  const ungroupedGeotiffs = geotiffs.filter((entry) => !groupedHandles.has(entry.handle));
  const groupedPdfSheets = new Set(pdfGroups.flatMap((group) => group.sheetIds));
  const ungroupedPdfSheets = pdfSheets.filter((entry) => !groupedPdfSheets.has(entry.handle));

  const ungroupedPdfDocs = new Map<string, PdfSheetEntry[]>();
  for (const sheet of ungroupedPdfSheets) {
    const list = ungroupedPdfDocs.get(sheet.fileId);
    if (list) list.push(sheet);
    else ungroupedPdfDocs.set(sheet.fileId, [sheet]);
  }

  const isSelected = (kind: WorkspaceObjectKind, handle: string) =>
    workspaceObjectIdsEqual(selection, createWorkspaceObjectId(kind, handle));

  const toggleExpand = (kind: WorkspaceObjectKind, handle: string) => {
    if (isSelected(kind, handle)) clearSelection();
    else setSelection(createWorkspaceObjectId(kind, handle));
  };

  const anyExpanded = selection !== null;

  const surfaceHandles = new Set(surfaces.map((s) => s.handle));
  const dxfHandles = new Set(dxfs.map((d) => d.handle));
  const geotiffGroupHandles = new Set(geotiffGroups.map((g) => g.id));
  const geotiffHandles = new Set(ungroupedGeotiffs.map((g) => g.handle));
  const pdfGroupHandles = new Set(pdfGroups.map((g) => g.id));
  const pdfDocHandles = new Set([...ungroupedPdfDocs.values()].map((pages) => pages[0]!.handle));
  const pointCloudHandles = new Set(pointClouds.map((p) => p.handle));

  const surfaceSectionExpanded = selection?.kind === 'surface' && surfaceHandles.has(selection.handle);
  const dxfSectionExpanded = selection?.kind === 'dxf' && dxfHandles.has(selection.handle);
  const geotiffSectionExpanded =
    (selection?.kind === 'geotiffGroup' && geotiffGroupHandles.has(selection.handle)) ||
    (selection?.kind === 'geotiff' && geotiffHandles.has(selection.handle));
  const pdfSectionExpanded =
    (selection?.kind === 'pdfGroup' && pdfGroupHandles.has(selection.handle)) ||
    (selection?.kind === 'pdfSheet' && pdfDocHandles.has(selection.handle));
  const pointCloudSectionExpanded = selection?.kind === 'pointCloud' && pointCloudHandles.has(selection.handle);

  return (
    <aside
      className={`${styles.panel} ${styles.panelLeft} ${open ? sizeClass : styles.panelCollapsed}`}
    >
      <div className={styles.panelHeaderRow}>
        <h2 className={styles.panelTitle}>Display Control Center</h2>
        <button type="button" className={styles.chevronBtn} onClick={toggleLeft} title="Collapse panel">
          {'<'}
        </button>
      </div>
      <div className={styles.panelInner}>
        <TopSection onOpenClick={() => inputRef.current?.click()} />
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(ev) => {
            const files = ev.target.files;
            if (files && files.length > 0) enqueueFiles(files);
            ev.target.value = '';
          }}
        />

        {surfaces.length === 0 && dxfs.length === 0 && geotiffs.length === 0 && pdfSheets.length === 0 && pointClouds.length === 0 ? (
          <p className={styles.dimNote}>Nothing loaded yet.</p>
        ) : (
          <>
            {surfaces.length > 0 && (
              <div style={anyExpanded && !surfaceSectionExpanded ? { display: 'none' } : undefined}>
                <DatasetSection
                  title="Surfaces"
                  sectionExpanded={surfaceSectionExpanded}
                  onSectionCollapse={clearSelection}
                >
                  <div style={anyExpanded ? { display: 'none' } : undefined}>
                    <SurfaceMasterBar />
                  </div>
                  {surfaces.map((entry) => (
                    <div key={entry.handle} style={anyExpanded && !isSelected('surface', entry.handle) ? { display: 'none' } : undefined}>
                      <SurfaceRow
                        entry={entry}
                        isExpanded={isSelected('surface', entry.handle)}
                        onToggle={() => toggleExpand('surface', entry.handle)}
                      />
                    </div>
                  ))}
                </DatasetSection>
              </div>
            )}
            {dxfs.length > 0 && (
              <div style={anyExpanded && !dxfSectionExpanded ? { display: 'none' } : undefined}>
                <DatasetSection
                  title="DXF Files"
                  sectionExpanded={dxfSectionExpanded}
                  onSectionCollapse={clearSelection}
                >
                  <div style={anyExpanded ? { display: 'none' } : undefined}>
                    <DxfMasterBar />
                  </div>
                  {dxfs.map((entry) => (
                    <div key={entry.handle} style={anyExpanded && !isSelected('dxf', entry.handle) ? { display: 'none' } : undefined}>
                      <DxfRow
                        entry={entry}
                        surfaces={surfaces.map((surface) => ({ handle: surface.handle, name: surface.name }))}
                        isExpanded={isSelected('dxf', entry.handle)}
                        onToggle={() => toggleExpand('dxf', entry.handle)}
                      />
                    </div>
                  ))}
                </DatasetSection>
              </div>
            )}
            {geotiffs.length > 0 && (
              <div style={anyExpanded && !geotiffSectionExpanded ? { display: 'none' } : undefined}>
                <DatasetSection
                  title="GeoTIFFs"
                  action={
                  geotiffs.length >= 2 ? (
                    <button type="button" className={styles.sectionActionBtn} onClick={() => setBatchOpen(true)}>
                      Batch
                    </button>
                  ) : null
                }
                sectionExpanded={geotiffSectionExpanded}
                onSectionCollapse={clearSelection}
              >
                {geotiffGroups.map((group) => (
                  <div key={group.id} style={anyExpanded && !isSelected('geotiffGroup', group.id) ? { display: 'none' } : undefined}>
                    <GeotiffGroupRow
                      group={group}
                      entries={geotiffs.filter((entry) => group.handles.includes(entry.handle))}
                      surfaces={surfaces.map((surface) => ({ handle: surface.handle, name: surface.name }))}
                      isExpanded={isSelected('geotiffGroup', group.id)}
                      onToggle={() => toggleExpand('geotiffGroup', group.id)}
                    />
                  </div>
                ))}
                {ungroupedGeotiffs.map((entry) => (
                  <div key={entry.handle} style={anyExpanded && !isSelected('geotiff', entry.handle) ? { display: 'none' } : undefined}>
                    <GeotiffRow
                      entry={entry}
                      surfaces={surfaces.map((surface) => ({ handle: surface.handle, name: surface.name }))}
                      isExpanded={isSelected('geotiff', entry.handle)}
                      onToggle={() => toggleExpand('geotiff', entry.handle)}
                    />
                  </div>
                ))}
              </DatasetSection>
              </div>
            )}
            {pdfSheets.length > 0 && (
              <div style={anyExpanded && !pdfSectionExpanded ? { display: 'none' } : undefined}>
                <DatasetSection
                  title="PDFs"
                  action={
                  ungroupedPdfSheets.length >= 2 ? (
                    <button type="button" className={styles.sectionActionBtn} onClick={() => setPdfGroupOpen(true)}>
                      Group
                    </button>
                  ) : null
                }
                sectionExpanded={pdfSectionExpanded}
                onSectionCollapse={clearSelection}
                sectionColor={PDF_TYPE_COLOR}
              >
                {pdfGroups.map((group) => (
                  <div key={group.id} style={anyExpanded && !isSelected('pdfGroup', group.id) ? { display: 'none' } : undefined}>
                    <PdfGroupRow
                      group={group}
                      entries={group.sheetIds
                        .map((id) => pdfSheets.find((entry) => entry.handle === id))
                        .filter((entry): entry is PdfSheetEntry => !!entry)}
                      isExpanded={isSelected('pdfGroup', group.id)}
                      onToggle={() => toggleExpand('pdfGroup', group.id)}
                      sectionColor={PDF_TYPE_COLOR}
                    />
                  </div>
                ))}
                {[...ungroupedPdfDocs.values()].map((pages) => {
                  const docHandle = pages[0]!.handle;
                  return (
                    <div key={docHandle} style={anyExpanded && !isSelected('pdfSheet', docHandle) ? { display: 'none' } : undefined}>
                      <PdfSheetRow
                        entry={pages[0]!}
                        pages={pages}
                        isExpanded={isSelected('pdfSheet', docHandle)}
                        onToggle={() => toggleExpand('pdfSheet', docHandle)}
                        sectionColor={PDF_TYPE_COLOR}
                      />
                    </div>
                  );
                })}
              </DatasetSection>
              </div>
            )}
            {pointClouds.length > 0 && (
              <div style={anyExpanded && !pointCloudSectionExpanded ? { display: 'none' } : undefined}>
                <DatasetSection
                  title="Point Clouds"
                  sectionExpanded={pointCloudSectionExpanded}
                  onSectionCollapse={clearSelection}
                >
                  {pointClouds.map((entry) => (
                    <div key={entry.handle} style={anyExpanded && !isSelected('pointCloud', entry.handle) ? { display: 'none' } : undefined}>
                      <PointCloudRow
                        entry={entry}
                        isExpanded={isSelected('pointCloud', entry.handle)}
                        onToggle={() => toggleExpand('pointCloud', entry.handle)}
                      />
                    </div>
                  ))}
                </DatasetSection>
              </div>
            )}
          </>
        )}
      </div>
      {batchOpen && (
        <GeotiffBatchModal
          geotiffs={ungroupedGeotiffs}
          groupCount={geotiffGroups.length}
          onClose={() => setBatchOpen(false)}
        />
      )}
      {pdfGroupOpen && (
        <PdfGroupModal
          sheets={ungroupedPdfSheets}
          groupCount={pdfGroups.length}
          onClose={() => setPdfGroupOpen(false)}
        />
      )}
    </aside>
  );
}
