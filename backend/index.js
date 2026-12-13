// Express server: serves the JSON API, processed images and the built React app.
const express = require('express');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const { randomUUID } = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const { DATASETS } = require('./config');
const { TECHNIQUES } = require('./enhance');

const app = express();
const PORT = process.env.PORT || 3001;
const dataFile = path.join(__dirname, 'public', 'data.json');
const uploadRoot = path.join(__dirname, 'storage', 'uploads');
const uploadTemp = path.join(uploadRoot, 'tmp');
const MAX_UPLOAD_FILES = 12;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_UPLOAD_PIXELS = 40_000_000;
const MAX_UPLOAD_AGE_MS = 24 * 60 * 60 * 1000;
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff', '.gif']);
const UPLOAD_TECHNIQUES = [
  { id: 'wb_clahe', why: 'Balances underwater color shifts and restores local contrast in one pipeline.' },
  { id: 'wb', why: 'Isolates gray-world color correction for comparison.' },
  { id: 'clahe', why: 'Boosts local contrast to make image details easier to inspect.' },
  { id: 'stretch_gamma', why: 'Expands the intensity range and adjusts brightness while reducing noise.' },
  { id: 'wb_gamma_denoise', why: 'Corrects color, lifts darker regions, and smooths noise before sharpening.' },
  { id: 'fusion', why: 'Combines color correction with dynamic-range enhancement.' }
];

fs.mkdirSync(uploadTemp, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadTemp),
    filename: (_req, _file, callback) => callback(null, randomUUID())
  }),
  limits: { files: MAX_UPLOAD_FILES, fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_EXTENSIONS.has(path.extname(file.originalname).toLowerCase())) {
      callback(new Error('Unsupported file type. Choose JPG, PNG, WebP, BMP, TIFF, or GIF images.'));
      return;
    }
    callback(null, true);
  }
});

const cleanupTemporaryFiles = async (files = []) => {
  const outcomes = await Promise.allSettled(files.map((file) => fsp.rm(file.path, { force: true })));
  for (const outcome of outcomes) {
    if (outcome.status === 'rejected') console.error('Could not remove a temporary upload:', outcome.reason);
  }
};
const cleanupExpiredUploads = async () => {
  const cutoff = Date.now() - MAX_UPLOAD_AGE_MS;
  const entries = await fsp.readdir(uploadRoot, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || (entry.name !== 'tmp' && !/^[\da-f-]{36}$/i.test(entry.name))) continue;
    const directory = path.join(uploadRoot, entry.name);
    const files = await fsp.readdir(directory, { withFileTypes: true });
    for (const file of files) {
      const filePath = path.join(directory, file.name);
      const info = await fsp.stat(filePath);
      if (info.mtimeMs < cutoff) {
        await fsp.rm(filePath, { recursive: file.isDirectory(), force: true });
      }
    }
    if (entry.name !== 'tmp' && (await fsp.readdir(directory)).length === 0) {
      await fsp.rm(directory, { recursive: true, force: true });
    }
  }
};
const uploadError = (message, statusCode) => Object.assign(new Error(message), { statusCode });
const displayName = (name) => {
  const base = path.basename(name.replace(/\\/g, '/')).replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return base.slice(0, 180) || 'uploaded-image';
};

app.use('/images', express.static(path.join(__dirname, 'public', 'images')));

app.get('/api/datasets', (req, res) => {
  if (!fs.existsSync(dataFile)) return res.status(500).json({ error: 'Run "npm run process" first.' });
  const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  res.json({
    ...data,
    datasets: data.datasets.map((dataset) => {
      const source = DATASETS.find((item) => item.id === dataset.id);
      return source ? { ...dataset, name: source.name, sourceUrl: source.sourceUrl, downloadUrl: source.downloadUrl, downloadNote: source.downloadNote } : dataset;
    })
  });
});

app.get('/api/upload-techniques', (_req, res) => {
  res.json({
    techniques: UPLOAD_TECHNIQUES.map((item) => ({
      ...item,
      name: TECHNIQUES[item.id].name,
      description: TECHNIQUES[item.id].description
    }))
  });
});

