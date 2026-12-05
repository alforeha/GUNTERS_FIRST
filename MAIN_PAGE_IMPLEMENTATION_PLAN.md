# GUNTERS main page — implementation plan

Status: planning draft, 2026-11-12. This is the active direction for the next site milestone; the older `REBUILD_PLAN.md` and Stage 2 work orders are historical context.

Content planning update, 2026-11-17: [COMPETENCY_VISUALIZATION_BRIEF.md](COMPETENCY_VISUALIZATION_BRIEF.md) records the current purpose, competency inventory, independent-example approach, and evolving visual directions. Use that brief for content planning and reconcile this page plan before implementation. The primary purpose is to display the owner's work; the original six Ski Base scopes are an initial example rather than the complete competency list.

Next-step update, 2026-11-17: review the recovered design and revise the layout using placeholder visualizations before finalizing the competency list or preparing real data. Follow [DESIGN_SESSION_HANDOFF.md](DESIGN_SESSION_HANDOFF.md) and [DESIGN_REFERENCE_REVIEW.md](DESIGN_REFERENCE_REVIEW.md) for that session. This sequence takes precedence over the earlier content/asset-first build order below. The owner is open to a revamp; the earlier layout and implementation decisions below are reference material pending that design review.

## Source and goal

The recovered local interactive prototype is [_REFS/gunters-main-page.html](_REFS/gunters-main-page.html), reviewed on 2026-11-17. Its generated terrain pictures are stand-ins. Preserve it as a reference for the new design session rather than an exact implementation specification. The original temporary scratchpad path and shared Claude artifact are no longer required to view this reference.

This milestone is a simple portfolio and résumé site for hiring managers. One representative Design support project, **Ski Base Lodge**, uses simplified real data from `_REFS/BATCH_2`. Names and locations are generic. The full TIN Viewer tool, app downloads, a construction project, and new technical case studies are later work. The portfolio layout stays as designed. The existing viewer can serve as the **private authoring workspace**: compose and style a scene there, then export a presentation view for one or more read-only visual stages. Pre-rendered images remain the dependable fallback.

## Decision 1: the third category

**Technical production is a first-class portfolio category**, alongside Design support and Construction support. It describes standalone evidence of drafting, processing, analysis, or visualization work that does not need a project narrative. Give it its own restrained teal accent and a stacked-contour/data-layer icon. Exact color and icon drawing can be tuned against the prototype, but it must remain visually distinct from Design blue and Construction brick.

Category is the type of *entry*, not a tag on each skill. A Ski Base scope such as CAD drafting stays in its real job-order position under the Design support project. A later Technical production case can discuss CAD drafting in depth without moving or duplicating that project scope. Optional skill tags are separate metadata and do not control the View switch.

The full navigation model is:

```text
All | Design support | Construction support | Technical production
```

Desktop pills and phone dropdowns are grouped in that order; each group uses its category icon and accent, with no visible group heading or arrow. The View switch filters whole entries by category; pills for other categories become inactive while filtered. Every *visible, enabled* pill points to a real scope anchor. The UI is generated from published entries, so no hard-coded two-category condition is needed.

**Launch rule:** only Ski Base is publishable in the first build. Keep Fire Station and Technical production entries as drafts, and do not expose dead pills or empty filters. Render the sticky View switch when at least two categories have published entries; otherwise omit the redundant control. When another category publishes, use the accepted prototype switch layout and filtering behavior. This is the one deliberate first-launch simplification of the prototype; revisit it if visible placeholders are important to the owner.

## Routes and repository shape

- `/` is the portfolio page for this milestone.
- `/viewer` is reserved for a future in-app tool. Do not make it a public route or link in this build. Keep the current TIN Viewer source and tests intact.
- `/apps` and a project catalog are not needed for the first launch. The page content model supports more entries without requiring new layouts.
- Keep this in the existing React/Vite repository. Replace the root-mounted `App` with the portfolio page when implementation begins. Keep the full TIN Viewer tool unmounted. If a project stage reuses rendering code, load that stage only when needed so the résumé page shell does not pay for the whole tool interface or import pipeline.
- Store each published entry in one content file, for example `src/content/entries/ski-base.ts`, and shared category presentation in `src/content/categories.ts`. Keep raw source-file names, real coordinates, and private processing notes out of code shipped to the browser.

The public site has no raw-file upload, browser parsing of the original survey files, backend account system, or dataset download in this milestone. The local authoring viewer remains available to prepare scenes even though `/viewer` is not a public route yet.

## Compose once, export a presentation view

The owner should be able to load the real sources into the current local viewer, calibrate and place them, choose the camera and visible layers, select point classes and color mode, set PDF/image opacity, and inspect the comparison before export. A new **Export presentation view** action would produce a named, versioned scene package for the site. This is more useful than a screenshot alone: the portfolio can replay the chosen view with limited interaction.

