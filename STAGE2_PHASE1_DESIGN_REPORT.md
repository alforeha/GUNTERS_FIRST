# GUNTERS APP — STAGE 2
# PHASE 1 — DESIGN REPORT

Prepared by: Phase 1 Manager — Design
For: Stage 2 Manager
Owner sessions held: 2026-08-29 (five decision rounds with AL)
Baseline: `STAGE2_PHASE0_RESEARCH_REPORT.md`, repository @ main `0c2d67f`

Status

```text
Complete
```

---

## 1. Executive Summary

Phase 1 set out to answer how the Owner actually works inside the Stage 2 workspace. The
answer that emerged is more conservative in shell terms and more specific in workflow terms
than Phase 0 anticipated, and it hangs on one Owner idea that reframed the whole design:

**A boundary is not a workspace object. It is part of the PDF.**

The boundary is authored on a sheet, edited on that sheet, and lives on that sheet
permanently. `Create Block` *generates* an independent Boundary Block in the world from the
boundary's current state — a plain, standalone, CAD-like object with no live link back. The
reason is exactly right: the PDF is an app-only object that cannot survive into a DXF or DWG,
so the boundary has to be materialised as something that can. Edit the boundary later, press
Create Block again, get another block.

That single decision resolved most of the open questions on its own:

- **Selection stays small.** Because the boundary is reached through its PDF, and blocks are
  reached through their own rows, Stage 2 needs no multi-selection and no viewer picking.
  Selection is single-object, list-driven, and — the Owner's refinement — *is* row expansion:
  click a row, it selects and expands into focus; collapse it, it deselects. The existing
  drill-down behaviour in `LeftPanel` is kept as-is rather than relaxed, which is the opposite
  of what this manager assumed going in.
- **The panels divide by the app's own existing language.** Left panel = that object's display
  settings (it is already titled "Display Control Center"). Right panel = that object's tool
  interfaces ("Tool and Analytic Control Center"). The change is that selection drives which
  object owns both panels, replacing the current `sceneMode` switch.
- **The boundary interface is the calibrate scene with a table.** Sheet fills the viewport,
  floating toolbar for mode and Return, course table in the right panel. Column arithmetic
  confirms the table fits a one-third panel, so no new panel geometry is required.
- **Recalibration inverts Phase 0's recommendation.** Because the boundary belongs to the
  document, it follows the document: recalibrate or reposition a sheet and its boundaries
  travel with it. Blocks already created are independent and never move. This means the POB
  anchor is stored in *sheet pixel space*, not world coordinates — the single most consequential
  backend change in this report.

Two capabilities were added by the Owner during design and are not in Phase 0 scope:
**bearing ↔ azimuth display toggle**, and **live closure readout**. One was subtracted:
the tie no longer computes the POB.

The design remains additive. Nothing here requires merging the per-type stores, rewriting
`ViewerEngine`, or touching `SceneOrigin`. The largest new surfaces are the boundary contract
on `PdfSheetEntry`, the course solver, the block contract with a transform, and the DXF writer.

---

## 2. Approved Workspace Layout

The shell keeps its three-region layout and its panel maths. What changes is what fills the
right panel, and the addition of two row types.

### 2.1 World viewer, nothing selected

```text
┌─ Header ───────────────────────────────────────────────────────────────────────┐
├──────────────────────┬───────────────────────────┬─────────────────────────────┤
│ Display Control      │        Viewport           │ Tool and Analytic           │
│ Center          [<]  │        (world3d)          │ Control Center         [>]  │
│                      │                           │                             │
│ [Open]  [......]     │                           │  ─── WORKSPACE ───          │
│                      │                           │                             │
│ ▸ Surfaces           │                           │  Nothing selected.          │
│   [ master bar ]     │                           │                             │
│   ▫ EG_2024          │                           │  [ Export DXF… ]            │
│   ▫ FG_2024          │                           │  [ Export All… ]            │
│ ▸ DXF Files          │                           │                             │
│   [ master bar ]     │                           │  Master display gates       │
│   ▫ site.dxf         │                           │  (unchanged)                │
│ ▸ GeoTIFFs           │                           │                             │
│   ▫ ortho_2023       │                           │                             │
│ ▸ PDFs               │                           │                             │
│   ▫ Reception_1234   │                           │                             │
│ ▸ Boundary Blocks    │  ← NEW section            │                             │
│   ▫ Parcel A         │                           │                             │
│ ▸ Point Clouds       │                           │                             │
│   ▫ site.las         │                           │                             │
└──────────────────────┴───────────────────────────┴─────────────────────────────┘
```

Sections are the existing `DatasetSection` components. `Boundary Blocks` is one more section,
and future `Points`, `Alignments` and `Profiles` are further sections. No tree, no rewrite.

### 2.2 Selected and expanded — a PDF document

Selecting a row expands it and hides every other section, which is today's behaviour, retained
deliberately. The right panel fills with that object's tools.

```text
┌─ Display Control Center ───────────────┐   ┌─ Tool and Analytic Control Center ──┐
│ ▾ PDFs                            [v]  │   │  PDF — Reception_1234               │
│  ┌───────────────────────────────────┐ │   │                                     │
│  │ [PDF] Reception_1234     3 pages  │ │   │  Markup layer manager               │
│  │  [Open]  [Place ▾]                │ │   │  ┌─────────────────────────────┐    │
│  │  Drape onto [ – no target –  ▾]   │ │   │  │ layer / element / colour /  │    │
│  │  ┌──────────────────────────────┐ │ │   │  │ opacity  (ManagerTable,     │    │
│  │  │ [1] Page 1    Transp ▬▬▮ 60% │ │ │   │  │ unchanged)                  │    │
│  │  │ [1in=40ft] [12.5 deg]        │ │ │   │  └─────────────────────────────┘    │
│  │  │ [Boundary +]        [Markup] │ │ │   │                                     │
│  │  │  ┌─────────────────────────┐ │ │ │   │  Sheet tools                        │
│  │  │  │ [BND] Parcel A      ◉ ✎ │ │ │ │   │  [Calibrate] [Orient] [Markup]      │
│  │  │  │  Labels [ Brg+Dist  ▾]  │ │ │ │   │  [Place ▾]                          │
│  │  │  │  Colour ▮  Opacity ▬▮   │ │ │ │   │                                     │
│  │  │  │  [Create Block]         │ │ │ │   │  Boundaries on this page            │
│  │  │  └─────────────────────────┘ │ │ │   │  [Boundary… ] → opens interface     │
│  │  │  ┌─────────────────────────┐ │ │ │   │                                     │
│  │  │  │ [BND] Parcel B      ◉ ✎ │ │ │ │   └─────────────────────────────────────┘
│  │  │  └─────────────────────────┘ │ │ │
│  │  │ [2] Page 2    Transp ▬▬▮ 60% │ │ │
│  │  └──────────────────────────────┘ │ │
│  └───────────────────────────────────┘ │
└────────────────────────────────────────┘
```

