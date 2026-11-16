// Private dev-server harness for reviewing a stage package (not part of the site build).
// URL params: pkg (manifest URL), overlay, color, budget, mode=stills, bare=1 (stage only).
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GuidedModelStage } from '../../src/portfolio/stage/GuidedModelStage';
import type { StageRenderer } from '../../src/portfolio/stage/StageRenderer';
import type { StageColorMode } from '../../src/portfolio/stage/manifest';

const params = new URLSearchParams(location.search);
const manifestUrl = params.get('pkg') ?? '/_PRIVATE/stage-packages/ski-base-capture/manifest.json';

declare global {
  interface Window {
    __stage: { renderer: StageRenderer | null; stats: unknown[] };
  }
}
window.__stage = { renderer: null, stats: [] };

function Review() {
  const [overlay, setOverlay] = useState(params.get('overlay') ?? undefined);
  const [color, setColor] = useState<StageColorMode | undefined>((params.get('color') as StageColorMode) ?? undefined);
  const [budget, setBudget] = useState<'compact' | 'full' | undefined>((params.get('budget') as 'compact' | 'full') ?? undefined);
  const [stills, setStills] = useState(params.get('mode') === 'stills');
  const [stats, setStats] = useState('');
  const bare = params.get('bare') === '1';
  const stage = (
    <GuidedModelStage
      key={`${overlay}-${budget}-${stills}`}
      manifestUrl={manifestUrl}
      label="Point cloud compared with a registered overlay"
      overlayId={overlay}
      colorMode={color}
      budget={budget}
      mode={stills ? 'stills' : 'auto'}
      onRenderer={(r) => {
        window.__stage.renderer = r;
      }}
      onStats={(s) => {
        window.__stage.stats.push(s);
        setStats(JSON.stringify(s));
      }}
    />
  );
  if (bare) return <div style={{ padding: 16 }}>{stage}</div>;
  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', padding: 16, font: '13px system-ui', display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <b>Private stage review</b>
        <select value={overlay ?? ''} onChange={(e) => setOverlay(e.target.value || undefined)}>
          <option value="">default overlay</option>
          <option value="pdf-ortho">pdf-ortho</option>
          <option value="pdf-linework">pdf-linework</option>
          <option value="image-geotiff">image-geotiff</option>
        </select>
        <select value={color ?? ''} onChange={(e) => setColor((e.target.value || undefined) as StageColorMode)}>
          <option value="">manifest color</option>
          <option value="rgb">rgb</option>
          <option value="class">class</option>
        </select>
        <select value={budget ?? ''} onChange={(e) => setBudget((e.target.value || undefined) as 'compact' | 'full')}>
          <option value="">auto budget</option>
          <option value="compact">compact</option>
          <option value="full">full</option>
        </select>
        <label>
          <input type="checkbox" checked={stills} onChange={(e) => setStills(e.target.checked)} /> stills fallback
        </label>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', gap: 24 }}>
        {stage}
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11 }}>{stats}</pre>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Review />
  </StrictMode>,
);
