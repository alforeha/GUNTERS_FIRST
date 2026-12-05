# GUNTERS portfolio rebuild — implementing agent handoff

Status update, 2026-11-17: this is an earlier implementation handoff. The next step is the design session in [DESIGN_SESSION_HANDOFF.md](DESIGN_SESSION_HANDOFF.md), using the recovered `_REFS/gunters-main-page.html` and the current competency brief. Reconcile the implementation assignment below after that design is reviewed; do not treat it as authorization to skip the design session or reproduce the old layout exactly.

## Assignment

Implement the new main page as a portfolio and résumé site for hiring managers. Use the accepted interactive prototype for layout and interaction, and `MAIN_PAGE_IMPLEMENTATION_PLAN.md` for the detailed content model, asset plan, and open decisions. The first representative project is **Ski Base Lodge**. The existing TIN Viewer is a private authoring workspace; its full editor is not the public main page.

Start by inspecting the repository and the existing preset work. Build a small, reviewable vertical slice before producing every project stage. Preserve the owner's existing uncommitted boundary work.

## Design source and product decisions

- Local interactive prototype: `C:\Users\Owner\AppData\Local\Temp\claude\c1dca54757879211\061aff2e-ae04-40c4-9c26-2fe021e52afa\scratchpad\gunters-main-page-study.html`. This is the source of truth for layout and behavior; its generated terrain pictures are placeholders.
- Main page: restrained drafting style, nav with GUNTERS / Résumé / Contact, short intro, capability pills, full-height snapshot card, project title/specs block, numbered scopes, visual comparisons, and footer. Use the prototype's roughly 2/3 narrative and 1/3 facts proportions on desktop; stack on phones.
- Categories: Design support, Construction support, Technical production. Only Ski Base is publishable initially. Generate navigation from published entries; show the sticky category switch once at least two categories have published entries. No dead pills or empty filters.
- The public `/viewer` tool, app downloads, construction timeline, and additional case studies are later work. Keep the tool code available for private authoring.
- A model stage, if feasible, sits within a scope's visual slot. It starts from a curated view and exposes only presentation controls. For the point-cloud stage, keep the cloud visible across the whole stage, let visitors select classifications, and use a spatial slider to reveal an aligned, partially transparent PDF **or** image layer. The slider changes the revealed area, not opacity. A future construction slider selects discrete dated states instead.
- Provide a still-image fallback for every live stage. Do not force live 3D if the prepared view is slow, unreadable, or unstable on phones.

## Current repository state

The current branch is `main`, tracking `origin/main`. Work is uncommitted. The owner will run Git staging, commit, and push commands personally before handing off.

The previous assistant already implemented a **private local view preset**, which is a starting point rather than the public export:

- `src/core/presentation/camera.ts` and `src/viewer/ViewerEngine.ts`: capture and restore world-relative orbit/top camera state.
- `src/ui/presentationView.ts`: versioned presentation-view manifest, display-state capture, parser validation, and source matching.
- `src/ui/presentationController.ts` and `src/ui/left-panel/TopSection.tsx`: **Save view** downloads `.gunters-view.json`; **Load view** restores the preset after the same source files are imported. See `README.md`.
- `src/ui/presentationView.test.ts` and `src/ui/presentationController.test.ts`: round-trip and matching tests.

The preset contains no source data, web-optimized geometry, images, or public scene package. It is meant for local reimport of the same sources. Inspect it and test with real project data before extending the format; avoid serializing the entire app store.

Earlier boundary work is also uncommitted in `src/core/boundary/`, related viewer/store code, and tests. Treat it as owner work; do not discard or overwrite it to advance the portfolio.

## Suggested implementation sequence

1. Run the app and inspect the prototype and current preset flow. Confirm the preset can restore an authored view with representative sources. Record any defects in the camera, source matching, and layer state.
2. Make **one private feasibility slice**: prepare a sanitized, web-sized point-cloud sample and one registered overlay candidate from Batch 2. Export a small explicit package with a manifest, relative asset paths, local coordinate frame, camera, class defaults, layer styles, and fallback poster. Test PDF and image candidates; choose based on alignment, readability, and cost.
3. Build a limited `GuidedModelStage` that loads that package without upload/editor controls. Lock the starting view, provide a classification selector and an overlay-only spatial reveal with fixed partial opacity, and ensure point-cloud data remains visible on both sides. Verify desktop and phone performance. If live rendering fails the test, use prepared stills with the same interface concept.
4. Build the root portfolio shell from the prototype and one published Ski Base entry. Use content metadata for categories/scopes and the six-stage structure in the implementation plan. Keep drafts unpublished and `/viewer` unlinked. Compare desktop and phone screenshots to the prototype; check the snapshot card height.
5. Add the visual stage components, keyboard/touch behavior, résumé and contact overlays, accessibility, and fallback states. Then produce the remaining approved assets. Do not invent project metrics or write source-backed claims without checking the data.

Keep changes incremental so the owner can review the feasibility slice and page shell before the complete asset production pass. The implementation plan's `Build order and acceptance checks` section has the detailed completion criteria.

## Data and publication boundary

`_REFS/BATCH_2` and the source résumé are private references. Derived public assets need generic names, local coordinates, inspected imagery/text, and a reviewed résumé PDF without the private phone number. Do not include raw LAS, GeoTIFF, DXF, XML, or source PDF in the public bundle. Permission to publish anonymized project imagery is still an owner decision. Build and test privately until that decision is given; do not deploy or publish the site on this handoff alone.

## Verification already performed

Before this handoff, the full test run passed (37 files, 396 tests), the production build passed, the new presentation tests passed, and `npx tsc --noEmit` passed. Full lint has pre-existing errors in `src/ui/importController.characterization.test.ts` and `src/ui/right-panel/PdfSingleView.tsx`; changed-file lint passed. Recheck the working tree and rerun relevant gates after implementation.
