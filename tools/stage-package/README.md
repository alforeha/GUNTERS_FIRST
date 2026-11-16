# Stage package tooling (private preparation)

Builds the sanitized, web-sized package read by `src/portfolio/stage/GuidedModelStage.tsx`.
Inputs are private survey sources; all paths and coordinates are passed as arguments or live in
config files under the git-ignored `_PRIVATE/` folder. Nothing here is part of the site build.

Browser-backed steps use the Vite dev server (`npm run dev`) and headless Edge over CDP
(`cdp.mjs`; set `CDP_BROWSER` for another Chromium). In Git Bash, prefix commands that pass
`/served/paths` with `MSYS_NO_PATHCONV=1`.

| Step | Script | Output |
| --- | --- | --- |
| Inspect LAS | `las-scan.mjs <las> <dir>` | class counts, overview rasters (private) |
| CAD control | `dxf-layer-points.mjs <dxf> <out.json> <layer>` | sampled layer geometry (private) |
| Register a sheet | `register-sheet.mjs --pdf … --layer … --dxf-points … --dpi 150 --out reg.json` | similarity transform + residual (private) |
| Points | `build-points.mjs --las … --bbox … --origin x,y --datum auto --voxel 1 --out <pkg>/points.bin --stats …` | shuffled, quantized chunks `points-N.bin` |
| Points, pinned view | `build-points.mjs --las … --view saved.gunters-view.json --origin auto --datum auto --voxel 0.15 --per-ft 0.0018 --out <pkg>/points.bin --stats …` | frustum-cut, range-graded chunks; coarse-first order; local camera in stats (stage config `"camera": "from-view"`) |
| Intensity | add `--intensity 1` to `build-points.mjs` | 11-byte points with a percentile-stretched intensity byte |
| Surface, pinned view | `npx vite-node tools/stage-package/build-surface.ts -- --xml … --view saved.gunters-view.json --origin auto --out <pkg>/surface.bin --stats surface.json` | the surface the view shows, every face in view kept (no simplification), derived boundary, saved face/boundary colors and sun; lossless meshopt encoding (`--encode raw` to skip); `surface.json` is also the frame file for `drape-lines.ts` |
| Linework | `npx vite-node tools/stage-package/drape-lines.ts -- --xml … --dxf … --view saved.gunters-view.json --points-stats <pkg>-points.json\|surface.json --out <pkg>/lines.bin --stats lines.json` | viewer-identical drape (parsers, densify, raycast, offset), all saved layers/colors, cut to the view; native-Z misses stored at full precision; pass `lines.json` as the 4th `write-manifest.mjs` argument |
| Imagery | `ortho-mosaic.mjs --bbox … --res … --out mosaic.png tiles…` | north-up mosaic in the stage frame |
| Overlays | `build-overlays.mjs <config.json>` | `overlay-*.webp`, metadata stripped |
| Manifest | `write-manifest.mjs <stage.json> <points-stats.json\|-> <pkg> [lines.json] [--surface surface.json]` | `manifest.json` (local frame only); `-` for a surface-only stage |
| Stills | `build-stills.mjs <pkg> /<pkg>/manifest.json` | fallback stills from the live renderer |
| Checks | `align-check.mjs`, `stage-qa.mjs`, `review-shots.mjs`, `check-package.mjs <pkg> --forbid …` | alignment, timing, screenshots, publication boundary |

Build records go to `<pkg>.build/`, never into the package. Run `check-package.mjs` before any
package is copied anywhere public; it fails on unreferenced files, raw source formats, image
metadata chunks, survey-scale numbers, and the private forbidden-term list.

Review a package locally: `http://localhost:5173/tools/stage-package/stage-review.html`
(`?overlay=`, `?color=rgb|class`, `?budget=compact|full`, `?mode=stills`).
