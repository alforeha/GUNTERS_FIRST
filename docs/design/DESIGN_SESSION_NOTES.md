# GUNTERS portfolio design session

Working study, 2026-11-17. This is a collaborative design draft, not an approved implementation specification.

## Owner direction

- The old reference has a good overall look. Retain its drafting character while revisiting hierarchy, navigation, and example layouts.
- Organize the page around projects, with varied work-section layouts. The latest owner outline combines selected related competencies in shared sections.
- Header: availability for hire, résumé, and a Support dropdown providing access to work sections.
- Introductory summary beside a personal summary card, followed by work pills and a disclaimer.
- Each project starts with a summary and summary card.
- Each project can have an overall visual before its independent work sections.
- Keep both the Support menu and work pills. They provide access to the same work sections.
- Confirmed placement: the project overview spans the page below the project summary and card, before the independent work sections.
- Prefer dark mode. The study now uses a dark palette by default, including its maps, models, reports, and native controls.
- The latest owner run-through replaces the earlier three-design/three-construction proposal with two design and three construction projects. Do not invent a sixth project to preserve the earlier count.

## Current concrete study

Open [gunters-portfolio-study.html](gunters-portfolio-study.html) directly in a browser. It is self-contained and uses illustrative vector graphics and a generated mock point cloud; no real survey data or production modules are imported.

Study 03 follows the owner's five-project outline with 15 work sections:

| Context | Owner's working project title | Work sections |
| --- | --- | --- |
| Design 01 | Town sanitary system | Network establishment; record research & boundary analysis; base mapping |
| Design 02 | Ski base & parking areas | UAV mission planning including GSD; classification & extraction; breakline enforcement & contour interpretation |
| Construction 01 | Multifamily development | Localization; earthwork import with progressive heat map; layout |
| Construction 02 | Fire station | Earthwork excavation; buildings & structures; as-built |
| Construction 03 | Condominium | Layout; grading; ponds |

Each project has its own summary, card, and full-width overview before its work sections. These are owner-supplied working titles and assignments, while visuals remain invented. No mapping to named private datasets or verified public titles is implied. The two Layout examples have distinct anchors and different placeholder geometry.

The ski-base combinations are explicitly exploratory: the owner said they are thinking of combining classification with extraction and breakline enforcement with contour interpretation. The prototype tests those combinations without treating the choice as final. Record research and boundary analysis share a section; GSD is incorporated into mission planning. This latest direction takes precedence over the earlier rule requiring every competency to have an independent section.

Desktop hierarchy: sticky header; introduction and personal card; work pills; disclaimer; project summary and card; overall visual; independent work; next project; footer.

Phone hierarchy: summary then compact card; wrapping work pills; stacked project header; overall visual; example title and explanation before the visual; report or supporting controls below it. Surface comparisons stack with explicit labels. Support navigation has a constrained, scrollable menu for longer lists.

## Proposals and open questions

- Support currently groups links by project, with an overview link and the independent work links beneath it. This grouping is proposed; no category filter is added. Menu and pills are generated from one set of destinations.
- Project overviews currently use a broad site plan. The appropriate overview medium for each project remains open: aerial, plan, model, or another useful view. The overview should orient the visitor while individual examples show task-specific detail.
- Disclaimer wording and purpose remain unanswered. The current line explicitly labels the design study's invented visuals and values; it is not approved public copy.
- Introductory copy, summary-card fields, project titles, availability wording, footer, and résumé treatment remain draft.
- The study includes a résumé placeholder dialog; contact presentation and real résumé content remain for discussion.
- Current placeholder units and numeric values are arbitrary and illustrative. No acceptance criterion, live analysis, real project claim, or dataset choice is implied.
- Desktop/phone spacing, overview height, the amount of project context before the first example, and navigation with a larger inventory need owner review.

## Placeholder coverage

Study 03 represents all the work sections in the latest owner outline. It adds base mapping and progressive earthwork-import mapping to the older inventory, explores the specified combinations, and repeats Layout in two project contexts. The count is 15 work sections rather than the older 16 separate competency displays.

