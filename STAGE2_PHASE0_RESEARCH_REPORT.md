# GUNTERS APP — STAGE 2
# PHASE 0 — RESEARCH REPORT

Prepared by: Phase 0 Manager — Research
For: Stage 2 Manager
Owner sessions held: 2026-08-29 (three decision rounds with AL)
Repository audited: GUNTERS_FIRST @ main `0c2d67f` (2026-06-20)

Status

```text
Complete
```

---

## 1. Executive Summary

GUNTERS APP today is a well-disciplined single-page web app (`gunters-tin-viewer`, ~20k lines TS/TSX; React 18 + Three.js 0.166 + Zustand 4 + Vite/Vitest) that grew from a TIN/LandXML viewer into a multi-format import-and-view tool: LandXML/Carlson surfaces, DXF linework, GeoTIFF imagery, LAS point clouds, and — critically for Stage 2 — a mature PDF subsystem with calibration, orientation, cropping, markups, multi-page groups, world placement at true survey coordinates, and drape onto surfaces.

The Stage 2 direction fits this foundation well. The two spatial prerequisites for the boundary workflow — a calibrated PDF whose sheet pixels map to real-world feet, and a placement transform that positions that sheet at raw survey coordinates in the shared world scene — **already exist and work**. Coordinate discipline is strong (Float64 source coordinates, SceneOrigin rebase, full precision preserved for export). All 133 automated tests pass on the audited baseline.

What does **not** exist is any workspace object model or generic selection: state is per-type parallel arrays with a single "active surface" concept, there is no click-to-select of objects in the viewer, no multi-selection, and no persistence of any kind (deliberate Stage 1 constraint, reconfirmed session-only by the Owner for now). Boundary Blocks, tie/POB geometry, course entry, boundary layers/labels, and a DXF writer are all greenfield — nothing existing conflicts with them.

Conclusion: **Stage 2 can be largely additive.** The one deliberate refactor is introducing a thin workspace-object/selection layer over the existing per-type stores — not a rewrite of them.

---

## 2. Current-State Repository Assessment

**Repository facts unless marked otherwise.**

### Entry / shell
`index.html` → `src/main.tsx` → `src/ui/App.tsx` (94 lines): Header, LeftPanel (dataset rows, tabbed `surface | dxf | point`), Viewport, RightPanel (per-type views + Edit/Export sections), StatusBar, dialogs. Layout is fixed-width panels around one canvas.

### Scene ownership
`src/viewer/ViewerEngine.ts` (1,827 lines) owns the Three.js scene. It is imperative, has **zero React imports**, and enforces a dependency rule `viewer → core only`. React reaches it via `src/ui/engineHolder.ts`; `src/ui/importController.ts` (1,526 lines) is the deliberate glue layer that pairs store mutations with engine calls so the store stays a plain data model. The engine holds per-type maps: `surfaces`, `dxfs`, `geotiffs`, `pdfs`, `pointClouds` (handle → render object), plus `activeHandle`.

There are effectively two scene modes (`sceneMode: 'world3d' | 'pdf2d'`): the world scene (ViewerEngine) and 2D PDF scenes (`PdfScene.tsx` group layout / calibrate / orient, `SingleSheetScene.tsx`) which are canvas-based sheet-pixel editors.

### State architecture
`src/state/store.ts` (807 lines), single Zustand store with `subscribeWithSelector`. Dataset state is **parallel per-type arrays**: `surfaces: SurfaceEntry[]`, `dxfs: DxfEntry[]`, `geotiffs (+ geotiffGroups)`, `pdfSheets (+ pdfGroups)`, `pointClouds` — each with its own add/remove/patch actions. Identity is a string `handle` issued by the engine (`handleCounter`), per type. There is no cross-type object registry.

