// Render overlay candidates into a stage frame and encode them for the web, via the dev server.
// Usage: node build-overlays.mjs <private-config.json>
// Config (PRIVATE; holds source paths and coordinates):
// {
//   "origin": "http://localhost:5173",
//   "bbox": [minX, minY, maxX, maxY], "res": 0.5,
//   "outDir": "_PRIVATE/stage-packages/<stage>",
//   "candidates": [
//     { "id": "linework", "kind": "pdf", "pdf": "/served/sheet.pdf", "registration": "reg.json",
//       "dpi": 200, "hideLayers": [...] | "onlyLayers": [...], "transparent": true, "alphaGain": 3,
//       "mime": "image/webp", "quality": 0.9 },
//     { "id": "ortho", "kind": "image", "src": "/served/mosaic.png", "mime": "image/webp", "quality": 0.82 }
//   ]
// }
// Re-encoding through a canvas drops every metadata chunk (EXIF/XMP/GeoTIFF tags/PDF info).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch } from './cdp.mjs';
import { stripWebpMetadata } from './webp-strip.mjs';

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
fs.mkdirSync(cfg.outDir, { recursive: true });
const page = await launch({ userDataDir: path.join(os.tmpdir(), 'stage-package-cdp-profile'), port: 9334 });
await page.goto(`${cfg.origin ?? 'http://localhost:5173'}/tools/stage-package/browser-tools.html`, { waitFor: 'window.toolsReady' });
const ext = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' };
const results = [];
for (const c of cfg.candidates) {
  let r;
  if (c.kind === 'pdf') {
    const reg = JSON.parse(fs.readFileSync(c.registration, 'utf8'));
    const opts = {
      dpi: c.dpi, regDpi: reg.dpi, transform: reg.transform, bbox: cfg.bbox, res: cfg.res,
      hideLayers: c.hideLayers, onlyLayers: c.onlyLayers, transparent: c.transparent ?? false,
      mime: c.mime, quality: c.quality, alphaGain: c.alphaGain,
    };
    r = await page.eval(`renderRegistered(${JSON.stringify(c.pdf)}, 1, ${JSON.stringify(opts)})`);
  } else {
    r = await page.eval(`reencode(${JSON.stringify(c.src)}, ${JSON.stringify({ mime: c.mime, quality: c.quality, width: c.width })})`);
  }
  const file = `overlay-${c.id}.${ext[c.mime]}`;
  const raw = Buffer.from(r.dataUrl.split(',')[1], 'base64');
  const bytes = c.mime === 'image/webp' ? stripWebpMetadata(raw) : raw;
  fs.writeFileSync(path.join(cfg.outDir, file), bytes);
  results.push({ id: c.id, src: file, width: r.width, height: r.height, bytes: bytes.length });
  console.log(c.id, r.width, r.height, `${(bytes.length / 1024).toFixed(0)} KB`);
}
await page.close();
// Build records live beside the package, never inside it.
fs.mkdirSync(`${cfg.outDir}.build`, { recursive: true });
fs.writeFileSync(path.join(`${cfg.outDir}.build`, 'overlays.json'), JSON.stringify(results, null, 2));
