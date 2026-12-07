// Surface survey — recorded-builder rewrite by Muse; same behaviour and rendering as v3.
import { makeRng } from '../core/rng.js';
import { addLog } from './journal.js';
import { pushToast } from '../ui/toast.js';
import { UI, parchmentPanel, glassPanel, button } from '../ui/draw.js';
import { clamp } from '../core/vec.js';

// Landable distance, taxi speed (px/s), collect radius (px).
export const LANDING_RANGE = 200, TAXI_SPEED = 170, COLLECT_RADIUS = 130;

// Ridge height at screen x (33 points, 40 px apart, linear interp).
function groundY(sf, x) {
  const pos = clamp(x, 0, 1280) / 40, i = Math.floor(pos);
  const lo = sf.ground[i], hi = sf.ground[Math.min(i + 1, 32)];
  return lo + (hi - lo) * (pos - i);
}

export function nearestPlanet(state) {
  let closest = null, closestD = Infinity;
  for (const planet of state.system.planets) {
    const d = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y);
    if (d < planet.radius + LANDING_RANGE && d < closestD) { closest = planet; closestD = d; }
  }
  return closest;
}

export function enterSurface(state, planet) {
  if (state.surface || !planet) return false;
  state.ship.vx = 0; state.ship.vy = 0;
  const rng = makeRng((planet.seed ^ 0x9e3779b9) >>> 0);
  const nodeX = [300, 640, 980].map((x) => x + rng.range(-60, 60));
  const ridge = [520];
  for (let i = 1, y = 520; i < 33; i++) ridge.push(y = clamp(y + rng.range(-26, 26), 470, 580));
  const sf = { planet, samples: [], collected: 0, shipX: 640, ground: ridge, t: 0 };
  sf.samples = nodeX.map((x) => ({ x, y: groundY(sf, x) - 14, taken: false }));
  state.surface = sf; state.screen = 'surface';
  addLog(state, 'Landed on ' + planet.name + ' — surface survey.');
  return true;
}

export function exitSurface(state, keepShip = false) {
  if (!state.surface) return false;
  const { planet } = state.surface;
  if (!keepShip) {
    let dx = state.ship.x - planet.x, dy = state.ship.y - planet.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) { dx = 0; dy = -1; } else { dx /= len; dy /= len; }
    state.ship.x = planet.x + dx * (planet.radius + 60);
    state.ship.y = planet.y + dy * (planet.radius + 60);
    state.ship.vx = 0; state.ship.vy = 0; state.ship.invuln = 2;
  }
  state.surface = null; state.screen = 'playing';
  addLog(state, 'Lifted off from ' + planet.name + '.');
  return true;
}

export function collectSample(state, i) {
  const sf = state.surface, node = sf?.samples[i];
  if (!node || node.taken || Math.abs(sf.shipX - node.x) > COLLECT_RADIUS) return false;
  node.taken = true; sf.collected++;
  state.resources.data += 4; state.resources.credits += 15;
  pushToast(state, 'Sample secured  +4 data, +15 credits.');
  if (sf.collected === 3) {
    state.resources.data += 8; state.resources.credits += 40;
    addLog(state, 'Surface samples: 3 — ' + sf.planet.name + ' survey complete.');
    pushToast(state, 'Survey complete: +8 data, +40 credits.');
  }
  return true;
}

export function tickSurface(state, dt) {
  const sf = state.surface;
  if (!sf) return;
  sf.t += dt;
  const keys = state.input?.keys;
  if (keys) {
    if (keys.has('a') || keys.has('arrowleft')) sf.shipX -= TAXI_SPEED * dt;
    if (keys.has('d') || keys.has('arrowright')) sf.shipX += TAXI_SPEED * dt;
  }
  sf.shipX = clamp(sf.shipX, 80, 1200);
}

export function surfaceHit(state, mx, my) {
  const nodes = state.surface?.samples || [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (!n.taken && Math.hypot(mx - n.x, my - n.y) < 26) return i;
  }
  return -1;
}

