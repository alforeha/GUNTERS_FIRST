# Design session handoff — GUNTERS portfolio design

Status: ready for a new design session, 2026-11-17. The reference HTML has been recovered and reviewed. The next step is to revise the portfolio design using placeholder visualizations, before finalizing the competency list or preparing real data.

Active-session update, 2026-11-17: a dark-mode local prototype is now at [docs/design/gunters-portfolio-study.html](docs/design/gunters-portfolio-study.html), with current decisions and open questions in [DESIGN_SESSION_NOTES.md](docs/design/DESIGN_SESSION_NOTES.md). Start there when continuing this session. The owner's latest outline uses two design and three construction projects, adds base mapping and progressive earthwork import, and selectively combines related competencies. That newer working direction supersedes the earlier independent-section rule below; the ski-base combinations remain exploratory. Production code and real-data preparation remain outside this session.

## Copy this to the design session

I want a collaborative design session for the GUNTERS portfolio. The earlier design is saved at `_REFS/gunters-main-page.html`. Review it with me as a reference for what to retain and rethink. I expect the layout may need a revamp; do not treat that HTML as a design we must reproduce exactly. Use placeholder data visualizations so we can get the structure, navigation, and example presentation in place before finalizing the competency list or preparing real data.

This is a design session. Work on a separate visual prototype and design notes; leave production application code, the existing viewer, and the data-processing tools alone. Discuss meaningful structural changes with me and make the chosen direction concrete in the prototype. Do not make real-data preparation a prerequisite.

### Read these references

- [_REFS/gunters-main-page.html](_REFS/gunters-main-page.html): recovered Rev G study. Open/render it, not just its source. The study wrapper and notes are distinct from the embedded public-site prototype.
- [DESIGN_REFERENCE_REVIEW.md](DESIGN_REFERENCE_REVIEW.md): desktop/phone review, useful ideas, structural issues, and observed prototype behavior.
- [COMPETENCY_VISUALIZATION_BRIEF.md](COMPETENCY_VISUALIZATION_BRIEF.md): current purpose, competency inventory, independent-example rule, visual directions, and tentative ideas.
- [MAIN_PAGE_IMPLEMENTATION_PLAN.md](MAIN_PAGE_IMPLEMENTATION_PLAN.md): existing page structure and visual baseline. Its original six Ski Base scopes and older build order need reconciliation with the current brief.
- [PORTFOLIO_STAGES_HANDOFF.md](PORTFOLIO_STAGES_HANDOFF.md): existing presentation capabilities, for background only. The prototype can use placeholders without building live stages.

`REBUILD_PLAN.md` and the TIN Viewer work orders are historical context, not the design-session roadmap.

Current owner instructions and the competency brief take precedence over the recovered HTML's old decisions list and older implementation assumptions. Do not treat its six ski-base scopes, old launch scope, or fixed two-category structure as final requirements.

### Current design reference

The reference is available at `D:\GUNTERS_FIRST\_REFS\gunters-main-page.html`. Preserve this original. `_REFS` is Git-ignored, so include the HTML explicitly if taking the session to another workspace/computer; its fonts load remotely, but the stand-in terrain visuals are generated within the HTML. The old temporary scratchpad path is no longer needed.

The reference has drafting-inspired styling, restrained accents, title-block grids, mono labels, an approximately two-thirds visual/content and one-third facts/specs proportion on desktop, compact navigation, and responsive stacking. These are reference ideas to assess, not locked constraints. The root-mounted TIN Viewer and private stage-review page are not the portfolio layout reference.

### Purpose already agreed

- Display the owner's work in a way a general visitor can understand. Hiring managers are a hoped-for audience, not the sole basis for the design.
- The overall pitch is involvement from scope through delivery. Keep the project-surveyor role and wider responsibilities in a short summary.
- Projects provide brief scope/context for the work examples. Avoid turning every entry into a lengthy project-management case study.
- Each competency has an independent example/display, even if multiple examples reuse the same source dataset or project.
- The project pool is larger than the eventual presentation needs. Do not force all twelve projects onto the page.
- The competency list and project assignments can evolve during design. Do not require final copy or a fixed item count.

### What to refine

Work through these in context of the current design, one focused decision at a time:

1. Overall page hierarchy: introduction, brief personal summary, navigation, project context, work examples, resume/contact, and footer.
2. How the evolving competency groups relate to the existing Design/Construction/Technical entry categories and navigation. These are distinct concepts; do not add a second competing filter system by default.
3. Project header and scope summary: enough context to understand the examples without dominating them.
4. Independent example layout: title, concise explanation, visual area, legend/controls, and any supporting report or detail.
5. Typography, spacing, widths, borders, accent colors, and consistency across the page.
6. Desktop and phone behavior, including long navigation lists and examples with reports or controls.
7. Full-page rhythm and length with a realistic spread of examples. Test both a small initial selection and additional draft examples.

Use the reference to understand the earlier direction, then explore the changes needed for the current content. Structural alternatives are welcome where they resolve a real question; the owner has not selected a replacement layout. Do not reopen the audience, role, or purpose questions already answered above.

Start by reviewing what the owner wants to keep versus change, then resolve how competency navigation, project context, and independent examples fit together. Do not begin by demanding a final project list or preparing datasets.

### Placeholder visualizations

Use lightweight, representative mock visuals rather than requiring the real survey files. They should give each block realistic composition, density, labels, and control space. A model area, a map with a report, and a drawing detail should not all be represented by identical empty rectangles.

Keep independent examples, with these representative types drawn from the competency brief:

| Placeholder type | Examples to test |
| --- | --- |
| Plan/map | Control network; plat with linework; boundary linework and symbols; calculated layout points. |
| Map plus report | Localization points with deviation report; candidate aerial-processing targets and residuals. |
| Aerial with controls | Mission path and possible payload switch; illustrative GSD view. |
| Point-cloud view | Classification with no extracted lines; a separate extraction example with lines and symbols. |
| Surface comparison | Points-only versus breakline-enforced models, both with triangle edges; FG/OX excavation; optional FG/EG grading. |
| Surface with overlay | Contour interpretation with contours on the surface. |
| Model plus slider/readout | Pond with adjustable top level and volume number; values may be explicitly illustrative. |
| Building plan/detail | Footprint, grid, dimension variances, calculated grid points; optional measured form-board view. |
| Proposed/as-built overlay | Proposed in grey, as-built in red. |

The mockup can simulate selected controls where useful for reviewing the layout. It does not need survey parsing, live analysis, or a finished 3D renderer. Keep prototype calculations and reports clearly illustrative. The possible surface-development section stays a flexible placeholder; its subtopics are deliberately deferred.

### Session outcome

Produce a revised desktop layout and phone layout informed by the reference and the discussion, with representative placeholder examples, navigation behavior, and consistent visual/control placement. Include enough content to assess reading and scrolling. Evaluate map/report combinations, model controls, and small labels on phones; avoid assuming every example is a reveal slider.

Save the revised local HTML prototype and required assets together in `docs/design/` (for example, `docs/design/gunters-portfolio-study.html`), so the result can travel with the repository. Keep the original `_REFS` HTML unchanged. A different prototype format is fine if explicitly chosen in the session, but provide a concrete, reviewable artifact and its exact location.

Record what we decided, what remains flexible, and the resulting requirements for later visualization assets. Update the implementation plan after the design direction is reviewed. Finalize content selection and prepare real data afterward. Stack cleanup remains a later discussion informed by the design. Publication, deployment, and a production-app rewrite are outside this handoff.
