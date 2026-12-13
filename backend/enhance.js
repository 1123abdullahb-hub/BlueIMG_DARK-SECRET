// Image enhancement techniques (sharp + plain JS).
const sharp = require('sharp');

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const readRaw = async (buf) => {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
const writeRaw = (data, w, h) => sharp(data, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();

// Gray-World white balance: scale each channel so its mean matches the global mean.
async function grayWorld(buf) {
  const { data, w, h } = await readRaw(buf);
  const n = w * h, sum = [0, 0, 0];
  for (let i = 0; i < data.length; i += 3) for (let c = 0; c < 3; c++) sum[c] += data[i + c];
  const mean = sum.map((s) => s / n), g = (mean[0] + mean[1] + mean[2]) / 3;
  const k = mean.map((m) => Math.min(g / Math.max(m, 1), 3));
  for (let i = 0; i < data.length; i += 3) for (let c = 0; c < 3; c++) data[i + c] = clamp(data[i + c] * k[c]);
  return writeRaw(data, w, h);
}

// Per-channel histogram stretch between the 1st and 99th percentile.
async function stretch(buf) {
  const { data, w, h } = await readRaw(buf);
  const n = w * h;
  for (let c = 0; c < 3; c++) {
    const hist = new Array(256).fill(0);
    for (let i = c; i < data.length; i += 3) hist[data[i]]++;
    let acc = 0, lo = 0, hi = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * 0.01) { lo = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= n * 0.01) { hi = v; break; } }
    const range = Math.max(hi - lo, 1);
    for (let i = c; i < data.length; i += 3) data[i] = clamp(((data[i] - lo) / range) * 255);
  }
  return writeRaw(data, w, h);
}

// Gamma correction with a lookup table (g > 1 brightens).
const gamma = (g) => async (buf) => {
  const { data, w, h } = await readRaw(buf);
  const lut = Array.from({ length: 256 }, (_, v) => clamp(255 * Math.pow(v / 255, 1 / g)));
  for (let i = 0; i < data.length; i++) data[i] = lut[data[i]];
  return writeRaw(data, w, h);
};

const clahe = async (buf) => sharp(buf).clahe({ width: 48, height: 48, maxSlope: 3 }).png().toBuffer();
const denoise = async (buf) => sharp(buf).median(3).png().toBuffer();
const sharpen = async (buf) => sharp(buf).sharpen({ sigma: 1.2, m1: 1.2, m2: 2 }).png().toBuffer();
const pipe = (...steps) => async (buf) => { for (const s of steps) buf = await s(buf); return buf; };

// Image fusion: average of two enhanced versions.
const fuse = (a, b) => async (buf) => {
  const A = await readRaw(await a(buf)), B = await readRaw(await b(buf));
  for (let i = 0; i < A.data.length; i++) A.data[i] = (A.data[i] + B.data[i]) >> 1;
  return writeRaw(A.data, A.w, A.h);
};

const wbClahe = pipe(grayWorld, clahe, sharpen);
const stretchGamma = pipe(stretch, gamma(1.2), denoise, sharpen);

const TECHNIQUES = {
  wb_clahe: { name: 'Gray-World White Balance + CLAHE + Sharpening', description: 'Corrects the color cast by equalising channel means, boosts local contrast with CLAHE, then sharpens edges.', run: wbClahe },
  wb: { name: 'Gray-World White Balance', description: 'Scales the R, G, B channels so their averages match, removing the dominant blue/green tint.', run: grayWorld },
  clahe: { name: 'CLAHE', description: 'Contrast Limited Adaptive Histogram Equalization: equalises small tiles of the image with a clip limit to avoid noise amplification.', run: pipe(clahe) },
  stretch_gamma: { name: 'Histogram Stretching + Gamma + Denoise + Sharpen', description: 'Stretches each channel to the full range (dehazing effect), adjusts brightness with gamma, removes noise with a median filter and sharpens.', run: stretchGamma },
  wb_gamma_denoise: { name: 'White Balance + Gamma + Median Denoise + Sharpen', description: 'Fixes the tint, brightens dark regions with gamma correction, denoises, then sharpens details.', run: pipe(grayWorld, gamma(1.6), denoise, sharpen) },
  fusion: { name: 'Image Fusion (WB+CLAHE and Stretch+Gamma)', description: 'Averages two differently enhanced versions of the image to combine color correction and contrast stretching.', run: fuse(wbClahe, stretchGamma) }
};

module.exports = { TECHNIQUES };
