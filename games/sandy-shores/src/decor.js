// Little things to dress a castle with: flags, shells, starfish, pebbles, parasols.
import * as THREE from 'three';
import { std } from './materials.js';

export const DECOR = {
  flag: { name: 'Flag', emoji: '🚩' },
  shell: { name: 'Shell', emoji: '🐚' },
  starfish: { name: 'Starfish', emoji: '⭐' },
  pebble: { name: 'Pebble', emoji: '🪨' },
  parasol: { name: 'Parasol', emoji: '⛱️' },
};
export const FLAG_COLORS = ['#e63946', '#ff9f1c', '#ffd23f', '#2ec4b6', '#3a86ff', '#b5179e', '#ffffff'];

const shadow = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

function makeFlag(color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.5, 6), std(0xf4ead8));
  pole.position.y = 0.6;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), std(0xf2c14e, { roughness: 0.35 }));
  knob.position.y = 1.37;
  const geo = new THREE.PlaneGeometry(0.78, 0.44, 10, 2);
  geo.translate(0.39, 0, 0);
  const cloth = new THREE.Mesh(geo, std(color, { side: THREE.DoubleSide, roughness: 0.85 }));
  cloth.position.y = 1.1;
  g.add(pole, knob, cloth);
  g.userData.cloth = cloth;
  g.userData.base = geo.attributes.position.array.slice();
  g.userData.phase = Math.random() * 10;
  return g;
}
function makeShell() {
  const geo = new THREE.SphereGeometry(0.24, 18, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(x, z + 0.24);
    const ridge = 1 + 0.07 * Math.cos(a * 16);
    const fan = 0.55 + 0.45 * ((z + 0.24) / 0.48);
    p.setXYZ(i, x * ridge * fan * 1.25, Math.max(y, -0.02) * 0.42 * ridge, z);
  }
  geo.computeVertexNormals();
  const cols = [0xffe3d0, 0xffc9b5, 0xfff4e6, 0xf7b7a3, 0xe9d5ff];
  return new THREE.Mesh(geo, std(cols[(Math.random() * cols.length) | 0], { roughness: 0.4 }));
}
function makeStarfish() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.12 : 0.33, a = (i / 10) * Math.PI * 2;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 3 });
  geo.rotateX(-Math.PI / 2);
  const cols = [0xff7b54, 0xff5d73, 0xffa552];
  return new THREE.Mesh(geo, std(cols[(Math.random() * cols.length) | 0], { roughness: 0.6 }));
}
function makePebble() {
  const geo = new THREE.IcosahedronGeometry(0.17, 2);
  geo.scale(1 + Math.random() * 0.5, 0.5 + Math.random() * 0.2, 0.8 + Math.random() * 0.4);
  const cols = [0x8d99ae, 0xb8b8b0, 0x6c757d, 0xd6ccc2, 0x9a8c98];
  return new THREE.Mesh(geo, std(cols[(Math.random() * cols.length) | 0], { roughness: 0.55 }));
}
export function stripedCone(radius, height, segs, colA, colB, open = true) {
  const geo = new THREE.ConeGeometry(radius, height, segs, 1, open).toNonIndexed();
  const n = geo.attributes.position.count, col = new Float32Array(n * 3);
  const a = new THREE.Color(colA), b = new THREE.Color(colB), p = geo.attributes.position;
  for (let f = 0; f < n / 3; f++) {
    const cx = (p.getX(f * 3) + p.getX(f * 3 + 1) + p.getX(f * 3 + 2)) / 3, cz = (p.getZ(f * 3) + p.getZ(f * 3 + 1) + p.getZ(f * 3 + 2)) / 3;
    const seg = Math.floor(((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2)) * segs - 1e-4);
    const c = seg % 2 ? a : b;
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (f * 3 + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
function makeParasol(color) {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 5), std(0xe8d5b0));
  stick.position.y = 0.45;
  const top = new THREE.Mesh(stripedCone(0.55, 0.22, 12, color, '#ffffff'), std(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  top.position.y = 0.95;
  g.add(stick, top);
  g.rotation.z = 0.18;
  return g;
}

export class Decor {
  constructor(scene, sand) {
    this.sand = sand;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.items = [];
    this.seenVersion = -1;
  }

  add(type, x, z, opts = {}) {
    const color = opts.color || FLAG_COLORS[0];
    let obj;
    if (type === 'flag') obj = makeFlag(color);
    else if (type === 'shell') obj = makeShell();
    else if (type === 'starfish') obj = makeStarfish();
    else if (type === 'pebble') obj = makePebble();
    else obj = makeParasol(color);
    shadow(obj);
    const rot = opts.rot ?? Math.random() * Math.PI * 2;
    const scale = opts.scale ?? 0.9 + Math.random() * 0.3;
    const holder = new THREE.Group();
    holder.add(obj);
    holder.rotation.y = type === 'flag' ? 0 : rot;
    holder.scale.setScalar(scale);
    holder.position.set(x, this.sand.heightAt(x, z), z);
    this.group.add(holder);
    const item = { type, x, z, rot, scale, color, obj, holder };
    this.items.push(item);
    return item;
  }

  removeNear(x, z, radius = 0.6) {
    let best = -1, bd = radius * radius;
    this.items.forEach((it, i) => {
      const d = (it.x - x) ** 2 + (it.z - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    if (best < 0) return false;
    this._dispose(this.items[best]);
    this.items.splice(best, 1);
    return true;
  }
  removeBehind(z) {
    this.items = this.items.filter((it) => { if (it.z < z) { this._dispose(it); return false; } return true; });
  }
  _dispose(it) {
    this.group.remove(it.holder);
    it.holder.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
  }
  clear() { this.items.forEach((it) => this._dispose(it)); this.items = []; }

  serialize() { return this.items.map(({ type, x, z, rot, scale, color }) => ({ type, x, z, rot, scale, color })); }
  load(list) { this.clear(); (list || []).forEach((d) => this.add(d.type, d.x, d.z, d)); }

  update(t) {
    const moved = this.seenVersion !== this.sand.version;
    this.seenVersion = this.sand.version;
    for (const it of this.items) {
      if (moved) it.holder.position.y = this.sand.heightAt(it.x, it.z) - 0.02;
      if (it.type === 'flag') {
        const { cloth, base, phase } = it.obj.userData;
        const arr = cloth.geometry.attributes.position.array;
        for (let i = 0; i < arr.length; i += 3) {
          const bx = base[i];
          arr[i + 2] = Math.sin(bx * 8 - t * 7 + phase) * 0.09 * (bx / 0.78);
          arr[i + 1] = base[i + 1] + Math.sin(bx * 5 - t * 5 + phase) * 0.03 * (bx / 0.78);
        }
        cloth.geometry.attributes.position.needsUpdate = true;
      }
    }
  }
}
