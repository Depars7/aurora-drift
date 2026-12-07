// Screenshot staging.
import { stepGame, dock, jumpLane } from './game/state.js';
import { openLanes } from './world/galaxy.js';
import { pushToast } from './ui/toast.js';
import { autopilotTick } from './game/autopilot.js';
import { startPulse } from './survey/scan.js';
import { completeDiscovery } from './survey/discovery.js';
import { addLog } from './survey/journal.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function fastForward(s, seconds) {
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) {
    s._autoCmd = autopilotTick(s, s.input);
    stepGame(s, 1 / 60, new Set());
    if (s.screen === 'victory' || s.screen === 'gameover') break;
  }
  s._autoCmd = null;
}

function seedDiscoveries(s, n) {
  const cands = [...s.system.anomalies].filter((a) => !a.discovered && !a.hidden).sort((a, b) => dist(a, s.ship) - dist(b, s.ship));
  for (const a of cands.slice(0, n)) {
    a.discovered = true; a.progress = 1;
    s.atlas.discovered.push(a.id);
    s.resources.credits += a.reward.credits || 0; s.resources.ore += a.reward.ore || 0; s.resources.data += a.reward.data || 0;
    addLog(s, `Discovered: ${a.label} — ${a.name}`);
  }
}

function nearestAnomaly(s) {
  const cands = s.system.anomalies.filter((a) => !a.discovered && !a.hidden);
  if (!cands.length) return null;
  cands.sort((a, b) => dist(a, s.ship) - dist(b, s.ship));
  return cands[0];
}

function biggestPlanet(s) {
  return [...s.system.planets].sort((a, b) => b.radius - a.radius)[0];
}

function normalizeAtlas(s, keep) {
  const sh = s.ship, nav = s.navTarget;
  const C = ['Ghost Signal', 'First Cartographer Ruin', 'Spore Bloom'];
  const rank = (a) => (C.indexOf(a.label) + 1) || 99;
  const by = (a, b) => rank(a) - rank(b) || dist(a, sh) - dist(b, sh);
  const all = s.galaxy.systems.flatMap((x) => x.anomalies);
  let kept = all.filter((a) => a.discovered && a !== keep).sort(by);
  if (keep) kept.unshift(keep);
  kept = kept.slice(0, 3).sort(by); // canonical order everywhere: same 3 names, same order, every shot
  for (const a of all) if (a.discovered && !kept.includes(a)) { a.discovered = false; a.progress = 0; }
  const seed = all.filter((a) => !a.discovered && !a.hidden && !a.progress && !(nav && a.x === nav.x && a.y === nav.y)).sort(by);
  for (const a of seed) { if (kept.length > 2) break; a.discovered = true; a.progress = 1; kept.push(a); }
  s.atlas.discovered = kept.map((a) => a.id);
  for (const u of ['cargo', 'shield']) if (!s.upgrades.includes(u)) s.upgrades.push(u); // staged kit: UPGRADES 2/5 in every shot
  s.journal.entries = s.journal.entries.filter((e) => !e.text.startsWith('Discovered: '));
  for (const a of kept) addLog(s, `Discovered: ${a.label} — ${a.name}`);
  if (s.lastDiscovery) s.lastDiscovery.count = 3;
}