The current app has most of these settings in its in-memory store and renderer, but it has no presentation-view exporter or durable project save. Its existing download path exports survey data. An interactive export therefore needs an explicit contract; serializing the entire app store would include runtime handles, source `File` objects, and state unrelated to the public scene.

The presentation package should contain:

- A small **manifest**: schema version, generic project/stage ID, stable asset IDs, local coordinate origin, camera pose and target, view mode, vertical exaggeration, visible layers, styles and opacities, point-cloud display mode and class filter, PDF/image alignment, and the initial reveal-slider position.
- **Prepared display assets** referenced by the manifest: cropped/downsampled surface and point data, raster or PDF-derived image tiles as needed, and no raw Batch 2 originals. Export only the data needed by the selected view.
- A **poster/fallback image** captured from the authored camera, plus a short public caption and attribution/permission record held outside the public bundle.

The first implementation slice can save and reload the manifest locally against the owner's source files, proving that the camera and styling round-trip accurately. The second slice creates the self-contained, sanitized web package. The site reads only that package. A clean reload must reproduce the authored view closely before it is used in a project section. This makes the owner-controlled viewer the scene editor while the public page stays a simple résumé/portfolio presentation.

Export must convert public coordinates to a local origin, omit original filenames and hidden metadata, and allow a private review of every emitted file. It should not silently treat all imported layers as approved for publication.

## Page component plan

```text
HomePage
  SiteNav                    GUNTERS | Résumé | Contact
  IntroBand
    LeadSentence              one sentence; no name or summary paragraph
    CapabilityNav             continuous desktop pills; phone dropdowns
    SnapshotCard              Now / Role / Field / Experience
  CategoryViewSwitch          sticky; appears once two categories are published
  PortfolioEntry              one per published entry, no category heading
    EntryHeader               icon, generic title, one-line description, highlights
    SpecsPanel                title-block style; fields set per entry
    ScopeSection[]            numbered in job order
      SeamComparison          aligned still-image pair, baseline option
      PinnedLookAround        panorama pair, baseline option
      GuidedModelStage        possible read-only viewer, pending feasibility test
      TimeSequence            future construction images, ordered by date
      ScopeCopy               step, title, 1–2 sentences, tool chips
  SiteFooter
  ResumeOverlay
  ContactOverlay
```

Match the prototype's 2/3 content and 1/3 facts/specs proportions on desktop. The snapshot card must stretch to the full height of its header column; verify visually at normal desktop widths. On phones, stack the columns and replace pills with icon-bearing dropdowns whose initial text is the category name. Keep the title-block grid, mono labels, restrained palette, and drafting feel. Project blocks define their own type through icon and color; do not add Design/Construction section headings.

`SeamComparison` uses two images cropped to the same extent and CSS clipping driven by a seam position. Support pointer drag, touch, and keyboard left/right adjustment. Label both sides and provide meaningful alt/caption text. `PinnedLookAround` uses two aligned panorama renders from one fixed camera point; dragging outside the seam turns within about ±40°, while dragging the seam compares the two views. Offer turn buttons and a still-image fallback. Do not add a free-fly camera.

`GuidedModelStage`, if selected, belongs *inside the same 2/3 visual slot*. The résumé/portfolio page layout and scope copy stay the same. It starts at a curated camera position, loads a prepared local-origin project dataset automatically, and exposes only the existing view options that help explain that scope. The full editor panels, upload flow, coordinate readout, and editing actions remain out of the portfolio interface.

For the **point-cloud comparison**, keep the point cloud visible across the entire stage. A small classification selector controls which point classes are visible in that base view. The slider is a spatial *reveal*: moving it exposes a registered PDF or image layer on one side while the base point cloud remains visible beneath it on both sides. Set the added layer to a readable, partial opacity independent of the slider position. The slider controls *where* the added data is shown, not its opacity. Whether the added layer is a PDF sheet or an image remains open until the real assets are compared. If the viewer cannot mask only that overlay efficiently, retain the same user-facing behavior with a simpler presentation method.

For a future **construction comparison**, the stage may instead use a time slider to select dated imagery or model states. That is a separate interaction type: it changes *when* the view represents, rather than revealing a second spatial layer. Start with discrete, labeled dates; do not imply continuous change between unobserved dates. The portfolio layout can host either comparison without changing its surrounding interface.

### Viewer reuse decision gate

The current `ViewerEngine` already renders surfaces, CAD linework, GeoTIFFs, PDFs, and point clouds. Point clouds support class on/off filters and RGB, intensity, elevation, or GeoTIFF-sampled color. There is no dedicated class-colored display mode today. PDF and GeoTIFF rendering already have opacity controls and can be placed in the same scene, but that does not yet prove a registered, partly transparent overlay *over the point cloud* with a slider mask. Camera modes and reset exist, but a fixed project camera, limited input controls, a preloaded web-sized data path, and overlay-only reveal would need an adapter or rendering work. The Batch 2 LAS and imagery originals are too large for direct page loads.

