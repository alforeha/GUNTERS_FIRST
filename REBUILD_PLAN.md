# GUNTERS site rebuild — working plan

Status: superseded by `MAIN_PAGE_IMPLEMENTATION_PLAN.md` on 2026-11-12. This earlier draft records the initial pivot. The current app and its uncommitted work remain intact.

## New direction

GUNTERS becomes a project presentation site. Representative projects tell the story of each dataset through a small set of curated views, explanatory text, and optional file downloads. The existing TIN Viewer remains available as a separate tool within the same site. App downloads and other releases can be added later.

The project pages should feel like a guided presentation of survey work. They can borrow the existing model space, terrain rendering, and layer concepts, while replacing the three-panel CAD-style workflow with a simpler read-only experience.

## Site map

```text
/                         Home: introduction and featured projects
/projects                 Project gallery
/projects/:slug           Project presentation
/viewer                   Existing TIN Viewer, with its own tool interface
/about                    About and contact
/apps                     Future app pages and downloads
```

These paths describe the intended navigation, not an implemented routing choice. Keep a clear link between a project and the full viewer when that connection is useful.

## First project page

1. **Opening view:** project title, location or region if appropriate, one strong image or model view, and a short description of what the visitor is seeing.
2. **Guided views:** a few named scenes such as terrain, imagery, CAD linework, and point cloud. Each view has a short caption. Controls should be limited to what helps exploration: rotate, pan, zoom, reset, and a small set of layer toggles.
3. **Project story:** purpose, source material, process, and notable findings. Use plain language alongside technical details.
4. **Dataset details:** file types, units and coordinate system where known, dates or versions, provenance, and usage terms.
5. **Media and files:** supporting images or PDF previews. Offer raw or processed downloads only when intended and approved for publication.

The content model should describe a **project** with related datasets and presentation scenes. A single project can contain a surface, CAD linework, orthomosaic, point cloud, and drawings without forcing visitors to understand the underlying file structure first.

## Reference projects from the current batches

- **Batch 1 (`CO23012`):** a good smaller prototype with a LandXML terrain surface and several DXF variants. Use it to design the basic project page and terrain/linework views.
- **Batch 2 (`CO25013` / A-Basin):** a richer example with LandXML surfaces, DXF, GeoTIFF imagery, PDFs, and a LAS point cloud. Use it to test presentation of several related data types. Its LAS file is about 13 GB and the imagery files are hundreds of MB, so a public project view will need prepared preview assets rather than loading those originals directly.

`_REFS/` is currently ignored by Git and contains working reference material. Treat it as source material for representative projects, not as a publishable asset folder. Confirm ownership, privacy, and permitted use before exposing real project names, coordinates, documents, or download files.

## What to reuse

- **Keep the full TIN Viewer on `/viewer`:** retain its local file import and technical controls. Give it site navigation and a distinct tool identity.
- **Reuse selected model-space capabilities in project pages:** terrain rendering, camera controls, and useful layers can become a read-only presentation component with curated scene presets.
- **Prepare web-sized project assets:** project scenes should load quickly and predictably. Generate thumbnails and suitable preview data from the source files; keep large originals separate and optional.
- **Keep the old work orders as history:** do not finish Stage 2 boundary editing as a prerequisite for the site rebuild.

Implementation can remain in this repository. Put the new site pages around the existing app and load the full viewer only on its own page, so the home and project pages are not burdened by its entire tool interface. Reassess repository structure after the first representative page is working.

## Proposed sequence

1. **Choose the first project:** start with Batch 1 unless a different project better expresses the intended site. Identify its narrative, key views, and what can be shown publicly.
2. **Sketch real pages:** Home, Projects, and one Project page. Specify the guided model view and the few controls it needs.
3. **Prepare assets:** make thumbnails and preview data for the chosen scenes. Record provenance, units, and any coordinate details that visitors need.
4. **Build the site shell and first project:** add navigation, responsive pages, and a project content model. Move the current app behind `/viewer` without changing its core behavior.
5. **Add the presentation viewer:** extract or adapt the useful model-space parts, test load time and mobile behavior, and provide a static fallback image.
6. **Expand to Batch 2:** add imagery, PDF, and point-cloud presentation patterns using prepared assets.
7. **Add distribution:** publish dataset files or app releases when their scope, permissions, and hosting are decided. Verify links, sizes, and checksums.

## Decisions to settle with the first project

1. Are these representative projects fictionalized demos, real projects presented under their actual names, or a mix?
2. Which parts of Batch 1 and Batch 2 may be shown publicly? Are raw files downloadable, or are the projects display-only?
3. What should the guided model view show first: terrain alone, terrain plus linework, imagery, or something else?
4. What is the site's visual identity and intended audience: prospective clients, other surveyors, general visitors, or app users?

## First milestone

Agree on the first representative project and its opening view. Then create a concrete page sketch and asset list before changing the app shell.
