// Life around the beach: banner planes, parasailers, gulls, sailboats and clouds.
import * as THREE from 'three';
import { std } from './materials.js';

const MESSAGES = [
  ['WELCOME TO SANDY SHORES', '#fffaf0', '#e63946'],
  ['BUILD IT BIGGER!', '#ffd23f', '#1d3557'],
  ["CAPTAIN CRAB'S SEAFOOD SHACK", '#fffaf0', '#0077b6'],
  ["DON'T FORGET THE SUNSCREEN", '#ff7b54', '#ffffff'],
  ['ICE COLD LEMONADE  ·  PIER 3', '#fff3b0', '#d00000'],
  ["LIFE'S A BEACH", '#2ec4b6', '#ffffff'],
  ['SURF LESSONS DAILY', '#fffaf0', '#7209b7'],
  ['MARRY ME, SANDY?', '#ffc8dd', '#c9184a'],
];

function bannerTexture([text, bg, fg]) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 2048, 320);
  g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(16, 16, 2016, 288);
  let fs = 200;
  const font = () => `900 ${fs}px "Arial Black", Impact, "Segoe UI Black", sans-serif`;
  g.font = font();
  const w = g.measureText(text).width;
  if (w > 1860) { fs *= 1860 / w; g.font = font(); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 1024, 170);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

function makeAirplane(color) {
  const g = new THREE.Group(), body = std(color, { roughness: 0.4 }), white = std(0xffffff, { roughness: 0.45 });
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 3.2, 6, 14), body); fus.rotation.z = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 8.4), white); wing.position.set(-0.5, 0.62, 0);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 2.8), white); tail.position.set(2.0, 0.15, 0);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.1), body); fin.position.set(2.0, 0.65, 0);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), std(0x8fd3ff, { roughness: 0.1 })); glass.scale.set(1.2, 0.75, 0.85); glass.position.set(-0.9, 0.3, 0);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 10), white); nose.rotation.z = Math.PI / 2; nose.position.x = -2.35;
  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.6, 0.22), std(0x333333)); prop.position.x = -2.3;
  g.add(fus, wing, tail, fin, glass, nose, prop);
  for (const s of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.16, 12), std(0x222222)); wheel.rotation.x = Math.PI / 2; wheel.position.set(-0.9, -0.85, s * 0.75);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), white); strut.position.set(-0.9, -0.55, s * 0.7);
    g.add(wheel, strut);
  }
  g.userData.prop = prop;
  g.scale.setScalar(1.8);
  return g;
}

class BannerPlane {
  constructor(scene, { x, y, z, speed, color, msg }) {
    this.speed = speed; this.msg = msg; this.baseY = y;
    this.rig = new THREE.Group(); this.rig.position.set(x, y, z);
    this.plane = makeAirplane(color);
    const L = 38, Hh = L * (320 / 2048), lead = 13;
    this.L = L;
    const geo = new THREE.PlaneGeometry(L, Hh, 48, 4); geo.translate(lead + L / 2, -1.2, 0);
    this.base = geo.attributes.position.array.slice();
    this.lead = lead;
    this.banner = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: bannerTexture(MESSAGES[msg]), side: THREE.DoubleSide }));
    const ropeGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(lead, -1.2 + Hh / 2, 0), new THREE.Vector3(5, 0, 0), new THREE.Vector3(lead, -1.2 - Hh / 2, 0)]);
    const rope = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0x555555 }));
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, Hh + 0.3, 6), std(0x555555)); bar.position.set(lead, -1.2, 0);
    this.rig.add(this.plane, this.banner, rope, bar);
    scene.add(this.rig);
  }
  update(dt, t) {
    const r = this.rig;
    r.position.x -= this.speed * dt;
    r.position.y = this.baseY + Math.sin(t * 0.5 + this.baseY) * 0.6;
    this.plane.userData.prop.rotation.x += dt * 40;
    this.plane.rotation.x = Math.sin(t * 0.8) * 0.05;
    if (r.position.x < -430) {
      r.position.x = 430 + Math.random() * 260;
      this.msg = (this.msg + 2) % MESSAGES.length;
      this.banner.material.map.dispose();
      this.banner.material.map = bannerTexture(MESSAGES[this.msg]);
    }
    const arr = this.banner.geometry.attributes.position.array, b = this.base;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = b[i] - this.lead, f = Math.min(1, bx / 7);
      arr[i + 2] = Math.sin(bx * 0.42 - t * 5.5) * 0.75 * f;
      arr[i + 1] = b[i + 1] + Math.sin(bx * 0.27 - t * 4) * 0.3 * f;
    }
    this.banner.geometry.attributes.position.needsUpdate = true;
  }
}

