// The castle you see behind the main menu, built with the same tools the player gets.
import { H0 } from './sand.js';
import { SHAPES } from './shapes.js';

const sm = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

export function buildShowcase(sand, decor) {
  sand.reset(); decor.clear();
  const cz = 0.2, top = H0 + 0.75;

  // raised motte and a moat that reaches the water table
  sand.eachCell((x, z, i) => {
    const r = Math.hypot(x, z - cz), e = sand.edge[i];
    const m = sm(7.3, 6.1, r);
    if (m > 0) { sand.h[i] = H0 + 0.75 * m * e; sand.p[i] = 0.85 * m; }
    const b = sm(1.25, 0.45, Math.abs(r - 8.4));
    if (b > 0) { sand.h[i] = Math.min(sand.h[i], H0 - 1.4 * b * e); sand.p[i] = 1; }
  });

  const stamp = (shape, x, z, R, Hs, rot = 0, base) => sand.stamp(SHAPES[shape].fn, x, z, R, Hs, rot, base ?? sand.heightAt(x, z), 1);
  const C = 4.3, corners = [[-C, cz - C], [C, cz - C], [C, cz + C], [-C, cz + C]];

  // curtain walls
  for (let k = 0; k < 4; k++) {
    const a = corners[k], b = corners[(k + 1) % 4];
    sand.wall(a[0], a[1], b[0], b[1], top + 1.45, 0.36, 0.1, 0.34, 0.26);
  }
  // gate
  sand.dig(0, cz + C, 0.62, 1.75, true);
  sand.flatten(0, cz + C, 0.7, top, 1);
  stamp('stairs', 0, cz + 6.55, 0.95, 0.75, -Math.PI / 2, H0);
  for (const s of [-1, 1]) {
    stamp('tower', s * 1.25, cz + C, 0.72, 2.5, 0, top);
    stamp('cone', s * 1.25, cz + C, 0.62, 1.1);
  }
  // corner towers
  for (const [x, z] of corners) {
    stamp('tower', x, z, 1.15, 3.1, 0, top);
    stamp('cone', x, z, 1.0, 1.7);
  }
  // the keep
  stamp('keep', 0, cz - 0.3, 2.45, 2.3, 0, top);
  stamp('tower', 0, cz - 0.3, 1.4, 2.6);
  stamp('cone', 0, cz - 0.3, 1.2, 2.1);
  stamp('dome', -2.6, cz + 2.7, 0.6, 0.55, 0, top);
  stamp('pyramid', 2.7, cz + 2.6, 0.7, 0.6, 0.6, top);

  // a little loose sand, left to slump naturally
  sand.pour(-6.2, cz + 6.9, 1.0, 0.9);
  sand.pour(6.6, cz + 6.2, 0.8, 0.7);
  sand.markAll();
  sand.relax(80);
  sand.markAll();

  const flag = (x, z, color) => decor.add('flag', x, z, { color, scale: 1 });
  flag(0, cz - 0.3, '#e63946');
  flag(-C, cz - C, '#ffd23f'); flag(C, cz - C, '#2ec4b6'); flag(C, cz + C, '#ffd23f'); flag(-C, cz + C, '#2ec4b6');
  [[-1.9, 7.4, 'shell'], [2.3, 7.7, 'starfish'], [3.4, 6.9, 'shell'], [-3.3, 7.0, 'pebble'], [-5.3, 5.2, 'shell'], [5.9, 4.6, 'pebble'],
   [-7.2, 6.4, 'starfish'], [1.1, 6.1, 'pebble'], [-0.9, 6.0, 'shell'], [7.3, 7.6, 'shell'], [-2.6, cz + 2.7, 'parasol']]
    .forEach(([x, z, t]) => decor.add(t, x, z, { color: '#ff9f1c' }));
}
