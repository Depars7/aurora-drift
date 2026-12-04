// Procedural planet painting: each planet is pre-rendered once to an offscreen
// canvas — lit limb, bands/craters, terminator, atmosphere rim. No image files.
// Aurora Drift — render/planetPaint.js
import { makeRng, hashString } from '../core/rng.js';

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/**
 * Paint a planet sprite (square canvas, planet centred). `lightAngle` is the
 * direction to the star, so the lit side always faces the sun.
 */
export function paintPlanet(planet, lightAngle = -0.6) {
  const key = `${planet.name}:${planet.seed}:${planet.type}`;
  if (cache.has(key)) return cache.get(key);
  const r = planet.radius;
  const size = Math.ceil(r * 2 + 24);
  const cv = makeCanvas(size, size);
  const g = cv.getContext('2d');
  const cx = size / 2, cy = size / 2;
  const rng = makeRng(hashString(planet.name) ^ planet.seed);

  // base disc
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
    // great spot
    g.fillStyle = 'rgba(200,90,40,0.35)';
    g.beginPath(); g.ellipse(cx + r * 0.3, cy + r * 0.35, r * 0.28, r * 0.14, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  // blotches / terrain noise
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

  // terminator: night side darkens away from the star
  const lx = Math.cos(lightAngle), ly = Math.sin(lightAngle);
  const night = g.createLinearGradient(cx - lx * r, cy - ly * r, cx + lx * r, cy + ly * r);
  night.addColorStop(0, 'rgba(4,8,20,0.72)');
  night.addColorStop(0.45, 'rgba(4,8,20,0.18)');
  night.addColorStop(0.75, 'rgba(4,8,20,0)');
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = night; g.fillRect(0, 0, size, size);
  g.restore();

  // atmosphere rim on the lit side
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.strokeStyle = planet.type === 'ocean' ? 'rgba(140,220,255,0.55)' : 'rgba(255,220,160,0.35)';
  g.lineWidth = 5;
  g.beginPath(); g.arc(cx, cy, r - 2, lightAngle - 1.1, lightAngle + 1.1); g.stroke();
  g.restore();

  cache.set(key, cv);
  return cv;
}

/** Clear the sprite cache (tests / seed change). */
export function clearPlanetCache() { cache.clear(); }