function stripedCanopy(colors) {
  const ws = 18, geo = new THREE.SphereGeometry(3.4, ws, 6, 0, Math.PI * 2, 0, Math.PI / 2.5).toNonIndexed();
  const p = geo.attributes.position, col = new Float32Array(p.count * 3);
  const pal = colors.map((c) => new THREE.Color(c));
  for (let f = 0; f < p.count / 3; f++) {
    const cx = p.getX(f * 3) + p.getX(f * 3 + 1) + p.getX(f * 3 + 2), cz = p.getZ(f * 3) + p.getZ(f * 3 + 1) + p.getZ(f * 3 + 2);
    const seg = Math.floor(((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2)) * ws - 1e-4);
    const c = pal[Math.floor(seg / 2) % pal.length];
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (f * 3 + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.scale(1, 0.75, 1);
  return new THREE.Mesh(geo, std(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }));
}

function wakeTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 256, 0);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.beginPath(); g.moveTo(0, 26); g.lineTo(256, 0); g.lineTo(256, 64); g.lineTo(0, 38); g.fill();
  return new THREE.CanvasTexture(c);
}

class Parasail {
  constructor(scene, { x, z, dir, speed, colors, wake }) {
    this.dir = dir; this.speed = speed;
    const g = (this.g = new THREE.Group());
    g.position.set(x, 0, z); g.rotation.y = dir > 0 ? 0 : Math.PI;
    // boat, facing +x
    const boat = (this.boat = new THREE.Group());
    const hull = new THREE.Mesh(new THREE.BoxGeometry(5, 0.9, 1.9), std(0xffffff, { roughness: 0.3 })); hull.position.y = 0.35;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2, 4), std(0xffffff, { roughness: 0.3 })); bow.rotation.z = -Math.PI / 2; bow.rotation.x = Math.PI / 4; bow.scale.set(1, 1, 0.66); bow.position.set(3.4, 0.35, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.22, 1.95), std(colors[0])); stripe.position.y = 0.55;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 1.4), std(0x9ad1f5, { roughness: 0.15 })); cabin.position.set(0.6, 1.1, 0);
    const wk = new THREE.Mesh(new THREE.PlaneGeometry(22, 5), new THREE.MeshBasicMaterial({ map: wake, transparent: true, depthWrite: false, fog: false }));
    wk.rotation.x = -Math.PI / 2; wk.position.set(-12.5, 0.12, 0); wk.renderOrder = 3;
    boat.add(hull, bow, stripe, cabin, wk);
    // chute + rider, trailing behind and above
    const chute = (this.chute = new THREE.Group());
    chute.position.set(-19, 13, 0);
    const canopy = stripedCanopy(colors); canopy.position.y = 1.2; canopy.rotation.z = -0.5;
    const rider = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 4, 8), std(colors[1 % colors.length]));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), std(0xf1c9a5)); head.position.y = 0.62;
    const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.6, 4, 8), std(0x264653)); legs.position.set(0.3, -0.5, 0); legs.rotation.z = 1.0;
    rider.add(torso, head, legs); rider.position.set(1.6, -4.2, 0);
    const linePts = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const rim = new THREE.Vector3(Math.cos(a) * 3.2, 0.25, Math.sin(a) * 3.2).applyAxisAngle(new THREE.Vector3(0, 0, 1), -0.5).add(new THREE.Vector3(0, 1.2, 0));
      linePts.push(rim, new THREE.Vector3(1.6, -3.7, 0));
    }
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(linePts), new THREE.LineBasicMaterial({ color: 0xeeeeee }));
    chute.add(canopy, rider, lines);
    this.tow = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.4, 0.9, 0), new THREE.Vector3(-17.4, 8.9, 0)]), new THREE.LineBasicMaterial({ color: 0xdddddd }));
    g.add(boat, chute, this.tow);
    scene.add(g);
  }
  update(dt, t) {
    const g = this.g;
    g.position.x += this.dir * this.speed * dt;
    if (g.position.x * this.dir > 420) g.position.x = -this.dir * (420 + Math.random() * 150);
    this.boat.position.y = Math.sin(t * 1.7 + g.position.z) * 0.15;
    this.boat.rotation.z = 0.06 + Math.sin(t * 1.3) * 0.03;
    const cy = 13 + Math.sin(t * 0.6 + g.position.z) * 0.8, cz = Math.sin(t * 0.4) * 1.2;
    this.chute.position.set(-19, cy, cz);
    this.chute.rotation.x = Math.sin(t * 0.4) * 0.08;
    const a = this.tow.geometry.attributes.position.array;
    a[3] = -17.4; a[4] = cy - 4.1; a[5] = cz;
    this.tow.geometry.attributes.position.needsUpdate = true;
  }
}

function makeGull() {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), tip = new THREE.MeshBasicMaterial({ color: 0x9aa5b1, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat); body.scale.set(2.4, 0.8, 0.8);
  g.add(body);
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    const inner = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.18, 0, 0), new THREE.Vector3(0.2, 0, 0), new THREE.Vector3(0.1, 0, s * 0.7), new THREE.Vector3(-0.18, 0, 0), new THREE.Vector3(0.1, 0, s * 0.7), new THREE.Vector3(-0.12, 0, s * 0.7)]), mat);
    const outer = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0.1, 0, s * 0.7), new THREE.Vector3(-0.12, 0, s * 0.7), new THREE.Vector3(-0.2, 0, s * 1.35)]), tip);
    w.add(inner, outer); g.add(w); wings.push([w, s]);
  }
  g.userData.wings = wings;
  return g;
}

