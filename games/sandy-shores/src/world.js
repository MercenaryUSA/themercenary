// The beach itself: sky, sun, sea, surrounding sand, palms and beach clutter.
import * as THREE from 'three';
import { H0, HALF } from './sand.js';
import { SUN_DIR, COL, GLSL_NOISE, std } from './materials.js';
import { stripedCone } from './decor.js';

const sm = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  let fx = x - xi, fz = z - zi; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  return (hash(xi, zi) * (1 - fx) + hash(xi + 1, zi) * fx) * (1 - fz) + (hash(xi, zi + 1) * (1 - fx) + hash(xi + 1, zi + 1) * fx) * fz;
}

export function beachHeight(x, z) {
  const d = Math.max(0, -13 - z);
  let h = H0 - 0.05 * d - 0.02 * d * d;
  const r = Math.max(Math.abs(x), Math.abs(z));
  const a = sm(12.5, 26, r) * sm(-17, -12.5, z);
  if (a > 0) h += a * ((noise(x * 0.07, z * 0.07) - 0.4) * 1.6 + noise(x * 0.25 + 7, z * 0.25) * 0.3 + noise(x * 1.3, z * 0.5) * 0.06 + sm(24, 95, z) * 8);
  return Math.max(h, -9);
}

const shadow = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

// ---------- sky ----------
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN_DIR }, uHor: { value: COL.horizon }, uMid: { value: COL.mid }, uZen: { value: COL.zenith }, uSunCol: { value: COL.sun } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `
uniform vec3 uSun, uHor, uMid, uZen, uSunCol; varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir); float h = max(d.y, 0.0);
  vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.22, h));
  col = mix(col, uZen, smoothstep(0.15, 0.85, h));
  float s = max(dot(d, uSun), 0.0);
  col += uSunCol * (pow(s, 1400.0) * 9.0 + pow(s, 90.0) * 0.35 + pow(s, 8.0) * 0.13);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

// ---------- sea ----------
function makeOcean() {
  const geo = new THREE.PlaneGeometry(2400, 1012, 200, 126);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 12 - 506);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uSun: { value: SUN_DIR }, uSunCol: { value: COL.sun }, uHor: { value: COL.horizon }, uZen: { value: COL.zenith },
      uShallow: { value: new THREE.Color(0x55e0cf) }, uMidW: { value: new THREE.Color(0x12a5c9) }, uDeep: { value: new THREE.Color(0x0a5ea8) },
    },
    vertexShader: `
