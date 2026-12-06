# Next session handoff — GUNTERS portfolio

Updated 2026-12-05 after the owner's push (`7fd477c`) and a planning discussion. Read with `MVP_LAUNCH_PLAN.md`; where the two differ on site structure or order of work, this file is newer.

## Next job: quick migration

Get the current design onto gunters.app. Speed matters more than polish.

| Address | Contents |
| --- | --- |
| `gunters.app` | Temporary redirect to `/resume`, until the owner chooses otherwise |
| `/resume` | The portfolio, in the study 04 design |
| `/cad` | The current application build |

Retiring the résumé side later should only need the redirect changed.

### Headers

| | `/resume` | `/cad` |
| --- | --- | --- |
| Left | GUNTERS · Available for hire | GUNTERS |
| Right | G.CAD ↗ (to `/cad`) · Résumé ▾ | Portfolio (to `/resume`) · About ▾ (About, Privacy) |

- No Contact anywhere. The current `src/ui/Header.tsx` holds only About, Privacy and Contact, so replacing it loses no app controls.
- About and Privacy take the new style. Their wording can wait.
- No résumé without the private phone number exists. The owner plans to recreate it in the site. Until then, suggest hiding "View résumé" and keeping the jump links.

### Hosting facts

- Netlify, linked to the GitHub repository, publishes from `main`. Any push to `main` goes live.
- There is no Netlify configuration in the repository. The live root currently serves the TIN Viewer.

### Suggested steps

1. Work on a branch (`site-setup`). The owner creates it and handles all git.
2. Make Vite build two pages: `resume/index.html` (copied from study 04, which stays as the reference) and `cad/index.html` (the current app entry).
3. Add `netlify.toml`: build command, publish folder, and a 302 redirect from `/` to `/resume/` (forced if a root `index.html` is built).
4. Wire the headers; remove the G.CAD and résumé placeholder dialogs.
5. Confirm the build and tests pass, then check both pages in a local preview at 1440, 390 and 320 px wide.
6. Owner pushes the branch, opens a pull request, checks the Netlify preview on a phone, then merges.

Not part of the migration: splitting the study file, section polish, new sections.

### Status (2026-12-05): built on `site-setup`, awaiting the owner's phone check

- `resume/index.html` is the live portfolio page (a copy of study 04; edit this one from now on). G.CAD links to `/cad/`; the résumé and G.CAD placeholder dialogs and "View résumé" are gone; the Résumé menu holds only the jump links.
- `cad/index.html` is the app entry (the root `index.html` is gone). `src/ui/Header.tsx` and `src/ui/SiteHeader.module.css` are the new header: GUNTERS · Portfolio · About ▾ (About and Privacy, old wording).
- `vite.config.ts` builds both pages; `npm run dev` opens `/resume/`. `netlify.toml` sets the build, Node 24, and the forced 302 from `/` to `/resume/`.
- Checked in a local preview at 1440, 390 and 320 px: both headers, menus, and the links between the pages work; no script errors.
- Known, not from this change: `npm run lint` has 4 errors in untouched files; `tests/detect.test.ts` fails without the private `_REFS` files; no favicon (404).
- Both headers span the full window width, as the owner asked; the portfolio header sits outside `.page`, and the content stays in the 1210 px column.
- For polish: on phones the app's bottom status bar wraps and clips.

## After migration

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
