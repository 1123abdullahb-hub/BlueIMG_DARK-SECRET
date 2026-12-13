import { useRef, useState } from 'react';

const MAX_FILES_PER_REQUEST = 12;
const MAX_FILES_PER_SELECTION = 60;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const IMAGE_EXTENSION = /\.(jpe?g|png|webp|bmp|tiff?|gif)$/i;

export default function DatasetSelector({ datasets, selected, onSelect, onImport }) {
  const folderInput = useRef(null);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const chooseFolder = (fileList) => {
    const allFiles = Array.from(fileList);
    const imageFiles = allFiles.filter((file) => IMAGE_EXTENSION.test(file.name));
    const oversized = imageFiles.filter((file) => file.size > MAX_FILE_BYTES);
    const valid = imageFiles.filter((file) => file.size <= MAX_FILE_BYTES);
    const skipped = allFiles.length - imageFiles.length + oversized.length;
    setFiles(valid);
    setError(valid.length > MAX_FILES_PER_SELECTION
      ? `This folder has ${valid.length} supported images. Choose a folder with ${MAX_FILES_PER_SELECTION} or fewer.`
      : '');
    setNotice(skipped ? `${skipped} non-image or oversized file${skipped === 1 ? '' : 's'} will be skipped.` : '');
  };

  const importFolder = async () => {
    if (!files.length || files.length > MAX_FILES_PER_SELECTION) return;
    setBusy(true);
    setError('');
    let completed = [];
    let techniques = [];
    try {
      const methodResponse = await fetch('/api/upload-techniques');
      const methodPayload = await methodResponse.json();
      if (!methodResponse.ok) throw new Error(methodPayload.error || 'Could not load enhancement methods.');
      techniques = methodPayload.techniques;
      const batches = [];
      for (let start = 0; start < files.length; start += MAX_FILES_PER_REQUEST) {
        batches.push(files.slice(start, start + MAX_FILES_PER_REQUEST));
      }

      for (const [index, batch] of batches.entries()) {
        setProgress(`Processing folder · batch ${index + 1}/${batches.length}`);
        const formData = new FormData();
        batch.forEach((file) => formData.append('images', file, file.name));
        formData.append('techniques', JSON.stringify(techniques.map((technique) => technique.id)));
        const response = await fetch('/api/uploads', { method: 'POST', body: formData });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'The dataset folder could not be processed.');
        completed = [...completed, ...payload.images];
        techniques = payload.techniques;
      }

      setFiles([]);
      setNotice('');
      onImport({
        id: `uploaded-${crypto.randomUUID()}`,
        name: `Uploaded folder · ${completed.length} images`,
        source: 'uploaded',
        description: 'Images imported from your folder and enhanced for comparison in this workspace.',
        problems: [],
        techniques,
        images: completed
      });
    } catch (importError) {
      if (completed.length && techniques.length) {
        setFiles([]);
        setNotice(`Imported ${completed.length} image${completed.length === 1 ? '' : 's'} before the next batch failed.`);
        onImport({
          id: `uploaded-${crypto.randomUUID()}`,
          name: `Uploaded folder · ${completed.length} images`,
          source: 'uploaded',
          description: 'Partially imported folder. Images shown here are available for comparison in this workspace.',
          problems: [],
          techniques,
          images: completed
        });
        setError(importError.message);
      } else {
        setError(importError.message);
      }
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const isUploaded = selected.source === 'uploaded';
  const sourceLabel = isUploaded ? 'YOUR FOLDER' : 'UODD DATASET';
  const selectedFileNames = files.slice(0, 2).map((file) => file.webkitRelativePath || file.name).join(', ');
  const remainingFiles = Math.max(0, files.length - 2);

  return (
    <div className="card dataset-card">
      <div className="card-heading"><span className="step-number">01</span><h3>Image dataset</h3></div>
      <select aria-label="Select dataset" value={selected.id} onChange={(event) => onSelect(event.target.value)} disabled={busy}>
        {datasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}
      </select>
      <div className="source-row">
        <span className={`badge ${isUploaded ? 'uploaded' : 'real'}`}><span className="badge-dot" />{sourceLabel}</span>
        {!isUploaded && selected.sourceUrl && <a className="source-link" href={selected.sourceUrl} target="_blank" rel="noreferrer">Dataset source <span aria-hidden="true">↗</span></a>}
      </div>

      {!isUploaded && <p className="dataset-description">{selected.description}</p>}
      {isUploaded && <p className="dataset-description">{selected.description} Temporary files are removed by the server after 24 hours.</p>}

      {!isUploaded && (
        <div className="dataset-folder-import">
          <input ref={folderInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp,image/bmp,image/tiff,image/gif"
            multiple webkitdirectory="" directory="" aria-label="Choose an image dataset folder"
            onChange={(event) => { chooseFolder(event.target.files); event.target.value = ''; }} />
          <button type="button" className="dataset-import-button" onClick={() => folderInput.current?.click()} disabled={busy}>
            <span aria-hidden="true">＋</span> Import dataset folder
          </button>
          <p>Load your own image collection into this workspace.</p>
        </div>
      )}

      {files.length > 0 && (
        <div className="dataset-import-selection">
          <strong>{files.length} image{files.length === 1 ? '' : 's'} selected</strong>
          <span>{selectedFileNames}{remainingFiles > 0 ? ` and ${remainingFiles} more` : ''}</span>
          <div>
            <button type="button" className="dataset-import-cancel" onClick={() => { setFiles([]); setError(''); setNotice(''); }} disabled={busy}>Cancel</button>
            <button type="button" className="dataset-import-confirm" onClick={importFolder} disabled={busy || files.length > MAX_FILES_PER_SELECTION}>
              {busy ? progress || 'Processing…' : 'Process & use folder'}
            </button>
          </div>
        </div>
      )}

      {notice && <p className="dataset-import-message" role="status">{notice}</p>}
      {error && <p className="dataset-import-error" role="alert">{error}</p>}

      {!isUploaded && (
        <div className="problem-list">
          <p className="mini-label">VISUAL CHALLENGES</p>
          <ul>{selected.problems.map((problem) => <li key={problem}><span className="challenge-dot" />{problem}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