New elements: the `Boundary +` chip on the page row, sitting beside `Calibrate` and `Orient`
exactly as the Owner specified; and a **boundary child row** under the page for each boundary
on it, carrying that boundary's display settings (visibility, colour, opacity, label mode) and
its `Create Block` action.

### 2.3 Selected and expanded — a Boundary Block

```text
┌─ Display Control Center ───────────────┐   ┌─ Tool and Analytic Control Center ──┐
│ ▾ Boundary Blocks                 [v]  │   │  BOUNDARY BLOCK — Parcel A          │
│  ┌───────────────────────────────────┐ │   │                                     │
│  │ [BLK] Parcel A              ◉  x  │ │   │  Placement                          │
│  │  Layers                           │ │   │  [Place ▾ ] (Global — point pairs)  │
│  │   ▮ BOUNDARY   ◉  ▬▬▮             │ │   │   Rotation  [   0.000 ] deg         │
│  │   ▮ REFERENCE  ◉  ▬▬▮             │ │   │   Scale     [   1.000 ]  ⚠          │
│  │  Text          ◉                  │ │   │   [ Reset transform ]               │
│  │  Monuments     ◉                  │ │   │                                     │
│  │  Rename [ Parcel A            ]   │ │   │  Export                             │
│  └───────────────────────────────────┘ │   │  [ Export DXF… ]                    │
└────────────────────────────────────────┘   └─────────────────────────────────────┘
```

A block is a plain object: geometry on two layers, flattened text, monument points, and a
transform. It has no course table and no link back to the boundary that produced it.

---

## 3. Workspace Object Hierarchy

```text
WORKSPACE
├── Surfaces                    (existing)
│     └── Surface
├── DXF Files                   (existing)
│     └── DXF dataset  ── layers
├── GeoTIFFs                    (existing)
│     ├── GeoTIFF group
│     └── GeoTIFF
├── PDFs                        (existing, extended)
│     ├── PDF group
│     └── PDF document
│           └── Page                          ← calibration, orientation, markups
│                 └── Boundary        NEW     ← POB, tie, courses, labels, layers
├── Boundary Blocks             NEW
│     └── Boundary Block                      ← independent world geometry + transform
├── Point Clouds                (existing)
│     └── Point cloud
├── Points                      FUTURE        ← one more section
├── Alignments                  FUTURE        ← one more section
└── Profiles                    FUTURE        ← one more section
```

### Rules

1. **A Boundary is not a top-level object.** It is a child of a *page*, not of a document —
   a boundary is digitised against one specific sheet, whose calibration and placement it
   depends on. Multiple boundaries per page are supported; each is a separate child row.
2. **A Boundary Block is a top-level object** and a peer of surfaces, DXF datasets and
   point clouds. It appears only in the `Boundary Blocks` section. It is never nested under
   the PDF it came from, because it is not related to it any more.
3. **Create Block always creates a new block.** It never replaces, updates, or asks. A
   boundary that has produced four blocks has produced four independent objects, and it is
   the Owner's job to delete the ones that are stale. This was chosen deliberately over
   replace-in-place, which would have required the block to retain a regeneration link.
4. **A block carries no reference to its source.** No fileId, no sheet handle, no boundary id.
   The Owner's stated rationale: a block must be able to stand alone in an exported drawing
   because the PDF cannot.
5. **Future object types are new sections**, not new levels. The shell was chosen so that
   Points, Alignments and Profiles need a contract type, a row type, a render type and a
   `DatasetSection` — and nothing else.
6. **Row display unification** across the section row types was raised by the Owner as a
   want, and explicitly deprioritised below shipping tools. Recorded in Deferred Work.

---

## 4. Selection Specification

Stage 2 selection is deliberately minimal. The workflow the Owner described does not require
multi-selection, and every place Phase 0 expected to need it turned out not to.

### 4.1 Model

```text
selection := one workspace object, or nothing
```

**Selection and expansion are the same act.** Clicking a row selects it *and* expands it into
focus, hiding the other sections — today's `expandedHandle` behaviour, preserved. Collapsing
the row deselects. There is no separate highlight state, no Ctrl-click, no Shift-click, and no
selection rectangle.

| Interaction | Result |
|---|---|
| Click a collapsed row | That object becomes the selection; the row expands; other sections hide; right panel shows that object's tools |
| Click the expanded row's collapse control | Selection clears; sections return; right panel shows workspace tools |
| Click a different row while one is expanded | Selection moves to the new object (the old one collapses) |
| Delete the selected object | Selection clears; sections return |
| Hide the selected object | Selection is unaffected — visibility and selection are independent |
| Click empty viewport space | No effect. The viewer does not participate in selection this release |

### 4.2 Viewer selection

**Not in this release.** Objects are selected from the left panel only. This is Phase 0's
list-first recommendation, confirmed by the Owner, and it keeps Stage 2 clear of
`ViewerEngine` picking — the repository's highest untested regression surface.

Two interactions in this design *do* involve clicking inside a scene, and neither is object
selection. Both must be understood as click-to-place tools, identical in kind to the existing
Known Distance and PLACE Global point picking:

- **POB placement**, clicking a point on the sheet inside the boundary interface.
- **Block placement**, clicking place-points in the world viewer during `Place Global`.

### 4.3 Multi-selection

**Deferred**, and folded into the future viewer-selection work. Where Phase 0 expected
multi-selection to be needed — exporting several blocks at once — the Export dialog's
checkbox list provides it instead (§8), which is what Phase 0 itself recommended as the
stand-in.

### 4.4 Selected visual state in the viewer

Because selection is list-driven, the viewer's job is confirmation, not affordance. The
selected object receives a **subdued highlight that never obscures survey geometry**:

- Boundary Blocks and DXF: linework brightens, no colour replacement, no thickening beyond
  one device pixel.
- Surfaces: existing display settings are untouched; a thin bounding indication only.
- PDFs: sheet edge is emphasised using the existing edge element.

No glow, no outline shader, no colour override. A surveyor must be able to read a bearing
label over a selected boundary. If highlighting proves unreadable at density, the fallback is
no viewer highlight at all — the left panel already shows unambiguously what is selected.

### 4.5 Edit target vs selection vs active tool

These are three separate states and the design keeps them separate.

```text
SELECTION        one workspace object, chosen in the left panel, or nothing
EDIT TARGET      the boundary open in the boundary interface, or the surface in surface
                 edit mode — set on entering a mode, cleared on exiting
ACTIVE TOOL      within a mode: POB / Tie / Pan, or a surface edit tool
```

Entering the boundary interface sets the edit target and **suspends workspace selection input**
entirely — the left panel is showing the sheet's context, not a selectable workspace. This is
exactly how `editSurfaceHandle` already behaves for surface editing, so the pattern is
established rather than invented. Exiting restores workspace selection with the source PDF
selected.

