import { TOOLS } from './tools.js';
import { SHAPES, shapeIcon } from './shapes.js';
import { DECOR, FLAG_COLORS } from './decor.js';

const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const ICON = {
  pour: svg('<path d="M3 7l10-3 3 7-9 4z"/><path d="M17.5 13.5v.6M20 16.5v.6M16.5 18v.6M19.5 20.5v.6M14.5 15.5v.6"/>'),
  dig: svg('<path d="M17 3l4 4M19 5l-8 8"/><path d="M11 13l2.5 2.5-4 5.5-5.5.5.5-5.5 5.5-4z"/>'),
  smooth: svg('<path d="M3 8c3-3 6 3 9 0s6-3 9 0M3 14c3-3 6 3 9 0s6-3 9 0"/><path d="M3 20h18"/>'),
  flatten: svg('<path d="M12 3v8M8.5 7.5L12 11l3.5-3.5M3 16h18M6 20h12"/>'),
  wet: svg('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/>'),
  crumble: svg('<path d="M5 9h5v5H5zM14 4h4v4h-4zM13 13h6v6h-6zM5 18h3v3H5zM10 5v.5"/>'),
  carve: svg('<path d="M4 20l3.5-1L20 6.5 17.5 4 5 16.5z"/><path d="M14.5 7l2.5 2.5"/>'),
  wall: svg('<path d="M3 20V8h3v3h3V8h3v3h3V8h3v3h3v9z"/><path d="M3 15h18M9 15v5M15 15v5"/>'),
  mold: svg('<path d="M6 21V9L5 8V3h3v2h2.5V3h3v2H16V3h3v5l-1 1v12z"/><path d="M10 21v-4.5a2 2 0 0 1 4 0V21"/>'),
  decor: svg('<path d="M6 21V3M6 4h12l-3 4 3 4H6"/>'),
  undo: svg('<path d="M8 6L4 10l4 4"/><path d="M4 10h10a5 5 0 0 1 0 10h-3"/>'),
  redo: svg('<path d="M16 6l4 4-4 4"/><path d="M20 10H10a5 5 0 0 0 0 10h3"/>'),
  tide: svg('<path d="M2 9c3-4 5-4 8 0s5 4 8 0c1.500-2 3-2.500 4-2.500M2 16c3-4 5-4 8 0s5 4 8 0c1.500-2 3-2.500 4-2.500"/>'),
  photo: svg('<path d="M4 8h3.500l1.500-3h6l1.500 3H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>'),
  sound: svg('<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>'),
  mute: svg('<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M17 9.500l4 5M21 9.500l-4 5"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.400-1 .900-1 1.700M12 17v.300"/>'),
  home: svg('<path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z"/>'),
};

