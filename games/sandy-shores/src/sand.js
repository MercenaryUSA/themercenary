// Sand: a height-field of grains with a per-cell "pack" value (0 = loose & dry, 1 = wet & packed).
// Loose sand slumps to its angle of repose; packed sand holds steep shapes.
import * as THREE from 'three';

export const SIZE = 22;
export const G = 320;
export const CELL = SIZE / (G - 1);
export const HALF = SIZE / 2;
export const H0 = 1.0;
export const MIN_H = -0.6;
export const MAX_H = 9.0;
const LOCK = 3;

const OFF = new Int32Array([1, -1, G, -G, G + 1, G - 1, -G + 1, -G - 1]);
const DIST = new Float32Array([1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142]);

function b64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(str) {
  const s = atob(str);
  const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8;
}

export class Sand {
  constructor(material) {
    const n = G * G;
    this.h = new Float32Array(n).fill(H0);
    this.p = new Float32Array(n);
    this.edge = new Float32Array(n);
    this.sim = null;
    this.vis = null;
    this.sweep = 0;
    this.version = 0;

    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    for (let z = 0; z < G; z++) {
      for (let x = 0; x < G; x++) {
        const i = x + z * G;
        const d = Math.min(x, z, G - 1 - x, G - 1 - z);
        let t = (d - LOCK) / 8;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        this.edge[i] = t * t * (3 - 2 * t);
        pos[i * 3] = -HALF + x * CELL;
        pos[i * 3 + 1] = H0;
        pos[i * 3 + 2] = -HALF + z * CELL;
        nor[i * 3 + 1] = 1;
      }
    }
    const idx = new Uint32Array((G - 1) * (G - 1) * 6);
    let k = 0;
    for (let z = 0; z < G - 1; z++) {
      for (let x = 0; x < G - 1; x++) {
        const a = x + z * G, b = a + 1, c = a + G, d = c + 1;
        idx[k++] = a; idx[k++] = c; idx[k++] = b;
        idx[k++] = b; idx[k++] = c; idx[k++] = d;
      }
    }
    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.norAttr = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage);
    this.packAttr = new THREE.BufferAttribute(this.p, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('normal', this.norAttr);
    geo.setAttribute('pack', this.packAttr);
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 40);
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  // ---------- bookkeeping ----------
  mark(x0, z0, x1, z1) {
    if (this.sim) {
      const s = this.sim;
      if (x0 < s[0]) s[0] = x0; if (z0 < s[1]) s[1] = z0; if (x1 > s[2]) s[2] = x1; if (z1 > s[3]) s[3] = z1;
    } else this.sim = [x0, z0, x1, z1];
    this.markVis(x0, z0, x1, z1);
  }
  markVis(x0, z0, x1, z1) {
    if (this.vis) {
      const s = this.vis;
      if (x0 < s[0]) s[0] = x0; if (z0 < s[1]) s[1] = z0; if (x1 > s[2]) s[2] = x1; if (z1 > s[3]) s[3] = z1;
    } else this.vis = [x0, z0, x1, z1];
  }
  markAll() { this.mark(0, 0, G - 1, G - 1); }
  reset() { this.h.fill(H0); this.p.fill(0); this.markAll(); }

  _rect(cx, cz, R) {
    const x0 = Math.max(LOCK, Math.floor((cx - R + HALF) / CELL));
    const x1 = Math.min(G - 1 - LOCK, Math.ceil((cx + R + HALF) / CELL));
    const z0 = Math.max(LOCK, Math.floor((cz - R + HALF) / CELL));
    const z1 = Math.min(G - 1 - LOCK, Math.ceil((cz + R + HALF) / CELL));
    return x0 <= x1 && z0 <= z1 ? [x0, z0, x1, z1] : null;
  }

  heightAt(wx, wz) {
    let gx = (wx + HALF) / CELL, gz = (wz + HALF) / CELL;
    if (gx < 0) gx = 0; else if (gx > G - 1.001) gx = G - 1.001;
    if (gz < 0) gz = 0; else if (gz > G - 1.001) gz = G - 1.001;
    const x = gx | 0, z = gz | 0, fx = gx - x, fz = gz - z, i = x + z * G, h = this.h;
    return (h[i] * (1 - fx) + h[i + 1] * fx) * (1 - fz) + (h[i + G] * (1 - fx) + h[i + G + 1] * fx) * fz;
  }
  inside(wx, wz, margin = 0) {
    return Math.abs(wx) < HALF - margin && Math.abs(wz) < HALF - margin;
  }