### 4.6 Selection-aware actions

Only actions that genuinely need a subject are selection-aware. No action was added merely
because selection exists.

| Action | Operates on | Notes |
|---|---|---|
| Export DXF… | Selection, when it is a Boundary Block | Opens the dialog with that block ticked |
| Export All… | Whole workspace | Available with nothing selected |
| Hide / Show | Selection | Via the existing type pill on the row |
| Delete | Selection | Via the existing `x` control, with confirmation |
| Place / Rotate / Scale | Selection, when it is a Boundary Block | §6.8 |
| Export to LandXML | Selection, when it is a Surface | Existing behaviour, unchanged |

---

## 5. Boundary Workflow Specification

The full first-production workflow, as approved.

```text
 1  Import PDF                       existing
 2  Calibrate page                   existing — Calibrate chip on the page row
     (may be skipped; see 4)
 3  Orient page                      existing — optional
 4  Boundary +                       NEW — chip on the page row, beside Calibrate/Orient
       → boundary interface opens, sheet fills viewport, course table in right panel
       → if the page is uncalibrated, a standing warning is shown; entry is NOT blocked
 5  New boundary created             name defaults from the PDF filename;
                                     second and later boundaries get " (2)", " (3)"; editable
 6  Click POB on the sheet           click-to-place; POB marker drops; POB row appears
 7  Optional: enable Tie             tie row appears ABOVE the POB row;
                                     typed as the deed reads; drawn backwards from the POB
 8  Enter courses                    Quadrant → Deg → Min → Sec → Tab → Distance → Enter
                                     rubber-band preview while typing; new row on commit
 9  Geometry draws over the sheet    live, in the boundary's colour, with the chosen labels
10  Closure updates under the table  live, recomputed on every committed course
11  Review / edit calls              any cell is editable; downstream geometry recomputes
12  Create Block                     NEW — generates an independent Boundary Block in the
                                     world at survey coordinates, labels flattened to text
13  Return to 3D                     source PDF selected, its row expanded
14  Hide the PDF                     existing type pill; the block remains visible
15  Place / rotate / scale the block optional — Place Global from the block row
16  Export DXF…                      dialog, tick blocks, one combined DXF
17  Re-edit later                    select PDF → page → Boundary child row → Edit
                                     → change calls → Create Block again (a NEW block)
```

### Notes on the flow

- **Nothing is saved and nothing needs to be.** Courses are committed to the store as they
  are entered. There is no Save, no Done, and no dirty state — consistent with the app being
  session-only and with how Calibrate and Orient already behave.
- **Steps 12 and 17 produce different blocks.** Re-editing a boundary does not update the
  block it previously produced. The Owner accepted this explicitly in preference to a
  regeneration link.
- **Step 14 hides the raster, not the linework.** Hiding the PDF uses the existing per-page
  and per-document visibility and hides the sheet image only. A boundary has its **own**
  visibility toggle on its child row and is not hidden with its sheet — so "turn the sheet off
  and see just the boundary" works before any block exists. A Boundary Block is a separate
  object entirely and is unaffected by anything the PDF does.

---

## 6. Boundary Interface Specification

### 6.1 Layout

The interface is the calibrate scene pattern with a table. It reuses `SingleSheetScene`
scaffolding, the tile cache, the pan/zoom model, and the floating `pdfSceneToolbar`.

```text
┌──────────────────────────────────────────────┬────────────────────────────────────┐
│ ┌ Reception_1234 — Page 1 ─ scale 1in=40ft ┐ │  BOUNDARY — Parcel A       [ ✎ ]   │
│ │ [Return to 3D] [POB] [Tie] [Labels ▾]    │ │                                    │
│ │ ⚠ page is not calibrated — geometry is   │ │  Direction  (•) Bearing            │
│ │   provisional until a scale is set       │ │             ( ) Azimuth            │
│ └──────────────────────────────────────────┘ │  ┌──┬──┬───┬──┬──┬────────┬────┬──┐│
│                                              │  │# │Q │ D │M │S │ Dist   │Mon │Ly││
│        ┌────────────────────────────┐        │  ├──┼──┼───┼──┼──┼────────┼────┼──┤│
│        │                            │        │  │T │NE│ 45│30│12│ 200.00 │    │R ││
│        │   calibrated PDF sheet     │        │  │P │  │   │  │  │        │ ⊙  │  ││
│        │   pan / zoom / tiles       │        │  │1 │NE│ 88│15│00│ 150.25 │ ⊙  │B ││
│        │                            │        │  │2 │SE│ 01│45│30│  99.10 │ ●  │B ││
│        │      ◉ POB                 │        │  │3 │SW│ 88│14│30│ 149.90 │ ⊙  │B ││
│        │       ╲                    │        │  │4 │  │   │  │  │        │    │B ││
│        │        ╲______             │        │  └──┴──┴───┴──┴──┴────────┴────┴──┘│
│        │               ╲            │        │                                    │
│        │                ╲           │        │  Closure  N 12°30'12" E   0.14'    │
│        │        ┄┄┄┄┄┄┄┄┄╱          │        │           1 : 8,420                │
│        └────────────────────────────┘        │                                    │
│                                              │  [ Create Block ]                  │
└──────────────────────────────────────────────┴────────────────────────────────────┘
```

### 6.2 Column arithmetic

The Owner chose separate Deg/Min/Sec columns *and* the standard right panel. Those are in
tension, so the widths were checked rather than assumed. With both panels open the right panel
is one third of the window.

| Column | Width | Notes |
|---|---|---|
| `#` | 28 px | `T` for tie, `P` for POB, then 1, 2, 3 … |
| `Q` | 34 px | Bearing mode only |
| `D` | 38 px | 3 digits in azimuth mode |
| `M` | 34 px | |
| `S` | 34 px | |
| `Dist` | 78 px | |
| `Mon` | 92 px | Dropdown, symbol + short code |
| `Ly` | 30 px | `B` / `R` toggle chip |
| **Total** | **368 px** | plus gaps and padding ≈ **420 px** |

Available: ≈600 px at 1920 wide, ≈460 px at 1440 wide. **It fits at both.** No widened
boundary-mode panel is required. If a future column set outgrows this, the widened-panel
option remains open without disturbing anything else.

### 6.3 Entry — POB

- `POB` is a tool-mode chip in the floating toolbar. Activating it changes the cursor and
  arms a single click-to-place on the sheet.
- Clicking places the POB. The marker is a filled circle with a short cross-hair, drawn in
  the boundary's colour, sized in screen pixels so it stays legible at any zoom.
- Clicking again while `POB` is armed **moves** the POB. The whole figure follows, because
  every course is computed from it. No confirmation.