### Dataset model
`src/core/contract.ts` (309 lines) is a frozen normalized contract (rev 1.2): all parsers emit it, all consumers read it. `SurfaceModel` keeps original coordinates as Float64 (`x=Easting y=Northing z=Elev`, "never mutated by rendering") with `precisionHint` and `sourcePointIds` for faithful export. `DxfDataset`, `GeotiffDataset`, `PdfDocumentDataset`, `PointCloudDataset` are parallel first-class dataset types, each carrying `SourceMeta` + `ImportReport`.

### Selection (see Workstream B answers below)
"Selected" today means: **one active surface handle** (`activeHandle`; newest load becomes active) plus row expansion in the left panel. Inside surface edit mode there is a single vertex/edge `EditSelection` with an undo `EditCommand` stack. Viewer raycasting exists but is used only for cursor readout, hover, vertex/edge edit picking, and PDF place-point picking — **not** for object selection. There is no multi-selection anywhere, and no competing selection systems to reconcile — there is simply no workspace-level selection at all.

### PDF / calibration (Workstream C)
- Import via `pdfjs-dist` worker; pages rasterized at 150 dpi into tiles; every sheet-space datum (markups, north arrow, scale bar, crop, block-outs) is in 150-dpi sheet pixel space.
- `PdfCalibration { method: 'scale-value' | 'scale-bar' | 'known-distance', pixelsPerUnit, unit: 'foot' | 'meter', label }` — produces a scalar pixels-per-foot (default 100 when uncalibrated).
- `PdfPlacement { pairs: PdfPlacementPointPair[] (pdf px ↔ world xyz), anchorTranslation, anchorRotationDeg, scale, residualFt }` — "PLACE Global" computes an exact world anchor; `RenderPdf.applyTransform()` positions the sheet group at raw survey coordinates minus SceneOrigin, composing group anchor + per-sheet `relativeLayoutPx` offset + orientation.
- `RenderPdf` contains working `toWorld2(sheetPx) → world` mapping used to render sheet-space markups, crop edges, north/scale overlays in the world scene. Multi-page groups support shared layout, per-page and group placement, per-page + group drape onto surfaces, show/hide (ITEM53–58).
- Calibration/orientation/placement live on `PdfSheetEntry` in the store and survive scene-mode switches, re-placement, and SceneOrigin re-anchoring (`RenderPdf.setOrigin`). They do **not** survive a page reload — there is no persistence of any kind (grep confirms: no localStorage/IndexedDB/sessionStorage usage; store header documents "session-only… no localStorage" as a product constraint).

### DXF (Workstream D)
- Import only, via `dxf-parser` in `src/workers/dxf.worker.ts` + `src/core/dxf/parse.ts`/`tessellate.ts`. Supported: LWPOLYLINE (incl. bulge arcs), POLYLINE, LINE, ARC, CIRCLE, ELLIPSE, SPLINE — all tessellated to flat polylines; INSERT recursively exploded through full transforms; POINT stored (`DxfDataset.points`, explicitly earmarked for a "future POINT tab / CSV track") but not rendered; TEXT/MTEXT/ATTRIB/ATTDEF/MULTILEADER/DIMENSION skipped and counted. Layers parsed with resolved ACI→RGB color, linetype, lineweight, hidden state; per-layer display state in the store. Drape-to-surface vs native-Z supported.
- **No DXF writing code exists anywhere.**
- Reusable export pattern: `src/core/landxml/write.ts` (string-building LandXML writer with precisionHint-faithful number formatting, unit tags, stats) + `beginSurfaceExport` in importController (Blob → `URL.createObjectURL` → anchor `download`). Current export UI: active surface → LandXML only.

### Surfaces / editing
`RenderSurface` renders faces/edges/breaklines/boundary/vertices/labels with per-surface `DisplaySettings` + scene-level `masterGates`. Surface edit mode (single surface): tools `addPoint / editPoint / swapEdge / removeFence / tagBreakline / untagBreakline`, undo stack, dirty tracking, `provenance: 'source-explicit' | 'rebuilt-delaunay' | 'modified'`.