  raycast(o, d, out) {
    let t0 = 0, t1 = 1e9;
    const mins = [-HALF, MIN_H - 0.2, -HALF], maxs = [HALF, MAX_H + 0.5, HALF];
    const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(dd[a]) < 1e-8) { if (oo[a] < mins[a] || oo[a] > maxs[a]) return false; continue; }
      let ta = (mins[a] - oo[a]) / dd[a], tb = (maxs[a] - oo[a]) / dd[a];
      if (ta > tb) { const s = ta; ta = tb; tb = s; }
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) return false;
    }
    const step = CELL * 0.9;
    let prev = t0;
    for (let t = t0; t <= t1 + step; t += step) {
      const y = o.y + d.y * t;
      if (y <= this.heightAt(o.x + d.x * t, o.z + d.z * t)) {
        let a = prev, b = t;
        for (let k = 0; k < 8; k++) {
          const m = (a + b) * 0.5;
          if (o.y + d.y * m <= this.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m;
        }
        out.set(o.x + d.x * b, 0, o.z + d.z * b);
        if (!this.inside(out.x, out.z, 0.02)) return false;
        out.y = this.heightAt(out.x, out.z);
        return true;
      }
      prev = t;
    }
    return false;
  }

  // ---------- brushes ----------
  pour(cx, cz, R, amt) {
    const r = this._rect(cx, cz, R); if (!r) return;
    const h = this.h, p = this.p, e = this.edge, iR2 = 1 / (R * R);
    for (let z = r[1]; z <= r[3]; z++) {
      const dz = -HALF + z * CELL - cz;
      for (let x = r[0]; x <= r[2]; x++) {
        const dx = -HALF + x * CELL - cx;
        const q = (dx * dx + dz * dz) * iR2; if (q >= 1) continue;
        const i = x + z * G;
        let f = 1 - q; f *= f;
        const a = amt * f * e[i];
        h[i] = Math.min(MAX_H, h[i] + a);
        const k = a * 14; p[i] *= 1 - (k > 1 ? 1 : k);
      }
    }
    this.mark(r[0], r[1], r[2], r[3]);
  }

  dig(cx, cz, R, amt, crisp) {
    const r = this._rect(cx, cz, R); if (!r) return;
    const h = this.h, e = this.edge, iR2 = 1 / (R * R);
    for (let z = r[1]; z <= r[3]; z++) {
      const dz = -HALF + z * CELL - cz;
      for (let x = r[0]; x <= r[2]; x++) {
        const dx = -HALF + x * CELL - cx;
        const q = (dx * dx + dz * dz) * iR2; if (q >= 1) continue;
        const i = x + z * G;
        let f;
        if (crisp) { f = (1 - q) * 3; if (f > 1) f = 1; } else { f = 1 - q; f *= f; }
        const v = h[i] - amt * f * e[i];
        h[i] = v < MIN_H ? MIN_H : v;
      }
    }
    this.mark(r[0], r[1], r[2], r[3]);
  }

  smooth(cx, cz, R, k) {
    const r = this._rect(cx, cz, R); if (!r) return;
    const h = this.h, e = this.edge, iR2 = 1 / (R * R);
    for (let pass = 0; pass < 2; pass++) {
      for (let z = r[1]; z <= r[3]; z++) {
        const dz = -HALF + z * CELL - cz;
        for (let x = r[0]; x <= r[2]; x++) {
          const dx = -HALF + x * CELL - cx;
          const q = (dx * dx + dz * dz) * iR2; if (q >= 1) continue;
          const i = x + z * G;
          let a = k * (1 - q) * e[i]; if (a > 1) a = 1;
          const avg = (h[i - 1] + h[i + 1] + h[i - G] + h[i + G] + h[i - G - 1] + h[i - G + 1] + h[i + G - 1] + h[i + G + 1]) * 0.125;
          h[i] += (avg - h[i]) * a;
        }
      }
    }
    this.mark(r[0], r[1], r[2], r[3]);
  }

  flatten(cx, cz, R, target, k) {
    const r = this._rect(cx, cz, R); if (!r) return;
    const h = this.h, p = this.p, e = this.edge, iR2 = 1 / (R * R);
    for (let z = r[1]; z <= r[3]; z++) {
      const dz = -HALF + z * CELL - cz;
      for (let x = r[0]; x <= r[2]; x++) {
        const dx = -HALF + x * CELL - cx;
        const q = (dx * dx + dz * dz) * iR2; if (q >= 1) continue;
        const i = x + z * G;
        let f = (1 - q) * 2.5; if (f > 1) f = 1;
        let a = k * f * e[i]; if (a > 1) a = 1;
        h[i] += (target - h[i]) * a;
        p[i] += (0.8 - p[i]) * a * 0.25 * (p[i] < 0.8 ? 1 : 0);
      }
    }
    this.mark(r[0], r[1], r[2], r[3]);
  }

  // k > 0 wets & packs, k < 0 dries & loosens
  pack(cx, cz, R, k) {
    const r = this._rect(cx, cz, R); if (!r) return;
    const p = this.p, iR2 = 1 / (R * R);
    for (let z = r[1]; z <= r[3]; z++) {
      const dz = -HALF + z * CELL - cz;
      for (let x = r[0]; x <= r[2]; x++) {
        const dx = -HALF + x * CELL - cx;
        const q = (dx * dx + dz * dz) * iR2; if (q >= 1) continue;
        const i = x + z * G;
        let a = Math.abs(k) * (1 - q) * 1.6; if (a > 1) a = 1;
        if (k > 0) { p[i] += (1 - p[i]) * a; if (p[i] > 0.985) p[i] = 1; }
        else p[i] -= p[i] * a;
      }
    }
    this.mark(r[0], r[1], r[2], r[3]);
  }

  // raise a packed wall along a segment; s0 = arc length at A for the battlement pattern
  wall(ax, az, bx, bz, top, halfW, s0, mLen, mH) {
    const minx = Math.min(ax, bx), maxx = Math.max(ax, bx), minz = Math.min(az, bz), maxz = Math.max(az, bz);
    const x0 = Math.max(LOCK, Math.floor((minx - halfW + HALF) / CELL));
    const x1 = Math.min(G - 1 - LOCK, Math.ceil((maxx + halfW + HALF) / CELL));
    const z0 = Math.max(LOCK, Math.floor((minz - halfW + HALF) / CELL));
    const z1 = Math.min(G - 1 - LOCK, Math.ceil((maxz + halfW + HALF) / CELL));
    if (x0 > x1 || z0 > z1) return;
    const vx = bx - ax, vz = bz - az, len2 = vx * vx + vz * vz, len = Math.sqrt(len2);
    const h = this.h, p = this.p, e = this.edge;
    for (let z = z0; z <= z1; z++) {
      const wz = -HALF + z * CELL;
      for (let x = x0; x <= x1; x++) {
        const wx = -HALF + x * CELL;
        let t = len2 > 1e-9 ? ((wx - ax) * vx + (wz - az) * vz) / len2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = wx - (ax + vx * t), dz = wz - (az + vz * t);
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d >= halfW) continue;
        const i = x + z * G;
        let f = (halfW - d) / (CELL * 1.3); if (f > 1) f = 1;
        const s = s0 + t * len;
        const merlon = mH > 0 && (Math.floor(s / mLen) & 1) === 0 && d > halfW * 0.0 ? mH : 0;
        const target = (top + merlon - H0) * e[i] + H0;
        if (target > h[i]) { h[i] += (target - h[i]) * f; if (h[i] > MAX_H) h[i] = MAX_H; p[i] = 1; }
      }
    }
    this.mark(x0, z0, x1, z1);
  }

  // press a mold: fn(u,v) -> 0..1 over the unit footprint
  stamp(fn, cx, cz, R, Hs, rot, base, prog) {
    const r = this._rect(cx, cz, R * 1.45); if (!r) return;
    const h = this.h, p = this.p, e = this.edge, c = Math.cos(rot), s = Math.sin(rot), iR = 1 / R;
    for (let z = r[1]; z <= r[3]; z++) {
      const dz = -HALF + z * CELL - cz;
      for (let x = r[0]; x <= r[2]; x++) {
        const dx = -HALF + x * CELL - cx;
        const sh = fn((dx * c + dz * s) * iR, (-dx * s + dz * c) * iR);
        if (sh <= 0) continue;
        const i = x + z * G;
        const t = base + sh * Hs * prog * e[i];
        if (t > h[i]) { h[i] = t > MAX_H ? MAX_H : t; p[i] = 1; }
      }
    }
    this.mark(r[0], r[1], r[2], r[3]);
  }

  eachCell(fn) {
    for (let z = LOCK + 1; z < G - LOCK - 1; z++)
      for (let x = LOCK + 1; x < G - LOCK - 1; x++)
        fn(-HALF + x * CELL, -HALF + z * CELL, x + z * G);
    this.markAll();
  }

  // the tide: everything behind the front melts back to flat wet sand
  wash(frontZ, k) {
    const zMax = Math.min(G - 1, Math.floor((frontZ + HALF) / CELL));
    if (zMax < 0) return;
    const h = this.h, p = this.p;
    for (let z = 0; z <= zMax; z++) {
      for (let x = 0; x < G; x++) {
        const i = x + z * G;
        h[i] += (H0 - h[i]) * k;
        if (p[i] < 0.55) p[i] = 0.55;
      }
    }
    this.markVis(0, 0, G - 1, zMax);
  }
  settleFlat() { this.h.fill(H0); this.sim = null; this.markVis(0, 0, G - 1, G - 1); }
  dry(k) {
    const p = this.p;
    let any = false;
    for (let i = 0; i < p.length; i++) { if (p[i] > 0.002) { p[i] *= k; any = true; } else p[i] = 0; }
    this.markVis(0, 0, G - 1, G - 1);
    return any;
  }

  // ---------- granular flow ----------
  relax(passes) {
    if (!this.sim) return;
    const h = this.h, p = this.p, edge = this.edge, s = this.sim;
    const lo = LOCK + 1, hi = G - 2 - LOCK;
    const x0 = Math.max(lo, s[0] - passes - 1), z0 = Math.max(lo, s[1] - passes - 1);
    const x1 = Math.min(hi, s[2] + passes + 1), z1 = Math.min(hi, s[3] + passes + 1);
    let cx0 = G, cz0 = G, cx1 = -1, cz1 = -1;
    const dryT = 0.62 * CELL;
    for (let pass = 0; pass < passes; pass++) {
      const rev = (this.sweep++ & 1) === 1;
      for (let zz = z0; zz <= z1; zz++) {
        const z = rev ? z1 - (zz - z0) : zz;
        for (let xx = x0; xx <= x1; xx++) {
          const x = rev ? x1 - (xx - x0) : xx;
          const i = x + z * G;
          const pi = p[i];
          if (pi >= 0.97) continue;
          const thr = dryT * (1 + 14 * pi * pi);
          let hh = h[i], moved = false;
          for (let k = 0; k < 8; k++) {
            const j = i + OFF[k];
            const t = thr * DIST[k];
            const d = hh - h[j];
            if (d > t + 0.0008) {
              const m = (d - t) * 0.22;
              hh -= m;
              if (edge[j] > 0) {
                h[j] += m;
                const q = m * 12;
                p[j] += (pi - p[j]) * (q > 1 ? 1 : q);
              }
              moved = true;
            }
          }
          if (moved) {
            h[i] = hh;
            if (x < cx0) cx0 = x; if (x > cx1) cx1 = x;
            if (z < cz0) cz0 = z; if (z > cz1) cz1 = z;
          }
        }
      }
    }
    if (cx1 >= 0) {
      this.sim = [cx0 - 1, cz0 - 1, cx1 + 1, cz1 + 1];
      this.markVis(cx0 - 1, cz0 - 1, cx1 + 1, cz1 + 1);
    } else this.sim = null;
  }

  // push changed heights to the GPU
  flush() {
    if (!this.vis) return false;
    const v = this.vis;
    const x0 = Math.max(0, v[0] - 1), z0 = Math.max(0, v[1] - 1), x1 = Math.min(G - 1, v[2] + 1), z1 = Math.min(G - 1, v[3] + 1);
    const h = this.h, pos = this.posAttr.array, nor = this.norAttr.array, c2 = 2 * CELL;
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const i = x + z * G, o = i * 3;
        pos[o + 1] = h[i];
        const nx = h[x > 0 ? i - 1 : i] - h[x < G - 1 ? i + 1 : i];
        const nz = h[z > 0 ? i - G : i] - h[z < G - 1 ? i + G : i];
        const inv = 1 / Math.sqrt(nx * nx + c2 * c2 + nz * nz);
        nor[o] = nx * inv; nor[o + 1] = c2 * inv; nor[o + 2] = nz * inv;
      }
    }
    const rows = z1 - z0 + 1;
    for (const [attr, size] of [[this.posAttr, 3], [this.norAttr, 3], [this.packAttr, 1]]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(z0 * G * size, rows * G * size);
      attr.needsUpdate = true;
    }
    this.vis = null;
    this.version++;
    return true;
  }

  // ---------- persistence ----------
  snapshot() { return { h: this.h.slice(), p: this.p.slice() }; }
  restore(s) { this.h.set(s.h); this.p.set(s.p); this.markAll(); }
  serialize() {
    const n = G * G, q = new Uint16Array(n), pq = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      q[i] = Math.round(((this.h[i] - MIN_H) / (MAX_H - MIN_H)) * 65535);
      pq[i] = Math.round(this.p[i] * 255);
    }
    return { g: G, h: b64(new Uint8Array(q.buffer)), p: b64(pq) };
  }
  deserialize(d) {
    if (!d || d.g !== G) return false;
    const hb = unb64(d.h), q = new Uint16Array(hb.buffer, 0, G * G), pq = unb64(d.p);
    for (let i = 0; i < G * G; i++) {
      this.h[i] = MIN_H + (q[i] / 65535) * (MAX_H - MIN_H);
      this.p[i] = pq[i] / 255;
    }
    this.markAll();
    return true;
  }
}
