import * as THREE from 'three';
import {
  containFrame,
  decodeLinework,
  decodePointChunk,
  dequantizeSurface,
  hexChannels,
  perspectiveFov,
  sceneBounds,
  splitSurface,
  type StageColorMode,
  type StageLinework,
  type StageOverlay,
  type StagePackage,
  type StagePointChunk,
  type StageSurface,
} from './manifest';

const MAX_CLASS = 32;

const POINT_VERTEX = /* glsl */ `
uniform vec3 uMin;
uniform vec3 uSpan;
uniform float uSize;
uniform int uPerspective;
uniform float uNearFt;
uniform float uPerFt;
uniform float uProj;
uniform float uDensity;
uniform float uMaxPx;
uniform float uClassVisible[${MAX_CLASS}];
uniform vec3 uClassColor[${MAX_CLASS}];
uniform int uColorMode;
attribute vec3 rgb;
attribute float cls;
attribute float inten;
varying vec3 vColor;
void main() {
  int c = int(cls + 0.5);
  bool known = c < ${MAX_CLASS};
  float visible = known ? uClassVisible[c] : 1.0;
  // Class colors keep the capture's brightness so shapes stay readable.
  float luma = dot(rgb, vec3(0.299, 0.587, 0.114));
  vColor = (uColorMode == 1 && known) ? uClassColor[c] * (0.5 + 0.8 * luma)
    : uColorMode == 2 ? vec3(inten)
    : rgb;
  if (visible < 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }
  vec3 p = uMin + position * uSpan;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  if (uPerspective == 1) {
    // View-cut packages thin with range, so a point covers its local spacing on screen.
    float range = length(mv.xyz);
    // Same nested voxel level as the build: voxel = near * 2^ceil(log2(range * perFt / near)).
    float level = max(0.0, ceil(log2(range * uPerFt / uNearFt)));
    float spacing = uNearFt * exp2(level) * uDensity;
    gl_PointSize = clamp(spacing * uProj / max(-mv.z, 0.1) * 1.8, 1.0, uMaxPx);
  } else {
    gl_PointSize = uSize;
  }
}`;

const POINT_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() { gl_FragColor = vec4(vColor, 1.0); }`;

const OVERLAY_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The seam masks only this layer: fragments right of uRevealPx are discarded, so the point
// cloud stays visible on both sides and the overlay opacity never depends on the seam.
const OVERLAY_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uOpacity;
uniform float uRevealPx;
uniform vec3 uTint;
uniform int uUseTint;
varying vec2 vUv;
void main() {
  if (gl_FragCoord.x > uRevealPx) discard;
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * uOpacity;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uUseTint == 1 ? uTint : t.rgb, a);
}`;

const MAX_LAYER = 128;

// Linework: per-layer color/opacity from the saved view; off-surface segments are dimmed like
// the viewer. With a point cloud, vertices are pulled slightly toward the eye so lines draped on
// the TIN are not buried in ground points a few hundredths of a foot above or below it.
const LINE_VERTEX = /* glsl */ `
uniform float uBias;
uniform vec3 uLayerColor[${MAX_LAYER}];
uniform float uLayerAlpha[${MAX_LAYER}];
attribute float layer;
varying vec4 vColor;
void main() {
  int l = int(layer + 0.5);
  bool miss = l >= 128;
  if (miss) l -= 128;
  float a = uLayerAlpha[l] * (miss ? 0.35 : 1.0);
  vColor = vec4(uLayerColor[l], a);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  mv.xyz *= 1.0 - uBias;
  gl_Position = a > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const LINE_FRAGMENT = /* glsl */ `
