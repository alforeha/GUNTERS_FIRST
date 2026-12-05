# MVP launch plan — GUNTERS portfolio

Updated 2026-12-03 after the first round of decisions. Current format: `gunters-portfolio-study-04.html` (study 03 is kept as it was). Where this differs from `MAIN_PAGE_IMPLEMENTATION_PLAN.md` or the earlier design notes, this plan is newer.

## Goal

Put a portfolio page on gunters.app soon, to send to people by text or email, with the focus on work examples. Keep room to develop the application; the résumé side can be retired later.

## Scope

| In the MVP | Left until after launch |
| --- | --- |
| Portfolio page in the study 04 format | View export, stage packages, live 3D stages |
| Illustrative (dummy) data, possibly for everything | Real survey data and its permissions and sanitizing |
| Some owner photos | Project descriptions |
| Résumé link and jump menu | Contact details and contact form |
| Button to the application | New application features |

**The launch does not depend on view export.** Every visual is drawn in code, a photo, or a still image.

## Format (applied in study 04)

- Header: `GUNTERS` and "Available for hire" on the left; **G.CAD ↗** and a **Résumé ▾** menu on the right. The menu holds View résumé and all jump links.
- Profile area: `/ SURVEY PORTFOLIO`, the headline and the personal description at full width. The owner may reword these later.
- No summary cards, no work pills, no project descriptions.
- One illustrative-data line below the profile. Internal design notes are removed.
- The résumé and G.CAD links open placeholders until the site is assembled.

| Category | Type | Work sections |
| --- | --- | --- |
| Utility System Surveys | Design support | Network establishment; record research & boundary analysis; base mapping |
| Topographic & site survey | Design support | UAV mission planning; classification & extraction; breaklines & contours |
| Land development | Construction support | Localization; excavation; earthwork import & grading; ponds; layout; buildings & structures; as-built |

13 sections. The two layout sections are merged, and so are earthwork import and grading. Category names and section order can still change.

## Select project overview

Each category opens with one select project that shows the size of completed work: a CAD-style view (layers, zoom, pan) on the left and quantities (linear feet and structures) on the right, stacked on phones. Built first for Utility System Surveys with an invented town; its quantities are measured from that invented geometry and sized near a real project. Also built (preliminary) for Topographic & site survey: layout drawn after the owner's marked-up reference, with invented terrain, utilities and quantities; actual topography and other notes to follow in a later pass. Land development uses the condo site as its selected project (preliminary): a representative plan stepped through seven construction stages with layout points and quantities. Work examples may come from other projects and are reviewed one at a time.

## Visuals

Starting point for the examples review. "Seam" is the drag-to-compare control in `gunters-main-page_example.html`.

| Section | Start with | Possible change | Photo? |
| --- | --- | --- | --- |
| Network establishment | Built: static solution, RTK network, traverse, adjustment (CP-7 held); simulated data | Owner review; keep or drop traverse | |
| Record research & boundary | Built: record and measured linework, found monuments, invented plat underlays, document list | Owner review | |
| Base mapping | Built (preliminary): fixed one-block detail with utility, feature, boundary and field-shot layers | Revisit | |
| Localization | Built (preliminary): new point on a here position, found monuments, calibration with holds, residuals and resulting coordinates | Owner review |  |
| Earthwork import & grading | Built (preliminary): two-year mass import with temporary detention pond fill, progress heat maps, existing and FG models, calc points, volumes and section | Owner review |  |
| Layout | Built (preliminary): staking on a hillside road for utilities, roadway, storm, slopes and a retaining wall, with offsets, cut or fill, lath marking, sections, profiles and check shots; no building points | Owner review |  |
| Ponds | Built (preliminary): detention pond in feet, design against as-built capacity by stage, forebay, trickle channel, outfall structure, spillway, checks and quantities | Owner review |  |
| Excavation | Built (preliminary): six excavation types with design, excavation model, machine control, foundation and dug check; quantities, layout points and section | Owner review; check on a real phone |  |
| Buildings & structures | Built (preliminary): civil footprint against architectural envelope, structural gridlines to the architectural extent, points at grid intersections, exterior offset layout points inline with gridlines, checks | Owner review |  |
| As-built | Prelim passed by owner: bank pad site redrawn from the owner's CAD reference; proposed in grey and as-built in color, long stall over a water meter, building inside the plan footprint, compare tables, shots and finding details | Confirm assumed stalls and meter; see NEXT_SESSION_HANDOFF.md |  |
| UAV mission planning | Prelim passed by owner: three sections, photo and LiDAR, 400/300/200 ft comparison, planned targets, terrain-following profile | Revisit assumed settings; manned aircraft option later |  |
| Classification & extraction | Prelim passed by owner: generated 3D point cloud; point cloud, classified and extracted stages; five levels | Check on a real phone |  |
| Breaklines & contours | Prelim passed by owner: road and ditch on a diamond grid; edge swap in 3D and top view |  |  |

Also available to borrow from the main-page example: pinned look-around, highlights row, résumé overlay, contact overlay.

Photos: no client names, signs, plates or recognizable faces; strip location metadata; confirm they are yours to publish.

## Site structure

| Address | Contents |
| --- | --- |
| `/` | Portfolio: its own small static page, built from study 04 |
| `/app/` | The current TIN Viewer application |
| `/resume.pdf` | Reviewed public résumé, without the private phone number |

gunters.app is already hosted and running an older version, which this replaces.

- One repository, two separate Vite pages. Portfolio code lives in its own folder and imports nothing from the application.
- Retiring the résumé side later means pointing `/` at the application and removing the portfolio folder.
- The build type-checks the application first, so a broken application change would block a portfolio update until fixed.

## Steps

| # | Step | Done when |
| --- | --- | --- |
| 1 | Format pass (study 04): header, profile, categories, cleanup | Built; owner review on desktop and phone |
| 2 | Examples review: choose each section's display and borrowed pieces | Visuals table filled in |
| 3 | Build the visuals; add photos | No section looks unfinished |
| 4 | Move into the site: `/` and `/app/` | Production build works locally |
| 5 | Résumé PDF and final copy | Links work |
| 6 | Application readiness | Opens cleanly from the button, including on a phone; the contact address in its header works or is removed; "Carlson DTM" label accepted or changed |
| 7 | Replace the old version on gunters.app and check | Live; nothing from `_PRIVATE` or `_REFS` in the build |

## Still open

- How the current version on gunters.app is published (needed for step 7).
- A public résumé PDF.
- Which visual each section gets, and which photos are used.

## After launch

1. Replace illustrative visuals with real ones, one section at a time.
2. Revisit view export and live stages.
3. Continue application development at `/app/`.
