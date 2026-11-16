// Private, dev-server-only helpers driven over CDP by the stage-package scripts.
// Not part of the site build (vite build only bundles index.html).
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

interface RenderOptions {
  dpi: number;
  /** Optional-content group names to hide. */
  hideLayers?: string[];
  /** If set, every optional-content group not named here is hidden. */
  onlyLayers?: string[];
  /** Transparent background instead of white (for overlays). */
  transparent?: boolean;
  /** Crop in output pixels after rotation, [x, y, w, h]. */
  crop?: [number, number, number, number];
  mime?: 'image/png' | 'image/webp' | 'image/jpeg';
  quality?: number;
}

async function open(url: string) {
  return pdfjs.getDocument({ url }).promise;
}

async function pdfInfo(url: string) {
  const doc = await open(url);
  const config = await doc.getOptionalContentConfig();
  const layers: Array<{ id: string; name: string | null; visible: boolean }> = [];
  for (const [id, group] of config) layers.push({ id, name: (group as { name: string | null }).name, visible: config.isVisible(id) });
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    pages.push({ index: i, view: page.view, rotate: page.rotate, userUnit: page.userUnit });
  }
  const meta = await doc.getMetadata();
  return { numPages: doc.numPages, pages, layers, info: meta.info };
}

async function canvasToDataUrl(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<string> {
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), mime, quality));
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(blob); });
}

async function drawPdf(url: string, pageNumber: number, opts: RenderOptions) {
  const doc = await open(url);
  const page = await doc.getPage(pageNumber);
  const config = await doc.getOptionalContentConfig();
  for (const [id, group] of config) {
    const name = (group as { name: string }).name;
    if (opts.hideLayers?.includes(name)) config.setVisibility(id, false);
    if (opts.onlyLayers && !opts.onlyLayers.includes(name)) config.setVisibility(id, false);
  }
  const viewport = page.getViewport({ scale: opts.dpi / 72 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  if (!opts.transparent) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  await page.render({
    canvasContext: ctx, viewport, optionalContentConfigPromise: Promise.resolve(config), canvas,
    background: opts.transparent ? 'rgba(0,0,0,0)' : undefined,
  } as Parameters<typeof page.render>[0]).promise;
  return canvas;
}

/** Pixel coordinates of non-white ink, for registering a plotted sheet against CAD. */
async function inkPixels(url: string, pageNumber: number, opts: RenderOptions & { step?: number }) {
  const canvas = await drawPdf(url, pageNumber, opts);
  const { data, width, height } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  const out: number[] = [];
  const step = opts.step ?? 1;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      if (data[i + 3]! > 32 && Math.min(data[i]!, data[i + 1]!, data[i + 2]!) < 200) out.push(x, y);
    }
  }
  return { width, height, points: out };
}

async function renderPdf(url: string, pageNumber: number, opts: RenderOptions) {
  const canvas = await drawPdf(url, pageNumber, opts);
  let out = canvas;
  if (opts.crop) {
    const [x, y, w, h] = opts.crop;
    out = document.createElement('canvas');
    out.width = w; out.height = h;
    out.getContext('2d')!.drawImage(canvas, x, y, w, h, 0, 0, w, h);
  }
  return { width: out.width, height: out.height, dataUrl: await canvasToDataUrl(out, opts.mime ?? 'image/png', opts.quality) };
}

interface RegisteredRenderOptions extends RenderOptions {
  /** Sheet registration: source x = a*u + b*v + tx, y = b*u - a*v + ty at `regDpi` pixels. */
  transform: { a: number; b: number; tx: number; ty: number };
  regDpi: number;
  /** Output frame in source coordinates (north-up) and its ground resolution. */
  bbox: [number, number, number, number];
  res: number;
  /** Multiply coverage alpha so hairlines survive downsampling (linework only). */
  alphaGain?: number;
}

/** Render a registered sheet resampled into a north-up raster covering `bbox`. */
async function renderRegistered(url: string, pageNumber: number, opts: RegisteredRenderOptions) {
  const sheet = await drawPdf(url, pageNumber, opts);
  const [minX, minY, maxX, maxY] = opts.bbox;
  const out = document.createElement('canvas');
  out.width = Math.round((maxX - minX) / opts.res);
  out.height = Math.round((maxY - minY) / opts.res);
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const k = opts.regDpi / opts.dpi; // render px -> registration px
  const { a, b, tx, ty } = opts.transform;
  const r = opts.res;
  ctx.setTransform((a * k) / r, (-b * k) / r, (b * k) / r, (a * k) / r, (tx - minX) / r, (maxY - ty) / r);
  ctx.drawImage(sheet, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (opts.alphaGain && opts.alphaGain !== 1) {
    const img = ctx.getImageData(0, 0, out.width, out.height);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = Math.min(255, img.data[i]! * opts.alphaGain);
    ctx.putImageData(img, 0, 0);
  }
  return { width: out.width, height: out.height, dataUrl: await canvasToDataUrl(out, opts.mime ?? 'image/png', opts.quality) };
}

/** Re-encode an image (by URL) with optional resize/crop; strips all metadata. */
async function reencode(url: string, opts: { width?: number; mime: string; quality?: number; crop?: [number, number, number, number] }) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const [sx, sy, sw, sh] = opts.crop ?? [0, 0, img.naturalWidth, img.naturalHeight];
  const w = opts.width ?? sw;
  const h = Math.round((sh * w) / sw);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return { width: w, height: h, dataUrl: await canvasToDataUrl(canvas, opts.mime, opts.quality) };
}

Object.assign(window, { pdfInfo, renderPdf, renderRegistered, inkPixels, reencode, toolsReady: true });