varying vec4 vColor;
void main() { gl_FragColor = vColor; }`;

type U<T> = { value: T };
interface PointUniforms {
  uMin: U<THREE.Vector3>;
  uSpan: U<THREE.Vector3>;
  uSize: U<number>;
  uPerspective: U<number>;
  uNearFt: U<number>;
  uPerFt: U<number>;
  uProj: U<number>;
  uDensity: U<number>;
  uMaxPx: U<number>;
  uClassVisible: U<number[]>;
  uClassColor: U<THREE.Vector3[]>;
  uColorMode: U<number>;
}
interface OverlayUniforms {
  uMap: U<THREE.Texture | null>;
  uOpacity: U<number>;
  uRevealPx: U<number>;
  uTint: U<THREE.Vector3>;
  uUseTint: U<number>;
}

interface LineUniforms {
  uBias: U<number>;
  uLayerColor: U<THREE.Vector3[]>;
  uLayerAlpha: U<number[]>;
}

export interface StageRenderStats {
  renderer: string;
  pointsLoaded: number;
  chunksLoaded: number;
  firstChunkMs: number | null;
  allChunksMs: number | null;
  overlayMs: number | null;
  lineworkMs: number | null;
  surfaceMs: number | null;
  bytesLoaded: number;
}

/** Shader-ready color: the hex channels as written (THREE.Color would linearize them). */
function hexToVec3(hex: string): THREE.Vector3 {
  return new THREE.Vector3(...hexChannels(hex));
}

// Viewer lighting (ViewerEngine): hillshade sun + ambient, no shadows.
const SUN_INTENSITY = 2.2;
const AMBIENT_INTENSITY = 0.55;

export class StageRenderer {
  readonly stats: StageRenderStats;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera | THREE.PerspectiveCamera;
  private pointMaterial: THREE.ShaderMaterial;
  private overlayMaterial: THREE.ShaderMaterial;
  private overlayMesh: THREE.Mesh;
  private pointUniforms: PointUniforms;
  private overlayUniforms: OverlayUniforms;
  private pointObjects: THREE.Points[] = [];
  private lines: THREE.LineSegments | null = null;
  private lineMaterial: THREE.ShaderMaterial | null = null;
  private surfaceGroup: THREE.Group | null = null;
  private surfaceDisposables: Array<{ dispose(): void }> = [];
  private width = 1;
  private height = 1;
  private dpr = 1;
  private reveal: number;
  private disposed = false;
  private frameQueued = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private pkg: StagePackage,
    private baseUrl: string,
    options: { background?: string; preserveDrawingBuffer?: boolean } = {},
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      // Surfaces antialias like the viewer; point-only stages skip it (cheaper, no visible gain).
      antialias: pkg.surface !== undefined,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
    });
    this.renderer.setClearColor(new THREE.Color(options.background ?? '#1b232c'), 1);
    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.stats = {
      renderer: String(
        info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      ),
      pointsLoaded: 0,
      chunksLoaded: 0,
      firstChunkMs: null,
      allChunksMs: null,
      overlayMs: null,
      lineworkMs: null,
      surfaceMs: null,
      bytesLoaded: 0,
    };

    const { min, max } = sceneBounds(pkg);
    const pts = pkg.points;
    const classVisible = new Array<number>(MAX_CLASS).fill(0);
    const classColor = Array.from({ length: MAX_CLASS }, () => new THREE.Vector3(0.6, 0.6, 0.6));
    for (const c of pts?.classes ?? [])
      if (c.code < MAX_CLASS) classColor[c.code] = hexToVec3(c.color);
    for (const code of pts?.defaultClasses ?? []) if (code < MAX_CLASS) classVisible[code] = 1;
    // Codes the manifest does not list stay visible so nothing silently disappears.
    const listed = new Set((pts?.classes ?? []).map((c) => c.code));
    for (let i = 0; i < MAX_CLASS; i++) if (!listed.has(i)) classVisible[i] = 1;

    const pMin = pts?.bounds.min ?? min;
    const pMax = pts?.bounds.max ?? max;
    this.pointUniforms = {
      uMin: { value: new THREE.Vector3(...pMin) },
      uSpan: {
        value: new THREE.Vector3(
          pMax[0] - pMin[0] || 1,
          pMax[1] - pMin[1] || 1,
          pMax[2] - pMin[2] || 1,
        ),
      },
      uSize: { value: 1 },
      uPerspective: { value: pkg.camera.mode === 'perspective' ? 1 : 0 },
      uNearFt: { value: pts?.adaptive?.nearFt ?? pts?.spacingFt ?? 1 },
      uPerFt: { value: pts?.adaptive?.perFt ?? 0 },
      uProj: { value: 1 },
      uDensity: { value: 1 },
      uMaxPx: { value: 8 },
      uClassVisible: { value: classVisible },
      uClassColor: { value: classColor },
      uColorMode: {
        value: pts?.colorMode === 'class' ? 1 : pts?.colorMode === 'intensity' ? 2 : 0,
      },
    };
    this.pointMaterial = new THREE.ShaderMaterial({
      vertexShader: POINT_VERTEX,
      fragmentShader: POINT_FRAGMENT,
      uniforms: this.pointUniforms as unknown as Record<string, THREE.IUniform>,
    });

    const [ex0, ey0, ex1, ey1] = pkg.frame.extent;
    this.overlayUniforms = {
      uMap: { value: null },
      uOpacity: { value: 0.6 },
      uRevealPx: { value: 0 },
      uTint: { value: new THREE.Vector3(1, 1, 1) },
      uUseTint: { value: 0 },
    };
    this.overlayMaterial = new THREE.ShaderMaterial({
      vertexShader: OVERLAY_VERTEX,
      fragmentShader: OVERLAY_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: this.overlayUniforms as unknown as Record<string, THREE.IUniform>,
    });
    this.overlayMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ex1 - ex0, ey1 - ey0),
      this.overlayMaterial,
    );
    this.overlayMesh.position.set((ex0 + ex1) / 2, (ey0 + ey1) / 2, max[2] + 1);
    // Overlays are top-view rasters; a pinned perspective stage draws points only.
    this.overlayMesh.renderOrder = 10;
    this.overlayMesh.visible = false;
    this.overlayMesh.frustumCulled = false;
    this.scene.add(this.overlayMesh);

    const cam = pkg.camera;
    if (cam.mode === 'perspective') {
      const span = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
      const persp = new THREE.PerspectiveCamera(cam.fovDeg, 1.6, 0.5, span * 2 + 1000);
      persp.up.set(0, 0, 1);
      persp.position.set(...cam.position);
      persp.lookAt(...cam.target);
      this.camera = persp;
    } else {
      const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100_000);
      ortho.up.set(0, 1, 0);
      ortho.position.set(0, 0, max[2] + 1000);
      ortho.lookAt(0, 0, 0);
      this.camera = ortho;
    }
    this.reveal = pkg.reveal.initial;
  }

  private url(src: string): string {
    return new URL(src, this.baseUrl).toString();
  }

  /** Load point chunks in order, drawing after each one. Resolves when all are loaded. */
  async loadPoints(chunks: StagePointChunk[], signal?: AbortSignal): Promise<void> {
    const t0 = performance.now();
    for (const chunk of chunks) {
      const res = await fetch(this.url(chunk.src), { signal });
      if (!res.ok) throw new Error(`point chunk ${chunk.src}: HTTP ${res.status}`);
      const buffer = await res.arrayBuffer();
      if (this.disposed) return;
      const { positions, colors, classes, intensity } = decodePointChunk(
        buffer,
        chunk.count,
        this.pkg.points?.intensity === true,
      );
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3, true));
      geometry.setAttribute('rgb', new THREE.BufferAttribute(colors, 3, true));
      geometry.setAttribute('cls', new THREE.BufferAttribute(classes, 1, false));
      geometry.setAttribute(
        'inten',
        intensity
          ? new THREE.BufferAttribute(intensity, 1, true)
          : new THREE.BufferAttribute(new Uint8Array(chunk.count), 1, true),
      );
      const points = new THREE.Points(geometry, this.pointMaterial);
      points.frustumCulled = false; // positions are normalized; bounds are applied in the shader
      this.scene.add(points);
      this.pointObjects.push(points);
      this.stats.pointsLoaded += chunk.count;
      this.stats.chunksLoaded++;
      this.stats.bytesLoaded += buffer.byteLength;
      if (this.stats.firstChunkMs === null)
        this.stats.firstChunkMs = Math.round(performance.now() - t0);
      this.updatePointSize();
      this.requestRender();
    }
    this.stats.allChunksMs = Math.round(performance.now() - t0);
  }

  /** Load the package linework (draped lines cut to this view). */
  async loadLinework(
    linework: StageLinework,
    visible: boolean,
    signal?: AbortSignal,
  ): Promise<void> {
    const t0 = performance.now();
    const res = await fetch(this.url(linework.src), { signal });
    if (!res.ok) throw new Error(`linework ${linework.src}: HTTP ${res.status}`);
    const buffer = await res.arrayBuffer();
    if (this.disposed) return;
    const { positions, layers } = decodeLinework(buffer, linework);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('layer', new THREE.BufferAttribute(layers, 1, false));
    const colors = Array.from({ length: MAX_LAYER }, () => new THREE.Vector3(1, 1, 1));
    const alphas = new Array<number>(MAX_LAYER).fill(0);
    linework.layers.forEach((l, i) => {
      if (i >= MAX_LAYER) return;
      colors[i] = hexToVec3(l.color);
      alphas[i] = l.on ? l.opacity : 0;
    });
    const uniforms: LineUniforms = {
      // Over a surface alone the viewer's depth handling applies (fill pushed back, no bias).
      uBias: { value: this.pkg.camera.mode === 'perspective' && this.pkg.points ? 0.004 : 0 },
      uLayerColor: { value: colors },
      uLayerAlpha: { value: alphas },
    };
    this.lineMaterial = new THREE.ShaderMaterial({
      vertexShader: LINE_VERTEX,
      fragmentShader: LINE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    });
    this.lines = new THREE.LineSegments(geometry, this.lineMaterial);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 5;
    this.lines.visible = visible;
    this.scene.add(this.lines);
    this.stats.bytesLoaded += buffer.byteLength;
    this.stats.lineworkMs = Math.round(performance.now() - t0);
    this.requestRender();
  }

  setLineworkVisible(visible: boolean): void {
    if (this.lines) this.lines.visible = visible;
    this.requestRender();
  }

  /**
   * Load the package surface: faces lit like the viewer (Lambert, hillshade sun + ambient,
   * area-weighted vertex normals) and the derived boundary on top of the fill.
   */
  async loadSurface(surface: StageSurface, visible: boolean, signal?: AbortSignal): Promise<void> {
    const t0 = performance.now();
    const res = await fetch(this.url(surface.src), { signal });
    if (!res.ok) throw new Error(`surface ${surface.src}: HTTP ${res.status}`);
    const buffer = await res.arrayBuffer();
    if (this.disposed) return;
    const [posBytes, faceBytes, edgeBytes] = splitSurface(buffer, surface);
    const V = surface.vertexCount;
    const quant = new Uint16Array(V * 4);
    const faces = new Uint32Array(surface.faceCount * 3);
    const edges = new Uint32Array(surface.boundaryCount * 2);
    if (surface.encoding === 'meshopt') {
      const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
      await MeshoptDecoder.ready;
      const out = (a: Uint16Array | Uint32Array) => new Uint8Array(a.buffer);
      MeshoptDecoder.decodeVertexBuffer(out(quant), V, 8, posBytes);
      MeshoptDecoder.decodeIndexBuffer(out(faces), faces.length, 4, faceBytes);
      if (edges.length) MeshoptDecoder.decodeIndexSequence(out(edges), edges.length, 4, edgeBytes);
    } else {
      // Raw sections may sit at unaligned offsets; copy bytes into aligned arrays.
      new Uint8Array(quant.buffer).set(posBytes);
      new Uint8Array(faces.buffer).set(faceBytes);
      new Uint8Array(edges.buffer).set(edgeBytes);
    }
    if (this.disposed) return;
    const position = new THREE.BufferAttribute(dequantizeSurface(quant, surface), 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setIndex(new THREE.BufferAttribute(faces, 1));
    geometry.computeVertexNormals();
    const fill = new THREE.MeshLambertMaterial({
      color: new THREE.Color(surface.faces.color),
      side: THREE.DoubleSide,
      transparent: surface.faces.opacity < 1,
      opacity: surface.faces.opacity,
      // Push the fill back so the boundary and draped lines win depth ties (viewer C5).
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(geometry, fill);
    mesh.visible = surface.faces.visible;
    group.add(mesh);
    this.surfaceDisposables.push(geometry, fill);
    if (edges.length) {
      const edgeGeometry = new THREE.BufferGeometry();
      edgeGeometry.setAttribute('position', position);
      edgeGeometry.setIndex(new THREE.BufferAttribute(edges, 1));
      const edgeMaterial = new THREE.LineBasicMaterial({
        color: new THREE.Color(surface.boundary.color),
        transparent: surface.boundary.opacity < 1,
        opacity: surface.boundary.opacity,
      });
      const boundary = new THREE.LineSegments(edgeGeometry, edgeMaterial);
      boundary.visible = surface.boundary.visible;
      group.add(boundary);
      this.surfaceDisposables.push(edgeGeometry, edgeMaterial);
    }
    const az = THREE.MathUtils.degToRad(surface.sun.azimuth);
    const alt = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(surface.sun.altitude, 2, 90));
    const sun = new THREE.DirectionalLight(0xffffff, SUN_INTENSITY);
    sun.position.set(Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt));
    this.scene.add(sun, new THREE.AmbientLight(0xffffff, AMBIENT_INTENSITY));
    group.visible = visible;
    this.scene.add(group);
    this.surfaceGroup = group;
    this.stats.bytesLoaded += buffer.byteLength;
    this.stats.surfaceMs = Math.round(performance.now() - t0);
    this.requestRender();
  }

  setSurfaceVisible(visible: boolean): void {
    if (this.surfaceGroup) this.surfaceGroup.visible = visible;
    this.requestRender();
  }

  async setOverlay(overlay: StageOverlay): Promise<void> {
    const t0 = performance.now();
    const texture = await new THREE.TextureLoader().loadAsync(this.url(overlay.src));
    if (this.disposed) {
      texture.dispose();
      return;
    }
    texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const previous = this.overlayUniforms.uMap.value;
    this.overlayUniforms.uMap.value = texture;
    this.overlayUniforms.uOpacity.value = overlay.opacity;
    this.overlayUniforms.uUseTint.value = overlay.tint ? 1 : 0;
    if (overlay.tint) this.overlayUniforms.uTint.value = hexToVec3(overlay.tint);
    this.overlayMesh.visible = true;
    previous?.dispose();
    this.stats.overlayMs = Math.round(performance.now() - t0);
    this.requestRender();
  }

  /** Seam position as a fraction of the stage width (0 = no overlay, 1 = overlay everywhere). */
  setReveal(fraction: number): void {
    this.reveal = Math.min(1, Math.max(0, fraction));
    this.overlayUniforms.uRevealPx.value = this.reveal * this.width * this.dpr;
    this.requestRender();
  }

  setVisibleClasses(codes: number[]): void {
    const visible = this.pointUniforms.uClassVisible.value;
    const wanted = new Set(codes);
    for (const c of this.pkg.points?.classes ?? [])
      if (c.code < MAX_CLASS) visible[c.code] = wanted.has(c.code) ? 1 : 0;
    this.requestRender();
  }

  setColorMode(mode: StageColorMode): void {
    this.pointUniforms.uColorMode.value = mode === 'class' ? 1 : mode === 'intensity' ? 2 : 0;
    this.requestRender();
  }

  resize(width: number, height: number, dpr = Math.min(window.devicePixelRatio || 1, 2)): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    const cam = this.pkg.camera;
    const aspect = this.width / this.height;
    if (this.camera instanceof THREE.PerspectiveCamera && cam.mode === 'perspective') {
      this.camera.fov = perspectiveFov(cam.fovDeg, cam.designAspect, aspect);
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    } else if (this.camera instanceof THREE.OrthographicCamera && cam.mode === 'top') {
      const f = containFrame(cam.contain, aspect);
      this.camera.left = -f.halfW;
      this.camera.right = f.halfW;
      this.camera.top = f.halfH;
      this.camera.bottom = -f.halfH;
      this.camera.position.set(f.cx, f.cy, this.camera.position.z);
      this.camera.lookAt(f.cx, f.cy, 0);
      this.camera.updateProjectionMatrix();
    }
    this.updatePointSize();
    this.setReveal(this.reveal);
  }

  /** Point size in device pixels from the effective spacing of what is loaded. */
  private updatePointSize(): void {
    if (!this.pkg.points) return;
    const total = this.pkg.points.count;
    const loaded = Math.max(1, this.stats.pointsLoaded);
    const density = 1 / Math.sqrt(Math.min(1, loaded / total));
    const u = this.pointUniforms;
    u.uDensity.value = density;
    u.uMaxPx.value = 8 * this.dpr;
    if (this.camera instanceof THREE.PerspectiveCamera) {
      // Device pixels per foot at unit depth.
      u.uProj.value = (this.height * this.dpr) / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
      return;
    }
    const spacingFt = this.pkg.points.spacingFt * density;
    const devicePxPerFt = (this.width * this.dpr) / (this.camera.right - this.camera.left);
    this.pointUniforms.uSize.value = Math.min(
      8 * this.dpr,
      Math.max(1, spacingFt * devicePxPerFt * 2),
    );
  }

  requestRender(): void {
    if (this.frameQueued || this.disposed) return;
    this.frameQueued = true;
    requestAnimationFrame(() => {
      this.frameQueued = false;
      this.renderNow();
    });
  }

  renderNow(): number {
    if (this.disposed) return 0;
    const t0 = performance.now();
    this.renderer.render(this.scene, this.camera);
    return performance.now() - t0;
  }

  /** Render synchronously and return the frame as an image (for stills and posters). */
  snapshot(mime = 'image/webp', quality = 0.85): string {
    this.renderNow();
    return this.canvas.toDataURL(mime, quality);
  }

  dispose(): void {
    this.disposed = true;
    for (const p of this.pointObjects) p.geometry.dispose();
    this.lines?.geometry.dispose();
    this.lineMaterial?.dispose();
    for (const d of this.surfaceDisposables) d.dispose();
    this.pointMaterial.dispose();
    this.overlayUniforms.uMap.value?.dispose();
    this.overlayMaterial.dispose();
    this.overlayMesh.geometry.dispose();
    this.renderer.dispose();
  }
}