function cloudTexture(seed) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 26; i++) {
    const x = 90 + rnd() * 332, y = 150 - Math.sin(((x - 90) / 332) * Math.PI) * rnd() * 80 + rnd() * 20, r = 34 + rnd() * 52;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // soft grey underside
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, 110, 0, 215);
  sh.addColorStop(0, 'rgba(160,190,215,0)'); sh.addColorStop(1, 'rgba(150,180,210,0.5)');
  g.fillStyle = sh; g.fillRect(0, 0, 512, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSailboat(color) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 1.8), std(0xffffff)); hull.position.y = 0.4;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 9, 6), std(0xdddddd)); mast.position.y = 5;
  const tri = (pts, col) => { const s = new THREE.Shape(); s.moveTo(pts[0], pts[1]); s.lineTo(pts[2], pts[3]); s.lineTo(pts[4], pts[5]); return new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); };
  g.add(hull, mast, tri([0.2, 1.3, 0.2, 9.3, 3.6, 1.3], 0xffffff), tri([-0.2, 1.6, -0.2, 8.2, -2.8, 1.6], color));
  return g;
}

export function buildFlyers(scene) {
  const planes = [
    new BannerPlane(scene, { x: 150, y: 21, z: -92, speed: 15, color: 0xe63946, msg: 0 }),
    new BannerPlane(scene, { x: 640, y: 27, z: -135, speed: 17, color: 0xffb703, msg: 1 }),
  ];
  const wake = wakeTexture();
  const sails = [
    new Parasail(scene, { x: -150, z: -58, dir: 1, speed: 8.5, colors: ['#ff595e', '#ffca3a', '#ffffff'], wake }),
    new Parasail(scene, { x: 260, z: -105, dir: -1, speed: 10, colors: ['#3a86ff', '#ffffff', '#8338ec'], wake }),
  ];
  const gulls = [];
  for (let i = 0; i < 7; i++) {
    const m = makeGull(); scene.add(m);
    gulls.push({ m, cx: -30 + Math.random() * 60, cz: -30 + Math.random() * 30, cy: 9 + Math.random() * 9, r: 9 + Math.random() * 16, w: (0.25 + Math.random() * 0.2) * (i % 2 ? 1 : -1), ph: Math.random() * 6, flap: 5 + Math.random() * 3 });
  }
  const boats = [];
  [[-260, -260, 0xff595e, 2.2], [120, -360, 0x3a86ff, 1.6], [330, -230, 0xffca3a, -1.8]].forEach(([x, z, c, v]) => {
    const b = makeSailboat(c); b.position.set(x, 0, z); b.scale.setScalar(2.6); if (v < 0) b.rotation.y = Math.PI;
    scene.add(b); boats.push({ b, v });
  });
  const texs = [cloudTexture(11), cloudTexture(4242), cloudTexture(977), cloudTexture(31337)];
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texs[i % texs.length], transparent: true, depthWrite: false, fog: false, opacity: 0.95 }));
    const front = i < 17, ang = front ? Math.PI * (1.08 + 0.84 * Math.random()) : Math.random() * Math.PI, rad = 650 + Math.random() * 700;
    const w = 260 + Math.random() * 300;
    sp.scale.set(w, w * 0.5, 1);
    sp.position.set(Math.cos(ang) * rad, 90 + Math.random() * 230 + (rad - 650) * 0.05, Math.sin(ang) * rad);
    sp.renderOrder = -5;
    scene.add(sp); clouds.push(sp);
  }

  return {
    planeProximity: 0,
    update(dt, t, camera) {
      let prox = 0;
      for (const p of planes) { p.update(dt, t); prox = Math.max(prox, 1 - Math.abs(p.rig.position.x - camera.position.x) / 230); }
      this.planeProximity = Math.max(0, prox);
      for (const s of sails) s.update(dt, t);
      for (const g of gulls) {
        const a = t * g.w + g.ph;
        g.m.position.set(g.cx + Math.cos(a) * g.r, g.cy + Math.sin(t * 0.5 + g.ph) * 1.5, g.cz + Math.sin(a) * g.r);
        g.m.rotation.y = -a - (g.w > 0 ? Math.PI / 2 : -Math.PI / 2);
        const glide = Math.sin(t * 0.3 + g.ph * 2) > 0.3 ? 0.15 : 1;
        for (const [w, s] of g.m.userData.wings) w.rotation.x = -s * (0.15 + Math.sin(t * g.flap + g.ph) * 0.55 * glide);
      }
      for (const o of boats) {
        o.b.position.x += o.v * dt; if (Math.abs(o.b.position.x) > 520) o.b.position.x = -Math.sign(o.v) * 520;
        o.b.rotation.z = Math.sin(t * 0.7 + o.b.position.z) * 0.04; o.b.position.y = Math.sin(t * 0.9 + o.b.position.z) * 0.25;
      }
      for (const c of clouds) { c.position.x += dt * 2.2; if (c.position.x > 1400) c.position.x = -1400; }
    },
  };
}
