import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  chunksForBudget,
  parseStagePackage,
  stageControls,
  stillForAspect,
  stillImage,
  type StageColorMode,
  type StagePackage,
} from './manifest';
import type { StageRenderer, StageRenderStats } from './StageRenderer';
import styles from './GuidedModelStage.module.css';

export interface GuidedModelStageProps {
  /** URL of the package manifest; asset paths resolve relative to it. */
  manifestUrl: string;
  /** Accessible description of the comparison. */
  label: string;
  /** Overrides for private review only. */
  overlayId?: string;
  colorMode?: StageColorMode;
  budget?: 'compact' | 'full';
  /** 'stills' forces the prepared-image fallback. */
  mode?: 'auto' | 'stills';
  onStats?: (stats: StageRenderStats & { phase: string }) => void;
  onRenderer?: (renderer: StageRenderer | null) => void;
}

const COLOR_LABELS: Record<StageColorMode, string> = {
  rgb: 'True color',
  class: 'Classified',
  intensity: 'Intensity',
};

type Phase = 'manifest' | 'poster' | 'loading' | 'live' | 'stills' | 'error';

const COMPACT_WIDTH = 700;

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * Read-only model stage with a fixed camera (a top view or a pinned 3D view authored in the
 * viewer) showing a point cloud and/or a surface, with optional draped linework, and the controls
 * its package declares: a seam that reveals a registered overlay at fixed opacity on its left,
 * a point color switch, class selector, and linework / surface on-off chips.
 * Falls back to prepared stills when live rendering is unavailable.
 */
