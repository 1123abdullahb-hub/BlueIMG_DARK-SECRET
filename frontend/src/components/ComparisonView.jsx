import { useState } from 'react';

// Three interactive modes: before/after slider, side-by-side, toggle. Plus a zoom control.
export default function ComparisonView({ original, enhanced, imageName }) {
  const [mode, setMode] = useState('slider');
  const [pos, setPos] = useState(50);
  const [showEnhanced, setShowEnhanced] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [filter, setFilter] = useState('none');
  const rotationScale = rotation % 180 === 0 ? 1 : 0.5625;
  const imageStyle = {
    transform: `rotate(${rotation}deg) scale(${zoom * rotationScale * (flipX ? -1 : 1)}, ${zoom * rotationScale * (flipY ? -1 : 1)})`,
    filter
  };
  const resetView = () => {
    setRotation(0);
    setFlipX(false);
    setFlipY(false);
    setZoom(1);
    setFilter('none');
  };

  return (
    <div className="card">
      <div className="comparison-heading">
        <div><p className="eyebrow">VISUAL COMPARISON <span className="heading-rule" /></p><h3>Before <span className="muted-heading">/</span> after</h3></div>
        <span className="image-label">{imageName}</span>
      </div>
      <div className="controls">
        {['slider', 'side', 'toggle'].map((m) => (
          <button key={m} type="button" className={mode === m ? 'active' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}>
            <span className="control-icon" aria-hidden="true">{m === 'slider' ? '⇆' : m === 'side' ? '◫' : '◐'}</span>
            {m === 'slider' ? 'Slider' : m === 'side' ? 'Side by side' : 'Toggle'}
          </button>
        ))}
        <label className="zoom-control">Zoom <strong>{zoom.toFixed(1)}×</strong><input aria-label="Zoom level" type="range" min="1" max="3" step="0.1" value={zoom} onChange={(e) => setZoom(+e.target.value)} /></label>
      </div>
      <div className="transform-controls" aria-label="Image view controls">
        <button type="button" aria-label="Rotate image counterclockwise" title="Rotate left" onClick={() => setRotation((value) => (value + 270) % 360)}>↶</button>
        <button type="button" aria-label="Rotate image clockwise" title="Rotate right" onClick={() => setRotation((value) => (value + 90) % 360)}>↷</button>
        <button type="button" aria-label="Flip image horizontally" aria-pressed={flipX} title="Flip horizontally" onClick={() => setFlipX((value) => !value)}>⇋ <span>Flip H</span></button>
        <button type="button" aria-label="Flip image vertically" aria-pressed={flipY} title="Flip vertically" onClick={() => setFlipY((value) => !value)}>⇅ <span>Flip V</span></button>
        <label className="filter-control">Preview filter
          <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Preview filter">
            <option value="none">Natural</option>
            <option value="saturate(1.22) contrast(1.06)">Color clarity</option>
            <option value="sepia(.16) saturate(1.18) brightness(1.04)">Warm tones</option>
            <option value="hue-rotate(12deg) saturate(1.14) brightness(1.04)">Aqua</option>
            <option value="saturate(1.45) contrast(1.08)">Vivid</option>
            <option value="contrast(1.2) brightness(1.05) saturate(1.08)">Dehaze preview</option>
            <option value="brightness(1.12) saturate(.9)">Low-light lift</option>
            <option value="sepia(.28) saturate(.88)">Vintage</option>
            <option value="grayscale(1)">Grayscale</option>
          </select>
        </label>
        <button type="button" className="reset-view" onClick={resetView}>Reset view</button>
      </div>

      {mode === 'slider' && (
        <>
          <div className="frame comparison-frame">
            <img src={enhanced} alt="Enhanced" style={imageStyle} />
            <img src={original} alt="Original" style={{ ...imageStyle, clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
            <div className="divider" style={{ left: `${pos}%` }} />
            <span className="tag left">ORIGINAL</span><span className="tag right">ENHANCED</span>
          </div>
          <label className="compare-slider-label"><span>Original</span><input aria-label="Comparison split position" className="full" type="range" min="0" max="100" value={pos} onChange={(e) => setPos(+e.target.value)} /><span>Enhanced</span></label>
        </>
      )}

      {mode === 'side' && (
        <div className="side">
          <div><div className="frame"><img src={original} alt={`${imageName} original`} style={imageStyle} /></div><p className="cap">01 <span>Original</span></p></div>
          <div><div className="frame"><img src={enhanced} alt={`${imageName} enhanced`} style={imageStyle} /></div><p className="cap">02 <span>Enhanced</span></p></div>
        </div>
      )}

      {mode === 'toggle' && (
        <>
          <div className="frame comparison-frame"><img src={showEnhanced ? enhanced : original} alt={`${imageName} ${showEnhanced ? 'enhanced' : 'original'}`} style={imageStyle} /></div>
          <button type="button" className="toggle-image" onClick={() => setShowEnhanced(!showEnhanced)}>
            <span className="status-dot" /> Showing {showEnhanced ? 'enhanced result' : 'original image'} <span aria-hidden="true">↻</span>
          </button>
        </>
      )}
    </div>
  );
}