// Darken a #rrggbb colour by factor f (bit-shift channels).
function dim(c, f) {
  const h = String(c).replace('#', '');
  if (!/^[\da-f]{6}$/i.test(h)) return c;
  const n = parseInt(h, 16);
  const ch = (v) => Math.round(v * f).toString(16).padStart(2, '0');
  return '#' + ch((n >> 16) & 255) + ch((n >> 8) & 255) + ch(n & 255);
}

// Surface rendering — deterministic; the rng call order is load-bearing.
function drawSky(ctx, rng, pal) {
  const sky = ctx.createLinearGradient(0, 0, 0, 520);
  sky.addColorStop(0, dim(pal[0], 0.38)); sky.addColorStop(1, dim(pal[1], 0.55));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);
  // dusk zenith + warm horizon glow so the sky reads as air, not a flat wash
  const zen = ctx.createLinearGradient(0, 0, 0, 220);
  zen.addColorStop(0, 'rgba(6,10,24,0.28)'); zen.addColorStop(1, 'rgba(6,10,24,0)');
  ctx.fillStyle = zen; ctx.fillRect(0, 0, 1280, 220);
  const hz = ctx.createLinearGradient(0, 380, 0, 520);
  hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(1, 'rgba(232,180,90,0.20)');
  ctx.fillStyle = hz; ctx.fillRect(0, 380, 1280, 140);
  ctx.fillStyle = '#fff2d1';
  for (let i = 0; i < 170; i++) { ctx.globalAlpha = 0.25 + rng.range(0, 0.65); ctx.beginPath(); ctx.arc(rng.range(0, 1280), rng.range(10, 420), rng.range(0.6, 1.7), 0, 6.283); ctx.fill(); }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, pal) {
  const cx = 250, cy = 190, pr = 168;
  const glow = ctx.createRadialGradient(195, 120, 8, cx, cy, pr);
  glow.addColorStop(0, dim(pal[2] || pal[1], 0.9)); glow.addColorStop(0.7, dim(pal[1], 0.75)); glow.addColorStop(1, dim(pal[0], 0.55));
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 6.283); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 6.283); ctx.clip();
  for (let j = 0; j < 4; j++) { ctx.globalAlpha = 0.22; ctx.fillStyle = dim(j % 2 ? pal[1] : (pal[2] || pal[0]), 0.8); ctx.fillRect(cx - pr, cy - 126 + j * 56, pr * 2, 24); }
  ctx.restore();
  // lit limb on the star side, soft dusk on the far side — the giant gets a light direction
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 6.283); ctx.clip();
  ctx.strokeStyle = 'rgba(255,236,190,0.5)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, pr - 2, -2.4, -0.4); ctx.stroke();
  const dusk = ctx.createLinearGradient(cx - pr, cy - pr, cx + pr, cy + pr);
  dusk.addColorStop(0, 'rgba(10,8,20,0)');
  dusk.addColorStop(0.55, 'rgba(10,8,20,0)');
  dusk.addColorStop(1, 'rgba(10,8,20,0.30)');
  ctx.fillStyle = dusk; ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 6.283); ctx.fill();
  ctx.restore();
}