app.post('/api/uploads', (req, res, next) => {
  upload.array('images', MAX_UPLOAD_FILES)(req, res, (error) => {
    if (!error) return next();
    cleanupTemporaryFiles(req.files).then(() => next(error), next);
  });
}, async (req, res) => {
  const files = req.files || [];
  let batchDirectory;
  try {
    if (!files.length) throw uploadError('Select at least one image to upload.', 400);

    let selectedTechniqueIds;
    if (req.body.techniques === undefined) {
      selectedTechniqueIds = UPLOAD_TECHNIQUES.map((item) => item.id);
    } else {
      try {
        selectedTechniqueIds = JSON.parse(req.body.techniques);
      } catch {
        throw uploadError('Enhancement methods must be provided as a JSON list.', 400);
      }
      if (!Array.isArray(selectedTechniqueIds)
        || selectedTechniqueIds.length === 0
        || selectedTechniqueIds.some((id) => typeof id !== 'string')
        || new Set(selectedTechniqueIds).size !== selectedTechniqueIds.length
        || selectedTechniqueIds.some((id) => !UPLOAD_TECHNIQUES.some((item) => item.id === id))) {
        throw uploadError('Choose at least one valid enhancement method.', 400);
      }
    }

    const prepared = [];
    for (const file of files) {
      const name = displayName(file.originalname);
      let metadata;
      try {
        metadata = await sharp(file.path, { limitInputPixels: MAX_UPLOAD_PIXELS }).metadata();
      } catch {
        throw uploadError(`${name} is not a readable image. Try exporting it as JPG or PNG.`, 422);
      }
      if (!metadata.width || !metadata.height || !['jpeg', 'png', 'webp', 'bmp', 'tiff', 'gif'].includes(metadata.format)) {
        throw uploadError(`${name} is not a supported image.`, 422);
      }
      prepared.push({ file, name });
    }

    const batchId = randomUUID();
    batchDirectory = path.join(uploadRoot, batchId);
    await fsp.mkdir(batchDirectory, { recursive: true });

    const techniques = selectedTechniqueIds.map((id) => UPLOAD_TECHNIQUES.find((item) => item.id === id)).map((item) => ({
      ...item,
      name: TECHNIQUES[item.id].name,
      description: TECHNIQUES[item.id].description
    }));
    const images = [];

    for (const { file, name } of prepared) {
      const imageId = randomUUID();
      const imageDirectory = path.join(batchDirectory, imageId);
      await fsp.mkdir(path.join(imageDirectory, 'results'), { recursive: true });
      const original = await sharp(file.path, { limitInputPixels: MAX_UPLOAD_PIXELS })
        .rotate()
        .resize({ width: 1200, withoutEnlargement: true })
        .removeAlpha()
        .jpeg({ quality: 90 })
        .toBuffer();
      const results = {};

      for (const technique of techniques) {
        let enhanced;
        try {
          enhanced = await TECHNIQUES[technique.id].run(original);
        } catch {
          throw uploadError(`Could not apply ${technique.name} to ${name}.`, 422);
        }
        await sharp(enhanced).jpeg({ quality: 90 }).toFile(path.join(imageDirectory, 'results', `${technique.id}.jpg`));
        results[technique.id] = {
          url: `/api/uploads/${batchId}/${imageId}/${technique.id}`
        };
      }

      await sharp(original).toFile(path.join(imageDirectory, 'original.jpg'));
      images.push({
        id: imageId,
        name,
        original: `/api/uploads/${batchId}/${imageId}/original`,
        results
      });
    }

    res.status(201).json({ batchId, techniques, images });
  } catch (error) {
    if (batchDirectory) {
      try {
        await fsp.rm(batchDirectory, { recursive: true, force: true });
      } catch (cleanupError) {
        console.error('Could not remove incomplete upload results:', cleanupError);
      }
    }
    if (error.statusCode) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Uploaded image processing failed:', error);
    res.status(500).json({ error: 'Image processing failed. Check the server logs and try the upload again.' });
  } finally {
    await cleanupTemporaryFiles(files);
  }
});

app.get('/api/uploads/:batchId/:imageId/:variant', async (req, res, next) => {
  const { batchId, imageId, variant } = req.params;
  const isUuid = (value) => /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value);
  if (!isUuid(batchId) || !isUuid(imageId) || (variant !== 'original' && !TECHNIQUES[variant])) {
    res.status(404).end();
    return;
  }
  const asset = variant === 'original'
    ? path.join(uploadRoot, batchId, imageId, 'original.jpg')
    : path.join(uploadRoot, batchId, imageId, 'results', `${variant}.jpg`);
  try {
    await fsp.access(asset, fs.constants.R_OK);
    res.set('Cache-Control', 'private, max-age=3600');
    res.sendFile(asset, (error) => { if (error) next(error); });
  } catch (error) {
    if (error.code === 'ENOENT') {
      res.status(404).json({ error: 'Uploaded image not found. Upload it again to continue.' });
      return;
    }
    next(error);
  }
});

const dist = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(dist));
app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' || error.code === 'LIMIT_FILE_COUNT' ? 413 : 400;
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Each image must be 5 MB or smaller.'
      : error.code === 'LIMIT_FILE_COUNT'
        ? `Upload no more than ${MAX_UPLOAD_FILES} images at a time.`
        : error.message;
    res.status(status).json({ error: message });
    return;
  }
  res.status(error.statusCode || 400).json({ error: error.message || 'The upload could not be processed.' });
});

cleanupExpiredUploads().catch((error) => console.error('Could not clean expired uploads:', error));
const uploadCleanupTimer = setInterval(() => {
  cleanupExpiredUploads().catch((error) => console.error('Could not clean expired uploads:', error));
}, 60 * 60 * 1000);
uploadCleanupTimer.unref();

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
