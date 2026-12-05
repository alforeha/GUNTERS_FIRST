# GUNTERS competency and visualization brief

Status: working planning brief, 2026-11-17. The competency list and visual choices can evolve as examples and real data are assembled. This records the discussion; it does not authorize implementation or publication.

Design-session working update, 2026-11-17: the owner's latest run-through is recorded in [the design session notes](docs/design/DESIGN_SESSION_NOTES.md) and tested in [study 03](docs/design/gunters-portfolio-study.html). It uses two design projects (town sanitary system; ski base and parking areas) and three construction projects (multifamily development; fire station; condominium). It adds base mapping and progressive earthwork-import mapping, includes Layout in two project contexts, combines record research with boundary analysis, incorporates GSD into mission planning, and explores combining classification/extraction and breakline enforcement/contour interpretation. These selective combinations supersede the earlier blanket independent-section rule; the two ski-base combinations remain tentative. All visuals remain illustrative.

## Purpose and presentation

The primary purpose is to display the owner's work clearly enough for a general visitor to understand. Hiring managers are a hoped-for audience. The overall pitch is involvement from scope through delivery.

The initial plan gave each competency an independent example and display. The latest owner design-session direction selectively combines related competencies as described above. Keep the subject and evidence of each task understandable within those shared sections; sharing a source dataset alone does not require combining other entries.

Projects provide a short scope summary and context for the work examples. They are not the main storytelling focus. The full project inventory is a source pool, not a commitment to display every project.

Role information belongs in a short summary: project surveyor, with work varying across the project lifecycle and including project management and client acquisition. Final QA means the owner performed the last check, packaged the product, and delivered it to the client or handed it off. Individual examples should focus on competencies rather than management narratives.

## Working competency inventory

"Owner direction" records a display described by the owner. "Open" means the competency is listed but its display still needs discussion. These are planning states, not asset-readiness states.

| Group | Competency/example | Display direction | Planning state |
| --- | --- | --- | --- |
| Survey control | Network establishment | On a design project; control-network display. Detailed map content remains to be chosen. | Owner direction |
| Survey control | Localization | On a construction project; set/found points with a deviation report. | Owner direction |
| Boundary | Record research | Plat and corresponding linework. Side-by-side versus overlay remains open. | Owner direction |
| Boundary | Boundary analysis | Linework and symbols. Detailed annotations and legend remain open. | Owner direction |
| Design mapping | Base mapping | Added in the latest run-through under the town sanitary system; schematic network, street context, and feature linework in the study. Final composition open. | Owner direction; placeholder composition provisional |
| UAV survey | Mission planning | Aerial view with flight path; possible payload switching to illustrate different planning considerations. | Owner direction; payload interaction tentative |
| UAV survey | GSD | Illustrative example rather than necessarily a real project. Working concept: aerial overview and magnified detail showing ground scale/pixels as the setup changes. | Accepted working concept; detailed behavior open |
| UAV survey | Aerial processing | Candidate additional example: rectify imagery to surveyed targets and show residuals. | Candidate addition |
| Point cloud | Classification | Cloud only, with no extracted linework. Working concept includes class colors/visibility. | Owner direction |
| Point cloud | Extraction | Point cloud with extracted linework and symbols. | Owner direction |
| Surface | Breakline enforcement | Compare a surface built from point data alone with a version incorporating breaklines. Show the 3D surface and triangle edges in both versions so changes in model shape and triangulation are visible. Comparison layout/interaction remains open. | Owner direction |
| Surface | Contour interpretation | Surface with contours showing directly on the surface; focus on interpreting landform. Originally called "contour reading." | Owner direction |
| Surface | Surface development | Possible additional section with multiple independent displays illustrating different aspects of surface development. Specific aspects, examples, and relationship to the existing surface entries are deliberately deferred. | Candidate section; detail deferred |
| Construction | Excavation | Compare FG and OX surfaces: a flat surface versus the excavation/hole. Possible calculated points on FG and measured points in the OX excavation with pass indicators. Banyan or Firehouse; project selection remains open. | Owner direction; point display tentative |
| Construction | Earthwork import | Added under multifamily development: progressive heat map. Study uses illustrative cumulative depth and discrete stages; actual metric, stages, and legend remain open. | Owner direction; detailed behavior open |
| Construction | Grading | Two candidate displays: a ditch/ditchway with calculated points, or an FG-versus-EG surface comparison that can also support a cut/fill map. Project and display choice remain open. | Owner direction; alternatives open |
| Construction | Ponds | Volume-analysis display: pond model with a slider that changes the horizontal "top" level and updates a volume readout. The owner is open to an illustrative interaction rather than a live volume calculation. | Owner direction; calculation method open |
| Construction | Layout | Display calculated points for utilities, roadways, or miscellaneous features/improvements. Replaces the former Utilities heading and includes the former Improvements item; the particular feature type and project remain open. | Owner direction |
| Construction | Buildings & structures | Site plan with grid lines over the building footprint, dimension variances, and calculated grid points. Optional form-board view showing measured points. | Owner direction; form-board view tentative |
| Construction | As-built | Proposed plan and as-built data shown together: proposed in grey, as-built in red. | Owner direction |

