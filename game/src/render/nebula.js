// Nebula: soft watercolour clouds, one palette per system — the "painted sky".
// Aurora Drift — render/nebula.js
import { makeRng } from '../core/rng.js';

/** Deterministic blob layout for a system. */
export function nebulaBlobs(seed, systemIndex) {
  const rng = makeRng(seed * 7 + systemIndex * 331);
  const blobs = [];
  for (let i = 0; i < 9; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(400, 3000);
    blobs.push({
      x: Math.cos(a) * d, y: Math.sin(a) * d,
      r: rng.range(420, 900),
      alpha: rng.range(0.05, 0.13),
      hue: rng.pick([0, 1, 1, 0, 1, 2]),
    });
  }
  return blobs;
}

/** Draw the blobs (screen-space, camera-relative). */
export function drawNebula(g, blobs, palette, cam, viewW, viewH) {
  for (const b of blobs) {
    const sx = b.x - cam.x + viewW / 2;
    const sy = b.y - cam.y + viewH / 2;
    if (sx < -b.r || sx > viewW + b.r || sy < -b.r || sy > viewH + b.r) continue;
    const grad = g.createRadialGradient(sx, sy, 0, sx, sy, b.r);
    const col = palette[b.hue % palette.length];
    grad.addColorStop(0, hexA(col, b.alpha));
    grad.addColorStop(1, hexA(col, 0));
    g.fillStyle = grad;
    g.beginPath(); g.arc(sx, sy, b.r, 0, Math.PI * 2); g.fill();
  }
}

function hexA(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const gg = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${gg},${b},${a})`;
}
