// The sculpting kit: what each tool does to the sand, the cursor preview, undo/redo.
import * as THREE from 'three';
import { CELL, H0 } from './sand.js';
import { SHAPES, ghostGeometry } from './shapes.js';

export const TOOLS = [
  { id: 'pour', name: 'Pour Sand', key: '1', hint: 'Hold to pour loose sand — it piles up and slides like the real thing.',
    ctl: [{ k: 'size', label: 'Size', min: 0.3, max: 3, step: 0.05 }, { k: 'strength', label: 'Flow', min: 0.1, max: 1, step: 0.05 }] },
  { id: 'dig', name: 'Dig', key: '2', hint: 'Scoop sand away. Dig deep enough and sea water seeps in — instant moat!',
    ctl: [{ k: 'size', label: 'Size', min: 0.3, max: 3, step: 0.05 }, { k: 'strength', label: 'Speed', min: 0.1, max: 1, step: 0.05 }] },
  { id: 'smooth', name: 'Smooth', key: '3', hint: 'Run your hand over the sand to soften edges and bumps.',
    ctl: [{ k: 'size', label: 'Size', min: 0.3, max: 3, step: 0.05 }, { k: 'strength', label: 'Strength', min: 0.1, max: 1, step: 0.05 }] },
  { id: 'flatten', name: 'Flatten', key: '4', hint: 'Pat the sand level with wherever you first press down.',
    ctl: [{ k: 'size', label: 'Size', min: 0.3, max: 3, step: 0.05 }, { k: 'strength', label: 'Strength', min: 0.1, max: 1, step: 0.05 }] },
  { id: 'wet', name: 'Wet & Pack', key: '5', hint: 'Sprinkle water to pack sand firm. Packed sand is darker and holds steep walls.',
    ctl: [{ k: 'size', label: 'Size', min: 0.3, max: 3, step: 0.05 }, { k: 'strength', label: 'Strength', min: 0.1, max: 1, step: 0.05 }] },
  { id: 'crumble', name: 'Crumble', key: '6', hint: 'Dry packed sand out and watch it crumble back into soft piles.',
    ctl: [{ k: 'size', label: 'Size', min: 0.3, max: 3, step: 0.05 }, { k: 'strength', label: 'Strength', min: 0.1, max: 1, step: 0.05 }] },
  { id: 'carve', name: 'Carve', key: '7', hint: 'A fine knife for doors, windows, grooves and steps. Works best on packed sand.',
    ctl: [{ k: 'size', label: 'Width', min: 0.08, max: 0.6, step: 0.01 }, { k: 'strength', label: 'Depth', min: 0.1, max: 1, step: 0.05 }] },
  { id: 'wall', name: 'Wall', key: '8', hint: 'Drag to raise a castle wall with battlements.',
    ctl: [{ k: 'width', label: 'Width', min: 0.3, max: 1.6, step: 0.05 }, { k: 'height', label: 'Height', min: 0.4, max: 3.5, step: 0.05 }] },
  { id: 'mold', name: 'Molds', key: '9', hint: 'Press a mold into the sand. Click on top of a shape to stack another. R rotates.',
    ctl: [{ k: 'msize', label: 'Size', min: 0.4, max: 2.5, step: 0.05 }, { k: 'mheight', label: 'Height', min: 0.4, max: 2, step: 0.05 }, { k: 'rot', label: 'Turn', min: 0, max: 360, step: 5 }] },
  { id: 'decor', name: 'Decorate', key: '0', hint: 'Click to place a finishing touch. Shift-click to pick one back up.', ctl: [] },
];

const MAX_UNDO = 24;

