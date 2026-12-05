import * as THREE from 'three';
import { Sand } from './sand.js';
import { makeSandMaterial } from './materials.js';
import { buildWorld, Tide } from './world.js';
import { buildFlyers } from './flyers.js';
import { Particles } from './particles.js';
import { Decor } from './decor.js';
import { Tools } from './tools.js';
import { Audio } from './audio.js';
import { buildShowcase } from './showcase.js';
import { initUI } from './ui.js';

const SAVE_KEY = 'sandy-shores-save-v1';
const $ = (s) => document.querySelector(s);
const canvas = $('#scene');

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 4000);

// ---------- game objects ----------
const audio = new Audio();
const sandMat = makeSandMaterial();
const sand = new Sand(sandMat);
scene.add(sand.mesh);
const world = buildWorld(scene, sandMat);
const flyers = buildFlyers(scene);
const particles = new Particles(scene, sand);
const decor = new Decor(scene, sand);
const tide = new Tide(scene, sand, decor, audio);
const pointer = { ndc: new THREE.Vector2(), inside: false, moved: false, x: 0, y: 0 };
const tools = new Tools({ scene, camera, sand, decor, particles, audio, pointer });

// ---------- camera rig ----------
const rig = {
  target: new THREE.Vector3(0, 2.6, 0), theta: 0.5, phi: 1.36, radius: 21,
  goal: { target: new THREE.Vector3(0, 2.6, 0), theta: 0.5, phi: 1.36, radius: 21 },
  damp: 6,
  update(dt) {
    const k = 1 - Math.exp(-this.damp * dt), g = this.goal;
    this.target.lerp(g.target, k);
    this.theta += (g.theta - this.theta) * k; this.phi += (g.phi - this.phi) * k; this.radius += (g.radius - this.radius) * k;
    const sp = Math.sin(this.phi);
    camera.position.set(this.target.x + this.radius * sp * Math.sin(this.theta), this.target.y + this.radius * Math.cos(this.phi), this.target.z + this.radius * sp * Math.cos(this.theta));
    camera.lookAt(this.target);
  },
  orbit(dx, dy) { this.goal.theta -= dx * 0.0055; this.goal.phi = Math.min(1.5, Math.max(0.12, this.goal.phi - dy * 0.0045)); },
  pan(dx, dy) {
    const s = this.radius * 0.0016, t = this.goal.target, th = this.theta;
    t.x += (-Math.cos(th) * dx - Math.sin(th) * dy) * s;
    t.z += (Math.sin(th) * dx - Math.cos(th) * dy) * s;
    t.x = Math.min(13, Math.max(-13, t.x)); t.z = Math.min(13, Math.max(-13, t.z));
  },
  zoom(d) { this.goal.radius = Math.min(44, Math.max(4.5, this.goal.radius * Math.exp(d * 0.0011))); },
};

// ---------- state ----------
let state = 'menu';
let sessionActive = false;
let menuK = 1;
let saveTimer = 0;
const menu = $('#menu'), hud = $('#hud'), help = $('#help');

function save() {
  if (!sessionActive) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, sand: sand.serialize(), decor: decor.serialize() })); } catch (e) { /* storage full or blocked */ }
}
function queueSave() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 1200); }
function loadSave() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!d || !sand.deserialize(d.sand)) return false;
    decor.load(d.decor);
    return true;
  } catch (e) { return false; }
}
const hasSave = () => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } };
tools.onStrokeEnd = queueSave;