function drawAurora(ctx, seed) {
  // wide horizontal ribbons across the upper sky — aurora as weather, not curtains
  ctx.save();
  for (let k = 0; k < 2; k++) {
    const y0 = 36 + k * 90;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + 56);
    g.addColorStop(0, 'rgba(47,238,202,0)');
    g.addColorStop(0.5, k ? 'rgba(119,240,153,0.13)' : 'rgba(47,238,202,0.14)');
    g.addColorStop(1, 'rgba(47,238,202,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 32) { const y = y0 + 16 * Math.sin(x * 0.006 + seed + k * 2.1); if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    for (let x = 1280; x >= 0; x -= 32) { const y = y0 + 56 + 16 * Math.sin(x * 0.006 + seed + k * 2.1 + 1.3); ctx.lineTo(x, y); }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawGround(ctx, sf, pal) {
  ctx.fillStyle = dim(pal[0], 0.42); ctx.beginPath();
  for (let x = 0; x <= 1280; x += 40) ctx.lineTo(x, 492 + 18 * Math.sin(x * 0.008 + sf.planet.seed) + 8 * Math.sin(x * 0.021));
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal[1]; ctx.beginPath(); ctx.moveTo(0, sf.ground[0]);
  sf.ground.forEach((y, i) => ctx.lineTo(i * 40, y));
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  // strata: darker bands following the ridge, plus a dusk strip at the bottom
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, sf.ground[0]);
  sf.ground.forEach((y, i) => ctx.lineTo(i * 40, y));
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  for (let x = 0; x <= 1280; x += 40) ctx.lineTo(x, groundY(sf, x) + 26);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  for (let x = 0; x <= 1280; x += 40) ctx.lineTo(x, groundY(sf, x) + 52);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  ctx.restore();
  const fg = ctx.createLinearGradient(0, 620, 0, 720);
  fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = fg; ctx.fillRect(0, 620, 1280, 100);
}

function drawRocks(ctx, rng, sf, pal) {
  const n = 8 + (rng.range(0, 5) | 0);
  for (let i = 0; i < n; i++) {
    const x = rng.range(24, 1256), y = groundY(sf, x), w = rng.range(22, 46), h = rng.range(16, 34);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - w * 0.6, y, w * 1.2, 5);
    ctx.fillStyle = dim(pal[0], 0.38); ctx.beginPath();
    ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w * 0.3, y - h); ctx.lineTo(x + w * 0.2, y - h * 0.8); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill();
  }
}

// Each sample node is a different find — shape + colour tell them apart at a glance.
const NODE_KINDS = [
  { color: '#7fd4c0', halo: 'rgba(127,212,192,0.45)' }, // 1 crystal spire
  { color: '#e8a34c', halo: 'rgba(232,163,76,0.45)' }, // 2 wreck plate
  { color: '#e8ddc0', halo: 'rgba(232,221,192,0.45)' }, // 3 fossil ribs
];

function drawNodeShape(ctx, kind, color) {
  if (kind === 0) { // crystal spire: three faceted shards
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(0, -30); ctx.lineTo(5, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-9, -18); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(10, -16); ctx.lineTo(15, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(-1, -26); ctx.lineTo(0, -30); ctx.lineTo(2, -24); ctx.closePath(); ctx.fill();
  } else if (kind === 1) { // wreck: tilted plate + bent antenna + rivet light
    ctx.save(); ctx.rotate(-0.35);
    ctx.fillStyle = color; ctx.fillRect(-14, -8, 28, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-14, 2, 28, 4);
    ctx.restore();
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(18, -26); ctx.lineTo(12, -30); ctx.stroke();
    ctx.fillStyle = '#fff0bd'; ctx.beginPath(); ctx.arc(12, -30, 2.5, 0, 6.283); ctx.fill();
  } else { // fossil: rib arcs over a bone base
    ctx.strokeStyle = color; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 2, 16, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 2, 10, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 2, 4.5, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-18, 2); ctx.lineTo(18, 2); ctx.lineTo(15, 7); ctx.lineTo(-15, 7); ctx.closePath(); ctx.fill();
  }
}