- `Esc` disarms the tool without placing.
- The POB row appears in the table on first placement, carrying an optional monument.
- **Coordinates are displayed** — the POB row shows its resolved easting and northing in a
  read-only readout beneath the table, so the Owner can sanity-check the sheet's placement.
- Courses cannot be entered before a POB exists; the table shows a single prompt row instead.

### 6.4 Entry — optional tie

- `Tie` is a toolbar toggle. Enabling it inserts a tie row **above** the POB row.
- The tie is a **backwards call from the POB**: the Owner types it exactly as the deed reads
  ("commencing at the section corner, thence N 45°30'12" E, 200.00 feet to the Point of
  Beginning"), and the app draws it from the POB back out to that monument.
- The tie row is visually distinct — italic label `TIE`, drawn dashed on the sheet — and is
  hard-assigned to the `REFERENCE` layer. Its layer cell is fixed, not a toggle.
- **The tie does not compute the POB.** The POB is always the point that was clicked, and is
  always the control. Enabling or disabling a tie never moves the boundary. This is a
  deliberate reversal of Phase 0 Owner decision #2 — see §13.
- The tie is not a boundary course. It is excluded from closure, from the course numbering,
  and from any future area computation.

### 6.5 Course table — direction entry

**Direction mode** is a per-block toggle in the right panel, above the table. It switches the
whole table between bearing and azimuth presentation. Direction is stored one canonical way,
so switching is presentation-only and can never change geometry — the Owner can type in
bearings and check in azimuths.

```text
Bearing mode    # │ Q  │  D │ M │ S │ Distance │ Mon │ Ly
Azimuth mode    # │    │ AZ │ M │ S │ Distance │ Mon │ Ly
```

Azimuths are **north azimuth**, 0–360° clockwise from north. South azimuth is not supported
and has not been requested.

**Quadrant cell** accepts `NE` `SE` `SW` `NW` (case-insensitive), or the digits `1` `2` `3` `4`
in that order. It auto-advances after two characters.

**Keyboard rhythm**, as approved:

```text
Q  →  D  →  M  →  S  →  Tab  →  Distance  →  Enter  →  next row's Q
```

- `D`, `M`, `S` auto-advance once they cannot take another digit — two digits in `M`, two in
  `S`, three in azimuth `D`. Tab moves on early.
- `Enter` commits the course, draws it solid, appends a fresh empty row, and lands the caret
  in that row's first direction cell.
- `Shift+Tab` walks backwards through cells and into the previous row.
- `Esc` in a cell reverts that cell to its committed value.
- Arrow up/down move between rows in the same column.
- Entering a value in any committed row's cell re-solves that course and everything downstream
  immediately.

**Row deletion and insertion** (Phase Manager specification — not an Owner decision):

- Each row carries a small delete control, revealed on hover or focus. Deleting a course
  removes it and re-chains everything downstream from the previous point. No confirmation —
  the geometry change is immediately visible and the action is undoable by retyping.
- Deleting the POB row clears the boundary's geometry but keeps the boundary and its name.
- `Ctrl+Enter` inserts an empty course above the current row, for the call you skipped.
- **Row reordering is not built.** The Owner did not request it and a deed is transcribed in
  order. Insert and delete cover the realistic correction cases.

### 6.6 Live geometry on the sheet

Approved behaviour: **rubber-band preview while typing.**

| State | Drawing |
|---|---|
| Direction valid, distance empty | A preview ray springs from the previous point along the typed direction, drawn dashed and half-opacity, extending to the sheet edge |
| Direction and distance both valid | The preview shortens to the typed length and shows a hollow end point |
| Course committed (`Enter`) | Solid line in the layer's colour, filled end point, labels applied |
| Direction invalid or incomplete | Nothing is drawn for that row; the cell is marked |
| Tie | Dashed, `REFERENCE` colour, drawn from the POB outward |
| Closing line | Not drawn — the Owner chose a readout only |

The preview must never be mistakable for committed geometry: dashed, reduced opacity, and no
label. This matters because the preview's purpose is to catch a quadrant error the instant it
is typed, which is the single most common deed-entry mistake and the hardest to see in a table.

**Row ↔ course correspondence:** hovering or focusing a table row highlights its course on the
sheet, and the highlight is the same subdued treatment used for selection. This is included
because a thirty-call deed is otherwise very hard to check against a plat.

### 6.7 Monuments, layers, labels

**Monument** is a narrow dropdown per point, offering a symbol and a description. Starter list,
to be confirmed against the Owner's own conventions before Phase 3:

```text
(none)              5/8" rebar          1/2" rebar          rebar w/ cap
iron pipe           iron rod            found nail          PK nail
stone               concrete monument   calc point          Other… (free text)
```

`Other…` opens a small free-text field, which covers the monument the list does not have.
A point with a monument draws its symbol on the sheet and exports as a DXF `POINT`.

**Layer** is per course, and **inherits from the previous course**. A new course takes the
layer of the one before it, so thirty `BOUNDARY` calls need no interaction at all. Switching
one course to `REFERENCE` causes every course after it to inherit `REFERENCE` until switched
back. The cell is a two-state chip (`B` / `R`) rather than a dropdown, to hold the column to
30 px.

*Known sharp edge:* the inheritance is invisible, so changing a mid-table row's layer
re-layers the rows below it. Phase 3 should make that consequence visible at the moment of the
change — the affected rows' chips should animate or briefly highlight.

**Labels** are a boundary-interface setting: a toolbar dropdown offering `None`, `Distance`,
`Bearing + Distance`. Placement is at the course midpoint, aligned with the course, on the
left side, per the standing Owner decision. Manual moving and flipping remain deferred. The
same control is mirrored on the boundary's child row in the left panel, since label mode is a
display setting.

### 6.8 Closure readout

A single line beneath the table, recomputed on every committed course:

```text
Closure   N 12°30'12" E   0.14'   1 : 8,420
```

- Direction and distance from the last course's end point back to the POB, presented in the
  table's current direction mode.
- Precision ratio as `1 : N`, computed against the summed course lengths.
- With fewer than three courses, or with an unclosed intent, it simply reports the vector — it
  is a readout, not a judgement. The Owner noted that most work here will be partial plots
  where closure is not expected, so nothing is flagged, warned or blocked on it.
- The tie is excluded from the computation.
- No closing line is drawn on the sheet and no closing course is added to the table.
- **Area and a formal closure report are deferred** to a later button, per the Owner.

### 6.9 Error states

- An invalid or out-of-range cell gets a red left border and its value is retained for
  correction — nothing is silently discarded.
- A row whose direction is incomplete draws nothing and is skipped by the solver; downstream
  courses do not chain through it, and the table shows the break.
- A single message line under the closure readout carries the first current error.
- `Create Block` is available regardless — see the risk in §15 about provisional geometry.

### 6.10 Uncalibrated pages

Approved: **allowed, with a standing warning.** The boundary interface opens on any page,
whether calibrated or not, and typing is never blocked. A persistent warning strip sits in the
floating toolbar. Because an uncalibrated sheet silently assumes 100 px/ft, the POB sits at a
provisional position; calibrating afterwards moves the boundary into place automatically,
which follows directly from the recalibration rule in §7.

Nothing gates `Create Block`. The Owner chose this over gating; see §15, R2.

### 6.11 Block placement

Approved: **reuse PDF Place.** The entry point is the block's row in the left panel — select
the block, then `Place ▾ → Global` in the right panel, which arms the existing point-pair
placement flow in the world viewer. Rotation and scale are typed values in the right panel.

Scaling a block changes its exported distances so they no longer match the deed calls it was
transcribed from. Any block whose scale is not exactly 1.000 carries a visible marker on its
row and in the export dialog. This is a flag, not a block — fitting a record description to
measured monuments is legitimate survey work.

---

## 7. Recalibration / Reposition Rule

**Approved: the boundary follows its sheet. Blocks never move.**

```text
recalibrate or reposition a page
    → the page moves, rotates or rescales
    → every boundary on that page moves with it
    → every Boundary Block already created stays exactly where it is
```

This reverses Phase 0's recommendation, and it should. Phase 0 recommended freezing boundary
geometry in world coordinates because it assumed a block was born independent at creation.
The Owner instead made the boundary part of the document, and a document's contents travel
with the document. Freezing would leave a boundary floating away from the plat it was traced
from, with no way back short of re-clicking the POB.

### 7.1 Backend consequence

**The POB anchor is stored in sheet pixel space, not world coordinates.** This is the single
most consequential change this report makes to Phase 0's expectations (Phase 0 §2, C6
proposed the opposite). World position is *derived* on demand through the page's current
calibration and placement.

