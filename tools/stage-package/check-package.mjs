// Publication-boundary check for a stage package folder. Fails (exit 1) on:
//  - files the manifest does not reference (build/provenance leftovers)
//  - raw source formats (las/laz/tif/tiff/tfw/dxf/dwg/xml/pdf)
//  - metadata chunks in WebP/PNG (EXIF, XMP, iCCP text, tEXt/iTXt/zTXt)
//  - survey-scale numbers in the manifest (|n| >= 100000) or any forbidden term
// Usage: node check-package.mjs <package-dir> [--forbid term1,term2,...]
// Keep the forbidden-term list in the PRIVATE config, not in this file.
import fs from 'node:fs';
import path from 'node:path';

const [dir, flag, termsArg] = process.argv.slice(2);
const terms = flag === '--forbid' && termsArg ? termsArg.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean) : [];
const problems = [];
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const referenced = new Set(['manifest.json', ...(manifest.points?.chunks ?? []).map((c) => c.src), ...manifest.overlays.map((o) => o.src),
  ...[manifest.linework?.src, manifest.surface?.src].filter(Boolean),
  ...manifest.stills.flatMap((s) => [s.base, s.overlay, s.classified, s.intensity].filter(Boolean))]);

for (const name of fs.readdirSync(dir)) {
  if (!referenced.has(name)) problems.push(`unreferenced file (exclude from public bundle): ${name}`);
  if (/\.(las|laz|tiff?|tfw|dxf|dwg|xml|pdf)$/i.test(name)) problems.push(`raw source format: ${name}`);
  if (terms.some((t) => name.toLowerCase().includes(t))) problems.push(`forbidden term in file name: ${name}`);
}

function walkNumbers(v, at) {
  if (typeof v === 'number' && Math.abs(v) >= 100000) problems.push(`survey-scale number ${v} at ${at}`);
  else if (Array.isArray(v)) v.forEach((x, i) => walkNumbers(x, `${at}[${i}]`));
  // Sizes and counts are not coordinates: count, *Count, width, height, byteLengths.
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) if (!/^(count|width|height|byteLengths)$|Count$/.test(k)) walkNumbers(x, `${at}.${k}`);
}
walkNumbers(manifest, 'manifest');
const text = fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8').toLowerCase();
for (const t of terms) if (text.includes(t)) problems.push(`forbidden term in manifest: ${t}`);

for (const name of referenced) {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) {
    problems.push(`missing referenced file: ${name}`);
    continue;
  }
  const b = fs.readFileSync(file);
  if (name.endsWith('.webp')) {
    for (let o = 12; o + 8 <= b.length; ) {
      const id = b.toString('latin1', o, o + 4);
      if (['EXIF', 'XMP ', 'ICCP'].includes(id)) problems.push(`${name}: ${id.trim()} chunk`);
      o += 8 + b.readUInt32LE(o + 4) + (b.readUInt32LE(o + 4) & 1);
    }
  } else if (name.endsWith('.png')) {
    for (let o = 8; o + 8 <= b.length; ) {
      const len = b.readUInt32BE(o);
      const id = b.toString('latin1', o + 4, o + 8);
      if (['tEXt', 'iTXt', 'zTXt', 'eXIf', 'iCCP'].includes(id)) problems.push(`${name}: ${id} chunk`);
      o += 12 + len;
    }
  }
  if (!name.endsWith('.bin') && terms.length) {
    const s = b.toString('latin1').toLowerCase();
    for (const t of terms) if (s.includes(t)) problems.push(`${name}: contains forbidden term`);
  }
}

if (problems.length) {
  console.error(`FAIL ${dir}\n - ${problems.join('\n - ')}`);
  process.exit(1);
}
console.log(`OK ${dir}: ${referenced.size} files, no metadata chunks, no survey-scale numbers${terms.length ? `, ${terms.length} terms clear` : ''}`);