Before preparing all six image pairs, build a small **private spike** for a point-cloud stage using sanitized, optimized data. Test: initial load, mobile memory and frame rate, camera locking, class selection, alignment of one PDF or image candidate, fixed partial overlay opacity, a slider that reveals only the overlay, and the same view as a static fallback. Verify that the point cloud remains visible on both sides throughout. Compare the PDF and image candidates for registration and legibility; choose the one that best tells the story. Keep a live stage only if it improves the hiring-manager reading experience and performs well on target devices. Otherwise reproduce the same comparison with prepared images without changing the page layout.

## Content schema

The schema separates publication state, entry type, category, and media behavior. A later Technical production item can use the same block shell while choosing relevant specs instead of pretending to be a client project.

```ts
type CategoryId = 'design' | 'construction' | 'technical';
type EntryKind = 'project' | 'technical-case';
type PublicationState = 'draft' | 'published';

interface CategoryDefinition {
  id: CategoryId;
  label: string;
  icon: string;
  accentToken: string;
  order: number;
}

interface ImageAsset {
  src: string;          // public, anonymized, web-sized asset
  alt: string;
  width: number;
  height: number;
}

interface RevealOverlayInteraction {
  kind: 'reveal-overlay';
  base: 'point-cloud';
  overlay: 'pdf' | 'image';
  overlayOpacity: number;
  classChoices: number[];
}

type ScopeMedia =
  | { kind: 'seam'; left: ImageAsset; right: ImageAsset; leftLabel: string; rightLabel: string }
  | { kind: 'look-around'; left: ImageAsset; right: ImageAsset; poster: ImageAsset;
      leftLabel: string; rightLabel: string; yawLimitDegrees: number }
  | { kind: 'guided-model'; poster: ImageAsset; presentationBundle: string;
      interaction: RevealOverlayInteraction; fallback: ImageAsset }
  | { kind: 'time-sequence'; frames: Array<{ dateLabel: string; image: ImageAsset }>;
      fallback: ImageAsset };

interface Scope {
  id: string;           // stable unique anchor; e.g. 'ski-base-capture'
  step: string;         // '01 · Capture'
  title: string;
  description: string;  // one or two plain sentences
  tools: string[];
  media: ScopeMedia;
  skillTags?: string[]; // informational; never used as category filter
}

interface PortfolioEntry {
  slug: string;
  publication: PublicationState;
  kind: EntryKind;
  category: CategoryId;
  title: string;        // generic public name
  description: string;
  icon: string;
  highlights: Array<{ value: string; unit?: string; label: string }>;
  specs: Array<{ label: string; value: string }>;
  scopes: Scope[];
}
```

Build the pills and phone options from published scopes. Preserve the array order for the job sequence and add category order separately. A pill target must exist, be unique, and belong to a published entry. Draft entries can live in content files without rendering publicly. `Type` in the specs panel remains a content field for now; decide after viewing real copy whether it adds information beyond the icon.

## Overlays

**Résumé:** full-screen accessible dialog containing a hand-reviewed HTML version of `_REFS/AF_RESUME_261111.pdf`. Add SolidWorks, Blender, Revit, and the owner's intended Autodesk visualization product to the software list; confirm the precise Autodesk name before publishing. Keep the phone number out of the HTML. The Download PDF button must point to a reviewed public PDF; if the private source PDF contains a phone number, make a sanitized export rather than publishing that original. The owner's name stays in this overlay unless the open page-title/footer decision changes.

**Contact:** full-screen accessible dialog with email and LinkedIn displayed as text. The prototype shows name, email, and message fields, but there is no selected delivery service. Implement the form component only once a real endpoint and success/error behavior are chosen; do not ship a nonfunctional Send button. A text-only contact overlay is the default first-launch fallback.

Both overlays need visible close controls, Escape to close, focus containment and return, background scroll lock, sensible small-screen scrolling, and no phone number leaked through page metadata or downloadable assets.

## Ski Base Lodge asset-prep checklist

The six stages use actual Batch 2 source material, prepared through the local viewer authoring/export flow or offline processing into lightweight public assets. The table defines the intended **comparison and fallback image** for each stage; it does not decide yet whether a stage is rendered live. Preserve the same map extent, orientation, aspect ratio, and pixel dimensions within each still-image pair so the seam compares corresponding positions. Prepare an image-only fallback and a private provenance record for every stage. Do not put the raw LAS, GeoTIFF, DXF, XML, or PDF in the public build.