### 7.2 The rotation detail — Phase Manager resolution, flagged for Owner confirmation

The Owner's rule is unambiguous for translation and scale. Rotation needs one more sentence,
and this manager resolved it rather than spending another decision round on a case that
should be rare:

```text
POB anchor          follows the sheet completely — translation, rotation and scale
Course directions   absolute survey bearings/azimuths — NEVER rotated by the sheet
Course distances    real feet as typed — NEVER scaled by the sheet
```

Bearings mean a direction in the survey coordinate system, not a direction on a piece of
paper. If a sheet's orientation is changed after digitising, the plat's linework rotates
underneath while the boundary keeps pointing where the deed says it points. That looks like
the boundary lifting off the drawing — and it *is* the correct signal, because it means the
sheet's orientation changed, not the deed.

In practice this is nearly invisible: orientation is normally set before digitising, and once
a sheet is correctly oriented the linework and the absolute bearings agree.

**If the Owner would rather the whole figure rigidly follow the sheet including rotation, say
so before Phase 2 starts** — it is a small change now and an expensive one later.

### 7.3 What is explicitly not built

No "re-fit block to sheet" action. A block is independent by design; if a sheet is
recalibrated after a block was made, the workflow is to open the boundary and press
`Create Block` again, which produces a new, correct block.

---

## 8. Export Design

Approved: **both commands open a dialog with checkboxes.** The Owner will always see what is
about to leave the application before it leaves.

### 8.1 Dialog

```text
┌ Export DXF ──────────────────────────────────────────────┐
│                                                          │
│  Boundary Blocks                                         │
│    [x] Parcel A                                          │
│    [ ] Parcel B                                          │
│    [x] Tract 3                              ⚠ scale 1.25 │
│    [x] Reception_1188                                    │
│                                                          │
│  ▸ Not exportable (4)                                    │
│      Reception_1234.pdf   app object — create a block    │
│      Parcel A (boundary)  on a sheet — create a block    │
│      EG_2024              surface — use Export to LandXML│
│      site.las             point cloud — no DXF writer    │
│                                                          │
│  ──────────────────────────────────────────────────────  │
│  Layers written    BOUNDARY, REFERENCE                   │
│  Contents          lines + monument POINTs               │
│                    (labels and text are not exported)    │
│  File name         [ gunters_boundary_20260829_1432 ].dxf│
│                                                          │
│                                   [ Cancel ]  [ Export ] │
└──────────────────────────────────────────────────────────┘
```

### 8.2 Command behaviour

| Command | Where | Opens with |
|---|---|---|
| `Export DXF…` | Right panel, when a Boundary Block is selected | That block ticked, all others unticked |
| `Export All…` | Right panel, with nothing selected | Every exportable block ticked |

Both open the same dialog. They differ only in the initial tick state. This is what restores
multi-object export in the absence of workspace multi-selection, which is what Phase 0
recommended.

### 8.3 Definition of "All"

`All` means **every Boundary Block in the workspace**, ticked. It explicitly does **not** mean
"all visible" — hidden blocks are listed and ticked like any other. The dialog is the place
where the Owner unticks what should not go.

### 8.4 Incompatible objects

Incompatible objects are **listed, not hidden**, in a collapsed "Not exportable" group, each
with the reason. Silently omitting them would leave the Owner unsure whether something was
excluded on purpose. Sheet-attached boundaries appear here with the actionable reason
*"on a sheet — create a block"*, which is how the Owner learns the rule rather than being
stopped by it.

Nothing ticked disables `Export`.

### 8.5 Contents of the first DXF

Confirmed unchanged from the standing decision:

- ASCII DXF, R12/2000-era, for maximum Civil 3D and Carlson compatibility.
- Boundary geometry as `LINE` (or `LWPOLYLINE`) entities.
- Monument points as `POINT` entities. **`POINT` only — no `TEXT`.**
- Layers `BOUNDARY` and `REFERENCE`, in the layer table with resolved colours.
- Raw entities. No `BLOCK` / `INSERT` structure.
- **No labels and no annotation of any kind**, including the flattened text a block carries
  for display. That text is app-side only.
- One combined file when several blocks are ticked.
- Block transforms are applied before writing — a placed, rotated or scaled block exports at
  its placed coordinates.

### 8.6 Filenames

- One block ticked → the block's name, sanitised: `Parcel_A.dxf`
- Several ticked → `gunters_boundary_YYYYMMDD_HHMM.dxf`
- The field is editable in the dialog before export.

### 8.7 LandXML

Unchanged. `Export to LandXML` stays where it is, on the surface tools, exactly as it works
today. The Owner chose not to unify the two export routes in this release. Recorded in
Deferred Work as a workspace-coherence item to revisit.

---

## 9. Existing Feature Integration

The redesign must not make anything harder to reach. The change is that the right panel is
driven by **selection** rather than by `sceneMode`. Everything that exists today keeps working
and becomes reachable by selecting its object.