function drawNodes(ctx, sf) {
  for (let i = 0; i < 3; i++) {
    const node = sf.samples[i], kind = NODE_KINDS[i];
    ctx.save(); ctx.translate(node.x, node.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 2, 20, 5, 0, 0, 6.283); ctx.fill();
    if (node.taken) { ctx.globalAlpha = 0.25 + 0.2 * Math.sin(sf.t * 2); ctx.strokeStyle = 'rgba(139,245,219,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -62); ctx.stroke(); }
    else { ctx.globalAlpha = 0.30 + 0.12 * Math.sin(sf.t * 4); ctx.fillStyle = kind.halo; ctx.beginPath(); ctx.arc(0, -8, 26, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = node.taken ? 0.55 : 1;
    drawNodeShape(ctx, i, node.taken ? '#66866a' : kind.color);
    if (!node.taken) { ctx.fillStyle = '#fff0bd'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), 0, -38); }
    ctx.restore();
  }
}

function drawLander(ctx, sf) {
  const sy = groundY(sf, sf.shipX);
  // headlight wash on the ground ahead of the rover
  const beam = ctx.createLinearGradient(sf.shipX + 10, sy - 20, sf.shipX + 160, sy);
  beam.addColorStop(0, 'rgba(255,230,160,0.20)'); beam.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(sf.shipX + 12, sy - 22); ctx.lineTo(sf.shipX + 160, sy - 2); ctx.lineTo(sf.shipX + 160, sy + 2); ctx.lineTo(sf.shipX + 12, sy - 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(sf.shipX, sy + 2, 50, 10, 0, 0, 6.283); ctx.fill();
  ctx.save(); ctx.translate(sf.shipX, sy); ctx.scale(2.4, 2.4);
  ctx.strokeStyle = '#d5b66e'; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(-10, -11); ctx.lineTo(-20, 0); ctx.moveTo(10, -11); ctx.lineTo(20, 0); ctx.moveTo(0, -27); ctx.lineTo(0, -39); ctx.stroke();
  ctx.fillStyle = '#d8c28e'; ctx.fillRect(-14, -29, 28, 19); ctx.fillStyle = '#b9914f'; ctx.fillRect(-9, -26, 9, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-14, -14, 28, 2);
  ctx.strokeStyle = '#e5c777'; ctx.beginPath(); ctx.ellipse(0, -40, 10, 4, 0, Math.PI, 0); ctx.stroke();
  ctx.globalAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(sf.t * 5)); ctx.fillStyle = '#ff7354'; ctx.beginPath(); ctx.arc(0, -44, 2.5, 0, 6.283); ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state, sf) {
  const p = sf.planet;
  glassPanel(ctx, 20, 20, 1020, 76);
  ctx.fillStyle = UI.parchment; ctx.textAlign = 'left'; ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(p.name + '  /  ' + (p.label || p.type), 40, 48);
  ctx.fillStyle = '#f0c45f'; ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('Samples ' + sf.collected + '/3', 40, 77);
  ctx.fillStyle = UI.parchment; ctx.font = '13px Georgia, serif';
  ctx.fillText('Fuel ' + Math.round(state.ship.fuel) + '   Hull ' + Math.round(state.ship.hull), 690, 77);
  ctx.fillText('Data ' + state.resources.data + '   ⬡ ' + state.resources.credits, 690, 52);
  ctx.fillText('Atlas ' + state.atlas.discovered.length + '/12', 900, 52);
  button(ctx, state, 1060, 20, 180, 36, 'Take off  (T)', { action: 'take-off' });
  parchmentPanel(ctx, 20, 650, 1240, 42);
  ctx.fillStyle = '#302719'; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('A/D taxi · 1/2/3 collect near a node · click a node · T take off · R rescue if stranded', 640, 676);
}

export function drawSurface(ctx, state) {
  const sf = state.surface;
  if (!sf) return;
  const p = sf.planet, rng = makeRng(p.seed);
  const pal = Array.isArray(p.palette[0]) ? p.palette[0] : p.palette;
  drawSky(ctx, rng, pal); drawAurora(ctx, p.seed); drawPlanet(ctx, pal);
  drawGround(ctx, sf, pal); drawRocks(ctx, rng, sf, pal); drawNodes(ctx, sf);
  drawLander(ctx, sf); drawHud(ctx, state, sf);
}
