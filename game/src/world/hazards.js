// Hazards: asteroid collisions, radiation zones, solar flares on a schedule.
// Aurora Drift — world/hazards.js
import { CONFIG } from '../core/config.js';
import { sfxAlarm, sfxThud } from '../core/audio.js';

// Asteroid hit: hull damage, a bounce, a thud, brief invulnerability.
export function checkAsteroids(state, dt) {
  const ship = state.ship;
  if (ship.invuln > 0) { ship.invuln -= dt; return 0; }
  let hits = 0;
  for (const rock of state.system.asteroids) {
    const dx = ship.x - rock.x, dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = rock.radius + CONFIG.shipRadius;
    if (d < min && d > 0.01) {
      const nx = dx / d, ny = dy / d;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.6 * vn * nx;
        ship.vy -= 1.6 * vn * ny;
      }
      ship.x = rock.x + nx * (min + 1);
      ship.y = rock.y + ny * (min + 1);
      ship.hull = Math.max(0, ship.hull - CONFIG.asteroidDamage);
      ship.invuln = 1.5;
      hits++;
      sfxThud();
      state.events.push({ type: 'hit', text: `Hull struck by an asteroid —${CONFIG.asteroidDamage} hull`, at: state.playSeconds });
      if (ship.hull <= 35) sfxAlarm();
      break;
    }
  }
  return hits;
}

// Planets and the star are solid: bounce off with hull damage (star hurts most).
export function checkBodies(state, dt) {
  const ship = state.ship;
  if (ship.invuln > 0) return 0;
  const bodies = [
    { x: 0, y: 0, r: state.system.star.radius, dmg: CONFIG.starDamage, label: 'the star' },
    ...state.system.planets.map((p) => ({ x: p.x, y: p.y, r: p.radius, dmg: CONFIG.planetDamage, label: p.name })),
  ];
  for (const b of bodies) {
    const dx = ship.x - b.x, dy = ship.y - b.y;
    const d = Math.hypot(dx, dy);
    const min = b.r + CONFIG.shipRadius;
    if (d < min && d > 0.01) {
      const nx = dx / d, ny = dy / d;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.6 * vn * nx;
        ship.vy -= 1.6 * vn * ny;
      }
      ship.x = b.x + nx * (min + 1);
      ship.y = b.y + ny * (min + 1);
      ship.hull = Math.max(0, ship.hull - b.dmg);
      ship.invuln = 1.5;
      sfxThud();
      state.events.push({ type: 'hit', text: `Hull struck ${b.label} —${b.dmg} hull`, at: state.playSeconds });
      if (ship.hull <= 35) sfxAlarm();
      return 1;
    }
  }
  return 0;
}

// Radiation: hull drains inside a zone without the Shield.
export function checkRadiation(state, dt) {
  if (state.upgrades.includes('shield')) return 0;
  const ship = state.ship;
  let inside = false;
  for (const zone of state.system.radiation) {
    if (Math.hypot(ship.x - zone.x, ship.y - zone.y) < zone.r) { inside = true; break; }
  }
  if (inside) {
    ship.hull = Math.max(0, ship.hull - CONFIG.radiationDps * dt);
    state.radiationWarn = Math.max(state.radiationWarn || 0, 1.2);
    return CONFIG.radiationDps * dt;
  }
  return 0;
}

// Flares run on a schedule: warning, then 8s of flare (shelter near a station or Shield).
export function flareState(state) {
  const t = state.playSeconds;
  const period = 150;
  const offset = 40 + state.systemIndex * 37;
  const phase = (t - offset) % period;
  if (phase < 0) return null;
  if (phase < CONFIG.flareWarnSeconds) return 'warn';
  if (phase < CONFIG.flareWarnSeconds + 8) return 'flare';
  return null;
}

export function checkFlare(state, dt) {
  const f = flareState(state);
  state.flare = f;
  if (f !== 'flare') return 0;
  const ship = state.ship;
  const nearStation = state.system.station &&
    Math.hypot(ship.x - state.system.station.x, ship.y - state.system.station.y) < 260;
  if (nearStation || state.upgrades.includes('shield')) return 0;
  ship.hull = Math.max(0, ship.hull - 1.5 * dt);
  return 1.5 * dt;
}

// Hazard feedback (end of drawWorld): radiation vignette, flare flash.
export function drawHazardFx(g, state) {
  if ((state.radiationWarn || 0) > 0) {
    vignette(g, '150,80,255', 0.20 + 0.08 * Math.sin(state.playSeconds * 4));
  }
  if (state.flare === 'warn' || state.flare === 'flare') {
    const on = state.flare === 'flare' ? 0.16 : 0.08 + 0.06 * Math.sin(state.playSeconds * 6);
    vignette(g, '255,120,40', Math.max(0, on));
  }
}

function vignette(g, rgb, a) {
  const W = CONFIG.viewW, H = CONFIG.viewH;
  const grad = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.74);
  grad.addColorStop(0, `rgba(${rgb},0)`);
  grad.addColorStop(1, `rgba(${rgb},${a.toFixed(3)})`);
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
}