| Capability | Today | Stage 2 |
|---|---|---|
| Surface display settings | Left panel surface row | Unchanged — left panel is display |
| Surface master gates | `SurfaceMasterBar` | Unchanged, in the collapsed section |
| Surface editing | Right panel `EditSection`, active surface | Right panel, when a surface is selected. Edit target semantics per §4.5 |
| Export to LandXML | Right panel `ExportSection`, active surface | Right panel, when a surface is selected. Unchanged |
| DXF layer visibility | Left panel DXF row | Unchanged |
| DXF master bar | `DxfMasterBar` | Unchanged |
| PDF calibration / orientation | Page-row chips → 2D scene | Unchanged. `Boundary +` joins the chip row |
| PDF markups / layer manager | Right panel `PdfSingleView` in `pdf2d` | Right panel, when a PDF page is selected, and in the 2D scene as now |
| PDF place / drape | Row controls | Unchanged |
| Multi-page PDF groups | `PdfGroupRow` / `PdfGroupView` | Unchanged |
| GeoTIFF display and grouping | Left panel rows and modals | Unchanged |
| Point clouds | Left panel rows | Unchanged |
| Drape relationships | `DrapeSubsection` | Unchanged |

### What becomes generic, and what stays object-specific

**Generic workspace controls** — reachable with nothing selected, in the right panel:

```text
Export DXF…        Export All…        master display gates
```

**Everything else stays object-specific** and is reached by selecting the object. No existing
per-type control was promoted to a generic action, and no new generic action was invented.

### The one real change to existing behaviour

`activeHandle` currently means "the newest-loaded surface", and drives the Export section, the
Edit section, and default drape targets. Under selection-driven context those consumers should
read the **selection** when it is a surface, and fall back to `activeHandle` otherwise. This is
a small, contained change, but it touches `importController` — the repository's largest
untested file — so it belongs in Phase 2 behind characterisation tests, not in Phase 3.

---

## 10. Required Backend Contracts

What Phase 2 must provide. Categories and shapes, not implementations.

### 10.1 Workspace identity

A typed id convention over the existing per-type arrays. **Do not merge the arrays.**

```text
WorkspaceObjectId := { kind, handle }
kind ∈ surface | dxf | geotiff | geotiffGroup | pdfSheet | pdfGroup
     | pointCloud | boundaryBlock
```

Boundaries are deliberately **not** workspace objects — they are addressed as
`(pageHandle, boundaryId)`.

### 10.2 Selection state

```text
selection: WorkspaceObjectId | null
```

Single-object. Set, clear. Unified with the left panel's existing expansion state so that
expansion and selection cannot diverge. No array, no `lastSelected`, no toggle semantics —
those arrive with viewer multi-selection later.

### 10.3 Boundary data — on the page, not the workspace

Extends `PdfSheetEntry` (or a parallel per-page store keyed by sheet handle):

```text
Boundary
  id
  name                     default from PDF filename; " (2)", " (3)" for later ones
  pobSheetPx               { x, y } in 150-dpi sheet pixels     ← NOT world coordinates
  pobMonument              MonumentRef | null
  tie                      { direction, distance, monument } | null   as-the-deed-reads
  courses[]                { direction, distance, layer, monument }
  directionMode            'bearing' | 'azimuth'                 presentation only
  labelMode                'none' | 'distance' | 'bearing-distance'
  visible, colour, opacity

Direction                  canonical internal form (one representation, both presentations)
MonumentRef                { typeId, freeText? }
```

`pobSheetPx` is the recalibration rule made concrete (§7.1). Storing world coordinates here
would break the approved behaviour.

### 10.4 Course solver

Pure functions, testable without the app, with hand-computed ground-truth fixtures:

```text
solveBoundary(pobWorld, courses[])       → world polyline + per-course endpoints
solveTie(pobWorld, tie)                  → tie endpoint (drawn backwards from POB)
closure(pobWorld, solvedCourses)         → { direction, distance, precisionRatio }
parseDirection(text, mode)               → Direction | error
formatDirection(Direction, mode)         → display string
```

Distances are US survey feet. Directions are absolute. The tie is excluded from closure.

### 10.5 Sheet / world coordinate helpers

Extract the existing forward transform out of `RenderPdf` into a shared pure module and add
the inverse, with unit tests:

```text
sheetToWorld(pageCalibration, pagePlacement, sheetPx) → world xy
worldToSheet(pageCalibration, pagePlacement, world)   → sheetPx
```

Used by the boundary interface's POB click, by boundary rendering, and by the solver's world
anchor. Phase 0 already flagged this extraction as useful; the recalibration rule makes it
required.

### 10.6 BoundaryBlock contract

A new core contract type beside the existing five. **No source reference of any kind.**

```text
BoundaryBlock
  id, name
  vertices[]               world survey coordinates, Float64, Z = 0
  segments[]               { fromIndex, toIndex, layer }
  points[]                 { index, monumentTypeId, description }
  texts[]                  flattened label text: { position, rotation, content }
  transform                { translation, rotationDeg, scale }   default identity
  layers                   BOUNDARY, REFERENCE
  visible, colour, opacity per layer
```

`createBlockFromBoundary(boundary, page)` snapshots the solved geometry, flattens the current
label mode into `texts[]`, and returns a fully independent object. It runs every time the
action is invoked and always yields a new object.

### 10.7 DXF writer

`src/core/dxf/write.ts`, modelled on `src/core/landxml/write.ts`:

- String-building ASCII DXF with a layer table.
- `LINE` / `LWPOLYLINE` and `POINT`. `ARC` reserved for when curve calls land.
- Applies each block's transform before writing.
- Excludes `texts[]` entirely.
- Round-trip tested through the existing `dxf-parser`, which is free regression coverage.

### 10.8 Export compatibility query

```text
exportTargets(format) → { exportable: [...], notExportable: [{ object, reason }] }
```

The dialog renders both lists. Reasons are user-facing strings, not error codes.

### 10.9 Block placement

Reuse the existing PLACE Global machinery, generalised from PDF sheets to accept a Boundary
Block as the placement subject, writing to `BoundaryBlock.transform` instead of
`PdfPlacement`.

---

## 11. Phase 3 Frontend Requirements

Interfaces Phase 3 will build, assuming Phase 2 delivers §10.

1. **Selection wiring** — unify `expandedHandle` with `selection`; right panel switches on
   selection instead of `sceneMode`; scene modes still override.
2. **Right panel context views** — workspace view (nothing selected), boundary-block view,
   and the routing that keeps existing surface / PDF views reachable.
3. **`Boundary Blocks` DatasetSection + `BoundaryBlockRow`** — display settings, per-layer
   visibility and colour, rename, delete, scale marker.
4. **`Boundary +` chip on `PdfPageRow`**, beside Calibrate and Orient.
5. **Boundary child row under the page row** — visibility, colour, opacity, label mode,
   `Create Block`, `Edit`.
6. **Boundary interface scene** — `SingleSheetScene` variant with POB and Tie tool modes,
   rubber-band preview, live geometry, monument symbols, row↔course highlight.