Ground control was originally a separate UAV competency. The discussion shifted toward a GSD illustration and a candidate aerial-processing example with targets/residuals. Whether target placement/ground control also gets its own independent example remains open; do not silently remove it or treat it as a finalized extra section.

Construction time progression and layout maps are tentative directions, to be chosen separately for each competency. They do not require a time slider for every example. No live-versus-static choice is final for the new examples.

For the breakline comparison, a shared viewpoint, extent, and visual styling are proposed so the differences between models are easy to read. A toggle, reveal, or side-by-side arrangement can be selected during design. This is a comparison of two surface models, including their triangle edges, rather than simply switching a breakline overlay on and off. Do not expand the candidate surface-development section into detailed subtopics yet.

For excavation, Banyan is currently the construction project the owner has the best grasp on, but Firehouse is also a candidate for this example. Preserve the owner's FG/OX labels until the source surfaces are selected. The proposed point displays distinguish calculated points on FG from measured points in the excavation, with pass status shown for the measured checks. The comparison interaction, point labels, and basis for pass status remain to be specified; no numerical acceptance criterion has been chosen.

For grading, retain both alternatives until representative data is selected: ditch geometry with calculated points, or an FG/EG surface comparison with a possible cut/fill map using the same surfaces. These are alternative directions for the independent grading example; there is no decision to build both or to create a separate cut/fill competency section.

For ponds, the focus is volume analysis. Moving the slider changes the top level defining the displayed volume in the pond model and updates the number alongside it. No live calculation engine is required by this planning decision. An illustrative prototype is acceptable to the owner; label illustrative values accordingly. Precomputed, verified level/volume pairs are a proposed option for meaningful readouts without live calculation. The project, units, level range, and final numerical method remain open; do not assume the slider represents time or a water simulation.

The construction Utilities entry has been renamed Layout. Improvements (roadways and miscellaneous features) is now included under Layout rather than retained as a separate competency entry. The Layout example will show calculated points for a selected utility, roadway, or other feature; the particular subject remains open. Utilities remain in the project source pool. Buildings & structures remains a separate example.

Buildings & structures remains a separate example from general Layout. The proposed display starts with the site plan and building footprint, adds grid lines and dimension variances, and shows calculated points for the grid. A form-board view with measured points is an optional addition. What dimensions are compared, their reference values, and the display interaction remain open. Do not assume dimension variances indicate an error or assign pass/fail status without the selected example's context.

The As-built example overlays as-built data in red on the proposed plan in grey. These colors distinguish the two sources; red does not by itself indicate an error or failed check. The project, particular features, and any optional annotations or controls remain open.

## Project source pool

Scope notes and approximate counts below are supplied by the owner and remain to be checked against the actual examples. These are working names, not approved public titles.

| Context | Project | Owner's scope notes |
| --- | --- | --- |
| Construction | Banyan | Six multifamily buildings; new construction; substantial dirt import; many walls. |
| Construction | Firehouse | Demolition of existing conditions and a new building. |
| Construction | Pine Ridge | Four multifamily buildings and a detention pond. |
| Construction | Chase Bank | Demolition of existing conditions and a new building. |
| Construction | Comanche | Twenty-lot development. |
| Design | Rocky Ford | Twenty-one-mile route; approximately 400 manholes and 600 valves, plus other features. |
| Design | Naturita | Ten-mile route; approximately 50 manholes and 50 valves, plus other features. |
| Design | Longs Peak | Three-mile route. |
| Design | Holly | Scope needs review. |
| Design | Abasin | Approximately 100-acre UAV survey; forested; existing amenities. |
| Design | Fairplay | Approximately 50-acre UAV survey. |
| Design | Peak 7 San | One-mile route and construction support. |

All construction projects include utilities and other site work. Project-to-competency assignments remain open except for the design/construction contexts specified for network establishment and localization. Excavation is provisionally associated with either Banyan or Firehouse, with no final selection.

## Bridge to design and real-data preparation

For each independent example, fill in:

- Selected project/dataset, or an explicit illustrative-data choice.
- What the visitor should notice, in one sentence.
- Source files and any missing inputs.
- Display composition and any useful controls.
- Prepared asset requirements and current readiness.
- Short public caption.

The next step is a design session using the recovered `_REFS/gunters-main-page.html` as a reference, following [DESIGN_SESSION_HANDOFF.md](DESIGN_SESSION_HANDOFF.md) and [DESIGN_REFERENCE_REVIEW.md](DESIGN_REFERENCE_REVIEW.md). The owner is open to revamping the layout. Use placeholder visualizations to get the page structure, visual hierarchy, spacing, responsive behavior, and representative example layouts in place before finalizing this list and preparing real data. The inventory and project assignments may evolve during design. Reconcile the older page plan against the resulting design before implementation; its original six Ski Base scopes do not define the complete competency list.

The current technical pieces are the private authoring viewer, stage-preparation tools, and read-only presentation stages. Stack cleanup is still a discussion item. No framework replacement, repository split, or code cleanup has been decided.

The existing source-data review and publication requirements still apply when examples are prepared for public use.