export function initUI({ tools, actions, audio }) {
  const $ = (s) => document.querySelector(s);
  const toolbar = $('#toolbar'), panel = $('#panel'), topbar = $('#topbar'), hint = $('#hint');
  let hintTimer;

  const showHint = (text, ms = 4200) => {
    hint.textContent = text; hint.classList.add('show');
    clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.remove('show'), ms);
  };

  // ----- toolbar -----
  TOOLS.forEach((t) => {
    const b = document.createElement('button');
    b.className = 'tool'; b.dataset.id = t.id; b.dataset.tip = t.name;
    b.innerHTML = `${ICON[t.id]}<span class="key">${t.key}</span>`;
    b.onclick = () => { audio.click(); select(t.id); };
    toolbar.appendChild(b);
  });

  // ----- top bar -----
  const acts = {};
  [['undo', 'Undo  (Ctrl+Z)', actions.undo], ['redo', 'Redo  (Ctrl+Y)', actions.redo], ['tide', 'Call the tide — wash it all away', actions.tide],
   ['photo', 'Save a photo', actions.photo], ['sound', 'Sound on/off', null], ['help', 'How to play', actions.help], ['home', 'Main menu', actions.menu]]
    .forEach(([id, tip, fn], i) => {
      const b = document.createElement('button');
      b.className = 'act' + (i === 2 || i === 4 ? ' sep' : ''); b.dataset.tip = tip; b.innerHTML = ICON[id];
      b.onclick = fn || (() => { b.innerHTML = audio.toggleMute() ? ICON.mute : ICON.sound; });
      topbar.appendChild(b); acts[id] = b;
    });

  // ----- contextual panel -----
  const fmt = (v, c) => (c.k === 'rot' ? `${v}°` : c.step >= 1 ? v : (+v).toFixed(c.step < 0.05 ? 2 : 1));
  function renderPanel() {
    const t = TOOLS.find((x) => x.id === tools.tool), P = tools.params[t.id];
    panel.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'panel-title'; title.innerHTML = `${t.name}<small>${t.hint}</small>`;
    panel.appendChild(title);

    if (t.id === 'mold') {
      const chips = document.createElement('div'); chips.className = 'chips';
      for (const [id, s] of Object.entries(SHAPES)) {
        const c = document.createElement('button');
        c.className = 'chip' + (P.shape === id ? ' active' : '');
        c.appendChild(shapeIcon(s.fn)); c.append(s.name);
        c.onclick = () => { P.shape = id; audio.click(); renderPanel(); };
        chips.appendChild(c);
      }
      panel.appendChild(chips);
    }
    if (t.id === 'decor') {
      const chips = document.createElement('div'); chips.className = 'chips';
      for (const [id, d] of Object.entries(DECOR)) {
        const c = document.createElement('button');
        c.className = 'chip' + (P.item === id ? ' active' : '');
        c.innerHTML = `<span class="emo">${d.emoji}</span>${d.name}`;
        c.onclick = () => { P.item = id; audio.click(); renderPanel(); };
        chips.appendChild(c);
      }
      panel.appendChild(chips);
      if (P.item === 'flag' || P.item === 'parasol') {
        const sw = document.createElement('div'); sw.className = 'swatches';
        FLAG_COLORS.forEach((col) => {
          const s = document.createElement('button');
          s.className = 'swatch' + (P.color === col ? ' active' : ''); s.style.background = col;
          s.onclick = () => { P.color = col; renderPanel(); };
          sw.appendChild(s);
        });
        panel.appendChild(sw);
      }
    }
    if (t.ctl.length) {
      const row = document.createElement('div'); row.className = 'ctl-row';
      t.ctl.forEach((c) => {
        const l = document.createElement('label'); l.className = 'ctl';
        l.innerHTML = `<span>${c.label}</span><input type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${P[c.k]}"><b>${fmt(P[c.k], c)}</b>`;
        const inp = l.querySelector('input'), out = l.querySelector('b');
        inp.oninput = () => { P[c.k] = +inp.value; out.textContent = fmt(P[c.k], c); };
        row.appendChild(l);
      });
      panel.appendChild(row);
    }
  }

  function refresh() {
    toolbar.querySelectorAll('.tool').forEach((b) => b.classList.toggle('active', b.dataset.id === tools.tool));
    acts.undo.disabled = !tools.undoStack.length;
    acts.redo.disabled = !tools.redoStack.length;
  }
  function select(id) { tools.setTool(id); renderPanel(); }
  tools.onChange = refresh;

  // ----- keyboard -----
  const adjust = (dir) => {
    const t = TOOLS.find((x) => x.id === tools.tool), c = t.ctl[0]; if (!c) return;
    const P = tools.params[t.id];
    P[c.k] = Math.min(c.max, Math.max(c.min, +(P[c.k] * (dir > 0 ? 1.12 : 1 / 1.12)).toFixed(3)));
    renderPanel();
  };
  window.addEventListener('keydown', (e) => {
    if (!actions.playing()) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? actions.redo() : actions.undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); actions.redo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = TOOLS.find((x) => x.key === e.key);
    if (t) { select(t.id); return; }
    if (k === '[') adjust(-1);
    else if (k === ']') adjust(1);
    else if (k === 'r' && tools.tool === 'mold') { tools.params.mold.rot = (tools.params.mold.rot + (e.shiftKey ? 345 : 15)) % 360; renderPanel(); }
    else if (k === 'h') { document.body.classList.toggle('photo'); }
    else if (k === 'escape') { document.body.classList.remove('photo'); }
  });

  renderPanel(); refresh();
  return { showHint, renderPanel, refresh };
}