### Points
No standalone point dataset type. Point-like data today: surface vertices (Float64 + sourcePointIds, tightly bound to their `SurfaceModel`), `DxfPoint[]` (stored, unrendered, with layer + xyz), LAS point clouds (octree render structure — a different animal). There is no PNEZD/CSV import/export.

### Coordinates / origin
SceneOrigin (risk R1 in project docs): Float64 bbox center of the first loaded dataset; all render positions are `source − origin` in Float32 so raw survey magnitudes never reach the GPU; origin re-anchors when the anchoring dataset is removed, and already-loaded PDFs are re-based via `setOrigin`. Exports read from the untouched Float64 source arrays, so **no coordinate-precision issue threatens exported survey coordinates** (D7).

### Workers
`parse.worker` (LandXML SAX, streamed — 100 MB perf gate test), `dxf.worker`, `geotiff.worker`, `las.worker`, `pdf.worker`. Import pipeline (`ImportJob`) queues files sequentially with detect → progress → findings → confirm.

### Persistence
None. All state in-memory per session. Owner reconfirmed this stays as-is for the immediate cycle (see §5).

### Testing (Workstream F)
Vitest; 17 files / 133 tests, all passing on baseline (42 s, includes a 100 MB LandXML perf/memory gate). Coverage concentrates on core parsing/writing and pure geometry: LandXML parse + write, DXF parse/tessellate, GeoTIFF/LAS/PDF metadata, point-cloud LOD, editing math, derived boundary, format detect, store, one RenderSurface and one RightPanel test. Fixtures: seven LandXML XMLs + a large-file generator; DXF/PDF test data is inline in tests (no .dxf/.pdf fixture files). No E2E/browser tests — manual testing in-app is the project's established practice (AL tests everything in the running app per `docs/22_COORDINATOR_GUIDANCE.md`).

### Workstream answer index