7. **Course table component** — the column set in §6.2, keyboard rhythm in §6.5, auto-advance,
   inline validation, layer inheritance, monument dropdown with free-text fallback.
8. **Direction parse/format binding** to the toggle, with per-cell entry.
9. **Closure readout line**, live.
10. **`RenderBoundary`** in the viewer — sheet-space rendering inside the 2D scene and
    world rendering in `world3d`, reusing troika for labels.
11. **`RenderBoundaryBlock`** — world geometry, monument symbols, flattened text, transform.
12. **Export dialog** — checkbox list, not-exportable group with reasons, layer and contents
    summary, editable filename.
13. **Block placement UI** — `Place ▾` on the block's right panel, typed rotation and scale,
    reset, scale marker.
14. **Selected visual state** in the viewer, per §4.4, with the no-highlight fallback.

---

## 12. Owner Decisions

Every decision made during Phase 1, in the order taken.

**Workspace shell and selection**

1. Left panel keeps type-grouped sections; new object types arrive as new row types and new
   sections. No unified object tree.
2. Right panel is **selection-driven context**, replacing the `sceneMode` switch.
3. Division of labour: **left panel = that object's display settings, right panel = that
   object's tool interfaces.**
4. **Selection is expansion.** Clicking a row selects and expands it; collapsing deselects.
5. **Single selection only.** Multi-selection is deferred and folded into the future
   viewer-selection work.
6. **List-driven selection only.** No viewer object picking this release.
7. Unifying the visual treatment of row types is wanted but explicitly deprioritised below
   shipping tools.

**Boundary and block model**

8. A boundary is **part of the PDF object**, authored and edited there permanently.
9. **`Create Block`** generates an independent block in the viewer from the boundary. Rationale:
   the PDF is an app object and cannot survive into a DXF or DWG.
10. The action is named **Create Block**, so that *Export* always means a file leaving the app.
11. `Create Block` **always creates a new block**. It never replaces or asks.
12. A created block **carries no link** back to the boundary or the PDF.
13. A block behaves like a typical CAD block: **move, rotate, scale**.
14. Block placement **reuses the existing PDF Place flow**, entered from the block's row.
15. Boundary geometry is **flat at Z = 0**. Draping onto a surface is a later display option.
16. **DXF export reaches standalone blocks only** — never sheet-attached boundaries.
17. **Multiple boundaries per page**, each with its own child row under that page.

**Boundary interface**

18. Entry is a **`Boundary` chip on the page row**, beside Calibrate and Orient.
19. Boundary controls appear in the **right panel tools and in the interface itself**.
20. The **course table lives in the standard right panel** — no widened mode.
21. Direction is entered in **separate Quadrant / Deg / Min / Sec columns**.
22. A **bearing ↔ azimuth toggle** switches the whole table. *(new scope)*
23. Keyboard rhythm: **direction → Tab → distance → Enter → next row**.
24. **Rubber-band preview while typing**, committing on Enter.
25. Monument is a **narrow dropdown of symbol + description**, from a **built-in list plus a
    free-text option**.
26. **Layer inherits from the previous course**, changeable per row.
27. **Label mode is a boundary-interface setting.** On `Create Block` the dynamic labels are
    **flattened to plain text** carried by the block, editable independently thereafter.
28. **The tie is typed as the deed reads and drawn backwards from the POB.** The POB is
    always the control; the tie never computes it.
29. **Closure is a live readout line beneath the table**, updating with each course.
30. **Closure report and area are deferred** to a later button. Most work here is partial
    plots where closure is not expected.
31. **Uncalibrated pages are allowed**, with a standing warning and no gate on Create Block.

**Recalibration and export**

32. **A boundary follows its sheet** through recalibration and repositioning. **Blocks never
    move.**
33. Exiting the boundary interface is **Return to 3D with the source PDF selected** — no Save,
    no Done, no prompt.
34. **Both export commands open a dialog with checkboxes.**
35. The export dialog is **DXF only**; `Export to LandXML` stays on the surface tools.

---

## 13. Deviations from Phase 0

