// Streaming LAS reader for Node (private preparation tooling). Supports LAS 1.2–1.4,
// point formats 0–3 and 6–8. Reads sequentially in large chunks.
import fs from 'node:fs';

export function readLasHeader(file) {
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(375);
  fs.readSync(fd, b, 0, 375, 0);
  fs.closeSync(fd);
  if (b.toString('latin1', 0, 4) !== 'LASF') throw new Error('not a LAS file');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const minor = v.getUint8(25);
  const legacy = v.getUint32(107, true);
  return {
    version: `${v.getUint8(24)}.${minor}`,
    offsetToPointData: v.getUint32(96, true),
    format: v.getUint8(104) & 0x3f,
    recordLength: v.getUint16(105, true),
    pointCount: minor >= 4 ? Number(v.getBigUint64(247, true)) || legacy : legacy,
    scale: [v.getFloat64(131, true), v.getFloat64(139, true), v.getFloat64(147, true)],
    offset: [v.getFloat64(155, true), v.getFloat64(163, true), v.getFloat64(171, true)],
    maxX: v.getFloat64(179, true), minX: v.getFloat64(187, true),
    maxY: v.getFloat64(195, true), minY: v.getFloat64(203, true),
    maxZ: v.getFloat64(211, true), minZ: v.getFloat64(219, true),
  };
}

function layout(format) {
  const extended = format >= 6;
  let rgb = null;
  if (format === 2) rgb = 20;
  else if (format === 3) rgb = 28;
  else if (format === 7 || format === 8) rgb = 30;
  return { cls: extended ? 16 : 15, rgb, extended };
}

/**
 * Calls fn(x, y, z, classification, r8, g8, b8, intensity, returnNumber, numberOfReturns)
 * for every `stride`-th point. Optional bbox [minX, minY, maxX, maxY] filters early.
 */
export async function forEachPoint(file, h, fn, { stride = 1, bbox = null, onProgress = null, chunkPoints = 2_000_000 } = {}) {
  const L = layout(h.format);
  const rec = h.recordLength;
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(chunkPoints * rec);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const [sx, sy, sz] = h.scale;
  const [ox, oy, oz] = h.offset;
  // RGB may hold 8-bit values in 16-bit fields; detect from the first chunk.
  let rgbShift = null;
  let done = 0;
  let lastPct = -1;
  while (done < h.pointCount) {
    const n = Math.min(chunkPoints, h.pointCount - done);
    const bytes = fs.readSync(fd, buf, 0, n * rec, h.offsetToPointData + done * rec);
    const got = Math.floor(bytes / rec);
    if (got === 0) break;
    if (rgbShift === null && L.rgb !== null) {
      let max = 0;
      for (let i = 0; i < Math.min(got, 20000); i++) max = Math.max(max, view.getUint16(i * rec + L.rgb, true));
      rgbShift = max > 255 ? 8 : 0;
    }
    const first = (stride - (done % stride)) % stride;
    for (let i = first; i < got; i += stride) {
      const o = i * rec;
      const x = view.getInt32(o, true) * sx + ox;
      const y = view.getInt32(o + 4, true) * sy + oy;
      if (bbox && (x < bbox[0] || y < bbox[1] || x > bbox[2] || y > bbox[3])) continue;
      const z = view.getInt32(o + 8, true) * sz + oz;
      const cls = L.extended ? view.getUint8(o + L.cls) : view.getUint8(o + L.cls) & 0x1f;
      let r = 0;
      let g = 0;
      let b = 0;
      if (L.rgb !== null) {
        r = view.getUint16(o + L.rgb, true) >> rgbShift;
        g = view.getUint16(o + L.rgb + 2, true) >> rgbShift;
        b = view.getUint16(o + L.rgb + 4, true) >> rgbShift;
      }
      const retByte = view.getUint8(o + 14);
      const returnNumber = L.extended ? retByte & 0x0f : retByte & 0x07;
      const numberOfReturns = L.extended ? view.getUint8(o + 15) & 0x0f : (retByte >> 3) & 0x07;
      fn(x, y, z, cls, r, g, b, view.getUint16(o + 12, true), returnNumber, numberOfReturns);
    }
    done += got;
    const pct = (done / h.pointCount) * 100;
    if (onProgress && Math.floor(pct) !== lastPct) {
      lastPct = Math.floor(pct);
      onProgress(pct);
    }
  }
  fs.closeSync(fd);
}
