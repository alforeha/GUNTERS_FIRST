# Next session handoff — GUNTERS portfolio

Updated 2026-12-06 after the site went live (`43b8738`). Read with `MVP_LAUNCH_PLAN.md`; where the two differ on site structure or order of work, this file is newer.

## Site (live since 2026-12-06)

The quick migration is done and published. The owner works straight on `main`: commit, push, and Netlify publishes. No branches, pull requests or previews.

| Address | Contents |
| --- | --- |
| `gunters.app` | 302 redirect to `/resume/` (in `netlify.toml`), until the owner chooses otherwise |
| `/resume/` | The portfolio: `resume/index.html`, a copy of study 04. Edit this file from now on; study 04 stays as the reference |
| `/cad/` | The application: `cad/index.html`, with the new header in `src/ui/Header.tsx` and `src/ui/SiteHeader.module.css` |

- `/resume/` header: GUNTERS · Available for hire · G.CAD ↗ · Résumé ▾ (jump links only; "View résumé" and the placeholder dialogs are gone). `/cad/` header: GUNTERS · Portfolio · About ▾ (About and Privacy, old wording). No Contact. Both headers span the window width; the portfolio content stays in its 1210 px column.
- `vite.config.ts` builds both pages; `npm run dev` opens `/resume/`. `netlify.toml` sets the build command, `dist`, Node 24 and the redirect. Retiring the résumé side later should only need the redirect changed.
- Checked locally at 1440, 390 and 320 px, and live after publishing.
- Known, not from the migration: `npm run lint` has 4 errors in untouched files; `tests/detect.test.ts` fails without the private `_REFS` files; no favicon (404); on phones the app's bottom status bar wraps and clips.

## After migration

**Current plan: `SECTION_FORMAT_PLAN.md`** (2026-12-06). Job 1 (selected project examples match, pinned disclaimer bar) is ready to implement; Job 2 (one format for the work examples) and Job 3 (play deck) need the owner first. It comes before the list below.

1. **Phone load time.** About 2.2 s on the owner's PC in headless Edge and about 7.5 s with the processor slowed 4×. Splitting the page into a file per section and building each as it scrolls near should help, and makes polishing easier.
2. **Section-by-section polish and wording.** The owner feels they grew more forgiving with each pass and wants to dial everything in. For each section check: looks right on a phone, uses their terms, shows believable numbers, reads well. A single sheet of all headlines, descriptions and notes would help the wording pass.
3. **Additions within the current categories**
   - Utility System Surveys: right-of-way delineation (split from the current record research and boundary section).
   - Topographic & site survey: drone data processing and ground truthing, before classification and extraction.
4. **New categories, after the current set is polished.** Category order stays as it is, with these at the end:
   - Land surveying: record research and right-of-way assessment; possibly ALTA and title considerations and a few others to cover the bases.
   - Tools & equipment: working interactive displays like the other examples, for instance a total station with a quick resection and into layout, and a GNSS base from check-in through check-out with processing for false fixes. The owner does not want to start on tools yet.

## Revisit list

| Section | To revisit |
| --- | --- |
| Utility System Surveys overview | Quantity card style (on hold) |
| Network establishment | Dial in; keep or drop the traverse step |
| Record research | Prelim; reshaping toward right-of-way delineation |
| Base mapping | Prelim; revisit |
| Topographic & site overview | Actual topography and other owner notes |
| UAV mission planning | Assumed settings; manned aircraft option |
| Classification & extraction | Real phone performance |
| Localization | Confirm whether a tilted plane is solved, or a single vertical shift as shown |
| Excavation, earthwork, ponds, layout, buildings | Built, awaiting owner notes on terms, tolerances and assumptions |
| As-built | Prelim passed. Assumed: stall count, which stall is long, meter position, accessible stalls |

## Not settled

- Where the recreated résumé itself lives on the site, and the longer-term shape of the infrastructure.
- Whether "TIN Viewer" becomes "G.CAD" in the tab title and About text.
- Likeness: some layouts (as-built especially, also the ski base and condo sites) follow real sites closely enough that someone who knows them could recognize them. Merging to `main` makes them public.
- Search engine listing is not a concern to the owner; their name is not on the site.
- Older mockups (`docs/design/old/`, `gunters-main-page_example.html`) are ignored by git because they carry "real data" labels.

## Working rules

- The owner handles git. Do not commit, push or offer to.
- Examples are representative: no real names, coordinates, job numbers, source filenames or reference imagery on the page.
- `_PRIVATE` and `_REFS` hold private references and are ignored by git. Nothing from them ships.
- Study 04 is one self-contained file (inline CSS and scripts, about 520 KB). Each section is its own article and script block. Earlier build scripts lived in a temporary folder and should not be relied on or re-run.
- Selectors are page-wide, so each section uses its own `data-` attributes, with queries scoped to the section.
- `.cad-view path { fill: none }` applies inside CAD views; filled paths need an inline `style="fill:…"`.
- Work examples are in feet. Unused placeholder drawing code (`plan`, `overview`, `studyVisual` and related) can be removed.
- Browser checks use `tools/stage-package/cdp.mjs` with a new profile folder and port each run. Nothing has been checked on a real phone yet.