- **A1** ViewerEngine owns the world scene; 2D PDF scenes are separate canvas editors; importController is the store↔engine pairing layer.
- **A2** No generalized workspace/project model — per-type arrays + one active surface; no persistence.
- **A3** Surface-centric assumptions: `activeHandle` is surface-only; left tab default 'surface'; Export section is surface→LandXML; DXF/GeoTIFF/PDF drape targets default to the active surface; edit mode is surface-only. These are conventions, not deep couplings — other datasets are already first-class in the contract.
- **A4** Stage 2 can be additive for BoundaryBlock/DXF-writer/labels; a deliberate but thin refactor is needed for workspace object identity + generic selection (see §7).
- **A5** Keep untouched: the frozen core contract discipline (extend, don't rewrite), viewer→core dependency rule, ViewerEngine's zero-React boundary, the store-as-plain-data + importController-as-effects pattern, SceneOrigin mechanism, worker import pipeline.
- **B1–B6** Covered above and in §7; minimum selection contract proposed there.
- **C1** Calibration = scalar pixels-per-foot (+ method/label); orientation is separate; placement = world anchor translation + rotation (+ residual).
- **C2** Yes — placed PDFs live in the same world coordinate system as all geometry (rebased by the same SceneOrigin).
- **C3** Essentially yes: `toWorld2` sheet→world exists and is proven by markups rendering in-world. What's missing is only the inverse pick path (world/screen click → sheet px → survey feet) packaged for drawing tools — small, well-bounded work, no new coordinate infrastructure.
- **C4** Limitations: calibration is per-sheet and scalar (isotropic; fine for plats/deeds); recalibration after drawing would rescale the sheet under previously typed geometry (needs a defined rule — Phase 1 question); multi-page groups work but boundary work is naturally single-sheet; uncalibrated sheets silently use 100 px/ft default.
- **C5** Survives everything within a session, including scene-mode switches and origin re-anchor; nothing survives reload (accepted for now).
- **C6** BoundaryBlock must store: source `fileId` + sheet handle (+ pageIndex), the calibration snapshot it was digitized against (pixelsPerUnit + placement anchor at creation), POB (and courses) in **world survey coordinates** as authoritative geometry, with the sheet reference used for display/re-association — so geometry stays valid even if the PDF is later hidden, removed, or recalibrated.
- **D1–D7** Covered above; D4 first-workflow entities: LINE (or LWPOLYLINE), ARC (if/when curve calls land), POINT, layers; D5 yes — a combined writer emitting entities per layer per object is straightforward; D6 later validation against Civil 3D and Carlson (Owner has Carlson history; test both, R12/2000-era ASCII DXF is the compatibility sweet spot); D7 no known coordinate issues (Float64 source preserved).
- **E1** Reusable point structures: `DxfPoint`, surface vertex arrays + sourcePointIds; contract style suits a future `PointDataset`.
- **E2** Surface points are bound to surfaces (TIN indices reference them) — generalize by adding a new dataset type, not by extracting surface vertices.
- **E3** No PNEZD/CSV logic yet; the import pipeline + contract pattern is the right home for it.
- **E4** Defer the point-manager tool; the workspace-object model in §7 must simply leave a slot for a `PointDataset` type (it does).
- **F1** Well-protected: LandXML parse/write round-trip, DXF parse/tessellate, metadata parsing, edit math, LOD, perf gate.
- **F2** Highest regression risk: importController (1,526 lines, untested glue) and ViewerEngine/RenderPdf transform composition — exactly where workspace refactoring touches.
- **F3** Before/with the ownership refactor: characterization tests for selection/active-handle store transitions and PDF placement math (pure functions extractable from RenderPdf).
- **F4** Reusable fixtures: all LandXML fixtures, inline DXF cases.
- **F5** New fixtures needed later: small real plat/deed PDF + known calibration; hand-computed traverse (bearings/distances → coordinates) as the course-solver ground truth; golden DXF outputs read back through the existing parser (writer→parser round-trip is free regression coverage).

---

## 3. Reusable Capabilities

1. **PDF calibrate + place pipeline** — the spatial foundation of the boundary workflow, already production-hardened through Phase 4 items 19–58.
2. **Sheet↔world transform math** in RenderPdf (forward proven; inverse is trivial from the same terms).
3. **LandXML writer + download flow** — direct template for the DXF writer and Export dialog.
4. **DXF layer/color model + parser** — reuse layer conventions for export; parser doubles as a round-trip test oracle.
5. **Core contract pattern** — BoundaryBlock and future PointDataset should be new contract types beside the existing five.
6. **Import pipeline + workers** — unchanged.
7. **Left-panel row framework** (RowShell + per-type rows) — a BoundaryBlock row is one more row type; the PDF bar is the natural home for the "create block" button (Owner's chosen action).
8. **2D sheet scene framework** (calibrate/orient scenes) — Owner explicitly wants the boundary interface "similar to the calibrate" view; the scene scaffolding, tile cache, and overlay drawing are all reusable.
9. **Surface edit-mode pattern** (mode enter/exit, undo command stack, canvas toolbar) — model for the boundary edit mode.
10. **troika-three-text labels** — already used for vertex labels; reuse for bearing/distance course labels.

## 4. Stage 2 Gap Analysis

| Requirement | Status | Notes |
|---|---|---|
| Workspace ownership | **Requires Refactor** | Thin unification layer over existing per-type stores; not a rewrite |
| Generic object identity | **Partially Exists** | Per-type handles exist; needs a typed workspace-id convention |
| Selection (workspace-level) | **Missing** | Only "active surface" exists |
| Multi-selection | **Missing** | Nothing conflicts; greenfield |
| PDF calibration | **Exists** | Sufficient as spatial foundation (C-central question: yes) |
| Boundary Block | **Missing** | Greenfield; clear insertion points |
| Tie / POB geometry | **Missing** | Greenfield |
| Open boundary courses | **Missing** | Greenfield; bearing+distance solver is simple pure math |
| Simple layers (BOUNDARY/REFERENCE) | **Partially Exists** | DXF layer display model reusable; block-side layers are new |
| Labels (none/dist/brg+dist) | **Partially Exists** | Label rendering infra exists (troika); course labels new |
| DXF writer | **Missing** | LandXML writer is the template |
| Export Selected | **Missing** | Depends on selection |
| Export All | **Missing** | Straightforward once writer exists |
| Points (dataset) | **Deferred** | Architecture must leave a slot (it does); DxfPoint/CSV track noted in code already |
| Alignment/Profile accommodation | **Deferred** | Same: new contract type + row type + render type later |

## 5. Owner Decisions Made (this Phase 0)

1. **POB**: established by clicking on the PDF in the boundary interface; PDF placement carries it to world position. Future wants recorded: "place by POB", snap-to-node/point/coordinate during placement.
2. **Tie**: optional; entered as tie point + bearing + distance → computed POB; in the course table the tie appears as a row **above** the POB row when enabled.
3. **Call types (first release)**: bearing + distance lines only. Curve calls and per-type entry styles later.
4. **Editing (first release)**: editing = changing deed/plat calls in a table interface (POB first row, optional tie row above; recompute downstream). Each geometry point gets an **optional description** (monuments). Freeform CAD-style edits (extra lines, notes) are later; block move/rotate is already covered by PDF placement/calibrate/rotate.
5. **Labels**: three display options — none / distance / bearing+distance; default placement at midpoint, aligned with the line, left side; movable/flippable labels later.
6. **Layers (first release)**: **BOUNDARY + REFERENCE** only.
7. **Block creation**: a button in the PDF bar opens the PDF view with a boundary interface similar to the calibrate scene. Blocks default to the PDF filename (standing decision); multiple blocks per PDF supported.
8. **Workflow confirmation**: after drawing, the PDF is placed in the world viewer and can be hidden so only the boundary displays; repeatable across multiple documents.
9. **Persistence**: **stay session-only for now**; revisit after the tooling is finished.
10. **First DXF export**: geometry + monument POINT entities on BOUNDARY/REFERENCE layers; one combined DXF; Export Selected / Export All; labels/annotations stay app-only initially; raw entities (no BLOCK/INSERT structure) initially.
11. **DXF now, DWG deferred**: reconfirmed. Owner's larger vision — DWG round-trip as project persistence, wblock-style export, supplemental JSON tool-data sidecar, blocks with monument symbols and annotations — recorded as the deferred direction (§11).

## 6. Owner Decisions Still Needed

None block Phase 1 from starting. These should be resolved **during** Phase 1 design with mockups in hand:

1. **Recalibration/re-placement after digitizing**: if a sheet's calibration or placement changes after courses exist, does block geometry follow the sheet or stay at its world coordinates? (Recommendation: geometry is authoritative in world coordinates; offer explicit "re-fit block to sheet" later.)
2. **Bearing entry format** details: quadrant text format (e.g. `N45°30'12"E` vs `N 45.5030 E`), unit of distance (assume US survey feet), typo tolerance.
3. **Export Selected before generic viewer selection exists**: is list-based selection (checkboxes in an export dialog) acceptable for the first release, with viewer click-selection following? (Recommendation: yes.)
4. **Monument descriptions in DXF**: POINT entity only, or POINT + TEXT of the description, and on which layer.

## 7. Architecture Recommendations

**Required before Stage 2 implementation**

1. **Workspace object identity (thin)**: a typed id convention `{ kind: 'surface'|'dxf'|'geotiff'|'pdfSheet'|'pdfGroup'|'pointCloud'|'boundaryBlock', handle: string }` and a store-level registry view over the existing arrays. Do **not** merge the per-type arrays or invent a universal dataset interface — the per-type stores work and are well-tested by use.
2. **Generic selection state (minimum contract, B6)**: `selection: WorkspaceObjectId[]` + `lastSelected` in the store, with add/toggle/clear/set actions; list-driven first (left panel rows), viewer picking second. Workspace selection and component-level editing coexist by scoping: entering an edit mode (surface edit, boundary edit) captures its target object and suspends workspace-selection input, exactly as surface edit mode already does with `editSurfaceHandle` — no conflict with existing edit modes (B4/B5).
3. **BoundaryBlock contract type** in core (id, name, source doc reference per C6, tie?, POB, ordered courses [bearing, distance, optional point description], per-course layer, label mode) + solver (pure function: courses → world polyline) + RenderBoundary in the viewer + row type in the left panel. Geometry authoritative in world survey feet.
4. **DXF writer** in `src/core/dxf/write.ts` modeled on the LandXML writer (string-building, ASCII DXF, LINE/LWPOLYLINE/POINT + layer table; ARC when curves land), plus an Export dialog listing compatible objects (Export Selected/All). Round-trip test through the existing parser.
5. **Boundary edit scene**: reuse the calibrate-scene scaffolding for the "draw over PDF" interface with the course table.

**Useful but optional**

- Characterization tests for importController store/engine pairing and extracted PDF placement math before touching them.
- Extract `sheetToWorld`/`worldToSheet` into a shared pure module (used by both RenderPdf and the new boundary tools) with unit tests.
- `.gitattributes` (`* text=auto eol=lf` or as preferred) to end the CRLF churn.

**Deferred**

- Universal dataset interface / merging per-type stores; point manager tool; PNEZD/CSV; alignment/profile types; DXF BLOCK/INSERT export; DWG anything; persistence (project file / autosave); label drag/flip; curve calls; snapping framework (design the input layer so snapping can be added).

## 8. Stage 2 Transition Commit Recommendation

```text
READY FOR STAGE 2 BASELINE
```

- HEAD `0c2d67f` on `main`, in sync with `origin/main`; 133/133 tests pass.
- The only working-tree changes are **line-ending churn** (CRLF↔LF) in 4 files — `git diff --ignore-all-space` is empty. Recommend: discard the churn (or normalize once with a `.gitattributes`), then the Owner makes the transition commit: `Begin Stage 2: survey workspace and tools`.
- Root-level `vite/vitest.config.ts.timestamp-*.mjs` files are gitignored build litter; safe to delete locally at the Owner's convenience.
- No cleanup work is required beyond the above.

## 9. Phase 1 Design Questions

1. **Workspace shell**: does the left panel become a unified object tree (Documents / Boundary Blocks / DXF / Surfaces / …) or keep tabs with a new Boundary tab? How do PDF groups and blocks nest?
2. **Selection UX**: click/ctrl-click/shift-click semantics in list and viewer; what visual treatment marks selected objects in the 3D scene; does selecting a block select its courses?
3. **Boundary interface layout**: course table + PDF sheet view arrangement (side panel vs overlay), following the calibrate-scene pattern per the Owner; how POB click, tie row, per-point description, and label mode toggle appear.
4. **Course entry ergonomics**: bearing text format, keyboard-first entry flow, live preview of the next course while typing.
5. **Recalibration rule** (Owner decision #1 in §6) surfaced with mockups.
6. **Export dialog**: object list w/ checkboxes, layer preview, filename convention; where Export Selected/All live relative to the current LandXML export.
7. **Surface integration**: where existing surface tools land in the reorganized panel so nothing regresses.
8. **Hide-PDF/show-boundary flow**: per the Owner's confirmed workflow, one-click PDF hide with block remaining; where that control lives.

## 10. Risks / Unknowns

- **importController is 1,526 untested lines** and every Stage 2 feature routes through it; highest regression surface (mitigate per §7 optional tests).
- **Bearing/curve math correctness** is a survey-grade trust issue; needs hand-computed ground-truth fixtures from day one.
- **DXF compatibility** with Civil 3D and Carlson unverified until real files are opened there (D6); plan a manual validation pass with the Owner's real tools.
- **Session-only persistence** means real production boundary work can be lost to a refresh; Owner accepts this knowingly for now — worth revisiting as soon as the tooling proves out.
- **Scalar calibration assumption**: a skewed/distorted scan can't be corrected by a single scale factor; acceptable for typical plats, flagged as a known limit.
- Label rendering density/perf in world scene at many courses — likely fine (troika already handles vertex labels with auto-pause) but unmeasured.

## 11. Deferred Ideas (recorded, out of scope)

- DWG round-trip as project persistence; wblock-style "write drawing" of the whole project; JSON tool-data sidecar accompanying exports.
- Blocks exported as DXF BLOCK/INSERT with monument symbols and annotations.
- Place-by-POB; snap-to-node/point/coordinate during placement and drawing.
- Movable/flippable course labels; per-call-type entry styles; curve calls (tangent/non-tangent/radial).
- Point manager tool + PNEZD/CSV track (already anticipated in code comments).
- Alignment/Profile inspection workflow; deed-document dedicated viewport ("click off paper" mitigation noted by Owner).
- Persistence design (project file vs autosave vs both).

## 12. Verification

- Inspected directly (read-only): repo tree; `package.json`; `src/core/contract.ts` (full); `src/state/store.ts` (~560 lines); `ViewerEngine.ts` (head + origin/raycast/class-structure scans); `RenderPdf.ts` (transform + calibration sections); `core/dxf/parse.ts` (entity handling); `core/landxml/write.ts` (head); `ExportSection.tsx`; `importController.ts` (export/placement scans); left-panel shared/row files; `pdfSceneShared.ts` exports; tests/ tree; `docs/22_COORDINATOR_GUIDANCE.md` (head); handoff docs list.
- Non-mutating checks run: `git status` / `git log` / `git branch -a` / `git diff --stat` / `git diff --ignore-all-space` (empty → EOL-only churn); `npx vitest run` → **17 files, 133 tests, all pass**; greps for storage APIs (none), selection state (none beyond active/edit), DXF writing (none), download infra (LandXML only).
- No production code was modified. No commits, pushes, or deployments performed.

## 13. Phase 0 Recommendation

```text
CLOSE PHASE 0 — PROCEED TO DESIGN
```

## 14. Proposed Stage Tracker

```text
STAGE 2

Phase 0 — Research       COMPLETE
Phase 1 — Design         READY
Phase 2 — Backend        QUEUED   (core: BoundaryBlock contract + solver + DXF writer)
Phase 3 — Frontend       QUEUED   (boundary scene, course table, selection, export dialog)
Phase 4 — Polish         QUEUED
Phase 5 — Deploy/Test    QUEUED

OWNER DECISIONS
- POB by click on PDF in boundary interface; placement carries to world
- Optional tie (point + bearing + distance -> POB); tie row above POB in table
- First release calls: bearing + distance lines only
- Editing = call-table editing w/ downstream recompute; optional point descriptions
- Labels: none / distance / bearing+distance; midpoint, line-aligned, left side
- Layers: BOUNDARY + REFERENCE
- Block created from PDF-bar button -> calibrate-style boundary scene; name = PDF filename
- Session-only persistence for now
- First DXF: combined file, geometry + monument POINTs, layers preserved, raw entities
- DXF now; DWG/round-trip/JSON-sidecar deferred

BLOCKERS
- (none)

KNOWN ISSUES
- CRLF churn in working tree (discard or add .gitattributes before baseline commit)
- importController untested (regression surface)
- No persistence: work lost on refresh (accepted)

DEFERRED
- Curves, snapping, label editing, point manager, PNEZD/CSV, alignments/profiles,
  DXF blocks/symbols/annotations, DWG, persistence design

PHASE 1 DEPENDENCIES
- This report §7 (architecture minimums) and §9 (design questions)
- Owner availability for §6 decisions during design
```
