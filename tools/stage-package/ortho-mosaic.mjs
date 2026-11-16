// Mosaic georeferenced RGB(A) GeoTIFF tiles (with .tfw world files) into one north-up raster
// covering a world bbox at a chosen ground resolution, box-filtered. Writes a metadata-free PNG.
// Usage: node ortho-mosaic.mjs --bbox minX,minY,maxX,maxY --res ftPerPx --out file.png tile1.tif [tile2.tif ...]
// Inputs are PRIVATE; the output carries no georeferencing.
import fs from 'node:fs';
import { fromFile } from 'geotiff';
import { encodePng } from './png.mjs';

function args() {
  const out = { tiles: [] };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--bbox') out.bbox = a[++i].split(',').map(Number);
    else if (a[i] === '--res') out.res = Number(a[++i]);
    else if (a[i] === '--out') out.out = a[++i];
    else out.tiles.push(a[i]);
  }
  if (!out.bbox || !out.res || !out.out || !out.tiles.length) throw new Error('usage: --bbox minX,minY,maxX,maxY --res ft --out file.png tiles...');
  return out;
}

function readWorldFile(tif) {
  const tfw = tif.replace(/\.tiff?$/i, '.tfw');
  const [a, d, b, e, c, f] = fs.readFileSync(tfw, 'utf8').trim().split(/\s+/).map(Number);
  if (Math.abs(d) > 1e-9 || Math.abs(b) > 1e-9) throw new Error('rotated world files are not supported');
  // c,f are the CENTER of the upper-left pixel.
  return { pxW: a, pxH: e, ulX: c - a / 2, ulY: f - e / 2 };
}

const opt = args();
const [minX, minY, maxX, maxY] = opt.bbox;
const W = Math.round((maxX - minX) / opt.res);
const H = Math.round((maxY - minY) / opt.res);
const sum = new Float64Array(W * H * 3);
const cnt = new Float64Array(W * H);
const t0 = Date.now();

for (const tilePath of opt.tiles) {
  const wf = readWorldFile(tilePath);
  const tiff = await fromFile(tilePath);
  const img = await tiff.getImage(0);
  const tw = img.getWidth();
  const th = img.getHeight();
  const spp = img.getSamplesPerPixel();
  // Column range of the tile that intersects the bbox.
  const c0 = Math.max(0, Math.floor((minX - wf.ulX) / wf.pxW));
  const c1 = Math.min(tw, Math.ceil((maxX - wf.ulX) / wf.pxW));
  const r0 = Math.max(0, Math.floor((wf.ulY - maxY) / -wf.pxH));
  const r1 = Math.min(th, Math.ceil((wf.ulY - minY) / -wf.pxH));
  if (c0 >= c1 || r0 >= r1) continue;
  const BAND = 256;
  for (let ry = r0; ry < r1; ry += BAND) {
    const ry1 = Math.min(r1, ry + BAND);
    const data = await img.readRasters({ window: [c0, ry, c1, ry1], interleave: true });
    const bw = c1 - c0;
    for (let r = ry; r < ry1; r++) {
      const wy = wf.ulY + (r + 0.5) * wf.pxH;
      const oy = Math.floor((maxY - wy) / opt.res);
      if (oy < 0 || oy >= H) continue;
      const rowBase = (r - ry) * bw * spp;
      for (let c = c0; c < c1; c++) {
        const i = rowBase + (c - c0) * spp;
        if (spp === 4 && data[i + 3] === 0) continue;
        const wx = wf.ulX + (c + 0.5) * wf.pxW;
        const ox = Math.floor((wx - minX) / opt.res);
        if (ox < 0 || ox >= W) continue;
        const o = oy * W + ox;
        sum[o * 3] += data[i];
        sum[o * 3 + 1] += data[i + 1];
        sum[o * 3 + 2] += data[i + 2];
        cnt[o]++;
      }
    }
    process.stdout.write(`\r${tilePath.split(/[\\/]/).pop().slice(0, 8)} ${(((ry1 - r0) / (r1 - r0)) * 100).toFixed(0)}%   `);
  }
}

const px = new Uint8Array(W * H * 4);
for (let o = 0; o < W * H; o++) {
  if (!cnt[o]) continue;
  px[o * 4] = Math.round(sum[o * 3] / cnt[o]);
  px[o * 4 + 1] = Math.round(sum[o * 3 + 1] / cnt[o]);
  px[o * 4 + 2] = Math.round(sum[o * 3 + 2] / cnt[o]);
  px[o * 4 + 3] = 255;
}
fs.writeFileSync(opt.out, encodePng(W, H, px));
console.log(`\n${W}x${H} in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${opt.out}`);
