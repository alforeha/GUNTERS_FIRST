import { useRef, useState } from 'react';
import { useAppStore } from '../../state/store';
import { setExaggeration, setSun } from '../importController';
import { downloadPresentationView, loadPresentationViewFile } from '../presentationController';
import styles from '../App.module.css';

export function TopSection({ onOpenClick }: { onOpenClick: () => void }) {
  const exaggeration = useAppStore((s) => s.exaggeration);
  const sunAzimuth = useAppStore((s) => s.sunAzimuth);
  const sunAltitude = useAppStore((s) => s.sunAltitude);
  const hasContent = useAppStore((s) =>
    s.surfaces.length + s.dxfs.length + s.geotiffs.length + s.pdfSheets.length + s.pointClouds.length > 0,
  );
  const presetInput = useRef<HTMLInputElement>(null);
  const [viewMessage, setViewMessage] = useState('');

  const saveView = () => {
    const name = window.prompt('Name this presentation view', 'Presentation view');
    if (name === null) return;
    try {
      const fileName = downloadPresentationView(name);
      setViewMessage(`Saved ${fileName}. Keep this private; it may contain source names, coordinates, and annotations.`);
    } catch (error) {
      setViewMessage(error instanceof Error ? error.message : 'Could not save this view.');
    }
  };

  return (
    <div className={styles.topSection}>
      <div className={styles.topRow}>
        <button type="button" className={styles.actionBtn} onClick={onOpenClick}>
          Open...
        </button>
      </div>
      <div className={styles.topRow}>
        <button type="button" className={styles.actionBtn} onClick={saveView} disabled={!hasContent}>
          Save view
        </button>
        <button type="button" className={styles.actionBtn} onClick={() => presetInput.current?.click()}>
          Load view...
        </button>
        <input
          ref={presetInput}
          type="file"
          accept=".json,.gunters-view.json,application/json"
          hidden
          aria-label="Load presentation view"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            try {
              const name = await loadPresentationViewFile(file);
              setViewMessage(`Restored “${name}”.`);
            } catch (error) {
              setViewMessage(error instanceof Error ? error.message : 'Could not load this view.');
            }
          }}
        />
      </div>
      {viewMessage && <div className={styles.viewPresetStatus} role="status">{viewMessage}</div>}
      <div className={styles.sliderRow}>
        <label className={styles.sliderLabel} title="Vertical exaggeration (Z scale)">
          VE {exaggeration.toFixed(1)}x
          <input
            type="range"
            min={1}
            max={10}
            step={0.5}
            value={exaggeration}
            onChange={(ev) => setExaggeration(Number(ev.target.value))}
          />
        </label>
        <label className={styles.sliderLabel} title="Sun altitude">
          Sun {sunAltitude.toFixed(0)} deg
          <input
            type="range"
            min={5}
            max={85}
            step={1}
            value={sunAltitude}
            onChange={(ev) => setSun(sunAzimuth, Number(ev.target.value))}
          />
        </label>
        <label className={styles.sliderLabel} title="Sun azimuth">
          Az {sunAzimuth.toFixed(0)} deg
          <input
            type="range"
            min={0}
            max={360}
            step={5}
            value={sunAzimuth}
            onChange={(ev) => setSun(Number(ev.target.value), sunAltitude)}
          />
        </label>
      </div>
    </div>
  );
}
