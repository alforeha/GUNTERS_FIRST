# Section format plan — portfolio polish

Planned 2026-12-06 with the owner. Read `NEXT_SESSION_HANDOFF.md` first for the working rules: the owner handles all git (do not commit, push or offer to); examples stay representative; `resume/index.html` is the live page and `docs/design/gunters-portfolio-study-04.html` stays untouched as the reference.

The owner wants one consistent layout and approach across the page, then to go through the sections one at a time. Three jobs, in this order. **Job 1 is ready to implement.** Jobs 2 and 3 need the owner's decisions before building.

## Job 1 — Selected project examples match (ready)

Applies to the three project overviews only: `#utility-select` (Utility System Surveys), `#site-select` (Topographic & site survey) and `#dev-select` (Land development). Do not change the work-example sections in this job.

### 1. Labels

- Remove `<span class="eyebrow">Selected project example</span>` from all three.
- Keep the section heading as is: the small "Design support" / "Construction support" label and the big title.
- The quantities card title becomes **Selected project quantities**.

### 2. Layout: tiles card first

- In each `.select-grid`, put the `.quant` card before the `figure.cad` in the markup. On desktop the card is on the left and the display on the right; on phones (one column) the tiles come first, above the display.
- Swap the grid columns to match: today `.select-grid` is `minmax(0,2fr) minmax(310px,1fr)`; make it `minmax(310px,1fr) minmax(0,2fr)`. The ≤740 px rule stays one column.
- Scope any changed rules to `.select`. `.cad-bar`, `.cad-zoom` and `.cad-view` are shared with the 13 work examples, which must not change.

### 3. Display tidy

- Remove the `.cad-bar` row (the strip with "G.CAD") from the three overview figures.
- Move each `.cad-zoom` button group into its `.cad-view`, overlaid at the bottom right. The scale bar is already bottom left and the north arrow top right, so nothing collides. Give the overlay a dark translucent backing like `.cad-scale` (`#05080bd9`) so it reads over imagery.
- Keep the buttons' `data-zoom`, `data-szoom` and `data-dzoom` attributes and their labels (+, −, Extents) so the existing scripts keep working. Check that each script finds its buttons by attribute within the section, not through `.cad-bar`; adjust the query if one goes through the bar.
- On phones keep the 44 px minimum touch size the page already uses for coarse pointers.
- Leave everything under the view as it is: the layer buttons, and for Land development the "Construction stage" row with Play stages and the stage note.

### 4. Quantities as tiles

Follow option **B. Tiles** in `docs/design/quantity-card-options.html`.

- **Card.** A header reading "Selected project quantities" (mono, uppercase, muted, like the option's `h3`), a two-column tile grid, an optional total strip, and the existing footer "Representative project. Illustrative quantities."
- **Tile.** The color key and name on one line (mono, uppercase, muted); the value large (mono, about 26px) with its unit small beside it; one muted sub line under it.
- **Utility System Surveys** (builder after the `// quantities card` comment): a tile per system showing miles (`mi()` of the length, unit "mi"), with the sub line "N structures". The total strip reads "Total · X mi · N structures". Found monuments becomes its own tile with the count. This drops the per-structure breakdown; the owner accepted that in option B.
- **Topographic & site survey** and **Land development**: a tile per existing row, keeping each row's value, unit and sub text as they are.
- **Keep the behaviour.** Each tile carries the attribute its row has today: `data-q` (utility), `data-sq` (site), or `data-dq` plus `data-at` (land development). The layer buttons toggle `.off`, and the land development stage player toggles `.now`. Restyle both for tiles: `.off` at opacity .35; `.now` with the fill background and the 3px yellow (`#ffd166`) left edge the rows use today. Change only the markup the builders emit and the selectors that assume table rows (for example `tr[data-at]` becomes `[data-at]`).
- **Accessibility.** Mark up the tiles as a list or a `dl`, not a table, and keep the card's `aria-label`.
- **Do not change any numbers.** The owner runs through the quantities after the polish.

### 5. Height check

Site has 11 quantities and Land development about 13, so a two-column tile card can grow taller than the display beside it. At 1440 px, compare the card's height with the display's. If the card is clearly taller, first tighten the tile padding and value size (no smaller than about 20px). If it is still taller, report the heights with screenshots rather than inventing a new layout.

### 6. Pin the disclaimer bar

- The `aside.disclaimer` ("Illustrative examples. Visuals and values are representative, not project data.") sticks below the header once scrolled past: `position: sticky`, `top` equal to the header height (about 67px on desktop, 63px at ≤740 px; measure it, or set the header height as a CSS variable), solid background, a z-index under the header and its Résumé menu.
- Raise `html { scroll-padding-top }` (85px today) by the bar's height so the Résumé jump links don't land headings under the bar.
- The bar is inside `.page`, so it stays in the 1210 px column while the header spans the window. That's fine for now.
- Leave room on the right of the bar for the Play button of Job 3, but don't add the button yet.

### 7. Verify

- `npm run build` passes.
- Local preview (`npx vite preview`) checked with `tools/stage-package/cdp.mjs` at 1440, 390 and 320 px, using a new profile folder and port. For each of the three sections:
  - the tiles come first (on the left on desktop, on top on phones);
  - the zoom buttons pan and zoom from the overlay;
  - the layer buttons dim the matching tiles;
  - Land development's Play stages highlights the current tiles.
- The disclaimer bar pins under the header; the jump links land headings clear of the bar.
- No horizontal overflow and no script errors.
- Report what you changed and attach screenshots of each section at 1440 and 390. The owner reviews before Job 2.

## Job 2 — One format for the work examples (needs the owner)

There are 13 work-example `article.work` sections, and their layouts vary. The `.cad-bar` alone has five variants:
- G.CAD with zoom;
- G.CAD with a step name (Network establishment);
- G.CAD with "One block · fixed view" (Base mapping);
- G.CAD · 3D and G.CAD · Top (Breaklines, Excavation);
- view and color buttons in the bar (Earthwork, Ponds, Buildings, As-built).

Readouts, notes, controls and tables also sit in different places.

1. **Audit.** Write one table with a row per work section and columns for: head (eyebrow, title, description), display bar contents, controls and where they sit, readouts and notes, tables and cards, and anything unique.
2. **Propose one template.** Draft it from Job 1: no G.CAD bar; zoom overlaid bottom right; view toggles (Plan/3D, North up/Grid up, By type/By fit) overlaid too or in one standard row; one standard place each for layer buttons, step controls, the readout note and side cards.
3. **Owner approves the template.** Then convert one section at a time, with the owner reviewing each before the next. This also starts the per-section polish in the handoff's revisit list.

## Job 3 — Play deck (needs the owner)

The owner's idea: a Play button in the pinned disclaimer bar that runs the page as a guided walk-through.

- Auto-scroll section to section. Pause on each section, showing its data: run its own steps or stages where it has them (Land development's Play stages, Network establishment's steps, and others), and toggle or highlight layers.
- Either highlight the important text as it goes, or show a narrative bar at the bottom while playing, or both.
- Any scroll, tap or key stops the deck. Pause and resume; respect reduced motion; must work on a phone.

Open questions for the owner before building:
- Narrative bar, text highlighting, or both?
- Who writes the narration lines? Probably one or two lines per section, written in the wording pass.
- Dwell time per section, and whether it waits for each section's own animation to finish.
- Whole page, or one category at a time?

Build after Job 2, since the deck depends on every section having the same controls in the same places.