export function GuidedModelStage(props: GuidedModelStageProps) {
  const {
    manifestUrl,
    label,
    overlayId,
    colorMode,
    budget,
    mode = 'auto',
    onStats,
    onRenderer,
  } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<StageRenderer | null>(null);
  const [pkg, setPkg] = useState<StagePackage | null>(null);
  const [phase, setPhase] = useState<Phase>('manifest');
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState(0.5);
  const [classes, setClasses] = useState<number[]>([]);
  const [color, setColor] = useState<StageColorMode>(colorMode ?? 'rgb');
  const [lines, setLines] = useState(true);
  const [surfaceOn, setSurfaceOn] = useState(true);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [inView, setInView] = useState(false);
  const dragging = useRef(false);

  // Manifest
  useEffect(() => {
    let cancelled = false;
    fetch(manifestUrl)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((raw) => {
        if (cancelled) return;
        const parsed = parseStagePackage(raw);
        setPkg(parsed);
        setReveal(parsed.reveal.initial);
        setClasses(parsed.points?.defaultClasses ?? []);
        setColor(colorMode ?? parsed.points?.colorMode ?? 'rgb');
        setLines(parsed.linework?.visible ?? false);
        setPhase('poster');
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
        setPhase('error');
      });
    return () => {
      cancelled = true;
    };
    // colorMode only seeds the initial state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manifestUrl]);

  // Size + lazy start
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const box = entry.contentRect;
      setSize({ width: Math.round(box.width), height: Math.round(box.height) });
    });
    ro.observe(el);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setInView(true);
      },
      { rootMargin: '300px 0px' },
    );
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const compact = budget ? budget === 'compact' : size.width > 0 && size.width < COMPACT_WIDTH;
  const controls = pkg
    ? stageControls(pkg)
    : { seam: false, colorModes: [] as StageColorMode[], lineworkToggle: false };
  const overlay = useMemo(
    () => pkg?.overlays.find((o) => o.id === (overlayId ?? pkg.defaultOverlay)) ?? null,
    [pkg, overlayId],
  );
  const seam = controls.seam && overlay !== null;

  // Live renderer
  useEffect(() => {
    if (!pkg || (stageControls(pkg).seam && !overlay)) return;
    if (mode === 'stills') {
      setPhase('stills');
      return;
    }
    if (!inView || size.width === 0) return;
    if (!webglAvailable()) {
      setPhase('stills');
      return;
    }
    const canvas = canvasRef.current!;
    const controller = new AbortController();
    let renderer: StageRenderer | null = null;
    let cancelled = false;
    setPhase('loading');
    (async () => {
      // Load the renderer (and three.js) only when a stage is about to be shown.
      const { StageRenderer } = await import('./StageRenderer');
      if (cancelled) return;
      renderer = new StageRenderer(
        canvas,
        pkg,
        new URL(manifestUrl, window.location.href).toString(),
      );
      rendererRef.current = renderer;
      onRenderer?.(renderer);
      const rect = rootRef.current!.getBoundingClientRect();
      renderer.resize(rect.width, rect.height);
      renderer.setReveal(reveal);
      renderer.setVisibleClasses(classes);
      renderer.setColorMode(color);
      const overlayReady = overlay && stageControls(pkg).seam ? renderer.setOverlay(overlay) : null;
      const lineworkReady = pkg.linework
        ? renderer.loadLinework(pkg.linework, lines, controller.signal)
        : null;
      const surfaceReady = pkg.surface
        ? renderer.loadSurface(pkg.surface, surfaceOn, controller.signal)
        : null;
      const pointsReady = renderer.loadPoints(chunksForBudget(pkg, compact), controller.signal);
      await overlayReady;
      if (pkg.points) {
        // Go live as soon as the first chunk is drawn; later chunks refine in place.
        const firstChunk = new Promise<void>((resolve) => {
          const check = () =>
            renderer!.stats.chunksLoaded > 0 ? resolve() : setTimeout(check, 30);
          check();
        });
        await Promise.race([firstChunk, pointsReady]);
      } else {
        // A surface stage goes live once the surface (and its linework) can be drawn whole.
        await Promise.all([surfaceReady, lineworkReady]);
      }
      if (cancelled) return;
      setPhase('live');
      onStats?.({ ...renderer.stats, phase: 'first-chunk' });
      await Promise.all([pointsReady, surfaceReady, lineworkReady]);
      if (!cancelled) onStats?.({ ...renderer.stats, phase: 'loaded' });
    })().catch((e: unknown) => {
      if (cancelled || controller.signal.aborted) return;
      console.warn('GuidedModelStage: live view unavailable, using stills', e);
      setPhase('stills');
    });
    return () => {
      cancelled = true;
      controller.abort();
      renderer?.dispose();
      rendererRef.current = null;
      onRenderer?.(null);
    };
    // Reveal/classes/size are pushed separately; restarting would reload the data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkg, overlay, inView, mode, compact, manifestUrl, size.width === 0]);

  useEffect(() => {
    rendererRef.current?.resize(size.width, size.height);
  }, [size]);
  useEffect(() => {
    rendererRef.current?.setReveal(reveal);
  }, [reveal]);
  useEffect(() => {
    rendererRef.current?.setVisibleClasses(classes);
  }, [classes]);
  useEffect(() => {
    rendererRef.current?.setColorMode(color);
  }, [color]);
  useEffect(() => {
    rendererRef.current?.setLineworkVisible(lines);
  }, [lines]);
  useEffect(() => {
    rendererRef.current?.setSurfaceVisible(surfaceOn);
  }, [surfaceOn]);
  useEffect(() => {
    if (colorMode) setColor(colorMode);
  }, [colorMode]);

  const seamFromPointer = useCallback((clientX: number) => {
    const rect = rootRef.current!.getBoundingClientRect();
    setReveal(Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)));
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!seam || e.button !== 0) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seamFromPointer(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) seamFromPointer(e.clientX);
  };
  const endDrag = () => {
    dragging.current = false;
  };
  const onSeamKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const next = { ArrowLeft: reveal - step, ArrowRight: reveal + step, Home: 0, End: 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setReveal(Math.min(1, Math.max(0, next)));
  };

  const toggleClass = (code: number) => {
    setClasses((cur) => {
      if (cur.includes(code)) return cur.length > 1 ? cur.filter((c) => c !== code) : cur;
      return [...cur, code];
    });
  };

  const aspect = size.width && size.height ? size.width / size.height : 1.6;
  const still = pkg ? stillForAspect(pkg, aspect) : null;
  const base = new URL('.', new URL(manifestUrl, window.location.href)).toString();
  const showStills = phase !== 'live';
  const pct = `${(reveal * 100).toFixed(2)}%`;
  const overlayLabel = overlay?.label ?? 'Overlay';
  const baseLabel = pkg?.labels.base ?? 'Point cloud';

  return (
    <figure className={styles.figure} data-phase={phase}>
      <div
        ref={rootRef}
        className={styles.stage}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        role="group"
        aria-label={label}
      >
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          aria-hidden="true"
          data-visible={phase === 'live'}
        />
        {showStills && still && (
          <div className={styles.stills} aria-hidden={phase !== 'stills'}>
            <img
              src={new URL(stillImage(still, color), base).toString()}
              alt=""
              draggable={false}
            />
            {seam && still.overlay && (
              <img
                src={new URL(still.overlay, base).toString()}
                alt=""
                draggable={false}
                style={{ clipPath: `inset(0 calc(100% - ${pct}) 0 0)` }}
              />
            )}
          </div>
        )}
        {seam && (
          <>
            <div className={styles.seam} style={{ left: pct }} aria-hidden="true">
              <span className={styles.knob} />
            </div>
            <div
              className={styles.seamHit}
              style={{ left: pct }}
              role="slider"
              tabIndex={0}
              aria-label={`Reveal ${overlayLabel} over ${baseLabel}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(reveal * 100)}
              aria-valuetext={`${overlayLabel} shown over the left ${Math.round(reveal * 100)} percent`}
              onKeyDown={onSeamKey}
            />
            <span className={`${styles.tag} ${styles.tagLeft}`}>{overlayLabel}</span>
            <span className={`${styles.tag} ${styles.tagRight}`}>{baseLabel}</span>
          </>
        )}
        {phase === 'loading' && (
          <span className={styles.status}>
            {pkg?.points ? 'Loading points…' : 'Loading surface…'}
          </span>
        )}
        {phase === 'error' && (
          <span className={styles.status}>View unavailable{error ? ` · ${error}` : ''}</span>
        )}
      </div>
      <figcaption className={styles.bar}>
        {controls.colorModes.length > 1 && (
          <span className={styles.classes} role="group" aria-label="Point colors">
            {controls.colorModes.map((value) => (
              <button
                key={value}
                type="button"
                className={styles.chip}
                aria-pressed={color === value}
                onClick={() => setColor(value)}
              >
                {COLOR_LABELS[value]}
              </button>
            ))}
          </span>
        )}
        {pkg?.linework && controls.lineworkToggle && phase === 'live' && (
          <button
            type="button"
            className={styles.chip}
            aria-pressed={lines}
            onClick={() => setLines((on) => !on)}
          >
            {pkg.linework.label}
          </button>
        )}
        {pkg?.surface && controls.surfaceToggle && phase === 'live' && (
          <button
            type="button"
            className={styles.chip}
            aria-pressed={surfaceOn}
            onClick={() => setSurfaceOn((on) => !on)}
          >
            {pkg.surface.label}
          </button>
        )}
        {pkg?.points && phase === 'live' && pkg.points.classes.length > 1 && (
          <span className={styles.classes} role="group" aria-label="Point classes">
            {pkg.points.classes.map((c) => (
              <button
                key={c.code}
                type="button"
                className={styles.chip}
                aria-pressed={classes.includes(c.code)}
                onClick={() => toggleClass(c.code)}
              >
                {color === 'class' && <i style={{ background: c.color }} aria-hidden="true" />}
                {c.label}
              </button>
            ))}
          </span>
        )}
        <span className={styles.hint}>
          {seam
            ? phase === 'stills'
              ? 'Prepared view · drag the seam'
              : 'Drag the seam'
            : phase === 'stills'
              ? 'Prepared view'
              : ''}
        </span>
      </figcaption>
    </figure>
  );
}