const ui = initUI({
  tools, audio,
  actions: {
    playing: () => state === 'play',
    undo: () => tools.undo(),
    redo: () => tools.redo(),
    tide: () => {
      if (tide.busy) return;
      tools.end(); tools.pushUndo();
      tide.start(() => { queueSave(); ui.showHint('A clean stretch of beach. What will you build?'); });
    },
    photo: () => {
      renderer.render(scene, camera);
      canvas.toBlob((b) => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'sandy-shores.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
      ui.showHint('Photo saved!  Tip: press H to hide the interface.');
    },
    help: () => help.classList.remove('hidden'),
    menu: () => toMenu(),
  },
});

function enterPlay(mode) {
  audio.start(); audio.click();
  menu.classList.add('hidden');
  state = 'play';
  rig.damp = 1.7;
  setTimeout(() => { rig.damp = 7; }, 2600);
  Object.assign(rig.goal, { theta: 0, phi: 1.24, radius: 22 });
  rig.goal.target.set(0, 1.6, 0);
  const ready = (msg) => {
    sessionActive = true; tools.enabled = true; tools.clearHistory();
    hud.classList.remove('hidden');
    ui.showHint(msg, 6500);
    queueSave();
  };
  if (mode === 'new') {
    setTimeout(() => tide.start(() => ready('Pick a mold and press it into the sand — right-drag to look around')), 350);
  } else if (mode === 'continue') {
    if (!sessionActive) loadSave();
    ready('Welcome back to your castle!');
  } else ready('Make it yours — stack, carve, crumble, decorate');
}
function toMenu() {
  tools.end(); tools.enabled = false; save();
  state = 'menu';
  hud.classList.add('hidden'); menu.classList.remove('hidden');
  document.body.classList.remove('photo');
  $('#btn-continue').hidden = false; $('#btn-continue').textContent = 'Back to My Castle';
  $('#btn-remix').hidden = true;
  $('#btn-new').textContent = 'Start Fresh';
  rig.damp = 1.5;
}
$('#btn-new').onclick = () => enterPlay('new');
$('#btn-continue').onclick = () => enterPlay('continue');
$('#btn-remix').onclick = () => enterPlay('remix');
$('#btn-help').onclick = () => help.classList.remove('hidden');
$('#help-close').onclick = () => help.classList.add('hidden');
help.onclick = (e) => { if (e.target === help) help.classList.add('hidden'); };
$('#btn-continue').hidden = !hasSave();

// ---------- input ----------
let drag = null;
const touches = new Map();
let pinch = null;
const setPointer = (e) => {
  const r = canvas.getBoundingClientRect();
  pointer.x = e.clientX; pointer.y = e.clientY;
  pointer.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  pointer.inside = true; pointer.moved = true;
};
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (state !== 'play') return;
  canvas.setPointerCapture(e.pointerId);
  setPointer(e);
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      tools.cancel();
      const [a, b] = [...touches.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    } else if (touches.size === 1) tools.begin(false);
    return;
  }
  if (e.button === 0 && !e.altKey) tools.begin(e.shiftKey);
  else if (e.button === 2 || (e.button === 0 && e.altKey)) drag = { mode: e.shiftKey ? 'pan' : 'orbit', x: e.clientX, y: e.clientY };
  else if (e.button === 1) { drag = { mode: 'pan', x: e.clientX, y: e.clientY }; e.preventDefault(); }
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2 && pinch) {
      const [a, b] = [...touches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      rig.zoom((pinch.d - d) * 4); rig.orbit(mx - pinch.mx, my - pinch.my);
      pinch = { d, mx, my };
      return;
    }
  }
  setPointer(e);
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.mode === 'orbit') rig.orbit(dx, dy); else rig.pan(dx, dy);
  }
});
const release = (e) => {
  if (e.pointerType === 'touch') { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; pointer.inside = false; }
  tools.end(); drag = null;
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', () => { if (!tools.stroke) pointer.inside = false; });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (state === 'play') rig.zoom(e.deltaY); }, { passive: false });

const keys = new Set();
window.addEventListener('keydown', (e) => { if (!e.ctrlKey && !e.metaKey) keys.add(e.key.toLowerCase()); });
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); tools.end(); drag = null; });
window.addEventListener('beforeunload', save);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- go ----------
buildShowcase(sand, decor);
sand.flush();

const clock = new THREE.Clock();
let time = 0, first = true;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  time += dt;

  if (state === 'menu') {
    rig.goal.theta = 0.25 + 0.5 * Math.sin(time * 0.1);
    rig.goal.phi = 1.37 + 0.035 * Math.sin(time * 0.17);
    rig.goal.radius = 20.5 + Math.sin(time * 0.13) * 1.5;
    rig.goal.target.set(0, 2.7, 0);
  } else {
    const px = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const pz = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    if (px || pz) { rig.pan(-px * 420 * dt, -pz * 420 * dt); pointer.moved = true; }
    const rq = (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0);
    if (rq) { rig.goal.theta += rq * 1.4 * dt; pointer.moved = true; }
  }
  rig.update(dt);

  // slide the view aside on the menu so the castle sits next to the title
  const wide = window.innerWidth > 820;
  menuK += ((state === 'menu' && wide ? 1 : 0) - menuK) * (1 - Math.exp(-2.2 * dt));
  if (menuK > 0.002) camera.setViewOffset(window.innerWidth, window.innerHeight, -window.innerWidth * 0.15 * menuK, 0, window.innerWidth, window.innerHeight);
  else if (camera.view) camera.clearViewOffset();
  camera.updateMatrixWorld();

  tools.update(dt);
  tide.update(dt, time);
  sand.relax(5);
  sand.flush();
  decor.update(time);
  particles.update(dt);
  world.update(time, camera);
  flyers.update(dt, time, camera);
  audio.setPlane(flyers.planeProximity);

  renderer.render(scene, camera);
  if (first) { first = false; $('#loader').classList.add('hidden'); setTimeout(() => $('#loader').remove(), 1000); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (location.hostname === 'localhost') window.__game = { sand, tools, rig, decor, tide, scene, camera, renderer, flyers };
