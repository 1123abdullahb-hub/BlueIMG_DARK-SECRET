// Loads dataset / image / technique data produced by the backend (backend/public/data.json).
export async function fetchDatasets() {
  const res = await fetch('/api/datasets');
  if (!res.ok) throw new Error('Could not load data. Did you run the processing step?');
  return (await res.json()).datasets;
}
