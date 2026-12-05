// Sand molds. Each fn maps the unit footprint (u,v in -1..1) to a height 0..1.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const fract = (x) => x - Math.floor(x);

function bucket(u, v) {
  const r = Math.hypot(u, v); if (r >= 1) return 0;
  let h = 0.8 * c01((1 - r) / 0.3);
  if (r > 0.4 && r < 0.7) h = fract((Math.atan2(v, u) / TAU + 0.5) * 6) < 0.5 ? 1.0 : 0.86;
  return h;
}
function tower(u, v) {
  const r = Math.hypot(u, v); if (r >= 1) return 0;
  let h = 0.8 * c01((1 - r) / 0.1);
  if (r > 0.6 && r < 0.9) h = fract((Math.atan2(v, u) / TAU + 0.5) * 8) < 0.55 ? 1.0 : 0.88;
  return h;
}
function keep(u, v) {
  const au = Math.abs(u), av = Math.abs(v), m = Math.max(au, av); if (m >= 1) return 0;
  let h = 0.78 * c01((1 - m) / 0.08);
  if (m > 0.68 && m < 0.92) {
    const corner = Math.min(au, av) > 0.6;
    const t = au > av ? v : u;
    h = corner || fract((t + 1) * 2.5 + 0.25) < 0.5 ? 1.0 : 0.87;
  }
  return h;
}
function cone(u, v) { const r = Math.hypot(u, v); return r >= 1 ? 0 : Math.pow(1 - r, 0.85); }
function dome(u, v) { const q = u * u + v * v; return q >= 1 ? 0 : Math.sqrt(1 - q); }
function pyramid(u, v) { const m = Math.max(Math.abs(u), Math.abs(v)); return m >= 1 ? 0 : 1 - m; }
function block(u, v) { const m = Math.max(Math.abs(u), Math.abs(v)); return m >= 1 ? 0 : c01((1 - m) / 0.06); }
function stairs(u, v) {
  const m = Math.max(Math.abs(u), Math.abs(v)); if (m >= 1) return 0;
  return (Math.ceil(((u + 1) / 2) * 6) / 6) * c01((1 - m) / 0.05);
}
function star(u, v) {
  const r = Math.hypot(u, v); if (r >= 1) return 0;
  const al = Math.PI / 5;
  let th = fract(Math.atan2(u, -v) / TAU * 5 + 0.5) * 2 * al;
  if (th > al) th = 2 * al - th;
  const edge = (0.42 * Math.sin(al)) / (Math.sin(th) + 0.42 * Math.sin(al - th));
  return c01((edge - r) / 0.2);
}
function heart(u, v) {
  const x = u * 1.25, y = -v * 1.25 + 0.2;
  const q = x * x + y * y - 1, f = q * q * q - x * x * y * y * y;
  return f >= 0 ? 0 : Math.pow(c01(-f * 3), 0.45);
}

export const SHAPES = {
  bucket: { name: 'Bucket', fn: bucket, R: 1.1, ratio: 1.25 },
  tower: { name: 'Tower', fn: tower, R: 0.95, ratio: 2.7 },
  keep: { name: 'Keep', fn: keep, R: 1.5, ratio: 1.3 },
  cone: { name: 'Spire', fn: cone, R: 0.9, ratio: 1.7 },
  dome: { name: 'Dome', fn: dome, R: 1.1, ratio: 0.95 },
  pyramid: { name: 'Pyramid', fn: pyramid, R: 1.6, ratio: 0.95 },
  block: { name: 'Block', fn: block, R: 1.1, ratio: 0.8 },
  stairs: { name: 'Stairs', fn: stairs, R: 1.1, ratio: 1.0 },
  star: { name: 'Star', fn: star, R: 1.3, ratio: 0.45 },
  heart: { name: 'Heart', fn: heart, R: 1.3, ratio: 0.45 },
};

// little relief thumbnail, lit from the top-left
export function shapeIcon(fn, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / (size - 1)) * 2.3 - 1.15, v = (y / (size - 1)) * 2.3 - 1.15;
      const h = fn(u, v), o = (x + y * size) * 4;
      if (h <= 0) continue;
      const sl = h - fn(u + 0.07, v + 0.07);
      const l = 0.62 + 0.3 * h + c01(sl * 1.2 + 0.25) * 0.3 - 0.08;
      img.data[o] = Math.min(255, 240 * l); img.data[o + 1] = Math.min(255, 200 * l); img.data[o + 2] = Math.min(255, 138 * l);
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// translucent preview mesh of a mold
export function ghostGeometry(fn, R, Hs) {
  const K = 48, n = K + 1;
  const pos = new Float32Array(n * n * 3), hs = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = (i / K) * 2 - 1, v = (j / K) * 2 - 1, k = i + j * n;
      hs[k] = fn(u, v);
      pos[k * 3] = u * R; pos[k * 3 + 1] = hs[k] * Hs; pos[k * 3 + 2] = v * R;
    }
  }
  const idx = [];
  for (let j = 0; j < K; j++) {
    for (let i = 0; i < K; i++) {
      const a = i + j * n, b = a + 1, c = a + n, d = c + 1;
      if (hs[a] <= 0 && hs[b] <= 0 && hs[c] <= 0 && hs[d] <= 0) continue;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
