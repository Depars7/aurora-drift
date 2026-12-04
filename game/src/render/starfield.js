// Starfield: three parallax layers, pre-rendered once per system seed.
// Aurora Drift — render/starfield.js
import { makeRng } from '../core/rng.js';

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/** Pre-render star layers for a system. Returns {layers: [canvas...]}. */
export function starfieldFor(seed, systemIndex) {
  const key = `${seed}:${systemIndex}`;
  if (cache.has(key)) return cache.get(key);
  const rng = makeRng(seed * 31 + systemIndex * 1013);
  const W = 1600, H = 1000;
  const layers = [];
  const counts = [170, 110, 55];
  const sizes = [1, 1.6, 2.6];
  for (let l = 0; l < 3; l++) {
    const cv = makeCanvas(W, H);
    const g = cv.getContext('2d');
    for (let i = 0; i < counts[l]; i++) {
      const x = rng.range(0, W), y = rng.range(0, H);
      const s = sizes[l] * rng.range(0.6, 1.4);
      const warm = rng.chance(0.6);
      g.fillStyle = warm ? `rgba(255,236,200,${rng.range(0.35, 0.95)})` : `rgba(200,225,255,${rng.range(0.35, 0.95)})`;
      g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
      if (s > 2 && rng.chance(0.3)) {
        g.fillStyle = 'rgba(255,255,255,0.25)';
        g.fillRect(x - s * 3, y - 0.5, s * 6, 1);
        g.fillRect(x - 0.5, y - s * 3, 1, s * 6);
      }
    }
    layers.push(cv);
  }
  const out = { layers, W, H };
  cache.set(key, out);
  return out;
}