export class Tools {
  constructor({ scene, camera, sand, decor, particles, audio, pointer }) {
    Object.assign(this, { scene, camera, sand, decor, particles, audio, pointer });
    this.tool = 'mold';
    this.params = {
      pour: { size: 1.0, strength: 0.6 }, dig: { size: 0.9, strength: 0.6 }, smooth: { size: 1.2, strength: 0.6 },
      flatten: { size: 1.2, strength: 0.7 }, wet: { size: 1.4, strength: 0.7 }, crumble: { size: 1.2, strength: 0.6 },
      carve: { size: 0.16, strength: 0.6 }, wall: { width: 0.6, height: 1.4 },
      mold: { shape: 'bucket', msize: 1, mheight: 1, rot: 0 }, decor: { item: 'flag', color: '#e63946' },
    };
    this.enabled = false;
    this.stroke = false;
    this.hasHit = false;
    this.hit = new THREE.Vector3();
    this.last = new THREE.Vector3();
    this.startH = H0;
    this.wallS = 0;
    this.stamps = [];
    this.undoStack = [];
    this.redoStack = [];
    this.onChange = () => {};
    this.onStrokeEnd = () => {};
    this.ray = new THREE.Raycaster();
    this.acc = 0;

    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(65 * 3), 3));
    this.ring = new THREE.Line(ringGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }));
    this.ring.renderOrder = 10; this.ring.frustumCulled = false; this.ring.visible = false;
    this.ghost = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: 0xfff1cf, transparent: true, opacity: 0.55, depthWrite: false }));
    this.ghost.visible = false; this.ghost.renderOrder = 9;
    this.ghostKey = '';
    scene.add(this.ring, this.ghost);
  }

  setTool(id) { this.tool = id; this.onChange(); }

  moldDims() {
    const m = this.params.mold, s = SHAPES[m.shape];
    const R = s.R * m.msize;
    return { fn: s.fn, R, Hs: R * s.ratio * m.mheight, rot: (m.rot * Math.PI) / 180 };
  }

  // ---------- undo ----------
  snapshot() { return { ...this.sand.snapshot(), decor: this.decor.serialize() }; }
  pushUndo() {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
    this.redoStack.length = 0;
    this.onChange();
  }
  _apply(s) { this.sand.restore(s); this.decor.load(s.decor); this.stamps.length = 0; }
  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(this.snapshot());
    this._apply(this.undoStack.pop());
    this.onChange(); this.onStrokeEnd();
  }
  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(this.snapshot());
    this._apply(this.redoStack.pop());
    this.onChange(); this.onStrokeEnd();
  }
  clearHistory() { this.undoStack.length = 0; this.redoStack.length = 0; this.onChange(); }

  // ---------- strokes ----------
  _cast() {
    this.ray.setFromCamera(this.pointer.ndc, this.camera);
    this.hasHit = this.pointer.inside && this.sand.raycast(this.ray.ray.origin, this.ray.ray.direction, this.hit);
    return this.hasHit;
  }

  begin(shift) {
    if (!this.enabled || this.stroke) return;
    if (!this._cast()) return;
    const { x, z } = this.hit, P = this.params[this.tool];
    if (this.tool === 'decor') {
      if (shift) {
        const snap = this.snapshot();
        if (this.decor.removeNear(x, z)) { this.undoStack.push(snap); this.redoStack.length = 0; this.audio.pop(0.7); this.onChange(); this.onStrokeEnd(); }
      } else {
        this.pushUndo();
        this.decor.add(P.item, x, z, { color: P.color });
        this.audio.pop(1);
        this.particles.burst(x, this.hit.y, z, 0.1, 10, 1.2);
        this.onStrokeEnd();
      }
      return;
    }
    this.pushUndo();
    if (this.tool === 'mold') {
      const d = this.moldDims();
      this.stamps.push({ ...d, x, z, base: this.sand.heightAt(x, z), t: 0 });
      this.audio.thump();
      this.particles.burst(x, this.hit.y, z, d.R * 0.9, 50, 2.2);
      return;
    }
    this.stroke = true;
    this.startH = this.hit.y;
    this.last.copy(this.hit);
    this.wallS = 0;
    if (this.tool === 'wall') {
      this.sand.wall(x, z, x, z, this.startH + P.height, P.width / 2, 0, Math.max(0.26, P.width * 0.55), Math.min(0.3, P.height * 0.22));
      this.audio.thump(0.5);
    }
    this.audio.setSculpt(this.tool === 'wet' ? 0.5 : 1);
  }

  end() {
    if (!this.stroke) return;
    this.stroke = false;
    this.audio.setSculpt(0);
    this.onStrokeEnd();
  }
  cancel() { if (this.stroke) { this.end(); this.undo(); } }

  update(dt) {
    // molds rising out of the sand
    for (let i = this.stamps.length - 1; i >= 0; i--) {
      const s = this.stamps[i];
      s.t = Math.min(1, s.t + dt / 0.16);
      const e = 1 - (1 - s.t) * (1 - s.t);
      this.sand.stamp(s.fn, s.x, s.z, s.R, s.Hs, s.rot, s.base, e);
      if (s.t >= 1) { this.stamps.splice(i, 1); this.onStrokeEnd(); }
    }

    if (!this.enabled) { this.ring.visible = this.ghost.visible = false; return; }
    if (!this.stroke || this.pointer.moved || !this.hasHit) this._cast();
    this.pointer.moved = false;
    const P = this.params[this.tool];
    if (this.stroke && this.hasHit) this._applyStroke(dt, P);
    this._updateCursor(P);
  }

  _applyStroke(dt, P) {
    const { sand, particles } = this, { x, z } = this.hit, y = sand.heightAt(x, z);
    const rnd = () => Math.random() * 2 - 1;
    this.acc += dt;
    const puff = this.acc > 0.016; if (puff) this.acc = 0;
    switch (this.tool) {
      case 'pour':
        sand.pour(x, z, P.size, P.strength * 5 * dt);
        if (puff) for (let i = 0; i < 5; i++) {
          const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * P.size * 0.45;
          particles.sandGrain(x + Math.cos(a) * r, y + 2.4 + Math.random() * 0.8, z + Math.sin(a) * r, rnd() * 0.3, -2 - Math.random() * 2, rnd() * 0.3, 1.4);
        }
        break;
      case 'dig':
        sand.dig(x, z, P.size, P.strength * 5 * dt, false);
        if (puff) for (let i = 0; i < 2; i++) particles.sandGrain(x + rnd() * P.size * 0.4, y + 0.1, z + rnd() * P.size * 0.4, rnd() * 2.5, 2.5 + Math.random() * 2, rnd() * 2.5, 0.8);
        break;
      case 'smooth': sand.smooth(x, z, P.size, P.strength * 14 * dt); break;
      case 'flatten': sand.flatten(x, z, P.size, this.startH, P.strength * 10 * dt); break;
      case 'wet':
        sand.pack(x, z, P.size, P.strength * 5 * dt);
        if (puff) for (let i = 0; i < 3; i++) {
          const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * P.size * 0.8;
          particles.droplet(x + Math.cos(a) * r, y + 1.8 + Math.random(), z + Math.sin(a) * r, 0, -3, 0, 1.2);
        }
        break;
      case 'crumble':
        sand.pack(x, z, P.size, -P.strength * 4 * dt);
        if (puff) particles.sandGrain(x + rnd() * P.size * 0.6, y + 0.1, z + rnd() * P.size * 0.6, rnd(), 1.5, rnd(), 0.6);
        break;
      case 'carve': {
        const dx = x - this.last.x, dz = z - this.last.z, d = Math.hypot(dx, dz);
        const n = Math.max(1, Math.ceil(d / (P.size * 0.4)));
        for (let i = 1; i <= n; i++) sand.dig(this.last.x + (dx * i) / n, this.last.z + (dz * i) / n, P.size, P.strength * 3.5 * dt, true);
        this.last.copy(this.hit);
        break;
      }
      case 'wall': {
        const dx = x - this.last.x, dz = z - this.last.z, d = Math.hypot(dx, dz);
        if (d > CELL * 0.6) {
          sand.wall(this.last.x, this.last.z, x, z, this.startH + P.height, P.width / 2, this.wallS, Math.max(0.26, P.width * 0.55), Math.min(0.3, P.height * 0.22));
          this.wallS += d;
          this.last.copy(this.hit);
          if (puff) particles.sandGrain(x + rnd() * 0.3, y + 0.2, z + rnd() * 0.3, rnd(), 2, rnd(), 0.6);
        }
        break;
      }
    }
  }

  _updateCursor(P) {
    const show = this.hasHit;
    const isMold = this.tool === 'mold';
    this.ring.visible = show && !isMold;
    this.ghost.visible = show && isMold;
    if (!show) return;
    const { x, z } = this.hit;
    if (isMold) {
      const d = this.moldDims(), key = `${this.params.mold.shape}|${d.R.toFixed(3)}|${d.Hs.toFixed(3)}`;
      if (key !== this.ghostKey) {
        this.ghost.geometry.dispose();
        this.ghost.geometry = ghostGeometry(d.fn, d.R, d.Hs);
        this.ghostKey = key;
      }
      this.ghost.position.set(x, this.sand.heightAt(x, z) + 0.01, z);
      this.ghost.rotation.y = -d.rot;
      return;
    }
    const R = this.tool === 'wall' ? P.width / 2 : this.tool === 'decor' ? 0.22 : P.size;
    const arr = this.ring.geometry.attributes.position.array;
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R;
      arr[i * 3] = px; arr[i * 3 + 1] = this.sand.heightAt(px, pz) + 0.04; arr[i * 3 + 2] = pz;
    }
    this.ring.geometry.attributes.position.needsUpdate = true;
  }
}
