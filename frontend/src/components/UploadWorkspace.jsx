import { useEffect, useRef, useState } from 'react';
import ComparisonView from './ComparisonView.jsx';

const MAX_FILES_PER_REQUEST = 12;
const MAX_FILES_PER_SELECTION = 60;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const IMAGE_EXTENSION = /\.(jpe?g|png|webp|bmp|tiff?|gif)$/i;
const PRESETS = {
  recommended: ['wb_clahe', 'stretch_gamma', 'fusion'],
  color: ['wb', 'wb_gamma_denoise', 'wb_clahe']
};

export default function UploadWorkspace() {
  const fileInput = useRef(null);
  const folderInput = useRef(null);
  const [files, setFiles] = useState([]);
  const [images, setImages] = useState([]);
  const [techniques, setTechniques] = useState([]);
  const [selectedTechniqueIds, setSelectedTechniqueIds] = useState(PRESETS.recommended);
  const [selectedImageId, setSelectedImageId] = useState(null);
  const [selectedTechniqueId, setSelectedTechniqueId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/upload-techniques')
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Could not load enhancement methods.');
        return payload.techniques;
      })
      .then((list) => {
        if (!active) return;
        setTechniques(list);
        setSelectedTechniqueIds((current) => current.filter((id) => list.some((item) => item.id === id)));
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      });
    return () => { active = false; };
  }, []);

  const chooseFiles = (fileList) => {
    const allFiles = Array.from(fileList);
    const imageFiles = allFiles.filter((file) => IMAGE_EXTENSION.test(file.name));
    const skipped = allFiles.length - imageFiles.length;
    const oversized = imageFiles.filter((file) => file.size > MAX_FILE_BYTES);
    const valid = imageFiles.filter((file) => file.size <= MAX_FILE_BYTES);
    setFiles(valid);
    setError(valid.length > MAX_FILES_PER_SELECTION
      ? `This selection contains ${valid.length} images. Select no more than ${MAX_FILES_PER_SELECTION} at a time.`
      : '');
    setNotice([
      skipped ? `${skipped} non-image file${skipped === 1 ? '' : 's'} skipped.` : '',
      oversized.length ? `${oversized.length} image${oversized.length === 1 ? '' : 's'} over 5 MB skipped.` : ''
    ].filter(Boolean).join(' '));
  };

  const toggleTechnique = (id) => {
    setSelectedTechniqueIds((current) => (
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    ));
    setError('');
  };

  const selectPreset = (preset) => {
    if (preset === 'all') {
      setSelectedTechniqueIds(techniques.map((technique) => technique.id));
    } else {
      setSelectedTechniqueIds(PRESETS[preset].filter((id) => techniques.some((item) => item.id === id)));
    }
    setError('');
  };

  const uploadImages = async () => {
    if (!files.length) {
      setError('Choose one or more images before starting the analysis.');
      return;
    }
    if (files.length > MAX_FILES_PER_SELECTION) {
      setError(`This selection contains ${files.length} images. Select no more than ${MAX_FILES_PER_SELECTION} at a time.`);
      return;
    }
    if (!selectedTechniqueIds.length) {
      setError('Choose at least one enhancement method to run.');
      return;
    }

    setBusy(true);
    setError('');
    const batches = [];
    for (let start = 0; start < files.length; start += MAX_FILES_PER_REQUEST) {
      batches.push(files.slice(start, start + MAX_FILES_PER_REQUEST));
    }
    let completed = 0;
    let methodsRun = [];
    try {
      for (const [index, batch] of batches.entries()) {
        setProgress(`Analyzing batch ${index + 1} of ${batches.length}…`);
        const formData = new FormData();
        batch.forEach((file) => formData.append('images', file, file.name));
        formData.append('techniques', JSON.stringify(selectedTechniqueIds));
        const response = await fetch('/api/uploads', { method: 'POST', body: formData });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'The upload could not be processed.');
        methodsRun = payload.techniques;
        setImages((current) => [...current, ...payload.images]);
        setTechniques((current) => [
          ...current,
          ...payload.techniques.filter((item) => !current.some((existing) => existing.id === item.id))
        ]);
        if (index === 0) {
          setSelectedImageId(payload.images[0].id);
          setSelectedTechniqueId(payload.techniques[0].id);
        }
        completed += payload.images.length;
      }
      setFiles([]);
      setNotice(`${completed} image${completed === 1 ? '' : 's'} analyzed with ${methodsRun.length} selected method${methodsRun.length === 1 ? '' : 's'}. Results are kept temporarily.`);
    } catch (uploadError) {
      setError(completed
        ? `${uploadError.message} ${completed} image${completed === 1 ? ' was' : 's were'} already analyzed; those results are available below.`
        : uploadError.message);
      setNotice('');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const selectedImage = images.find((image) => image.id === selectedImageId);
  const imageTechniques = selectedImage
    ? techniques.filter((technique) => Object.hasOwn(selectedImage.results, technique.id))
    : [];
  const selectedTechnique = imageTechniques.find((technique) => technique.id === selectedTechniqueId) || imageTechniques[0];
  const result = selectedTechnique ? selectedImage?.results[selectedTechnique.id] : null;
  const selectedFilesLabel = files.slice(0, 3).map((file) => file.webkitRelativePath || file.name).join(', ');
  const remainingFiles = Math.max(0, files.length - 3);
  const analysisButtonLabel = files.length
    ? `Analyze ${files.length} photo${files.length === 1 ? '' : 's'} · ${selectedTechniqueIds.length} method${selectedTechniqueIds.length === 1 ? '' : 's'}`
    : 'Choose photos to analyze';

  return (
    <section className="upload-workspace" id="upload">
      <div className="upload-section-heading">
        <div>
          <p className="eyebrow">YOUR IMAGE, YOUR WORKFLOW <span className="heading-rule" /></p>
          <h2>Upload &amp; Analyze</h2>
          <p>Choose your photos, pick the enhancement methods you want, then compare the results with per-image quality measurements.</p>
        </div>
        <span className="upload-local-badge"><span className="status-dot" /> PRIVATE LOCAL PROCESSING</span>
      </div>

      <div className="upload-flow">
        <section className="upload-step" aria-labelledby="upload-step-title">
          <div className="upload-step-heading">
            <span className="step-number">01</span>
            <div><h3 id="upload-step-title">Add your images</h3><p>Choose individual photos or a whole folder.</p></div>
          </div>
          <div className={`upload-dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
            onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFiles(event.dataTransfer.files); }}>
            <input ref={fileInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp,image/bmp,image/tiff,image/gif" multiple
              onChange={(event) => { chooseFiles(event.target.files); event.target.value = ''; }} />
            <input ref={folderInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp,image/bmp,image/tiff,image/gif"
              multiple webkitdirectory="" directory=""
              onChange={(event) => { chooseFiles(event.target.files); event.target.value = ''; }} />
            <span className="upload-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none"><path d="M16 21V5m0 0-6 6m6-6 6 6M6 19v7h20v-7" /></svg>
            </span>
            <div className="upload-instructions">
              <strong>Drop photos here to begin</strong>
              <span>or browse from your device</span>
            </div>
            <div className="upload-actions">
              <button type="button" className="secondary-button" onClick={() => folderInput.current?.click()} disabled={busy}>Choose folder</button>
              <button type="button" className="secondary-button" onClick={() => fileInput.current?.click()} disabled={busy}>Browse photos</button>
            </div>
            <p className="upload-limits">JPG, PNG, WebP, BMP, TIFF, GIF · {MAX_FILES_PER_SELECTION} photos max · 5 MB each</p>
          </div>
          {files.length > 0 && (
            <div className="upload-selection">
              <div><strong>{files.length} photo{files.length === 1 ? '' : 's'} ready</strong><span>{selectedFilesLabel}{remainingFiles > 0 ? ` and ${remainingFiles} more` : ''}</span></div>
              <button type="button" className="secondary-button" onClick={() => { setFiles([]); setNotice(''); }} disabled={busy}>Clear selection</button>
            </div>
          )}
        </section>

        <section className="method-picker" aria-labelledby="method-picker-title">
          <div className="upload-step-heading">
            <span className="step-number">02</span>
            <div><h3 id="method-picker-title">Choose what to enhance</h3><p>Only selected methods will be run on your images.</p></div>
          </div>
          <div className="method-presets" aria-label="Enhancement presets">
            <button type="button" onClick={() => selectPreset('recommended')} disabled={busy}>Recommended set</button>
            <button type="button" onClick={() => selectPreset('color')} disabled={busy}>Color correction</button>
            <button type="button" onClick={() => selectPreset('all')} disabled={busy}>All methods</button>
          </div>
          {techniques.length ? (
            <div className="method-options">
              {techniques.map((technique, index) => {
                const checked = selectedTechniqueIds.includes(technique.id);
                return (
                  <label key={technique.id} className={`method-option ${checked ? 'selected' : ''}`}>
                    <input type="checkbox" checked={checked} onChange={() => toggleTechnique(technique.id)} disabled={busy} />
                    <span className="method-option-number">0{index + 1}</span>
                    <span className="method-option-copy"><strong>{technique.name}</strong><small>{technique.description}</small></span>
                    <span className="method-option-check" aria-hidden="true">{checked ? '✓' : '+'}</span>
                  </label>
                );
              })}
            </div>
          ) : <p className="methods-loading">Loading enhancement methods…</p>}
          <div className="method-picker-footer">
            <span>{selectedTechniqueIds.length} of {techniques.length} methods selected</span>
            <span>Metrics calculated for each result</span>
          </div>
          {!selectedTechniqueIds.length && <p className="method-empty" role="status">Choose at least one method to enable analysis.</p>}
        </section>
      </div>

      <div className="analyze-bar">
        <div><span className="analyze-indicator" /><span><strong>Ready to analyze</strong><small>Original image is kept unchanged; results are created as separate previews.</small></span></div>
        <button type="button" className="primary-button analyze-button" onClick={uploadImages}
          disabled={busy || !techniques.length || !files.length || !selectedTechniqueIds.length || files.length > MAX_FILES_PER_SELECTION}>
          {busy ? progress || 'Analyzing…' : analysisButtonLabel}
        </button>
      </div>
      {error && <p className="upload-feedback error" role="alert">{error}</p>}
      {notice && <p className="upload-feedback notice" role="status">{notice}</p>}

      {images.length > 0 && (
        <div className="uploaded-results">
          <div className="uploaded-gallery">
            <div className="uploaded-gallery-heading"><h3>Analysis results</h3><span>{images.length} PROCESSED</span></div>
            <div className="uploaded-thumbs">
              {images.map((image) => (
                <button key={image.id} type="button" className={`uploaded-thumb ${selectedImageId === image.id ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedImageId(image.id);
                    setSelectedTechniqueId(Object.keys(image.results)[0]);
                  }} aria-pressed={selectedImageId === image.id}>
                  <img src={image.original} alt="" loading="lazy" />
                  <span>{image.name}</span>
                </button>
              ))}
            </div>
          </div>

          {selectedImage && selectedTechnique && result && (
            <div className="uploaded-analysis">
              <div className="section-heading">
                <div><p className="eyebrow">UPLOADED FRAME <span className="heading-rule" /></p><h2>Image comparison</h2></div>
                <span className="frame-id">{selectedImage.name}</span>
              </div>
              <div className="method-panel">
                <div className="method-header">
                  <div><span className="step-number">03</span><span><strong>Processed methods</strong><small>Choose a result to compare with the original</small></span></div>
                  <span className="method-count">{imageTechniques.length} METHODS</span>
                </div>
                <div className="tabs" role="tablist" aria-label="Uploaded image enhancement methods">
                  {imageTechniques.map((technique, index) => (
                    <button key={technique.id} type="button" role="tab" aria-selected={technique.id === selectedTechnique.id}
                      className={technique.id === selectedTechnique.id ? 'active' : ''}
                      onClick={() => setSelectedTechniqueId(technique.id)}>
                      <span className="tab-index">0{index + 1}</span>{technique.name}
                    </button>
                  ))}
                </div>
              </div>
              <ComparisonView original={selectedImage.original} enhanced={result.url} imageName={selectedImage.name} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
