// Generates synthetic degraded underwater sample images (used only when a dataset folder is empty).
// For real work, copy images from UODD / RUOD / UDD into backend/datasets/<NAME>/ instead.
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());

function scene(r, W, H) {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe9f0"/><stop offset="1" stop-color="#3f9ab5"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#w)"/>
  <polygon points="0,${H * 0.78} ${W},${H * 0.72} ${W},${H} 0,${H}" fill="#e6cf9a"/>`;
  for (let i = 0; i < 4; i++) s += `<ellipse cx="${r() * W}" cy="${H * (0.75 + r() * 0.2)}" rx="${40 + r() * 60}" ry="${20 + r() * 30}" fill="hsl(30,10%,${35 + r() * 25}%)"/>`;
  for (let i = 0; i < 5; i++) { const x = r() * W; s += `<path d="M${x},${H * 0.8} q-15,-${60 + r() * 60} 0,-${120 + r() * 60}" stroke="#2e8b3d" stroke-width="7" fill="none"/>`; }
  for (let i = 0; i < 6; i++) s += `<circle cx="${r() * W}" cy="${H * (0.8 + r() * 0.15)}" r="${10 + r() * 16}" fill="hsl(${r() < 0.5 ? 340 : 20},80%,55%)"/>`;
  for (let i = 0; i < 6; i++) {
    const x = 60 + r() * (W - 160), y = 60 + r() * (H * 0.55), l = 40 + r() * 40, c = ['#ff7a1a', '#ffd21a', '#e8352f', '#f4f4f4'][Math.floor(r() * 4)];
    s += `<ellipse cx="${x}" cy="${y}" rx="${l}" ry="${l * 0.45}" fill="${c}"/><polygon points="${x + l - 4},${y} ${x + l + 28},${y - 22} ${x + l + 28},${y + 22}" fill="${c}"/><circle cx="${x - l * 0.55}" cy="${y - 5}" r="4" fill="#111"/>`;
  }
  for (let i = 0; i < 4; i++) s += `<ellipse cx="${r() * W}" cy="${H * (0.82 + r() * 0.12)}" rx="22" ry="12" fill="#3a2b22"/>`;
  return s + '</svg>';
}

const PROFILES = {
  UODD: { blur: 0.8, att: [0.35, 0.85, 0.8], contrast: 0.7, bias: 30, noise: 6 },
  RUOD: { blur: 1.3, att: [0.6, 0.9, 0.95], haze: 0.5, veil: [150, 190, 185], noise: 3 },
  UDD: { blur: 0.6, att: [0.5, 0.85, 0.6], dark: 0.45, vignette: true, noise: 10 }
};

async function generate(dsId, dir, count = 6) {
  const W = 800, H = 520, p = PROFILES[dsId];
  fs.mkdirSync(dir, { recursive: true });
  for (let n = 1; n <= count; n++) {
    const r = rng(n * 7919 + dsId.length * 131 + dsId.charCodeAt(0));
    const { data } = await sharp(Buffer.from(scene(r, W, H))).blur(p.blur).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const cx = (0.3 + r() * 0.4) * W, cy = (0.3 + r() * 0.4) * H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const light = p.vignette ? 0.35 + 0.9 * Math.exp(-(((x - cx) / 280) ** 2 + ((y - cy) / 220) ** 2)) : 1;
      for (let c = 0; c < 3; c++) {
        let v = data[i + c] * p.att[c];
        if (p.contrast) v = v * p.contrast + p.bias;
        if (p.dark) v *= p.dark * light;
        if (p.haze) v = v * p.haze + p.veil[c] * (1 - p.haze);
        v += gauss(r) * p.noise;
        data[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
    }
    await sharp(data, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 90 }).toFile(path.join(dir, `${dsId.toLowerCase()}_sample_${n}.jpg`));
  }
}
module.exports = { generate };
