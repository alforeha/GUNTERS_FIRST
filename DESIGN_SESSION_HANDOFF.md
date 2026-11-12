# Design session handoff — GUNTERS main page

## Copy this to the design agent

I want a collaborative design session for the new main page of GUNTERS. Please discuss layout and the role of an interactive model space with me before proposing a final direction. This is a design conversation, not an implementation task. Do not change code or treat the old TIN Viewer work orders as the roadmap.

### Project direction

GUNTERS is changing from a browser-based survey/CAD-style tool into a site that presents representative projects and their datasets. The main page should introduce the work and lead visitors into project stories. Each project may combine terrain, CAD linework, orthomosaic imagery, PDFs, and point clouds. Later, the site may offer app downloads and other releases.

The existing TIN Viewer can live on its own `/viewer` page as a full technical tool. The new main page and project pages may reuse useful parts of its 3D model space, but should feel like a guided project presentation: simpler controls, curated views, explanations, and strong visual hierarchy. The current three-panel editor is not the intended main-page layout.

The current repository is a React/Vite/Three.js app. `REBUILD_PLAN.md` contains the working rebuild plan. The existing viewer is in `src/viewer/`, and its current shell is in `src/ui/App.tsx`. There are uncommitted boundary-related changes; leave them alone.

### Representative source material

- `_REFS/BATCH_1` (`CO23012`) has a LandXML terrain surface and DXF variants. It is a manageable first project example.
- `_REFS/BATCH_2` (`CO25013` / A-Basin) has terrain surfaces, CAD, GeoTIFF imagery, PDFs, and a LAS point cloud. It is a richer project example. The LAS is about 13 GB and the imagery files are hundreds of MB, so a public-facing experience would need prepared previews rather than loading these originals on the home page.
- These are working reference files, not approved public assets. Real project names, coordinates, documents, and downloads need an explicit publication decision. The design can use placeholders or anonymized content until that is settled.

### Design questions to explore with me

1. Who is the main page for, and what should a visitor understand within the first few seconds?
2. Should model space be the opening hero, a featured-project section, or something visitors enter after choosing a project? Compare the strengths and tradeoffs of at least two layouts.
3. If a model appears on the main page, what should it show initially? Which interactions are worth offering there, and which belong on a project page or in the full TIN Viewer?
4. How should the page move from visual impact to project stories, dataset details, and the separate viewer tool?
5. What should desktop and mobile layouts do when the model is unavailable, slow, or difficult to interact with?
6. What visual tone fits GUNTERS: technical, editorial, field-oriented, or another direction?

Please ask focused questions and let my answers shape the options. Do not assume that dataset files will be publicly downloadable or that the projects will use their real names.

### Deliverable from this session

Give me 2–3 distinct main-page concepts with rough section order and the model's role in each. Then recommend one direction based on our discussion. Provide a simple desktop and mobile wireframe, a short interaction description for any model space, a list of content/assets needed for the first page, and a record of decisions made versus questions still open. Keep the proposal concrete enough to bring back to the coding agent, but do not implement it yet.

## Context when I return

I will bring the chosen concept, wireframes, model interaction notes, and open questions back to this coding conversation. The next step here will be to turn that design into an implementation plan for the new main page and a separate `/viewer` route.
