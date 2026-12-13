// Thumbnail list used to pick an image from the selected dataset.
export default function ImageViewer({ images, selectedId, onSelect }) {
  return (
    <div className="card">
      <div className="card-heading"><span className="step-number">02</span><h3>Choose a frame</h3><span className="image-total">{images.length} TOTAL</span></div>
      <div className="thumbs">
        {images.map((img) => (
          <button key={img.id} type="button" className={`thumb ${img.id === selectedId ? 'active' : ''}`}
            onClick={() => onSelect(img.id)} aria-label={`Select image ${img.name}`} aria-pressed={img.id === selectedId}>
            <img src={img.original} alt="" loading="lazy" />
            <span>{img.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
