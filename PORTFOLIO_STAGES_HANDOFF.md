# Portfolio visual stages — handoff

Status: 2026-11-15. This continues `MAIN_PAGE_IMPLEMENTATION_PLAN.md`, which is still the plan for the site itself. Here is what has been built for the interactive "visual stages" so far, how to move the work to another device, and how to plan the next step: a full list of competencies and how each one is shown.

Nothing here has been published or deployed. The owner reviews and commits.

## Where things stand

The feasibility question in the plan's build step 3 is answered: **yes, live stages work**, on desktop and phone, with prepared images as a fallback. The authoring loop works end to end:

1. Load the real sources into the TIN Viewer, style the scene, and stand where you want the camera (Hover mode works).
2. **Save view** writes a private `.gunters-view.json`.
3. The tools in `tools/stage-package/` turn that saved view and the sources into a small, sanitized **stage package**: local coordinates only, no source names or metadata.
4. `GuidedModelStage` replays the package in the page, with only the controls that stage declares.

Each section loads only its own datasets, so stages stay independent.

**Not built yet:** the portfolio page itself (nav, intro band, entries, specs panel, résumé and contact overlays). So far the stages run only in the private review page.

## What a stage can show today

Three working example packages (private, in `_PRIVATE/stage-packages/`):

| Package | Camera | Data | Visitor controls | Size |
| --- | --- | --- | --- | --- |
| `ski-base-capture` | Top view | Point cloud + registered overlay (PDF sheet or ortho image) | Drag a seam to reveal the overlay; class on/off | ~21 MB on disk (3 overlay choices) |
| `cloud-view` | Pinned 3D, from saved view 2 | Point cloud + linework draped on the surface (surface hidden) | True color / Classified / Intensity; Linework on/off; Ground / Non-ground | ~12 MB (phones load ~6 MB) |
| `surface-view` | Pinned 3D, from saved view 1 | Surface + linework draped on it | Surface on/off (off = floating lines); Linework on/off | ~6.4 MB |

The building blocks combine freely in one package. Each block is optional, but a package must have a point cloud or a surface:

- **Camera:** a top view sized to contain a rectangle at any screen shape, or a pinned perspective pose from a saved view (narrow screens widen the view vertically, keeping the side-to-side field).
- **Point cloud:** cut to the camera view and thinned with distance. Colour modes: RGB, class or intensity. Loaded in chunks, so phones take a lighter set.
- **Surface (TIN):** every face in view kept, compressed losslessly with meshopt (16.9 MB → 3.4 MB for view 1). Lit like the viewer, with the derived boundary.
- **Linework:** the viewer's own drape, with every layer, colour and opacity from the saved view. Lines off the surface are dimmed as in the viewer.
- **Overlay + seam:** for top-view stages only.
- **Fallback images:** one per colour mode, rendered by the same renderer.

What the visitor can do is up to each stage: seam, colour switch, class chips, linework chip, surface chip. There is no free camera.

**Still planned, per the main-page plan:** still-image seam pairs, the pinned look-around (panorama pair) and the dated time sequence. These need images, not packages.

## Planning the competency list

The next task is the owner's: list every competency, decide how each is shown, and set placeholders for most of them first. A row per competency like the one below maps straight onto what can be built:

| Competency | Category (Design / Construction / Technical) | What it proves | Display type | Datasets | Real or demo | Camera | Controls | Caption (1–2 sentences) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| *e.g. Draping CAD linework on a surface* | Technical | *Linework matches the terrain* | Live stage | Surface + DXF | Real | Pinned 3D | Surface, Linework | *draft* |

Display types to choose from:
- **Live stage**: any combination in the table above.
- **Still seam pair**: two aligned images.
- **Look-around pair.**
- **Time sequence.**
- **Single still image** with a caption: the cheapest placeholder.

**Real vs demo data.** A reviewer cares more about understanding what they're looking at than whether the data is real, so most rows can start as placeholders. Some ways to do that:

- **Reuse:** point a section at an existing package or its fallback image until its own exists.
- **Image only:** a single still or a captioned image is enough for layout and copy work.
- **Synthetic terrain:** `src/viewer/synthetic.ts` already generates noise terrain as a real surface model. A small tool could turn it into a demo surface package, but that isn't built yet.
- **Label demo data:** add a `real | demo` field to each entry and show a small "Illustrative data" note on demo visuals. Hiring managers then never mistake a demo for project evidence.

Real data still needs the checks in the main-page plan before launch: permission to publish, generic names, local coordinates, and verified highlight numbers.

## Moving to another device

**1. On this machine, before switching**

- **Commit and push (owner).** Uncommitted work:
  - `src/portfolio/stage/`: the stage component, renderer, manifest contract and 28 tests.
  - `tools/stage-package/`: build tools, review page, README.
  - `src/viewer/ViewerEngine.ts`: Save view now works from Hover mode.
  - `.gitignore`.
  - This file.
