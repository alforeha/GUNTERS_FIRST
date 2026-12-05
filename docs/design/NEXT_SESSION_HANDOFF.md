# Next session handoff — GUNTERS portfolio

Written 2026-12-05. Read with `MVP_LAUNCH_PLAN.md` (decisions and per-section status).

## Where things stand

- Current page: `docs/design/gunters-portfolio-study-04.html`, one self-contained file (inline CSS and scripts, about 520 KB).
- Three categories each open with a selected project example, followed by the work examples. No placeholder sections remain in the page body.
- All data is invented or representative. Work examples are in feet.
- Checked in headless Edge at 1440, 390 and 320 px wide. Not yet checked on a real phone.

## Working rules

- The owner handles git. Do not commit, push or offer to.
- Examples are representative: no real names, coordinates, job numbers, source filenames or reference imagery on the page.
- `_PRIVATE` and `_REFS` hold private references and are ignored by git. Nothing from them ships.
- Edit the HTML file directly. Each section is its own article and script block. Earlier build scripts lived in a temporary folder and should not be relied on or re-run.
- Selectors are page-wide, so each section uses its own `data-` attributes, with queries scoped to the section.
- `.cad-view path { fill: none }` applies inside CAD views; filled paths need an inline `style="fill:…"`.
- Browser checks use `tools/stage-package/cdp.mjs` with a new profile folder and port each run.

## Next moves, in order

1. **Phone load time.** Measured on the owner's PC in headless Edge: about 2.2 s to load, about 7.5 s with the processor slowed 4×. Build heavy sections only as they scroll near (some already do), then measure again.
2. **Owner phone pass.** Scroll the whole page on a real phone; note slow, crowded or confusing spots, especially 3D views.
3. **Revisits** (below).
4. **Cleanup.** Remove unused placeholder drawing code (`plan`, `overview`, `studyVisual` and related); check that nothing still shows metres.
5. **Launch assembly.** Portfolio at `/`, application at `/app/`, public résumé at `/resume.pdf`; then replace the old version on gunters.app.

## Revisit list

| Section | To revisit |
| --- | --- |
| Utility System Surveys overview | Quantity card style (on hold) |
| Network establishment | Dial in; keep or drop the traverse step |
| Record research | Prelim; revisit |
| Base mapping | Prelim; revisit |
| Topographic & site overview | Actual topography and other owner notes |
| UAV mission planning | Assumed settings; manned aircraft option |
| Classification & extraction | Real phone performance |
| Localization | Confirm whether a tilted plane is solved, or a single vertical shift as shown |
| Excavation, earthwork, ponds, layout, buildings | Built, awaiting owner notes on terms, tolerances and assumptions |
| As-built | Prelim passed. Assumed: stall count, which stall is long, meter position, accessible stalls |

## Before launch

- Likeness: some layouts (as-built especially, also the ski base and condo sites) follow real sites closely enough that someone who knows them could recognize them. Owner to decide whether to mirror or reproportion.
- Public résumé without the private phone number.
- How the current gunters.app version is published (not yet known).
- Application readiness: opens cleanly from the G.CAD button on a phone; header contact address works or is removed; "Carlson DTM" label accepted or changed.
- Older mockups (`docs/design/old/`, `gunters-main-page_example.html`) carry "real data" labels. Confirm they are fine to keep in the repository, and keep them out of the published site.