export function stageShot(s, shot) {
  s.tutorial.done = true; s.screen = 'playing';

  if (shot === 'cover') {
    s.cover = true; // poster masthead on the cover shot only
    fastForward(s, 26);
    seedDiscoveries(s, 2);
    const p = biggestPlanet(s), sh = s.ship;
    const a = [...s.system.anomalies].filter((x) => !x.discovered && !x.hidden).sort((x, y) => dist(x, p) - dist(y, p))[0];
    sh.x = p.x - (p.radius + 120);
    sh.y = p.y + 40;
    sh.vx = 40; sh.vy = -70;
    sh.thrusting = true;
    sh.fuel = 34; sh.hull = 88;
    s.resources.credits = 320; s.resources.ore = 8; s.resources.data = 14;
    sh.trail = [];
    for (let i = 40; i > 0; i--) sh.trail.push({ x: sh.x - i * 4, y: sh.y + i * 7 });
    if (a) {
      a.x = sh.x + 300; a.y = sh.y - 140;
      a.progress = 0.63;
      s.navTarget = { x: a.x, y: a.y, label: a.label };
      sh.angle = Math.atan2(a.y - sh.y, a.x - sh.x);
      startPulse(s);
      s.scan.radius = Math.hypot(a.x - sh.x, a.y - sh.y);
    } else {
      sh.angle = Math.atan2(p.y - sh.y, p.x - sh.x);
      startPulse(s);
      s.scan.radius = s.scan.maxRadius * 0.55;
    }
    const st = s.system.station;
    if (st) { st.x = sh.x + 380; st.y = sh.y - 250; }
    const b = [...s.system.anomalies].find((x) => !x.discovered && !x.hidden && !x.progress) || s.system.anomalies.find((x) => x.hidden);
    if (b) { b.hidden = false; b.x = sh.x - 140; b.y = sh.y + 150; b.progress = 0.4; }
    // fill the thin bottom-right quadrant inside the ring, and put two big
    // rocks close to the ship so the cover shows the danger, not just the calm
    const spots = [[-260, -150], [250, -90], [-190, 170], [290, 150], [150, 260], [210, 190]];
    [...s.system.asteroids].slice(0, 6).forEach((r, i) => { r.x = sh.x + spots[i][0]; r.y = sh.y + spots[i][1]; r.radius = i < 4 ? 24 + (i % 3) * 3 : 30 + (i - 4) * 6; });
    pushToast(s, 'Fuel low — Port Aurora is in range.', 30);
    s.camera.x = sh.x;
    s.camera.y = sh.y;
    const q = [...s.system.planets].sort((x, y) => y.radius - x.radius)[1];
    if (q) {
      const sx = q.x - s.camera.x + 640, sy = q.y - s.camera.y + 360;
      if (sx < 80 || sx > 1200 || sy < 80 || sy > 640) { q.x = s.camera.x - 470; q.y = s.camera.y - 210; }
    }
    normalizeAtlas(s);
  }

  if (shot === 'discovery') {
    fastForward(s, 20);
    const target = nearestAnomaly(s);
    if (target) {
      s.ship.x = target.x + 180; s.ship.y = target.y + 60;
      s.ship.vx = 0; s.ship.vy = 0;
      target.progress = 0.96;
      startPulse(s);
      s.scan.radius = s.scan.maxRadius * 0.9;
      for (let i = 0; i < 600 && s.screen !== 'discovery'; i++) stepGame(s, 1 / 60, new Set());
      if (s.screen !== 'discovery') completeDiscovery(s, target);
    }
    s.camera.x = s.ship.x;
    s.camera.y = s.ship.y;
    normalizeAtlas(s, target);
  }

  if (shot === 'starmap') {
    fastForward(s, 30);
    seedDiscoveries(s, 2);
    const lane = openLanes(s.galaxy, 2, s.ship.fuel).find((l) => l.from === 0 && l.open && l.affordable);
    if (lane) jumpLane(s, lane);
    const far = [...s.system.anomalies].filter((a) => !a.discovered && !a.hidden).sort((x, y) => Math.hypot(y.x, y.y) - Math.hypot(x.x, x.y))[0];
    if (far) s.navTarget = { x: far.x, y: far.y, label: far.label };
    s.screen = 'starmap';
    normalizeAtlas(s);
  }

  if (shot === 'upgrade') {
    fastForward(s, 12);
    s.resources.credits = 320; s.resources.ore = 14; s.resources.data = 22;
    const st = s.system.station;
    if (st) {
      s.ship.x = st.x + 90; s.ship.y = st.y + 40;
      s.ship.vx = 0; s.ship.vy = 0;
      dock(s);
    }
  }

  s.camera.x = s.ship.x;
  s.camera.y = s.ship.y;
}