- **`.gitignore` fix:** the old `*.mjs` rule, meant for Vite's timestamp files, was hiding 16 of the stage tools. A `!tools/**/*.mjs` exception now lets them through; timestamp files stay ignored.
- **Delete the stray file** named `entation view preset` (with a trailing odd character) in the repo root. It is a captured `less` help screen from a mistyped git command.
- **Optional:** add `meshoptimizer` as a dev dependency (`npm i -D meshoptimizer`). The surface tool currently uses the copy that `@types/three` pulls in. The site uses the decoder that ships with three.

**2. Copy the private folders by private means**

Git ignores these on purpose. Use an external drive or a private folder, never the repo or a public link:

| Folder | Size | Needed for |
| --- | --- | --- |
| `_PRIVATE/` | ~41 MB | Viewing the three stages; provenance; the forbidden-term list the publication check uses |
| `_REFS/view saves/` | 20 KB | Rebuilding the pinned stages; holds real survey coordinates |
| `_REFS/BATCH_2/` | ~16 GB | Rebuilding any Batch 2 package (the LAS is most of it) |
| `_REFS/BATCH_1/` | 18 MB | The smaller prototype project |
| `_REFS/` résumé PDF | small | The résumé overlay later |

To view the stages and work on layout, `_PRIVATE/` alone is enough.

**3. On the new device**

- Install Node: this was run on Node 24.
- Run `npm install`, then `npm run dev`.
- Open the stages:
  - `http://localhost:5173/tools/stage-package/stage-review.html` (seam stage, the default)
  - `…/stage-review.html?pkg=/_PRIVATE/stage-packages/cloud-view/manifest.json`
  - `…/stage-review.html?pkg=/_PRIVATE/stage-packages/surface-view/manifest.json`
- Optional URL settings: `&color=rgb|class|intensity`, `&budget=compact|full`, `&mode=stills`.
- The fallback-image and QA scripts drive headless Edge. Set `CDP_BROWSER` to use another Chromium browser. In Git Bash, prefix commands that pass `/served/paths` with `MSYS_NO_PATHCONV=1`.

## Rebuilding a pinned stage

The exact commands are in `tools/stage-package/README.md`. The order for a new pinned section:

1. In the viewer, compose the view and **Save view**. Use exaggeration 1; surfaces are built unexaggerated.
2. Build the datasets the section needs:
   - **Point cloud:** `build-points.mjs --view …`, with `--intensity 1` for the intensity mode.
   - **Surface:** `npx vite-node tools/stage-package/build-surface.ts -- --view …`.
   - **Linework:** `drape-lines.ts`, using the points or surface stats as its frame.
3. Write a small `_PRIVATE/provenance/<id>.stage.json` (title, controls, labels, draft caption). The two pinned stage files are examples.
4. Run `write-manifest.mjs`, then `build-stills.mjs`, then `write-manifest.mjs` again so the manifest lists the new images.
5. Run `check-package.mjs <pkg> --forbid <terms from forbidden-terms.txt>` before the package goes anywhere public.

## Verified at handoff

**Code and tests:**
- 425 tests pass (whole repo), including 28 stage tests.
- TypeScript, ESLint and Prettier are clean on the stage code.
- `npm run build` passes, and the build contains nothing from `_PRIVATE` or `_REFS`.

**Packages:**
- The publication check passes on all three packages.
- The seam stage still renders byte-identical to before this round's changes.

## Open items and known limits

**Rendering**
- **Thin lines:** WebGL draws lines 1 px wide. Thicker lines are possible later if linework needs to stand out more.
- **File-defined boundaries:** these LandXML boundaries aren't carried into stages yet. The builder warns if a saved view shows them; view 1's surface has none.
- **Surface + cloud together:** supported in code, but not yet tried in one stage.

**Phones**
- **Controls wrap:** on the cloud stage the chips wrap to several rows.
- **Full surface download:** phones download the whole surface, with no lighter set. If that is too heavy, the next step is simplifying distant ground, which drops detail.

**Copy**
- **Draft captions:** all captions are marked DRAFT.

**Decisions for the owner**
- **"Carlson" in the build:** the TIN Viewer's code contains the file-format label "Carlson DTM", which is on the private-term list. Decide whether that is acceptable or whether the viewer stays out of the public build.
- **Still open from the main-page plan:** publishing permission, final copy, highlight values, the contact method, and the category pill list. The competency list feeds that last one.

## Suggested next steps

1. **Owner:** finish the competency list using the worksheet above, marking each row real or demo.
2. Build the **site shell** from the main-page plan with placeholder content generated from that list. Most rows can start as still images.
3. Swap placeholders for live stages section by section, saving a view in the viewer for each real one.
