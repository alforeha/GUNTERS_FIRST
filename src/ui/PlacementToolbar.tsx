import { useEffect, useRef, useState } from 'react';
import { solveWorkspacePlacement } from '../core/workspace/placement';
import { pixelsPerUnitForSheet, worldToSheet } from '../core/pdf/transform';
import { useAppStore } from '../state/store';
import { engineHolder } from './engineHolder';
import { setPdfPlacement } from './importController';
import styles from './App.module.css';

type Phase = 'pick-pdf' | 'pick-world' | 'ready';

interface Point3 { x: number; y: number; z: number; }
interface Point2 { x: number; y: number; }

export function PlacementToolbar({ container }: { container: HTMLElement | null }) {
  const placingPdfHandle = useAppStore((s) => s.placingPdfHandle);
  const setPlacingPdfHandle = useAppStore((s) => s.setPlacingPdfHandle);
  const setCameraMode = useAppStore((s) => s.setCameraMode);
  const preMode = useAppStore((s) => s.prePlacementCameraMode);
  const sheet = useAppStore((s) => s.pdfSheets.find((sh) => sh.handle === placingPdfHandle) ?? null);

  const [phase, setPhase] = useState<Phase>('pick-pdf');
  const pickedPdfWorldRef = useRef<Point3 | null>(null);
  const pickedPdfSheetPxRef = useRef<Point2 | null>(null);
  const targetWorldRef = useRef<Point3 | null>(null);
  const [, forceRender] = useState(0);

  const exit = () => {
    setPlacingPdfHandle(null);
    setCameraMode(preMode);
  };

  const onConfirm = () => {
    const engine = engineHolder.current;
    if (!engine || !sheet || !pickedPdfWorldRef.current || !targetWorldRef.current) return;
    const pw = pickedPdfWorldRef.current;
    const tw = targetWorldRef.current;
    const origin = engine.getSceneOrigin();

    const state = useAppStore.getState();
    const members = sheet.groupId
      ? state.pdfSheets.filter((s) => s.groupId === sheet.groupId)
      : [sheet];

    const ppfPicked = pixelsPerUnitForSheet(sheet);
    const posPicked = engine.getPdfGroupPositionScenePx(sheet.handle);
    const wcxPicked = posPicked ? posPicked.x / ppfPicked : sheet.relativeLayoutPx.x / ppfPicked;
    const wcyPicked = posPicked ? posPicked.y / ppfPicked : sheet.relativeLayoutPx.y / ppfPicked;
    const currentAnchor = {
      x: origin[0] + wcxPicked - sheet.relativeLayoutPx.x / ppfPicked,
      y: origin[1] + wcyPicked - sheet.relativeLayoutPx.y / ppfPicked,
      z: 0,
    };
    const solved = solveWorkspacePlacement(
      [{ source: { x: pw.x, y: pw.y, z: 0 }, target: { x: tw.x, y: tw.y, z: 0 } }],
      currentAnchor,
    );
    const calcAnchor = {
      x: currentAnchor.x + solved.translation.x,
      y: currentAnchor.y + solved.translation.y,
      z: currentAnchor.z + solved.translation.z,
    };
    for (const member of members) {
      setPdfPlacement(member.handle, {
        pairs: member.handle === sheet.handle
          ? [{ pdf: pickedPdfSheetPxRef.current ?? { x: 0, y: 0 }, world: { x: tw.x, y: tw.y, z: tw.z } }]
          : [],
        anchorTranslation: calcAnchor,
        anchorRotationDeg: 0,
        scale: 1.0,
        residualFt: null,
      });
    }
    exit();
  };

  useEffect(() => {
    if (!container) return;
    const canvas = container.querySelector('canvas');
    if (!canvas) return;

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 || ev.shiftKey) return;
      const target = ev.target as HTMLElement | null;
      if (target?.closest('button, input, label, select, textarea')) return;

      const engine = engineHolder.current;
      if (!engine || !sheet) return;
      const pt = engine.pickWorldPointAtPointer();
      if (!pt) return;

      if (phase === 'pick-pdf') {
        const origin = engine.getSceneOrigin();
        const sheetPx = worldToSheet(sheet, { x: pt.x, y: pt.y, z: pt.z }, origin);
        pickedPdfWorldRef.current = { x: pt.x, y: pt.y, z: pt.z };
        pickedPdfSheetPxRef.current = sheetPx;
        setPhase('pick-world');
        forceRender((n) => n + 1);
      } else if (phase === 'pick-world') {
        targetWorldRef.current = { x: pt.x, y: pt.y, z: pt.z };
        setPhase('ready');
        forceRender((n) => n + 1);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown, true);
    return () => canvas.removeEventListener('pointerdown', onPointerDown, true);
  }, [container, phase, sheet]);

  const statusText =
    phase === 'pick-pdf' ? 'Pick a point on the PDF' :
    phase === 'pick-world' ? 'Pick the target location in the scene' :
    'Ready - Confirm or Cancel';

  return (
    <div className={styles.canvasModeBar} style={{ top: 0, bottom: 'auto', left: 8, right: 8, width: 'auto', maxWidth: 500, margin: '12px auto 0', justifySelf: 'center', zIndex: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, color: 'var(--fg, #e8e2d0)', flex: '1 0 auto', minWidth: 180 }}>{statusText}</span>
        <button type="button" className={styles.canvasToolBtn} disabled={phase !== 'ready'} onClick={onConfirm}>
          Confirm
        </button>
        <button type="button" className={styles.canvasToolBtn} onClick={exit}>
          Cancel
        </button>
        {phase !== 'pick-pdf' && (
          <button type="button" className={styles.canvasToolBtn} onClick={() => {
            pickedPdfWorldRef.current = null;
            pickedPdfSheetPxRef.current = null;
            targetWorldRef.current = null;
            setPhase('pick-pdf');
            forceRender((n) => n + 1);
          }}>
            Reset pick
          </button>
        )}
      </div>
    </div>
  );
}
