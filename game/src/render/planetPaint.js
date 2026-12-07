// Procedural planet painting: pre-rendered once per planet, no image files.
// Aurora Drift — render/planetPaint.js
import { makeRng, hashString } from '../core/rng.js';

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/** Paint a planet sprite; lightAngle points at the star. */
export function paintPlanet(planet, lightAngle = -0.6) {
  const key = `${planet.name}:${planet.seed}:${planet.type}`;
  if (cache.has(key)) return cache.get(key);
  const r = planet.radius;
  const size = Math.ceil(r * 2 + 24);
  const cv = makeCanvas(size, size);
  const g = cv.getContext('2d');
  const cx = size / 2, cy = size / 2;
  const rng = makeRng(hashString(planet.name) ^ planet.seed);

  const [c0, c1, c2] = planet.palette;
  const base = g.createRadialGradient(cx - r * 0.4, cy - r * 0.4, r * 0.1, cx, cy, r);
  base.addColorStop(0, c2);
  base.addColorStop(0.55, c0);
  base.addColorStop(1, c1);
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = base; g.fill();

  // gas bands
  if (planet.banded) {
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
    for (let i = 0; i < 7; i++) {
      const y = cy - r + (i / 6) * r * 2;
      g.fillStyle = i % 2 ? 'rgba(255,235,200,0.16)' : 'rgba(60,30,10,0.14)';
      g.fillRect(cx - r, y, r * 2, r * 0.22);
    }
      g.fillStyle = 'rgba(200,90,40,0.35)';
    g.beginPath(); g.ellipse(cx + r * 0.3, cy + r * 0.35, r * 0.28, r * 0.14, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  // blotches
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(0, r * 0.85);
    const bx = cx + Math.cos(a) * d, by = cy + Math.sin(a) * d;
    const br = rng.range(r * 0.06, r * 0.24);
    g.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
    g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
  }
  // craters
  if (planet.craters) {
    for (let i = 0; i < 14; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0, r * 0.8);
      const bx = cx + Math.cos(a) * d, by = cy + Math.sin(a) * d;
      const br = rng.range(r * 0.03, r * 0.09);
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.stroke();
    }
  }
  // ice caps
  if (planet.type === 'ice') {
    g.fillStyle = 'rgba(240,248,255,0.75)';
    g.beginPath(); g.ellipse(cx, cy - r * 0.82, r * 0.55, r * 0.22, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx, cy + r * 0.85, r * 0.45, r * 0.18, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();

  // terminator
  const lx = Math.cos(lightAngle), ly = Math.sin(lightAngle);
  const night = g.createLinearGradient(cx - lx * r, cy - ly * r, cx + lx * r, cy + ly * r);
  night.addColorStop(0, 'rgba(4,8,20,0.72)');
  night.addColorStop(0.45, 'rgba(4,8,20,0.18)');
  night.addColorStop(0.75, 'rgba(4,8,20,0)');
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = night; g.fillRect(0, 0, size, size);
  g.restore();

  // atmosphere rim
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.strokeStyle = planet.type === 'ocean' ? 'rgba(140,220,255,0.55)' : 'rgba(255,220,160,0.35)';
  g.lineWidth = 5;
  g.beginPath(); g.arc(cx, cy, r - 2, lightAngle - 1.1, lightAngle + 1.1); g.stroke();
  g.restore();

  cache.set(key, cv);
  return cv;
}

/** Clear the sprite cache. */
export function clearPlanetCache() { cache.clear(); }

// Anomaly sprites: compact op table (c circle, r rect, p polygon, a arc, l line).
const SPR = {
  derelict: ['p -43 -7 28 -7 41 0 24 7 -43 7 -34 0|#2a2118', 'c -25 -2 1.5|#e8b64c', 'c -12 -2 1.5|#e8b64c', 'c 2 -2 1.5|#e8b64c', 'c 16 -2 1.5|#e8b64c', 'p 8 11 29 14 22 21 4 17|#46504a'],
  signal: ['a 0 0 20 -1.15 1.15|#7fd4c0', 'a 0 0 29 -1.15 1.15|#7fd4c0', 'a 0 0 38 -1.15 1.15|#7fd4c0', 'a -10 6 9 -0.9 0.8|#2a2118', 'l -8 9 0 -1 3|#2a2118', 'c 0 0 3|#e8b64c'],
  ruin: ['c 0 30 30|rgba(0,0,0,0.28)', 'p -26 34 -19 -32 19 -32 26 34|#9a8663', 'p 19 -32 26 34 20 34 14 -32|#7a6a4e', 'a 0 -2 4 0 5.6|#d4c29b', 'a 0 -2 9 0.6 6.0|#d4c29b', 'a 0 -2 14 1.2 5.8|#d4c29b', 'a 0 -2 19 1.9 5.2|#d4c29b', 'r 12 26 14 8|#7a6a4e', 'c -14 -24 1.5|#d4c29b'],
  bloom: ['c 0 0 8|rgba(91,190,126,.36)', 'c 0 0 4.4|#7fd4a0', 'c -13 -7 7|rgba(91,190,126,.36)', 'c -13 -7 3.9|#7fd4a0', 'c 13 -7 7|rgba(91,190,126,.36)', 'c 13 -7 3.9|#7fd4a0', 'c -10 10 6|rgba(91,190,126,.36)', 'c -10 10 3.3|#7fd4a0', 'c 11 10 6|rgba(91,190,126,.36)', 'c 11 10 3.3|#7fd4a0'],
  monolith: ['p -13 34 -11 -34 9 -39 14 34|#171c1b', 'l 9 -39 14 34|#e8b64c', 'c -2 -22 1.5|#c7aa66', 'c 3 -8 1.5|#c7aa66', 'c -3 7 1.5|#c7aa66', 'c 2 21 1.5|#c7aa66'],
  cache: ['p -30 -14 -18 -29 4 -25 28 -9 24 17 5 30 -24 22|#72746c', 'r -6 -9 26 18|#b98135', 'l -2 0 16 0 2|#2a2118'],
  vent: ['p 0 15 -18 -6 -5 0|rgba(127,212,226,.7)', 'p 0 15 -9 -16 -2 0|rgba(127,212,226,.7)', 'p 0 15 0 -20 4 0|rgba(127,212,226,.7)', 'p 0 15 10 -15 4 0|rgba(127,212,226,.7)', 'p 0 15 18 -5 6 0|rgba(127,212,226,.7)', 'c -20 -20 1.5|#d9ffff', 'c 14 -26 1.5|#d9ffff', 'c 24 -14 1.5|#d9ffff', 'c -8 -30 1.5|#d9ffff'],
  choir: ['c -23 5 8|#77766d', 'c 0 -9 9|#77766d', 'c 23 7 7|#77766d', 'a 0 0 15 -0.8 0.8|#7fd4c0', 'a 0 0 15 0.8 5.48|#7fd4c0'],
  relic: ['p 0 -34 18 0 0 30 -18 0|#e8b64c', 'p 0 -19 9 0 0 16 -8 0|#fff5ce', 'l -26 -25 -33 -32|#fff0ad', 'l 26 -24 33 -31|#fff0ad', 'l -28 23 -35 30|#fff0ad', 'l 27 22 34 29|#fff0ad'],
  husk: ['a 0 0 26 0 6.2832 8|#292b29', 'c 19 -4 2.5|#e8b64c', 'l -8 -18 -16 -31 3|#292b29', 'l -16 -31 -22 -34 2|#77766d'],
  beacon: ['p -12 25 12 25 7 -13 -7 -13|#68716b', 'p 0 -12 39 -38 39 12|rgba(232,80,54,.18)', 'c 0 -17 5|#ef5945', 'l -20 25 20 25 3|#e8b64c'],
  garden: ['l -24 26 -24 -8 2|#557e69', 'p -24 -8 -33 -18 -24 -31 -15 -18|#7fd4c0', 'l 0 26 0 -8 2|#557e69', 'p 0 -8 -9 -18 0 -32 9 -18|#e8b64c', 'l 24 26 24 -8 2|#557e69', 'p 24 -8 15 -18 24 -31 33 -18|#7fd4c0'],
};

export function paintAnomalySprite(type, seed) {
  const key = `${type}:${seed}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(144, 144), x = c.getContext('2d');
  x.translate(72, 72);
  for (const op of SPR[type] || SPR.relic) {
    const [s, col] = op.split('|');
    const v = s.split(' '), k = v[0], n = v.slice(1).map(Number);
    x.beginPath();
    if (k === 'c') { x.arc(n[0], n[1], n[2], 0, 6.2832); x.fillStyle = col; x.fill(); }
    else if (k === 'r') { x.fillStyle = col; x.fillRect(n[0], n[1], n[2], n[3]); }
    else if (k === 'p') { x.moveTo(n[0], n[1]); for (let i = 2; i < n.length; i += 2) x.lineTo(n[i], n[i + 1]); x.closePath(); x.fillStyle = col; x.fill(); }
    else if (k === 'a') { x.arc(n[0], n[1], n[2], n[3], n[4]); x.strokeStyle = col; x.lineWidth = n[5] || 2; x.stroke(); }
    else if (k === 'l') { x.moveTo(n[0], n[1]); x.lineTo(n[2], n[3]); x.strokeStyle = col; x.lineWidth = n[4] || 2; x.stroke(); }
  }
  cache.set(key, c);
  return c;
}