uniform float uTime; varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  float off = smoothstep(-13.0, -19.0, w.z);
  w.y += (0.11 * sin(uTime * 0.55 + w.x * 0.045) + 0.05 * sin(uTime * 0.9 + w.x * 0.11 + 1.3)) * off;
  float deep = smoothstep(-26.0, -60.0, w.z);
  w.y += deep * (0.22 * sin(w.x * 0.07 + uTime * 0.8) + 0.18 * sin(w.z * 0.09 + uTime * 0.6));
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `
uniform float uTime; uniform vec3 uSun, uSunCol, uHor, uZen, uShallow, uMidW, uDeep; varying vec3 vW;
${GLSL_NOISE}
float wv(vec2 p, float t){
  return sNoise(p * 0.35 + vec2(t * 0.25, t * 0.18)) + 0.5 * sNoise(p * 0.9 - vec2(t * 0.3, -t * 0.22)) + 0.25 * sNoise(p * 2.1 + vec2(-t * 0.4, t * 0.35));
}
void main(){
  float inPlot = step(-12.6, vW.z);
  float d0 = max(0.0, -13.0 - vW.z);
  float depth = mix(vW.y - (${H0.toFixed(2)} - 0.05 * d0 - 0.02 * d0 * d0), 0.55, inPlot);
  if (depth < 0.0) discard;
  float dist = length(cameraPosition - vW);
  vec2 uv = vW.xz; float t = uTime; float e = 0.18;
  float h0 = wv(uv, t), hx = wv(uv + vec2(e, 0.0), t), hz = wv(uv + vec2(0.0, e), t);
  float str = 0.42 * mix(1.0, 0.25, smoothstep(40.0, 420.0, dist));
  vec3 N = normalize(vec3(-(hx - h0) / e * str, 1.0, -(hz - h0) / e * str));
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 skyRef = mix(uHor, uZen, pow(R.y, 0.6) * 0.8);
  vec3 water = mix(uShallow, uMidW, smoothstep(0.0, 1.6, depth));
  water = mix(water, uDeep, smoothstep(1.2, 9.0, depth));
  water *= 0.85 + 0.3 * h0 * 0.57;
  vec3 col = mix(water, skyRef, fres * 0.7);
  float sd = max(dot(R, uSun), 0.0);
  col += uSunCol * (pow(sd, 420.0) * 5.0 + pow(sd, 36.0) * 0.22);
  float fn = sNoise(uv * 1.6 + vec2(0.0, t * 0.4)) * 0.6 + sNoise(uv * 4.3 - vec2(t * 0.2, 0.0)) * 0.4;
  float edge = smoothstep(0.16, 0.0, depth);
  float band = sin(vW.z * 1.05 - t * 1.25 + fn * 2.6 + sin(vW.x * 0.06) * 2.0);
  float surf = smoothstep(0.7, 1.0, band) * smoothstep(2.4, 0.15, depth) * smoothstep(0.3, 0.7, fn + 0.15);
  float foam = clamp(edge * (0.55 + fn) + surf * 0.85, 0.0, 1.0) * (1.0 - inPlot);
  col = mix(col, vec3(1.0), foam);
  float alpha = clamp(smoothstep(0.0, 0.55, depth) * 0.88 + 0.08 + foam, 0.0, 1.0);
  alpha = mix(alpha, 0.84, inPlot);
  col = mix(col, uHor, smoothstep(160.0, 900.0, dist) * 0.92);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false; m.renderOrder = 2;
  return m;
}

// ---------- beach around the plot ----------
function makeBeach(material) {
  const X0 = -180, X1 = 180, Z0 = -70, Z1 = 110;
  const nx = X1 - X0 + 1, nz = Z1 - Z0 + 1;
  const pos = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = X0 + i, z = Z0 + j, o = (i + j * nx) * 3;
    pos[o] = x; pos[o + 1] = beachHeight(x, z); pos[o + 2] = z;
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const x = X0 + i, z = Z0 + j;
    if (x >= -HALF && x + 1 <= HALF && z >= -HALF && z + 1 <= HALF) continue;
    const a = i + j * nx, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('pack', new THREE.BufferAttribute(new Float32Array(nx * nz), 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  return m;
}

// ---------- palms ----------
function frondGeometry() {
  const L = 5.2, geo = new THREE.PlaneGeometry(L, 1.5, 12, 4);
  geo.translate(L / 2, 0, 0); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), t = x / L;
    const z = p.getZ(i) * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) * (1 + 0.12 * Math.sin(t * 60));
    p.setXYZ(i, x * (1 - 0.12 * t * t), Math.sin(t * 2.0) * 0.9 - t * t * 2.6 - Math.abs(z) * 0.45, z);
  }
  geo.computeVertexNormals();
  return geo;
}
function makePalm(h, lean, frondGeo) {
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector3(lean * t * t * 3, h * t, 0)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const trunkGeo = new THREE.TubeGeometry(curve, 14, 0.3, 8, false);
  const tp = trunkGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const ring = Math.floor(i / 9), k = 1.25 - 0.5 * (ring / 14) + (ring % 2) * 0.07;
    const c = curve.getPoint(ring / 14);
    tp.setXYZ(i, c.x + (tp.getX(i) - c.x) * k, tp.getY(i), c.z + (tp.getZ(i) - c.z) * k);
  }
  trunkGeo.computeVertexNormals();
  g.add(new THREE.Mesh(trunkGeo, std(0x8a6a4a, { roughness: 0.95 })));
  const crown = new THREE.Group();
  crown.position.copy(curve.getPoint(1));
  const leaf = std(0x3f9b3a, { side: THREE.DoubleSide, roughness: 0.7 }), leaf2 = std(0x57b547, { side: THREE.DoubleSide, roughness: 0.7 });
  for (let k = 0; k < 13; k++) {
    const f = new THREE.Mesh(frondGeo, k % 2 ? leaf : leaf2);
    f.rotation.set(0, (k / 13) * Math.PI * 2 + Math.random() * 0.3, 0.35 - (k % 3) * 0.3 - Math.random() * 0.15);
    f.scale.setScalar(0.85 + Math.random() * 0.3);
    f.userData.rz = f.rotation.z; f.userData.ph = Math.random() * 6;
    crown.add(f);
  }
  for (let k = 0; k < 3; k++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), std(0x5b3d24));
    c.position.set(Math.cos(k * 2.1) * 0.35, -0.35, Math.sin(k * 2.1) * 0.35);
    crown.add(c);
  }
  g.add(crown);
  g.userData.crown = crown;
  return shadow(g);
}

// ---------- beach clutter ----------
function makeProps() {
  const g = new THREE.Group();
  // umbrella
  const um = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5, 8), std(0xf5f0e6));
  pole.position.y = 2.5;
  const top = new THREE.Mesh(stripedCone(3.3, 1.1, 16, '#ff5a5f', '#fffaf0'), std(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }));
  top.position.y = 4.9;
  um.add(pole, top);
  um.position.set(-16.5, beachHeight(-16.5, 2.5) - 0.2, 2.5); um.rotation.z = 0.12; um.rotation.x = -0.08;
  g.add(um);
  // towel
  const tc = document.createElement('canvas'); tc.width = 64; tc.height = 128;
  const tg = tc.getContext('2d');
  ['#2ec4b6', '#fffaf0', '#ffbf69', '#fffaf0'].forEach((c, i) => { for (let k = 0; k < 4; k++) { tg.fillStyle = c; tg.fillRect(0, (k * 4 + i) * 8, 64, 8); } });
  const tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace;
  const towel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 4.4), std(0xffffff, { map: tt, roughness: 1 }));
  towel.position.set(-16.2, beachHeight(-16.2, 4.2) + 0.04, 4.2); towel.rotation.y = 0.25;
  g.add(towel);
  // beach ball
  const bg = new THREE.SphereGeometry(0.75, 24, 16).toNonIndexed();
  const bp = bg.attributes.position, bc = new Float32Array(bp.count * 3);
  const pal = ['#ff595e', '#ffffff', '#ffca3a', '#ffffff', '#1982c4', '#ffffff'].map((c) => new THREE.Color(c));
  for (let f = 0; f < bp.count / 3; f++) {
    const cx = bp.getX(f * 3) + bp.getX(f * 3 + 1) + bp.getX(f * 3 + 2), cz = bp.getZ(f * 3) + bp.getZ(f * 3 + 1) + bp.getZ(f * 3 + 2);
    const c = pal[Math.floor(((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2)) * 6 - 1e-4)] || pal[0];
    for (let k = 0; k < 3; k++) bc.set([c.r, c.g, c.b], (f * 3 + k) * 3);
  }
  bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const ball = new THREE.Mesh(bg, std(0xffffff, { vertexColors: true, roughness: 0.35 }));
  ball.position.set(-13.4, beachHeight(-13.4, 7) + 0.72, 7); ball.rotation.set(0.5, 0.3, 0.4);
  g.add(ball);
  // bucket & spade
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.45, 0.95, 20, 1, true), std(0xff4d6d, { side: THREE.DoubleSide, roughness: 0.4 }));
  bucket.position.set(13.3, beachHeight(13.3, 6.2) + 0.45, 6.2);
  const bb = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), std(0xff4d6d)); bb.rotation.x = -Math.PI / 2; bb.position.y = -0.45; bucket.add(bb);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(0.58, 20), std(0xdcbc85, { roughness: 1 })); fill.rotation.x = -Math.PI / 2; fill.position.y = 0.3; bucket.add(fill);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 6, 20, Math.PI), std(0xffffff)); handle.position.y = 0.42; handle.rotation.x = 0.5; bucket.add(handle);
  g.add(bucket);
  const spade = new THREE.Group();
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), std(0xffd23f, { roughness: 0.4 })); sh.position.y = 1.1;
  const sb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.06), std(0xffd23f, { roughness: 0.4 })); sb.position.y = 0.2;
  const sg = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 14), std(0xffd23f, { roughness: 0.4 })); sg.position.y = 1.95;
  spade.add(sh, sb, sg);
  spade.position.set(14.6, beachHeight(14.6, 5.2) - 0.1, 5.2); spade.rotation.set(0.25, 0.6, -0.2);
  g.add(spade);
  // flip-flops
  for (let k = 0; k < 2; k++) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 10), std(0x3a86ff, { roughness: 0.6 }));
    f.scale.set(1, 0.18, 1); f.rotation.set(Math.PI / 2, 0, 0.4 + k * 0.5);
    f.position.set(-13.2 + k * 0.7, beachHeight(-13.2, 1.5) + 0.05, 1.5 + k * 0.3); f.rotation.order = 'YXZ'; f.rotation.set(Math.PI / 2, 0.4 + k * 0.6, 0);
    g.add(f);
  }
  return shadow(g);
}

// ---------- the wave that washes the plot clean ----------
export class Tide {
  constructor(scene, sand, decor, audio) {
    Object.assign(this, { sand, decor, audio });
    const geo = new THREE.PlaneGeometry(34, 16, 1, 1); geo.rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uTime, uAlpha; varying vec2 vUv; varying vec3 vW;
${GLSL_NOISE}
void main(){
  float lead = 1.0 - vUv.y;
  float n = sNoise(vec2(vW.x * 1.4, vW.z * 1.4 - uTime * 3.0)) * 0.6 + sNoise(vW.xz * 4.0 + uTime) * 0.4;
  float foam = smoothstep(0.72, 0.98, lead + n * 0.22) + smoothstep(0.5, 0.9, n) * 0.35 * lead;
  float a = smoothstep(0.0, 0.4, lead) * smoothstep(1.0, 0.985, lead + n * 0.02) * smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x) * uAlpha;
  vec3 col = mix(vec3(0.33, 0.86, 0.84), vec3(1.0), clamp(foam, 0.0, 1.0));
  gl_FragColor = vec4(col, a * (0.6 + 0.4 * clamp(foam, 0.0, 1.0)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.visible = false; this.mesh.renderOrder = 5;
    scene.add(this.mesh);
    this.t = -1; this.drying = 0;
  }
  get busy() { return this.t >= 0; }
  start(done) {
    if (this.busy) return;
    this.t = 0; this.done = done; this.mesh.visible = true;
    this.audio.whoosh();
  }
  update(dt, time) {
    if (this.drying > 0) { this.drying -= dt; if (!this.sand.dry(Math.exp(-dt * 0.9)) || this.drying <= 0) { this.drying = 0; } }
    if (this.t < 0) return;
    this.t += dt;
    const T = 2.6, t = this.t;
    this.mat.uniforms.uTime.value = time;
    if (t < T) {
      const front = -19 + (t / T) * 33;
      this.mesh.position.set(0, H0 + 0.32 + Math.sin((t / T) * Math.PI) * 0.25, front - 8);
      this.mat.uniforms.uAlpha.value = Math.min(1, t / 0.35);
      this.sand.wash(front - 1.2, Math.min(1, dt * 7));
      this.decor.removeBehind(front - 1.5);
    } else {
      const k = (t - T) / 1.3;
      this.mesh.position.z = 14 - 8 - k * 5;
      this.mat.uniforms.uAlpha.value = Math.max(0, 1 - k);
      this.sand.wash(99, Math.min(1, dt * 9));
      if (k >= 1) {
        this.t = -1; this.mesh.visible = false;
        this.sand.settleFlat(); this.decor.clear();
        this.drying = 6;
        if (this.done) this.done();
      }
    }
  }
}

// ---------- assemble ----------
export function buildWorld(scene, sandMaterial) {
  scene.fog = new THREE.Fog(COL.horizon, 220, 1300);
  const sky = makeSky(); scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0xe8cf9f, 1.15);
  const sun = new THREE.DirectionalLight(0xfff1d6, 3.1);
  sun.position.copy(SUN_DIR).multiplyScalar(70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 5; sc.far = 160;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.045;
  scene.add(hemi, sun, sun.target);

  const ocean = makeOcean(); scene.add(ocean);
  scene.add(makeBeach(sandMaterial));
  scene.add(makeProps());

  const frondGeo = frondGeometry(), palms = [];
  [[-20, -4, 10, 0.5], [-25, 5, 12, -0.3], [21, 1, 11, -0.5], [27, -7, 9, 0.4], [19, 17, 12, 0.3], [-33, 30, 13, 0.4], [36, 40, 12, -0.4], [-48, -2, 11, 0.2], [52, 8, 12, -0.2]]
    .forEach(([x, z, h, lean], i) => {
      const p = makePalm(h, lean, frondGeo);
      p.position.set(x, beachHeight(x, z) - 0.3, z); p.rotation.y = i * 1.7;
      p.userData.ph = i * 1.3;
      scene.add(p); palms.push(p);
    });

  // hazy islands on the horizon
  [[-620, -950, 260, 70], [-380, -1000, 150, 40], [540, -900, 220, 55]].forEach(([x, z, w, h]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4f9a7c }));
    m.scale.set(w, h, w * 0.5); m.position.set(x, -2, z); scene.add(m);
  });

  return {
    update(t, camera) {
      sky.position.copy(camera.position);
      ocean.material.uniforms.uTime.value = t;
      for (const p of palms) {
        p.rotation.z = Math.sin(t * 0.7 + p.userData.ph) * 0.018;
        for (const f of p.userData.crown.children) if (f.userData.rz !== undefined) f.rotation.z = f.userData.rz + Math.sin(t * 1.6 + f.userData.ph) * 0.06;
      }
    },
  };
}
