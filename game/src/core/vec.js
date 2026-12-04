// Tiny 2D vector helpers (plain {x, y} objects, no allocation in hot paths where it matters).
// Aurora Drift — core/vec.js
export function vec(x = 0, y = 0) { return { x, y }; }
export function add(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
export function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
export function scale(a, s) { return { x: a.x * s, y: a.y * s }; }
export function len(a) { return Math.hypot(a.x, a.y); }
export function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function norm(a) {
  const l = Math.hypot(a.x, a.y) || 1;
  return { x: a.x / l, y: a.y / l };
}
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
/** angle from a to b, radians */
export function angleTo(a, b) { return Math.atan2(b.y - a.y, b.x - a.x); }
/** shortest signed turn from angle a to angle b */
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function polar(angle, r) { return { x: Math.cos(angle) * r, y: Math.sin(angle) * r }; }
