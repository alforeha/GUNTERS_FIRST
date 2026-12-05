# GUNTERS design reference review

Reviewed 2026-11-17: `_REFS/gunters-main-page.html`, titled "GUNTERS Main Page Study," Rev G. The owner wants a design session using placeholders before final content selection or data preparation. This review informs that session; recommendations below are not owner-approved design decisions.

## Review scope

Read the HTML/CSS/JavaScript and rendered the reference in headless Edge at desktop 1440 x 1000 and emulated phone 390 x 844. Inspected light and dark renderings. Checked category filtering and resume opening/closing. The original HTML was left unchanged.

Private review artifacts:

- `_PRIVATE/work/design-review/desktop-light-top.png`
- `_PRIVATE/work/design-review/desktop-light-work.png`
- `_PRIVATE/work/design-review/phone-light-top.png`
- `_PRIVATE/work/design-review/phone-light-work.png`
- `_PRIVATE/work/design-review/phone-dark-top.png`
- `_PRIVATE/work/design-review/review-metrics.json`

Use these emulated-viewport phone captures. The earlier command-line `phone.png` capture did not establish a reliable phone viewport and is not evidence for the observations below.

## Existing composition

The HTML is a design-study document surrounding an embedded site prototype. Its study heading, desktop/phone preview buttons, browser-style frame, structure notes, asset checklist, and old decisions list are presentation scaffolding, not all public-page content.

The embedded site contains GUNTERS navigation with Resume/Contact overlays; introductory sentence, ten capability links, and four-row personal snapshot; sticky All/Design/Construction filter; Ski Base Lodge header, highlights, seven-row specs panel, and six numbered examples; Fire Station header/specs and four unfinished placeholders; and a footer.

Desktop uses an approximately two-thirds visual and one-third text/specs grid. Phone stacks the columns and replaces pills with two dropdowns. Five ski-base visuals use reveal seams; the sixth uses a seam plus pinned look-around. Placeholder imagery is generated in canvas. The reference uses Barlow Condensed, IBM Plex Sans, and IBM Plex Mono via Google Fonts, a fine grid background, blue/brick accents, and automatic light/dark styling.

## Useful ideas to assess

- Coherent drafting vocabulary: restrained colors, thin rules, technical labels, drawing-like data panels, and strong headings.
- Large, clearly framed visuals and short explanations that are easy to scan on desktop.
- Compact introduction and readily available Resume/Contact instead of a long biography.
- Project context and basic responsive stacking as a starting point.

These are candidates to retain, not requirements to preserve exact fonts, proportions, colors, or composition.

## Issues for the design session

**Structure and emphasis.** The old study organizes six sequential scopes around one large ski-base project. The current intent is independent competency examples, with projects providing brief scope/context. Decide how visitors move through examples and how much project framing is useful. The owner is open to a revamp, not just cosmetic changes.

The project title, highlights, and seven-row specs panel are prominent. On phone, the first work block begins about 985 CSS pixels below the top of the embedded site, before its own padding. The first 844-pixel phone screen has no work visualization. Explore how soon work should appear and which facts can become more compact or move.

**Navigation.** Ten capability links plus a separate category filter will need reconsideration as the inventory grows. Competency groups do not map directly to Design/Construction entry categories. Technical production is proposed in the older implementation plan but absent from this HTML. Choose a clear navigation model before adding pills or filter systems. Not every draft competency needs a top-level control.

**Example layouts and rhythm.** Desktop rows leave substantial unused space below short copy while tall visuals determine row height. Repeating large seam stages produces a long, uniform page. Preserve independent competency examples while testing proportions, supporting panels, and visual sizes against realistic content density.

New examples include plans with reports, single classified clouds, extraction with symbols, distinct triangulated models, a pond slider/readout, building grids, and grey/red as-built overlays. Define a small family of related layouts instead of squeezing every type into one aspect ratio and interaction.

**Phone behavior.** At the tested 390-pixel viewport, document width and scroll width were both 390 pixels: no page-wide horizontal overflow was observed. Dropdowns appeared and desktop pills were hidden. The sticky filter wraps into multiple rows; jumping the first work block into view left its top partly obscured. Source uses a fixed 56-pixel scroll margin. Account for actual sticky height at each layout width.

Reports, point labels, dimension annotations, legends, and model controls need dedicated phone layouts. Native dropdown stacking alone does not establish that future examples will be readable or usable.

**Prototype states.** Category checks matched the old structure: Design showed one project/six examples, Construction one project/four examples, and All two projects/ten examples. Resume opened, focused its close control, and locked background scrolling. Source includes Escape handling and focus return but no dialog focus containment. Contact submission only displays a prototype message, contact details are placeholders, and Download PDF has no action. Treat these as unfinished prototype states.

The old HTML's decisions list, real-data-only wording, six-scope inventory, project metrics, and launch scope are historical. The competency brief and current owner instructions take precedence. The color scheme can follow the system; any explicit theme control remains a design question.

## Suggested sequence

1. Review what to retain, revise, and drop with the owner.
2. Resolve project context, competency navigation, and independent example organization.
3. Sketch desktop and phone hierarchy, including how soon work becomes visible.
4. Develop representative placeholder layouts for different media/report/control needs.
5. Test page rhythm and navigation with a realistic selection, then refine typography, spacing, and controls.
6. Save a separate revised prototype and decision record. Keep competency selection and project assignments editable until design review.