| Step | Public comparison | Candidate private sources | Preparation and review |
| --- | --- | --- | --- |
| 01 UAV capture | Point cloud ↔ point cloud with partly transparent orthomosaic or PDF overlay | Batch 2 GeoTIFFs, LAS, and candidate PDF | Mosaic/clip imagery; prepare a top-down point view and an aligned overlay. Keep points visible on both sides of the fallback seam. Compare image and PDF registration, then remove georeferencing metadata. |
| 02 Surface modeling | Classified points ↔ TIN surface | Batch 2 LAS and LandXML surface | Render classes with a legible key; render a hillshade/TIN view with verified breaklines. Use the same footprint and confirm what the source actually classifies. |
| 03 CAD drafting | Orthomosaic ↔ selected CAD linework | Batch 2 GeoTIFF and DXF | Choose relevant layers and plot clean linework at the matching extent. Remove original labels, job numbers, title data, and unnecessary layers. |
| 04 Drainage | Orthomosaic ↔ drainage paths/features | Batch 2 GeoTIFF, LandXML, and DXF | Derive or select flow paths, low points, culverts, and inverts only where supported by source data. Verify the interpretation before writing a claim in the caption. |
| 05 Topo sheet | Surface ↔ topo sheet | Batch 2 LandXML and topo PDF | Produce a surface render and rasterized sheet at one extent. Crop or redact title blocks and identifying labels; inspect the rendered result and embedded metadata. |
| 06 3D visualization | Plain surface ↔ textured surface, pinned | Batch 2 LandXML and GeoTIFF | Make two panoramas from the identical fixed viewpoint and yaw range, plus a poster. Use decimated/prepared geometry only during offline rendering. Check the two views stay aligned as the user turns. |

For all six: shift displayed coordinates to a local origin, express elevations relative to a plain datum, strip identifiable names/locations/job numbers from images and filenames, and inspect imagery for recognizable labels or embedded text. Confirm permission to publish the underlying ski base data even in anonymized form before using these assets on a public site. Verify the prototype's `100 ac` and `100 ft` highlight claims against the source; treat them as draft copy until checked.

## Build order and acceptance checks

1. **Content and publication prep:** approve the public narrative, generic title, six scope captions, highlight values, tool names, and permission to use the source data. Prepare one representative fallback comparison.
2. **Authoring round-trip:** the first local preset implementation is now in the viewer: Save view downloads a private `.gunters-view.json` file, and Load view restores camera/display state after the same source files are reimported. Complete visual review with the real project files before treating the view contract as final. The preset contains no raw data or public web package.
3. **Viewer feasibility and package spike:** prepare one sanitized, web-sized package from an authored point-cloud view. Test the locked camera, class selection, partly transparent PDF or image reveal, load time, memory, frame rate, and static fallback on desktop and phone. Choose which stages, if any, gain live rendering.
4. **Asset production:** use the export workflow to make approved live packages and fallback posters; prepare the remaining still-image comparisons. The full still-image path needs ten images for the first five seams, two panorama images for the sixth seam, and its poster.
5. **Site shell:** build nav, intro band, snapshot, one published entry, title-block specs, scope grid, footer, and responsive layout from the project file. Compare against the local prototype at desktop and phone widths. Verify the snapshot height fix.
6. **Interactions:** implement the chosen visual-stage controls, scope jumps, and category filtering from metadata. Check every enabled pill lands on a visible scope. Test pointer, touch, keyboard, reduced motion, and fallback images.
7. **Overlays:** transcribe/review résumé content, sanitize the public PDF, and build accessible overlays. Launch with contact text unless the form endpoint is chosen and tested.
8. **Launch review:** confirm no raw Batch 2 files, original coordinates, real project names, phone number, or private file paths ship in assets, HTML, metadata, or source maps. Review the full page with a hiring-manager reading path: what the person does, evidence, résumé, contact.

Keep the old TIN Viewer tests passing as a regression gate if its source remains in the build repository, but do not extend that tool to satisfy this milestone. This document plans the site; it does not mark any implementation or publication approval as complete.

## Open owner decisions

- Which stages should use live model rendering after the point-cloud spike, and should the revealed overlay use an aligned PDF or image?
- For later construction work, which dated images or model states are appropriate for a discrete time slider?
- Whether the desired point-cloud view needs category-colored classes; the existing tool filters classes but colors points by RGB, intensity, elevation, or imagery.
- Final category pill list and whether any future Technical production example should be drafted now.
- Whether the owner's name appears in the page title or footer as well as the résumé overlay.
- Contact form service versus text-only contact for launch, plus the public email and LinkedIn text.
- Final Ski Base wording, verified highlight values, tool labels, and whether `Type` remains in the specs panel.
- Permission to publish the anonymized Batch 2 derived imagery and a reviewed résumé PDF.
