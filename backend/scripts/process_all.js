// Reads images from backend/datasets/<NAME>/, applies the enhancement techniques and writes
// backend/public/images/** plus backend/public/data.json (used by the React app).
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { DATASETS } = require('../config');
const { TECHNIQUES } = require('../enhance');
const { generate } = require('../samples');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'public', 'images');
const MAX_IMAGES = +process.env.MAX_IMAGES || 12;
const list = (d) => fs.readdirSync(d).filter((f) => /\.(jpe?g|png|bmp)$/i.test(f)).sort().slice(0, MAX_IMAGES);

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  const result = [];
  for (const ds of DATASETS) {
    const src = path.join(ROOT, 'datasets', ds.id);
    fs.mkdirSync(src, { recursive: true });
    if (!list(src).length) { console.log(`[${ds.id}] no images found - generating synthetic samples`); await generate(ds.id, src); }
    const files = list(src);
    const hasSynthetic = files.some((f) => /_sample_/.test(f));
    const hasReal = files.some((f) => !/_sample_/.test(f));
    const source = hasSynthetic && hasReal ? 'mixed' : hasSynthetic ? 'synthetic' : 'real';
    const images = [];
    for (const [idx, file] of files.entries()) {
      const id = `${ds.id}_${idx + 1}`;
      const orig = await sharp(path.join(src, file)).rotate().resize({ width: 800, withoutEnlargement: true }).removeAlpha().png().toBuffer();
      const rel = (t) => `${ds.id}/${t}/${id}.jpg`;
      const save = async (buf, t) => {
        const p = path.join(OUT, rel(t));
        fs.mkdirSync(path.dirname(p), { recursive: true });
        await sharp(buf).jpeg({ quality: 92 }).toFile(p);
        return `/images/${rel(t)}`;
      };
      const results = {};
      for (const t of ds.techniques) {
        const enhanced = await TECHNIQUES[t.id].run(orig);
        results[t.id] = { url: await save(enhanced, t.id) };
      }
      images.push({ id, name: file, original: await save(orig, 'original'), results });
      console.log(`[${ds.id}] processed ${file}`);
    }
    result.push({
      id: ds.id, name: ds.name, source, sourceUrl: ds.sourceUrl, description: ds.description, problems: ds.problems,
      techniques: ds.techniques.map((t) => ({ id: t.id, name: TECHNIQUES[t.id].name, description: TECHNIQUES[t.id].description, why: t.why })),
      images
    });
  }
  fs.writeFileSync(path.join(ROOT, 'public', 'data.json'), JSON.stringify({ datasets: result }, null, 2));
  console.log('Done. data.json written.');
})();
