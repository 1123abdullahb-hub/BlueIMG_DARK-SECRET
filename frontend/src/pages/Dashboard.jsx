import { useEffect, useState } from 'react';
import { fetchDatasets } from '../data/imageData.js';
import DatasetSelector from '../components/DatasetSelector.jsx';
import ImageViewer from '../components/ImageViewer.jsx';
import ComparisonView from '../components/ComparisonView.jsx';
import UploadWorkspace from '../components/UploadWorkspace.jsx';

export default function Dashboard() {
  const [datasets, setDatasets] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [dsId, setDsId] = useState(null);
  const [imgId, setImgId] = useState(null);
  const [techId, setTechId] = useState(null);

  useEffect(() => {
    fetchDatasets()
      .then((list) => {
        if (!list.length) throw new Error('No datasets are available. Add images to a dataset folder and run the processing step.');
        setDatasets(list);
        selectDataset(list, list[0].id);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const selectDataset = (list, id) => {
    const ds = list.find((item) => item.id === id);
    if (!ds?.images.length || !ds.techniques.length) {
      setError(`The ${ds?.name || 'selected'} dataset has no processed images. Run the server processing step.`);
      return;
    }
    setError('');
    setDsId(id);
    setImgId(ds.images[0].id);
    setTechId(ds.techniques[0].id);
  };

  const importDataset = (customDataset) => {
    const updatedDatasets = [...datasets, customDataset];
    setDatasets(updatedDatasets);
    selectDataset(updatedDatasets, customDataset.id);
  };

  if (error) return <main className="page-state"><p className="error">{error}</p></main>;
  const dataset = datasets.find((item) => item.id === dsId);
  if (loading || !dataset) return <main className="page-state"><p className="center">{loading ? 'Preparing the image workspace…' : 'Loading dataset…'}</p></main>;
  const image = dataset.images.find((item) => item.id === imgId) || dataset.images[0];
  const technique = dataset.techniques.find((item) => item.id === techId);
  const result = image.results[techId];
  if (!technique || !result) return <main className="page-state"><p className="error">The selected enhancement result is missing. Reprocess the dataset to rebuild the analysis.</p></main>;
  const totalImages = datasets.reduce((total, item) => total + item.images.length, 0);

  return (
    <main id="top">
      <section className="intro" id="workspace">
        <div className="intro-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> BLUEIMJ · UNDERWATER IMAGE STUDIO</p>
          <h1>Uncover the <span>dark secrets</span> beneath the surface.</h1>
          <p className="intro-text">Search the deep, reveal hidden details, and bring every underwater image into focus.</p>
          <a className="intro-action" href="#upload">Upload &amp; Analyze <span aria-hidden="true">↗</span></a>
        </div>
        <div className="intro-visual" aria-hidden="true">
          <svg className="ocean-scene" viewBox="0 0 620 360" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="ocean-water" x1="310" y1="0" x2="310" y2="360" gradientUnits="userSpaceOnUse">
                <stop stopColor="#49A99A" stopOpacity=".78" />
                <stop offset=".48" stopColor="#147887" stopOpacity=".7" />
                <stop offset="1" stopColor="#073B50" stopOpacity=".98" />
              </linearGradient>
              <linearGradient id="ocean-floor" x1="310" y1="271" x2="310" y2="360" gradientUnits="userSpaceOnUse">
                <stop stopColor="#C5C692" stopOpacity=".52" />
                <stop offset="1" stopColor="#546F62" stopOpacity=".2" />
              </linearGradient>
              <radialGradient id="ocean-glow" cx="0" cy="0" r="1" gradientTransform="matrix(0 252 -247 0 308 3)" gradientUnits="userSpaceOnUse">
                <stop stopColor="#B9F5D6" stopOpacity=".42" />
                <stop offset="1" stopColor="#70D6C1" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="fish-silver" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#E1F7D5" />
                <stop offset="1" stopColor="#60BBAA" />
              </linearGradient>
              <linearGradient id="fish-gold" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#F4D59A" />
                <stop offset="1" stopColor="#C98A62" />
              </linearGradient>
              <filter id="scene-soft-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="13" />
              </filter>
            </defs>
            <rect width="620" height="360" fill="url(#ocean-water)" />
            <rect width="620" height="360" fill="url(#ocean-glow)" />
            <g className="sun-rays" opacity=".3">
              <path d="M167 0h38L302 270h-74L167 0Z" fill="#CCFFE2" fillOpacity=".15" />
              <path d="M257 0h24l89 255h-45L257 0Z" fill="#D7FFE6" fillOpacity=".2" />
              <path d="M335 0h17l71 240h-34L335 0Z" fill="#C5FFE5" fillOpacity=".13" />
              <path d="M414 0h12l52 228h-26L414 0Z" fill="#C5FFE5" fillOpacity=".1" />
            </g>
            <g className="water-caustics" opacity=".23" stroke="#C9F7D6" strokeWidth="1.5">
              <path d="M47 215c42-19 73-16 105 0s58 19 93 1" />
              <path d="M389 204c39-17 69-17 104 1s57 19 83 7" />
              <path d="M285 241c26-10 48-10 72 0" />
            </g>
            <g fill="#D8FFF0">
              <circle cx="158" cy="73" r="2" opacity=".52" />
              <circle cx="220" cy="119" r="1.5" opacity=".46" />
              <circle cx="382" cy="91" r="2" opacity=".54" />
              <circle cx="474" cy="151" r="1.5" opacity=".44" />
              <circle cx="352" cy="54" r="1" opacity=".48" />
              <circle cx="126" cy="164" r="1" opacity=".38" />
              <circle cx="536" cy="94" r="2" opacity=".38" />
            </g>
            <path d="M0 292c86-28 165-17 245-2 91 17 166-14 239-7 54 5 97 24 136 31v46H0v-68Z" fill="url(#ocean-floor)" />
            <path d="M0 317c97-21 169-2 256 6 92 8 164-12 251-7 45 3 81 14 113 18" stroke="#E4D9A6" strokeOpacity=".2" strokeWidth="2" />
            <g className="reef-silhouette" opacity=".84">
              <path d="M11 322c18-23 13-54 31-73 1 23 10 34 8 57 9-30 22-38 35-49-9 24-7 46-17 67l42 9H0l11-11Z" fill="#24695E" />
              <path d="M548 336c-5-26 1-52 15-74 5 19 5 36 3 53 9-28 22-40 37-54-8 22-7 46-20 67l37 8H526l22 0Z" fill="#1C615C" />
              <path d="M78 335c11-19 9-38 20-55 4 20 3 37-3 55 18-21 22-36 38-48-4 18-1 35-13 51l37 7H56l22-10Z" fill="#34775E" />
              <path d="M470 336c8-20 8-38 17-57 5 19 5 38 0 57 15-18 25-32 40-43-5 18-3 34-15 49l28 8h-94l24-14Z" fill="#31735E" />
            </g>
            <g className="coral-silhouette" opacity=".76">
              <path d="M100 332v-30m0 14-13-12m13 5 11-15m-11 20 16 1m-28 23 1-18m-1 8-9-9m262 17v-39m0 19-14-13m14 4 13-17m-13 26 18 2m181 13v-33m0 15-12-11m12 6 12-15m-12 22 17-1" stroke="#84AF79" strokeWidth="3" strokeLinecap="round" />
              <circle cx="88" cy="302" r="6" fill="#D98869" /><circle cx="110" cy="300" r="5" fill="#E5B271" />
              <circle cx="334" cy="294" r="6" fill="#E3A47E" /><circle cx="359" cy="291" r="5" fill="#D8C27B" />
              <circle cx="542" cy="305" r="5" fill="#E1A079" /><circle cx="565" cy="302" r="6" fill="#D9C17A" />
            </g>
            <g className="fish-school" opacity=".38" fill="#D5F5D7">
              <path d="M218 100c13-9 25-9 37 0l11-8v17l-11-8c-12 9-24 9-37 0l-8 7V93l8 7Z" />
              <path d="M253 126c10-7 19-7 28 0l9-6v13l-9-6c-9 7-18 7-28 0l-7 5v-11l7 5Z" />
              <path d="M190 132c8-6 15-6 23 0l8-5v11l-8-5c-8 6-15 6-23 0l-6 4v-9l6 4Z" />
            </g>
            <g className="hero-fish fish-large">
              <path d="M307 163c25-26 67-35 104-17 17 8 29 20 38 34-12 18-26 31-45 38-38 13-77 1-97-23l-24 19 4-35-4-34 24 18Z" fill="url(#fish-silver)" />
              <path d="M355 153c18-14 40-20 63-14-10 8-16 18-18 29-15-9-29-13-45-15Z" fill="#D4F1CF" fillOpacity=".7" />
              <path d="M342 202c20 8 40 7 59 0-13 17-29 26-48 27-4-10-7-18-11-27Z" fill="#4B9D91" fillOpacity=".7" />
              <path d="M333 179c27-9 58-7 87 5" stroke="#6CAFA0" strokeOpacity=".62" strokeWidth="2" />
              <path d="M364 157c9 7 13 14 15 23" stroke="#6CAFA0" strokeOpacity=".45" strokeWidth="2" />
              <circle cx="419" cy="171" r="4.3" fill="#123E4C" />
              <circle cx="420.2" cy="169.8" r="1.25" fill="#EFFFE9" />
              <path d="M303 179c-6 2-10 1-14-2" stroke="#397F7A" strokeWidth="2" strokeLinecap="round" />
            </g>
            <g className="hero-fish fish-small">
              <path d="M461 119c13-14 35-19 54-10 9 4 15 10 20 18-6 9-14 16-23 19-20 7-40 1-50-12l-13 10 2-18-2-17 12 10Z" fill="url(#fish-gold)" />
              <path d="M494 119c8 2 14 6 20 12" stroke="#FBE8BF" strokeOpacity=".7" strokeWidth="2" />
              <circle cx="520" cy="121" r="2.5" fill="#123E4C" /><circle cx="520.7" cy="120.3" r=".7" fill="#FFFCE9" />
            </g>
            <g className="distant-fish" fill="#C4E9D1" opacity=".72">
              <path d="M111 111c8-6 15-6 23 0l8-5v11l-8-5c-8 6-15 6-23 0l-6 4v-9l6 4Z" />
              <path d="M137 142c6-5 12-5 18 0l6-4v8l-6-4c-6 5-12 5-18 0l-5 3v-6l5 3Z" />
            </g>
            <g fill="#CCF7DE" opacity=".48">
              <circle cx="444" cy="251" r="2" /><circle cx="464" cy="273" r="1.5" />
              <circle cx="284" cy="266" r="1.5" /><circle cx="521" cy="218" r="1.8" />
            </g>
          </svg>
          <span className="visual-coordinate">BLUEIMJ REEF<br />TROPICAL WATERS</span>
          <span className="visual-depth">REEF / 24 M</span>
        </div>
      </section>

      <section className="overview-strip" aria-label="Workspace overview">
        <div className="overview-stat"><span className="stat-icon">◈</span><span><strong>{datasets.length}</strong><small>DATASETS LOADED</small></span></div>
        <div className="overview-stat"><span className="stat-icon">▧</span><span><strong>{totalImages}</strong><small>FRAMES PROCESSED</small></span></div>
        <div className="overview-stat"><span className="stat-icon">⌁</span><span><strong>{dataset.techniques.length}</strong><small>METHODS AVAILABLE</small></span></div>
        <div className="overview-note"><span className="status-dot" /> Select a frame to inspect its measured results</div>
      </section>

      <div className="workspace-grid">
        <aside className="sidebar">
          <div id="dataset-panel">
            <DatasetSelector datasets={datasets} selected={dataset} onSelect={(id) => selectDataset(datasets, id)} onImport={importDataset} />
          </div>
          <ImageViewer images={dataset.images} selectedId={image.id} onSelect={setImgId} />
        </aside>

        <section className="analysis-column" id="analysis-panel">
          <div className="section-heading">
            <div><p className="eyebrow">FRAME INSPECTION <span className="heading-rule" /></p><h2>Image comparison</h2></div>
            <span className="frame-id">{image.name} <i>·</i> {image.id}</span>
          </div>
          <div className="method-panel">
            <div className="method-header">
              <div><span className="step-number">03</span><span><strong>Enhancement method</strong><small>Choose a processing pipeline to compare</small></span></div>
              <span className="method-count">{dataset.techniques.length} METHODS</span>
            </div>
            <div className="tabs" role="tablist" aria-label="Enhancement methods">
              {dataset.techniques.map((item, index) => (
                <button key={item.id} type="button" role="tab" aria-selected={item.id === techId}
                  className={item.id === techId ? 'active' : ''} onClick={() => setTechId(item.id)}>
                  <span className="tab-index">0{index + 1}</span>{item.name}
                </button>
              ))}
            </div>
          </div>
          <ComparisonView original={image.original} enhanced={result.url} imageName={image.name} />
        </section>
      </div>
      <UploadWorkspace />
    </main>
  );
}