| # | Phase 0 | Phase 1 | Why |
|---|---|---|---|
| D1 | Tie: tie point + bearing + distance → **computed POB** (Owner decision #2) | Tie is a backwards call **from** the POB; POB is always the clicked control | Owner reversed it in session. Nothing can move a boundary already typed, and the tie cannot break the figure |
| D2 | BoundaryBlock stores POB **in world survey coordinates** as authoritative (§2, C6) | Boundary stores POB in **sheet pixel space**; world position is derived | Direct consequence of D3. A document's contents must travel with the document |
| D3 | Recalibration recommendation: **geometry stays put, sheet moves** (§6 #1, §7) | **Boundary follows the sheet**; blocks stay put | Phase 0 assumed a block was born independent. The Owner made the boundary part of the PDF instead, which makes following the correct behaviour |
| D4 | `BoundaryBlock` is the authored entity, created from the PDF and living in the workspace | Two entities: a **Boundary** on the page (authored, editable) and a **Boundary Block** (generated, independent, exportable) | Owner's model. A block must stand alone in an exported drawing because the PDF cannot |
| D5 | Selection contract `selection: WorkspaceObjectId[]` with add/toggle/clear/set (§7 #2) | `selection: WorkspaceObjectId \| null` — single-object, unified with row expansion | Multi-selection has no consumer in this release; the export dialog provides multi-object export |
| D6 | "Block move/rotate is already covered by PDF placement/calibrate/rotate" (§5 #4) | Blocks carry **their own transform** — translate, rotate, **scale** | Blocks are independent of the PDF, so PDF placement cannot move them. Owner wants to fit deeds to each other |
| D7 | Monument descriptions as free text (`5/8" rebar`, `found nail`) | Enumerated **monument library** of symbol + description, plus a free-text fallback | Owner's answer. Keeps the column narrow and supplies the symbol for display |
| D8 | Bearing entry only | **Bearing ↔ azimuth** display and entry toggle | Added by the Owner *(new scope)* |
| D9 | No closure computation mentioned | **Live closure readout** under the table | Added by the Owner *(new scope)* |

One further note: this manager entered Phase 1 assuming the left panel's exclusive drill-down
would have to relax to support Stage 2 selection. The Owner corrected that — the drill-down is
kept, and selection *is* expansion. This is not a Phase 0 deviation, but it is the assumption
that changed most during design.

---

## 14. Deferred Work

Explicitly out of scope for this Stage, recorded so nothing is lost.

**Selection and workspace**

- Viewer object selection for any type; multi-selection; selection rectangles.
- Unifying the visual treatment of left-panel row types.
- A unified export dialog covering LandXML and future formats.

**Boundary tools**

- Curve calls (tangent, non-tangent, radial) — the direction/distance column set was designed
  so a call-type column can be added without restructuring.
- Closure report and area computation, as a button after the last course.
- Row reordering; freeform vertex dragging; arbitrary line creation; extra notes.
- Course reversal; snapping; place-by-POB; snap to point or node.
- Manual label moving and flipping.
- Boundary drape onto a surface.
- "Re-fit block to sheet".
- A user-editable monument list — wants persistence first.

**Export**

- `TEXT` entities in DXF, monument symbols as blocks, `BLOCK`/`INSERT` structure.
- DWG in any form; DWG round-trip as project persistence; JSON tool-data sidecar.

**Datasets**

- Point manager, `PointDataset`, PNEZD/CSV import and export.
- Alignments and profiles, and station/profile inspection.

**Platform**

- Persistence of any kind — project file, autosave, or both. See R7.

---

## 15. Risks / Unknowns

**R1 — Provisional geometry can become a real block.** The Owner chose to allow boundary entry
on uncalibrated pages with only a warning, and no gate on `Create Block`. An uncalibrated sheet
assumes 100 px/ft, so a block made from one sits at a plausible-looking but wrong position, and
once it is a DXF on disk the warning is long gone. *Mitigation:* mark such blocks visibly on
their row and in the export dialog, the same way scaled blocks are marked. Worth revisiting if
it bites.

**R2 — Blocks accumulate silently.** `Create Block` always creates a new one, so iterating on a
deed produces a pile of near-identical blocks sitting exactly on top of each other, any of which
can be exported. *Mitigation:* show each block's creation time on its row, and have the export
dialog flag blocks whose geometry is identical to another ticked block.

**R3 — The rotation half of the recalibration rule is unconfirmed.** §7.2 resolves it as
"POB follows the sheet, directions stay absolute." It is the survey-correct answer and it is
nearly invisible in practice, but it was decided by this manager rather than the Owner. Cheap
to change now, expensive after Phase 2.

**R4 — `importController` is still 1,526 untested lines** and selection-driven context touches
its store/engine pairing. Phase 0 flagged it as the highest regression surface; this design
routes new work through it. *Mitigation:* characterisation tests for the `activeHandle` →
selection transition before the change, as Phase 0 recommended.

**R5 — Direction math is a survey-grade trust issue.** Bearing and azimuth parsing, quadrant
handling, and the solver all need hand-computed ground-truth fixtures from the first commit,
not after. A quietly wrong quadrant conversion produces geometry that looks entirely
reasonable.

**R6 — DXF compatibility is unverified.** Nothing proves the writer's output opens correctly in
Civil 3D or Carlson until real files are opened there. Plan a manual validation pass with the
Owner's own tools before Phase 1 of the next stage depends on it.

**R7 — Session-only persistence is materially riskier than it was in Stage 1.** Everything the
app has held so far could be recovered by re-importing a file in seconds. A forty-call deed
transcribed by hand cannot. A stray refresh now costs real work. The Owner has knowingly
accepted session-only for this cycle; this manager's recommendation is that persistence moves
up the queue as soon as the boundary tools prove out, ahead of further tooling.

**R8 — Scaled blocks export distances that disagree with their deed.** Legitimate when fitting
a record description to measured monuments, misleading otherwise. Mitigated by the scale
marker, not eliminated.

**R9 — The monument starter list is unconfirmed.** §6.7 is this manager's proposal. It should
be checked against the Owner's own office conventions before Phase 3 builds the dropdown.

**R10 — Label density in the world scene is unmeasured.** troika already handles vertex labels
with auto-pause, so many courses at `Bearing + Distance` is likely fine, but it has not been
tested.

**R11 — Layer inheritance has an invisible side effect.** Changing a mid-table row's layer
re-layers everything below it. Phase 3 must make that consequence visible at the moment of the
change.

---

## 16. Recommendation

```text
CLOSE PHASE 1 — PROCEED TO BACKEND
```

Every one of the twenty-two required decisions has an approved behaviour or an explicit
deferral. The workflow is specific enough that Phase 2 can build contracts without inventing
product behaviour, and Phase 3 can build interfaces without inventing interaction.

Two items should travel with the handoff rather than block it: **R3** (the rotation rule)
wants a one-line Owner confirmation before Phase 2 commits to `pobSheetPx` semantics, and
**R9** (the monument list) wants confirmation before Phase 3, not before Phase 2.

---

## 17. Proposed Stage Tracker

```text
STAGE 2

Phase 0 — Research       COMPLETE
Phase 1 — Design         COMPLETE
Phase 2 — Backend        READY
Phase 3 — Frontend       QUEUED
Phase 4 — Polish         QUEUED
Phase 5 — Deploy/Test    QUEUED

PHASE 2 SCOPE (from Phase 1 §10)
- workspace object identity (typed id convention, no array merging)
- single-object selection state unified with row expansion
- Boundary data on the page  (POB in SHEET PIXELS, not world)
- course solver + closure + direction parse/format  (bearing and azimuth)
- sheetToWorld / worldToSheet extracted from RenderPdf, with tests
- BoundaryBlock contract  (independent, transform, flattened text, no source link)
- createBlockFromBoundary
- DXF writer (LINE/LWPOLYLINE + POINT, layer table, transform applied, no TEXT)
- export compatibility query
- PLACE Global generalised to accept a BoundaryBlock
- characterisation tests for importController activeHandle -> selection

KEY OWNER DECISIONS
- Boundary belongs to the PDF; Create Block generates an independent block, always a new one
- Blocks are CAD-like: move / rotate / scale; no link to source
- Selection IS row expansion; single-object; list-only; multi-select deferred
- Left panel = display settings, right panel = tool interfaces, driven by selection
- Course table in the standard right panel; separate Q/D/M/S columns; bearing<->azimuth toggle
- Tie typed as the deed reads, drawn backwards; POB is always the control
- Live closure readout; closure report and area deferred
- Boundary follows its sheet on recalibration; blocks never move
- DXF reaches blocks only; both export commands open a checkbox dialog
- Session-only persistence retained

BLOCKERS
- (none)

OPEN CONFIRMATIONS (do not block Phase 2 start)
- R3  rotation half of the recalibration rule  -> confirm before pobSheetPx is committed
- R9  monument starter list                    -> confirm before Phase 3

KNOWN ISSUES
- importController untested (regression surface, now on the critical path)
- no persistence: a hand-transcribed deed is lost on refresh (accepted, but see R7)
- provisional geometry from uncalibrated sheets can become an exported block (accepted)
- Create Block always creates a new block; stale duplicates accumulate (accepted)

DEFERRED
- Viewer selection, multi-selection, curves, area/closure report, snapping,
  label editing, point manager, PNEZD/CSV, alignments/profiles,
  DXF blocks/symbols/TEXT, DWG, persistence, unified export dialog,
  row display unification

PHASE 3 DEPENDENCIES
- Phase 1 §6 (boundary interface), §8 (export dialog), §11 (frontend requirements)
- Phase 2 contracts delivered per §10
```

---

*End of Phase 1 Design Report.*