| Group | Present in study | Still to represent from current directed/working entries |
| --- | --- | --- |
| Survey control | Network establishment; localization | None from the latest outline |
| Boundary | Record research & boundary analysis, combined | None |
| Base mapping | Sanitary network, street context, feature linework | None |
| UAV survey | Mission planning with GSD detail | None |
| Point cloud | Classification & extraction in one controlled view | None |
| Surface | Breakline comparison with optional contours | None |
| Construction | Import progression; excavation; grading; ponds; two Layout examples; buildings & structures; as-built | None |

Five project overviews provide additional visuals. Aerial processing and surface development remain candidate additions outside this run-through; surface-development subtopics stay deferred. A separate ground-control example is still open rather than silently dropped or added.

The study lets us review full page rhythm and long navigation before preparing real data. This working outline does not approve publication. The work pills and Support menu use the same 15 work destinations; only Support additionally includes project-overview links. Layout pills include their project context to distinguish the two examples.

The grading placeholder tests the ditchway alternative only; FG/EG and potential cut/fill mapping remain open for that same example. Mission payload switching, a form-board display, excavation check points and acceptance criteria, and record overlay versus side-by-side presentation remain flexible. The combined record/boundary example currently uses a side-by-side composition. GSD controls change an explicitly illustrative sampling view rather than asserting camera/altitude performance. The import heat map currently shows illustrative cumulative depth at four discrete stages; the actual heat-map metric and chronology have not been selected.

## Requirements to carry into later asset design

- Create distinct project-overview visuals and task-specific visuals, with suitable phone compositions rather than merely shrinking labels.
- Keep maps, legends, and related report identifiers consistent; reports must reflow legibly below their maps on phones.
- In the combined cloud section, the initial classification state has no extracted lines visible; an explicit control adds extracted geometry while retaining the same cloud.
- Surface comparison needs two actual models showing triangle edges at matching viewpoints and extents. The study uses different shapes and triangle connectivity to represent this distinction.
- Building details need readable grid labels, dimension context, and calculated points without implying a pass/fail conclusion.
- Pond analysis needs a clearly defined top level, volume units, useful range, and an explicitly illustrative or later verified numerical relationship. It is not a time slider.
- Import progression needs a defined quantity, spatial extent, legend, and meaningful observed stages. The invented depth values and four-stage sequence are placeholders.
- Other competency examples and surface-development subtopics remain flexible as stated in the competency brief.

The original `_REFS/gunters-main-page.html`, production application, viewer, and data preparation tools remain outside this study. Update the main implementation plan after the design direction has been reviewed.

## Initial browser review

Rendered in headless Edge at 1440 × 1000 and emulated phones at 390 × 844 and 320 × 800. No page-wide horizontal overflow or broken anchor destinations was detected. Checked that the Support menu closes after selecting a destination and leaves the target below the sticky header, class visibility controls update the cloud, the pond level updates the model and volume readout, and the résumé placeholder opens with focus inside and closes with Escape. No JavaScript errors were recorded.

Inspected desktop and phone captures, including the report beneath its map and the open menu at 320 pixels. The introductory content, work pills, and project context still occupy substantial phone height before the overview; this is a tradeoff to review, rather than a settled spacing decision.

Private review captures and metrics are under `_PRIVATE/work/design-review/study-*`; the portable prototype itself needs only its HTML file.

Study 02 was rechecked at the same desktop and phone sizes: six project blocks split three design/three construction, six overviews, 16 unique example destinations and matching work pills, no empty visual areas, duplicate IDs, page-wide overflow, or recorded JavaScript errors. Extraction visibility and the GSD sampling selector were checked in addition to the existing controls. New phone captures cover the mission, GSD, record pair, extraction, contours, excavation, layout, as-built, and grading examples. The expanded pill list is deliberately present so its phone height and the longer Support menu can be reviewed.

Study 03 was checked at 1440 × 1000, 390 × 844, and 320 × 800: five project blocks, five overview visuals, 15 unique work anchors and matching pills, and no empty visuals, duplicate IDs, broken anchor destinations, page-wide overflow, or recorded JavaScript errors. Verified that extraction starts hidden and can be shown in the shared cloud, contours appear on both comparison models while both retain triangle edges, the import slider changes the map and stage label, GSD changes the sampling view, and the existing class, pond, navigation, and résumé controls still work. Inspected desktop and narrow-phone captures of the new map and combined sections.
